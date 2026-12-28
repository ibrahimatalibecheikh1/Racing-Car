export type WeatherId = 'sunny' | 'rain' | 'storm' | 'snow' | 'fog' | 'sandstorm';
export type WeatherMode = 'auto' | WeatherId;

export interface WeatherSpec {
  id: WeatherId;
  label: string;
  shortLabel: string;
  accentCss: string;
  /** Blend factor toward weather sky/background color (0 = terrain base, 1 = weather tint) */
  skyBlend: number;
  skyHex: number;
  skyTintHex: number;
  fogHex: number;
  fogBlend: number;
  fogDensityMult: number;
  sunVisibleOpacity: number;
  hemiColorHex: number;
  hemiIntensityMult: number;
  sunLightMult: number;
  /** Scale factor applied to base road material roughness (<1 makes roads wet & glossy) */
  roadRoughnessScale: number;
  /** Additional metalness added to road materials for wet reflections */
  roadMetalnessBoost: number;
  /** Particle system type */
  particleKind: 'none' | 'rain' | 'snow' | 'fog' | 'sand';
  particleColorHex: number;
  particleOpacity: number;
  particleSize: number;
  particleCounts: {
    low: number;
    medium: number;
    high: number;
  };
  fallSpeedY: number;
  windSpeedX: number;
  windSpeedZ: number;
  streakLength: number;
  lightning: boolean;
  /** Exposure adjustment for mood */
  exposureMult: number;
}

export const WEATHER_MODES: ReadonlyArray<{ id: WeatherMode; label: string; shortLabel: string }> = [
  { id: 'auto', label: 'Auto (Terrain)', shortLabel: 'Auto' },
  { id: 'sunny', label: 'Soleil', shortLabel: 'Soleil' },
  { id: 'rain', label: 'Pluie', shortLabel: 'Pluie' },
  { id: 'storm', label: 'Orage', shortLabel: 'Orage' },
  { id: 'snow', label: 'Neige', shortLabel: 'Neige' },
  { id: 'fog', label: 'Brouillard', shortLabel: 'Brume' },
  { id: 'sandstorm', label: 'Tempête de sable', shortLabel: 'Sable' },
];

export const WEATHER_SPECS: Record<WeatherId, WeatherSpec> = {
  sunny: {
    id: 'sunny',
    label: 'Soleil',
    shortLabel: 'Soleil',
    accentCss: '#fbbf24',
    skyBlend: 0.14,
    skyHex: 0x3b82f6,
    skyTintHex: 0xfff3c4,
    fogHex: 0xfde68a,
    fogBlend: 0.1,
    fogDensityMult: 0.88,
    sunVisibleOpacity: 1.0,
    hemiColorHex: 0xaad4ff,
    hemiIntensityMult: 1.08,
    sunLightMult: 1.12,
    roadRoughnessScale: 1.0,
    roadMetalnessBoost: 0.0,
    particleKind: 'none',
    particleColorHex: 0xffffff,
    particleOpacity: 0,
    particleSize: 0,
    particleCounts: { low: 0, medium: 0, high: 0 },
    fallSpeedY: 0,
    windSpeedX: 0,
    windSpeedZ: 0,
    streakLength: 0,
    lightning: false,
    exposureMult: 1.04,
  },
  rain: {
    id: 'rain',
    label: 'Pluie',
    shortLabel: 'Pluie',
    accentCss: '#38bdf8',
    skyBlend: 0.68,
    skyHex: 0x243447,
    skyTintHex: 0x7c97b0,
    fogHex: 0x33475c,
    fogBlend: 0.72,
    fogDensityMult: 1.75,
    sunVisibleOpacity: 0.22,
    hemiColorHex: 0x6f94ba,
    hemiIntensityMult: 0.85,
    sunLightMult: 0.62,
    roadRoughnessScale: 0.42,
    roadMetalnessBoost: 0.24,
    particleKind: 'rain',
    particleColorHex: 0xc2e6ff,
    particleOpacity: 0.58,
    particleSize: 1.0,
    particleCounts: { low: 220, medium: 460, high: 760 },
    fallSpeedY: 38,
    windSpeedX: -4.2,
    windSpeedZ: 12,
    streakLength: 2.35,
    lightning: false,
    exposureMult: 0.94,
  },
  storm: {
    id: 'storm',
    label: 'Orage',
    shortLabel: 'Orage',
    accentCss: '#a78bfa',
    skyBlend: 0.82,
    skyHex: 0x11192e,
    skyTintHex: 0x4b5c82,
    fogHex: 0x1b2640,
    fogBlend: 0.84,
    fogDensityMult: 2.25,
    sunVisibleOpacity: 0.08,
    hemiColorHex: 0x4f6899,
    hemiIntensityMult: 0.68,
    sunLightMult: 0.45,
    roadRoughnessScale: 0.3,
    roadMetalnessBoost: 0.32,
    particleKind: 'rain',
    particleColorHex: 0xb4dcff,
    particleOpacity: 0.72,
    particleSize: 1.0,
    particleCounts: { low: 280, medium: 560, high: 900 },
    fallSpeedY: 48,
    windSpeedX: -8.5,
    windSpeedZ: 16,
    streakLength: 2.95,
    lightning: true,
    exposureMult: 0.88,
  },
  snow: {
    id: 'snow',
    label: 'Neige',
    shortLabel: 'Neige',
    accentCss: '#e0f2fe',
    skyBlend: 0.72,
    skyHex: 0x8eaac4,
    skyTintHex: 0xe6f2ff,
    fogHex: 0xb8cfe3,
    fogBlend: 0.78,
    fogDensityMult: 1.95,
    sunVisibleOpacity: 0.38,
    hemiColorHex: 0xdbeafe,
    hemiIntensityMult: 1.06,
    sunLightMult: 0.78,
    roadRoughnessScale: 0.84,
    roadMetalnessBoost: 0.08,
    particleKind: 'snow',
    particleColorHex: 0xf8fbff,
    particleOpacity: 0.88,
    particleSize: 0.58,
    particleCounts: { low: 200, medium: 420, high: 680 },
    fallSpeedY: 4.8,
    windSpeedX: -2.4,
    windSpeedZ: 3.0,
    streakLength: 0,
    lightning: false,
    exposureMult: 1.02,
  },
  fog: {
    id: 'fog',
    label: 'Brouillard',
    shortLabel: 'Brume',
    accentCss: '#cbd5e1',
    skyBlend: 0.78,
    skyHex: 0x7b8999,
    skyTintHex: 0xcbd5e1,
    fogHex: 0x9aa8b8,
    fogBlend: 0.86,
    fogDensityMult: 3.1,
    sunVisibleOpacity: 0.14,
    hemiColorHex: 0xcbd5e1,
    hemiIntensityMult: 0.96,
    sunLightMult: 0.5,
    roadRoughnessScale: 0.68,
    roadMetalnessBoost: 0.1,
    particleKind: 'fog',
    particleColorHex: 0xe2e8f0,
    particleOpacity: 0.32,
    particleSize: 1.9,
    particleCounts: { low: 90, medium: 170, high: 260 },
    fallSpeedY: 0.35,
    windSpeedX: -1.8,
    windSpeedZ: 1.2,
    streakLength: 0,
    lightning: false,
    exposureMult: 0.98,
  },
  sandstorm: {
    id: 'sandstorm',
    label: 'Tempête de sable',
    shortLabel: 'Sable',
    accentCss: '#f59e0b',
    skyBlend: 0.8,
    skyHex: 0xb87638,
    skyTintHex: 0xf6c177,
    fogHex: 0xc88444,
    fogBlend: 0.86,
    fogDensityMult: 2.55,
    sunVisibleOpacity: 0.28,
    hemiColorHex: 0xffc885,
    hemiIntensityMult: 0.94,
    sunLightMult: 0.76,
    roadRoughnessScale: 1.08,
    roadMetalnessBoost: 0.0,
    particleKind: 'sand',
    particleColorHex: 0xf6ca88,
    particleOpacity: 0.62,
    particleSize: 0.62,
    particleCounts: { low: 200, medium: 400, high: 650 },
    fallSpeedY: 2.6,
    windSpeedX: -22,
    windSpeedZ: 11,
    streakLength: 0,
    lightning: false,
    exposureMult: 0.99,
  },
};

export function isWeatherId(val: unknown): val is WeatherId {
  return (
    val === 'sunny' ||
    val === 'rain' ||
    val === 'storm' ||
    val === 'snow' ||
    val === 'fog' ||
    val === 'sandstorm'
  );
}

export function isWeatherMode(val: unknown): val is WeatherMode {
  return val === 'auto' || isWeatherId(val);
}

export function getNextWeatherMode(current: WeatherMode): WeatherMode {
  const idx = WEATHER_MODES.findIndex((m) => m.id === current);
  if (idx < 0) return 'auto';
  return WEATHER_MODES[(idx + 1) % WEATHER_MODES.length].id;
}

/**
 * Picks an authentic dynamic weather condition based on the active terrain
 * and level number when weatherMode is set to 'auto'.
 */
export function resolveAutoWeather(terrainId: string, level: number): WeatherId {
  const baseId = terrainId.replace(/-\d+$/, '');
  const slot = Math.abs(Math.floor(level) - 1) % 4;

  switch (baseId) {
    case 'afrique-sahara':
    case 'egypte-nil':
    case 'etats-unis-canyon':
      return (['sunny', 'sandstorm', 'sunny', 'sandstorm'] as WeatherId[])[slot];
    case 'islande-aurore':
    case 'italie-dolomites':
      return (['snow', 'fog', 'snow', 'sunny'] as WeatherId[])[slot];
    case 'ci-abidjan':
    case 'bresil-rio':
      return (['rain', 'sunny', 'storm', 'rain'] as WeatherId[])[slot];
    case 'japon-tokyo':
      return (['rain', 'storm', 'fog', 'rain'] as WeatherId[])[slot];
    case 'za-cap':
      return (['sunny', 'fog', 'rain', 'sunny'] as WeatherId[])[slot];
    case 'maroc-atlas':
      return (['sunny', 'fog', 'sandstorm', 'sunny'] as WeatherId[])[slot];
    case 'kenya-rift':
      return (['sunny', 'rain', 'sunny', 'fog'] as WeatherId[])[slot];
    case 'dubai-skyline':
      return (['sunny', 'sandstorm', 'storm', 'sunny'] as WeatherId[])[slot];
    default:
      return (['sunny', 'rain', 'fog', 'storm'] as WeatherId[])[slot];
  }
}

export function resolveActiveWeather(
  mode: WeatherMode,
  terrainId: string,
  level: number
): WeatherId {
  if (mode === 'auto') {
    return resolveAutoWeather(terrainId, level);
  }
  return WEATHER_SPECS[mode] ? mode : 'sunny';
}

export function getWeatherParticleCount(
  spec: WeatherSpec,
  tier: 'low' | 'medium' | 'high'
): number {
  if (spec.particleKind === 'none') return 0;
  return spec.particleCounts[tier];
}
