export type GameScreen = 'menu' | 'campaign_hub' | 'playing' | 'paused' | 'victory' | 'gameover';

export type GameMode = 'campaign' | 'survival' | 'range' | 'duel' | 'open_world';

export type DifficultyId = 'operative' | 'veteran' | 'nightmare';

export type CampaignAct = 1 | 2 | 3;

export type OpenWorldRegionId =
  | 'harbor_docks'
  | 'midtown_strip'
  | 'downtown_core'
  | 'eastside_precinct'
  | 'hillcrest_heights'
  | 'industrial_yards';

export type StorySpeakerId =
  | 'nadia'
  | 'sal'
  | 'tariq'
  | 'dante'
  | 'mercer'
  | 'midas'
  | 'clerk'
  | 'police'
  | 'civilian'
  | 'player';

export type CityVehicleKind =
  | 'sedan'
  | 'sports'
  | 'taxi'
  | 'bus'
  | 'suv'
  | 'police';

export type CityNpcRole =
  | 'civilian'
  | 'clerk'
  | 'homeowner'
  | 'gang'
  | 'cop'
  | 'swat'
  | 'contact';

export type CityInteriorKind =
  | 'gun_shop'
  | 'petrol_mart'
  | 'safehouse'
  | 'diner_fence'
  | 'suburban_house'
  | 'pawn_shop'
  | 'cafe'
  | 'bank'
  | 'club'
  | 'chop_shop'
  | 'precinct'
  | 'warehouse'
  | 'tower_lobby';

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
  | 'revolver';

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
  | 'reload'
  | 'grenade'
  | 'cycleGrenade'
  | 'inspect'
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
  name: string;
  code: string;
  category: string;
  description: string;
  fireModeLabel: string;
  ballistics: WeaponBallistics;
  handling: WeaponHandling;
  visual: WeaponVisualConfig;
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
  | 'ordnanceBelt';

export interface SuitUpgradeLevels {
  armorHp: number;
  shieldCap: number;
  slideThrusters: number;
  dashCapacitor: number;
  ordnanceBelt: number;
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
  killerTeam: 'player' | 'hostile' | 'environment';
  victimName: string;
  victimTeam: 'player' | 'hostile';
  weaponId: WeaponId;
  weaponName: string;
  sourceKind: 'weapon' | 'grenade' | 'barrel' | 'vehicle';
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
  kind: 'enemy' | 'boss' | 'pickup' | 'barrel' | 'grenade' | 'mission' | 'waypoint' | 'vehicle' | 'rival' | 'police' | 'shop' | 'npc';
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
}

export interface ActiveBossHud {
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
}

export interface StoryCharacterProfile {
  id: StorySpeakerId;
  callsign: string;
  fullName: string;
  role: string;
  accentColor: string;
  voicePitch: number;
  voiceRate: number;
  voiceGenderHint?: 'female' | 'male';
  voiceVariant?: number;
}

export interface DialogueLine {
  id: string;
  speakerId: StorySpeakerId;
  speakerDisplayName?: string;
  text: string;
  durationSec: number;
  urgent?: boolean;
  speakerWorldPos?: Vec3Tuple;
  voicePitchOverride?: number;
  voiceRateOverride?: number;
}

export interface CutsceneKeyframe {
  pos: Vec3Tuple;
  lookAt: Vec3Tuple;
  fov?: number;
  duration: number;
}

export interface CutsceneScript {
  id: string;
  title: string;
  locationLabel: string;
  keyframes: CutsceneKeyframe[];
  dialogue: DialogueLine[];
}

export interface DialogueChoiceOption {
  id: string;
  label: string;
  description: string;
  tone: 'stealth' | 'negotiate' | 'aggressive';
  cashCost?: number;
  cashReward?: number;
  wantedDelta?: number;
  repDelta?: number;
  outcomeLine: DialogueLine;
  spawnHostiles?: boolean;
  advanceStage?: boolean;
  storyFlag?: string;
}

export interface ActiveChoicePrompt {
  id: string;
  title: string;
  speakerName: string;
  speakerRole: string;
  accentColor: string;
  promptText: string;
  options: DialogueChoiceOption[];
}

export interface ShopItemDef {
  id: string;
  name: string;
  category: 'weapon' | 'ammo' | 'armor' | 'health' | 'grenade';
  description: string;
  price: number;
  weaponId?: WeaponId;
  amount?: number;
}

export interface ActiveShopState {
  interiorId: string;
  shopName: string;
  keeperName: string;
  kind:
    | 'gun_shop'
    | 'petrol_mart'
    | 'diner_fence'
    | 'safehouse'
    | 'pawn_shop'
    | 'cafe'
    | 'chop_shop'
    | 'precinct'
    | 'club';
  canRob: boolean;
  alreadyRobbed: boolean;
  items: ShopItemDef[];
}

export interface DoorDef {
  id: string;
  hingeX: number;
  hingeY: number;
  hingeZ: number;
  width: number;
  height: number;
  thickness: number;
  closedYaw: number;
  openYawDelta: number;
  color: number;
  hasWindow?: boolean;
  interiorId: string;
}

export interface CityInteriorDef {
  id: string;
  name: string;
  subtitle: string;
  kind: CityInteriorKind;
  regionId: OpenWorldRegionId;
  center: Vec3Tuple;
  width: number;
  depth: number;
  height: number;
  door: DoorDef;
  keeperName?: string;
  keeperPos?: Vec3Tuple;
  registerPos?: Vec3Tuple;
  safePos?: Vec3Tuple;
  safeLootCash?: number;
  mapX: number;
  mapY: number;
  accentHex: string;
}

export interface FuelPumpDef {
  id: string;
  x: number;
  y: number;
  z: number;
}

export type MissionStageType =
  | 'travel_to'
  | 'eliminate_squad'
  | 'hack_terminal'
  | 'hold_zone'
  | 'intercept_convoy'
  | 'eliminate_hvt'
  | 'choice_encounter'
  | 'extract';

export interface MissionStageDef {
  id: string;
  title: string;
  instruction: string;
  type: MissionStageType;
  targetPos: Vec3Tuple;
  radius: number;
  holdSeconds?: number;
  choicePrompt?: ActiveChoicePrompt;
  enemies?: {
    type: EnemyTypeId;
    count: number;
    spread?: number;
    hvtName?: string;
  }[];
  commsOnStart?: DialogueLine[];
  commsOnComplete?: DialogueLine[];
}

export interface OpenWorldMissionDef {
  id: string;
  act: CampaignAct;
  order: number;
  kind: 'story' | 'side_contract' | 'outpost';
  title: string;
  codename: string;
  regionId: OpenWorldRegionId;
  giverId: StorySpeakerId;
  summary: string;
  purposeNote: string;
  estimatedMinutes: number;
  prereqMissionIds: string[];
  startBeaconPos: Vec3Tuple;
  rewardCredits: number;
  liberatesRegion?: boolean;
  introCutscene: CutsceneScript;
  outroCutscene: CutsceneScript;
  stages: MissionStageDef[];
}

export interface OpenWorldRegionDef {
  id: OpenWorldRegionId;
  name: string;
  subtitle: string;
  description: string;
  center: Vec3Tuple;
  radius: number;
  mapX: number;
  mapY: number;
  fastTravelPos: Vec3Tuple;
  accentHex: string;
  startsFriendly?: boolean;
}

export interface OpenWorldIntelDef {
  id: string;
  title: string;
  regionId: OpenWorldRegionId;
  loreText: string;
  pos: Vec3Tuple;
  creditReward: number;
}

export interface CampaignSaveSlot {
  slotId: 1 | 2 | 3;
  exists: boolean;
  callsign: string;
  updatedAt: number;
  playtimeSeconds: number;
  difficulty: DifficultyId;
  credits: number;
  streetRep: number;
  ownedWeapons: WeaponId[];
  storyFlags: Record<string, string>;
  robbedLocationIds: string[];
  playerPos: { x: number; y: number; z: number; yaw: number };
  completedMissionIds: string[];
  liberatedRegions: OpenWorldRegionId[];
  unlockedFastTravelRegions: OpenWorldRegionId[];
  collectedIntelIds: string[];
  activeMissionId: string | null;
  activeStageIndex: number;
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

export type ActiveInteractionType =
  | 'vehicle'
  | 'mission_beacon'
  | 'intel'
  | 'hack_terminal'
  | 'door'
  | 'shop'
  | 'fuel_pump'
  | 'safe'
  | 'atm'
  | 'vending'
  | 'npc';

export type DuelRoundPhase = 'intro' | 'fighting' | 'round_end' | 'match_end';

export interface DuelHudState {
  rivalName: string;
  rivalTitle: string;
  rivalWeaponId: WeaponId;
  rivalHp: number;
  rivalMaxHp: number;
  rivalShield: number;
  rivalMaxShield: number;
  playerWins: number;
  rivalWins: number;
  roundsToWin: number;
  currentRound: number;
  roundPhase: DuelRoundPhase;
  roundCountdown: number;
  lastRoundWinner: 'player' | 'rival' | null;
}

export interface ActiveDialogueHud {
  speakerId: StorySpeakerId;
  callsign: string;
  role: string;
  accentColor: string;
  text: string;
}

export interface SpeechBubbleHud {
  speakerName: string;
  text: string;
  accentColor: string;
  screenX: number;
  screenY: number;
  inFront: boolean;
}

export interface WantedHudState {
  stars: number; // 0..5
  policeMode: 'none' | 'arresting' | 'lethal' | 'searching';
  arrestProgress: number; // 0..1
  searchTimerRatio: number; // 0..1
}

export interface ActiveCutsceneHud {
  title: string;
  locationLabel: string;
  progress: number;
  dialogue: ActiveDialogueHud | null;
}

export interface ScreenWaypointHud {
  label: string;
  sublabel?: string;
  screenX: number;
  screenY: number;
  distanceM: number;
  color: string;
  inFront: boolean;
}

export interface OpenWorldHudState {
  regionName: string;
  isFriendlyZone: boolean;
  cash: number;
  streetRep: number;
  wanted: WantedHudState;
  activeMissionId: string | null;
  activeMissionTitle: string | null;
  activeMissionKind: 'story' | 'side_contract' | 'outpost' | null;
  stageTitle: string | null;
  stageInstruction: string | null;
  stageProgressRatio: number | null;
  stageProgressLabel: string | null;
  waypointLabel: string | null;
  waypointDistanceM: number | null;
  inVehicle: boolean;
  vehicleLabel: string | null;
  vehicleKind: CityVehicleKind | null;
  vehicleSpeedKph: number;
  vehicleBoostRatio: number;
  vehicleFuelRatio: number;
  completedMissionsCount: number;
  totalStoryMissionsCount: number;
  liberatedRegionsCount: number;
  collectedIntelCount: number;
  totalIntelCount: number;
  screenMarkers: ScreenWaypointHud[];
  speechBubble: SpeechBubbleHud | null;
  activeChoice: ActiveChoicePrompt | null;
  activeShop: ActiveShopState | null;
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
  activeWeaponId: WeaponId;
  weapons: WeaponRuntimeState[];
  activeGrenadeId: GrenadeId;
  grenadeCount: number;
  maxGrenades: number;
  grenadeRechargeRatio: number;
  isAimingGrenade: boolean;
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
  openWorld: OpenWorldHudState | null;
  activeDialogue: ActiveDialogueHud | null;
  cutscene: ActiveCutsceneHud | null;
}

