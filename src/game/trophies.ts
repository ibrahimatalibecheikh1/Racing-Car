import type { PlayerProfile } from './profile';
import type { RaceSnapshot } from './raceEngine';

export type TrophyTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface PlayerStats {
  racesCompleted: number;
  soloWins: number;
  podiums: number;
  onlineRaces: number;
  onlineWins: number;
  totalOvertakes: number;
  totalCoinsCollected: number;
  bestTopSpeedKmh: number;
  flightsCompleted: number;
  timeTrialsPassed: number;
}

export const DEFAULT_PLAYER_STATS: PlayerStats = {
  racesCompleted: 0,
  soloWins: 0,
  podiums: 0,
  onlineRaces: 0,
  onlineWins: 0,
  totalOvertakes: 0,
  totalCoinsCollected: 0,
  bestTopSpeedKmh: 0,
  flightsCompleted: 0,
  timeTrialsPassed: 0,
};

export interface TrophySpec {
  id: string;
  title: string;
  description: string;
  tier: TrophyTier;
  rewardCoins: number;
  rewardDiamonds: number;
  target: number;
  getProgress: (profile: PlayerProfile) => number;
}

export const TROPHY_CATALOG: TrophySpec[] = [
  {
    id: 'first_race',
    title: 'Premiers Tours',
    description: 'Terminer votre première course.',
    tier: 'bronze',
    rewardCoins: 300,
    rewardDiamonds: 3,
    target: 1,
    getProgress: (p) => p.stats.racesCompleted,
  },
  {
    id: 'first_win',
    title: 'Premier Or',
    description: 'Remporter une victoire en 1ère place.',
    tier: 'bronze',
    rewardCoins: 600,
    rewardDiamonds: 6,
    target: 1,
    getProgress: (p) => p.stats.soloWins + p.stats.onlineWins,
  },
  {
    id: 'speed_280',
    title: 'Mur de la Vitesse',
    description: 'Atteindre 280 km/h en course.',
    tier: 'bronze',
    rewardCoins: 500,
    rewardDiamonds: 5,
    target: 280,
    getProgress: (p) => p.stats.bestTopSpeedKmh,
  },
  {
    id: 'overtake_15',
    title: 'Chasseur de Trajectoires',
    description: 'Réaliser 15 dépassements cumulés.',
    tier: 'bronze',
    rewardCoins: 600,
    rewardDiamonds: 6,
    target: 15,
    getProgress: (p) => p.stats.totalOvertakes,
  },
  {
    id: 'flyer_3',
    title: 'Pilote du Ciel',
    description: 'Voler 3 fois grâce aux ailes.',
    tier: 'silver',
    rewardCoins: 650,
    rewardDiamonds: 6,
    target: 3,
    getProgress: (p) => p.stats.flightsCompleted,
  },
  {
    id: 'podium_5',
    title: 'Habitué du Podium',
    description: 'Monter sur le podium 5 fois.',
    tier: 'silver',
    rewardCoins: 900,
    rewardDiamonds: 8,
    target: 5,
    getProgress: (p) => p.stats.podiums,
  },
  {
    id: 'coins_500',
    title: 'Chasseur d’Or',
    description: 'Ramasser 500 pièces sur la piste.',
    tier: 'silver',
    rewardCoins: 750,
    rewardDiamonds: 8,
    target: 500,
    getProgress: (p) => p.stats.totalCoinsCollected,
  },
  {
    id: 'chrono_1',
    title: 'Maître du Chrono',
    description: 'Réussir un défi Contre-la-Montre.',
    tier: 'silver',
    rewardCoins: 750,
    rewardDiamonds: 10,
    target: 1,
    getProgress: (p) => p.stats.timeTrialsPassed,
  },
  {
    id: 'car_collector',
    title: 'Collectionneur Luxe',
    description: 'Posséder 2 voitures dans le garage.',
    tier: 'silver',
    rewardCoins: 800,
    rewardDiamonds: 10,
    target: 2,
    getProgress: (p) => p.ownedCarIds.length,
  },
  {
    id: 'level_5',
    title: 'Ascension',
    description: 'Atteindre le niveau 5 en campagne.',
    tier: 'gold',
    rewardCoins: 1000,
    rewardDiamonds: 12,
    target: 5,
    getProgress: (p) => p.highestLevel,
  },
  {
    id: 'speed_340',
    title: 'Supersonique',
    description: 'Atteindre 340 km/h en pointe.',
    tier: 'gold',
    rewardCoins: 1200,
    rewardDiamonds: 12,
    target: 340,
    getProgress: (p) => p.stats.bestTopSpeedKmh,
  },
  {
    id: 'wins_5',
    title: 'Roi de la Piste',
    description: 'Remporter 5 victoires en Solo.',
    tier: 'gold',
    rewardCoins: 1500,
    rewardDiamonds: 15,
    target: 5,
    getProgress: (p) => p.stats.soloWins,
  },
  {
    id: 'online_1',
    title: 'Pilote Connecté',
    description: 'Terminer une course en ligne.',
    tier: 'silver',
    rewardCoins: 900,
    rewardDiamonds: 10,
    target: 1,
    getProgress: (p) => p.stats.onlineRaces,
  },
  {
    id: 'online_win',
    title: 'Champion Mondial',
    description: 'Gagner une course en mode En Ligne.',
    tier: 'platinum',
    rewardCoins: 2000,
    rewardDiamonds: 20,
    target: 1,
    getProgress: (p) => p.stats.onlineWins,
  },
];

export function evaluatePassiveTrophies(profile: PlayerProfile): {
  profile: PlayerProfile;
  newlyUnlocked: TrophySpec[];
} {
  const already = new Set(profile.unlockedTrophyIds);
  const newlyUnlocked: TrophySpec[] = [];
  let bonusCoins = 0;
  let bonusDiamonds = 0;

  for (const trophy of TROPHY_CATALOG) {
    if (already.has(trophy.id)) continue;
    if (trophy.getProgress(profile) >= trophy.target) {
      already.add(trophy.id);
      newlyUnlocked.push(trophy);
      bonusCoins += trophy.rewardCoins;
      bonusDiamonds += trophy.rewardDiamonds;
    }
  }

  if (newlyUnlocked.length === 0) {
    return { profile, newlyUnlocked };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins + bonusCoins,
      diamonds: profile.diamonds + bonusDiamonds,
      unlockedTrophyIds: Array.from(already),
    },
    newlyUnlocked,
  };
}

export function evaluateTrophiesAfterRace(
  profile: PlayerProfile,
  snap: RaceSnapshot,
  flightUsedInRace: boolean
): {
  profile: PlayerProfile;
  newlyUnlocked: TrophySpec[];
} {
  const prev = profile.stats;
  const isDrive = snap.mode === 'drive';
  const nextStats: PlayerStats = {
    racesCompleted: prev.racesCompleted + (isDrive ? 0 : 1),
    soloWins: prev.soloWins + (snap.mode === 'solo' && snap.position === 1 ? 1 : 0),
    podiums: prev.podiums + (snap.mode !== 'timetrial' && !isDrive && snap.position <= 3 ? 1 : 0),
    onlineRaces: prev.onlineRaces + (snap.mode === 'online' ? 1 : 0),
    onlineWins: prev.onlineWins + (snap.mode === 'online' && snap.position === 1 ? 1 : 0),
    totalOvertakes: prev.totalOvertakes + Math.max(0, snap.overtakes),
    totalCoinsCollected: prev.totalCoinsCollected + Math.max(0, snap.coinsCollected),
    bestTopSpeedKmh: Math.max(prev.bestTopSpeedKmh, Math.round(snap.topSpeedKmh)),
    flightsCompleted: prev.flightsCompleted + (flightUsedInRace ? 1 : 0),
    timeTrialsPassed: prev.timeTrialsPassed + (snap.mode === 'timetrial' && snap.challengePassed ? 1 : 0),
  };

  return evaluatePassiveTrophies({
    ...profile,
    stats: nextStats,
  });
}

export function getTrophyTierLabel(tier: TrophyTier): string {
  switch (tier) {
    case 'bronze':
      return 'Bronze';
    case 'silver':
      return 'Argent';
    case 'gold':
      return 'Or';
    case 'platinum':
      return 'Platine';
  }
}

export function getTrophyTierStyles(tier: TrophyTier): {
  border: string;
  bg: string;
  text: string;
  iconBg: string;
} {
  switch (tier) {
    case 'bronze':
      return {
        border: 'border-orange-400/45',
        bg: 'bg-orange-500/10',
        text: 'text-orange-300',
        iconBg: 'bg-orange-500/20 text-orange-300 border-orange-400/50',
      };
    case 'silver':
      return {
        border: 'border-slate-300/45',
        bg: 'bg-slate-400/10',
        text: 'text-slate-200',
        iconBg: 'bg-slate-300/20 text-slate-100 border-slate-300/50',
      };
    case 'gold':
      return {
        border: 'border-amber-400/60',
        bg: 'bg-amber-500/12',
        text: 'text-amber-300',
        iconBg: 'bg-amber-400/25 text-amber-200 border-amber-300/70',
      };
    case 'platinum':
      return {
        border: 'border-cyan-300/65',
        bg: 'bg-cyan-500/15',
        text: 'text-cyan-200',
        iconBg: 'bg-cyan-400/25 text-cyan-100 border-cyan-300/70',
      };
  }
}
