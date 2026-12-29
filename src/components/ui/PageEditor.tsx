import { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  Bookmark,
  Calendar,
  ChevronDown,
  Grid,
  Image as ImageIcon,
  Mic,
  Pencil,
  Plus,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { MOODS, MOOD_MAP, type DiaryEntry, type MoodId, type PaperStyle } from '../../types/diary';
import { formatEntryDateHeading, formatTimestamp, normalizeTag } from '../../utils/diaryStats';
import { compressImageFile } from '../../utils/imageCompress';
import { useStore } from '../../store/useStore';

interface PageEditorProps {
  entry: DiaryEntry;
  entryNumber: number;
  side: 'left' | 'right' | 'single';
  onOpenDoodle: (entryId: string) => void;
  onOpenVoice: (entryId: string) => void;
  onOpenAI: (entryId: string) => void;
}

const PAPER_ORDER: PaperStyle[] = ['ruled', 'dotted', 'plain'];

export function PageEditor({
  entry,
  entryNumber,
  side,
  onOpenDoodle,
  onOpenVoice,
  onOpenAI,
}: PageEditorProps) {
  const settings = useStore((s) => s.settings);
  const activeEntryId = useStore((s) => s.activeEntryId);
  const focusTitleSignal = useStore((s) => s.focusTitleSignal);

  const updateEntry = useStore((s) => s.updateEntry);
  const deleteEntry = useStore((s) => s.deleteEntry);
  const toggleBookmark = useStore((s) => s.toggleBookmark);
  const addAttachment = useStore((s) => s.addAttachment);
  const removeAttachment = useStore((s) => s.removeAttachment);
  const updateSettings = useStore((s) => s.updateSettings);
  const showToast = useStore((s) => s.showToast);

  const [tagDraft, setTagDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moodMenuOpen, setMoodMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const moodMenuRef = useRef<HTMLDivElement>(null);

  const dateInfo = formatEntryDateHeading(entry.dateKey);
  const moodMeta = MOOD_MAP[entry.mood] || MOOD_MAP.calm;
  const paperStyle: PaperStyle = settings.paperStyle || 'ruled';

  // Auto-expand writing textarea so content flows cleanly inside the page scroll without nested clipping
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(280, el.scrollHeight)}px`;
  }, [entry.content, entry.id, paperStyle]);

  // Auto-focus title input when a brand new page is created
  useEffect(() => {
    if (focusTitleSignal > 0 && activeEntryId === entry.id) {
      const t = window.setTimeout(() => {
        titleInputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(t);
    }
  }, [focusTitleSignal, activeEntryId, entry.id]);

  // Close mood dropdown on outside click
  useEffect(() => {
    if (!moodMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (moodMenuRef.current && !moodMenuRef.current.contains(e.target as Node)) {
        setMoodMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [moodMenuOpen]);

  const handlePhotoSelect = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    try {
      const { dataUrl, mimeType } = await compressImageFile(files[0]);
      const rotation = (Math.random() - 0.5) * 6;
      await addAttachment(entry.id, {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'photo',
        dataUrl,
        mimeType,
        caption: files[0].name.replace(/\.[^.]+$/, '').slice(0, 28),
        rotationDeg: rotation,
        createdAt: Date.now(),
      });
      showToast('Photo added to this page.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add photo.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddTag = () => {
    const clean = normalizeTag(tagDraft);
    if (!clean || entry.tags.includes(clean)) {
      setTagDraft('');
      return;
    }
    void updateEntry(entry.id, { tags: [...entry.tags, clean] });
    setTagDraft('');
  };

  const handleRemoveTag = (tag: string) => {
    void updateEntry(entry.id, { tags: entry.tags.filter((t) => t !== tag) });
  };

  const cyclePaperStyle = () => {
    const nextIdx = (PAPER_ORDER.indexOf(paperStyle) + 1) % PAPER_ORDER.length;
    void updateSettings({ paperStyle: PAPER_ORDER[nextIdx] });
  };

  const paperClass =
    paperStyle === 'dotted' ? 'dot-paper' : paperStyle === 'plain' ? 'plain-paper' : 'ruled-paper';

  const creaseClass =
    side === 'left' ? 'page-crease-left' : side === 'right' ? 'page-crease-right' : '';

  return (
    <article
      className={`relative h-full w-full paper-grain flex flex-col justify-between overflow-hidden ${creaseClass}`}
      aria-label={`Diary page ${entryNumber} for ${dateInfo.shortDate}`}
    >
      {/* Brass-ochre ribbon bookmark notch when bookmarked */}
      {entry.bookmarked && (
        <div
          className="absolute top-0 right-7 w-4 h-9 bg-[#A68653] shadow-xs pointer-events-none z-10"
          style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
          aria-hidden="true"
        />
      )}

      <div className="flex-1 overflow-y-auto px-5 sm:px-8 pt-6 pb-4">
        {/* Clean editorial date header — unboxed metadata with typographic separators */}
        <header className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#E6DFD3]">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#6B6258] font-tabular">
              <span>Page {entryNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{dateInfo.dayName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTimestamp(entry.createdAt)}</span>
              {entry.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#3F5B4B]">Sample</span>
                </>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="flex items-baseline gap-2">
                <h2 className="font-editorial text-2xl sm:text-[26px] font-semibold text-[#24201C] leading-tight">
                  {dateInfo.monthDay}
                </h2>
                <span className="font-editorial text-lg text-[#8A8074]">{dateInfo.year}</span>
              </div>
              <label
                className="relative w-7 h-7 rounded-md flex items-center justify-center text-[#7A7166] hover:bg-[#ECE6DA] hover:text-[#24201C] transition cursor-pointer shrink-0"
                title="Change entry date"
              >
                <Calendar className="w-3.5 h-3.5 pointer-events-none" aria-hidden="true" />
                <input
                  type="date"
                  aria-label="Change entry date"
                  value={entry.dateKey}
                  onChange={(e) => {
                    if (e.target.value) {
                      void updateEntry(entry.id, { dateKey: e.target.value });
                    }
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 pr-3">
            <button
              type="button"
              onClick={() => void toggleBookmark(entry.id)}
              aria-label={entry.bookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              aria-pressed={entry.bookmarked}
              title={entry.bookmarked ? 'Remove bookmark' : 'Bookmark page'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
                entry.bookmarked
                  ? 'bg-[#FBF3E2] text-[#8E6F3C]'
                  : 'text-[#7A7166] hover:bg-[#ECE6DA] hover:text-[#24201C]'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={entry.bookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete((v) => !v)}
              aria-label={`Delete entry '${entry.title || dateInfo.shortDate}'`}
              title="Delete page"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7A7166] hover:bg-[#F6EBE6] hover:text-[#8E3C24] transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </header>

        {confirmDelete && (
          <div className="mt-3 p-3 rounded-lg bg-[#F6EBE6] border border-[#E3C8BC] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#6D3725] font-medium">Delete this page permanently from this device?</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 rounded-md bg-white text-[#4D453D] border border-[#E3C8BC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  void deleteEntry(entry.id);
                }}
                className="px-2.5 py-1.5 rounded-md bg-[#8E3C24] text-white font-medium hover:bg-[#73301C]"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Calm distraction-free title & writing canvas */}
        <input
          ref={titleInputRef}
          type="text"
          value={entry.title}
          onChange={(e) => void updateEntry(entry.id, { title: e.target.value })}
          placeholder="Give this page a title…"
          aria-label="Entry title"
          className="mt-5 w-full bg-transparent font-editorial text-xl sm:text-[23px] font-medium text-[#24201C] placeholder:text-[#A89E91] focus:outline-none"
        />

        <textarea
          ref={contentRef}
          value={entry.content}
          onChange={(e) => void updateEntry(entry.id, { content: e.target.value })}
          placeholder="Write freely—everything stays encrypted on your device…"
          aria-label="Entry content"
          rows={10}
          className={`mt-2 w-full bg-transparent ${paperClass} text-[15px] text-[#35302A] placeholder:text-[#A89E91] focus:outline-none resize-none overflow-hidden min-h-[280px]`}
        />

        {/* Attachments: Polaroids, doodles, and voice notes */}
        {entry.attachments.length > 0 && (
          <div className="mt-4 space-y-4">
            {entry.attachments.some((a) => a.type === 'photo' || a.type === 'doodle') && (
              <div className="flex flex-wrap gap-4 pt-1">
                {entry.attachments
                  .filter((a) => a.type === 'photo' || a.type === 'doodle')
                  .map((att, idx) => {
                    const deg = att.rotationDeg ?? (idx % 2 === 0 ? -1.8 : 1.6);
                    return (
                      <figure
                        key={att.id}
                        className="relative group bg-white p-2 pb-7 rounded-xs border border-[#DFD8CD] shadow-[0_10px_24px_-12px_rgba(34,27,20,0.28)] max-w-[190px] transition-transform hover:scale-[1.02] hover:z-10"
                        style={{ transform: `rotate(${deg}deg)` }}
                      >
                        <button
                          type="button"
                          onClick={() => void removeAttachment(entry.id, att.id)}
                          aria-label={`Remove ${att.type}`}
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#24201C] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition shadow"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <img
                          src={att.dataUrl}
                          alt={att.caption || (att.type === 'doodle' ? 'Hand-drawn doodle' : 'Diary photo')}
                          referrerPolicy="no-referrer"
                          className="w-[168px] h-[132px] object-cover bg-[#F3EFE7]"
                        />
                        <figcaption className="mt-1.5 text-[11px] font-editorial italic text-[#5C544B] text-center truncate px-1">
                          {att.caption || (att.type === 'doodle' ? 'Sketch note' : 'Captured moment')}
                        </figcaption>
                      </figure>
                    );
                  })}
              </div>
            )}

            {entry.attachments
              .filter((a) => a.type === 'voice')
              .map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F1ECE3] border border-[#DFD8CD]"
                >
                  <div className="w-8 h-8 rounded-md bg-[#E7EDE8] text-[#3F5B4B] flex items-center justify-center shrink-0">
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-[#24201C] truncate">
                      {att.caption || 'Voice reflection'}
                      {att.durationSec ? ` · ${Math.round(att.durationSec)}s` : ''}
                    </div>
                    <audio controls src={att.dataUrl} className="w-full h-8 mt-1" />
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeAttachment(entry.id, att.id)}
                    aria-label="Remove voice note"
                    className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B6258] hover:bg-white transition shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        )}

        {/* Quiet inline unboxed tags */}
        <div className="mt-5 pt-3 border-t border-[#EAE3D8] flex items-center flex-wrap gap-2">
          {entry.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleRemoveTag(tag)}
              aria-label={`Remove tag #${tag}`}
              className="group inline-flex items-center gap-1 text-xs text-[#5C544B] hover:text-[#24201C] transition"
            >
              <span>#{tag}</span>
              <X className="w-3 h-3 opacity-0 group-hover:opacity-80 focus:opacity-100" />
            </button>
          ))}
          <div className="inline-flex items-center gap-1">
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="+ add tag"
              aria-label="Add tag"
              className="w-20 bg-transparent text-xs text-[#5C544B] placeholder:text-[#9C9285] focus:outline-none focus:w-28 transition-all py-0.5"
            />
            {tagDraft.trim() && (
              <button
                type="button"
                onClick={handleAddTag}
                aria-label="Confirm add tag"
                className="w-5 h-5 rounded bg-[#3F5B4B] text-white flex items-center justify-center"
              >
                <Plus className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Slim, calm bottom toolbar: Attachments · Mood selector · Paper toggle · Reflect */}
      <footer className="px-3 sm:px-8 py-2.5 border-t border-[#E6DFD3] bg-[#F6F2EB] flex items-center justify-between gap-2 flex-nowrap">
        <div className="flex items-center gap-1 min-w-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handlePhotoSelect(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Add photo"
            aria-label="Add photo"
            className="h-9 sm:h-8 px-2.5 rounded-md text-xs font-medium text-[#4D453D] hover:bg-[#E7E1D6] transition flex items-center gap-1 whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#3F5B4B]" aria-hidden="true" />
            <span className="hidden sm:inline">Photo</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDoodle(entry.id)}
            title="Sketch doodle"
            aria-label="Sketch doodle"
            className="h-9 sm:h-8 px-2.5 rounded-md text-xs font-medium text-[#4D453D] hover:bg-[#E7E1D6] transition flex items-center gap-1 whitespace-nowrap"
          >
            <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#3B6578]" aria-hidden="true" />
            <span className="hidden sm:inline">Doodle</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenVoice(entry.id)}
            title="Record voice note"
            aria-label="Record voice note"
            className="h-9 sm:h-8 px-2.5 rounded-md text-xs font-medium text-[#4D453D] hover:bg-[#E7E1D6] transition flex items-center gap-1 whitespace-nowrap"
          >
            <Mic className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#8E6F3C]" aria-hidden="true" />
            <span className="hidden sm:inline">Voice</span>
          </button>

          {/* Compact mood dropdown popover */}
          <div className="relative" ref={moodMenuRef}>
            <button
              type="button"
              onClick={() => setMoodMenuOpen((v) => !v)}
              aria-label="Entry mood"
              aria-expanded={moodMenuOpen}
              className="h-8 px-2 sm:px-2.5 rounded-md text-[11px] sm:text-xs font-medium text-[#3D362F] hover:bg-[#E7E1D6] transition flex items-center gap-1.5 whitespace-nowrap"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: moodMeta.dot }}
                aria-hidden="true"
              />
              <span>{moodMeta.label}</span>
              <ChevronDown className="w-3 h-3 text-[#7A7166]" aria-hidden="true" />
            </button>

            {moodMenuOpen && (
              <div
                role="menu"
                aria-label="Select mood"
                className="absolute bottom-10 left-0 z-30 w-36 p-1.5 rounded-xl bg-[#FAF7F2] border border-[#D7CFC2] shadow-lg space-y-0.5"
              >
                {MOODS.map((m) => {
                  const active = entry.mood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void updateEntry(entry.id, { mood: m.id as MoodId });
                        setMoodMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs text-left flex items-center gap-2 transition ${
                        active ? 'bg-[#E7EDE8] text-[#24201C] font-medium' : 'text-[#5C544B] hover:bg-[#EFEAE0]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: m.dot }}
                        aria-hidden="true"
                      />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={cyclePaperStyle}
            title={`Paper style: ${paperStyle} (click to cycle)`}
            aria-label={`Paper style: ${paperStyle}`}
            className="hidden sm:flex h-8 w-8 rounded-md text-[#6B6258] hover:bg-[#E7E1D6] hover:text-[#24201C] transition items-center justify-center"
          >
            {paperStyle === 'ruled' ? (
              <AlignLeft className="w-3.5 h-3.5" />
            ) : paperStyle === 'dotted' ? (
              <Grid className="w-3.5 h-3.5" />
            ) : (
              <Square className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenAI(entry.id)}
            className="h-8 px-2.5 rounded-md bg-[#E7EDE8] text-[#283F32] hover:bg-[#D9E4DB] text-[11px] sm:text-xs font-medium transition flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reflect</span>
          </button>
        </div>
      </footer>
    </article>
  );
}
