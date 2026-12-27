import { useEffect } from 'react';
import { X, Cloud, CloudUpload, CloudDownload, LogOut, CheckCircle2, AlertCircle } from 'lucide-react';
import type { User } from '../firebase/firebase';

interface GoogleSaveModalProps {
  open: boolean;
  user: User | null;
  busy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  lastSyncedLabel: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveCloud: () => void;
  onLoadCloud: () => void;
  onClose: () => void;
}

export function GoogleSaveModal({
  open,
  user,
  busy,
  statusMessage,
  errorMessage,
  lastSyncedLabel,
  onSignIn,
  onSignOut,
  onSaveCloud,
  onLoadCloud,
  onClose,
}: GoogleSaveModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid="google-save-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-save-title"
      className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-black/82 pointer-events-auto"
    >
      <div className="w-full max-w-[440px] rounded-2xl border border-cyan-400/50 bg-[#091224] text-slate-100 shadow-2xl overflow-hidden animate-modal-in">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-[#0c1830]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="google-save-title"
                className="text-sm font-black italic uppercase tracking-wider text-white truncate"
              >
                Sauvegarde Google
              </h2>
              <p className="text-[10px] text-slate-300 truncate">
                Synchronisation cloud multi-appareils
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="google-save-close-btn"
            onClick={onClose}
            aria-label="Fermer la sauvegarde Google"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 flex flex-col gap-2.5">
          {!user ? (
            <>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                Connectez votre compte Google pour sauvegarder automatiquement vos pièces, diamants,
                voitures, améliorations, trophées, records et classement en ligne sur tous vos
                téléphones et ordinateurs.
              </p>
              <button
                type="button"
                data-testid="google-signin-btn"
                disabled={busy}
                onClick={onSignIn}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer disabled:opacity-60"
              >
                <Cloud className="w-4 h-4 text-emerald-600" />
                <span>{busy ? 'Connexion…' : 'Se connecter avec Google'}</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-400/40">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-white truncate">
                      {user.displayName || 'Compte Google connecté'}
                    </div>
                    <div className="text-[9.5px] text-emerald-200/90 truncate">
                      {user.email || 'Synchronisation active'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={busy}
                  aria-label="Déconnecter le compte Google"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/30 text-slate-200 hover:text-rose-200 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>

              {lastSyncedLabel && (
                <div className="text-[10px] text-slate-300 text-center">
                  Dernière sauvegarde : <span className="font-bold text-cyan-300">{lastSyncedLabel}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="google-save-upload-btn"
                  disabled={busy}
                  onClick={onSaveCloud}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black italic uppercase text-[11px] tracking-wider cursor-pointer disabled:opacity-60"
                >
                  <CloudUpload className="w-4 h-4 shrink-0" />
                  <span>Sauvegarder</span>
                </button>
                <button
                  type="button"
                  data-testid="google-save-restore-btn"
                  disabled={busy}
                  onClick={onLoadCloud}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 font-black italic uppercase text-[11px] tracking-wider cursor-pointer disabled:opacity-60"
                >
                  <CloudDownload className="w-4 h-4 shrink-0" />
                  <span>Restaurer</span>
                </button>
              </div>
            </>
          )}

          {statusMessage && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[10.5px] font-bold text-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/45 text-[10.5px] font-bold text-rose-200">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
