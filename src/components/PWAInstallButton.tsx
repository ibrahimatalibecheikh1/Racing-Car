import { useState } from 'react';
import { Download, Smartphone, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        tabIndex={-1}
        data-testid="pwa-install-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          void install();
        }}
        title="Installer l'application sur votre téléphone"
        aria-label="Installer l'application"
        className="flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 text-emerald-200 text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all shrink-0"
      >
        <Download className="w-3 h-3 shrink-0" />
        <span>Installer</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          tabIndex={-1}
          data-testid="pwa-ios-install-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            setShowIOSGuide(true);
          }}
          title="Installer sur iPhone / iPad"
          aria-label="Installer sur iPhone"
          className="flex items-center gap-1 px-2 py-1 rounded-lg border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 active:scale-95 text-cyan-200 text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all shrink-0"
        >
          <Smartphone className="w-3 h-3 shrink-0" />
          <span>App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
          >
            <div className="w-full max-w-[320px] rounded-2xl border border-cyan-400/40 bg-[#0b1222] p-4 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 id="ios-install-title" className="text-sm font-black italic uppercase tracking-wider text-white">
                  Installer sur iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-black text-cyan-300">1.</span>
                  <span>
                    Touchez le bouton <strong className="text-white inline-flex items-center gap-1"><Share className="w-3 h-3" /> Partager</strong> dans la barre Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-black text-cyan-300">2.</span>
                  <span>
                    Faites défiler et sélectionnez <strong className="text-white">Sur l’écran d’accueil</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black italic uppercase tracking-wider text-xs cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
