export type GameMode = 'solo' | 'timetrial' | 'online';
export type RimStyle = 'chrome' | 'matte' | 'gold' | 'cyan';
export type UpgradeKey = 'engine' | 'accel' | 'nitro' | 'bombs';
export type CarBodyStyle = 'coupe' | 'muscle' | 'gt_aero' | 'hyper' | 'prototype';

export const LEVELS_PER_TERRAIN = 20;
export const STARS_PER_TERRAIN_GATE = 32;

export interface FlagSpec {
  id: string;
  label: string;
  shortCode: string;
  layout: 'vertical' | 'horizontal' | 'checkered' | 'circle' | 'diamond';
  colors: [string, string, string];
}

export interface TerrainSpec {
  index: number; // 0 = Terrain 1 (Afrique, Niv. 1-20), 1 = Terrain 2 (Maroc, Niv. 21-40), ...
  id: string;
  country: string;
  circuitName: string;
  flagId: string;
  levelStart: number;
  levelEnd: number;
  requiredStars: number;
  accentCss: string;
  skyHex: number;
  fogHex: number;
  sunHex: number;
  mapCoord: { x: number; y: number };
}

export interface CarModelSpec {
  id: string;
  brand: string;
  name: string;
  tagline: string;
  bodyStyle: CarBodyStyle;
  reliability: number; // 0..100 %
  priceCoins: number;
  priceDiamonds: number;
  resaleCoins: number;
  speedBonusKmh: number;
  accelBonus: number;
  nitroCapacityBonus: number;
  defaultColorHex: number;
  defaultAccentHex: number;
  wingStyle: 'gt' | 'twin' | 'ducktail' | 'proto';
}

export interface TimeTrialChallenge {
  id: string;
  title: string;
  subtitle: string;
  targetTimeMs: number;
  rewardCoins: number;
  rewardDiamonds: number;
}

export interface CharacterSpec {
  id: string;
  name: string;
  role: string;
  expBonusValue: number;
  expIsMultiplier: boolean;
  expBadge: string;
  speedBonusKmh: number;
  accelBonus: number;
  priceCoins: number;
  priceDiamonds: number;
  portraitUrl: string;
  accentCss: string;
  suitHex: number;
  accessory: 'backpack' | 'watch' | 'glasses' | 'chain' | 'headset' | 'helmet';
}

export interface PlayerUpgrades {
  engine: number; // 1..5
  accel: number; // 1..5
  nitro: number; // 1..5
  bombs: number; // 1..5
}

export interface PlayerProfile {
  username: string;
  coins: number;
  diamonds: number;
  exp: number;
  driverLevel: number;
  ownedCharacterIds: string[];
  equippedCharacterId: string | null;
  ownedCarIds: string[];
  equippedCarId: string;
  carColorHex: number;
  accentColorHex: number;
  rimStyle: RimStyle;
  flagId: string;
  customText: string;
  customTextColor: string;
  upgrades: PlayerUpgrades;
  currentLevel: number;
  highestLevel: number;
  levelStars: Record<number, number>;
  completedChallenges: string[];
}

export const FLAG_OPTIONS: FlagSpec[] = [
  { id: 'racing', label: 'Damier GP', shortCode: 'GP', layout: 'checkered', colors: ['#ffffff', '#0f172a', '#ef4444'] },
  { id: 'fr', label: 'France', shortCode: 'FR', layout: 'vertical', colors: ['#0055a4', '#ffffff', '#ef4135'] },
  { id: 'ml', label: 'Mali', shortCode: 'ML', layout: 'vertical', colors: ['#14b53a', '#fcd116', '#ce1126'] },
  { id: 'sn', label: 'Sénégal', shortCode: 'SN', layout: 'vertical', colors: ['#00853f', '#fdef42', '#e31b23'] },
  { id: 'ci', label: 'Côte d’Ivoire', shortCode: 'CI', layout: 'vertical', colors: ['#f77f00', '#ffffff', '#009e60'] },
  { id: 'ma', label: 'Maroc', shortCode: 'MA', layout: 'circle', colors: ['#c1272d', '#006233', '#c1272d'] },
  { id: 'ke', label: 'Kenya', shortCode: 'KE', layout: 'horizontal', colors: ['#0f172a', '#bb0000', '#006600'] },
  { id: 'za', label: 'Afrique du Sud', shortCode: 'ZA', layout: 'horizontal', colors: ['#007749', '#ffb81c', '#001489'] },
  { id: 'eg', label: 'Égypte', shortCode: 'EG', layout: 'horizontal', colors: ['#ce1126', '#ffffff', '#0f172a'] },
  { id: 'it', label: 'Italie', shortCode: 'IT', layout: 'vertical', colors: ['#009246', '#ffffff', '#ce2b37'] },
  { id: 'jp', label: 'Japon', shortCode: 'JP', layout: 'circle', colors: ['#ffffff', '#bc002d', '#ffffff'] },
  { id: 'br', label: 'Brésil', shortCode: 'BR', layout: 'diamond', colors: ['#009c3b', '#ffdf00', '#002776'] },
];

const BASE_TERRAINS: Array<Omit<TerrainSpec, 'index' | 'levelStart' | 'levelEnd' | 'requiredStars'>> = [
  {
    id: 'afrique-sahara',
    country: 'Afrique · Sahara',
    circuitName: 'Dunes & Viaduc Doré',
    flagId: 'sn',
    accentCss: '#f59e0b',
    skyHex: 0xc8785c,
    fogHex: 0xd68462,
    sunHex: 0xffd580,
    mapCoord: { x: 24, y: 38 },
  },
  {
    id: 'maroc-atlas',
    country: 'Maroc',
    circuitName: 'Grand Prix de l’Atlas',
    flagId: 'ma',
    accentCss: '#ef4444',
    skyHex: 0x7a4e7d,
    fogHex: 0x9b6482,
    sunHex: 0xffb36b,
    mapCoord: { x: 31, y: 17 },
  },
  {
    id: 'ci-abidjan',
    country: 'Côte d’Ivoire',
    circuitName: 'Lagune d’Abidjan',
    flagId: 'ci',
    accentCss: '#10b981',
    skyHex: 0x2e6f7e,
    fogHex: 0x458b94,
    sunHex: 0xfde047,
    mapCoord: { x: 32, y: 49 },
  },
  {
    id: 'kenya-rift',
    country: 'Kenya',
    circuitName: 'Rift Valley Savane',
    flagId: 'ke',
    accentCss: '#84cc16',
    skyHex: 0xb46238,
    fogHex: 0xc77746,
    sunHex: 0xfef08a,
    mapCoord: { x: 69, y: 51 },
  },
  {
    id: 'za-cap',
    country: 'Afrique du Sud',
    circuitName: 'Corniche du Cap',
    flagId: 'za',
    accentCss: '#38bdf8',
    skyHex: 0x24467c,
    fogHex: 0x3b639c,
    sunHex: 0xfbbf24,
    mapCoord: { x: 56, y: 84 },
  },
  {
    id: 'egypte-nil',
    country: 'Égypte',
    circuitName: 'Route des Pyramides',
    flagId: 'eg',
    accentCss: '#fbbf24',
    skyHex: 0xb37442,
    fogHex: 0xc98a52,
    sunHex: 0xffe484,
    mapCoord: { x: 64, y: 21 },
  },
];

export function getTerrainByIndex(index: number): TerrainSpec {
  const safeIdx = Math.max(0, Math.floor(index));
  const template = BASE_TERRAINS[safeIdx % BASE_TERRAINS.length];
  const cycle = Math.floor(safeIdx / BASE_TERRAINS.length);
  return {
    ...template,
    index: safeIdx,
    id: cycle === 0 ? template.id : `${template.id}-${cycle + 1}`,
    country: cycle === 0 ? template.country : `${template.country} II+${cycle}`,
    levelStart: safeIdx * LEVELS_PER_TERRAIN + 1,
    levelEnd: (safeIdx + 1) * LEVELS_PER_TERRAIN,
    requiredStars: safeIdx * STARS_PER_TERRAIN_GATE,
  };
}

export function getTerrainForLevel(level: number): TerrainSpec {
  const safeLevel = Math.max(1, Math.floor(level));
  const idx = Math.floor((safeLevel - 1) / LEVELS_PER_TERRAIN);
  return getTerrainByIndex(idx);
}

export function getTotalStars(levelStars: Record<number, number>): number {
  let sum = 0;
  for (const val of Object.values(levelStars)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      sum += Math.min(3, Math.floor(val));
    }
  }
  return sum;
}

export function isTerrainUnlocked(terrainIndex: number, totalStars: number): boolean {
  const terrain = getTerrainByIndex(terrainIndex);
  return totalStars >= terrain.requiredStars;
}

export function getStarsForPosition(
  position: number,
  mode: GameMode,
  challengePassed: boolean
): number {
  if (mode === 'timetrial') {
    return challengePassed ? 3 : 0;
  }
  if (position === 1) return 3;
  if (position === 2) return 2;
  if (position === 3) return 1;
  return 0;
}

export const CAR_CATALOG: CarModelSpec[] = [
  {
    id: 'veloce-gt',
    brand: 'Scuderia Veloce Luxe',
    name: 'Aurelia GT-Luxe V12',
    tagline: 'Hypercar de prestige · équilibre parfait',
    bodyStyle: 'coupe',
    reliability: 94,
    priceCoins: 0,
    priceDiamonds: 0,
    resaleCoins: 0,
    speedBonusKmh: 0,
    accelBonus: 0,
    nitroCapacityBonus: 0,
    defaultColorHex: 0xb80e2a,
    defaultAccentHex: 0xf59e0b,
    wingStyle: 'gt',
  },
  {
    id: 'kurogane-r',
    brand: 'Kurogane Atelier',
    name: 'Royale R-Spec TwinTurbo',
    tagline: 'Carrosserie sculptée · relance foudroyante',
    bodyStyle: 'muscle',
    reliability: 90,
    priceCoins: 1100,
    priceDiamonds: 0,
    resaleCoins: 720,
    speedBonusKmh: 12,
    accelBonus: 0.18,
    nitroCapacityBonus: 12,
    defaultColorHex: 0x1d4ed8,
    defaultAccentHex: 0xfbbf24,
    wingStyle: 'ducktail',
  },
  {
    id: 'bavaria-m9',
    brand: 'Bavaria Prestige',
    name: 'Monarch M9 Blindée',
    tagline: 'Berline hyper-luxe · blindage élite',
    bodyStyle: 'gt_aero',
    reliability: 97,
    priceCoins: 1950,
    priceDiamonds: 6,
    resaleCoins: 1450,
    speedBonusKmh: 18,
    accelBonus: 0.24,
    nitroCapacityBonus: 18,
    defaultColorHex: 0xe2e8f0,
    defaultAccentHex: 0x0ea5e9,
    wingStyle: 'gt',
  },
  {
    id: 'aerosol-hx',
    brand: 'AéroSol Paris',
    name: 'Hypérion Or Bi-Plan',
    tagline: 'Haute couture aéro · vitesse royale',
    bodyStyle: 'hyper',
    reliability: 88,
    priceCoins: 2800,
    priceDiamonds: 14,
    resaleCoins: 2150,
    speedBonusKmh: 24,
    accelBonus: 0.3,
    nitroCapacityBonus: 22,
    defaultColorHex: 0xd97706,
    defaultAccentHex: 0x0f172a,
    wingStyle: 'twin',
  },
  {
    id: 'valhalla-z',
    brand: 'Valhalla Royal',
    name: 'Sovereign Z-Proto Carbone',
    tagline: 'Joyau carbone · pointe supersonique',
    bodyStyle: 'prototype',
    reliability: 99,
    priceCoins: 0,
    priceDiamonds: 35,
    resaleCoins: 3200,
    speedBonusKmh: 34,
    accelBonus: 0.4,
    nitroCapacityBonus: 30,
    defaultColorHex: 0x5b21b6,
    defaultAccentHex: 0x38bdf8,
    wingStyle: 'proto',
  },
];

export const PAINT_SWATCHES: Array<{ id: string; label: string; hex: number; css: string }> = [
  { id: 'crimson', label: 'Rouge Carmin', hex: 0xb80e2a, css: '#b80e2a' },
  { id: 'cobalt', label: 'Bleu Cobalt', hex: 0x1d70e8, css: '#1d70e8' },
  { id: 'solar', label: 'Or Solaire', hex: 0xf59e0b, css: '#f59e0b' },
  { id: 'emerald', label: 'Vert Émeraude', hex: 0x18a957, css: '#18a957' },
  { id: 'titanium', label: 'Titane Argent', hex: 0xdbe2ea, css: '#dbe2ea' },
  { id: 'violet', label: 'Violet Obsidienne', hex: 0x7c3aed, css: '#7c3aed' },
  { id: 'obsidian', label: 'Noir Carbone', hex: 0x1e293b, css: '#1e293b' },
];

export const TEXT_COLOR_SWATCHES: Array<{ id: string; label: string; css: string }> = [
  { id: 'white', label: 'Blanc Pur', css: '#ffffff' },
  { id: 'gold', label: 'Or Ambre', css: '#fbbf24' },
  { id: 'cyan', label: 'Cyan Électrique', css: '#38bdf8' },
  { id: 'crimson', label: 'Rouge Racing', css: '#ef4444' },
  { id: 'black', label: 'Noir Mat', css: '#0f172a' },
];

export const TIME_TRIAL_CHALLENGES: TimeTrialChallenge[] = [
  {
    id: 'bronze-sprint',
    title: 'Défi Sprint Viaduc',
    subtitle: 'Finir sous 01:30.00',
    targetTimeMs: 90_000,
    rewardCoins: 350,
    rewardDiamonds: 5,
  },
  {
    id: 'silver-apex',
    title: 'Défi Trajectoire Argent',
    subtitle: 'Finir sous 01:22.00',
    targetTimeMs: 82_000,
    rewardCoins: 600,
    rewardDiamonds: 10,
  },
  {
    id: 'gold-supersonic',
    title: 'Défi Chronomètre Or',
    subtitle: 'Finir sous 01:14.00',
    targetTimeMs: 74_000,
    rewardCoins: 1000,
    rewardDiamonds: 18,
  },
];

export const CHARACTER_CATALOG: CharacterSpec[] = [
  {
    id: 'cherif-kane',
    name: 'Chérif Kane',
    role: 'Pilote Légende · +Rapide',
    expBonusValue: 1000,
    expIsMultiplier: true,
    expBadge: '1000× EXP',
    speedBonusKmh: 38,
    accelBonus: 0.26,
    priceCoins: 35000,
    priceDiamonds: 1000,
    portraitUrl: '/assets/images/char_cherif_kane_1797546443422.jpg',
    accentCss: '#ef4444',
    suitHex: 0x3b82f6,
    accessory: 'backpack',
  },
  {
    id: 'abdou-faye',
    name: 'Abdou Faye',
    role: 'Pilote Pro · Biturbo',
    expBonusValue: 500,
    expIsMultiplier: false,
    expBadge: '+500 EXP',
    speedBonusKmh: 24,
    accelBonus: 0.16,
    priceCoins: 16000,
    priceDiamonds: 700,
    portraitUrl: '/assets/images/char_abdou_faye_1797546443428.jpg',
    accentCss: '#38bdf8',
    suitHex: 0x2563eb,
    accessory: 'watch',
  },
  {
    id: 'ogo',
    name: 'Ogo',
    role: 'Stratège GT · Visière',
    expBonusValue: 350,
    expIsMultiplier: false,
    expBadge: '+350 EXP',
    speedBonusKmh: 16,
    accelBonus: 0.11,
    priceCoins: 12000,
    priceDiamonds: 450,
    portraitUrl: '/assets/images/char_ogo_1797546444002.jpg',
    accentCss: '#10b981',
    suitHex: 0x3b82f6,
    accessory: 'glasses',
  },
  {
    id: 'ndiaye-city',
    name: 'Ndiaye City',
    role: 'Pilote Urbain · Sprint',
    expBonusValue: 350,
    expIsMultiplier: false,
    expBadge: '+350 EXP',
    speedBonusKmh: 16,
    accelBonus: 0.11,
    priceCoins: 12000,
    priceDiamonds: 450,
    portraitUrl: '/assets/images/char_ndiaye_city_1797546444802.jpg',
    accentCss: '#f59e0b',
    suitHex: 0x3b82f6,
    accessory: 'chain',
  },
  {
    id: 'ndiaye-nopp',
    name: 'Ndiaye Nopp',
    role: 'Pilote Proto · Radio',
    expBonusValue: 350,
    expIsMultiplier: false,
    expBadge: '+350 EXP',
    speedBonusKmh: 16,
    accelBonus: 0.11,
    priceCoins: 12000,
    priceDiamonds: 450,
    portraitUrl: '/assets/images/char_ndiaye_nopp_1797546444837.jpg',
    accentCss: '#a855f7',
    suitHex: 0x3b82f6,
    accessory: 'headset',
  },
  {
    id: 'andingla',
    name: 'Andingla',
    role: 'Jeune Prodige · Garçon',
    expBonusValue: 250,
    expIsMultiplier: false,
    expBadge: '+250 EXP',
    speedBonusKmh: 14,
    accelBonus: 0.12,
    priceCoins: 0,
    priceDiamonds: 0,
    portraitUrl: '/assets/images/char_andingla_boy_1798109781397.jpg',
    accentCss: '#facc15',
    suitHex: 0x1d4ed8,
    accessory: 'helmet',
  },
];

export interface OnlineRankingRewardPack {
  packName: string;
  tier: 'gold' | 'silver' | 'bronze' | 'starter';
  coins: number;
  diamonds: number;
}

export function getOnlineRankingRewardPack(position: number): OnlineRankingRewardPack {
  if (position <= 1) {
    return { packName: 'Pack Or Royal', tier: 'gold', coins: 5000, diamonds: 25 };
  }
  if (position === 2) {
    return { packName: 'Pack Argent Luxe', tier: 'silver', coins: 3000, diamonds: 15 };
  }
  if (position === 3) {
    return { packName: 'Pack Bronze Élite', tier: 'bronze', coins: 1800, diamonds: 8 };
  }
  return { packName: 'Pack Participation', tier: 'starter', coins: 750, diamonds: 3 };
}

export const MAX_UPGRADE_LEVEL = 5;

export const DEFAULT_PROFILE: PlayerProfile = {
  username: 'PILOTE_2027',
  coins: 1500,
  diamonds: 25,
  exp: 0,
  driverLevel: 1,
  ownedCharacterIds: ['andingla'],
  equippedCharacterId: 'andingla',
  ownedCarIds: ['veloce-gt'],
  equippedCarId: 'veloce-gt',
  carColorHex: 0xb80e2a,
  accentColorHex: 0x111827,
  rimStyle: 'chrome',
  flagId: 'sn',
  customText: 'PILOTE 2027',
  customTextColor: '#ffffff',
  upgrades: {
    engine: 1,
    accel: 1,
    nitro: 1,
    bombs: 1,
  },
  currentLevel: 1,
  highestLevel: 1,
  levelStars: {},
  completedChallenges: [],
};

const PROFILE_STORAGE_KEY = 'racing_car_2027_profile_v3';

export function sanitizeUsername(input: string): string {
  const cleaned = input.replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().slice(0, 16);
  return cleaned.length >= 2 ? cleaned.toUpperCase() : 'PILOTE_2027';
}

export function sanitizeCustomText(input: string): string {
  return input.replace(/[^\p{L}\p{N}\-_ ]/gu, '').trim().slice(0, 12).toUpperCase();
}

export function getFlagSpec(flagId: string): FlagSpec {
  return FLAG_OPTIONS.find((f) => f.id === flagId) ?? FLAG_OPTIONS[0];
}

export function getLevelDifficultyConfig(level: number): {
  level: number;
  tierLabel: string;
  rivalSpeedBonusKmh: number;
  obstacleRatio: number;
  coinMultiplier: number;
  diamondBonus: number;
} {
  const safeLevel = Math.max(1, Math.floor(level));
  const tierLabel =
    safeLevel <= 10
      ? 'Série 1-10'
      : safeLevel <= 20
      ? 'Série 11-20'
      : safeLevel <= 40
      ? 'Élite'
      : safeLevel <= 60
      ? 'Maître'
      : 'Infini';

  return {
    level: safeLevel,
    tierLabel,
    rivalSpeedBonusKmh: Math.min(110, (safeLevel - 1) * 4.2),
    obstacleRatio: Math.min(0.46, 0.22 + (safeLevel - 1) * 0.014),
    coinMultiplier: 1 + Math.min(3.5, (safeLevel - 1) * 0.1),
    diamondBonus: Math.floor((safeLevel - 1) / 3),
  };
}

export function computeDriverLevelFromExp(exp: number): number {
  const safeExp = Math.max(0, Math.floor(exp));
  return 1 + Math.floor(Math.sqrt(safeExp / 250));
}

export function getCharacterSpec(characterId: string | null | undefined): CharacterSpec | null {
  if (!characterId) return null;
  return CHARACTER_CATALOG.find((c) => c.id === characterId) ?? null;
}

export function computeRaceExpEarned(
  position: number,
  mode: GameMode,
  profile: PlayerProfile
): number {
  const baseExp =
    mode === 'online'
      ? position === 1
        ? 140
        : position <= 3
        ? 95
        : 60
      : position === 1
      ? 120
      : position === 2
      ? 85
      : position === 3
      ? 60
      : 30;

  if (mode === 'online') {
    // Online mode enforces equal cars & perks for fair play
    return baseExp;
  }

  const char = getCharacterSpec(profile.equippedCharacterId);
  if (!char) return baseExp;
  return char.expIsMultiplier ? baseExp * char.expBonusValue : baseExp + char.expBonusValue;
}

export function sanitizeProfile(raw: Partial<PlayerProfile> | null | undefined): PlayerProfile {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_PROFILE,
      ownedCharacterIds: [],
      ownedCarIds: [...DEFAULT_PROFILE.ownedCarIds],
      upgrades: { ...DEFAULT_PROFILE.upgrades },
      levelStars: {},
      completedChallenges: [],
    };
  }

  const clampInt = (val: unknown, min: number, max: number, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, Math.round(val))) : fallback;

  const ownedCharSet = new Set<string>();
  if (Array.isArray(raw.ownedCharacterIds)) {
    for (const id of raw.ownedCharacterIds) {
      if (typeof id === 'string' && CHARACTER_CATALOG.some((c) => c.id === id)) {
        ownedCharSet.add(id);
      }
    }
  }
  const ownedCharacterIds = Array.from(ownedCharSet);
  const equippedCharacterId =
    typeof raw.equippedCharacterId === 'string' && ownedCharSet.has(raw.equippedCharacterId)
      ? raw.equippedCharacterId
      : null;

  const exp = clampInt(raw.exp, 0, 999_999_999, 0);
  const driverLevel = computeDriverLevelFromExp(exp);

  const ownedSet = new Set<string>(['veloce-gt']);
  if (Array.isArray(raw.ownedCarIds)) {
    for (const id of raw.ownedCarIds) {
      if (typeof id === 'string' && CAR_CATALOG.some((c) => c.id === id)) {
        ownedSet.add(id);
      }
    }
  }
  const ownedCarIds = Array.from(ownedSet);
  const equippedCarId =
    typeof raw.equippedCarId === 'string' && ownedSet.has(raw.equippedCarId) ? raw.equippedCarId : 'veloce-gt';

  const validColor = PAINT_SWATCHES.some((s) => s.hex === raw.carColorHex)
    ? (raw.carColorHex as number)
    : DEFAULT_PROFILE.carColorHex;

  const validAccent = PAINT_SWATCHES.some((s) => s.hex === raw.accentColorHex)
    ? (raw.accentColorHex as number)
    : DEFAULT_PROFILE.accentColorHex;

  const validRim: RimStyle =
    raw.rimStyle === 'chrome' || raw.rimStyle === 'matte' || raw.rimStyle === 'gold' || raw.rimStyle === 'cyan'
      ? raw.rimStyle
      : DEFAULT_PROFILE.rimStyle;

  const validFlag = FLAG_OPTIONS.some((f) => f.id === raw.flagId)
    ? (raw.flagId as string)
    : DEFAULT_PROFILE.flagId;

  const validTextColor = TEXT_COLOR_SWATCHES.some((t) => t.css === raw.customTextColor)
    ? (raw.customTextColor as string)
    : DEFAULT_PROFILE.customTextColor;

  const rawUp = raw.upgrades ?? DEFAULT_PROFILE.upgrades;

  const completedChallenges = Array.isArray(raw.completedChallenges)
    ? raw.completedChallenges.filter(
        (id): id is string => typeof id === 'string' && TIME_TRIAL_CHALLENGES.some((c) => c.id === id)
      )
    : [];

  const levelStars: Record<number, number> = {};
  if (raw.levelStars && typeof raw.levelStars === 'object') {
    for (const [k, v] of Object.entries(raw.levelStars)) {
      const lvl = Number(k);
      if (Number.isInteger(lvl) && lvl >= 1 && typeof v === 'number' && Number.isFinite(v)) {
        const clampedStars = Math.max(0, Math.min(3, Math.floor(v)));
        if (clampedStars > 0) levelStars[lvl] = clampedStars;
      }
    }
  }

  const totalStars = getTotalStars(levelStars);
  let highestLevel = clampInt(raw.highestLevel, 1, 999_999, 1);
  // Enforce terrain star gate on highestLevel
  while (highestLevel > 1 && !isTerrainUnlocked(getTerrainForLevel(highestLevel).index, totalStars)) {
    highestLevel--;
  }
  const currentLevel = Math.min(highestLevel, clampInt(raw.currentLevel, 1, 999_999, 1));

  return {
    username: typeof raw.username === 'string' ? sanitizeUsername(raw.username) : DEFAULT_PROFILE.username,
    coins: clampInt(raw.coins, 0, 9_999_999, DEFAULT_PROFILE.coins),
    diamonds: clampInt(raw.diamonds, 0, 999_999, DEFAULT_PROFILE.diamonds),
    exp,
    driverLevel,
    ownedCharacterIds,
    equippedCharacterId,
    ownedCarIds,
    equippedCarId,
    carColorHex: validColor,
    accentColorHex: validAccent,
    rimStyle: validRim,
    flagId: validFlag,
    customText:
      typeof raw.customText === 'string' ? sanitizeCustomText(raw.customText) : DEFAULT_PROFILE.customText,
    customTextColor: validTextColor,
    upgrades: {
      engine: clampInt(rawUp.engine, 1, MAX_UPGRADE_LEVEL, 1),
      accel: clampInt(rawUp.accel, 1, MAX_UPGRADE_LEVEL, 1),
      nitro: clampInt(rawUp.nitro, 1, MAX_UPGRADE_LEVEL, 1),
      bombs: clampInt(rawUp.bombs, 1, MAX_UPGRADE_LEVEL, 1),
    },
    currentLevel,
    highestLevel,
    levelStars,
    completedChallenges: Array.from(new Set(completedChallenges)),
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return sanitizeProfile(null);
    return sanitizeProfile(JSON.parse(raw) as Partial<PlayerProfile>);
  } catch {
    return sanitizeProfile(null);
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function getUpgradeCostCoins(level: number): number {
  return 250 * level;
}

export function getEquippedCarSpec(profile: PlayerProfile): CarModelSpec {
  return CAR_CATALOG.find((c) => c.id === profile.equippedCarId) ?? CAR_CATALOG[0];
}

export function getCarPerformanceStats(
  profile: PlayerProfile,
  mode: GameMode = 'solo'
): {
  topSpeedBonusKmh: number;
  accelMultiplier: number;
  maxNitroCapacity: number;
  startingBombs: number;
  reliabilityFactor: number;
} {
  // Online mode enforces 100% equal baseline cars (ignores upgrades, car tiers & equipped drivers)
  if (mode === 'online') {
    return {
      topSpeedBonusKmh: 0,
      accelMultiplier: 1,
      maxNitroCapacity: 100,
      startingBombs: 3,
      reliabilityFactor: 0.9,
    };
  }

  const spec = getEquippedCarSpec(profile);
  const char = getCharacterSpec(profile.equippedCharacterId);
  const engineBonus = (profile.upgrades.engine - 1) * 7.5;
  const accelBonus = (profile.upgrades.accel - 1) * 0.12;
  const nitroBonus = (profile.upgrades.nitro - 1) * 12;
  const bombsCount = 2 + profile.upgrades.bombs;

  return {
    topSpeedBonusKmh: spec.speedBonusKmh + engineBonus + (char?.speedBonusKmh ?? 0),
    accelMultiplier: 1 + spec.accelBonus + accelBonus + (char?.accelBonus ?? 0),
    maxNitroCapacity: 100 + spec.nitroCapacityBonus + nitroBonus,
    startingBombs: bombsCount,
    reliabilityFactor: spec.reliability / 100,
  };
}

export function buyOrEquipCharacter(
  profile: PlayerProfile,
  characterId: string
): { profile: PlayerProfile; ok: boolean; reason?: string } {
  const spec = CHARACTER_CATALOG.find((c) => c.id === characterId);
  if (!spec) return { profile, ok: false, reason: 'Personnage introuvable.' };

  if (profile.ownedCharacterIds.includes(characterId)) {
    const nextEquipped = profile.equippedCharacterId === characterId ? null : characterId;
    return {
      profile: {
        ...profile,
        equippedCharacterId: nextEquipped,
      },
      ok: true,
    };
  }

  if (profile.coins < spec.priceCoins || profile.diamonds < spec.priceDiamonds) {
    return { profile, ok: false, reason: 'Pièces ou diamants insuffisants.' };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins - spec.priceCoins,
      diamonds: profile.diamonds - spec.priceDiamonds,
      ownedCharacterIds: [...profile.ownedCharacterIds, characterId],
      equippedCharacterId: characterId,
    },
    ok: true,
  };
}

export function buyOrEquipCar(
  profile: PlayerProfile,
  carId: string
): { profile: PlayerProfile; ok: boolean; reason?: string } {
  const spec = CAR_CATALOG.find((c) => c.id === carId);
  if (!spec) return { profile, ok: false, reason: 'Modèle introuvable.' };

  if (profile.ownedCarIds.includes(carId)) {
    return {
      profile: {
        ...profile,
        equippedCarId: carId,
        carColorHex: spec.defaultColorHex,
        accentColorHex: spec.defaultAccentHex,
      },
      ok: true,
    };
  }

  if (profile.coins < spec.priceCoins || profile.diamonds < spec.priceDiamonds) {
    return { profile, ok: false, reason: 'Pièces ou diamants insuffisants.' };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins - spec.priceCoins,
      diamonds: profile.diamonds - spec.priceDiamonds,
      ownedCarIds: [...profile.ownedCarIds, carId],
      equippedCarId: carId,
      carColorHex: spec.defaultColorHex,
      accentColorHex: spec.defaultAccentHex,
    },
    ok: true,
  };
}

export function sellCar(
  profile: PlayerProfile,
  carId: string
): { profile: PlayerProfile; ok: boolean; earnedCoins: number; reason?: string } {
  if (carId === 'veloce-gt') {
    return { profile, ok: false, earnedCoins: 0, reason: 'Voiture de base non vendable.' };
  }
  if (!profile.ownedCarIds.includes(carId)) {
    return { profile, ok: false, earnedCoins: 0, reason: 'Voiture non possédée.' };
  }
  const spec = CAR_CATALOG.find((c) => c.id === carId);
  if (!spec || spec.resaleCoins <= 0) {
    return { profile, ok: false, earnedCoins: 0, reason: 'Revente indisponible.' };
  }

  const nextOwned = profile.ownedCarIds.filter((id) => id !== carId);
  const wasEquipped = profile.equippedCarId === carId;
  const fallbackCar = CAR_CATALOG[0];

  return {
    profile: {
      ...profile,
      coins: profile.coins + spec.resaleCoins,
      ownedCarIds: nextOwned,
      equippedCarId: wasEquipped ? fallbackCar.id : profile.equippedCarId,
      carColorHex: wasEquipped ? fallbackCar.defaultColorHex : profile.carColorHex,
      accentColorHex: wasEquipped ? fallbackCar.defaultAccentHex : profile.accentColorHex,
    },
    ok: true,
    earnedCoins: spec.resaleCoins,
  };
}

export function purchaseUpgrade(
  profile: PlayerProfile,
  key: UpgradeKey
): { profile: PlayerProfile; ok: boolean; reason?: string } {
  const currentLevel = profile.upgrades[key];
  if (currentLevel >= MAX_UPGRADE_LEVEL) {
    return { profile, ok: false, reason: 'Niveau maximum atteint.' };
  }
  const cost = getUpgradeCostCoins(currentLevel);
  if (profile.coins < cost) {
    return { profile, ok: false, reason: 'Pièces insuffisantes.' };
  }
  return {
    profile: {
      ...profile,
      coins: profile.coins - cost,
      upgrades: {
        ...profile.upgrades,
        [key]: currentLevel + 1,
      },
    },
    ok: true,
  };
}
