import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { COVER_THEMES, MOOD_MAP } from '../../types/diary';
import { useStore } from '../../store/useStore';
import { filterEntries } from '../../utils/diaryStats';
import { PageEditor } from './PageEditor';

interface DiaryBookProps {
  onOpenDoodle: (entryId: string) => void;
  onOpenVoice: (entryId: string) => void;
  onOpenAI: (entryId: string) => void;
}

export function DiaryBook({ onOpenDoodle, onOpenVoice, onOpenAI }: DiaryBookProps) {
  const entries = useStore((s) => s.entries);
  const settings = useStore((s) => s.settings);
  const activeEntryId = useStore((s) => s.activeEntryId);
  const setActiveEntryId = useStore((s) => s.setActiveEntryId);
  const createEntry = useStore((s) => s.createEntry);
  const searchQuery = useStore((s) => s.searchQuery);
  const bookmarkedOnly = useStore((s) => s.bookmarkedOnly);
  const activeTagFilter = useStore((s) => s.activeTagFilter);
  const activeMoodFilter = useStore((s) => s.activeMoodFilter);
  const clearFilters = useStore((s) => s.clearFilters);

  const [isDesktopSpread, setIsDesktopSpread] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [flipDir, setFlipDir] = useState<1 | -1>(1);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsDesktopSpread(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const visibleEntries = useMemo(
    () =>
      filterEntries(entries, {
        query: searchQuery,
        bookmarkedOnly,
        tag: activeTagFilter,
        mood: activeMoodFilter,
      }),
    [entries, searchQuery, bookmarkedOnly, activeTagFilter, activeMoodFilter]
  );

  const filterLabels = useMemo(() => {
    const labels: string[] = [];
    if (searchQuery.trim()) labels.push(`Search: “${searchQuery.trim()}”`);
    if (bookmarkedOnly) labels.push('Bookmarked');
    if (activeMoodFilter) labels.push(`Mood: ${MOOD_MAP[activeMoodFilter]?.label || activeMoodFilter}`);
    if (activeTagFilter) labels.push(`Tag: #${activeTagFilter}`);
    return labels;
  }, [searchQuery, bookmarkedOnly, activeMoodFilter, activeTagFilter]);

  const hasFilters = filterLabels.length > 0;

  const activeIdx = useMemo(() => {
    if (visibleEntries.length === 0) return -1;
    const found = visibleEntries.findIndex((e) => e.id === activeEntryId);
    return found >= 0 ? found : visibleEntries.length - 1;
  }, [visibleEntries, activeEntryId]);

  const spreadStart = isDesktopSpread
    ? activeIdx >= 0
      ? activeIdx % 2 === 0
        ? activeIdx
        : Math.max(0, activeIdx - 1)
      : 0
    : Math.max(0, activeIdx);

  const leftEntry = visibleEntries[spreadStart] || null;
  const rightEntry = isDesktopSpread ? visibleEntries[spreadStart + 1] || null : null;

  const canGoPrev = spreadStart > 0;
  const canGoNext = isDesktopSpread
    ? spreadStart + 2 < visibleEntries.length
    : spreadStart + 1 < visibleEntries.length;

  const handlePrev = () => {
    if (!canGoPrev) return;
    setFlipDir(-1);
    const step = isDesktopSpread ? 2 : 1;
    const target = visibleEntries[Math.max(0, spreadStart - step)];
    if (target) setActiveEntryId(target.id);
  };

  const handleNext = () => {
    if (!canGoNext) return;
    setFlipDir(1);
    const step = isDesktopSpread ? 2 : 1;
    const target = visibleEntries[Math.min(visibleEntries.length - 1, spreadStart + step)];
    if (target) setActiveEntryId(target.id);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const theme = COVER_THEMES.find((t) => t.id === settings.coverTheme) || COVER_THEMES[0];

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 65) {
      if (delta < 0) handleNext();
      else handlePrev();
    }
  };

  const globalNumber = (id: string) => entries.findIndex((e) => e.id === id) + 1;
  const sidebarOffsetClass = settings.sidebarCollapsed ? 'sm:pl-16' : 'sm:pl-52';

  return (
    <div
      className={`relative z-10 flex flex-col items-center justify-center w-full min-h-screen px-3 sm:px-6 pt-18 pb-18 sm:pb-6 transition-[padding] duration-200 bg-[#EFEAE0] ${sidebarOffsetClass}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Persistent Active Filter Bar so filter state is always transparent */}
      {hasFilters && (
        <div
          role="status"
          className="mb-3 w-full max-w-[1080px] px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#D9D1C4] flex items-center justify-between gap-3 text-xs text-[#4D453D]"
        >
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="font-medium font-tabular">
              Showing {visibleEntries.length} of {entries.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate text-[#6B6258]">{filterLabels.join(' · ')}</span>
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="shrink-0 flex items-center gap-1 font-medium text-[#3F5B4B] hover:underline whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </div>
      )}

      {visibleEntries.length === 0 ? (
        <div className="bg-[#FAF7F2] rounded-2xl border border-[#DDD5C7] p-10 max-w-md w-full text-center shadow-[0_18px_40px_-20px_rgba(34,27,20,0.2)]">
          <BookOpen className="w-8 h-8 text-[#3F5B4B] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">
            {hasFilters ? 'No matching pages' : 'A fresh blank journal'}
          </h2>
          <p className="mt-2 text-sm text-[#5C544B] leading-relaxed">
            {hasFilters
              ? 'None of your entries match the active filters. Clear them to see your pages again.'
              : 'Write your first memory, sketch a doodle, or record a voice note.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-10 px-4 rounded-lg border border-[#D4CCC0] text-sm font-medium text-[#4D453D] hover:bg-[#F1ECE3] transition"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => void createEntry()}
              className="h-10 px-4 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-sm font-medium hover:bg-[#31493B] transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>New Page</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative w-full max-w-[1140px] flex items-center gap-2 sm:gap-4" style={{ perspective: '1600px' }}>
          {/* Previous Page Turn Button */}
          <button
            type="button"
            onClick={handlePrev}
            disabled={!canGoPrev}
            aria-label="Previous page"
            className="hidden md:flex w-10 h-10 rounded-full bg-[#FAF7F2] border border-[#D7CFC2] text-[#4D453D] items-center justify-center shadow-xs hover:bg-[#E7EDE8] hover:text-[#283F32] disabled:opacity-30 disabled:hover:bg-[#FAF7F2] transition shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Outer hardcover binding frame */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 rounded-[20px] p-1.5 sm:p-2.5 book-shadow relative preserve-3d"
            style={{
              background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.spine} 100%)`,
            }}
          >
            {/* Subtle center spine crease on desktop two-page spread */}
            {isDesktopSpread && (
              <div
                className="absolute top-2.5 bottom-2.5 left-1/2 -translate-x-1/2 w-5 z-20 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(to right, rgba(28,22,16,0), rgba(28,22,16,0.2), rgba(28,22,16,0))',
                }}
                aria-hidden="true"
              />
            )}

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${spreadStart}-${isDesktopSpread ? '2p' : '1p'}-${leftEntry?.id ?? 'none'}`}
                initial={{
                  opacity: 0.88,
                  rotateY: flipDir === 1 ? -10 : 10,
                  scale: 0.99,
                }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{
                  opacity: 0.84,
                  rotateY: flipDir === 1 ? 10 : -10,
                  scale: 0.99,
                }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 lg:grid-cols-2 rounded-[14px] overflow-hidden bg-[#FAF7F2] h-[calc(100vh-194px)] sm:h-[calc(100vh-146px)] min-h-[460px] max-h-[760px] preserve-3d"
                style={{ transformOrigin: 'center center' }}
              >
                {leftEntry && (
                  <div className="h-full overflow-hidden border-r border-[#E6DFD3]">
                    <PageEditor
                      entry={leftEntry}
                      entryNumber={globalNumber(leftEntry.id)}
                      side={isDesktopSpread ? 'left' : 'single'}
                      onOpenDoodle={onOpenDoodle}
                      onOpenVoice={onOpenVoice}
                      onOpenAI={onOpenAI}
                    />
                  </div>
                )}

                {isDesktopSpread && (
                  <div className="h-full overflow-hidden">
                    {rightEntry ? (
                      <PageEditor
                        entry={rightEntry}
                        entryNumber={globalNumber(rightEntry.id)}
                        side="right"
                        onOpenDoodle={onOpenDoodle}
                        onOpenVoice={onOpenVoice}
                        onOpenAI={onOpenAI}
                      />
                    ) : (
                      <div className="h-full paper-grain page-crease-right flex flex-col items-center justify-center p-10 text-center">
                        <p className="font-editorial italic text-xl text-[#6B6258]">
                          Blank facing page
                        </p>
                        <p className="mt-2 text-xs text-[#8A8074] max-w-xs leading-relaxed">
                          Start a fresh entry to fill the right-hand side of this spread with notes, photos, or sketches.
                        </p>
                        <button
                          type="button"
                          onClick={() => void createEntry()}
                          className="mt-5 h-10 px-4 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-sm font-medium hover:bg-[#31493B] transition flex items-center gap-2"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Start New Page</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>

          {/* Next Page Turn Button */}
          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext}
            aria-label="Next page"
            className="hidden md:flex w-10 h-10 rounded-full bg-[#FAF7F2] border border-[#D7CFC2] text-[#4D453D] items-center justify-center shadow-xs hover:bg-[#E7EDE8] hover:text-[#283F32] disabled:opacity-30 disabled:hover:bg-[#FAF7F2] transition shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Bottom compact pagination + mobile page turn controls */}
      {visibleEntries.length > 0 && (
        <div className="mt-3 flex items-center justify-center gap-4 text-xs text-[#5C544B]">
          <button
            type="button"
            onClick={handlePrev}
            disabled={!canGoPrev}
            aria-label="Previous page mobile"
            className="md:hidden h-9 px-3 rounded-lg bg-[#FAF7F2] border border-[#D7CFC2] text-[#4D453D] disabled:opacity-35 flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>
          <span className="font-tabular">
            {isDesktopSpread && rightEntry
              ? `Pages ${spreadStart + 1}–${spreadStart + 2} of ${visibleEntries.length}`
              : `Page ${spreadStart + 1} of ${visibleEntries.length}`}
          </span>
          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext}
            aria-label="Next page mobile"
            className="md:hidden h-9 px-3 rounded-lg bg-[#FAF7F2] border border-[#D7CFC2] text-[#4D453D] disabled:opacity-35 flex items-center gap-1"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
