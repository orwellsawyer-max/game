import { COMMENDATIONS } from './data/commendations';
import {
  getUpgradeCost,
  SUIT_UPGRADE_CATALOG,
  WEAPON_ORDER,
  WEAPON_UPGRADE_CATALOG,
} from './data/weapons';
import {
  CampaignSaveSlot,
  CareerRecord,
  DifficultyId,
  GameSettings,
  KeybindsConfig,
  MatchStats,
  SuitUpgradeLevels,
  SuitUpgradeStat,
  WeaponId,
  WeaponMasteryEntry,
  WeaponUpgradeLevels,
  WeaponUpgradeStat,
} from './types';

const SETTINGS_KEY = 'iron_sector_settings_v2';
const CAREER_KEY = 'iron_sector_career_v2';
const CAMPAIGN_SLOTS_KEY = 'iron_sector_campaign_slots_v1';

export interface DpiSensitivityProfile {
  id: string;
  label: string;
  description: string;
  mouseDpi: number;
  mouseSensitivity: number;
  adsSensitivityMultiplier: number;
}

export const DPI_PROFILE_PRESETS: DpiSensitivityProfile[] = [
  {
    id: 'precision',
    label: 'Low (400 DPI)',
    description: '400 DPI · 1.0',
    mouseDpi: 400,
    mouseSensitivity: 1.0,
    adsSensitivityMultiplier: 0.65,
  },
  {
    id: 'balanced',
    label: 'Medium (800 DPI)',
    description: '800 DPI · 1.0',
    mouseDpi: 800,
    mouseSensitivity: 1.0,
    adsSensitivityMultiplier: 0.72,
  },
  {
    id: 'hypershot',
    label: 'Fast (1600 DPI)',
    description: '1600 DPI · 0.8',
    mouseDpi: 1600,
    mouseSensitivity: 0.8,
    adsSensitivityMultiplier: 0.75,
  },
  {
    id: 'ultra',
    label: 'Ultra (3200 DPI)',
    description: '3200 DPI · 0.65',
    mouseDpi: 3200,
    mouseSensitivity: 0.65,
    adsSensitivityMultiplier: 0.78,
  },
];

export const DEFAULT_KEYBINDS: KeybindsConfig = {
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  slide: 'KeyC',
  dash: 'KeyE',
  reload: 'KeyR',
  grenade: 'KeyG',
  cycleGrenade: 'KeyQ',
  inspect: 'KeyF',
  pause: 'KeyP',
};

export const KEYBIND_LABELS: Record<keyof KeybindsConfig, string> = {
  moveForward: 'Forward',
  moveBackward: 'Backward',
  moveLeft: 'Left',
  moveRight: 'Right',
  jump: 'Jump',
  sprint: 'Sprint',
  slide: 'Slide / Crouch',
  dash: 'Dash',
  reload: 'Reload',
  grenade: 'Grenade',
  cycleGrenade: 'Swap Grenade',
  inspect: 'Inspect',
  pause: 'Pause',
};

export function formatKeyCode(code: string): string {
  if (!code) return 'Unbound';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'Space') return 'Space';
  return code;
}

export const DEFAULT_SETTINGS: GameSettings = {
  playerCallsign: 'VIPER-1',
  mouseDpi: 800,
  mouseSensitivity: 1.0,
  adsSensitivityMultiplier: 0.72,
  fov: 85,
  invertY: false,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  ambientVolume: 0.3,
  crosshairStyle: 'tactical',
  crosshairColor: '#F8FAFC',
  showMinimap: true,
  showFps: true,
  showSpeedometer: true,
  shadowsEnabled: false,
  weaponBobEnabled: true,
  keybinds: { ...DEFAULT_KEYBINDS },
};

function createDefaultWeaponUpgrades(): Record<WeaponId, WeaponUpgradeLevels> {
  const rec = {} as Record<WeaponId, WeaponUpgradeLevels>;
  for (const id of WEAPON_ORDER) {
    rec[id] = { damage: 0, capacity: 0, handling: 0, stability: 0 };
  }
  return rec;
}

function createDefaultWeaponMastery(): Record<WeaponId, WeaponMasteryEntry> {
  const rec = {} as Record<WeaponId, WeaponMasteryEntry>;
  for (const id of WEAPON_ORDER) {
    rec[id] = { kills: 0, headshots: 0, damage: 0 };
  }
  return rec;
}

export const DEFAULT_SUIT_UPGRADES: SuitUpgradeLevels = {
  armorHp: 0,
  shieldCap: 0,
  slideThrusters: 0,
  dashCapacitor: 0,
  ordnanceBelt: 0,
};

export const DEFAULT_CAREER: CareerRecord = {
  credits: 350,
  totalKills: 0,
  totalHeadshots: 0,
  totalGames: 0,
  victories: 0,
  slideKills: 0,
  airborneKills: 0,
  grenadeKills: 0,
  barrelKills: 0,
  peakSpeedRecord: 0,
  bestStreakRecord: 0,
  bestAccuracyRecord: 0,
  nightmareVictories: 0,
  bestScores: {
    foundry: 0,
    cryo: 0,
    obsidian: 0,
    dock: 0,
    reactor: 0,
    spire: 0,
    vault: 0,
  },
  bestSurvivalWave: 0,
  claimedCommendations: [],
  weaponUpgrades: createDefaultWeaponUpgrades(),
  suitUpgrades: { ...DEFAULT_SUIT_UPGRADES },
  weaponMastery: createDefaultWeaponMastery(),
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keybinds: {
        ...DEFAULT_KEYBINDS,
        ...(parsed.keybinds ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCareer(): CareerRecord {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) {
      return {
        ...DEFAULT_CAREER,
        bestScores: { ...DEFAULT_CAREER.bestScores },
        weaponUpgrades: createDefaultWeaponUpgrades(),
        suitUpgrades: { ...DEFAULT_SUIT_UPGRADES },
        weaponMastery: createDefaultWeaponMastery(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<CareerRecord>;
    const weaponUpgrades = createDefaultWeaponUpgrades();
    const weaponMastery = createDefaultWeaponMastery();
    for (const id of WEAPON_ORDER) {
      if (parsed.weaponUpgrades?.[id]) {
        weaponUpgrades[id] = {
          ...weaponUpgrades[id],
          ...parsed.weaponUpgrades[id],
        };
      }
      if (parsed.weaponMastery?.[id]) {
        weaponMastery[id] = {
          ...weaponMastery[id],
          ...parsed.weaponMastery[id],
        };
      }
    }
    return {
      ...DEFAULT_CAREER,
      ...parsed,
      bestScores: {
        ...DEFAULT_CAREER.bestScores,
        ...(parsed.bestScores ?? {}),
      },
      claimedCommendations: Array.isArray(parsed.claimedCommendations)
        ? [...parsed.claimedCommendations]
        : [],
      weaponUpgrades,
      suitUpgrades: {
        ...DEFAULT_SUIT_UPGRADES,
        ...(parsed.suitUpgrades ?? {}),
      },
      weaponMastery,
    };
  } catch {
    return {
      ...DEFAULT_CAREER,
      bestScores: { ...DEFAULT_CAREER.bestScores },
      claimedCommendations: [],
      weaponUpgrades: createDefaultWeaponUpgrades(),
      suitUpgrades: { ...DEFAULT_SUIT_UPGRADES },
      weaponMastery: createDefaultWeaponMastery(),
    };
  }
}

export function saveCareer(career: CareerRecord): void {
  try {
    localStorage.setItem(CAREER_KEY, JSON.stringify(career));
  } catch {
    // ignore storage quota errors
  }
}

export function addCareerCredits(delta: number): CareerRecord {
  const career = loadCareer();
  career.credits = Math.max(0, career.credits + Math.round(delta));
  saveCareer(career);
  return career;
}

export function recordMatchToCareer(
  stats: MatchStats,
  creditsAlreadyBanked = false,
): CareerRecord {
  const career = loadCareer();
  career.totalKills += stats.kills;
  career.totalHeadshots += stats.headshots;
  career.totalGames += 1;
  if (!creditsAlreadyBanked) {
    career.credits += stats.creditsEarned;
  }
  if (stats.victory) {
    career.victories += 1;
    if (stats.difficulty === 'nightmare') {
      career.nightmareVictories += 1;
    }
  }
  if (stats.bestStreak > career.bestStreakRecord) {
    career.bestStreakRecord = stats.bestStreak;
  }
  const accuracy =
    stats.shotsFired > 0
      ? Math.min(100, Math.round((stats.shotsHit / stats.shotsFired) * 100))
      : 0;
  if (accuracy > career.bestAccuracyRecord) {
    career.bestAccuracyRecord = accuracy;
  }
  if (stats.score > (career.bestScores[stats.sectorId] ?? 0)) {
    career.bestScores[stats.sectorId] = stats.score;
  }
  if (stats.mode === 'survival' && stats.wavesCleared > career.bestSurvivalWave) {
    career.bestSurvivalWave = stats.wavesCleared;
  }

  if (stats.breakdown) {
    career.slideKills += stats.breakdown.slideKills;
    career.airborneKills += stats.breakdown.airborneKills;
    career.grenadeKills += stats.breakdown.grenadeKills;
    career.barrelKills += stats.breakdown.barrelKills;
    if (stats.breakdown.peakSpeedMps > career.peakSpeedRecord) {
      career.peakSpeedRecord = stats.breakdown.peakSpeedMps;
    }
    for (const wt of stats.breakdown.weaponTelemetry) {
      const m = career.weaponMastery[wt.weaponId];
      if (m) {
        m.kills += wt.kills;
        m.headshots += wt.headshots;
        m.damage += wt.damageDealt;
      }
    }
  }

  saveCareer(career);
  return career;
}

export function claimCommendationReward(
  career: CareerRecord,
  commendationId: string,
): CareerRecord | null {
  const def = COMMENDATIONS.find((c) => c.id === commendationId);
  if (!def) return null;
  if (career.claimedCommendations.includes(commendationId)) return null;
  if (def.evaluateProgress(career) < def.target) return null;

  const updated: CareerRecord = {
    ...career,
    credits: career.credits + def.creditReward,
    claimedCommendations: [...career.claimedCommendations, commendationId],
  };
  saveCareer(updated);
  return updated;
}

export function purchaseWeaponUpgrade(
  career: CareerRecord,
  weaponId: WeaponId,
  stat: WeaponUpgradeStat,
): CareerRecord | null {
  const currentLvl = career.weaponUpgrades[weaponId][stat];
  const entry = WEAPON_UPGRADE_CATALOG[stat];
  if (currentLvl >= entry.maxLevel) return null;
  const cost = getUpgradeCost(entry, currentLvl);
  if (career.credits < cost) return null;

  const updated: CareerRecord = {
    ...career,
    credits: career.credits - cost,
    weaponUpgrades: {
      ...career.weaponUpgrades,
      [weaponId]: {
        ...career.weaponUpgrades[weaponId],
        [stat]: currentLvl + 1,
      },
    },
  };
  saveCareer(updated);
  return updated;
}

export function purchaseSuitUpgrade(
  career: CareerRecord,
  stat: SuitUpgradeStat,
): CareerRecord | null {
  const currentLvl = career.suitUpgrades[stat];
  const entry = SUIT_UPGRADE_CATALOG[stat];
  if (currentLvl >= entry.maxLevel) return null;
  const cost = getUpgradeCost(entry, currentLvl);
  if (career.credits < cost) return null;

  const updated: CareerRecord = {
    ...career,
    credits: career.credits - cost,
    suitUpgrades: {
      ...career.suitUpgrades,
      [stat]: currentLvl + 1,
    },
  };
  saveCareer(updated);
  return updated;
}

/**
 * Computes approximate centimeters per 360-degree turn from DPI and in-game sensitivity.
 */
export function computeCmPer360(dpi: number, sens: number): number {
  const radPerPixel = 0.0021 * sens * (800 / Math.max(100, dpi));
  const pixelsPer360 = (Math.PI * 2) / Math.max(1e-6, radPerPixel);
  const inchesPer360 = pixelsPer360 / Math.max(100, dpi);
  return Number((inchesPer360 * 2.54).toFixed(1));
}

export function createEmptyCampaignSlot(slotId: 1 | 2 | 3): CampaignSaveSlot {
  return {
    slotId,
    exists: false,
    callsign: 'VEGA',
    updatedAt: 0,
    playtimeSeconds: 0,
    difficulty: 'veteran',
    credits: 650,
    streetRep: 0,
    ownedWeapons: ['carbine', 'revolver'],
    storyFlags: {},
    robbedLocationIds: [],
    playerPos: { x: -215, y: 0.14, z: 225, yaw: 0 },
    completedMissionIds: [],
    liberatedRegions: ['harbor_docks'],
    unlockedFastTravelRegions: ['harbor_docks'],
    collectedIntelIds: [],
    activeMissionId: null,
    activeStageIndex: 0,
  };
}

const VALID_CITY_REGIONS = new Set([
  'harbor_docks',
  'midtown_strip',
  'downtown_core',
  'eastside_precinct',
  'hillcrest_heights',
  'industrial_yards',
]);

function sanitizeCityRegions(list: unknown): CampaignSaveSlot['liberatedRegions'] {
  if (!Array.isArray(list)) return ['harbor_docks'];
  const valid = list.filter(
    (r): r is CampaignSaveSlot['liberatedRegions'][number] =>
      typeof r === 'string' && VALID_CITY_REGIONS.has(r),
  );
  return valid.length > 0 ? valid : ['harbor_docks'];
}

export function loadCampaignSlots(): CampaignSaveSlot[] {
  const defaults: CampaignSaveSlot[] = [
    createEmptyCampaignSlot(1),
    createEmptyCampaignSlot(2),
    createEmptyCampaignSlot(3),
  ];
  try {
    const raw = localStorage.getItem(CAMPAIGN_SLOTS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CampaignSaveSlot>[];
    if (!Array.isArray(parsed)) return defaults;

    return ([1, 2, 3] as const).map((slotId, idx) => {
      const found = parsed.find((s) => s.slotId === slotId) ?? parsed[idx];
      if (!found) return defaults[idx];
      const base = createEmptyCampaignSlot(slotId);
      const validRegions = sanitizeCityRegions(found.liberatedRegions);
      const isLegacy =
        Array.isArray(found.liberatedRegions) &&
        found.liberatedRegions.some((r) => typeof r === 'string' && !VALID_CITY_REGIONS.has(r));

      return {
        ...base,
        ...found,
        slotId,
        credits: typeof found.credits === 'number' ? found.credits : base.credits,
        streetRep: typeof found.streetRep === 'number' ? found.streetRep : 0,
        ownedWeapons:
          Array.isArray(found.ownedWeapons) && found.ownedWeapons.length > 0
            ? [...found.ownedWeapons]
            : [...base.ownedWeapons],
        storyFlags:
          found.storyFlags && typeof found.storyFlags === 'object' ? { ...found.storyFlags } : {},
        robbedLocationIds: Array.isArray(found.robbedLocationIds)
          ? [...found.robbedLocationIds]
          : [],
        playerPos: isLegacy
          ? { ...base.playerPos }
          : { ...base.playerPos, ...(found.playerPos ?? {}) },
        completedMissionIds: isLegacy
          ? []
          : Array.isArray(found.completedMissionIds)
            ? [...found.completedMissionIds]
            : [],
        liberatedRegions: validRegions,
        unlockedFastTravelRegions: isLegacy
          ? ['harbor_docks']
          : sanitizeCityRegions(found.unlockedFastTravelRegions),
        collectedIntelIds: isLegacy
          ? []
          : Array.isArray(found.collectedIntelIds)
            ? [...found.collectedIntelIds]
            : [],
      };
    });
  } catch {
    return defaults;
  }
}

export function saveCampaignSlots(slots: CampaignSaveSlot[]): void {
  try {
    localStorage.setItem(CAMPAIGN_SLOTS_KEY, JSON.stringify(slots));
  } catch {
    // ignore storage quota errors
  }
}

export function createCampaignSlot(
  slotId: 1 | 2 | 3,
  callsign: string,
  difficulty: DifficultyId,
): CampaignSaveSlot[] {
  const slots = loadCampaignSlots();
  const trimmed = callsign.trim().toUpperCase().slice(0, 16) || 'VIPER-1';
  const fresh: CampaignSaveSlot = {
    ...createEmptyCampaignSlot(slotId),
    exists: true,
    callsign: trimmed,
    difficulty,
    updatedAt: Date.now(),
  };
  const next = slots.map((s) => (s.slotId === slotId ? fresh : s));
  saveCampaignSlots(next);
  return next;
}

export function updateCampaignSlot(slot: CampaignSaveSlot): CampaignSaveSlot[] {
  const slots = loadCampaignSlots();
  const stamped: CampaignSaveSlot = {
    ...slot,
    exists: true,
    updatedAt: Date.now(),
  };
  const next = slots.map((s) => (s.slotId === slot.slotId ? stamped : s));
  saveCampaignSlots(next);
  return next;
}

export function deleteCampaignSlot(slotId: 1 | 2 | 3): CampaignSaveSlot[] {
  const slots = loadCampaignSlots();
  const next = slots.map((s) => (s.slotId === slotId ? createEmptyCampaignSlot(slotId) : s));
  saveCampaignSlots(next);
  return next;
}
