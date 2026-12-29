import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`h-9 px-3 rounded-lg bg-[#E9F1F4] text-[#244A5B] hover:bg-[#DAE8EE] text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap ${
          compact ? 'w-full justify-center' : ''
        }`}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`h-9 px-3 rounded-lg bg-[#E9F1F4] text-[#244A5B] hover:bg-[#DAE8EE] text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap ${
            compact ? 'w-full justify-center' : ''
          }`}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add to Home</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24201C]/40 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#FAF7F2] border border-[#DFD8CD] p-6 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-editorial text-xl font-semibold text-[#24201C]">
                  Install on iPhone or iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[#5C544B] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-10 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-sm font-medium"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
