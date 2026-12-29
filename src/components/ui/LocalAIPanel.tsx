import { useEffect, useRef, useState } from 'react';
import { Download, Lightbulb, RefreshCw, Sparkles, Tag, X } from 'lucide-react';
import { MOOD_MAP, type AISuggestionResult, type LanguageModelAvailability } from '../../types/diary';
import { getOfflinePrompt } from '../../utils/aiHelpers';
import { getLocalInsightsParagraph } from '../../utils/diaryStats';
import {
  checkLocalAIAvailability,
  createLocalAISession,
  streamEntriesInsight,
  streamReflectionPrompt,
  suggestMoodAndTags,
  type ChromeLanguageModelSession,
} from '../../utils/localAI';
import { useStore } from '../../store/useStore';

interface LocalAIPanelProps {
  entryId: string | null;
  onClose: () => void;
}

const SYSTEM_PROMPT =
  'You are a calm, concise journaling companion running privately on the user’s own device. Never lecture or judge. Respond warmly and briefly.';

export function LocalAIPanel({ entryId, onClose }: LocalAIPanelProps) {
  const entries = useStore((s) => s.entries);
  const updateEntry = useStore((s) => s.updateEntry);
  const showToast = useStore((s) => s.showToast);

  const entry = entries.find((e) => e.id === entryId) || entries[entries.length - 1] || null;

  const [availability, setAvailability] = useState<LanguageModelAvailability>('unavailable');
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [promptSeed, setPromptSeed] = useState(0);
  const [promptOutput, setPromptOutput] = useState('');
  const [suggestion, setSuggestion] = useState<AISuggestionResult | null>(null);
  const [insightOutput, setInsightOutput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<ChromeLanguageModelSession | null>(null);

  useEffect(() => {
    void checkLocalAIAvailability().then(setAvailability);
    return () => {
      if (sessionRef.current) {
        try {
          sessionRef.current.destroy();
        } catch {
          // ignore destroy errors
        }
        sessionRef.current = null;
      }
    };
  }, []);

  const ensureSession = async (): Promise<ChromeLanguageModelSession> => {
    if (sessionRef.current) return sessionRef.current;
    const session = await createLocalAISession(SYSTEM_PROMPT, (p) => {
      setDownloadPct(Math.round(p * 100));
    });
    sessionRef.current = session;
    setAvailability('available');
    setDownloadPct(null);
    return session;
  };

  const handleDownloadModel = async () => {
    setBusy(true);
    setError(null);
    setAvailability('downloading');
    try {
      await ensureSession();
      showToast('On-device model is ready.');
    } catch (err) {
      setAvailability('unavailable');
      setError(err instanceof Error ? err.message : 'Could not initialize on-device model.');
    } finally {
      setBusy(false);
    }
  };

  const handleGeneratePrompt = async () => {
    setError(null);
    if (!entry) return;
    if (availability === 'available') {
      setBusy(true);
      setPromptOutput('');
      try {
        const session = await ensureSession();
        await streamReflectionPrompt(session, entry.mood, entry.content, setPromptOutput);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not generate prompt locally.');
        setPromptOutput(getOfflinePrompt(entry.mood, promptSeed));
        setPromptSeed((s) => s + 1);
      } finally {
        setBusy(false);
      }
    } else {
      setPromptOutput(getOfflinePrompt(entry.mood, promptSeed));
      setPromptSeed((s) => s + 1);
    }
  };

  const handleSuggestTags = async () => {
    if (!entry) return;
    setError(null);
    if (availability !== 'available') {
      setError('Live mood and tag analysis requires Chrome desktop with the Built-in Prompt API enabled.');
      return;
    }
    if (!entry.content.trim() && !entry.title.trim()) {
      setError('Write a few words on this page first so it can suggest tags and mood.');
      return;
    }
    setBusy(true);
    try {
      const session = await ensureSession();
      const result = await suggestMoodAndTags(session, entry.title, entry.content, entry.mood);
      if (result) setSuggestion(result);
      else setError('Could not parse structured suggestions from the local model.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze entry locally.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplySuggestion = async () => {
    if (!entry || !suggestion) return;
    const mergedTags = Array.from(new Set([...entry.tags, ...suggestion.tags])).slice(0, 8);
    await updateEntry(entry.id, { mood: suggestion.mood, tags: mergedTags });
    showToast('Suggested mood and tags applied.');
  };

  const handleInsights = async (days: 7 | 30) => {
    setError(null);
    const label = days === 7 ? 'weekly' : 'monthly';
    if (availability === 'available' && entries.length > 0) {
      setBusy(true);
      setInsightOutput('');
      try {
        const session = await ensureSession();
        await streamEntriesInsight(session, entries, label, setInsightOutput);
      } catch {
        setInsightOutput(getLocalInsightsParagraph(entries, days));
      } finally {
        setBusy(false);
      }
    } else {
      setInsightOutput(getLocalInsightsParagraph(entries, days));
    }
  };

  const handleInsertPrompt = async () => {
    if (!entry || !promptOutput.trim()) return;
    const addition = entry.content.trim() ? `\n\n${promptOutput.trim()}\n` : `${promptOutput.trim()}\n`;
    await updateEntry(entry.id, { content: `${entry.content}${addition}` });
    showToast('Prompt added to your page.');
  };

  const statusText =
    availability === 'available'
      ? 'On-Device AI · Ready'
      : availability === 'downloadable'
      ? 'On-Device AI · Ready to Download'
      : availability === 'downloading'
      ? `On-Device AI · Downloading${downloadPct !== null ? ` ${downloadPct}%` : '…'}`
      : 'Offline Prompts Active';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24201C]/35"
      role="dialog"
      aria-modal="true"
      aria-label="Private On-Device AI"
    >
      <div className="w-full max-w-md h-full bg-[#FAF7F2] border-l border-[#DFD8CD] shadow-2xl flex flex-col">
        <div className="p-5 border-b border-[#E5DDD0] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">
              Private Reflection
            </h2>
            <p className="mt-0.5 text-xs text-[#6B6258]">{statusText}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reflection panel"
            className="w-9 h-9 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {availability === 'downloadable' && (
            <div className="p-4 rounded-xl bg-[#E7EDE8] border border-[#C8D8CC]">
              <p className="text-xs text-[#283F32] leading-relaxed mb-3">
                Chrome’s built-in on-device model is available to download. Everything runs locally—zero journal text leaves your browser.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDownloadModel()}
                className="h-9 px-3.5 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download On-Device Model</span>
              </button>
            </div>
          )}

          {availability === 'unavailable' && (
            <p className="text-xs text-[#5C544B] bg-[#F1ECE3] border border-[#DFD8CD] rounded-xl p-3 leading-relaxed">
              Live Gemini Nano generation works on supported Chrome desktop builds with the Built-in Prompt API. Using curated offline reflection prompts and local summaries instead—no data leaves your device.
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          {/* 1. Reflection Prompt */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24201C] flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-[#A68653]" aria-hidden="true" />
                <span>Reflection Prompt</span>
              </h3>
              <button
                type="button"
                disabled={busy || !entry}
                onClick={() => void handleGeneratePrompt()}
                className="h-8 px-3 rounded-lg bg-[#FBF3E2] border border-[#E7D5AE] text-[#734F12] text-xs font-medium hover:bg-[#F5E6C6] transition flex items-center gap-1.5"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{promptOutput ? 'Another' : 'Suggest'}</span>
              </button>
            </div>
            {promptOutput && (
              <div className="p-4 rounded-xl bg-white border border-[#DFD8CD] space-y-2.5">
                <p className="font-editorial italic text-[15px] text-[#24201C] leading-relaxed">
                  “{promptOutput}”
                </p>
                <button
                  type="button"
                  onClick={() => void handleInsertPrompt()}
                  className="text-xs font-medium text-[#3F5B4B] hover:underline"
                >
                  Insert onto current page
                </button>
              </div>
            )}
          </section>

          {/* 2. Page Summary & Mood/Tag Suggestion */}
          <section className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24201C] flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#3B6578]" aria-hidden="true" />
                <span>Mood & Tag Suggestion</span>
              </h3>
              <button
                type="button"
                disabled={busy || !entry || availability !== 'available'}
                title={availability !== 'available' ? 'Requires supported Chrome desktop with LanguageModel API' : undefined}
                onClick={() => void handleSuggestTags()}
                className="h-8 px-3 rounded-lg bg-[#E9F1F4] border border-[#C7DCE4] text-[#244A5B] text-xs font-medium hover:bg-[#DAE8EE] transition disabled:opacity-45"
              >
                Analyze Page
              </button>
            </div>

            {suggestion && (
              <div className="p-3.5 rounded-xl bg-white border border-[#DFD8CD] space-y-2.5">
                <p className="text-xs text-[#4D453D]">{suggestion.summary}</p>
                <div className="flex items-center flex-wrap gap-2 text-xs text-[#5C544B]">
                  <span className="font-medium" style={{ color: MOOD_MAP[suggestion.mood].text }}>
                    {MOOD_MAP[suggestion.mood].label}
                  </span>
                  {suggestion.tags.map((t) => (
                    <span key={t}>#{t}</span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleApplySuggestion()}
                  className="h-8 px-3 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium"
                >
                  Apply to Page
                </button>
              </div>
            )}
          </section>

          {/* 3. Weekly / Monthly Insights */}
          <section className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
            <h3 className="text-sm font-semibold text-[#24201C] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#3F5B4B]" aria-hidden="true" />
              <span>Private Insights</span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleInsights(7)}
                className="flex-1 h-9 rounded-lg bg-[#E7EDE8] border border-[#C8D8CC] text-[#283F32] text-xs font-medium hover:bg-[#D9E4DB] transition"
              >
                Weekly Summary
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleInsights(30)}
                className="flex-1 h-9 rounded-lg bg-[#E9F1F4] border border-[#C7DCE4] text-[#244A5B] text-xs font-medium hover:bg-[#DAE8EE] transition"
              >
                Monthly Summary
              </button>
            </div>
            {insightOutput && (
              <div className="p-3.5 rounded-xl bg-white border border-[#DFD8CD]">
                <p className="text-xs text-[#3D362F] leading-relaxed">{insightOutput}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
