import { useEffect } from 'react';
import {
  X,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import type { RememberedGoogleAccount, User } from '../firebase/firebase';

interface GoogleSaveModalProps {
  open: boolean;
  user: User | null;
  rememberedAccounts: RememberedGoogleAccount[];
  busy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  lastSyncedLabel: string | null;
  onSignIn: (loginHint?: string) => void;
  onSwitchAccount: () => void;
  onRemoveAccount: (email: string) => void;
  onSignOut: () => void;
  onSaveCloud: () => void;
  onLoadCloud: () => void;
  onClose: () => void;
}

function GoogleGIcon({ className = 'w-4 h-4 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.89l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.6 4.59 1.79l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.28 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

function AccountAvatar({
  photoURL,
  name,
  email,
}: {
  photoURL?: string | null;
  name?: string | null;
  email?: string | null;
}) {
  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name || email || 'Compte Google'}
        referrerPolicy="no-referrer"
        className="w-8 h-8 rounded-full border border-white/25 object-cover shrink-0 bg-slate-800"
      />
    );
  }
  const initial = (name || email || 'G').trim().charAt(0).toUpperCase();
  return (
    <div className="w-8 h-8 rounded-full bg-cyan-500/25 border border-cyan-300/50 text-cyan-100 font-black text-xs flex items-center justify-center shrink-0">
      {initial}
    </div>
  );
}

export function GoogleSaveModal({
  open,
  user,
  rememberedAccounts,
  busy,
  statusMessage,
  errorMessage,
  lastSyncedLabel,
  onSignIn,
  onSwitchAccount,
  onRemoveAccount,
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
      onClick={onClose}
      className="absolute inset-0 z-50 flex items-center justify-center p-2.5 bg-black/82 pointer-events-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-full rounded-2xl border border-cyan-400/50 bg-[#091224] text-slate-100 shadow-2xl flex flex-col overflow-hidden animate-modal-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-white/10 bg-[#0c1830] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="google-save-title"
                className="text-sm font-black italic uppercase tracking-wider text-white truncate"
              >
                Sauvegarde Google
              </h2>
              <p className="text-[9.5px] text-slate-300 truncate">
                {user
                  ? 'Synchronisation auto en temps réel'
                  : 'Choisissez un e-mail Google pour continuer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="google-save-close-btn"
            onClick={onClose}
            aria-label="Fermer la sauvegarde Google"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 flex flex-col gap-2 overflow-y-auto min-h-0">
          {!user ? (
            <>
              <div className="px-2.5 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 text-[10.5px] text-slate-200 leading-snug">
                Sélectionnez directement votre compte dans la <strong>liste des e-mails Google</strong> puis continuez.
                Aucun mot de passe n’est saisi dans le jeu.
              </div>

              {rememberedAccounts.length > 0 && (
                <div
                  data-testid="google-account-list"
                  className="flex flex-col gap-1.5"
                >
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 px-1">
                    Comptes récents sur cet appareil
                  </span>
                  {rememberedAccounts.map((acc) => (
                    <div
                      key={acc.email}
                      className="flex items-center gap-1.5 rounded-xl bg-[#101c34] border border-white/12 hover:border-cyan-400/60 transition-colors pr-1.5"
                    >
                      <button
                        type="button"
                        data-testid={`google-account-item-${acc.email}`}
                        disabled={busy}
                        onClick={() => onSignIn(acc.email)}
                        className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left cursor-pointer disabled:opacity-60"
                      >
                        <AccountAvatar
                          photoURL={acc.photoURL}
                          name={acc.displayName}
                          email={acc.email}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-black text-white truncate">
                            {acc.displayName}
                          </div>
                          <div className="text-[9.5px] text-cyan-200/90 truncate">
                            {acc.email}
                          </div>
                        </div>
                        <span className="flex items-center gap-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-300 shrink-0">
                          <span>Continuer</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveAccount(acc.email)}
                        aria-label={`Retirer ${acc.email} de la liste`}
                        title="Retirer de la liste"
                        className="p-1 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-200 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                data-testid="google-signin-btn"
                disabled={busy}
                onClick={() => onSignIn(undefined)}
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-black text-xs tracking-wide shadow-lg cursor-pointer disabled:opacity-60 transition-transform active:scale-[0.99]"
              >
                <GoogleGIcon className="w-4 h-4 shrink-0" />
                <span>
                  {busy
                    ? 'Ouverture de la liste Google…'
                    : rememberedAccounts.length > 0
                    ? 'Choisir un autre compte Google'
                    : 'Choisir un compte Google et continuer'}
                </span>
              </button>

              <p className="text-[9.5px] text-slate-400 text-center leading-snug">
                La fenêtre officielle Google affiche directement vos adresses e-mail pour continuer en un clic.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-400/40">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AccountAvatar
                    photoURL={user.photoURL}
                    name={user.displayName}
                    email={user.email}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-white truncate">
                      {user.displayName || 'Compte Google connecté'}
                    </div>
                    <div className="text-[9.5px] text-emerald-200/90 truncate">
                      {user.email || 'Synchronisation active'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-testid="google-switch-account-btn"
                    onClick={onSwitchAccount}
                    disabled={busy}
                    title="Changer de compte Google"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-cyan-500/25 border border-white/15 text-[9px] font-bold uppercase text-cyan-200 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span className="hidden sm:inline">Changer</span>
                  </button>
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
              </div>

              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/30 text-[10px] text-emerald-200">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span>Sauvegarde auto en temps réel active</span>
                </span>
                {lastSyncedLabel && (
                  <span className="font-bold text-cyan-300 shrink-0">{lastSyncedLabel}</span>
                )}
              </div>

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
