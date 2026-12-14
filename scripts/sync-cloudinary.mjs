import fs from 'node:fs';
import path from 'node:path';

const PROJECTS_DIR = path.resolve('src/content/projects');
const ENV_PATH = path.resolve('.env');

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) {
    throw new Error(`Missing ${envPath}. Ensure .env exists locally.`);
  }
  const env = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (match) {
      env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
  return env;
}

function stripCloudinaryTransform(url) {
  return url.replace(/\/image\/upload\/[^/]+\/(v\d+\/)/, '/image/upload/$1');
}

function extractPublicId(url) {
  const clean = stripCloudinaryTransform(url);
  const match = clean.match(/\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?(?:\?.*)?$/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function toCoverUrl(secureUrl) {
  return secureUrl.replace('/image/upload/', '/image/upload/w_900,c_limit,q_auto,f_auto/');
}

function scaleToMax900(w, h) {
  if (w <= 900) return { width: w, height: h };
  return { width: 900, height: Math.max(1, Math.round((h * 900) / w)) };
}

async function fetchAllCloudinaryImages(cloudName, apiKey, apiSecret) {
  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
  const resources = [];
  let nextCursor = null;

  do {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/resources/search`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expression: 'resource_type:image OR resource_type:raw',
        max_results: 500,
        ...(nextCursor ? { next_cursor: nextCursor } : {}),
      }),
    });
    if (!res.ok) {
      throw new Error(`Cloudinary Admin API error: HTTP ${res.status}`);
    }
    const data = await res.json();
    resources.push(...(data.resources ?? []));
    nextCursor = data.next_cursor;
  } while (nextCursor);

  return resources;
}

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = loadEnv(ENV_PATH);
if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  throw new Error('CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required in .env');
}

const allAssets = await fetchAllCloudinaryImages(
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
);

function stripSuffix(publicId) {
  return publicId.replace(/_[a-z0-9]{6}$/i, '');
}

const byPublicId = new Map();
const byCleanUrl = new Map();
const byBasePath = new Map();
for (const asset of allAssets) {
  byPublicId.set(asset.public_id, asset);
  byCleanUrl.set(stripCloudinaryTransform(asset.secure_url), asset);
  const baseKey = stripSuffix(asset.public_id);
  const existing = byBasePath.get(baseKey);
  if (!existing || (asset.version ?? 0) > (existing.version ?? 0)) {
    byBasePath.set(baseKey, asset);
  }
}

console.log(`Fetched ${allAssets.length} canonical assets from Cloudinary (${CLOUDINARY_CLOUD_NAME}).\n`);

const files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.md')).sort();

let matchedCount = 0;
let updatedFiles = 0;
let updatedEntries = 0;
const unmatchedCloudinary = [];
const nonCloudinaryLegacy = [];

for (const file of files) {
  const filePath = path.join(PROJECTS_DIR, file);
  const original = fs.readFileSync(filePath, 'utf8');
  const lines = original.split(/\r?\n/);

  let inCover = false;
  let inGallery = false;
  let currentIsCover = false;
  let currentAsset = null;
  let fileChanged = false;

  const outLines = lines.map((line) => {
    if (line.trim() === '---') {
      inCover = false;
      inGallery = false;
      currentAsset = null;
      return line;
    }
    if (/^coverImage:\s*$/.test(line)) {
      inCover = true;
      inGallery = false;
      currentIsCover = true;
      currentAsset = null;
      return line;
    }
    if (/^gallery:\s*$/.test(line)) {
      inCover = false;
      inGallery = true;
      currentIsCover = false;
      currentAsset = null;
      return line;
    }
    if (/^[a-zA-Z0-9_]+:/.test(line) && !line.startsWith(' ')) {
      inCover = false;
      inGallery = false;
      currentAsset = null;
      return line;
    }

    if (!inCover && !inGallery) return line;

    const srcMatch = line.match(/^(\s*(?:-\s*)?src:\s*)"(.+)"(\s*)$/);
    if (srcMatch) {
      const [, prefix, url, suffix] = srcMatch;
      currentAsset = null;

      if (!url.includes('res.cloudinary.com')) {
        nonCloudinaryLegacy.push({ file, kind: inCover ? 'coverImage' : 'gallery', url });
        return line;
      }

      const cleanUrl = stripCloudinaryTransform(url);
      const publicId = extractPublicId(url);
      const asset =
        (publicId ? byPublicId.get(publicId) : undefined) ??
        byCleanUrl.get(cleanUrl) ??
        (publicId ? byBasePath.get(stripSuffix(publicId)) : undefined);

      if (!asset) {
        unmatchedCloudinary.push({ file, kind: inCover ? 'coverImage' : 'gallery', url, publicId });
        return line;
      }

      matchedCount += 1;
      currentAsset = asset;
      const expectedUrl = currentIsCover ? toCoverUrl(asset.secure_url) : asset.secure_url;
      if (expectedUrl !== url) {
        fileChanged = true;
        updatedEntries += 1;
        return `${prefix}${JSON.stringify(expectedUrl)}${suffix}`;
      }
      return line;
    }

    if (currentAsset) {
      const expectedDims = currentIsCover
        ? scaleToMax900(currentAsset.width, currentAsset.height)
        : { width: currentAsset.width, height: currentAsset.height };

      const wMatch = line.match(/^(\s*width:\s*)(\d+)(\s*)$/);
      if (wMatch) {
        const curW = Number(wMatch[2]);
        if (curW !== expectedDims.width) {
          fileChanged = true;
          updatedEntries += 1;
          return `${wMatch[1]}${expectedDims.width}${wMatch[3]}`;
        }
        return line;
      }

      const hMatch = line.match(/^(\s*height:\s*)(\d+)(\s*)$/);
      if (hMatch) {
        const curH = Number(hMatch[2]);
        if (curH !== expectedDims.height) {
          fileChanged = true;
          updatedEntries += 1;
          return `${hMatch[1]}${expectedDims.height}${hMatch[3]}`;
        }
        return line;
      }
    }

    return line;
  });

  if (fileChanged) {
    fs.writeFileSync(filePath, outLines.join('\n'), 'utf8');
    updatedFiles += 1;
  }
}

console.log(`Reconciliation complete:`);
console.log(`- Markdown files scanned: ${files.length}`);
console.log(`- Cloudinary links matched & verified: ${matchedCount}`);
console.log(`- Files updated: ${updatedFiles} (${updatedEntries} field adjustments)`);
console.log(`- Unmatched Cloudinary links: ${unmatchedCloudinary.length}`);
if (unmatchedCloudinary.length > 0) {
  for (const item of unmatchedCloudinary) {
    console.log(`  [UNMATCHED] ${item.file} (${item.kind}): ${item.url}`);
  }
}

const legacyByFile = new Map();
for (const item of nonCloudinaryLegacy) {
  legacyByFile.set(item.file, (legacyByFile.get(item.file) ?? 0) + 1);
}
console.log(`- Non-Cloudinary legacy URLs (preserved untouched): ${nonCloudinaryLegacy.length} across ${legacyByFile.size} files`);
for (const [f, count] of legacyByFile.entries()) {
  console.log(`  [LEGACY cdn.myportfolio.com] ${f}: ${count} URL(s)`);
}
