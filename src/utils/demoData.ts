import type { DiaryEntry } from '../types/diary';
import { toDateKey } from './diaryStats';

function offsetDateKey(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return toDateKey(d);
}

export function createDemoEntries(): DiaryEntry[] {
  const now = Date.now();
  return [
    {
      id: 'demo-entry-1',
      dateKey: offsetDateKey(-1),
      createdAt: now - 86_400_000,
      updatedAt: now - 86_400_000,
      title: 'A quiet morning by the window',
      content:
        'Opened the curtains early while the sky was still pale silver-blue. Made a mug of honey oat tea and listened to the neighborhood slowly wake up.\n\nThings I want to remember this week:\n• Take a ten-minute walk after lunch without headphones\n• Finish sketching the botanical postcard for Maya\n• Read two chapters before reaching for my phone\n\n(This is a sample entry so you can test the 3D page turn—feel free to edit or delete it anytime.)',
      mood: 'calm',
      tags: ['morning', 'tea', 'sample'],
      bookmarked: true,
      attachments: [],
      isDemo: true,
    },
    {
      id: 'demo-entry-2',
      dateKey: offsetDateKey(0),
      createdAt: now - 10_000,
      updatedAt: now - 10_000,
      title: 'First page in PastelPage',
      content:
        'Setting up a fresh corner just for honest thoughts, messy doodles, and small victories. Everything written here stays encrypted right on this device.\n\nTry clicking the Doodle button to sketch a quick margin note, record a voice memo, or open the Calendar to jump across days.\n\n(Sample entry—safe to edit or remove whenever you like.)',
      mood: 'grateful',
      tags: ['newstart', 'gratitude', 'sample'],
      bookmarked: false,
      attachments: [],
      isDemo: true,
    },
  ];
}
