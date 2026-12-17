import { useEffect, useState } from 'react';

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const totalMs = 4600;
    let rafId = 0;

    const step = (now: number) => {
      const dt = now - start;
      if (dt >= totalMs) {
        onComplete();
        return;
      }
      setElapsedMs(dt);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  const isBlackReveal = elapsedMs >= 3000;
  const loadPct = Math.min(100, Math.round((elapsedMs / 2950) * 100));

  const stageLabel =
    loadPct < 35
      ? 'Préparation du circuit 3D...'
      : loadPct < 72
      ? 'Assemblage des supercars...'
      : 'Calibrage audio & moteurs...';

  return (
    <div
      data-testid="intro-splash"
      className={`absolute inset-0 z-40 flex flex-col items-center justify-center p-6 transition-colors duration-300 ${
        isBlackReveal ? 'bg-black' : 'bg-[#070b14]'
      }`}
    >
      <button
        type="button"
        onClick={onComplete}
        aria-label="Passer l'introduction"
        className="absolute top-4 right-4 px-3 py-1.5 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer"
      >
        Passer
      </button>

      {!isBlackReveal ? (
        <div className="w-full max-w-[270px] flex flex-col items-center text-center animate-panel-rise">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-cyan-400">
            Téléchargement
          </div>
          <h1 className="mt-2 text-2xl font-black italic uppercase tracking-wider text-white">
            RACING CAR <span className="text-[#ef2342]">2027</span>
          </h1>
          <div className="mt-6 relative w-full h-3 rounded-full bg-slate-900 border border-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#dc1e3a] via-amber-400 to-cyan-400 transition-none"
              style={{ width: `${loadPct}%` }}
            />
            <div className="absolute inset-y-0 w-12 bg-white/25 skew-x-[-20deg] animate-scan-sweep" />
          </div>
          <div className="mt-2.5 w-full flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span>{stageLabel}</span>
            <span className="tabular-nums text-cyan-300">{loadPct}%</span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center text-center animate-[fadeIn_0.45s_ease-out]">
          <svg
            viewBox="0 0 340 132"
            className="w-[305px] max-w-full drop-shadow-[0_0_28px_rgba(220,30,58,0.45)]"
            aria-label="Racing Car 2027"
          >
            <defs>
              <linearGradient id="splashTitleGrad27" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#dbeafe" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            <path
              d="M28 32 L98 32 L110 18 L230 18 L242 32 L312 32 L298 42 L42 42 Z"
              fill="#0b1120"
              stroke="#fbbf24"
              strokeWidth="2"
            />
            <path d="M52 28 L94 28 L86 36 L44 36 Z" fill="#dc1e3a" />
            <path d="M288 28 L246 28 L254 36 L296 36 Z" fill="#dc1e3a" />
            <text
              x="170"
              y="33"
              textAnchor="middle"
              fill="#fbbf24"
              fontSize="10.5"
              fontWeight="800"
              letterSpacing="3.5"
            >
              CHAMPIONNAT INFINI
            </text>
            <text
              x="170"
              y="82"
              textAnchor="middle"
              fill="url(#splashTitleGrad27)"
              stroke="#dc1e3a"
              strokeWidth="2.5"
              paintOrder="stroke fill"
              fontSize="36"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="1.5"
            >
              RACING CAR 2027
            </text>
            <line x1="56" y1="96" x2="284" y2="96" stroke="#38bdf8" strokeWidth="2.5" />
            <text
              x="170"
              y="116"
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize="11"
              fontWeight="700"
              letterSpacing="3.5"
            >
              ÉDITION 9:16
            </text>
          </svg>
        </div>
      )}
    </div>
  );
}
