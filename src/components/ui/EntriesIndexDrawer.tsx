import { useMemo, useState } from 'react';
import { Bookmark, Plus, Search, X } from 'lucide-react';
import { MOOD_MAP } from '../../types/diary';
import { formatEntryDateHeading } from '../../utils/diaryStats';
import { useStore } from '../../store/useStore';

interface EntriesIndexDrawerProps {
  onClose: () => void;
}

export function EntriesIndexDrawer({ onClose }: EntriesIndexDrawerProps) {
  const entries = useStore((s) => s.entries);
  const activeEntryId = useStore((s) => s.activeEntryId);
  const setActiveEntryId = useStore((s) => s.setActiveEntryId);
  const clearFilters = useStore((s) => s.clearFilters);
  const createEntry = useStore((s) => s.createEntry);

  const [query, setQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...entries]
      .reverse()
      .filter((entry) => {
        if (savedOnly && !entry.bookmarked) return false;
        if (!q) return true;
        const hay = `${entry.title} ${entry.content} ${entry.dateKey} ${entry.mood} ${entry.tags.join(' ')}`.toLowerCase();
        return hay.includes(q);
      });
  }, [entries, query, savedOnly]);

  const handleOpen = (id: string) => {
    clearFilters();
    setActiveEntryId(id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-[#24201C]/35"
      role="dialog"
      aria-modal="true"
      aria-label="Journal entries index"
    >
      <div className="w-full max-w-sm h-full bg-[#FAF7F2] border-r border-[#DFD8CD] shadow-2xl flex flex-col">
        <div className="p-5 border-b border-[#E5DDD0] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">Entries</h2>
            <p className="mt-0.5 text-xs text-[#6B6258] font-tabular">
              {entries.length} {entries.length === 1 ? 'page' : 'pages'} saved locally
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close entries index"
            className="w-9 h-9 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-[#E5DDD0] space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#857B6F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter entries…"
              aria-label="Filter entries index"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-white border border-[#D7CFC2] text-xs text-[#24201C] placeholder:text-[#988E82] focus:outline-none focus:border-[#3F5B4B]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#EDE7DC]">
              <button
                type="button"
                onClick={() => setSavedOnly(false)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  !savedOnly ? 'bg-white text-[#24201C] shadow-xs' : 'text-[#6B6258] hover:text-[#24201C]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setSavedOnly(true)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  savedOnly ? 'bg-white text-[#24201C] shadow-xs' : 'text-[#6B6258] hover:text-[#24201C]'
                }`}
              >
                Bookmarked
              </button>
            </div>

            <button
              type="button"
              onClick={() => void createEntry()}
              className="h-8 px-2.5 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium hover:bg-[#31493B] transition flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EAE3D8]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#6B6258]">No matching entries found.</p>
            </div>
          ) : (
            filtered.map((entry) => {
              const dt = formatEntryDateHeading(entry.dateKey);
              const mood = MOOD_MAP[entry.mood] || MOOD_MAP.calm;
              const isActive = entry.id === activeEntryId;
              const snippet = entry.content.trim().slice(0, 90);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleOpen(entry.id)}
                  className={`w-full text-left px-5 py-4 transition ${
                    isActive ? 'bg-[#E7EDE8]/70' : 'hover:bg-[#F3EFE7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B6258]">
                    <span className="font-tabular">{dt.shortDate}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px]" style={{ color: mood.text }}>
                        {mood.label}
                      </span>
                      {entry.bookmarked && (
                        <Bookmark className="w-3.5 h-3.5 text-[#A68653]" fill="currentColor" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                  <div className="mt-1 font-editorial text-base font-medium text-[#24201C] truncate">
                    {entry.title.trim() || 'Untitled page'}
                  </div>
                  {snippet && (
                    <p className="mt-0.5 text-xs text-[#6B6258] line-clamp-2 leading-relaxed">
                      {snippet}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
