import { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, X } from 'lucide-react';

export function OfflineBanner() {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const on = () => { setOffline(false); setDismissed(false); };
    const off = () => { setOffline(true); setDismissed(false); };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (!offline || dismissed) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-lg dark:border-amber-500/40 dark:bg-amber-900/30">
      <WifiOff size={20} className="flex-shrink-0 text-amber-600 dark:text-amber-400" />
      <p className="flex-1 text-sm font-medium text-amber-800 dark:text-amber-300">
        Sem conexão. Os dados exibidos podem estar desatualizados.
      </p>
      <button
        onClick={() => setDismissed(true)}
        className="flex-shrink-0 rounded p-1 text-amber-600 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-800/40"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export function UpdateBanner({ onUpdate }: { onUpdate: () => void }) {
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 shadow-lg dark:border-blue-500/40 dark:bg-blue-900/30">
      <RefreshCw size={20} className="flex-shrink-0 text-blue-600 dark:text-blue-400" />
      <p className="flex-1 text-sm font-medium text-blue-800 dark:text-blue-300">
        Nova versão disponível!
      </p>
      <button
        onClick={onUpdate}
        className="flex-shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
      >
        Atualizar
      </button>
    </div>
  );
}
