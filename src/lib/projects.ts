import { getCollection, type CollectionEntry } from 'astro:content';

export type ProjectEntry = CollectionEntry<'projects'>;

export interface CategoryOption {
  id: string;
  label: string;
  count: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  csuf: 'CSU Fullerton',
};

const CATEGORY_ORDER = [
  'csuf',
  'set-design',
  'window-installation',
  'digital-rendering',
  'hand-rendering',
  'branding',
  'styling',
];

export function formatCategoryLabel(category: string): string {
  if (CATEGORY_LABELS[category]) return CATEGORY_LABELS[category];
  return category
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export async function getSortedProjects(): Promise<ProjectEntry[]> {
  const entries = await getCollection('projects');
  return [...entries].sort((a, b) => {
    const dateDiff = b.data.date.localeCompare(a.data.date);
    if (dateDiff !== 0) return dateDiff;
    return a.data.title.localeCompare(b.data.title);
  });
}

export function getCategoriesFromProjects(projects: ProjectEntry[]): CategoryOption[] {
  const counts = new Map<string, number>();
  for (const project of projects) {
    const cat = project.data.category;
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort(([a], [b]) => {
      const idxA = CATEGORY_ORDER.indexOf(a);
      const idxB = CATEGORY_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    })
    .map(([id, count]) => ({
      id,
      label: formatCategoryLabel(id),
      count,
    }));
}
