export type SoundtrackMood = 'synthwave' | 'turbo' | 'nocturne';
export type SteeringSensitivity = 'low' | 'normal' | 'high';
export type SpeedUnit = 'kmh' | 'mph';
export type ControlMode = 'buttons' | 'wheel' | 'slider';
export type CameraView = 'interior' | 'chase';

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  soundtrackMood: SoundtrackMood;
  steeringSensitivity: SteeringSensitivity;
  controlMode: ControlMode;
  cameraView: CameraView;
  cameraShake: boolean;
  speedUnit: SpeedUnit;
  carColorHex: number;
}

export const CAR_COLOR_PRESETS: Array<{ id: string; label: string; hex: number; css: string }> = [
  { id: 'crimson', label: 'Rouge Carmin', hex: 0xb80e2a, css: '#b80e2a' },
  { id: 'cobalt', label: 'Bleu Cobalt', hex: 0x1d70e8, css: '#1d70e8' },
  { id: 'solar', label: 'Or Solaire', hex: 0xf59e0b, css: '#f59e0b' },
  { id: 'emerald', label: 'Vert Émeraude', hex: 0x18a957, css: '#18a957' },
  { id: 'titanium', label: 'Titane Argent', hex: 0xdbe2ea, css: '#dbe2ea' },
];

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.75,
  sfxVolume: 0.85,
  soundtrackMood: 'synthwave',
  steeringSensitivity: 'normal',
  controlMode: 'buttons',
  cameraView: 'interior',
  cameraShake: true,
  speedUnit: 'kmh',
  carColorHex: 0xb80e2a,
};

const SETTINGS_STORAGE_KEY = 'apex_skyway_settings_v1';

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };

  const clamp01 = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;

  const validMood: SoundtrackMood =
    raw.soundtrackMood === 'synthwave' || raw.soundtrackMood === 'turbo' || raw.soundtrackMood === 'nocturne'
      ? raw.soundtrackMood
      : DEFAULT_SETTINGS.soundtrackMood;

  const validSens: SteeringSensitivity =
    raw.steeringSensitivity === 'low' || raw.steeringSensitivity === 'normal' || raw.steeringSensitivity === 'high'
      ? raw.steeringSensitivity
      : DEFAULT_SETTINGS.steeringSensitivity;

  const validControl: ControlMode =
    raw.controlMode === 'buttons' || raw.controlMode === 'wheel' || raw.controlMode === 'slider'
      ? raw.controlMode
      : DEFAULT_SETTINGS.controlMode;

  const validCameraView: CameraView =
    raw.cameraView === 'interior' || raw.cameraView === 'chase'
      ? raw.cameraView
      : DEFAULT_SETTINGS.cameraView;

  const validUnit: SpeedUnit =
    raw.speedUnit === 'kmh' || raw.speedUnit === 'mph' ? raw.speedUnit : DEFAULT_SETTINGS.speedUnit;

  const validColor = CAR_COLOR_PRESETS.some((c) => c.hex === raw.carColorHex)
    ? (raw.carColorHex as number)
    : DEFAULT_SETTINGS.carColorHex;

  return {
    musicVolume: clamp01(raw.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(raw.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    soundtrackMood: validMood,
    steeringSensitivity: validSens,
    controlMode: validControl,
    cameraView: validCameraView,
    cameraShake: typeof raw.cameraShake === 'boolean' ? raw.cameraShake : DEFAULT_SETTINGS.cameraShake,
    speedUnit: validUnit,
    carColorHex: validColor,
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage failures
  }
}

export function getSensitivityMultiplier(sensitivity: SteeringSensitivity): number {
  if (sensitivity === 'low') return 0.78;
  if (sensitivity === 'high') return 1.32;
  return 1.0;
}

export function convertSpeed(kmh: number, unit: SpeedUnit): number {
  return Math.round(unit === 'mph' ? kmh * 0.621371 : kmh);
}
