import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { MOOD_MAP } from '../../types/diary';
import { buildCalendarMonthGrid, toDateKey } from '../../utils/diaryStats';
import { useStore } from '../../store/useStore';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface CalendarDrawerProps {
  onClose: () => void;
}

export function CalendarDrawer({ onClose }: CalendarDrawerProps) {
  const entries = useStore((s) => s.entries);
  const jumpToDate = useStore((s) => s.jumpToDate);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const todayKey = toDateKey();

  const entriesByDate = useMemo(() => {
    const map = new Map<string, typeof entries>();
    for (const e of entries) {
      const list = map.get(e.dateKey) || [];
      list.push(e);
      map.set(e.dateKey, list);
    }
    return map;
  }, [entries]);

  const grid = useMemo(() => buildCalendarMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24201C]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Diary Calendar"
    >
      <div className="w-full max-w-md bg-[#FAF7F2] rounded-2xl border border-[#DFD8CD] shadow-[0_28px_60px_-20px_rgba(34,27,20,0.34)] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close calendar"
              className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B] ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[11px] font-medium text-[#7A7166]">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {grid.map((cell) => {
            const dayEntries = entriesByDate.get(cell.dateKey) || [];
            const isToday = cell.dateKey === todayKey;
            const hasEntries = dayEntries.length > 0;
            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => void jumpToDate(cell.dateKey)}
                aria-label={`${cell.dateKey}${hasEntries ? `, ${dayEntries.length} entry` : ', start new page'}`}
                className={`h-11 rounded-lg flex flex-col items-center justify-center gap-0.5 text-xs font-tabular transition border ${
                  !cell.inMonth
                    ? 'text-[#B8AEA1] border-transparent hover:bg-[#F3EFE7]'
                    : isToday
                    ? 'bg-[#E7EDE8] border-[#3F5B4B] text-[#24201C] font-semibold'
                    : hasEntries
                    ? 'bg-[#F1ECE3] border-[#D7CFC2] text-[#24201C] hover:bg-[#E7EDE8]'
                    : 'bg-white border-transparent text-[#5C544B] hover:bg-[#F3EFE7]'
                }`}
              >
                <span>{cell.day}</span>
                {hasEntries && (
                  <span className="flex items-center gap-0.5" aria-hidden="true">
                    {dayEntries.slice(0, 3).map((e) => (
                      <span
                        key={e.id}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: MOOD_MAP[e.mood]?.dot || '#3F5B4B' }}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-5 pt-3 border-t border-[#E5DDD0] flex items-center justify-between text-xs text-[#6B6258]">
          <span>Click any day to open or start a page.</span>
          <button
            type="button"
            onClick={() => void jumpToDate(todayKey)}
            className="font-medium text-[#3F5B4B] hover:underline whitespace-nowrap"
          >
            Jump to today
          </button>
        </div>
      </div>
    </div>
  );
}
