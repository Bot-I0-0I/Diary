import type { AISuggestionResult, DiaryEntry, LanguageModelAvailability, MoodId } from '../types/diary';
import { SUGGESTION_JSON_SCHEMA, parseAISuggestionJson, sanitizeAIText } from './aiHelpers';

export interface ChromeLanguageModelSession {
  prompt: (input: string, options?: { responseConstraint?: object }) => Promise<string>;
  promptStreaming: (input: string, options?: { responseConstraint?: object }) => AsyncIterable<string>;
  destroy: () => void;
}

interface ChromeLanguageModelAPI {
  availability?: (options?: { expectedOutputs?: Array<{ type: string; languages?: string[] }> }) => Promise<LanguageModelAvailability>;
  create: (options?: {
    initialPrompts?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    monitor?: (monitor: EventTarget) => void;
  }) => Promise<ChromeLanguageModelSession>;
}

declare global {
  interface Window {
    LanguageModel?: ChromeLanguageModelAPI;
  }
}

export async function checkLocalAIAvailability(): Promise<LanguageModelAvailability> {
  if (typeof window === 'undefined' || !window.LanguageModel) {
    return 'unavailable';
  }
  try {
    if (typeof window.LanguageModel.availability === 'function') {
      const status = await window.LanguageModel.availability();
      if (status === 'available' || status === 'downloadable' || status === 'downloading') {
        return status;
      }
      return 'unavailable';
    }
    return 'available';
  } catch {
    return 'unavailable';
  }
}

export async function createLocalAISession(
  systemPrompt: string,
  onDownloadProgress?: (progress: number) => void
): Promise<ChromeLanguageModelSession> {
  if (typeof window === 'undefined' || !window.LanguageModel) {
    throw new Error('On-device LanguageModel API is unavailable in this browser.');
  }
  return window.LanguageModel.create({
    initialPrompts: [{ role: 'system', content: systemPrompt }],
    monitor: onDownloadProgress
      ? (m) => {
          m.addEventListener('downloadprogress', (event) => {
            const ev = event as Event & { loaded?: number; total?: number };
            if (typeof ev.loaded === 'number') {
              const pct = ev.total && ev.total > 0 ? ev.loaded / ev.total : ev.loaded;
              onDownloadProgress(Math.max(0, Math.min(1, pct)));
            }
          });
        }
      : undefined,
  });
}

export async function streamReflectionPrompt(
  session: ChromeLanguageModelSession,
  mood: MoodId,
  snippet: string,
  onChunk: (fullText: string) => void
): Promise<string> {
  const safeSnippet = sanitizeAIText(snippet).slice(0, 400);
  const prompt = safeSnippet
    ? `Mood: ${mood}. Entry snippet: "${safeSnippet}". Offer one warm, gentle journaling question (1-2 sentences, no preamble).`
    : `Mood: ${mood}. Offer one warm, gentle journaling question for today (1-2 sentences, no preamble).`;

  if (typeof session.promptStreaming === 'function') {
    let acc = '';
    const stream = session.promptStreaming(prompt);
    for await (const chunk of stream) {
      acc += String(chunk);
      onChunk(sanitizeAIText(acc));
    }
    return sanitizeAIText(acc);
  }
  const result = await session.prompt(prompt);
  const clean = sanitizeAIText(result);
  onChunk(clean);
  return clean;
}

export async function suggestMoodAndTags(
  session: ChromeLanguageModelSession,
  title: string,
  content: string,
  fallbackMood: MoodId
): Promise<AISuggestionResult | null> {
  const safeText = sanitizeAIText(`${title}\n${content}`).slice(0, 900);
  const prompt = `Analyze this private diary entry and respond strictly in JSON with keys: "mood" (one of happy, calm, grateful, tired, stressed, excited), "tags" (array of 1 to 3 short lowercase single-word tags), and "summary" (one gentle sentence).\n\nEntry:\n${safeText}`;

  const raw = await session.prompt(prompt, {
    responseConstraint: SUGGESTION_JSON_SCHEMA,
  });
  return parseAISuggestionJson(raw, fallbackMood);
}

export async function streamEntriesInsight(
  session: ChromeLanguageModelSession,
  entries: DiaryEntry[],
  timeframeLabel: string,
  onChunk: (fullText: string) => void
): Promise<string> {
  const condensed = entries
    .slice(-12)
    .map((e) => `${e.dateKey} (${e.mood}): ${sanitizeAIText(e.title)} — ${sanitizeAIText(e.content).slice(0, 140)}`)
    .join('\n');
  const prompt = `Write one warm, concise reflection paragraph (3-4 sentences) summarizing the emotional arc and themes of these ${timeframeLabel} diary notes. Do not repeat raw sentences verbatim.\n\n${condensed}`;

  if (typeof session.promptStreaming === 'function') {
    let acc = '';
    const stream = session.promptStreaming(prompt);
    for await (const chunk of stream) {
      acc += String(chunk);
      onChunk(sanitizeAIText(acc));
    }
    return sanitizeAIText(acc);
  }
  const res = await session.prompt(prompt);
  const clean = sanitizeAIText(res);
  onChunk(clean);
  return clean;
}
