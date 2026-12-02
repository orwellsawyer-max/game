import { COMMENDATIONS } from './data/commendations';
import {
  ALL_WEAPON_ORDER,
  ATTACHMENTS,
  DEFAULT_HOTBAR_ORDER,
  getDefaultAttachmentsForWeapon,
  getUpgradeCost,
  getWeaponShopPrice,
  SUIT_UPGRADE_CATALOG,
  WEAPON_ORDER,
  WEAPON_UPGRADE_CATALOG,
} from './data/weapons';
import {
  AttachmentId,
  AttachmentSlot,
  CareerRecord,
  EquippedAttachments,
  GameSettings,
  HotbarSlotItem,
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
const WAR20_LOADOUT_KEY = 'iron_sector_war20_v1';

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
  fire: 'Mouse0',
  ads: 'Mouse2',
  reload: 'KeyR',
  grenade: 'KeyG',
  cycleGrenade: 'KeyQ',
  interact: 'KeyH',
  inspect: 'KeyF',
  shop: 'KeyB',
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
  slot5: 'Digit5',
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
  fire: 'Shoot / Throw Knife',
  ads: 'Aim Down Sights / Stab',
  reload: 'Reload',
  grenade: 'Quick Grenade',
  cycleGrenade: 'Swap Grenade',
  interact: 'Pick Up Knife',
  inspect: 'Inspect Weapon',
  shop: '20v20 Gun Shop',
  slot1: 'Hotbar Slot 1',
  slot2: 'Hotbar Slot 2',
  slot3: 'Hotbar Slot 3',
  slot4: 'Hotbar Slot 4',
  slot5: 'Hotbar Slot 5',
  pause: 'Pause Menu',
};

export function formatKeyCode(code: string): string {
  if (!code) return 'Unbound';
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code === 'Mouse3') return 'MB4';
  if (code === 'Mouse4') return 'MB5';
  if (code.startsWith('Mouse')) return `MB${Number(code.slice(5)) + 1}`;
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
  for (const id of ALL_WEAPON_ORDER) {
    rec[id] = { damage: 0, capacity: 0, handling: 0, stability: 0 };
  }
  return rec;
}

function createDefaultWeaponMastery(): Record<WeaponId, WeaponMasteryEntry> {
  const rec = {} as Record<WeaponId, WeaponMasteryEntry>;
  for (const id of ALL_WEAPON_ORDER) {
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
  knifeMastery: 0,
  sprintAgility: 0,
  scavengerTech: 0,
  vampiricCore: 0,
  critOptics: 0,
};

export const DEFAULT_CAREER: CareerRecord = {
  credits: 500,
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
  unlockedWeapons: [...WEAPON_ORDER],
  selectedLoadoutGuns: ['carbine', 'shotgun', 'smg'],
  hotbarOrder: [...DEFAULT_HOTBAR_ORDER],
  unlockedAttachments: {},
  equippedAttachments: {},
};

function sanitizeHotbarOrder(raw?: unknown): HotbarSlotItem[] {
  const valid: HotbarSlotItem[] = ['gun0', 'gun1', 'gun2', 'grenade', 'knife'];
  if (!Array.isArray(raw)) return [...DEFAULT_HOTBAR_ORDER];
  const filtered = raw.filter((item): item is HotbarSlotItem =>
    valid.includes(item as HotbarSlotItem),
  );
  const unique = Array.from(new Set(filtered));
  for (const v of valid) {
    if (!unique.includes(v)) unique.push(v);
  }
  return unique.slice(0, 5);
}

function sanitizeLoadoutGuns(
  raw: unknown,
  unlocked: WeaponId[],
): [WeaponId, WeaponId, WeaponId] {
  const pool = unlocked.length >= 3 ? unlocked : [...WEAPON_ORDER];
  const valid: WeaponId[] = Array.isArray(raw)
    ? raw.filter((w): w is WeaponId => pool.includes(w as WeaponId))
    : [];
  const dedup = Array.from(new Set(valid));
  for (const candidate of pool) {
    if (dedup.length >= 3) break;
    if (!dedup.includes(candidate)) dedup.push(candidate);
  }
  return [
    dedup[0] ?? 'carbine',
    dedup[1] ?? 'shotgun',
    dedup[2] ?? 'smg',
  ];
}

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
        unlockedWeapons: [...WEAPON_ORDER],
        selectedLoadoutGuns: ['carbine', 'shotgun', 'smg'],
        hotbarOrder: [...DEFAULT_HOTBAR_ORDER],
        unlockedAttachments: {},
        equippedAttachments: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<CareerRecord>;
    const weaponUpgrades = createDefaultWeaponUpgrades();
    const weaponMastery = createDefaultWeaponMastery();
    for (const id of ALL_WEAPON_ORDER) {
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
    const unlockedWeapons = Array.from(
      new Set<WeaponId>([
        ...WEAPON_ORDER,
        ...(Array.isArray(parsed.unlockedWeapons)
          ? parsed.unlockedWeapons.filter((w) => ALL_WEAPON_ORDER.includes(w))
          : []),
      ]),
    );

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
      unlockedWeapons,
      selectedLoadoutGuns: sanitizeLoadoutGuns(parsed.selectedLoadoutGuns, unlockedWeapons),
      hotbarOrder: sanitizeHotbarOrder(parsed.hotbarOrder),
      unlockedAttachments: parsed.unlockedAttachments ?? {},
      equippedAttachments: parsed.equippedAttachments ?? {},
    };
  } catch {
    return {
      ...DEFAULT_CAREER,
      bestScores: { ...DEFAULT_CAREER.bestScores },
      claimedCommendations: [],
      weaponUpgrades: createDefaultWeaponUpgrades(),
      suitUpgrades: { ...DEFAULT_SUIT_UPGRADES },
      weaponMastery: createDefaultWeaponMastery(),
      unlockedWeapons: [...WEAPON_ORDER],
      selectedLoadoutGuns: ['carbine', 'shotgun', 'smg'],
      hotbarOrder: [...DEFAULT_HOTBAR_ORDER],
      unlockedAttachments: {},
      equippedAttachments: {},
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
  const currentLvl = career.suitUpgrades[stat] ?? 0;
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

export function getNormalUnlockedAttachments(
  career: CareerRecord,
  weaponId: WeaponId,
): AttachmentId[] {
  const defAtt = getDefaultAttachmentsForWeapon(weaponId);
  const saved = career.unlockedAttachments?.[weaponId] ?? [];
  return Array.from(
    new Set<AttachmentId>([
      'opt_iron',
      'muz_std',
      'ub_none',
      'mag_std',
      defAtt.optic,
      defAtt.muzzle,
      defAtt.underbarrel,
      defAtt.magazine,
      ...saved,
    ]),
  );
}

export function getNormalEquippedAttachments(
  career: CareerRecord,
  weaponId: WeaponId,
): EquippedAttachments {
  const defAtt = getDefaultAttachmentsForWeapon(weaponId);
  return {
    ...defAtt,
    ...(career.equippedAttachments?.[weaponId] ?? {}),
  };
}

export function purchaseNormalWeapon(
  career: CareerRecord,
  weaponId: WeaponId,
): CareerRecord | null {
  if (career.unlockedWeapons.includes(weaponId)) return null;
  const price = getWeaponShopPrice(weaponId);
  if (career.credits < price) return null;
  const updated: CareerRecord = {
    ...career,
    credits: career.credits - price,
    unlockedWeapons: [...career.unlockedWeapons, weaponId],
  };
  saveCareer(updated);
  return updated;
}

export function purchaseOrEquipNormalAttachment(
  career: CareerRecord,
  weaponId: WeaponId,
  slot: AttachmentSlot,
  attachmentId: AttachmentId,
): CareerRecord | null {
  const unlockedList = getNormalUnlockedAttachments(career, weaponId);
  const isOwned = unlockedList.includes(attachmentId);
  const cost = isOwned ? 0 : ATTACHMENTS[attachmentId]?.price ?? 0;
  if (!isOwned && career.credits < cost) return null;

  const curEquipped = getNormalEquippedAttachments(career, weaponId);
  const updated: CareerRecord = {
    ...career,
    credits: career.credits - cost,
    unlockedAttachments: {
      ...career.unlockedAttachments,
      [weaponId]: isOwned ? unlockedList : [...unlockedList, attachmentId],
    },
    equippedAttachments: {
      ...career.equippedAttachments,
      [weaponId]: {
        ...curEquipped,
        [slot]: attachmentId,
      },
    },
  };
  saveCareer(updated);
  return updated;
}

export function setNormalLoadoutGuns(
  career: CareerRecord,
  guns: [WeaponId, WeaponId, WeaponId],
): CareerRecord {
  const sanitized = sanitizeLoadoutGuns(guns, career.unlockedWeapons);
  const updated: CareerRecord = {
    ...career,
    selectedLoadoutGuns: sanitized,
  };
  saveCareer(updated);
  return updated;
}

export function setNormalHotbarOrder(
  career: CareerRecord,
  order: HotbarSlotItem[],
): CareerRecord {
  const sanitized = sanitizeHotbarOrder(order);
  const updated: CareerRecord = {
    ...career,
    hotbarOrder: sanitized,
  };
  saveCareer(updated);
  return updated;
}

export function computeCmPer360(dpi: number, sens: number): number {
  const radPerPixel = 0.0021 * sens * (800 / Math.max(100, dpi));
  const pixelsPer360 = (Math.PI * 2) / Math.max(1e-6, radPerPixel);
  const inchesPer360 = pixelsPer360 / Math.max(100, dpi);
  return Number((inchesPer360 * 2.54).toFixed(1));
}

export interface War20ShopProfile {
  warCash: number;
  unlockedWeapons: WeaponId[];
  equippedWeaponId: WeaponId;
  unlockedAttachments: Partial<Record<WeaponId, AttachmentId[]>>;
  equippedAttachments: Partial<Record<WeaponId, EquippedAttachments>>;
}

const DEFAULT_WAR20_PROFILE: War20ShopProfile = {
  warCash: 800,
  unlockedWeapons: ['carbine'],
  equippedWeaponId: 'carbine',
  unlockedAttachments: {},
  equippedAttachments: {},
};

export function getWar20UnlockedAttachments(
  profile: War20ShopProfile,
  weaponId: WeaponId,
): AttachmentId[] {
  const defAtt = getDefaultAttachmentsForWeapon(weaponId);
  const saved = profile.unlockedAttachments?.[weaponId] ?? [];
  return Array.from(
    new Set<AttachmentId>([
      'opt_iron',
      'muz_std',
      'ub_none',
      'mag_std',
      defAtt.optic,
      defAtt.muzzle,
      defAtt.underbarrel,
      defAtt.magazine,
      ...saved,
    ]),
  );
}

export function getWar20EquippedAttachments(
  profile: War20ShopProfile,
  weaponId: WeaponId,
): EquippedAttachments {
  const defAtt = getDefaultAttachmentsForWeapon(weaponId);
  return {
    ...defAtt,
    ...(profile.equippedAttachments?.[weaponId] ?? {}),
  };
}

export function loadWar20Profile(): War20ShopProfile {
  try {
    const raw = localStorage.getItem(WAR20_LOADOUT_KEY);
    if (!raw) {
      return {
        ...DEFAULT_WAR20_PROFILE,
        unlockedWeapons: [...DEFAULT_WAR20_PROFILE.unlockedWeapons],
        unlockedAttachments: {},
        equippedAttachments: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<War20ShopProfile>;
    const unlocked: WeaponId[] =
      Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
        ? Array.from(
            new Set([
              'carbine' as WeaponId,
              ...parsed.unlockedWeapons.filter((w) => ALL_WEAPON_ORDER.includes(w)),
            ]),
          )
        : ['carbine'];
    const equipped =
      parsed.equippedWeaponId && unlocked.includes(parsed.equippedWeaponId)
        ? parsed.equippedWeaponId
        : 'carbine';

    return {
      warCash: typeof parsed.warCash === 'number' ? Math.max(0, parsed.warCash) : 800,
      unlockedWeapons: unlocked,
      equippedWeaponId: equipped,
      unlockedAttachments: parsed.unlockedAttachments ?? {},
      equippedAttachments: parsed.equippedAttachments ?? {},
    };
  } catch {
    return {
      ...DEFAULT_WAR20_PROFILE,
      unlockedWeapons: [...DEFAULT_WAR20_PROFILE.unlockedWeapons],
      unlockedAttachments: {},
      equippedAttachments: {},
    };
  }
}

export function saveWar20Profile(profile: War20ShopProfile): void {
  try {
    localStorage.setItem(WAR20_LOADOUT_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}
