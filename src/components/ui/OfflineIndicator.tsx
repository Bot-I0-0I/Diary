import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 sm:bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg bg-[#24201C] px-3.5 py-2 text-xs font-medium text-[#FAF7F2] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E7D5AE]" aria-hidden="true" />
      <span>Offline mode — local journal stays fully available</span>
    </div>
  );
}
