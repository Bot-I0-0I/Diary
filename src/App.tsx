import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from './store/useStore';
import { Scene } from './components/canvas/Scene';
import { LockScreen } from './components/ui/LockScreen';
import { HUD } from './components/ui/HUD';
import { DiaryBook } from './components/ui/DiaryBook';
import { EntriesIndexDrawer } from './components/ui/EntriesIndexDrawer';
import { CalendarDrawer } from './components/ui/CalendarDrawer';
import { MoodStats } from './components/ui/MoodStats';
import { DoodleModal } from './components/ui/DoodleModal';
import { VoiceRecorder } from './components/ui/VoiceRecorder';
import { LocalAIPanel } from './components/ui/LocalAIPanel';
import { GoogleTasksDrawer } from './components/ui/GoogleTasksDrawer';
import { SettingsModal } from './components/ui/SettingsModal';
import { OfflineIndicator } from './components/ui/OfflineIndicator';

export default function App() {
  const isBooted = useStore((s) => s.isBooted);
  const isUnlocked = useStore((s) => s.isUnlocked);
  const isOpeningBook = useStore((s) => s.isOpeningBook);
  const settings = useStore((s) => s.settings);
  const activeModal = useStore((s) => s.activeModal);
  const toastMessage = useStore((s) => s.toastMessage);
  const pointerTilt = useStore((s) => s.pointerTilt);
  const lastActivityAt = useStore((s) => s.lastActivityAt);

  const boot = useStore((s) => s.boot);
  const lock = useStore((s) => s.lock);
  const finishOpeningAnimation = useStore((s) => s.finishOpeningAnimation);
  const setActiveModal = useStore((s) => s.setActiveModal);
  const touchActivity = useStore((s) => s.touchActivity);
  const setPointerTilt = useStore((s) => s.setPointerTilt);

  const [modalEntryId, setModalEntryId] = useState<string | null>(null);

  useEffect(() => {
    void boot();
  }, [boot]);

  useEffect(() => {
    document.body.dataset.state = !isBooted ? 'booting' : isUnlocked ? 'unlocked' : 'locked';
  }, [isBooted, isUnlocked]);

  useEffect(() => {
    if (!isOpeningBook) return;
    const timer = window.setTimeout(() => {
      finishOpeningAnimation();
    }, 580);
    return () => window.clearTimeout(timer);
  }, [isOpeningBook, finishOpeningAnimation]);

  useEffect(() => {
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        setPointerTilt(nx, ny);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [setPointerTilt]);

  useEffect(() => {
    if (!isUnlocked) return;

    const bump = () => touchActivity();
    window.addEventListener('keydown', bump, { passive: true });
    window.addEventListener('pointerdown', bump, { passive: true });

    const interval = window.setInterval(() => {
      const mins = settings.autoLockMinutes;
      if (mins > 0 && Date.now() - useStore.getState().lastActivityAt > mins * 60_000) {
        lock();
      }
    }, 10_000);

    const onVisibility = () => {
      if (document.hidden && settings.lockOnTabBlur) {
        lock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', bump);
      window.removeEventListener('pointerdown', bump);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isUnlocked, settings.autoLockMinutes, settings.lockOnTabBlur, lastActivityAt, touchActivity, lock]);

  useEffect(() => {
    if (activeModal === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, setActiveModal]);

  const openForEntry = (modal: 'doodle' | 'voice' | 'ai', entryId: string) => {
    setModalEntryId(entryId);
    setActiveModal(modal);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden select-none sm:select-auto bg-[#F3EFE7]">
      {/* Live 3D Walnut Writing Desk Scene on lock & book-opening transition */}
      {(!isUnlocked || isOpeningBook) && (
        <Scene
          themeId={settings.coverTheme}
          ownerName={settings.ownerName}
          showHeroBook={true}
          isBookOpen={isOpeningBook || isUnlocked}
          pointerTilt={pointerTilt}
        />
      )}

      {!isBooted ? (
        <div className="relative z-10 min-h-screen flex items-center justify-center">
          <p className="font-editorial text-xl text-[#5C544B]">Opening PastelPage…</p>
        </div>
      ) : !isUnlocked ? (
        <LockScreen />
      ) : (
        <div className="relative z-10 min-h-screen w-full">
          <HUD />
          <AnimatePresence>
            {!isOpeningBook && (
              <motion.main
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="min-h-screen w-full flex flex-col"
              >
                <DiaryBook
                  onOpenDoodle={(id) => openForEntry('doodle', id)}
                  onOpenVoice={(id) => openForEntry('voice', id)}
                  onOpenAI={(id) => openForEntry('ai', id)}
                />
              </motion.main>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Drawers & Modals */}
      {isUnlocked && activeModal === 'index' && (
        <EntriesIndexDrawer onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'calendar' && (
        <CalendarDrawer onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'stats' && (
        <MoodStats onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'doodle' && modalEntryId && (
        <DoodleModal entryId={modalEntryId} onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'voice' && modalEntryId && (
        <VoiceRecorder entryId={modalEntryId} onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'ai' && (
        <LocalAIPanel entryId={modalEntryId} onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'tasks' && (
        <GoogleTasksDrawer onClose={() => setActiveModal('none')} />
      )}
      {isUnlocked && activeModal === 'settings' && (
        <SettingsModal onClose={() => setActiveModal('none')} />
      )}

      {/* Quiet Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            role="status"
            className="fixed bottom-16 sm:bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#24201C] text-[#FAF7F2] text-xs font-medium shadow-lg"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />
    </div>
  );
}
