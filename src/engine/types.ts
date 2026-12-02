export type GameScreen = 'menu' | 'war20_hub' | 'playing' | 'paused' | 'victory' | 'gameover';

export type GameMode = 'campaign' | 'survival' | 'range' | 'duel' | 'war20';

export type DifficultyId = 'operative' | 'veteran' | 'nightmare';

export type DuelDifficultyId = 'recruit' | 'operative' | 'veteran' | 'ace' | 'apex';

export type War20ClassId = 'sniper' | 'shotgunner' | 'rifleman' | 'smg' | 'heavy';

export type HotbarSlotItem = 'gun0' | 'gun1' | 'gun2' | 'grenade' | 'knife';
export type ActiveHotbarKind = 'weapon' | 'grenade' | 'knife';

export type RivalPersonaId = 'kraken' | 'valkyrie' | 'reaper';

export type SectorId =
  | 'foundry'
  | 'cryo'
  | 'obsidian'
  | 'dock'
  | 'reactor'
  | 'spire'
  | 'vault';

export type WeaponId =
  | 'carbine'
  | 'shotgun'
  | 'railgun'
  | 'smg'
  | 'revolver'
  | 'sniper'
  // Assault Rifles & Bullpups
  | 'ar_ak'
  | 'ar_scar'
  | 'ar_m4'
  | 'ar_famas'
  | 'ar_aug'
  | 'ar_asval'
  // SMGs & PDWs
  | 'smg_mp5'
  | 'smg_p90'
  | 'smg_ump'
  | 'smg_mp7'
  | 'smg_bizon'
  // Shotguns
  | 'sg_spas'
  | 'sg_db'
  | 'sg_saiga'
  // DMRs & Snipers
  | 'dmr_mk14'
  | 'dmr_svd'
  | 'snp_awp'
  | 'snp_barrett'
  | 'snp_kar'
  // LMGs & Heavy
  | 'lmg_m249'
  | 'lmg_rpk'
  | 'lmg_minigun'
  // Sidearms & Specials
  | 'pistol_deagle'
  | 'pistol_glock'
  | 'pistol_usp'
  | 'pistol_57'
  | 'lnch_rpg';

export type WeaponArchetype =
  | 'carbine'
  | 'ak'
  | 'bullpup'
  | 'smg'
  | 'p90'
  | 'pump_shotgun'
  | 'mag_shotgun'
  | 'double_barrel'
  | 'dmr'
  | 'sniper'
  | 'lmg'
  | 'minigun'
  | 'railgun'
  | 'pistol'
  | 'revolver'
  | 'launcher';

export type AttachmentSlot = 'optic' | 'muzzle' | 'underbarrel' | 'magazine';

export type AttachmentId =
  | 'opt_iron'
  | 'opt_red_dot'
  | 'opt_holo'
  | 'opt_acog_4x'
  | 'opt_sniper_8x'
  | 'opt_thermal_12x'
  | 'muz_std'
  | 'muz_silencer'
  | 'muz_compensator'
  | 'muz_heavy_barrel'
  | 'ub_none'
  | 'ub_vert_grip'
  | 'ub_angled_grip'
  | 'ub_tac_laser'
  | 'mag_std'
  | 'mag_ext'
  | 'mag_fast';

export type EquippedAttachments = Record<AttachmentSlot, AttachmentId>;

export type ScopeOverlayMode = 'none' | 'acog' | 'sniper' | 'thermal';

export interface AttachmentDef {
  id: AttachmentId;
  slot: AttachmentSlot;
  name: string;
  shortName: string;
  price: number;
  description: string;
  statSummary: string;
  damageMult: number;
  rangeMult: number;
  recoilMult: number;
  spreadMult: number;
  magMult: number;
  reloadMult: number;
  drawMult: number;
  adsFovOverride?: number;
  scopeMode?: ScopeOverlayMode;
  isSuppressed?: boolean;
  hasLaser?: boolean;
}

export type War20WeaponCategory = 'AR' | 'SMG' | 'SHOTGUN' | 'SNIPER' | 'HEAVY' | 'SIDEARM';

export type War20SupportId = 'uav' | 'airstrike' | 'supply' | 'overdrive';
export type War20SquadOrder = 'advance' | 'follow' | 'hold';
export type War20SectorId = 'alpha' | 'bravo' | 'charlie';

export type GrenadeId = 'frag' | 'emp' | 'thermite';

export type EnemyTypeId =
  | 'drone'
  | 'interceptor'
  | 'gunship'
  | 'trooper'
  | 'stalker'
  | 'breacher'
  | 'sniper'
  | 'artillery'
  | 'heavy'
  | 'warden';

export type PickupKind = 'health' | 'shield' | 'ammo' | 'overdrive';

export type CrosshairStyle = 'tactical' | 'dot' | 'chevron' | 'circle';

export type EnemyAIState =
  | 'patrol'
  | 'alert'
  | 'engage'
  | 'flank'
  | 'retreat'
  | 'charge'
  | 'staggered'
  | 'dead';

export type KeybindAction =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'sprint'
  | 'slide'
  | 'dash'
  | 'fire'
  | 'ads'
  | 'reload'
  | 'grenade'
  | 'cycleGrenade'
  | 'interact'
  | 'inspect'
  | 'shop'
  | 'slot1'
  | 'slot2'
  | 'slot3'
  | 'slot4'
  | 'slot5'
  | 'pause';

export type KeybindsConfig = Record<KeybindAction, string>;

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  description: string;
  enemyHpMultiplier: number;
  enemyDamageMultiplier: number;
  enemySpeedMultiplier: number;
  enemyAccuracyMultiplier: number;
  spawnCountMultiplier: number;
  pickupHealMultiplier: number;
  scoreMultiplier: number;
  creditMultiplier: number;
}

export interface DuelDifficultyConfig {
  id: DuelDifficultyId;
  label: string;
  tagline: string;
  description: string;
  hpMultiplier: number;
  damageMultiplier: number;
  speedMultiplier: number;
  accuracyMultiplier: number;
  reactionSec: number;
  slideFrequency: number;
  dashFrequency: number;
  grenadeCooldownSec: number;
  weaponSwitchSkill: number;
  scoreMultiplier: number;
  creditMultiplier: number;
  accentHex: string;
}

export interface WeaponBallistics {
  damage: number;
  headshotMultiplier: number;
  pellets: number;
  fireRateRpm: number;
  automatic: boolean;
  range: number;
  falloffStart: number;
  falloffMinRatio: number;
  projectileSpeed: number;
  splashRadius: number;
  splashFalloff: number;
  pierceCount: number;
  chargeTime: number;
  shieldDamageMultiplier: number;
  spinUpTime: number;
}

export interface WeaponHandling {
  magazineSize: number;
  startingReserve: number;
  maxReserve: number;
  reloadTime: number;
  drawTime: number;
  hipSpread: number;
  adsSpread: number;
  moveSpreadPenalty: number;
  bloomPerShot: number;
  maxBloom: number;
  bloomRecoveryRate: number;
  recoilVertical: number;
  recoilHorizontal: number;
  recoilKickback: number;
  adsFov: number;
  moveSpeedMultiplier: number;
}

export interface WeaponVisualConfig {
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  muzzleColor: number;
  tracerColor: number;
  hipOffset: Vec3Tuple;
  adsOffset: Vec3Tuple;
  scale: number;
}

export interface WeaponDefinition {
  id: WeaponId;
  slot: number;
  archetype?: WeaponArchetype;
  name: string;
  code: string;
  category: string;
  description: string;
  fireModeLabel: string;
  ballistics: WeaponBallistics;
  handling: WeaponHandling;
  visual: WeaponVisualConfig;
  defaultAttachments?: EquippedAttachments;
}

export interface WeaponRuntimeState {
  id: WeaponId;
  magAmmo: number;
  reserveAmmo: number;
  unlocked: boolean;
}

export interface GrenadeDefinition {
  id: GrenadeId;
  name: string;
  code: string;
  description: string;
  fuseTime: number;
  detonateOnImpact: boolean;
  throwSpeed: number;
  upwardBoost: number;
  restitution: number;
  friction: number;
  radius: number;
  damage: number;
  shieldDamageMultiplier: number;
  slowDuration: number;
  burnDuration: number;
  burnDps: number;
  colorHex: number;
  accentHexStr: string;
}

export type WeaponUpgradeStat = 'damage' | 'capacity' | 'handling' | 'stability';

export interface WeaponUpgradeLevels {
  damage: number;
  capacity: number;
  handling: number;
  stability: number;
}

export type SuitUpgradeStat =
  | 'armorHp'
  | 'shieldCap'
  | 'slideThrusters'
  | 'dashCapacitor'
  | 'ordnanceBelt'
  | 'knifeMastery'
  | 'sprintAgility'
  | 'scavengerTech'
  | 'vampiricCore'
  | 'critOptics';

export interface SuitUpgradeLevels {
  armorHp: number;
  shieldCap: number;
  slideThrusters: number;
  dashCapacitor: number;
  ordnanceBelt: number;
  knifeMastery: number;
  sprintAgility: number;
  scavengerTech: number;
  vampiricCore: number;
  critOptics: number;
}

export interface UpgradeCatalogEntry {
  key: string;
  label: string;
  description: string;
  bonusPerLevelLabel: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
}

export interface EnemyArchetype {
  id: EnemyTypeId;
  name: string;
  role: string;
  threatLevel: 'Low' | 'Moderate' | 'High' | 'Severe' | 'Apex';
  description: string;
  weakpointHint: string;
  counterTactic: string;
  maxHp: number;
  maxShield: number;
  moveSpeed: number;
  strafeSpeed: number;
  preferredRangeMin: number;
  preferredRangeMax: number;
  detectionRange: number;
  fireCooldown: number;
  burstCount: number;
  burstInterval: number;
  projectileSpeed: number;
  projectileDamage: number;
  spreadAngle: number;
  scoreValue: number;
  creditReward: number;
  colliderRadius: number;
  colliderHeight: number;
  headHeightOffset: number;
  headRadius: number;
  hasFrontalShield: boolean;
  isFlying: boolean;
  hoverAltitude: number;
  isBoss: boolean;
  lobbedProjectile?: boolean;
  telegraphDuration: number;
  primaryColor: number;
  armorColor: number;
  visorColor: number;
}

export type ColliderMaterialType =
  | 'concrete'
  | 'steel'
  | 'wall'
  | 'crate'
  | 'pillar'
  | 'catwalk'
  | 'glass'
  | 'cryo'
  | 'obsidian';

export type ImpactSurfaceMaterial =
  | ColliderMaterialType
  | 'barrel'
  | 'shield'
  | 'enemy_armor'
  | 'enemy_crit';

export interface BoxColliderDef {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  materialType: ColliderMaterialType;
  walkableTop: boolean;
  castsShadow: boolean;
  trimColor?: number;
  facadeStyle?: 'glass_tower' | 'brick_shop' | 'concrete_civic' | 'house_stucco' | 'industrial' | 'wood_interior' | 'tile_interior' | 'plain';
}

export interface RampDef {
  id: string;
  x: number;
  yBottom: number;
  yTop: number;
  z: number;
  width: number;
  length: number;
  axis: 'x' | 'z';
  direction: 1 | -1;
  materialType: 'steel' | 'concrete' | 'obsidian';
}

export interface JumpPadDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
  boostForward: number;
  color: number;
}

export interface BarrelDef {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface PickupSpawnDef {
  id: string;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  respawnTime: number;
  amount: number;
}

export interface EnemySpawnPoint {
  id: string;
  x: number;
  y: number;
  z: number;
  tier: 'ground' | 'elevated' | 'air' | 'boss';
}

export interface LightAccentDef {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface WaveEntry {
  enemyType: EnemyTypeId;
  count: number;
  spawnDelay: number;
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  subtitle: string;
  entries: WaveEntry[];
  bonusScore: number;
}

export interface SectorDefinition {
  id: SectorId;
  name: string;
  location: string;
  environmentType: 'indoor' | 'atrium' | 'outdoor';
  description: string;
  tacticalSummary: string;
  arenaWidth: number;
  arenaDepth: number;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  ambientSkyColor: number;
  ambientGroundColor: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: Vec3Tuple;
  accentColorHex: string;
  playerSpawn: Vec3Tuple;
  playerYaw: number;
  colliders: BoxColliderDef[];
  ramps: RampDef[];
  jumpPads: JumpPadDef[];
  barrels: BarrelDef[];
  pickups: PickupSpawnDef[];
  enemySpawns: EnemySpawnPoint[];
  accentLights: LightAccentDef[];
  waves: WaveDefinition[];
}

export interface GameSettings {
  playerCallsign: string;
  mouseDpi: number;
  mouseSensitivity: number;
  adsSensitivityMultiplier: number;
  fov: number;
  invertY: boolean;
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  crosshairStyle: CrosshairStyle;
  crosshairColor: string;
  showMinimap: boolean;
  showFps: boolean;
  showSpeedometer: boolean;
  shadowsEnabled: boolean;
  weaponBobEnabled: boolean;
  keybinds: KeybindsConfig;
}

export interface KillFeedItem {
  id: number;
  killerName: string;
  killerTeam: 'player' | 'ally' | 'hostile' | 'environment';
  victimName: string;
  victimTeam: 'player' | 'ally' | 'hostile';
  weaponId: WeaponId;
  weaponName: string;
  sourceKind: 'weapon' | 'grenade' | 'barrel' | 'knife';
  grenadeId?: GrenadeId;
  enemyName: string;
  isHeadshot: boolean;
  isExplosive: boolean;
  isSlidingKill: boolean;
  isAirborneKill: boolean;
  creditsAwarded: number;
  timestamp: number;
}

export type StatusNotificationKind =
  | 'warning'
  | 'shield'
  | 'overdrive'
  | 'ordnance'
  | 'combat'
  | 'ammo';

export interface PlayerStatusNotification {
  id: number;
  kind: StatusNotificationKind;
  title: string;
  detail?: string;
  timestamp: number;
  ttlMs: number;
}

export interface DamageDirectionIndicator {
  id: number;
  angleRad: number;
  intensity: number;
  timestamp: number;
}

export interface FloatingDamageNumber {
  id: number;
  screenX: number;
  screenY: number;
  amount: number;
  isHeadshot: boolean;
  isShield: boolean;
  opacity: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'enemy' | 'ally' | 'boss' | 'pickup' | 'barrel' | 'grenade' | 'knife' | 'rival' | 'waypoint';
  color: string;
  isElevated: boolean;
}

export type ArenaModifierId =
  | 'standard'
  | 'hyperKinetic'
  | 'ordnanceSurplus'
  | 'glassCannon';

export interface ArenaModifierDef {
  id: ArenaModifierId;
  name: string;
  tagline: string;
  description: string;
  slideSpeedMult: number;
  gravityScale: number;
  extraGrenades: number;
  grenadeCooldownScale: number;
  headshotBonusMult: number;
  playerShieldScale: number;
  scoreMultiplier: number;
  creditMultiplier: number;
}

export interface WeaponMatchTelemetry {
  weaponId: WeaponId;
  shotsFired: number;
  shotsHit: number;
  kills: number;
  headshots: number;
  damageDealt: number;
}

export interface GrenadeMatchTelemetry {
  grenadeId: GrenadeId;
  thrown: number;
  hits: number;
  kills: number;
  damageDealt: number;
}

export interface MatchBreakdown {
  weaponTelemetry: WeaponMatchTelemetry[];
  grenadeTelemetry: GrenadeMatchTelemetry[];
  slideKills: number;
  airborneKills: number;
  grenadeKills: number;
  barrelKills: number;
  peakSpeedMps: number;
  slidesPerformed: number;
  dashesPerformed: number;
  waveSplitTimes: number[];
}

export interface MatchStats {
  sectorId: SectorId;
  mode: GameMode;
  difficulty: DifficultyId;
  duelDifficultyLabel?: string;
  modifierId: ArenaModifierId;
  score: number;
  creditsEarned: number;
  kills: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
  damageTaken: number;
  wavesCleared: number;
  totalWaves: number;
  bestStreak: number;
  elapsedSeconds: number;
  victory: boolean;
  duelSummary?: {
    rivalName: string;
    playerWins: number;
    rivalWins: number;
    roundsToWin: number;
    difficultyLabel?: string;
  };
  war20Summary?: {
    blueTickets: number;
    redTickets: number;
    blueKills: number;
    redKills: number;
    equippedWeaponId: WeaponId;
  };
  breakdown?: MatchBreakdown;
}

export interface WeaponMasteryEntry {
  kills: number;
  headshots: number;
  damage: number;
}

export type CommendationCategory =
  | 'mobility'
  | 'ordnance'
  | 'precision'
  | 'operations';

export interface CommendationDefinition {
  id: string;
  title: string;
  category: CommendationCategory;
  description: string;
  creditReward: number;
  target: number;
  unitLabel: string;
  evaluateProgress: (career: CareerRecord) => number;
}

export interface CareerRecord {
  credits: number;
  totalKills: number;
  totalHeadshots: number;
  totalGames: number;
  victories: number;
  slideKills: number;
  airborneKills: number;
  grenadeKills: number;
  barrelKills: number;
  peakSpeedRecord: number;
  bestStreakRecord: number;
  bestAccuracyRecord: number;
  nightmareVictories: number;
  bestScores: Record<SectorId, number>;
  bestSurvivalWave: number;
  claimedCommendations: string[];
  weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>;
  suitUpgrades: SuitUpgradeLevels;
  weaponMastery: Record<WeaponId, WeaponMasteryEntry>;
  unlockedWeapons: WeaponId[];
  selectedLoadoutGuns: [WeaponId, WeaponId, WeaponId];
  hotbarOrder: HotbarSlotItem[];
  unlockedAttachments: Partial<Record<WeaponId, AttachmentId[]>>;
  equippedAttachments: Partial<Record<WeaponId, EquippedAttachments>>;
}

export interface ActiveBossHud {
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
}

export interface RivalPersonaDef {
  id: RivalPersonaId;
  callsign: string;
  title: string;
  description: string;
  preferredWeapons: WeaponId[];
  agilityMult: number;
  accuracyMult: number;
  dashCooldown: number;
  armorColor: number;
  visorColor: number;
  accentHex: string;
}

export type DuelRoundPhase = 'intro' | 'fighting' | 'round_end' | 'match_end';

export interface DuelHudState {
  rivalName: string;
  rivalTitle: string;
  difficultyLabel: string;
  rivalWeaponId: WeaponId;
  rivalHp: number;
  rivalMaxHp: number;
  rivalShield: number;
  rivalMaxShield: number;
  rivalIsSliding: boolean;
  playerWins: number;
  rivalWins: number;
  roundsToWin: number;
  currentRound: number;
  roundPhase: DuelRoundPhase;
  roundCountdown: number;
  lastRoundWinner: 'player' | 'rival' | null;
}

export interface War20ShopWeaponItem {
  weaponId: WeaponId;
  category: War20WeaponCategory;
  price: number;
  roleBadge: string;
  tagline: string;
}

export interface War20SupportDef {
  id: War20SupportId;
  keyHint: string;
  name: string;
  price: number;
  description: string;
  accentHex: string;
}

export interface War20SectorStatus {
  id: War20SectorId;
  code: string;
  name: string;
  owner: 'blue' | 'red' | 'neutral';
  progress: number; // -100 (red) to +100 (blue)
  x: number;
  z: number;
}

export interface War20ContractStatus {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardCash: number;
}

export interface War20HudState {
  blueAlive: number;
  redAlive: number;
  blueTickets: number;
  redTickets: number;
  maxTickets: number;
  warCash: number;
  equippedWeaponId: WeaponId;
  shopOpen: boolean;
  playerRespawnTimer: number;
  blueKills: number;
  redKills: number;
  sectorObjectiveLabel: string;
  classCountsBlue: Record<War20ClassId, number>;
  classCountsRed: Record<War20ClassId, number>;
  sectors: War20SectorStatus[];
  activeContract: War20ContractStatus | null;
  squadOrder: War20SquadOrder;
  uavRemaining: number;
  airstrikeCooldown: number;
  isSuppressedWeapon: boolean;
}

export interface HotbarSlotHud {
  slotIndex: number;
  item: HotbarSlotItem;
  kind: ActiveHotbarKind;
  weaponId?: WeaponId;
  label: string;
  sublabel: string;
  ammoCount: number;
  maxAmmo: number;
  isActive: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  playerCallsign: string;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  stamina: number;
  moveSpeedMps: number;
  peakSpeedMps: number;
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownRatio: number;
  slideCooldownRatio: number;
  isSprinting: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  isAds: boolean;
  isReloading: boolean;
  isInspecting: boolean;
  reloadProgress: number;
  chargeProgress: number;
  spinUpProgress: number;
  overdriveRemaining: number;
  activeHotbarKind: ActiveHotbarKind;
  activeWeaponId: WeaponId;
  activeScopeMode: ScopeOverlayMode;
  activeOpticShortName: string;
  weapons: WeaponRuntimeState[];
  hotbarSlots: HotbarSlotHud[];
  activeGrenadeId: GrenadeId;
  grenadeCount: number;
  maxGrenades: number;
  grenadeRechargeRatio: number;
  isAimingGrenade: boolean;
  throwingKnifeCount: number;
  maxThrowingKnives: number;
  knifeCooldownRatio: number;
  currentSpreadPx: number;
  hitMarkerTimer: number;
  hitMarkerHeadshot: boolean;
  killMarkerTimer: number;
  damageFlashTimer: number;
  healFlashTimer: number;
  score: number;
  creditsEarned: number;
  combo: number;
  comboTimerRatio: number;
  waveNumber: number;
  totalWaves: number;
  waveTitle: string;
  enemiesRemaining: number;
  waveBannerText: string | null;
  waveBannerSubtext: string | null;
  calloutText: string | null;
  interactionPrompt: string | null;
  pointerLocked: boolean;
  fps: number;
  elapsedSeconds: number;
  kills: number;
  headshots: number;
  slideKills: number;
  accuracy: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  radarBlips: RadarBlip[];
  killFeed: KillFeedItem[];
  statusNotifications: PlayerStatusNotification[];
  damageIndicators: DamageDirectionIndicator[];
  floatingDamages: FloatingDamageNumber[];
  activeBoss: ActiveBossHud | null;
  duelState: DuelHudState | null;
  war20: War20HudState | null;
}

