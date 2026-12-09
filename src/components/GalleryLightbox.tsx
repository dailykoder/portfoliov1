import { useCallback, useEffect, useRef, useState } from 'react';

export interface LightboxSlide {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
}

interface GalleryLightboxProps {
  slides: LightboxSlide[];
}

export default function GalleryLightbox({ slides }: GalleryLightboxProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const close = useCallback(() => {
    setActiveIndex(null);
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null) return null;
      return prev > 0 ? prev - 1 : slides.length - 1;
    });
  }, [slides.length]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null) return null;
      return prev < slides.length - 1 ? prev + 1 : 0;
    });
  }, [slides.length]);

  useEffect(() => {
    const handleTriggerClick = (event: Event) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        '[data-gallery-trigger]',
      );
      if (!target) return;
      const idx = Number(target.getAttribute('data-index'));
      if (!Number.isInteger(idx) || idx < 0 || idx >= slides.length) return;
      lastTriggerRef.current = target;
      setActiveIndex(idx);
    };

    document.addEventListener('click', handleTriggerClick);
    return () => document.removeEventListener('click', handleTriggerClick);
  }, [slides.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    closeBtnRef.current?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'Tab') {
        const focusable = Array.from(
          dialogRef.current?.querySelectorAll<HTMLButtonElement>('[data-lightbox-control]') ?? [],
        );
        if (focusable.length === 0) return;
        event.preventDefault();
        const currentIndex = focusable.indexOf(document.activeElement as HTMLButtonElement);
        const nextIndex = event.shiftKey
          ? (currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1)
          : (currentIndex + 1) % focusable.length;
        focusable[nextIndex]?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex, close, goPrev, goNext]);

  if (activeIndex === null || slides.length === 0) {
    return null;
  }

  // Strict 3-slide DOM window: [index - 1, index, index + 1]
  const windowIndices = [activeIndex - 1, activeIndex, activeIndex + 1].filter(
    (idx, pos, arr) => idx >= 0 && idx < slides.length && arr.indexOf(idx) === pos,
  );
  const currentSlide = slides[activeIndex];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Gallery image ${activeIndex + 1} of ${slides.length}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#0b0b0c]/96 text-[#f3f1ed] backdrop-blur-sm"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) < 40) return;
        if (delta > 0) goPrev();
        else goNext();
      }}
    >
      <div className="flex items-center justify-between border-b border-[#f3f1ed]/15 px-5 py-3.5 md:px-8">
        <span className="font-mono text-xs uppercase tracking-wider text-[#f3f1ed]/70 tabular-nums">
          {String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </span>

        <div className="flex items-center gap-3">
          {slides.length > 1 && (
            <>
              <button
                type="button"
                data-lightbox-control
                onClick={goPrev}
                aria-label="Previous image"
                className="rounded-none border border-[#f3f1ed]/20 px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-[#f3f1ed] transition-colors hover:border-[#f3f1ed]"
              >
                Prev
              </button>
              <button
                type="button"
                data-lightbox-control
                onClick={goNext}
                aria-label="Next image"
                className="rounded-none border border-[#f3f1ed]/20 px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-[#f3f1ed] transition-colors hover:border-[#f3f1ed]"
              >
                Next
              </button>
            </>
          )}
          <button
            ref={closeBtnRef}
            type="button"
            data-lightbox-control
            onClick={close}
            aria-label="Close lightbox"
            className="rounded-none border border-[#f3f1ed]/30 px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-[#f3f1ed] transition-colors hover:bg-[#f3f1ed] hover:text-[#0b0b0c]"
          >
            Close [Esc]
          </button>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 md:p-10">
        {windowIndices.map((idx) => {
          const slide = slides[idx];
          const isCurrent = idx === activeIndex;
          return (
            <div
              key={`${idx}-${slide.src}`}
              data-lightbox-slide={idx}
              aria-hidden={!isCurrent}
              className={
                isCurrent
                  ? 'flex h-full w-full items-center justify-center'
                  : 'pointer-events-none absolute inset-0 flex items-center justify-center opacity-0'
              }
            >
              <img
                src={slide.src}
                alt={slide.alt}
                width={slide.width}
                height={slide.height}
                className="max-h-full max-w-full h-auto w-auto rounded-none object-contain"
              />
            </div>
          );
        })}
      </div>

      <div className="border-t border-[#f3f1ed]/15 px-5 py-3 md:px-8">
        <p className="font-mono text-xs uppercase tracking-wider text-[#f3f1ed]/70">
          {currentSlide.caption ?? currentSlide.alt}
        </p>
      </div>
    </div>
  );
}
