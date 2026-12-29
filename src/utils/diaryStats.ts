import type { DiaryEntry, DiaryStatsSummary, MoodId } from '../types/diary';
import { MOODS } from '../types/diary';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatEntryDateHeading(dateKey: string): {
  dayName: string;
  monthDay: string;
  year: string;
  shortDate: string;
} {
  const dt = parseDateKey(dateKey);
  return {
    dayName: DAYS_OF_WEEK[dt.getDay()],
    monthDay: `${MONTHS[dt.getMonth()]} ${dt.getDate()}`,
    year: String(dt.getFullYear()),
    shortDate: `${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`,
  };
}

export function formatTimestamp(ms: number): string {
  const dt = new Date(ms);
  const hours = dt.getHours();
  const mins = String(dt.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `${h12}:${mins} ${suffix}`;
}

export function sortEntriesChronologically(entries: DiaryEntry[]): DiaryEntry[] {
  return [...entries].sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    return a.createdAt - b.createdAt;
  });
}

function daysBetweenKeys(a: string, b: string): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  const diffMs = db.getTime() - da.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function computeDiaryStats(entries: DiaryEntry[], todayKey: string = toDateKey()): DiaryStatsSummary {
  const moodCounts = MOODS.reduce((acc, m) => {
    acc[m.id] = 0;
    return acc;
  }, {} as Record<MoodId, number>);

  let bookmarkedCount = 0;
  let totalWords = 0;
  const daySet = new Set<string>();

  for (const e of entries) {
    moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
    if (e.bookmarked) bookmarkedCount++;
    daySet.add(e.dateKey);
    const words = `${e.title} ${e.content}`.trim().split(/\s+/).filter(Boolean);
    totalWords += words.length;
  }

  const sortedDays = Array.from(daySet).sort();
  let longestStreak = 0;
  let running = 0;

  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0) {
      running = 1;
    } else if (daysBetweenKeys(sortedDays[i - 1], sortedDays[i]) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
  }

  let currentStreak = 0;
  if (sortedDays.length > 0) {
    // Allow streak to stay alive if latest entry on or before today is today or yesterday
    const onOrBeforeToday = sortedDays.filter((k) => k <= todayKey);
    if (onOrBeforeToday.length > 0) {
      const lastDay = onOrBeforeToday[onOrBeforeToday.length - 1];
      const gapFromToday = daysBetweenKeys(lastDay, todayKey);
      if (gapFromToday <= 1) {
        currentStreak = 1;
        for (let i = onOrBeforeToday.length - 1; i > 0; i--) {
          if (daysBetweenKeys(onOrBeforeToday[i - 1], onOrBeforeToday[i]) === 1) {
            currentStreak += 1;
          } else {
            break;
          }
        }
      }
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalEntries: entries.length,
    totalWords,
    bookmarkedCount,
    moodCounts,
    uniqueDays: sortedDays.length,
    entryDates: sortedDays,
  };
}

export function filterEntries(
  entries: DiaryEntry[],
  options: { query?: string; bookmarkedOnly?: boolean; tag?: string | null; mood?: MoodId | null }
): DiaryEntry[] {
  const q = (options.query || '').trim().toLowerCase();
  return entries.filter((entry) => {
    if (options.bookmarkedOnly && !entry.bookmarked) return false;
    if (options.tag && !entry.tags.some((t) => t.toLowerCase() === options.tag!.toLowerCase())) {
      return false;
    }
    if (options.mood && entry.mood !== options.mood) return false;
    if (!q) return true;
    const hay = [
      entry.title,
      entry.content,
      entry.dateKey,
      entry.mood,
      ...entry.tags,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 24);
}

export function buildCalendarMonthGrid(year: number, monthIndex: number): Array<{ dateKey: string; day: number; inMonth: boolean }> {
  const first = new Date(year, monthIndex, 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const cells: Array<{ dateKey: string; day: number; inMonth: boolean }> = [];
  for (let i = startDow - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const dt = new Date(year, monthIndex - 1, day);
    cells.push({ dateKey: toDateKey(dt), day, inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d);
    cells.push({ dateKey: toDateKey(dt), day: d, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - (startDow + daysInMonth) + 1;
    const dt = new Date(year, monthIndex + 1, nextDay);
    cells.push({ dateKey: toDateKey(dt), day: nextDay, inMonth: false });
  }
  return cells;
}

export function getLocalInsightsParagraph(entries: DiaryEntry[], days = 7, todayKey = toDateKey()): string {
  const recent = entries.filter((e) => {
    const diff = daysBetweenKeys(e.dateKey, todayKey);
    return diff >= 0 && diff < days;
  });
  if (recent.length === 0) {
    return `You have not written any entries in the last ${days} days yet. Even a single honest sentence today can restart your gentle rhythm.`;
  }
  const moodMap: Record<string, number> = {};
  const tagMap: Record<string, number> = {};
  let totalWords = 0;

  for (const e of recent) {
    moodMap[e.mood] = (moodMap[e.mood] || 0) + 1;
    for (const t of e.tags) tagMap[t] = (tagMap[t] || 0) + 1;
    totalWords += e.content.trim().split(/\s+/).filter(Boolean).length;
  }

  const topMood = Object.entries(moodMap).sort((a, b) => b[1] - a[1])[0]?.[0] || 'calm';
  const topTags = Object.entries(tagMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([t]) => `#${t}`);

  const tagSentence =
    topTags.length > 0
      ? ` Recurring themes included ${topTags.join(', ')}.`
      : '';

  return `Over the past ${days} days you wrote ${recent.length} ${recent.length === 1 ? 'page' : 'pages'} totaling ${totalWords} words. Your most frequent mood was ${topMood}.${tagSentence} Keep honoring these small moments of reflection.`;
}
