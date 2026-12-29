import { useMemo } from 'react';
import { BookText, Flame, Trophy, Type, X } from 'lucide-react';
import { MOODS } from '../../types/diary';
import { computeDiaryStats, toDateKey } from '../../utils/diaryStats';
import { useStore } from '../../store/useStore';

interface MoodStatsProps {
  onClose: () => void;
}

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function MoodStats({ onClose }: MoodStatsProps) {
  const entries = useStore((s) => s.entries);
  const setActiveMoodFilter = useStore((s) => s.setActiveMoodFilter);
  const activeMoodFilter = useStore((s) => s.activeMoodFilter);

  const stats = useMemo(() => computeDiaryStats(entries), [entries]);
  const maxMood = Math.max(1, ...Object.values(stats.moodCounts));

  // Build last 14 days activity strip (oldest -> today)
  const last14Days = useMemo(() => {
    const writtenSet = new Set(stats.entryDates);
    const items: Array<{ dateKey: string; dayNum: number; dow: string; written: boolean; isToday: boolean }> = [];
    const today = new Date();
    const todayKey = toDateKey(today);
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i, 12, 0, 0);
      const dk = toDateKey(dt);
      items.push({
        dateKey: dk,
        dayNum: dt.getDate(),
        dow: DAY_INITIALS[dt.getDay()],
        written: writtenSet.has(dk),
        isToday: dk === todayKey,
      });
    }
    return items;
  }, [stats.entryDates]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24201C]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Writing streak"
    >
      <div className="w-full max-w-md bg-[#FAF7F2] rounded-2xl border border-[#DFD8CD] shadow-[0_28px_60px_-20px_rgba(34,27,20,0.34)] p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">
              Writing Streak
            </h2>
            <p className="text-xs text-[#6B6258] mt-0.5">
              Consistency snapshot from entries stored on this device
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close writing streak"
            className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 4-metric streak strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
          <div className="p-3 rounded-xl bg-[#FBF3E2] border border-[#E7D5AE]">
            <Flame className="w-4 h-4 text-[#A68653] mb-1" aria-hidden="true" />
            <div className="text-xl font-semibold font-tabular text-[#24201C]">{stats.currentStreak}d</div>
            <div className="text-[11px] text-[#6E5629]">Current</div>
          </div>
          <div className="p-3 rounded-xl bg-[#E7EDE8] border border-[#C8D8CC]">
            <Trophy className="w-4 h-4 text-[#3F5B4B] mb-1" aria-hidden="true" />
            <div className="text-xl font-semibold font-tabular text-[#24201C]">{stats.longestStreak}d</div>
            <div className="text-[11px] text-[#2F4739]">Longest</div>
          </div>
          <div className="p-3 rounded-xl bg-white border border-[#DFD8CD]">
            <BookText className="w-4 h-4 text-[#5C544B] mb-1" aria-hidden="true" />
            <div className="text-xl font-semibold font-tabular text-[#24201C]">{stats.totalEntries}</div>
            <div className="text-[11px] text-[#6B6258]">Pages</div>
          </div>
          <div className="p-3 rounded-xl bg-white border border-[#DFD8CD]">
            <Type className="w-4 h-4 text-[#5C544B] mb-1" aria-hidden="true" />
            <div className="text-xl font-semibold font-tabular text-[#24201C]">{stats.totalWords}</div>
            <div className="text-[11px] text-[#6B6258]">Words</div>
          </div>
        </div>

        {/* 14-day activity strip */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs text-[#6B6258] mb-2">
            <span className="font-medium text-[#3D362F]">Last 14 days</span>
            <span className="font-tabular">{stats.uniqueDays} active days total</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {last14Days.map((d) => (
              <div
                key={d.dateKey}
                title={`${d.dateKey}${d.written ? ' · Entry written' : ' · No entry'}`}
                className={`h-10 rounded-lg border flex flex-col items-center justify-center text-[10px] font-tabular ${
                  d.written
                    ? 'bg-[#3F5B4B] border-[#31493B] text-[#FAF7F2]'
                    : d.isToday
                    ? 'bg-white border-[#A68653] text-[#24201C]'
                    : 'bg-[#F3EFE7] border-[#E5DDD0] text-[#857B6F]'
                }`}
              >
                <span className="opacity-70">{d.dow}</span>
                <span className="font-medium leading-none">{d.dayNum}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Optional mood breakdown — explicit filter buttons so nothing happens unexpectedly */}
        <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#3D362F]">Mood breakdown</span>
            {activeMoodFilter && (
              <button
                type="button"
                onClick={() => setActiveMoodFilter(null)}
                className="text-[#3F5B4B] font-medium hover:underline"
              >
                Clear mood filter
              </button>
            )}
          </div>

          {MOODS.map((m) => {
            const count = stats.moodCounts[m.id] || 0;
            const pct = Math.round((count / maxMood) * 100);
            const selected = activeMoodFilter === m.id;
            return (
              <div key={m.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-[#3D362F]">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.dot }} aria-hidden="true" />
                    <span>{m.label}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-tabular text-[#6B6258]">{count}</span>
                    {count > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMoodFilter(selected ? null : m.id);
                          onClose();
                        }}
                        className={`text-[11px] font-medium hover:underline ${
                          selected ? 'text-[#8E3C24]' : 'text-[#3F5B4B]'
                        }`}
                      >
                        {selected ? 'Clear' : 'Filter'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-[#ECE6DA] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(count > 0 ? 6 : 0, pct)}%`,
                      backgroundColor: m.dot,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
