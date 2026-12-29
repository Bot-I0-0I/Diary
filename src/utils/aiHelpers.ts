import type { AISuggestionResult, MoodId } from '../types/diary';
import { MOODS } from '../types/diary';
import { normalizeTag } from './diaryStats';

const VALID_MOODS = new Set<MoodId>(MOODS.map((m) => m.id));

export const OFFLINE_PROMPTS_BY_MOOD: Record<MoodId, string[]> = {
  happy: [
    'What small moment today made you smile before you even noticed?',
    'Describe the exact sound, color, or scent that brightened this day.',
    'If you could bottle one feeling from today to open next month, what would it be?',
  ],
  calm: [
    'What helped your nervous system exhale and slow down today?',
    'Write three ordinary things around you right now that feel quietly comforting.',
    'Where did you find a pocket of unhurried silence today?',
  ],
  grateful: [
    'Who made today slightly gentler without even knowing it?',
    'Name one routine or object you relied on today that deserves a quiet thank you.',
    'What simple gift did your past self give your present self this week?',
  ],
  tired: [
    'What can you gracefully put down until tomorrow morning?',
    'If rest had no guilt attached to it, what would the next two hours look like?',
    'Notice one thing your body is asking for right now—warmth, water, stillness, or sleep?',
  ],
  stressed: [
    'Split what is weighing on you into two lists: within my control today, and not mine to carry yet.',
    'What would you tell a close friend carrying this exact same afternoon?',
    'Write the next single tiny step that feels genuinely doable.',
  ],
  excited: [
    'What possibility kept tugging at your imagination today?',
    'Capture the first spark of this idea before doubt tries to edit it.',
    'How do you want to celebrate this momentum in a grounded way?',
  ],
};

export function getOfflinePrompt(mood: MoodId, seedIndex = 0): string {
  const list = OFFLINE_PROMPTS_BY_MOOD[mood] || OFFLINE_PROMPTS_BY_MOOD.calm;
  return list[Math.abs(seedIndex) % list.length];
}

export function sanitizeAIText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim();
}

export const SUGGESTION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    mood: {
      type: 'string',
      enum: ['happy', 'calm', 'grateful', 'tired', 'stressed', 'excited'],
    },
    tags: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 3,
    },
    summary: { type: 'string' },
  },
  required: ['mood', 'tags', 'summary'],
  additionalProperties: false,
} as const;

export function parseAISuggestionJson(raw: string, fallbackMood: MoodId = 'calm'): AISuggestionResult | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const rawMood = typeof parsed.mood === 'string' ? parsed.mood.toLowerCase() : '';
    const mood: MoodId = VALID_MOODS.has(rawMood as MoodId) ? (rawMood as MoodId) : fallbackMood;

    const rawTags = Array.isArray(parsed.tags) ? parsed.tags : [];
    const tags = rawTags
      .map((t) => (typeof t === 'string' ? normalizeTag(t) : ''))
      .filter(Boolean)
      .slice(0, 3);

    const summary = typeof parsed.summary === 'string' ? sanitizeAIText(parsed.summary).slice(0, 220) : '';
    if (tags.length === 0 && !summary) return null;
    return {
      mood,
      tags: tags.length > 0 ? tags : ['reflection'],
      summary,
    };
  } catch {
    return null;
  }
}
