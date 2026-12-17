import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      data-testid="offline-indicator"
      className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/95 border border-amber-200 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3 h-3 shrink-0" />
      <span>Mode hors ligne · Solo disponible</span>
    </div>
  );
}
