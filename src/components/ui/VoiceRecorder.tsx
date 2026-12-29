import { useEffect, useRef, useState } from 'react';
import { Mic, Save, Square, Trash2, X } from 'lucide-react';
import { useStore } from '../../store/useStore';

interface VoiceRecorderProps {
  entryId: string;
  onClose: () => void;
}

export function VoiceRecorder({ entryId, onClose }: VoiceRecorderProps) {
  const addAttachment = useStore((s) => s.addAttachment);
  const showToast = useStore((s) => s.showToast);

  const [status, setStatus] = useState<'idle' | 'recording' | 'preview'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('audio/webm');
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopStream();
  }, []);

  const handleStart = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferred = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const mr = new MediaRecorder(stream, MediaRecorder.isTypeSupported(preferred) ? { mimeType: preferred } : undefined);
      setMimeType(mr.mimeType || 'audio/webm');
      chunksRef.current = [];
      mediaRecorderRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          setAudioDataUrl(String(reader.result));
          setStatus('preview');
        };
        reader.readAsDataURL(blob);
        stopStream();
      };

      mr.start();
      setSeconds(0);
      setStatus('recording');
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone access was denied. Allow it in your browser settings to record voice notes.');
    }
  };

  const handleStop = () => {
    mediaRecorderRef.current?.stop();
  };

  const handleSave = async () => {
    if (!audioDataUrl) return;
    await addAttachment(entryId, {
      id: `voice-${Date.now()}`,
      type: 'voice',
      dataUrl: audioDataUrl,
      mimeType,
      durationSec: seconds,
      caption: caption.trim() || 'Voice reflection',
      createdAt: Date.now(),
    });
    showToast('Voice note encrypted and saved to page.');
    onClose();
  };

  const formatSec = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24201C]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Voice note recorder"
    >
      <div className="w-full max-w-sm bg-[#FAF7F2] rounded-2xl border border-[#DFD8CD] shadow-[0_28px_60px_-20px_rgba(34,27,20,0.34)] p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">Voice Note</h2>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Close voice recorder"
            className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#6B6258] mb-5 leading-relaxed">
          Recordings stay strictly local and encrypted inside your browser alongside this journal page.
        </p>

        {error && (
          <p role="alert" className="mb-4 text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
            {error}
          </p>
        )}

        <div className="flex flex-col items-center py-6 rounded-xl bg-[#F1ECE3] border border-[#DFD8CD]">
          <div className="text-3xl font-tabular font-semibold text-[#24201C] mb-4">
            {formatSec(seconds)}
          </div>

          {status === 'idle' && (
            <button
              type="button"
              onClick={() => void handleStart()}
              className="h-11 px-5 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-sm font-medium hover:bg-[#31493B] transition flex items-center gap-2"
            >
              <Mic className="w-4 h-4" />
              <span>Start Recording</span>
            </button>
          )}

          {status === 'recording' && (
            <button
              type="button"
              onClick={handleStop}
              className="h-11 px-5 rounded-lg bg-[#8E3C24] text-white text-sm font-medium hover:bg-[#73301C] transition flex items-center gap-2"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop Recording</span>
            </button>
          )}

          {status === 'preview' && audioDataUrl && (
            <div className="w-full px-4 space-y-3">
              <audio controls src={audioDataUrl} className="w-full h-9" />
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setAudioDataUrl(null);
                    setSeconds(0);
                    setStatus('idle');
                  }}
                  className="h-9 px-3 rounded-lg bg-white border border-[#D4CCC0] text-xs font-medium text-[#5C544B] flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Discard</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {status === 'preview' && (
          <div className="mt-4 flex items-center gap-2">
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Label this voice note…"
              className="flex-1 h-10 px-3 rounded-lg border border-[#D4CCC0] text-xs bg-white focus:outline-none focus:border-[#3F5B4B]"
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              className="h-10 px-4 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium hover:bg-[#31493B] transition flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
