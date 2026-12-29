import { useEffect, useRef, useState } from 'react';
import { Eraser, Pen, RotateCcw, Save, X } from 'lucide-react';
import { useStore } from '../../store/useStore';

const INK_SWATCHES = [
  { name: 'Espresso', value: '#24201C' },
  { name: 'Forest Sage', value: '#3F5B4B' },
  { name: 'Slate Navy', value: '#35485E' },
  { name: 'Terracotta', value: '#9A523B' },
  { name: 'Antique Brass', value: '#A68653' },
  { name: 'Pewter', value: '#6A6576' },
];

interface DoodleModalProps {
  entryId: string;
  onClose: () => void;
}

export function DoodleModal({ entryId, onClose }: DoodleModalProps) {
  const addAttachment = useStore((s) => s.addAttachment);
  const showToast = useStore((s) => s.showToast);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState(INK_SWATCHES[1].value);
  const [brushSize, setBrushSize] = useState(4);
  const [isEraser, setIsEraser] = useState(false);
  const [caption, setCaption] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = true;
    lastPointRef.current = getPos(e);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getPos(e);
    const prev = lastPointRef.current || pt;

    ctx.strokeStyle = isEraser ? '#FAF7F2' : color;
    ctx.lineWidth = isEraser ? brushSize * 3.2 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handleUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    await addAttachment(entryId, {
      id: `doodle-${Date.now()}`,
      type: 'doodle',
      dataUrl,
      mimeType: 'image/png',
      caption: caption.trim() || 'Hand-drawn sketch',
      rotationDeg: (Math.random() - 0.5) * 5,
      createdAt: Date.now(),
    });
    showToast('Doodle saved onto your page.');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24201C]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Doodle sketch pad"
    >
      <div className="w-full max-w-lg bg-[#FAF7F2] rounded-2xl border border-[#DFD8CD] shadow-[0_28px_60px_-20px_rgba(34,27,20,0.34)] p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">Sketch Pad</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sketch pad"
            className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={560}
          height={360}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          data-testid="doodle-canvas"
          className="w-full aspect-[14/9] rounded-xl border border-[#D4CCC0] bg-[#FAF7F2] touch-none cursor-crosshair shadow-inner"
        />

        <div className="mt-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-1.5">
            {INK_SWATCHES.map((ink) => (
              <button
                key={ink.value}
                type="button"
                aria-label={`Color ${ink.name}`}
                onClick={() => {
                  setColor(ink.value);
                  setIsEraser(false);
                }}
                className={`w-7 h-7 rounded-full border-2 transition ${
                  !isEraser && color === ink.value ? 'border-[#24201C] scale-110' : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: ink.value }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsEraser(false)}
              aria-label="Pen tool"
              aria-pressed={!isEraser}
              className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                !isEraser ? 'bg-[#3F5B4B] text-[#FAF7F2]' : 'bg-[#ECE6DA] text-[#5C544B]'
              }`}
            >
              <Pen className="w-3.5 h-3.5" />
              <span>Pen</span>
            </button>
            <button
              type="button"
              onClick={() => setIsEraser(true)}
              aria-label="Eraser tool"
              aria-pressed={isEraser}
              className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                isEraser ? 'bg-[#3F5B4B] text-[#FAF7F2]' : 'bg-[#ECE6DA] text-[#5C544B]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Eraser</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear sketch"
              className="h-8 px-2.5 rounded-lg bg-[#F6EBE6] text-[#7B3422] text-xs font-medium flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <label htmlFor="brush-size" className="text-xs text-[#6B6258] whitespace-nowrap font-tabular">
            Size {brushSize}px
          </label>
          <input
            id="brush-size"
            type="range"
            min={2}
            max={16}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="flex-1 accent-[#3F5B4B]"
          />
        </div>

        <div className="mt-4 flex items-center gap-2">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Optional polaroid caption…"
            className="flex-1 h-10 px-3 rounded-lg border border-[#D4CCC0] text-xs bg-white focus:outline-none focus:border-[#3F5B4B]"
          />
          <button
            type="button"
            onClick={() => void handleSave()}
            className="h-10 px-4 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium hover:bg-[#31493B] transition flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save to Page</span>
          </button>
        </div>
      </div>
    </div>
  );
}
