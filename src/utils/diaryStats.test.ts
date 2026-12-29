import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarMonthGrid,
  computeDiaryStats,
  filterEntries,
  formatEntryDateHeading,
  getLocalInsightsParagraph,
  normalizeTag,
} from './diaryStats';
import type { DiaryEntry } from '../types/diary';

function makeEntry(id: string, dateKey: string, mood: DiaryEntry['mood'], opts: Partial<DiaryEntry> = {}): DiaryEntry {
  return {
    id,
    dateKey,
    createdAt: 1000,
    updatedAt: 1000,
    title: opts.title ?? `Entry ${id}`,
    content: opts.content ?? 'Quiet warm morning journal note.',
    mood,
    tags: opts.tags ?? ['daily'],
    bookmarked: opts.bookmarked ?? false,
    attachments: [],
  };
}

test('computeDiaryStats calculates current streak, longest streak, and totals', () => {
  const entries = [
    makeEntry('1', '2026-12-20', 'happy', { bookmarked: true }),
    makeEntry('2', '2026-12-21', 'calm'),
    makeEntry('3', '2026-12-22', 'grateful'),
    makeEntry('4', '2026-12-23', 'calm'),
    makeEntry('5', '2026-12-27', 'excited', { bookmarked: true }),
    makeEntry('6', '2026-12-28', 'happy'),
    makeEntry('7', '2026-12-29', 'calm'),
  ];
  const stats = computeDiaryStats(entries, '2026-12-29');
  assert.equal(stats.totalEntries, 7);
  assert.equal(stats.uniqueDays, 7);
  assert.equal(stats.bookmarkedCount, 2);
  assert.equal(stats.longestStreak, 4);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.moodCounts.calm, 3);
});

test('filterEntries matches search query, bookmark flag, tag, and mood', () => {
  const entries = [
    makeEntry('a', '2026-12-28', 'grateful', { title: 'Chamomile Tea', tags: ['tea', 'evening'], bookmarked: true }),
    makeEntry('b', '2026-12-29', 'tired', { title: 'Rainy Walk', tags: ['walk'], bookmarked: false }),
  ];
  assert.equal(filterEntries(entries, { query: 'chamomile' }).length, 1);
  assert.equal(filterEntries(entries, { bookmarkedOnly: true }).length, 1);
  assert.equal(filterEntries(entries, { tag: 'walk' }).length, 1);
  assert.equal(filterEntries(entries, { mood: 'tired' }).length, 1);
  assert.equal(filterEntries(entries, { query: 'missing' }).length, 0);
});

test('normalizeTag, heading formatter, calendar grid, and local insight work cleanly', () => {
  assert.equal(normalizeTag('  #Morning Tea! '), 'morningtea');
  const h = formatEntryDateHeading('2026-12-29');
  assert.equal(h.dayName, 'Tuesday');
  assert.equal(h.monthDay, 'December 29');
  const grid = buildCalendarMonthGrid(2026, 11);
  assert.equal(grid.length % 7, 0);
  const insight = getLocalInsightsParagraph([makeEntry('1', '2026-12-29', 'grateful', { tags: ['tea'] })], 7, '2026-12-29');
  assert.match(insight, /grateful/);
  assert.match(insight, /#tea/);
});
