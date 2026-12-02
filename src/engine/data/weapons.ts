import {
  ArenaModifierDef,
  ArenaModifierId,
  AttachmentDef,
  AttachmentId,
  AttachmentSlot,
  DifficultyConfig,
  DifficultyId,
  EquippedAttachments,
  GrenadeDefinition,
  GrenadeId,
  HotbarSlotItem,
  ScopeOverlayMode,
  SuitUpgradeLevels,
  SuitUpgradeStat,
  UpgradeCatalogEntry,
  War20ShopWeaponItem,
  War20SupportDef,
  WeaponArchetype,
  WeaponDefinition,
  WeaponId,
  WeaponUpgradeLevels,
  WeaponUpgradeStat,
} from '../types';

export const DEFAULT_HOTBAR_ORDER: HotbarSlotItem[] = [
  'gun0',
  'gun1',
  'gun2',
  'grenade',
  'knife',
];

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  operative: {
    id: 'operative',
    label: 'Operative',
    description:
      'Standard tactical engagement. Balanced enemy accuracy, generous shield recovery, and full supply drops.',
    enemyHpMultiplier: 0.85,
    enemyDamageMultiplier: 0.75,
    enemySpeedMultiplier: 0.9,
    enemyAccuracyMultiplier: 0.8,
    spawnCountMultiplier: 0.85,
    pickupHealMultiplier: 1.25,
    scoreMultiplier: 1.0,
    creditMultiplier: 1.0,
  },
  veteran: {
    id: 'veteran',
    label: 'Veteran',
    description:
      'Combat-calibrated opposition. Smarter flanking cadence, tighter projectile groupings, and higher score & credit yield.',
    enemyHpMultiplier: 1.0,
    enemyDamageMultiplier: 1.0,
    enemySpeedMultiplier: 1.0,
    enemyAccuracyMultiplier: 1.0,
    spawnCountMultiplier: 1.0,
    pickupHealMultiplier: 1.0,
    scoreMultiplier: 1.35,
    creditMultiplier: 1.35,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    description:
      'Maximum lethality protocol. Relentless enemy aggression, armored squads, and maximum credit bounties.',
    enemyHpMultiplier: 1.3,
    enemyDamageMultiplier: 1.4,
    enemySpeedMultiplier: 1.15,
    enemyAccuracyMultiplier: 1.25,
    spawnCountMultiplier: 1.2,
    pickupHealMultiplier: 0.8,
    scoreMultiplier: 1.85,
    creditMultiplier: 1.85,
  },
};

export const ATTACHMENTS: Record<AttachmentId, AttachmentDef> = {
  opt_iron: {
    id: 'opt_iron',
    slot: 'optic',
    name: 'Iron Sights',
    shortName: 'IRON',
    price: 0,
    description: 'Factory tritium-lit open iron sights with instant target acquisition.',
    statSummary: 'Baseline ADS',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 1,
    spreadMult: 1,
    magMult: 1,
    reloadMult: 1,
    drawMult: 0.94,
    scopeMode: 'none',
  },
  opt_red_dot: {
    id: 'opt_red_dot',
    slot: 'optic',
    name: 'Trijicon Reflex Red Dot',
    shortName: 'RDS',
    price: 90,
    description: 'Clean 1x open reflex emitter for rapid close-to-mid tracking.',
    statSummary: '+15% Precision · Fast ADS',
    damageMult: 1,
    rangeMult: 1.04,
    recoilMult: 0.96,
    spreadMult: 0.85,
    magMult: 1,
    reloadMult: 1,
    drawMult: 0.96,
    adsFovOverride: 60,
    scopeMode: 'none',
  },
  opt_holo: {
    id: 'opt_holo',
    slot: 'optic',
    name: 'EOTech Holographic Sight',
    shortName: 'HOLO',
    price: 120,
    description: 'Wide-window holographic ring reticle calibrated for aggressive movement.',
    statSummary: '+22% ADS Tightness',
    damageMult: 1,
    rangeMult: 1.06,
    recoilMult: 0.93,
    spreadMult: 0.78,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1,
    adsFovOverride: 56,
    scopeMode: 'none',
  },
  opt_acog_4x: {
    id: 'opt_acog_4x',
    slot: 'optic',
    name: '4× ACOG Prism Scope',
    shortName: '4× ACOG',
    price: 185,
    description: 'Illuminated 4× ballistic chevron scope built for mid-to-long valley engagements.',
    statSummary: '4× Zoom · +20% Range · -45% Spread',
    damageMult: 1,
    rangeMult: 1.2,
    recoilMult: 0.92,
    spreadMult: 0.55,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1.05,
    adsFovOverride: 34,
    scopeMode: 'acog',
  },
  opt_sniper_8x: {
    id: 'opt_sniper_8x',
    slot: 'optic',
    name: '8× Mil-Dot Variable Scope',
    shortName: '8× MIL',
    price: 240,
    description: 'High-clarity precision 8× riflescope with calibrated windage stadia.',
    statSummary: '8× Zoom · +32% Range · Pinpoint ADS',
    damageMult: 1.04,
    rangeMult: 1.32,
    recoilMult: 0.95,
    spreadMult: 0.35,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1.08,
    adsFovOverride: 20,
    scopeMode: 'sniper',
  },
  opt_thermal_12x: {
    id: 'opt_thermal_12x',
    slot: 'optic',
    name: '12× FLIR Thermal Scope',
    shortName: '12× FLIR',
    price: 340,
    description: 'Long-range 12× thermal imaging optic highlighting heat signatures across fog.',
    statSummary: '12× Thermal · +45% Range · +8% Crit',
    damageMult: 1.08,
    rangeMult: 1.45,
    recoilMult: 0.94,
    spreadMult: 0.25,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1.12,
    adsFovOverride: 13,
    scopeMode: 'thermal',
  },
  muz_std: {
    id: 'muz_std',
    slot: 'muzzle',
    name: 'Standard Flash Hider',
    shortName: 'STD',
    price: 0,
    description: 'Factory muzzle cage with balanced handling.',
    statSummary: 'Baseline Muzzle',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 1,
    spreadMult: 1,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1,
  },
  muz_silencer: {
    id: 'muz_silencer',
    slot: 'muzzle',
    name: 'OSS Tactical Suppressor',
    shortName: 'SILENCER',
    price: 160,
    description: 'Baffled titanium suppressor. Dampens gunshot audio, hides muzzle flash, and trims recoil.',
    statSummary: 'Suppressed Stealth · -18% Recoil',
    damageMult: 0.97,
    rangeMult: 1.05,
    recoilMult: 0.82,
    spreadMult: 0.9,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1.03,
    isSuppressed: true,
  },
  muz_compensator: {
    id: 'muz_compensator',
    slot: 'muzzle',
    name: 'Dual-Port Compensator',
    shortName: 'COMP',
    price: 140,
    description: 'Vents propellant gases upward to stabilize full-auto recoil climb.',
    statSummary: '-28% Recoil · -14% Spread',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 0.72,
    spreadMult: 0.86,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1,
  },
  muz_heavy_barrel: {
    id: 'muz_heavy_barrel',
    slot: 'muzzle',
    name: 'Fluted Match Barrel',
    shortName: 'HVY BRL',
    price: 195,
    description: 'Cold-hammer-forged heavy barrel boosting muzzle velocity and stopping power.',
    statSummary: '+12% Damage · +25% Range',
    damageMult: 1.12,
    rangeMult: 1.25,
    recoilMult: 0.94,
    spreadMult: 0.88,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1.06,
  },
  ub_none: {
    id: 'ub_none',
    slot: 'underbarrel',
    name: 'Clean Handguard',
    shortName: 'NONE',
    price: 0,
    description: 'Unencumbered handguard rail.',
    statSummary: 'Baseline Handling',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 1,
    spreadMult: 1,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1,
  },
  ub_vert_grip: {
    id: 'ub_vert_grip',
    slot: 'underbarrel',
    name: 'Vertical Foregrip',
    shortName: 'V-GRIP',
    price: 115,
    description: 'Textured vertical foregrip for firm recoil control during sustained bursts.',
    statSummary: '-24% Recoil · -12% Bloom',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 0.76,
    spreadMult: 0.88,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1.02,
  },
  ub_angled_grip: {
    id: 'ub_angled_grip',
    slot: 'underbarrel',
    name: 'AFG Angled Grip',
    shortName: 'AFG',
    price: 110,
    description: 'Ergonomic angled handstop accelerating weapon ready and ADS transitions.',
    statSummary: '-22% Draw Time · -12% Recoil',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 0.88,
    spreadMult: 0.92,
    magMult: 1,
    reloadMult: 0.96,
    drawMult: 0.78,
  },
  ub_tac_laser: {
    id: 'ub_tac_laser',
    slot: 'underbarrel',
    name: 'PEQ-15 Tactical Laser',
    shortName: 'LASER',
    price: 135,
    description: 'Rail-mounted green tactical laser module tightening hipfire and slide-shooting.',
    statSummary: 'Visible Laser · -32% Spread',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 0.94,
    spreadMult: 0.68,
    magMult: 1,
    reloadMult: 1,
    drawMult: 0.9,
    hasLaser: true,
  },
  mag_std: {
    id: 'mag_std',
    slot: 'magazine',
    name: 'Standard Magazine',
    shortName: 'STD MAG',
    price: 0,
    description: 'Factory standard ammunition feed.',
    statSummary: 'Baseline Feed',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 1,
    spreadMult: 1,
    magMult: 1,
    reloadMult: 1,
    drawMult: 1,
  },
  mag_ext: {
    id: 'mag_ext',
    slot: 'magazine',
    name: 'Extended High-Cap Mag',
    shortName: 'EXT MAG',
    price: 145,
    description: 'High-capacity extended feed or drum housing for prolonged firefights.',
    statSummary: '+40% Mag & Reserve',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 1,
    spreadMult: 1,
    magMult: 1.4,
    reloadMult: 1.08,
    drawMult: 1.04,
  },
  mag_fast: {
    id: 'mag_fast',
    slot: 'magazine',
    name: 'Magpul Fast-Swap Mag',
    shortName: 'FAST MAG',
    price: 130,
    description: 'Tactical pull-loop magazine engineered for rapid low-drag reloads.',
    statSummary: '-26% Reload Time',
    damageMult: 1,
    rangeMult: 1,
    recoilMult: 1,
    spreadMult: 1,
    magMult: 1,
    reloadMult: 0.74,
    drawMult: 0.94,
  },
};

const DEFAULT_CARBINE_ATT: EquippedAttachments = {
  optic: 'opt_holo',
  muzzle: 'muz_std',
  underbarrel: 'ub_none',
  magazine: 'mag_std',
};

const DEFAULT_IRON_ATT: EquippedAttachments = {
  optic: 'opt_iron',
  muzzle: 'muz_std',
  underbarrel: 'ub_none',
  magazine: 'mag_std',
};

const DEFAULT_SNIPER_ATT: EquippedAttachments = {
  optic: 'opt_sniper_8x',
  muzzle: 'muz_std',
  underbarrel: 'ub_none',
  magazine: 'mag_std',
};

export const WEAPONS: Record<WeaponId, WeaponDefinition> = {
  carbine: {
    id: 'carbine',
    slot: 1,
    archetype: 'carbine',
    name: 'MK-IV Pulse Carbine',
    code: 'AR-40',
    category: 'Assault Rifle',
    description:
      'Modular tungsten-core assault carbine with low-parallax holographic optic, balanced recoil impulse, and reliable mid-range stopping power.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 24,
      headshotMultiplier: 1.85,
      pellets: 1,
      fireRateRpm: 680,
      automatic: true,
      range: 140,
      falloffStart: 42,
      falloffMinRatio: 0.62,
      projectileSpeed: 0,
      splashRadius: 0,
      splashFalloff: 0,
      pierceCount: 0,
      chargeTime: 0,
      shieldDamageMultiplier: 1.0,
      spinUpTime: 0,
    },
    handling: {
      magazineSize: 32,
      startingReserve: 160,
      maxReserve: 288,
      reloadTime: 1.65,
      drawTime: 0.3,
      hipSpread: 0.015,
      adsSpread: 0.0035,
      moveSpreadPenalty: 0.011,
      bloomPerShot: 0.004,
      maxBloom: 0.042,
      bloomRecoveryRate: 0.068,
      recoilVertical: 0.017,
      recoilHorizontal: 0.008,
      recoilKickback: 0.032,
      adsFov: 56,
      moveSpeedMultiplier: 0.97,
    },
    visual: {
      primaryColor: 0x26303d,
      secondaryColor: 0x151a22,
      accentColor: 0xf59e0b,
      muzzleColor: 0xffb347,
      tracerColor: 0xffd166,
      hipOffset: { x: 0.24, y: -0.22, z: -0.44 },
      adsOffset: { x: 0.0, y: -0.096, z: -0.27 },
      scale: 1.0,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT },
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    archetype: 'pump_shotgun',
    name: 'Vanguard M8 Breacher',
    code: 'SG-12',
    category: 'Combat Shotgun',
    description:
      'Heavy-barrel 12-gauge flechette scattergun. Devastating eight-pellet spread shatters Riot Breacher shields and dominates tight corridors.',
    fireModeLabel: 'SEMI',
    ballistics: {
      damage: 17,
      headshotMultiplier: 1.5,
      pellets: 8,
      fireRateRpm: 94,
      automatic: false,
      range: 48,
      falloffStart: 12,
      falloffMinRatio: 0.28,
      projectileSpeed: 0,
      splashRadius: 0,
      splashFalloff: 0,
      pierceCount: 0,
      chargeTime: 0,
      shieldDamageMultiplier: 1.15,
      spinUpTime: 0,
    },
    handling: {
      magazineSize: 8,
      startingReserve: 32,
      maxReserve: 64,
      reloadTime: 2.05,
      drawTime: 0.36,
      hipSpread: 0.055,
      adsSpread: 0.036,
      moveSpreadPenalty: 0.008,
      bloomPerShot: 0.018,
      maxBloom: 0.05,
      bloomRecoveryRate: 0.055,
      recoilVertical: 0.06,
      recoilHorizontal: 0.022,
      recoilKickback: 0.075,
      adsFov: 64,
      moveSpeedMultiplier: 0.95,
    },
    visual: {
      primaryColor: 0x2f353f,
      secondaryColor: 0x181c22,
      accentColor: 0xef4444,
      muzzleColor: 0xff7b39,
      tracerColor: 0xff9f5a,
      hipOffset: { x: 0.25, y: -0.24, z: -0.46 },
      adsOffset: { x: 0.0, y: -0.0756, z: -0.28 },
      scale: 1.05,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  railgun: {
    id: 'railgun',
    slot: 3,
    archetype: 'railgun',
    name: 'Helios X9 Railgun',
    code: 'RG-09',
    category: 'Precision Rail',
    description:
      'Electromagnetic linear accelerator firing hyper-velocity depleted slugs. Pierces multiple targets along the beam path with lethal precision.',
    fireModeLabel: 'RAIL',
    ballistics: {
      damage: 118,
      headshotMultiplier: 2.4,
      pellets: 1,
      fireRateRpm: 56,
      automatic: false,
      range: 240,
      falloffStart: 180,
      falloffMinRatio: 0.85,
      projectileSpeed: 0,
      splashRadius: 0,
      splashFalloff: 0,
      pierceCount: 3,
      chargeTime: 0.22,
      shieldDamageMultiplier: 1.25,
      spinUpTime: 0,
    },
    handling: {
      magazineSize: 5,
      startingReserve: 20,
      maxReserve: 45,
      reloadTime: 2.2,
      drawTime: 0.42,
      hipSpread: 0.026,
      adsSpread: 0.0005,
      moveSpreadPenalty: 0.018,
      bloomPerShot: 0.024,
      maxBloom: 0.058,
      bloomRecoveryRate: 0.065,
      recoilVertical: 0.052,
      recoilHorizontal: 0.01,
      recoilKickback: 0.068,
      adsFov: 34,
      moveSpeedMultiplier: 0.9,
    },
    visual: {
      primaryColor: 0x1f2b38,
      secondaryColor: 0x0f151d,
      accentColor: 0x06b6d4,
      muzzleColor: 0x38bdf8,
      tracerColor: 0x22d3ee,
      hipOffset: { x: 0.26, y: -0.22, z: -0.48 },
      adsOffset: { x: 0.0, y: -0.0988, z: -0.28 },
      scale: 1.04,
    },
    defaultAttachments: { ...DEFAULT_SNIPER_ATT },
  },
  smg: {
    id: 'smg',
    slot: 4,
    archetype: 'smg',
    name: 'Kestrel Vector SMG',
    code: 'SM-95',
    category: 'Submachine Gun',
    description:
      'Ultra-compact caseless submachine gun tuned for aggressive slide-flanking, minimal movement penalty, and blistering cyclic rate.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 16,
      headshotMultiplier: 1.65,
      pellets: 1,
      fireRateRpm: 980,
      automatic: true,
      range: 85,
      falloffStart: 22,
      falloffMinRatio: 0.48,
      projectileSpeed: 0,
      splashRadius: 0,
      splashFalloff: 0,
      pierceCount: 0,
      chargeTime: 0,
      shieldDamageMultiplier: 1.0,
      spinUpTime: 0,
    },
    handling: {
      magazineSize: 42,
      startingReserve: 210,
      maxReserve: 378,
      reloadTime: 1.32,
      drawTime: 0.22,
      hipSpread: 0.02,
      adsSpread: 0.0075,
      moveSpreadPenalty: 0.005,
      bloomPerShot: 0.003,
      maxBloom: 0.046,
      bloomRecoveryRate: 0.09,
      recoilVertical: 0.011,
      recoilHorizontal: 0.0085,
      recoilKickback: 0.02,
      adsFov: 62,
      moveSpeedMultiplier: 1.05,
    },
    visual: {
      primaryColor: 0x293241,
      secondaryColor: 0x141820,
      accentColor: 0x10b981,
      muzzleColor: 0x6ee7b7,
      tracerColor: 0x34d399,
      hipOffset: { x: 0.23, y: -0.21, z: -0.4 },
      adsOffset: { x: 0.0, y: -0.074, z: -0.25 },
      scale: 0.94,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_red_dot' },
  },
  revolver: {
    id: 'revolver',
    slot: 5,
    archetype: 'revolver',
    name: 'Revolver',
    code: 'HC-50',
    category: 'Hand Cannon',
    description: 'High-caliber magnum revolver with exposed fluted cylinder and walnut grip.',
    fireModeLabel: 'MAGNUM',
    ballistics: {
      damage: 68,
      headshotMultiplier: 2.35,
      pellets: 1,
      fireRateRpm: 165,
      automatic: false,
      range: 115,
      falloffStart: 38,
      falloffMinRatio: 0.62,
      projectileSpeed: 0,
      splashRadius: 0,
      splashFalloff: 0,
      pierceCount: 1,
      chargeTime: 0,
      shieldDamageMultiplier: 1.15,
      spinUpTime: 0,
    },
    handling: {
      magazineSize: 6,
      startingReserve: 48,
      maxReserve: 84,
      reloadTime: 1.6,
      drawTime: 0.22,
      hipSpread: 0.015,
      adsSpread: 0.0018,
      moveSpreadPenalty: 0.008,
      bloomPerShot: 0.014,
      maxBloom: 0.045,
      bloomRecoveryRate: 0.075,
      recoilVertical: 0.048,
      recoilHorizontal: 0.012,
      recoilKickback: 0.062,
      adsFov: 60,
      moveSpeedMultiplier: 1.04,
    },
    visual: {
      primaryColor: 0x475569,
      secondaryColor: 0x1c1917,
      accentColor: 0xf43f5e,
      muzzleColor: 0xfda4af,
      tracerColor: 0xfb7185,
      hipOffset: { x: 0.22, y: -0.2, z: -0.4 },
      adsOffset: { x: 0.0, y: -0.0704, z: -0.25 },
      scale: 0.96,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  sniper: {
    id: 'sniper',
    slot: 6,
    archetype: 'sniper',
    name: 'SR-98 Spectre Sniper',
    code: 'SR-98',
    category: 'Bolt-Action Sniper Rifle',
    description:
      'Long-barrel .338 anti-materiel bolt-action rifle built for 1000m valley engagements with an 8x optical scope and lethal precision.',
    fireModeLabel: 'BOLT',
    ballistics: {
      damage: 144,
      headshotMultiplier: 2.65,
      pellets: 1,
      fireRateRpm: 44,
      automatic: false,
      range: 900,
      falloffStart: 360,
      falloffMinRatio: 0.85,
      projectileSpeed: 0,
      splashRadius: 0,
      splashFalloff: 0,
      pierceCount: 2,
      chargeTime: 0,
      shieldDamageMultiplier: 1.5,
      spinUpTime: 0,
    },
    handling: {
      magazineSize: 5,
      startingReserve: 35,
      maxReserve: 60,
      reloadTime: 2.35,
      drawTime: 0.42,
      hipSpread: 0.044,
      adsSpread: 0.00015,
      moveSpreadPenalty: 0.02,
      bloomPerShot: 0.025,
      maxBloom: 0.065,
      bloomRecoveryRate: 0.055,
      recoilVertical: 0.075,
      recoilHorizontal: 0.012,
      recoilKickback: 0.085,
      adsFov: 20,
      moveSpeedMultiplier: 0.9,
    },
    visual: {
      primaryColor: 0x2b362b,
      secondaryColor: 0x11181c,
      accentColor: 0x10b981,
      muzzleColor: 0x6ee7b7,
      tracerColor: 0x34d399,
      hipOffset: { x: 0.25, y: -0.22, z: -0.45 },
      adsOffset: { x: 0.0, y: -0.095, z: -0.24 },
      scale: 1.0,
    },
    defaultAttachments: { ...DEFAULT_SNIPER_ATT },
  },

  // === ASSAULT RIFLES & BULLPUPS ===
  ar_ak: {
    id: 'ar_ak',
    slot: 7,
    archetype: 'ak',
    name: 'AK-47M Obsidian',
    code: 'AK-47M',
    category: 'Heavy Assault Rifle',
    description: '7.62×39mm stamped steel battle rifle packing ferocious mid-range punch and rugged reliability.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 31, headshotMultiplier: 1.9, pellets: 1, fireRateRpm: 585, automatic: true,
      range: 175, falloffStart: 50, falloffMinRatio: 0.65, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.05, spinUpTime: 0,
    },
    handling: {
      magazineSize: 30, startingReserve: 150, maxReserve: 270, reloadTime: 1.85, drawTime: 0.34,
      hipSpread: 0.019, adsSpread: 0.004, moveSpreadPenalty: 0.013, bloomPerShot: 0.0055,
      maxBloom: 0.052, bloomRecoveryRate: 0.06, recoilVertical: 0.025, recoilHorizontal: 0.012,
      recoilKickback: 0.042, adsFov: 56, moveSpeedMultiplier: 0.95,
    },
    visual: {
      primaryColor: 0x2a2726, secondaryColor: 0x5c361e, accentColor: 0xf97316,
      muzzleColor: 0xfca53f, tracerColor: 0xfdba74,
      hipOffset: { x: 0.24, y: -0.22, z: -0.44 }, adsOffset: { x: 0.0, y: -0.088, z: -0.26 }, scale: 1.02,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  ar_scar: {
    id: 'ar_scar',
    slot: 8,
    archetype: 'carbine',
    name: 'FN SCAR-H Heavy',
    code: 'SCAR-H',
    category: 'Battle Rifle',
    description: 'FDE 7.62 NATO battle rifle engineered for long-range valley stopping power and pinpoint burst fire.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 36, headshotMultiplier: 2.0, pellets: 1, fireRateRpm: 520, automatic: true,
      range: 230, falloffStart: 70, falloffMinRatio: 0.7, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 22, startingReserve: 132, maxReserve: 220, reloadTime: 1.78, drawTime: 0.34,
      hipSpread: 0.02, adsSpread: 0.0025, moveSpreadPenalty: 0.012, bloomPerShot: 0.005,
      maxBloom: 0.045, bloomRecoveryRate: 0.066, recoilVertical: 0.024, recoilHorizontal: 0.009,
      recoilKickback: 0.044, adsFov: 52, moveSpeedMultiplier: 0.94,
    },
    visual: {
      primaryColor: 0x9b8662, secondaryColor: 0x2a2620, accentColor: 0xfbbf24,
      muzzleColor: 0xffc857, tracerColor: 0xfde047,
      hipOffset: { x: 0.24, y: -0.22, z: -0.45 }, adsOffset: { x: 0.0, y: -0.095, z: -0.27 }, scale: 1.03,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_red_dot' },
  },
  ar_m4: {
    id: 'ar_m4',
    slot: 9,
    archetype: 'carbine',
    name: 'M4A1 SOPMOD II',
    code: 'M4A1',
    category: 'Tactical Carbine',
    description: 'Versatile special-operations carbine with crisp cyclic cadence and ultra-clean recoil recovery.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 23, headshotMultiplier: 1.85, pellets: 1, fireRateRpm: 760, automatic: true,
      range: 155, falloffStart: 46, falloffMinRatio: 0.62, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.0, spinUpTime: 0,
    },
    handling: {
      magazineSize: 30, startingReserve: 180, maxReserve: 300, reloadTime: 1.52, drawTime: 0.28,
      hipSpread: 0.014, adsSpread: 0.003, moveSpreadPenalty: 0.009, bloomPerShot: 0.0036,
      maxBloom: 0.038, bloomRecoveryRate: 0.078, recoilVertical: 0.015, recoilHorizontal: 0.007,
      recoilKickback: 0.028, adsFov: 56, moveSpeedMultiplier: 0.98,
    },
    visual: {
      primaryColor: 0x333c48, secondaryColor: 0x161b22, accentColor: 0x38bdf8,
      muzzleColor: 0xffb347, tracerColor: 0xfde68a,
      hipOffset: { x: 0.24, y: -0.22, z: -0.44 }, adsOffset: { x: 0.0, y: -0.096, z: -0.27 }, scale: 0.99,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT },
  },
  ar_famas: {
    id: 'ar_famas',
    slot: 10,
    archetype: 'bullpup',
    name: 'FAMAS F2 Valorise',
    code: 'FAMAS',
    category: 'Bullpup Assault',
    description: 'High-cyclic French bullpup rifle tearing apart close-to-mid flanks at 920 RPM.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 20, headshotMultiplier: 1.75, pellets: 1, fireRateRpm: 920, automatic: true,
      range: 135, falloffStart: 38, falloffMinRatio: 0.56, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.0, spinUpTime: 0,
    },
    handling: {
      magazineSize: 28, startingReserve: 168, maxReserve: 280, reloadTime: 1.72, drawTime: 0.28,
      hipSpread: 0.015, adsSpread: 0.0038, moveSpreadPenalty: 0.008, bloomPerShot: 0.0035,
      maxBloom: 0.045, bloomRecoveryRate: 0.075, recoilVertical: 0.015, recoilHorizontal: 0.009,
      recoilKickback: 0.026, adsFov: 56, moveSpeedMultiplier: 1.0,
    },
    visual: {
      primaryColor: 0x1f252e, secondaryColor: 0x11151b, accentColor: 0x60a5fa,
      muzzleColor: 0xffb347, tracerColor: 0xfef08a,
      hipOffset: { x: 0.23, y: -0.22, z: -0.42 }, adsOffset: { x: 0.0, y: -0.098, z: -0.26 }, scale: 0.98,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_red_dot' },
  },
  ar_aug: {
    id: 'ar_aug',
    slot: 11,
    archetype: 'bullpup',
    name: 'Steyr AUG-A3',
    code: 'AUG-A3',
    category: 'Bullpup Rifle',
    description: 'Olive-drab modular bullpup with long barrel accuracy in a compact maneuverable frame.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 26, headshotMultiplier: 1.9, pellets: 1, fireRateRpm: 660, automatic: true,
      range: 185, falloffStart: 56, falloffMinRatio: 0.68, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.05, spinUpTime: 0,
    },
    handling: {
      magazineSize: 32, startingReserve: 160, maxReserve: 288, reloadTime: 1.76, drawTime: 0.3,
      hipSpread: 0.015, adsSpread: 0.0024, moveSpreadPenalty: 0.008, bloomPerShot: 0.0035,
      maxBloom: 0.036, bloomRecoveryRate: 0.074, recoilVertical: 0.016, recoilHorizontal: 0.0065,
      recoilKickback: 0.028, adsFov: 48, moveSpeedMultiplier: 0.99,
    },
    visual: {
      primaryColor: 0x45503b, secondaryColor: 0x171c16, accentColor: 0x4ade80,
      muzzleColor: 0xffc857, tracerColor: 0x86efac,
      hipOffset: { x: 0.24, y: -0.22, z: -0.43 }, adsOffset: { x: 0.0, y: -0.096, z: -0.26 }, scale: 1.0,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_acog_4x' },
  },
  ar_asval: {
    id: 'ar_asval',
    slot: 12,
    archetype: 'ak',
    name: 'AS-VAL Whisper',
    code: 'AS-VAL',
    category: 'Suppressed Assault',
    description: 'Integrally suppressed 9×39mm armor-piercing rifle built for silent ridge ambushes.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 25, headshotMultiplier: 1.85, pellets: 1, fireRateRpm: 840, automatic: true,
      range: 130, falloffStart: 40, falloffMinRatio: 0.6, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 25, startingReserve: 150, maxReserve: 250, reloadTime: 1.58, drawTime: 0.27,
      hipSpread: 0.014, adsSpread: 0.003, moveSpreadPenalty: 0.007, bloomPerShot: 0.0034,
      maxBloom: 0.036, bloomRecoveryRate: 0.082, recoilVertical: 0.013, recoilHorizontal: 0.006,
      recoilKickback: 0.022, adsFov: 56, moveSpeedMultiplier: 1.01,
    },
    visual: {
      primaryColor: 0x262d33, secondaryColor: 0x121518, accentColor: 0x22d3ee,
      muzzleColor: 0x67e8f9, tracerColor: 0xa5f3fc,
      hipOffset: { x: 0.23, y: -0.22, z: -0.44 }, adsOffset: { x: 0.0, y: -0.09, z: -0.26 }, scale: 0.99,
    },
    defaultAttachments: { optic: 'opt_red_dot', muzzle: 'muz_silencer', underbarrel: 'ub_none', magazine: 'mag_std' },
  },

  // === SMGs & PDWs ===
  smg_mp5: {
    id: 'smg_mp5',
    slot: 13,
    archetype: 'smg',
    name: 'MP5-SD3 Tactical',
    code: 'MP5-SD',
    category: 'Suppressed SMG',
    description: 'Roller-delayed 9mm submachine gun equipped with a factory silencer for whisper-quiet flanks.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 19, headshotMultiplier: 1.75, pellets: 1, fireRateRpm: 800, automatic: true,
      range: 95, falloffStart: 28, falloffMinRatio: 0.52, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.0, spinUpTime: 0,
    },
    handling: {
      magazineSize: 32, startingReserve: 192, maxReserve: 320, reloadTime: 1.44, drawTime: 0.23,
      hipSpread: 0.015, adsSpread: 0.0045, moveSpreadPenalty: 0.005, bloomPerShot: 0.0026,
      maxBloom: 0.034, bloomRecoveryRate: 0.095, recoilVertical: 0.01, recoilHorizontal: 0.005,
      recoilKickback: 0.018, adsFov: 60, moveSpeedMultiplier: 1.05,
    },
    visual: {
      primaryColor: 0x1e242c, secondaryColor: 0x0e1116, accentColor: 0x38bdf8,
      muzzleColor: 0x7dd3fc, tracerColor: 0xbae6fd,
      hipOffset: { x: 0.23, y: -0.21, z: -0.41 }, adsOffset: { x: 0.0, y: -0.076, z: -0.25 }, scale: 0.95,
    },
    defaultAttachments: { optic: 'opt_red_dot', muzzle: 'muz_silencer', underbarrel: 'ub_none', magazine: 'mag_std' },
  },
  smg_p90: {
    id: 'smg_p90',
    slot: 14,
    archetype: 'p90',
    name: 'FN P90 TR',
    code: 'P90-TR',
    category: 'PDW Bullpup',
    description: 'Top-mounted 50-round translucent magazine PDW firing high-velocity 5.7mm armor-piercing rounds.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 17, headshotMultiplier: 1.75, pellets: 1, fireRateRpm: 920, automatic: true,
      range: 110, falloffStart: 32, falloffMinRatio: 0.56, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 50, startingReserve: 250, maxReserve: 400, reloadTime: 1.65, drawTime: 0.24,
      hipSpread: 0.013, adsSpread: 0.0045, moveSpreadPenalty: 0.004, bloomPerShot: 0.0025,
      maxBloom: 0.036, bloomRecoveryRate: 0.088, recoilVertical: 0.011, recoilHorizontal: 0.006,
      recoilKickback: 0.018, adsFov: 60, moveSpeedMultiplier: 1.06,
    },
    visual: {
      primaryColor: 0x2d333b, secondaryColor: 0x16191e, accentColor: 0x10b981,
      muzzleColor: 0x6ee7b7, tracerColor: 0x34d399,
      hipOffset: { x: 0.23, y: -0.21, z: -0.41 }, adsOffset: { x: 0.0, y: -0.092, z: -0.25 }, scale: 0.95,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_red_dot' },
  },
  smg_ump: {
    id: 'smg_ump',
    slot: 15,
    archetype: 'smg',
    name: 'UMP-45 Heavy PDW',
    code: 'UMP-45',
    category: 'Heavy SMG',
    description: 'Slow-cycling .45 ACP submachine gun hitting nearly as hard as a carbine at short range.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 25, headshotMultiplier: 1.8, pellets: 1, fireRateRpm: 600, automatic: true,
      range: 105, falloffStart: 30, falloffMinRatio: 0.54, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.05, spinUpTime: 0,
    },
    handling: {
      magazineSize: 28, startingReserve: 168, maxReserve: 280, reloadTime: 1.48, drawTime: 0.24,
      hipSpread: 0.016, adsSpread: 0.005, moveSpreadPenalty: 0.006, bloomPerShot: 0.0038,
      maxBloom: 0.04, bloomRecoveryRate: 0.082, recoilVertical: 0.016, recoilHorizontal: 0.007,
      recoilKickback: 0.025, adsFov: 60, moveSpeedMultiplier: 1.03,
    },
    visual: {
      primaryColor: 0x23272e, secondaryColor: 0x121417, accentColor: 0xf59e0b,
      muzzleColor: 0xffb347, tracerColor: 0xfde68a,
      hipOffset: { x: 0.23, y: -0.21, z: -0.41 }, adsOffset: { x: 0.0, y: -0.078, z: -0.25 }, scale: 0.96,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  smg_mp7: {
    id: 'smg_mp7',
    slot: 16,
    archetype: 'smg',
    name: 'MP7A2 PDW',
    code: 'MP7A2',
    category: 'Armor-Piercing PDW',
    description: 'Needle-fast 4.6mm personal defense weapon built to shred shielded targets mid-slide.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 17, headshotMultiplier: 1.75, pellets: 1, fireRateRpm: 950, automatic: true,
      range: 100, falloffStart: 28, falloffMinRatio: 0.52, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.2, spinUpTime: 0,
    },
    handling: {
      magazineSize: 40, startingReserve: 200, maxReserve: 360, reloadTime: 1.38, drawTime: 0.2,
      hipSpread: 0.014, adsSpread: 0.0052, moveSpreadPenalty: 0.004, bloomPerShot: 0.0028,
      maxBloom: 0.04, bloomRecoveryRate: 0.095, recoilVertical: 0.011, recoilHorizontal: 0.006,
      recoilKickback: 0.018, adsFov: 62, moveSpeedMultiplier: 1.07,
    },
    visual: {
      primaryColor: 0x30363d, secondaryColor: 0x14171c, accentColor: 0x06b6d4,
      muzzleColor: 0x38bdf8, tracerColor: 0x67e8f9,
      hipOffset: { x: 0.22, y: -0.2, z: -0.39 }, adsOffset: { x: 0.0, y: -0.075, z: -0.24 }, scale: 0.92,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_red_dot' },
  },
  smg_bizon: {
    id: 'smg_bizon',
    slot: 17,
    archetype: 'ak',
    name: 'PP-19 Bizon Helical',
    code: 'PP-19',
    category: 'High-Cap SMG',
    description: '64-round helical underbarrel cylinder feeds continuous close-quarters suppressive fire.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 16, headshotMultiplier: 1.65, pellets: 1, fireRateRpm: 750, automatic: true,
      range: 85, falloffStart: 24, falloffMinRatio: 0.5, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.0, spinUpTime: 0,
    },
    handling: {
      magazineSize: 64, startingReserve: 256, maxReserve: 448, reloadTime: 1.75, drawTime: 0.26,
      hipSpread: 0.018, adsSpread: 0.0065, moveSpreadPenalty: 0.006, bloomPerShot: 0.003,
      maxBloom: 0.044, bloomRecoveryRate: 0.085, recoilVertical: 0.012, recoilHorizontal: 0.007,
      recoilKickback: 0.02, adsFov: 60, moveSpeedMultiplier: 1.02,
    },
    visual: {
      primaryColor: 0x26292e, secondaryColor: 0x141619, accentColor: 0xf43f5e,
      muzzleColor: 0xffb347, tracerColor: 0xfda4af,
      hipOffset: { x: 0.23, y: -0.21, z: -0.42 }, adsOffset: { x: 0.0, y: -0.086, z: -0.25 }, scale: 0.96,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },

  // === SHOTGUNS ===
  sg_spas: {
    id: 'sg_spas',
    slot: 18,
    archetype: 'pump_shotgun',
    name: 'SPAS-12 Combat Auto',
    code: 'SPAS-12',
    category: 'Tactical Shotgun',
    description: 'Semi-automatic heat-shielded 12-gauge combat shotgun built for rapid bunker sweeps.',
    fireModeLabel: 'SEMI',
    ballistics: {
      damage: 15, headshotMultiplier: 1.5, pellets: 8, fireRateRpm: 165, automatic: false,
      range: 46, falloffStart: 12, falloffMinRatio: 0.28, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 8, startingReserve: 32, maxReserve: 64, reloadTime: 2.1, drawTime: 0.36,
      hipSpread: 0.056, adsSpread: 0.038, moveSpreadPenalty: 0.008, bloomPerShot: 0.016,
      maxBloom: 0.055, bloomRecoveryRate: 0.06, recoilVertical: 0.052, recoilHorizontal: 0.02,
      recoilKickback: 0.068, adsFov: 64, moveSpeedMultiplier: 0.95,
    },
    visual: {
      primaryColor: 0x23272f, secondaryColor: 0x13161c, accentColor: 0xf97316,
      muzzleColor: 0xff7b39, tracerColor: 0xfdba74,
      hipOffset: { x: 0.25, y: -0.24, z: -0.46 }, adsOffset: { x: 0.0, y: -0.076, z: -0.28 }, scale: 1.05,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  sg_db: {
    id: 'sg_db',
    slot: 19,
    archetype: 'double_barrel',
    name: 'Sovereign Double-Barrel',
    code: 'DB-725',
    category: 'Break-Action Shotgun',
    description: 'Twin-tube mahogany & blued steel over-under shotgun unleashing a bone-crushing 12-pellet blast.',
    fireModeLabel: 'BREAK',
    ballistics: {
      damage: 18, headshotMultiplier: 1.6, pellets: 12, fireRateRpm: 210, automatic: false,
      range: 44, falloffStart: 11, falloffMinRatio: 0.24, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.25, spinUpTime: 0,
    },
    handling: {
      magazineSize: 2, startingReserve: 28, maxReserve: 52, reloadTime: 1.55, drawTime: 0.3,
      hipSpread: 0.062, adsSpread: 0.038, moveSpreadPenalty: 0.007, bloomPerShot: 0.024,
      maxBloom: 0.06, bloomRecoveryRate: 0.065, recoilVertical: 0.078, recoilHorizontal: 0.024,
      recoilKickback: 0.09, adsFov: 64, moveSpeedMultiplier: 0.98,
    },
    visual: {
      primaryColor: 0x3b4452, secondaryColor: 0x5c361e, accentColor: 0xfbbf24,
      muzzleColor: 0xff8c42, tracerColor: 0xfde047,
      hipOffset: { x: 0.25, y: -0.23, z: -0.45 }, adsOffset: { x: 0.0, y: -0.074, z: -0.27 }, scale: 1.04,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  sg_saiga: {
    id: 'sg_saiga',
    slot: 20,
    archetype: 'mag_shotgun',
    name: 'Saiga-12K Breacher',
    code: 'SG-12K',
    category: 'Mag-Fed Shotgun',
    description: 'Detachable 10-round box magazine semi-auto 12-gauge built for aggressive squad rushes.',
    fireModeLabel: 'SEMI',
    ballistics: {
      damage: 13, headshotMultiplier: 1.45, pellets: 8, fireRateRpm: 225, automatic: false,
      range: 42, falloffStart: 10, falloffMinRatio: 0.26, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 10, startingReserve: 40, maxReserve: 80, reloadTime: 1.82, drawTime: 0.34,
      hipSpread: 0.058, adsSpread: 0.04, moveSpreadPenalty: 0.009, bloomPerShot: 0.014,
      maxBloom: 0.055, bloomRecoveryRate: 0.068, recoilVertical: 0.046, recoilHorizontal: 0.02,
      recoilKickback: 0.06, adsFov: 64, moveSpeedMultiplier: 0.95,
    },
    visual: {
      primaryColor: 0x252a32, secondaryColor: 0x13161b, accentColor: 0xef4444,
      muzzleColor: 0xff7b39, tracerColor: 0xfca5a5,
      hipOffset: { x: 0.24, y: -0.23, z: -0.45 }, adsOffset: { x: 0.0, y: -0.088, z: -0.27 }, scale: 1.03,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },

  // === DMRs & SNIPERS ===
  dmr_mk14: {
    id: 'dmr_mk14',
    slot: 21,
    archetype: 'dmr',
    name: 'MK14 EBR Marksman',
    code: 'MK14',
    category: 'Designated Marksman',
    description: 'Precision-bedded 7.62×51mm chassis DMR delivering rapid follow-up shots across 350m ridge lines.',
    fireModeLabel: 'DMR',
    ballistics: {
      damage: 58, headshotMultiplier: 2.25, pellets: 1, fireRateRpm: 240, automatic: false,
      range: 420, falloffStart: 140, falloffMinRatio: 0.72, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 1, chargeTime: 0, shieldDamageMultiplier: 1.2, spinUpTime: 0,
    },
    handling: {
      magazineSize: 15, startingReserve: 90, maxReserve: 150, reloadTime: 1.88, drawTime: 0.36,
      hipSpread: 0.028, adsSpread: 0.0008, moveSpreadPenalty: 0.014, bloomPerShot: 0.011,
      maxBloom: 0.048, bloomRecoveryRate: 0.068, recoilVertical: 0.038, recoilHorizontal: 0.008,
      recoilKickback: 0.052, adsFov: 36, moveSpeedMultiplier: 0.93,
    },
    visual: {
      primaryColor: 0x3b444f, secondaryColor: 0x181c22, accentColor: 0x38bdf8,
      muzzleColor: 0xffc857, tracerColor: 0x93c5fd,
      hipOffset: { x: 0.25, y: -0.22, z: -0.45 }, adsOffset: { x: 0.0, y: -0.095, z: -0.25 }, scale: 1.02,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT, optic: 'opt_acog_4x' },
  },
  dmr_svd: {
    id: 'dmr_svd',
    slot: 22,
    archetype: 'dmr',
    name: 'Dragunov SVD-M',
    code: 'SVD-M',
    category: 'Sniper Support DMR',
    description: 'Long-stroke gas-piston semi-auto sniper rifle prized for crisp 2-tap valley eliminations.',
    fireModeLabel: 'DMR',
    ballistics: {
      damage: 74, headshotMultiplier: 2.35, pellets: 1, fireRateRpm: 165, automatic: false,
      range: 550, falloffStart: 190, falloffMinRatio: 0.76, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 1, chargeTime: 0, shieldDamageMultiplier: 1.25, spinUpTime: 0,
    },
    handling: {
      magazineSize: 10, startingReserve: 70, maxReserve: 120, reloadTime: 1.95, drawTime: 0.38,
      hipSpread: 0.034, adsSpread: 0.0005, moveSpreadPenalty: 0.016, bloomPerShot: 0.015,
      maxBloom: 0.055, bloomRecoveryRate: 0.062, recoilVertical: 0.048, recoilHorizontal: 0.01,
      recoilKickback: 0.06, adsFov: 30, moveSpeedMultiplier: 0.92,
    },
    visual: {
      primaryColor: 0x2f3530, secondaryColor: 0x5c361e, accentColor: 0x10b981,
      muzzleColor: 0x6ee7b7, tracerColor: 0x34d399,
      hipOffset: { x: 0.25, y: -0.22, z: -0.45 }, adsOffset: { x: 0.0, y: -0.095, z: -0.25 }, scale: 1.02,
    },
    defaultAttachments: { ...DEFAULT_SNIPER_ATT, optic: 'opt_acog_4x' },
  },
  snp_awp: {
    id: 'snp_awp',
    slot: 23,
    archetype: 'sniper',
    name: 'AWM Arctic Magnum',
    code: 'AWM',
    category: 'Bolt-Action Sniper',
    description: 'Olive-chassis .338 Lapua Magnum bolt rifle tuned for one-shot chest/head eliminations across the map.',
    fireModeLabel: 'BOLT',
    ballistics: {
      damage: 162, headshotMultiplier: 2.8, pellets: 1, fireRateRpm: 38, automatic: false,
      range: 950, falloffStart: 420, falloffMinRatio: 0.88, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 2, chargeTime: 0, shieldDamageMultiplier: 1.55, spinUpTime: 0,
    },
    handling: {
      magazineSize: 5, startingReserve: 35, maxReserve: 60, reloadTime: 2.45, drawTime: 0.44,
      hipSpread: 0.046, adsSpread: 0.0001, moveSpreadPenalty: 0.022, bloomPerShot: 0.026,
      maxBloom: 0.068, bloomRecoveryRate: 0.052, recoilVertical: 0.082, recoilHorizontal: 0.01,
      recoilKickback: 0.092, adsFov: 18, moveSpeedMultiplier: 0.89,
    },
    visual: {
      primaryColor: 0x354a36, secondaryColor: 0x121714, accentColor: 0x4ade80,
      muzzleColor: 0x86efac, tracerColor: 0x4ade80,
      hipOffset: { x: 0.25, y: -0.22, z: -0.45 }, adsOffset: { x: 0.0, y: -0.095, z: -0.24 }, scale: 1.02,
    },
    defaultAttachments: { ...DEFAULT_SNIPER_ATT },
  },
  snp_barrett: {
    id: 'snp_barrett',
    slot: 24,
    archetype: 'sniper',
    name: 'M82A1 Barrett .50',
    code: 'M82-.50',
    category: 'Anti-Materiel Sniper',
    description: 'Semi-automatic .50 BMG anti-materiel cannon piercing triple targets and shattering heavy armor.',
    fireModeLabel: '.50 BMG',
    ballistics: {
      damage: 195, headshotMultiplier: 2.8, pellets: 1, fireRateRpm: 72, automatic: false,
      range: 1000, falloffStart: 500, falloffMinRatio: 0.9, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 4, chargeTime: 0, shieldDamageMultiplier: 1.8, spinUpTime: 0,
    },
    handling: {
      magazineSize: 8, startingReserve: 32, maxReserve: 56, reloadTime: 2.65, drawTime: 0.5,
      hipSpread: 0.056, adsSpread: 0.00015, moveSpreadPenalty: 0.028, bloomPerShot: 0.03,
      maxBloom: 0.075, bloomRecoveryRate: 0.05, recoilVertical: 0.095, recoilHorizontal: 0.015,
      recoilKickback: 0.11, adsFov: 16, moveSpeedMultiplier: 0.84,
    },
    visual: {
      primaryColor: 0x262930, secondaryColor: 0x111317, accentColor: 0xf59e0b,
      muzzleColor: 0xffa630, tracerColor: 0xfbbf24,
      hipOffset: { x: 0.26, y: -0.22, z: -0.46 }, adsOffset: { x: 0.0, y: -0.095, z: -0.24 }, scale: 1.07,
    },
    defaultAttachments: { ...DEFAULT_SNIPER_ATT, optic: 'opt_thermal_12x' },
  },
  snp_kar: {
    id: 'snp_kar',
    slot: 25,
    archetype: 'sniper',
    name: 'Kar98k Marksman',
    code: 'KAR98K',
    category: 'Lightweight Bolt Rifle',
    description: 'Fast-handling wooden-stock bolt-action marksman rifle built for aggressive quickscoping.',
    fireModeLabel: 'BOLT',
    ballistics: {
      damage: 124, headshotMultiplier: 2.6, pellets: 1, fireRateRpm: 58, automatic: false,
      range: 650, falloffStart: 240, falloffMinRatio: 0.8, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 1, chargeTime: 0, shieldDamageMultiplier: 1.35, spinUpTime: 0,
    },
    handling: {
      magazineSize: 5, startingReserve: 40, maxReserve: 70, reloadTime: 2.0, drawTime: 0.34,
      hipSpread: 0.036, adsSpread: 0.0002, moveSpreadPenalty: 0.015, bloomPerShot: 0.02,
      maxBloom: 0.055, bloomRecoveryRate: 0.065, recoilVertical: 0.06, recoilHorizontal: 0.01,
      recoilKickback: 0.072, adsFov: 24, moveSpeedMultiplier: 0.96,
    },
    visual: {
      primaryColor: 0x3b424c, secondaryColor: 0x6b4426, accentColor: 0x38bdf8,
      muzzleColor: 0xffc857, tracerColor: 0x7dd3fc,
      hipOffset: { x: 0.24, y: -0.22, z: -0.44 }, adsOffset: { x: 0.0, y: -0.095, z: -0.25 }, scale: 0.98,
    },
    defaultAttachments: { ...DEFAULT_SNIPER_ATT, optic: 'opt_acog_4x' },
  },

  // === LMGs & HEAVY ===
  lmg_m249: {
    id: 'lmg_m249',
    slot: 26,
    archetype: 'lmg',
    name: 'M249 SAW Squad MG',
    code: 'M249',
    category: 'Belt-Fed LMG',
    description: '100-round box-fed light machine gun laying down relentless suppressive fire across valley choke points.',
    fireModeLabel: 'BELT',
    ballistics: {
      damage: 24, headshotMultiplier: 1.75, pellets: 1, fireRateRpm: 750, automatic: true,
      range: 195, falloffStart: 60, falloffMinRatio: 0.65, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 100, startingReserve: 300, maxReserve: 500, reloadTime: 2.85, drawTime: 0.48,
      hipSpread: 0.026, adsSpread: 0.0045, moveSpreadPenalty: 0.015, bloomPerShot: 0.003,
      maxBloom: 0.044, bloomRecoveryRate: 0.062, recoilVertical: 0.016, recoilHorizontal: 0.01,
      recoilKickback: 0.028, adsFov: 56, moveSpeedMultiplier: 0.87,
    },
    visual: {
      primaryColor: 0x2a313a, secondaryColor: 0x20261e, accentColor: 0xf59e0b,
      muzzleColor: 0xffb347, tracerColor: 0xfde047,
      hipOffset: { x: 0.25, y: -0.23, z: -0.45 }, adsOffset: { x: 0.0, y: -0.096, z: -0.27 }, scale: 1.05,
    },
    defaultAttachments: { ...DEFAULT_CARBINE_ATT },
  },
  lmg_rpk: {
    id: 'lmg_rpk',
    slot: 27,
    archetype: 'ak',
    name: 'RPK-74 Drum Support',
    code: 'RPK-74',
    category: 'Drum LMG',
    description: 'Heavy-barrel Kalashnikov support gun fed from a 75-round drum magazine.',
    fireModeLabel: 'DRUM',
    ballistics: {
      damage: 29, headshotMultiplier: 1.85, pellets: 1, fireRateRpm: 620, automatic: true,
      range: 205, falloffStart: 64, falloffMinRatio: 0.68, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.15, spinUpTime: 0,
    },
    handling: {
      magazineSize: 75, startingReserve: 225, maxReserve: 450, reloadTime: 2.35, drawTime: 0.4,
      hipSpread: 0.022, adsSpread: 0.004, moveSpreadPenalty: 0.013, bloomPerShot: 0.0038,
      maxBloom: 0.046, bloomRecoveryRate: 0.064, recoilVertical: 0.02, recoilHorizontal: 0.009,
      recoilKickback: 0.034, adsFov: 56, moveSpeedMultiplier: 0.9,
    },
    visual: {
      primaryColor: 0x272b30, secondaryColor: 0x5c361e, accentColor: 0xf97316,
      muzzleColor: 0xffa630, tracerColor: 0xfdba74,
      hipOffset: { x: 0.25, y: -0.22, z: -0.45 }, adsOffset: { x: 0.0, y: -0.088, z: -0.26 }, scale: 1.04,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  lmg_minigun: {
    id: 'lmg_minigun',
    slot: 28,
    archetype: 'minigun',
    name: 'M134 Vulcan Minigun',
    code: 'M134',
    category: 'Rotary Gatling',
    description: 'Six-barrel rotary electric gatling cannon shredding entire squads at 1,800 RPM after brief spool-up.',
    fireModeLabel: 'ROTARY',
    ballistics: {
      damage: 16, headshotMultiplier: 1.55, pellets: 1, fireRateRpm: 1600, automatic: true,
      range: 150, falloffStart: 42, falloffMinRatio: 0.55, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.2, spinUpTime: 0.36,
    },
    handling: {
      magazineSize: 180, startingReserve: 540, maxReserve: 900, reloadTime: 3.1, drawTime: 0.55,
      hipSpread: 0.032, adsSpread: 0.016, moveSpreadPenalty: 0.012, bloomPerShot: 0.0018,
      maxBloom: 0.052, bloomRecoveryRate: 0.085, recoilVertical: 0.011, recoilHorizontal: 0.009,
      recoilKickback: 0.018, adsFov: 62, moveSpeedMultiplier: 0.8,
    },
    visual: {
      primaryColor: 0x1e242c, secondaryColor: 0x0f1318, accentColor: 0xf43f5e,
      muzzleColor: 0xff6b35, tracerColor: 0xfda4af,
      hipOffset: { x: 0.26, y: -0.26, z: -0.46 }, adsOffset: { x: 0.12, y: -0.2, z: -0.34 }, scale: 1.06,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },

  // === SIDEARMS & SPECIALS ===
  pistol_deagle: {
    id: 'pistol_deagle',
    slot: 29,
    archetype: 'pistol',
    name: 'Desert Eagle .50 AE',
    code: 'DE-.50',
    category: 'Heavy Pistol',
    description: 'Chrome-slide .50 Action Express hand cannon delivering devastating precision stopping power.',
    fireModeLabel: '.50 AE',
    ballistics: {
      damage: 64, headshotMultiplier: 2.35, pellets: 1, fireRateRpm: 195, automatic: false,
      range: 120, falloffStart: 38, falloffMinRatio: 0.62, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 1, chargeTime: 0, shieldDamageMultiplier: 1.2, spinUpTime: 0,
    },
    handling: {
      magazineSize: 7, startingReserve: 49, maxReserve: 84, reloadTime: 1.48, drawTime: 0.21,
      hipSpread: 0.015, adsSpread: 0.002, moveSpreadPenalty: 0.007, bloomPerShot: 0.014,
      maxBloom: 0.046, bloomRecoveryRate: 0.075, recoilVertical: 0.048, recoilHorizontal: 0.012,
      recoilKickback: 0.06, adsFov: 60, moveSpeedMultiplier: 1.05,
    },
    visual: {
      primaryColor: 0x94a3b8, secondaryColor: 0x181b20, accentColor: 0xf59e0b,
      muzzleColor: 0xffc857, tracerColor: 0xfde047,
      hipOffset: { x: 0.22, y: -0.2, z: -0.39 }, adsOffset: { x: 0.0, y: -0.072, z: -0.24 }, scale: 0.95,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  pistol_glock: {
    id: 'pistol_glock',
    slot: 30,
    archetype: 'pistol',
    name: 'G18C Machine Pistol',
    code: 'G18C',
    category: 'Automatic Pistol',
    description: 'Ported full-auto sidearm spitting 1,100 RPM during lightning-fast slide dives.',
    fireModeLabel: 'AUTO',
    ballistics: {
      damage: 14, headshotMultiplier: 1.65, pellets: 1, fireRateRpm: 1080, automatic: true,
      range: 75, falloffStart: 18, falloffMinRatio: 0.45, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.0, spinUpTime: 0,
    },
    handling: {
      magazineSize: 28, startingReserve: 168, maxReserve: 280, reloadTime: 1.24, drawTime: 0.18,
      hipSpread: 0.022, adsSpread: 0.008, moveSpreadPenalty: 0.005, bloomPerShot: 0.0036,
      maxBloom: 0.048, bloomRecoveryRate: 0.095, recoilVertical: 0.014, recoilHorizontal: 0.009,
      recoilKickback: 0.02, adsFov: 64, moveSpeedMultiplier: 1.08,
    },
    visual: {
      primaryColor: 0x262c34, secondaryColor: 0x14171c, accentColor: 0x10b981,
      muzzleColor: 0x6ee7b7, tracerColor: 0x34d399,
      hipOffset: { x: 0.22, y: -0.2, z: -0.39 }, adsOffset: { x: 0.0, y: -0.072, z: -0.24 }, scale: 0.92,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  pistol_usp: {
    id: 'pistol_usp',
    slot: 31,
    archetype: 'pistol',
    name: 'HK USP-45 Match',
    code: 'USP-45',
    category: 'Tactical Pistol',
    description: 'Match-grade .45 tactical sidearm favored for quiet suppressed infiltrations.',
    fireModeLabel: 'SEMI',
    ballistics: {
      damage: 38, headshotMultiplier: 2.15, pellets: 1, fireRateRpm: 360, automatic: false,
      range: 100, falloffStart: 30, falloffMinRatio: 0.58, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.05, spinUpTime: 0,
    },
    handling: {
      magazineSize: 12, startingReserve: 72, maxReserve: 132, reloadTime: 1.28, drawTime: 0.18,
      hipSpread: 0.012, adsSpread: 0.0022, moveSpreadPenalty: 0.005, bloomPerShot: 0.006,
      maxBloom: 0.032, bloomRecoveryRate: 0.09, recoilVertical: 0.022, recoilHorizontal: 0.006,
      recoilKickback: 0.028, adsFov: 62, moveSpeedMultiplier: 1.07,
    },
    visual: {
      primaryColor: 0x2d343e, secondaryColor: 0x13161b, accentColor: 0x38bdf8,
      muzzleColor: 0x7dd3fc, tracerColor: 0xbae6fd,
      hipOffset: { x: 0.22, y: -0.2, z: -0.39 }, adsOffset: { x: 0.0, y: -0.072, z: -0.24 }, scale: 0.92,
    },
    defaultAttachments: { optic: 'opt_iron', muzzle: 'muz_silencer', underbarrel: 'ub_none', magazine: 'mag_std' },
  },
  pistol_57: {
    id: 'pistol_57',
    slot: 32,
    archetype: 'pistol',
    name: 'FN Five-SeveN AP',
    code: 'FN-57',
    category: 'Armor-Piercing Pistol',
    description: 'High-capacity 20-round pistol firing high-velocity 5.7×28mm armor-piercing rounds.',
    fireModeLabel: 'SEMI',
    ballistics: {
      damage: 28, headshotMultiplier: 2.0, pellets: 1, fireRateRpm: 450, automatic: false,
      range: 110, falloffStart: 32, falloffMinRatio: 0.6, projectileSpeed: 0, splashRadius: 0,
      splashFalloff: 0, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.3, spinUpTime: 0,
    },
    handling: {
      magazineSize: 20, startingReserve: 120, maxReserve: 200, reloadTime: 1.32, drawTime: 0.18,
      hipSpread: 0.013, adsSpread: 0.0025, moveSpreadPenalty: 0.004, bloomPerShot: 0.005,
      maxBloom: 0.032, bloomRecoveryRate: 0.095, recoilVertical: 0.018, recoilHorizontal: 0.005,
      recoilKickback: 0.022, adsFov: 62, moveSpeedMultiplier: 1.07,
    },
    visual: {
      primaryColor: 0x3b424c, secondaryColor: 0x15181d, accentColor: 0x22d3ee,
      muzzleColor: 0x67e8f9, tracerColor: 0xa5f3fc,
      hipOffset: { x: 0.22, y: -0.2, z: -0.39 }, adsOffset: { x: 0.0, y: -0.072, z: -0.24 }, scale: 0.92,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
  lnch_rpg: {
    id: 'lnch_rpg',
    slot: 33,
    archetype: 'launcher',
    name: 'AT-4 Plasma Rocket',
    code: 'AT-4',
    category: 'Heavy Rocket Launcher',
    description: 'Shoulder-fired high-explosive rocket tube obliterating fortified enemy clusters in wide splash blasts.',
    fireModeLabel: 'ROCKET',
    ballistics: {
      damage: 215, headshotMultiplier: 1.2, pellets: 1, fireRateRpm: 42, automatic: false,
      range: 450, falloffStart: 300, falloffMinRatio: 1.0, projectileSpeed: 68, splashRadius: 8.5,
      splashFalloff: 0.35, pierceCount: 0, chargeTime: 0, shieldDamageMultiplier: 1.4, spinUpTime: 0,
    },
    handling: {
      magazineSize: 1, startingReserve: 8, maxReserve: 16, reloadTime: 2.3, drawTime: 0.48,
      hipSpread: 0.018, adsSpread: 0.003, moveSpreadPenalty: 0.01, bloomPerShot: 0.01,
      maxBloom: 0.03, bloomRecoveryRate: 0.08, recoilVertical: 0.068, recoilHorizontal: 0.012,
      recoilKickback: 0.095, adsFov: 52, moveSpeedMultiplier: 0.84,
    },
    visual: {
      primaryColor: 0x364432, secondaryColor: 0x161916, accentColor: 0xef4444,
      muzzleColor: 0xff6b35, tracerColor: 0xf97316,
      hipOffset: { x: 0.26, y: -0.2, z: -0.44 }, adsOffset: { x: 0.0, y: -0.09, z: -0.26 }, scale: 1.04,
    },
    defaultAttachments: { ...DEFAULT_IRON_ATT },
  },
};

// Normal mode preserves its exact original 5-weapon roster
export const WEAPON_ORDER: WeaponId[] = [
  'carbine',
  'shotgun',
  'railgun',
  'smg',
  'revolver',
];

export const ALL_WEAPON_ORDER: WeaponId[] = Object.keys(WEAPONS) as WeaponId[];

export function getWeaponArchetype(id: WeaponId): WeaponArchetype {
  return WEAPONS[id]?.archetype ?? 'carbine';
}

export function getDefaultAttachmentsForWeapon(id: WeaponId): EquippedAttachments {
  const def = WEAPONS[id];
  if (def?.defaultAttachments) return { ...def.defaultAttachments };
  return { ...DEFAULT_IRON_ATT };
}

export function getCompatibleAttachments(
  weaponId: WeaponId,
  slot: AttachmentSlot,
): AttachmentId[] {
  const arch = getWeaponArchetype(weaponId);

  if (slot === 'optic') {
    if (arch === 'sniper' || arch === 'dmr' || arch === 'railgun') {
      return ['opt_iron', 'opt_red_dot', 'opt_acog_4x', 'opt_sniper_8x', 'opt_thermal_12x'];
    }
    if (arch === 'carbine' || arch === 'ak' || arch === 'bullpup' || arch === 'lmg') {
      return ['opt_iron', 'opt_red_dot', 'opt_holo', 'opt_acog_4x', 'opt_thermal_12x'];
    }
    if (arch === 'pistol' || arch === 'revolver' || arch === 'double_barrel') {
      return ['opt_iron', 'opt_red_dot', 'opt_holo'];
    }
    return ['opt_iron', 'opt_red_dot', 'opt_holo', 'opt_acog_4x'];
  }

  if (slot === 'muzzle') {
    if (arch === 'launcher' || arch === 'minigun' || arch === 'railgun' || arch === 'double_barrel') {
      return ['muz_std', 'muz_heavy_barrel'];
    }
    if (arch === 'revolver') {
      return ['muz_std', 'muz_compensator', 'muz_heavy_barrel'];
    }
    return ['muz_std', 'muz_silencer', 'muz_compensator', 'muz_heavy_barrel'];
  }

  if (slot === 'underbarrel') {
    if (arch === 'pistol' || arch === 'revolver') {
      return ['ub_none', 'ub_tac_laser'];
    }
    if (arch === 'launcher' || arch === 'minigun') {
      return ['ub_none', 'ub_tac_laser'];
    }
    return ['ub_none', 'ub_vert_grip', 'ub_angled_grip', 'ub_tac_laser'];
  }

  // magazine slot
  if (arch === 'double_barrel' || arch === 'launcher') {
    return ['mag_std', 'mag_fast'];
  }
  return ['mag_std', 'mag_ext', 'mag_fast'];
}

// 20v20 Large-Scale Battle Mode Gun Shop Catalog (33 Firearms — 1-gun rule applies strictly to 20v20)
export const WAR20_SHOP_WEAPONS: War20ShopWeaponItem[] = [
  // ARs
  { weaponId: 'carbine', category: 'AR', price: 0, roleBadge: 'ASSAULT', tagline: 'Standard-issue modular AR-40 carbine for versatile mid-range valley firefights.' },
  { weaponId: 'ar_m4', category: 'AR', price: 280, roleBadge: 'CARBINE', tagline: 'High-RPM SOPMOD M4A1 with tight bloom recovery and responsive handling.' },
  { weaponId: 'ar_ak', category: 'AR', price: 320, roleBadge: 'HEAVY AR', tagline: '7.62mm stamped Kalashnikov hitting hard across mid-range cover.' },
  { weaponId: 'ar_famas', category: 'AR', price: 360, roleBadge: 'BULLPUP', tagline: '920 RPM bullpup shredder built for fast aggressive assaults.' },
  { weaponId: 'ar_asval', category: 'AR', price: 420, roleBadge: 'STEALTH AR', tagline: 'Integrally suppressed 9×39mm carbine firing silent armor-piercing rounds.' },
  { weaponId: 'ar_aug', category: 'AR', price: 440, roleBadge: 'PRECISION AR', tagline: 'Modular olive bullpup paired with a default 4× prism optic.' },
  { weaponId: 'ar_scar', category: 'AR', price: 510, roleBadge: 'BATTLE RIFLE', tagline: 'Heavy 7.62 NATO rifle delivering high damage down long sightlines.' },

  // SMGs
  { weaponId: 'smg', category: 'SMG', price: 220, roleBadge: 'FLANKER', tagline: 'Ultra-fast Vector SMG built for slide-flanking and close ambushes.' },
  { weaponId: 'smg_ump', category: 'SMG', price: 240, roleBadge: 'HEAVY SMG', tagline: 'Hard-hitting .45 ACP submachine gun with controllable recoil.' },
  { weaponId: 'smg_mp5', category: 'SMG', price: 290, roleBadge: 'SILENCED', tagline: 'Suppressed MP5-SD3 ideal for stealthy flank routes behind Red lines.' },
  { weaponId: 'smg_mp7', category: 'SMG', price: 340, roleBadge: 'AP PDW', tagline: 'High-velocity 4.6mm armor-piercer tuned to shred shields mid-sprint.' },
  { weaponId: 'smg_bizon', category: 'SMG', price: 360, roleBadge: '64-ROUND', tagline: 'Helical-mag SMG carrying 64 rounds for relentless bunker sweeps.' },
  { weaponId: 'smg_p90', category: 'SMG', price: 410, roleBadge: 'PDW 50', tagline: '50-round top-fed bullpup PDW with razor-sharp hipfire mobility.' },

  // Shotguns
  { weaponId: 'shotgun', category: 'SHOTGUN', price: 260, roleBadge: 'BREACHER', tagline: 'Heavy 12-gauge SG-12 pump shotgun built for bunker clearing.' },
  { weaponId: 'sg_spas', category: 'SHOTGUN', price: 340, roleBadge: 'SEMI-AUTO', tagline: 'Fast semi-automatic combat shotgun chaining consecutive kills.' },
  { weaponId: 'sg_saiga', category: 'SHOTGUN', price: 390, roleBadge: 'MAG-FED', tagline: '10-round box-mag Saiga-12K spitting rapid buckshot volleys.' },
  { weaponId: 'sg_db', category: 'SHOTGUN', price: 420, roleBadge: 'DOUBLE BARREL', tagline: 'Massive 12-pellet Sovereign over-under obliterating anyone close.' },

  // Snipers & DMRs
  { weaponId: 'dmr_mk14', category: 'SNIPER', price: 460, roleBadge: 'DMR', tagline: 'Rapid semi-auto 7.62 marksman rifle for versatile ridge overwatch.' },
  { weaponId: 'snp_kar', category: 'SNIPER', price: 520, roleBadge: 'LIGHT BOLT', tagline: 'Agile Kar98k bolt-action marksman rifle built for quickscoping.' },
  { weaponId: 'dmr_svd', category: 'SNIPER', price: 580, roleBadge: 'SNIPER DMR', tagline: 'Heavy semi-auto Dragunov dropping distant hostiles in two chest hits.' },
  { weaponId: 'sniper', category: 'SNIPER', price: 650, roleBadge: 'SNIPER', tagline: 'Dedicated SR-98 8× bolt-action rifle with 900m range and massive crit multiplier.' },
  { weaponId: 'snp_awp', category: 'SNIPER', price: 780, roleBadge: '.338 MAGNUM', tagline: 'Arctic Warfare Magnum punishing enemies from across the entire valley.' },
  { weaponId: 'snp_barrett', category: 'SNIPER', price: 960, roleBadge: '.50 CAL BMG', tagline: 'Semi-auto M82 Barrett .50 with 12× thermal scope & 4-target pierce.' },

  // Heavy & LMGs
  { weaponId: 'lmg_rpk', category: 'HEAVY', price: 540, roleBadge: 'DRUM LMG', tagline: '75-round drum Kalashnikov support gun anchoring ridge defense.' },
  { weaponId: 'lmg_m249', category: 'HEAVY', price: 640, roleBadge: '100-RD SAW', tagline: 'Belt-fed M249 SAW locking down Central Sector approaches.' },
  { weaponId: 'railgun', category: 'HEAVY', price: 850, roleBadge: 'RAIL CANNON', tagline: 'Electromagnetic Helios X9 railgun punching piercing slugs through shields.' },
  { weaponId: 'lmg_minigun', category: 'HEAVY', price: 1050, roleBadge: 'MINIGUN', tagline: '180-round rotary M134 Vulcan chewing through entire enemy waves.' },
  { weaponId: 'lnch_rpg', category: 'HEAVY', price: 1120, roleBadge: 'ROCKET', tagline: 'AT-4 Plasma Launcher detonating 8.5m high-explosive blasts on impact.' },

  // Sidearms
  { weaponId: 'pistol_usp', category: 'SIDEARM', price: 140, roleBadge: 'SILENCED', tagline: 'Tactical suppressed .45 USP sidearm with crisp match accuracy.' },
  { weaponId: 'pistol_57', category: 'SIDEARM', price: 180, roleBadge: '20-RD AP', tagline: 'Lightweight 20-round armor-piercing Five-SeveN pistol.' },
  { weaponId: 'pistol_glock', category: 'SIDEARM', price: 240, roleBadge: 'FULL-AUTO', tagline: '1,080 RPM G18C pocket machine pistol for blazing fast movement.' },
  { weaponId: 'revolver', category: 'SIDEARM', price: 320, roleBadge: 'MAGNUM', tagline: 'HC-50 heavy six-shot magnum delivering crisp precision headshots.' },
  { weaponId: 'pistol_deagle', category: 'SIDEARM', price: 380, roleBadge: '.50 AE', tagline: 'Chrome Desert Eagle .50 AE semi-auto hand cannon.' },
];

export const WAR20_SUPPORT_CALLINS: War20SupportDef[] = [
  {
    id: 'supply',
    keyHint: '6',
    name: 'Supply Airdrop',
    price: 150,
    description: 'Drops a tactical crate at your feet restoring Shield, Health, Max Ammo & Grenades.',
    accentHex: '#10B981',
  },
  {
    id: 'uav',
    keyHint: '7',
    name: 'UAV Recon Sweep',
    price: 180,
    description: 'Reveals every Red hostile across the entire 1000m valley on your radar for 18 seconds.',
    accentHex: '#38BDF8',
  },
  {
    id: 'overdrive',
    keyHint: '8',
    name: 'Combat Stim Overdrive',
    price: 220,
    description: '+35% fire rate, infinite ammo feed for 10s, and emergency +45 HP/Shield boost.',
    accentHex: '#F59E0B',
  },
  {
    id: 'airstrike',
    keyHint: '9',
    name: 'Mortar Airstrike',
    price: 300,
    description: 'Calls a 6-shell artillery barrage onto the terrain/sector you are aiming at!',
    accentHex: '#EF4444',
  },
];

export const GRENADES: Record<GrenadeId, GrenadeDefinition> = {
  frag: {
    id: 'frag',
    name: 'M67 Fragmentation',
    code: 'FRAG',
    description:
      'High-explosive shrapnel sphere with physics bounce and 1.75s timed fuse. Ideal for banking around pillars and clearing squads.',
    fuseTime: 1.75,
    detonateOnImpact: false,
    throwSpeed: 24,
    upwardBoost: 4.8,
    restitution: 0.48,
    friction: 0.78,
    radius: 7.2,
    damage: 195,
    shieldDamageMultiplier: 1.15,
    slowDuration: 0,
    burnDuration: 0,
    burnDps: 0,
    colorHex: 0xef4444,
    accentHexStr: '#EF4444',
  },
  emp: {
    id: 'emp',
    name: 'Cryo-EMP Disruptor',
    code: 'EMP',
    description:
      'Detonates shortly after bounce, discharging a 3.2x shield-shattering pulse that slows affected hostiles by 55% for 4.5 seconds.',
    fuseTime: 0.95,
    detonateOnImpact: true,
    throwSpeed: 27,
    upwardBoost: 4.2,
    restitution: 0.35,
    friction: 0.8,
    radius: 8.5,
    damage: 85,
    shieldDamageMultiplier: 3.2,
    slowDuration: 4.5,
    burnDuration: 0,
    burnDps: 0,
    colorHex: 0x06b6d4,
    accentHexStr: '#06B6D4',
  },
  thermite: {
    id: 'thermite',
    name: 'Thermite Incendiary',
    code: 'BURN',
    description:
      'Ignites on impact, blanketing the zone in 2,200°C plasma fire that deals continuous damage over 5 seconds.',
    fuseTime: 1.2,
    detonateOnImpact: true,
    throwSpeed: 25,
    upwardBoost: 4.5,
    restitution: 0.25,
    friction: 0.85,
    radius: 6.0,
    damage: 65,
    shieldDamageMultiplier: 1.0,
    slowDuration: 0,
    burnDuration: 5.0,
    burnDps: 42,
    colorHex: 0xf97316,
    accentHexStr: '#F97316',
  },
};

export const GRENADE_ORDER: GrenadeId[] = ['frag', 'emp', 'thermite'];

export const WEAPON_UPGRADE_CATALOG: Record<WeaponUpgradeStat, UpgradeCatalogEntry> = {
  damage: {
    key: 'damage',
    label: 'Ballistic Overclock',
    description: 'Increases projectile/beam kinetic output and headshot potential.',
    bonusPerLevelLabel: '+8% Damage / Tier',
    baseCost: 180,
    costStep: 140,
    maxLevel: 5,
  },
  capacity: {
    key: 'capacity',
    label: 'Extended Feed',
    description: 'Expands magazine capacity and reserve ammunition pool.',
    bonusPerLevelLabel: '+15% Mag & Reserve / Tier',
    baseCost: 140,
    costStep: 110,
    maxLevel: 5,
  },
  handling: {
    key: 'handling',
    label: 'Quick-Cycle Receiver',
    description: 'Accelerates reload speed and weapon draw transition.',
    bonusPerLevelLabel: '-8% Reload Time / Tier',
    baseCost: 150,
    costStep: 120,
    maxLevel: 5,
  },
  stability: {
    key: 'stability',
    label: 'Gyro Stabilizer',
    description: 'Tightens hipfire/ADS spread and reduces recoil kick.',
    bonusPerLevelLabel: '-10% Recoil & Spread / Tier',
    baseCost: 150,
    costStep: 120,
    maxLevel: 5,
  },
};

export const SUIT_UPGRADE_CATALOG: Record<SuitUpgradeStat, UpgradeCatalogEntry> = {
  armorHp: {
    key: 'armorHp',
    label: 'Titanium Exo-Plating',
    description: 'Reinforces core armor integrity for prolonged firefights.',
    bonusPerLevelLabel: '+15 Max HP / Tier',
    baseCost: 200,
    costStep: 150,
    maxLevel: 5,
  },
  shieldCap: {
    key: 'shieldCap',
    label: 'Reactive Shield Cell',
    description: 'Boosts energy barrier capacity and accelerates recharge.',
    bonusPerLevelLabel: '+20 Shield & +12% Regen / Tier',
    baseCost: 200,
    costStep: 150,
    maxLevel: 5,
  },
  slideThrusters: {
    key: 'slideThrusters',
    label: 'Hypershot Slide Jets',
    description: 'Increases kinetic slide burst speed, glide duration, and slide-hop momentum.',
    bonusPerLevelLabel: '+10% Slide Velocity / Tier',
    baseCost: 180,
    costStep: 140,
    maxLevel: 5,
  },
  dashCapacitor: {
    key: 'dashCapacitor',
    label: 'Phase Dash Capacitor',
    description: 'Cuts dash recharge time and adds an extra charge at Tier 3.',
    bonusPerLevelLabel: '-12% Cooldown (+1 Charge @ T3)',
    baseCost: 220,
    costStep: 160,
    maxLevel: 5,
  },
  ordnanceBelt: {
    key: 'ordnanceBelt',
    label: 'Ordnance Grenade Belt',
    description: 'Carries more grenades and speeds up tactical grenade fabrication.',
    bonusPerLevelLabel: '+1 Max Grenade (@ T1,T3,T5)',
    baseCost: 170,
    costStep: 135,
    maxLevel: 5,
  },
  knifeMastery: {
    key: 'knifeMastery',
    label: 'Cryo-Edge Blade Rig',
    description: 'Sharpens Combat Knife stab/throw lethality, throw speed, and ground magnet radius.',
    bonusPerLevelLabel: '+15% Knife Dmg & +0.5m Pickup / Tier',
    baseCost: 160,
    costStep: 130,
    maxLevel: 5,
  },
  sprintAgility: {
    key: 'sprintAgility',
    label: 'Servomotor Leg Harness',
    description: 'Increases base sprint agility and faster stamina recovery across arenas.',
    bonusPerLevelLabel: '+5% Move Speed & +15% Stamina Regen',
    baseCost: 175,
    costStep: 135,
    maxLevel: 5,
  },
  scavengerTech: {
    key: 'scavengerTech',
    label: 'Battlefield Scavenger Module',
    description: 'Boosts mission credits earned per kill and ammo pickup reserves.',
    bonusPerLevelLabel: '+12% Credits & +15% Ammo Pickups',
    baseCost: 190,
    costStep: 145,
    maxLevel: 5,
  },
  vampiricCore: {
    key: 'vampiricCore',
    label: 'Siphon Nano-Core',
    description: 'Restores shield & armor integrity immediately on every enemy elimination.',
    bonusPerLevelLabel: '+6 Shield/HP Siphon per Kill / Tier',
    baseCost: 230,
    costStep: 170,
    maxLevel: 5,
  },
  critOptics: {
    key: 'critOptics',
    label: 'Neural Crit Processor',
    description: 'Amplifies precision headshot multipliers on firearms and throwing knives.',
    bonusPerLevelLabel: '+8% Headshot Bonus / Tier',
    baseCost: 210,
    costStep: 155,
    maxLevel: 5,
  },
};

export function getUpgradeCost(entry: UpgradeCatalogEntry, currentLevel: number): number {
  return entry.baseCost + currentLevel * entry.costStep;
}

export function getEffectiveWeaponStats(
  def: WeaponDefinition,
  upg?: WeaponUpgradeLevels,
  attachments?: Partial<EquippedAttachments>,
): {
  damage: number;
  range: number;
  magazineSize: number;
  startingReserve: number;
  maxReserve: number;
  reloadTime: number;
  drawTime: number;
  recoilScale: number;
  spreadScale: number;
  adsFov: number;
  scopeMode: ScopeOverlayMode;
  isSuppressed: boolean;
  hasLaser: boolean;
  opticShortName: string;
} {
  const safeUpg = upg ?? { damage: 0, capacity: 0, handling: 0, stability: 0 };
  const resolved: EquippedAttachments = {
    ...(def.defaultAttachments ?? DEFAULT_IRON_ATT),
    ...(attachments ?? {}),
  };

  const opt = ATTACHMENTS[resolved.optic] ?? ATTACHMENTS.opt_iron;
  const muz = ATTACHMENTS[resolved.muzzle] ?? ATTACHMENTS.muz_std;
  const ub = ATTACHMENTS[resolved.underbarrel] ?? ATTACHMENTS.ub_none;
  const mag = ATTACHMENTS[resolved.magazine] ?? ATTACHMENTS.mag_std;

  const dmgMult =
    (1 + safeUpg.damage * 0.08) * opt.damageMult * muz.damageMult * ub.damageMult * mag.damageMult;
  const capMult = (1 + safeUpg.capacity * 0.15) * mag.magMult;
  const reloadMult = Math.max(
    0.45,
    (1 - safeUpg.handling * 0.08) * opt.reloadMult * muz.reloadMult * ub.reloadMult * mag.reloadMult,
  );
  const drawMult = Math.max(
    0.55,
    (1 - safeUpg.handling * 0.08) * opt.drawMult * muz.drawMult * ub.drawMult * mag.drawMult,
  );
  const stabMult = Math.max(0.45, 1 - safeUpg.stability * 0.1);
  const recoilScale = Math.max(
    0.4,
    stabMult * opt.recoilMult * muz.recoilMult * ub.recoilMult * mag.recoilMult,
  );
  const spreadScale = Math.max(
    0.2,
    stabMult * opt.spreadMult * muz.spreadMult * ub.spreadMult * mag.spreadMult,
  );
  const rangeMult = opt.rangeMult * muz.rangeMult;

  const adsFov = opt.adsFovOverride ?? def.handling.adsFov;
  const scopeMode: ScopeOverlayMode =
    opt.scopeMode ?? (def.id === 'railgun' || def.id === 'sniper' ? 'sniper' : 'none');

  return {
    damage: Math.max(1, Math.round(def.ballistics.damage * dmgMult)),
    range: Math.round(def.ballistics.range * rangeMult),
    magazineSize: Math.max(1, Math.round(def.handling.magazineSize * capMult)),
    startingReserve: Math.round(def.handling.startingReserve * capMult),
    maxReserve: Math.round(def.handling.maxReserve * capMult),
    reloadTime: Number((def.handling.reloadTime * reloadMult).toFixed(2)),
    drawTime: Number((def.handling.drawTime * drawMult).toFixed(2)),
    recoilScale,
    spreadScale,
    adsFov,
    scopeMode,
    isSuppressed: Boolean(muz.isSuppressed),
    hasLaser: Boolean(ub.hasLaser),
    opticShortName: opt.shortName,
  };
}

export function getEffectiveSuitStats(upg: SuitUpgradeLevels): {
  maxHealth: number;
  maxShield: number;
  shieldRegenRate: number;
  shieldRegenDelay: number;
  slideSpeedMult: number;
  slideDuration: number;
  maxDashCharges: number;
  dashCooldown: number;
  maxGrenades: number;
  grenadeRechargeTime: number;
  knifeDamageMult: number;
  knifeThrowSpeedMult: number;
  knifePickupRadius: number;
  moveSpeedMult: number;
  staminaRegenMult: number;
  creditBonusMult: number;
  ammoPickupMult: number;
  killSiphonAmount: number;
  critBonusMult: number;
} {
  return {
    maxHealth: 100 + (upg.armorHp ?? 0) * 15,
    maxShield: 100 + (upg.shieldCap ?? 0) * 20,
    shieldRegenRate: 16 * (1 + (upg.shieldCap ?? 0) * 0.12),
    shieldRegenDelay: Math.max(2.6, 4.5 - (upg.shieldCap ?? 0) * 0.3),
    slideSpeedMult: 1 + (upg.slideThrusters ?? 0) * 0.1,
    slideDuration: 0.65 + (upg.slideThrusters ?? 0) * 0.06,
    maxDashCharges: (upg.dashCapacitor ?? 0) >= 3 ? 3 : 2,
    dashCooldown: Math.max(1.4, 3.2 * (1 - (upg.dashCapacitor ?? 0) * 0.12)),
    maxGrenades:
      2 +
      ((upg.ordnanceBelt ?? 0) >= 1 ? 1 : 0) +
      ((upg.ordnanceBelt ?? 0) >= 3 ? 1 : 0) +
      ((upg.ordnanceBelt ?? 0) >= 5 ? 1 : 0),
    grenadeRechargeTime: Math.max(5.5, 11 - (upg.ordnanceBelt ?? 0) * 0.9),
    knifeDamageMult: 1 + (upg.knifeMastery ?? 0) * 0.15,
    knifeThrowSpeedMult: 1 + (upg.knifeMastery ?? 0) * 0.08,
    knifePickupRadius: 2.2 + (upg.knifeMastery ?? 0) * 0.5,
    moveSpeedMult: 1 + (upg.sprintAgility ?? 0) * 0.05,
    staminaRegenMult: 1 + (upg.sprintAgility ?? 0) * 0.15,
    creditBonusMult: 1 + (upg.scavengerTech ?? 0) * 0.12,
    ammoPickupMult: 1 + (upg.scavengerTech ?? 0) * 0.15,
    killSiphonAmount: (upg.vampiricCore ?? 0) * 6,
    critBonusMult: 1 + (upg.critOptics ?? 0) * 0.08,
  };
}

export const ARENA_MODIFIERS: Record<ArenaModifierId, ArenaModifierDef> = {
  standard: {
    id: 'standard',
    name: 'Standard Protocol',
    tagline: 'Balanced Kinetic Ruleset',
    description:
      'Baseline Iron Sector physics, standard shields, and calibrated grenade fabrication.',
    slideSpeedMult: 1.0,
    gravityScale: 1.0,
    extraGrenades: 0,
    grenadeCooldownScale: 1.0,
    headshotBonusMult: 1.0,
    playerShieldScale: 1.0,
    scoreMultiplier: 1.0,
    creditMultiplier: 1.0,
  },
  hyperKinetic: {
    id: 'hyperKinetic',
    name: 'Hyper-Kinetic Drift',
    tagline: '+35% Slide Speed · Low Gravity',
    description:
      'Overclocked thrusters and reduced arena gravity amplify Hypershot slide-hops and aerial tracking.',
    slideSpeedMult: 1.35,
    gravityScale: 0.78,
    extraGrenades: 0,
    grenadeCooldownScale: 0.9,
    headshotBonusMult: 1.0,
    playerShieldScale: 1.0,
    scoreMultiplier: 1.1,
    creditMultiplier: 1.1,
  },
  ordnanceSurplus: {
    id: 'ordnanceSurplus',
    name: 'Ordnance Surplus',
    tagline: '+2 Grenades · 2× Fabrication',
    description:
      'Heavy tactical belt provisioning for continuous Frag, EMP, and Thermite area denial.',
    slideSpeedMult: 1.05,
    gravityScale: 1.0,
    extraGrenades: 2,
    grenadeCooldownScale: 0.5,
    headshotBonusMult: 1.0,
    playerShieldScale: 1.0,
    scoreMultiplier: 1.05,
    creditMultiplier: 1.05,
  },
  glassCannon: {
    id: 'glassCannon',
    name: 'Precision Overclock',
    tagline: '+50% Crit Damage · -40% Shield',
    description:
      'High-risk lethality calibration rewarding pinpoint headshots and rapid slide evasion.',
    slideSpeedMult: 1.12,
    gravityScale: 1.0,
    extraGrenades: 0,
    grenadeCooldownScale: 1.0,
    headshotBonusMult: 1.5,
    playerShieldScale: 0.6,
    scoreMultiplier: 1.35,
    creditMultiplier: 1.35,
  },
};

export const ARENA_MODIFIER_ORDER: ArenaModifierId[] = [
  'standard',
  'hyperKinetic',
  'ordnanceSurplus',
  'glassCannon',
];

export function getWeaponShopPrice(weaponId: WeaponId): number {
  return WAR20_SHOP_WEAPONS.find((w) => w.weaponId === weaponId)?.price ?? 350;
}

