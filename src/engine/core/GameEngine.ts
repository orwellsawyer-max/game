import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CombatTracker } from '../analytics/CombatTracker';
import { SoundEngine } from '../audio/SoundEngine';
import { DUEL_DIFFICULTIES, RIVAL_PERSONAS } from '../data/duelRivals';
import { ENEMY_ARCHETYPES, ENEMY_ORDER } from '../data/enemies';
import { generateEndlessWave, SECTORS } from '../data/levels';
import {
  getWar20TerrainHeight,
  WAR20_BLUE_FOB,
  WAR20_SECTOR,
  WAR20_SECTORS,
} from '../data/war20Map';
import {
  ALL_WEAPON_ORDER,
  ARENA_MODIFIERS,
  DEFAULT_HOTBAR_ORDER,
  DIFFICULTIES,
  getDefaultAttachmentsForWeapon,
  getEffectiveSuitStats,
  getEffectiveWeaponStats,
  getWeaponArchetype,
  GRENADE_ORDER,
  GRENADES,
  WAR20_SUPPORT_CALLINS,
  WEAPON_ORDER,
  WEAPONS,
} from '../data/weapons';
import { DecalSystem } from '../graphics/DecalSystem';
import { EnemyModelFactory } from '../graphics/EnemyModels';
import { BuiltEnvironment, EnvironmentBuilder } from '../graphics/EnvironmentBuilder';
import { ShellAndDebrisPool } from '../graphics/ShellAndDebrisPool';
import { ProceduralTextureSet, TextureFactory } from '../graphics/TextureFactory';
import { War20Builder } from '../graphics/War20Builder';
import {
  createThrowingKnifeMesh,
  WeaponViewmodelController,
} from '../graphics/WeaponModels';
import { CollisionSystem } from '../physics/CollisionSystem';
import { GrenadeSystem } from '../physics/GrenadeSystem';
import {
  ActiveHotbarKind,
  ArenaModifierDef,
  ArenaModifierId,
  CareerRecord,
  DamageDirectionIndicator,
  DifficultyConfig,
  DifficultyId,
  DuelDifficultyConfig,
  DuelDifficultyId,
  DuelHudState,
  EnemyTypeId,
  EquippedAttachments,
  FloatingDamageNumber,
  GameMode,
  GameSettings,
  GrenadeId,
  HotbarSlotItem,
  HudSnapshot,
  KillFeedItem,
  MatchStats,
  PlayerStatusNotification,
  RadarBlip,
  RivalPersonaId,
  SectorDefinition,
  SectorId,
  StatusNotificationKind,
  SuitUpgradeLevels,
  War20ContractStatus,
  War20HudState,
  War20SquadOrder,
  War20SupportId,
  WeaponId,
  WeaponRuntimeState,
  WeaponUpgradeLevels,
} from '../types';
import { EnemyEntity, EnemyManager } from './EnemyAI';
import { ParticleSystem } from './ParticleSystem';
import { RivalDuelController } from './RivalDuelController';
import { War20Bot, War20Controller } from './War20Controller';

interface PlayerProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  splashRadius: number;
  splashFalloff: number;
  shieldDamageMultiplier: number;
  colorHex: number;
  life: number;
  weaponId: WeaponId;
}

interface EnemyProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  life: number;
  sourceX: number;
  sourceZ: number;
  gravity?: number;
  splashRadius?: number;
  colorHex?: number;
}

interface FloatingDamageInternal {
  id: number;
  worldPos: THREE.Vector3;
  amount: number;
  isHeadshot: boolean;
  isShield: boolean;
  life: number;
  maxLife: number;
}

interface PendingSpawn {
  enemyType: EnemyTypeId;
  delay: number;
}

interface ThrownKnifeProjectile {
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
}

interface StuckKnifePickup {
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  position: THREE.Vector3;
  age: number;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCrosshairFrame?: (frame: {
    spreadPx: number;
    adsBlend: number;
    isCrouching: boolean;
    isSliding: boolean;
    isGrounded: boolean;
    isMoving: boolean;
  }) => void;
  onPauseRequested: () => void;
  onMatchEnd: (stats: MatchStats) => void;
  onCreditDelta?: (delta: number) => void;
  onWar20CashChange?: (newCash: number) => void;
  onWar20ShopToggle?: () => void;
  onWar20WeaponUnlocked?: (weaponId: WeaponId) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

const STAND_EYE_HEIGHT = 1.68;
const CROUCH_EYE_HEIGHT = 1.02;
const SLIDE_EYE_HEIGHT = 0.88;
const PLAYER_RADIUS = 0.48;
const PLAYER_HEIGHT = 1.85;
const SLIDE_COOLDOWN_SEC = 0.65;

export class GameEngine {
  private mountEl: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private sound: SoundEngine;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private textureFactory!: TextureFactory;
  private weaponController!: WeaponViewmodelController;
  private enemyModelFactory!: EnemyModelFactory;
  private particleSystem!: ParticleSystem;
  private grenadeSystem!: GrenadeSystem;
  private decalSystem!: DecalSystem;
  private shellPool!: ShellAndDebrisPool;
  private combatTracker = new CombatTracker();
  private envTexture: THREE.Texture | null = null;

  private builtEnv: BuiltEnvironment | null = null;
  private collision: CollisionSystem | null = null;
  private enemyManager: EnemyManager | null = null;

  // 1v1 Adaptive AI Rival Duel State (5 Difficulties)
  private rivalDuel: RivalDuelController | null = null;
  private duelDifficulty: DuelDifficultyConfig = DUEL_DIFFICULTIES.veteran;
  private duelRivalId: RivalPersonaId = 'kraken';
  private duelRoundsToWin = 4;
  private duelPlayerScore = 0;
  private duelRivalScore = 0;
  private duelRoundNumber = 1;
  private duelPhase: 'intro' | 'fighting' | 'round_end' | 'match_end' = 'intro';
  private duelPhaseTimer = 0;
  private duelLastWinner: 'player' | 'rival' | null = null;
  private playerEmpSlowTimer = 0;

  // 20v20 Combined Arms Battle State (Alpine Valley 1000x1000m)
  private war20Controller: War20Controller | null = null;
  private war20Cash = 500;
  private war20RespawnTimer = 0;
  private war20ShopOpen = false;
  private war20BlueAlive = 20;
  private war20RedAlive = 20;
  private war20Attachments: Partial<Record<WeaponId, EquippedAttachments>> = {};
  private war20SquadOrder: War20SquadOrder = 'advance';
  private war20UavRemaining = 0;
  private war20AirstrikeCooldown = 0;
  private war20AirstrikeVolley: Array<{ delay: number; x: number; z: number }> = [];
  private war20Contract: War20ContractStatus | null = null;
  private war20ContractPoolIdx = 0;
  private war20SunLight: THREE.DirectionalLight | null = null;
  private war20HemiLight: THREE.HemisphereLight | null = null;
  private war20AmbientLight: THREE.AmbientLight | null = null;

  // Normal Mode Loadout, Rearrangeable Hotbar & Combat Knife (Strict 3 Knives, Normal Mode Only)
  private normalSelectedGuns: [WeaponId, WeaponId, WeaponId] = ['carbine', 'shotgun', 'railgun'];
  private normalAttachments: Partial<Record<WeaponId, EquippedAttachments>> = {};
  private hotbarOrder: HotbarSlotItem[] = [...DEFAULT_HOTBAR_ORDER];
  private activeHotbarKind: ActiveHotbarKind = 'weapon';
  private throwingKnifeCount = 3;
  private readonly maxThrowingKnives = 3;
  private knifeMeleeCooldown = 0;
  private thrownKnives: ThrownKnifeProjectile[] = [];
  private stuckKnives: StuckKnifePickup[] = [];

  private sector!: SectorDefinition;
  private difficulty!: DifficultyConfig;
  private modifier: ArenaModifierDef = ARENA_MODIFIERS.standard;
  private mode: GameMode = 'campaign';
  private settings: GameSettings;
  private weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>;
  private suitUpgrades: SuitUpgradeLevels;

  // Loop & Pacing
  private running = false;
  private paused = false;
  private disposed = false;
  private frameId = 0;
  private lastTimeMs = 0;
  private elapsedSeconds = 0;
  private fpsAccumulator = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private hudEmitTimer = 0;

  // Player Physics, Stance & Hypershot Slide State
  private playerPos = new THREE.Vector3(0, 0, 20);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private yaw = 0;
  private pitch = 0;
  private currentEyeHeight = STAND_EYE_HEIGHT;
  private visualStepOffsetY = 0;
  private cameraLandDip = 0;
  private cameraLandDipVel = 0;
  private isGrounded = true;
  private wasGrounded = true;
  private coyoteTimer = 0;
  private isCrouching = false;
  private isSliding = false;
  private slideTimer = 0;
  private slideMaxDuration = 0.65;
  private slideCooldownTimer = 0;
  private slideBufferTimer = 0;
  private slideSparkTimer = 0;
  private isAirMomentumBoosted = false;
  private slideDir = new THREE.Vector3();
  private dashCharges = 2;
  private maxDashCharges = 2;
  private dashCooldown = 3.2;
  private dashRechargeTimer = 0;
  private dashImpulseTimer = 0;
  private dashDir = new THREE.Vector3();
  private stamina = 100;
  private footstepDist = 0;
  private cameraRoll = 0;

  // Combat & Health
  private health = 100;
  private maxHealth = 100;
  private shield = 100;
  private maxShield = 100;
  private shieldRegenRate = 16;
  private shieldRegenDelay = 4.5;
  private timeSinceLastDamage = 10;
  private overdriveRemaining = 0;

  // Grenades & Ordnance Belt
  private activeGrenadeId: GrenadeId = 'frag';
  private grenadeCount = 2;
  private maxGrenades = 2;
  private grenadeRechargeTime = 11;
  private grenadeRechargeTimer = 0;
  private isAimingGrenade = false;
  private isGrenadeEquipped = false;
  private grenadeRecoverTimer = 0;

  // Weapons
  private weaponStates: Map<WeaponId, WeaponRuntimeState> = new Map();
  private activeWeaponId: WeaponId = 'carbine';
  private fireCooldown = 0;
  private drawTimer = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadTotal = 1.5;
  private isInspecting = false;
  private inspectTimer = 0;
  private railChargeTimer = 0;
  private spinUpTimer = 0;
  private currentBloom = 0;
  private smoothedCrosshairSpreadPx = 11;
  private crosshairFireImpulse = 0;
  private crosshairAdsBlend = 0;
  private recoilPitchOffset = 0;
  private recoilYawOffset = 0;
  private adsHeld = false;
  private isAds = false;
  private fireHeld = false;
  private semiTriggerConsumed = false;

  // Projectiles
  private playerProjectiles: PlayerProjectile[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private projGeo!: THREE.SphereGeometry;
  private projMatCache = new Map<number, THREE.MeshBasicMaterial>();

  // Waves & Match Stats
  private waveNumber = 1;
  private totalWaves = 4;
  private waveTitle = '';
  private waveBannerTimer = 0;
  private waveBannerText: string | null = null;
  private waveBannerSubtext: string | null = null;
  private calloutTimer = 0;
  private calloutText: string | null = null;
  private pendingSpawns: PendingSpawn[] = [];
  private betweenWaveTimer = 0;
  private score = 0;
  private creditsEarned = 0;
  private combo = 0;
  private comboTimer = 0;
  private kills = 0;
  private headshots = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private damageDealt = 0;
  private damageTaken = 0;
  private currentStreak = 0;
  private bestStreak = 0;
  private matchEnded = false;

  // HUD Feedback Timers
  private hitMarkerTimer = 0;
  private hitMarkerHeadshot = false;
  private killMarkerTimer = 0;
  private damageFlashTimer = 0;
  private healFlashTimer = 0;
  private killFeed: KillFeedItem[] = [];
  private statusNotifications: PlayerStatusNotification[] = [];
  private statusCooldowns: Map<string, number> = new Map();
  private wasShieldDepleted = false;
  private wasLowHealthNotified = false;
  private hadOverdriveActive = false;
  private damageIndicators: DamageDirectionIndicator[] = [];
  private floatingDamages: FloatingDamageInternal[] = [];
  private nextEventId = 1;

  // Input State
  private keys: Record<string, boolean> = {};
  private pointerLocked = false;
  private pointerLockSettleEvents = 0;
  private dragLooking = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Pre-allocated Scratch Vectors
  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _rayOrigin = new THREE.Vector3();
  private _rayDir = new THREE.Vector3();
  private _muzzlePos = new THREE.Vector3();
  private _projVec = new THREE.Vector3();
  private _tmpCenter = new THREE.Vector3();
  private _tmpHeadCenter = new THREE.Vector3();
  private _tmpBodyCenter = new THREE.Vector3();
  private _tmpEyePos = new THREE.Vector3();
  private _tmpPushDir = new THREE.Vector3();
  private _tmpPosA = new THREE.Vector3();
  private _upAxis = new THREE.Vector3(0, 1, 0);
  private _camQuat = new THREE.Quaternion();
  private _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    mountEl: HTMLElement,
    sound: SoundEngine,
    settings: GameSettings,
    career: CareerRecord,
    callbacks: GameEngineCallbacks,
  ) {
    this.mountEl = mountEl;
    this.sound = sound;
    this.settings = { ...settings, keybinds: { ...settings.keybinds } };
    this.weaponUpgrades = career.weaponUpgrades;
    this.suitUpgrades = career.suitUpgrades;
    this.normalSelectedGuns = [...(career.selectedLoadoutGuns ?? ['carbine', 'shotgun', 'railgun'])];
    this.hotbarOrder = [...(career.hotbarOrder ?? DEFAULT_HOTBAR_ORDER)];
    this.normalAttachments = { ...(career.equippedAttachments ?? {}) };
    this.callbacks = callbacks;
    this.isSoftwareGl = GameEngine.detectSoftwareWebGL();

    this.initRendererAndScene();
    this.bindEvents();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initRendererAndScene(): void {
    const width = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.mountEl.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.48;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, width / height, 0.08, 320);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const cameraFill = new THREE.PointLight(0xffffff, 0.45, 22, 1.2);
    cameraFill.position.set(0, 0, 0.2);
    this.camera.add(cameraFill);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textureFactory = new TextureFactory(maxAniso);
    this.textures = this.textureFactory.createAll();

    this.weaponController = new WeaponViewmodelController();
    this.weaponController.applyWeaponUpgrades(this.weaponUpgrades);
    this.camera.add(this.weaponController.container);

    this.enemyModelFactory = new EnemyModelFactory(this.textures.contactShadowMap);
    this.particleSystem = new ParticleSystem(this.scene);
    this.grenadeSystem = new GrenadeSystem(this.scene);
    this.decalSystem = new DecalSystem(this.scene);
    this.shellPool = new ShellAndDebrisPool(this.scene);
    this.projGeo = new THREE.SphereGeometry(0.18, 8, 6);
  }

  private getProjMat(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.projMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.projMatCache.set(colorHex, mat);
    }
    return mat;
  }

  public updateCareerUpgrades(
    weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>,
    suitUpgrades: SuitUpgradeLevels,
  ): void {
    const prevSuit = getEffectiveSuitStats(this.suitUpgrades);
    this.weaponUpgrades = weaponUpgrades;
    this.suitUpgrades = suitUpgrades;
    this.weaponController.applyWeaponUpgrades(weaponUpgrades);
    const nextSuit = getEffectiveSuitStats(suitUpgrades);

    if (this.running && !this.matchEnded) {
      const hpDiff = Math.max(0, nextSuit.maxHealth - prevSuit.maxHealth);
      const shieldDiff = Math.max(0, Math.round((nextSuit.maxShield - prevSuit.maxShield) * this.modifier.playerShieldScale));
      this.maxHealth = nextSuit.maxHealth;
      this.health = Math.min(this.maxHealth, this.health + hpDiff);
      this.maxShield = Math.round(nextSuit.maxShield * this.modifier.playerShieldScale);
      this.shield = Math.min(this.maxShield, this.shield + shieldDiff);
      this.shieldRegenRate = nextSuit.shieldRegenRate;
      this.shieldRegenDelay = nextSuit.shieldRegenDelay;

      if (nextSuit.maxDashCharges > this.maxDashCharges) {
        this.dashCharges += nextSuit.maxDashCharges - this.maxDashCharges;
      }
      this.maxDashCharges = nextSuit.maxDashCharges;
      this.dashCooldown = nextSuit.dashCooldown;

      const targetMaxGren = nextSuit.maxGrenades + this.modifier.extraGrenades;
      if (targetMaxGren > this.maxGrenades) {
        this.grenadeCount += targetMaxGren - this.maxGrenades;
      }
      this.maxGrenades = targetMaxGren;
      this.grenadeRechargeTime = nextSuit.grenadeRechargeTime * this.modifier.grenadeCooldownScale;

      // Top up reserve headroom for upgraded capacity tiers
      for (const id of ALL_WEAPON_ORDER) {
        const eff = getEffectiveWeaponStats(WEAPONS[id], this.weaponUpgrades[id]);
        const st = this.weaponStates.get(id);
        if (st && eff.maxReserve > st.reserveAmmo) {
          const bonus = Math.round(eff.magazineSize * 0.5);
          st.reserveAmmo = Math.min(eff.maxReserve, st.reserveAmmo + bonus);
        }
      }
      this.emitHudSnapshot();
    }
  }

  public startMatch(
    sectorId: SectorId,
    mode: GameMode,
    difficultyId: DifficultyId,
    modifierId: ArenaModifierId = 'standard',
    loadout?: {
      guns: [WeaponId, WeaponId, WeaponId];
      hotbarOrder: HotbarSlotItem[];
      attachments: Partial<Record<WeaponId, EquippedAttachments>>;
    },
  ): void {
    this.clearCurrentMatch();

    this.camera.far = 320;
    this.camera.updateProjectionMatrix();

    this.sector = SECTORS[sectorId];
    this.mode = mode;
    this.difficulty = DIFFICULTIES[difficultyId];
    this.modifier = ARENA_MODIFIERS[modifierId] ?? ARENA_MODIFIERS.standard;
    this.war20Attachments = {};
    if (loadout) {
      this.normalSelectedGuns = [...loadout.guns];
      this.hotbarOrder = loadout.hotbarOrder.length === 5 ? [...loadout.hotbarOrder] : [...DEFAULT_HOTBAR_ORDER];
      this.normalAttachments = { ...loadout.attachments };
    }
    this.combatTracker.reset();

    this.scene.background = new THREE.Color(this.sector.skyColor);
    this.scene.fog = new THREE.FogExp2(this.sector.fogColor, this.sector.fogDensity);

    const builder = new EnvironmentBuilder(this.textures);
    const shadows = !this.isSoftwareGl && this.settings.shadowsEnabled;
    this.builtEnv = builder.build(this.sector, shadows);
    this.scene.add(this.builtEnv.root);

    this.collision = new CollisionSystem(this.sector);
    this.grenadeSystem.setCollision(this.collision);
    this.enemyManager = new EnemyManager(
      this.scene,
      this.enemyModelFactory,
      this.collision,
      this.difficulty,
    );

    if (!this.isSoftwareGl) {
      // Pre-warm shaders for articulated enemy rigs, shields, plumes, and projectiles
      const warmupBreacher = this.enemyModelFactory.createEnemyRig('breacher');
      const warmupGunship = this.enemyModelFactory.createEnemyRig('gunship');
      const warmupProj = new THREE.Mesh(this.projGeo, this.getProjMat(0xf59e0b));
      this.scene.add(warmupBreacher.root, warmupGunship.root, warmupProj);
      this.renderer.compile(this.scene, this.camera);
      this.scene.remove(warmupBreacher.root, warmupGunship.root, warmupProj);
      this.enemyModelFactory.disposeRig(warmupBreacher);
      this.enemyModelFactory.disposeRig(warmupGunship);
    }

    const suit = getEffectiveSuitStats(this.suitUpgrades);

    this.playerPos.set(
      this.sector.playerSpawn.x,
      this.sector.playerSpawn.y,
      this.sector.playerSpawn.z,
    );
    this.playerVel.set(0, 0, 0);
    this.yaw = this.sector.playerYaw;
    this.pitch = 0;
    this.currentEyeHeight = STAND_EYE_HEIGHT;
    this.visualStepOffsetY = 0;
    this.cameraLandDip = 0;
    this.cameraLandDipVel = 0;
    this.isGrounded = true;
    this.wasGrounded = true;
    this.isCrouching = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideCooldownTimer = 0;
    this.slideBufferTimer = 0;
    this.isAirMomentumBoosted = false;

    this.maxDashCharges = suit.maxDashCharges;
    this.dashCharges = suit.maxDashCharges;
    this.dashCooldown = suit.dashCooldown;
    this.dashRechargeTimer = 0;
    this.stamina = 100;

    this.maxHealth = suit.maxHealth;
    this.health = suit.maxHealth;
    this.maxShield = Math.round(suit.maxShield * this.modifier.playerShieldScale);
    this.shield = this.maxShield;
    this.shieldRegenRate = suit.shieldRegenRate;
    this.shieldRegenDelay = suit.shieldRegenDelay;
    this.timeSinceLastDamage = 10;
    this.overdriveRemaining = 0;

    this.maxGrenades = suit.maxGrenades + this.modifier.extraGrenades;
    this.grenadeCount = this.maxGrenades;
    this.grenadeRechargeTime = suit.grenadeRechargeTime * this.modifier.grenadeCooldownScale;
    this.grenadeRechargeTimer = 0;
    this.isAimingGrenade = false;
    this.isGrenadeEquipped = false;
    this.grenadeRecoverTimer = 0;
    this.calloutText = null;
    this.calloutTimer = 0;

    this.resetPlayerLoadoutAndVitals();

    this.score = 0;
    this.creditsEarned = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.currentStreak = 0;
    this.bestStreak = 0;
    this.elapsedSeconds = 0;
    this.matchEnded = false;

    this.killFeed = [];
    this.statusNotifications = [];
    this.statusCooldowns.clear();
    this.wasShieldDepleted = false;
    this.wasLowHealthNotified = false;
    this.hadOverdriveActive = false;
    this.damageIndicators = [];
    this.floatingDamages = [];
    this.pendingSpawns = [];

    this.totalWaves = mode === 'campaign' ? this.sector.waves.length : 99;
    this.waveNumber = 1;

    if (mode === 'range') {
      this.waveTitle = 'Live Ballistics Range';
      this.spawnTrainingRangeSquad();
      this.showWaveBanner(
        'Training Range',
        '3 Loadout Guns, Grenades & 3 Throwing Knives Ready',
      );
    } else {
      this.startWave(1);
    }

    this.sound.init();
    this.sound.startAmbient();

    this.running = true;
    this.paused = false;
    this.lastTimeMs = performance.now();
    this.emitHudSnapshot();
    this.startLoop();
  }

  private clearCurrentMatch(): void {
    this.stopLoop();
    this.war20RespawnTimer = 0;
    this.war20ShopOpen = false;
    this.playerEmpSlowTimer = 0;
    this.weaponController.container.visible = true;

    if (this.war20SunLight) {
      this.scene.remove(this.war20SunLight);
      this.war20SunLight = null;
    }
    if (this.war20HemiLight) {
      this.scene.remove(this.war20HemiLight);
      this.war20HemiLight = null;
    }
    if (this.war20AmbientLight) {
      this.scene.remove(this.war20AmbientLight);
      this.war20AmbientLight = null;
    }

    for (const tk of this.thrownKnives) this.scene.remove(tk.mesh);
    this.thrownKnives = [];
    for (const sk of this.stuckKnives) this.scene.remove(sk.mesh);
    this.stuckKnives = [];

    if (this.war20Controller) {
      this.war20Controller.dispose();
      this.war20Controller = null;
    }

    if (this.rivalDuel) {
      this.rivalDuel.dispose(this.scene);
      this.rivalDuel = null;
    }

    this.particleSystem?.clear();
    this.grenadeSystem?.clear();
    this.grenadeSystem?.setCollision(null);
    this.decalSystem?.clear();
    this.shellPool?.clear();
    this.enemyManager?.clear();
    this.enemyManager = null;

    for (const p of this.playerProjectiles) {
      this.scene.remove(p.mesh);
    }
    this.playerProjectiles = [];

    for (const ep of this.enemyProjectiles) {
      this.scene.remove(ep.mesh);
    }
    this.enemyProjectiles = [];

    if (this.builtEnv) {
      this.scene.remove(this.builtEnv.root);
      this.builtEnv.dispose();
      this.builtEnv = null;
    }
  }

  public setPaused(pause: boolean): void {
    this.paused = pause;
    if (pause) {
      this.fireHeld = false;
      this.adsHeld = false;
      this.isAds = false;
      this.isAimingGrenade = false;
      this.grenadeSystem?.updateAimPreview(
        false,
        this.playerPos,
        this._fwd,
        this.playerVel,
        this.activeGrenadeId,
      );
      this.keys = {};
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      this.lastTimeMs = performance.now();
      if (!this.running && !this.disposed) {
        this.running = true;
        this.startLoop();
      }
    }
  }

  public requestPointerLock(): void {
    if (this.paused || this.matchEnded || this.war20ShopOpen) return;
    this.sound.init();
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // fallback drag/arrow look remains active
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next, keybinds: { ...next.keybinds } };
    this.sound.setVolumes(next.masterVolume, next.sfxVolume, next.ambientVolume);
    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.shadowsEnabled;
  }

  private startLoop(): void {
    this.stopLoop();
    const tick = () => {
      if (this.disposed || !this.running) return;

      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.fpsAccumulator += rawDt;
      this.fpsFrames++;
      if (this.fpsAccumulator >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccumulator);
        this.fpsAccumulator = 0;
        this.fpsFrames = 0;
      }

      if (!this.paused && !this.matchEnded) {
        this.stepSimulation(dt);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || !this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stopLoop(): void {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsedSeconds += dt;
    if (this.playerEmpSlowTimer > 0) {
      this.playerEmpSlowTimer = Math.max(0, this.playerEmpSlowTimer - dt);
    }

    if (this.war20ShopOpen) {
      this.builtEnv?.updateAnimatedProps(this.elapsedSeconds, dt);
      if (this.mode === 'war20') {
        this.updateWar20Mode(dt);
      }
      this.particleSystem.update(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) {
        this.hudEmitTimer = 0;
        this.emitHudSnapshot();
      }
      return;
    }

    const arrowLookSpeed = 2.1;
    if (this.keys['ArrowLeft']) this.yaw += arrowLookSpeed * dt;
    if (this.keys['ArrowRight']) this.yaw -= arrowLookSpeed * dt;
    if (this.keys['ArrowUp']) {
      this.pitch = THREE.MathUtils.clamp(this.pitch + arrowLookSpeed * 0.7 * dt, -1.45, 1.45);
    }
    if (this.keys['ArrowDown']) {
      this.pitch = THREE.MathUtils.clamp(this.pitch - arrowLookSpeed * 0.7 * dt, -1.45, 1.45);
    }

    if (this.mode === 'war20' && this.war20RespawnTimer > 0) {
      this.war20RespawnTimer -= dt;
      this.weaponController.container.visible = false;
      this.fireHeld = false;
      this.adsHeld = false;
      this.isAds = false;
      if (this.war20RespawnTimer <= 0) {
        this.respawnPlayerAtWar20Fob();
      }
    } else {
      this.weaponController.container.visible = true;
      const moveSubSteps = dt > 0.0085 ? Math.min(4, Math.ceil(dt * 120)) : 1;
      const moveSubDt = dt / moveSubSteps;
      for (let s = 0; s < moveSubSteps; s++) {
        this.updatePlayerMovement(moveSubDt);
      }
      this.updateWeapons(dt);
      this.updateGrenadesAndPreview(dt);
    }

    this.updateKnives(dt);
    this.updatePlayerRecoveryAndTimers(dt);
    this.updateProjectiles(dt);
    this.updateEnvironmentInteractiveProps(dt);
    this.builtEnv?.updateAnimatedProps(this.elapsedSeconds, dt);

    if (this.mode === 'duel') {
      this.updateDuelMode(dt);
    } else if (this.mode === 'war20') {
      this.updateWar20Mode(dt);
    } else {
      this.updateWavesAndEnemies(dt);
    }

    this.particleSystem.update(dt);
    this.decalSystem.update(dt);
    this.shellPool.update(dt);
    this.updateCameraTransform(dt);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.combatTracker.sampleSpeed(horizSpeed);
    this.updateDynamicCrosshair(dt, horizSpeed);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private updateDynamicCrosshair(dt: number, horizSpeed: number): void {
    const def = WEAPONS[this.activeWeaponId];
    const eff = this.getActiveStats(this.activeWeaponId);
    const kb = this.settings.keybinds;

    const adsTarget =
      this.isAds && !this.isReloading && !this.isAimingGrenade ? 1 : 0;
    this.crosshairAdsBlend = THREE.MathUtils.damp(this.crosshairAdsBlend, adsTarget, 16, dt);
    this.crosshairFireImpulse = THREE.MathUtils.damp(this.crosshairFireImpulse, 0, 14, dt);

    const isSprinting =
      this.isActionHeld(kb.sprint) &&
      this.isActionHeld(kb.moveForward) &&
      !this.isAds &&
      !this.isCrouching &&
      !this.isSliding;

    const baseSpread = THREE.MathUtils.lerp(
      def.handling.hipSpread,
      def.handling.adsSpread,
      this.crosshairAdsBlend,
    );

    const stanceMult = this.isCrouching
      ? 0.62
      : this.isSliding
        ? 0.84
        : !this.isGrounded
          ? 1.44
          : 1.0;

    const moveFactor = Math.min(1.3, horizSpeed / 8.5);
    const sprintFactor = isSprinting ? 1.28 : 1.0;
    const reloadPenalty = this.isReloading ? 0.012 : 0;

    const totalSpreadRad =
      baseSpread * eff.spreadScale * stanceMult +
      moveFactor * def.handling.moveSpreadPenalty * eff.spreadScale * sprintFactor +
      this.currentBloom +
      reloadPenalty;

    const rawSpreadPx = THREE.MathUtils.clamp(
      totalSpreadRad * 540 * (1 - this.crosshairAdsBlend * 0.36) + this.crosshairFireImpulse,
      3.5,
      58,
    );

    this.smoothedCrosshairSpreadPx = THREE.MathUtils.damp(
      this.smoothedCrosshairSpreadPx,
      rawSpreadPx,
      24,
      dt,
    );

    this.callbacks.onCrosshairFrame?.({
      spreadPx: this.smoothedCrosshairSpreadPx,
      adsBlend: this.crosshairAdsBlend,
      isCrouching: this.isCrouching,
      isSliding: this.isSliding,
      isGrounded: this.isGrounded,
      isMoving: horizSpeed > 0.65,
    });
  }

  private isActionHeld(code: string): boolean {
    return Boolean(code && this.keys[code]);
  }

  private triggerSlide(): void {
    if (this.slideCooldownTimer > 0) return;

    const kb = this.settings.keybinds;
    const wantsForward =
      (this.isActionHeld(kb.moveForward) ? 1 : 0) - (this.isActionHeld(kb.moveBackward) ? 1 : 0);
    const wantsStrafe =
      (this.isActionHeld(kb.moveRight) ? 1 : 0) - (this.isActionHeld(kb.moveLeft) ? 1 : 0);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);

    if (!this.isGrounded) {
      // Hypershot pre-landing slide buffer
      this.slideBufferTimer = 0.22;
      return;
    }

    if (this.isSliding) return;

    // Require minimum horizontal intent/velocity to initiate kinetic slide
    if (horizSpeed < 1.8 && wantsForward === 0 && wantsStrafe === 0) return;

    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    if (wantsForward !== 0 || wantsStrafe !== 0) {
      this.slideDir
        .set(
          this._fwd.x * wantsForward + this._right.x * wantsStrafe,
          0,
          this._fwd.z * wantsForward + this._right.z * wantsStrafe,
        )
        .normalize();
    } else if (horizSpeed > 0.5) {
      this.slideDir.set(this.playerVel.x / horizSpeed, 0, this.playerVel.z / horizSpeed);
    } else {
      this.slideDir.copy(this._fwd);
    }

    const suit = getEffectiveSuitStats(this.suitUpgrades);
    this.isSliding = true;
    this.slideMaxDuration = suit.slideDuration;
    this.slideTimer = suit.slideDuration;
    this.slideCooldownTimer = SLIDE_COOLDOWN_SEC;
    this.slideBufferTimer = 0;
    this.combatTracker.recordSlide();

    // Preserve extra momentum if already moving fast (e.g., landing from slide-hop)
    const baseBurst = 17.6 * suit.slideSpeedMult * this.modifier.slideSpeedMult;
    const burstSpeed = Math.max(baseBurst, Math.min(28.5, horizSpeed * 1.15));
    this.playerVel.x = this.slideDir.x * burstSpeed;
    this.playerVel.z = this.slideDir.z * burstSpeed;

    this.sound.playSlideBoost();
    this.decalSystem.spawnSlideSkid(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      this.slideDir.x,
      this.slideDir.z,
    );
    this.particleSystem.spawnSlideSparks(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      this.slideDir.x,
      this.slideDir.z,
    );
  }

  private updatePlayerMovement(dt: number): void {
    if (!this.collision) return;

    const kb = this.settings.keybinds;
    const def = WEAPONS[this.activeWeaponId];
    const suit = getEffectiveSuitStats(this.suitUpgrades);
    const wantsForward =
      (this.isActionHeld(kb.moveForward) ? 1 : 0) - (this.isActionHeld(kb.moveBackward) ? 1 : 0);
    const wantsStrafe =
      (this.isActionHeld(kb.moveRight) ? 1 : 0) - (this.isActionHeld(kb.moveLeft) ? 1 : 0);
    const wantsCrouch = this.isActionHeld(kb.slide);
    const wantsSprint =
      (this.isActionHeld(kb.sprint) || Boolean(this.keys['ShiftRight'])) &&
      (wantsForward > 0 || wantsStrafe !== 0) &&
      !this.isAds &&
      !this.isSliding &&
      this.stamina > 5;

    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    if (this.slideCooldownTimer > 0) {
      this.slideCooldownTimer = Math.max(0, this.slideCooldownTimer - dt);
    }
    if (this.slideBufferTimer > 0) {
      this.slideBufferTimer = Math.max(0, this.slideBufferTimer - dt);
      if (this.isGrounded) {
        this.triggerSlide();
      }
    }

    this.isCrouching = wantsCrouch && !this.isSliding;

    if (this.isSliding) {
      this.slideTimer -= dt;
      this.slideSparkTimer -= dt;
      if (this.slideSparkTimer <= 0) {
        this.slideSparkTimer = 0.045;
        this.particleSystem.spawnSlideSparks(
          this.playerPos.x,
          this.playerPos.y,
          this.playerPos.z,
          this.slideDir.x,
          this.slideDir.z,
        );
      }

      // Subtle Hypershot steering during slide
      if (wantsStrafe !== 0) {
        this.slideDir.addScaledVector(this._right, wantsStrafe * dt * 1.45).normalize();
      }

      if (this.slideTimer <= 0 || !this.isGrounded) {
        this.isSliding = false;
      }
    }

    // Stamina management
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 14);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 24 * suit.staminaRegenMult);
    }

    // Dash cooldown
    if (this.dashCharges < this.maxDashCharges) {
      this.dashRechargeTimer += dt;
      if (this.dashRechargeTimer >= this.dashCooldown) {
        this.dashCharges++;
        this.dashRechargeTimer = 0;
      }
    }

    const overdriveSpeed = this.overdriveRemaining > 0 ? 1.2 : 1.0;
    const empSlow = this.playerEmpSlowTimer > 0 ? 0.62 : 1.0;
    const baseSpeed = 8.5 * def.handling.moveSpeedMultiplier * suit.moveSpeedMult * overdriveSpeed * empSlow;
    const targetSpeed = this.isCrouching
      ? baseSpeed * 0.58
      : wantsSprint
        ? baseSpeed * 1.38
        : this.isAds
          ? baseSpeed * 0.68
          : baseSpeed;

    if (this.dashImpulseTimer > 0) {
      this.dashImpulseTimer -= dt;
      this.playerVel.x = this.dashDir.x * 23.5;
      this.playerVel.z = this.dashDir.z * 23.5;
    } else if (this.isSliding) {
      const suit = getEffectiveSuitStats(this.suitUpgrades);
      const t = Math.max(0, this.slideTimer / Math.max(0.1, this.slideMaxDuration));
      const slideSpd = 17.6 * suit.slideSpeedMult * this.modifier.slideSpeedMult * (0.45 + 0.55 * t);
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, this.slideDir.x * slideSpd, 7.5, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, this.slideDir.z * slideSpd, 7.5, dt);
    } else if (this.isGrounded) {
      this.isAirMomentumBoosted = false;
      let desiredVx = 0;
      let desiredVz = 0;
      if (wantsForward !== 0 || wantsStrafe !== 0) {
        const len = Math.hypot(wantsForward, wantsStrafe);
        const nf = wantsForward / len;
        const ns = wantsStrafe / len;
        desiredVx = (this._fwd.x * nf + this._right.x * ns) * targetSpeed;
        desiredVz = (this._fwd.z * nf + this._right.z * ns) * targetSpeed;
      }
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, desiredVx, 16, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, desiredVz, 16, dt);
    } else {
      // Airborne: preserve Hypershot slide-hop horizontal speed while allowing responsive air strafe
      let desiredVx = this.playerVel.x;
      let desiredVz = this.playerVel.z;
      if (wantsForward !== 0 || wantsStrafe !== 0) {
        const len = Math.hypot(wantsForward, wantsStrafe);
        const nf = wantsForward / len;
        const ns = wantsStrafe / len;
        const wishX = this._fwd.x * nf + this._right.x * ns;
        const wishZ = this._fwd.z * nf + this._right.z * ns;
        const curHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
        const airSpeedCap = this.isAirMomentumBoosted ? Math.max(targetSpeed, curHoriz) : targetSpeed;
        desiredVx = wishX * airSpeedCap;
        desiredVz = wishZ * airSpeedCap;
        const airAccel = this.isAirMomentumBoosted ? 3.2 : 6.5;
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, desiredVx, airAccel, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, desiredVz, airAccel, dt);
      } else if (!this.isAirMomentumBoosted) {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 2.5, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 2.5, dt);
      }
    }

    // Coyote time & Jump / Hypershot Slide-Hop
    if (this.isGrounded) {
      this.coyoteTimer = 0.13;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.isActionHeld(kb.jump) && this.coyoteTimer > 0) {
      if (this.isSliding) {
        // Slide-Hop: carry & boost horizontal momentum into the air
        this.playerVel.y = 9.35;
        this.playerVel.x *= 1.08;
        this.playerVel.z *= 1.08;
        this.isSliding = false;
        this.isAirMomentumBoosted = true;
        this.sound.playSlideHop();
        this.particleSystem.spawnSlideSparks(
          this.playerPos.x,
          this.playerPos.y,
          this.playerPos.z,
          this.slideDir.x,
          this.slideDir.z,
        );
      } else {
        this.playerVel.y = 8.9;
        this.sound.playJump();
      }
      this.isGrounded = false;
      this.coyoteTimer = 0;
    }

    if (!this.isGrounded) {
      this.playerVel.y -= 23.5 * this.modifier.gravityScale * dt;
    }

    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;
    const prevVelY = this.playerVel.y;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;
    this.collision.resolveHorizontalMovement(this.playerPos, PLAYER_RADIUS, PLAYER_HEIGHT, 0.72);

    const prevPlayerY = this.playerPos.y;
    this.playerPos.y += this.playerVel.y * dt;
    const floorH = this.collision.getGroundHeightAt(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y,
      0.68,
    );

    this.wasGrounded = this.isGrounded;
    if (this.playerVel.y <= 0.05) {
      if (this.playerPos.y <= floorH) {
        const stepRise = floorH - prevPlayerY;
        if (this.wasGrounded && stepRise > 0.015 && stepRise <= 0.68) {
          this.visualStepOffsetY = THREE.MathUtils.clamp(
            this.visualStepOffsetY - stepRise,
            -0.75,
            0.2,
          );
        }
        this.playerPos.y = floorH;
        this.playerVel.y = 0;
        this.isGrounded = true;
        if (!this.wasGrounded && prevVelY < -3.5) {
          this.weaponController.triggerLandDip(Math.abs(prevVelY));
          this.cameraLandDipVel -= Math.min(1.65, Math.abs(prevVelY) * 0.14);
        }
      } else if (this.playerPos.y > floorH + 0.08) {
        this.isGrounded = false;
      }
    } else if (this.playerPos.y < floorH - 0.04) {
      // Prevent sinking through an uphill ramp while ascending from a jump
      this.playerPos.y = floorH - 0.04;
    }

    this.visualStepOffsetY = THREE.MathUtils.damp(this.visualStepOffsetY, 0, 22, dt);

    const movedDist = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);
    if (this.isGrounded && !this.isSliding && movedDist > 0.005) {
      this.footstepDist += movedDist;
      const stepStride = wantsSprint ? 2.15 : 1.75;
      if (this.footstepDist >= stepStride) {
        this.footstepDist = 0;
        this.sound.playFootstep(floorH > 0.2);
      }
    }

    const targetEye = this.isSliding
      ? SLIDE_EYE_HEIGHT
      : this.isCrouching
        ? CROUCH_EYE_HEIGHT
        : STAND_EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 15, dt);

    const targetRoll = -wantsStrafe * 0.02 + (this.isSliding ? 0.075 : 0);
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 12, dt);
  }

  private updatePlayerRecoveryAndTimers(dt: number): void {
    this.timeSinceLastDamage += dt;
    if (this.timeSinceLastDamage >= this.shieldRegenDelay && this.shield < this.maxShield) {
      const prevShield = this.shield;
      this.shield = Math.min(this.maxShield, this.shield + dt * this.shieldRegenRate);
      if (this.wasShieldDepleted && prevShield < this.maxShield && this.shield >= this.maxShield) {
        this.wasShieldDepleted = false;
        this.pushStatusNotification(
          'shield',
          'Shields Restored',
          'Deflector barrier back at 100%',
          3000,
          'shield-restored',
          4,
        );
      }
    }

    if (this.overdriveRemaining > 0) {
      this.hadOverdriveActive = true;
      this.overdriveRemaining = Math.max(0, this.overdriveRemaining - dt);
      if (this.overdriveRemaining <= 0 && this.hadOverdriveActive) {
        this.hadOverdriveActive = false;
        this.pushStatusNotification(
          'overdrive',
          'Overdrive Expired',
          'Standard weapon feed resumed',
          2600,
          'overdrive-end',
          2,
        );
      }
    }

    // Grenade recharge fabrication
    if (this.grenadeCount < this.maxGrenades) {
      this.grenadeRechargeTimer += dt;
      if (this.grenadeRechargeTimer >= this.grenadeRechargeTime) {
        this.grenadeCount++;
        this.grenadeRechargeTimer = 0;
        this.pushStatusNotification(
          'ordnance',
          'Ordnance Fabricated',
          `${GRENADES[this.activeGrenadeId].name} ready (${this.grenadeCount}/${this.maxGrenades})`,
          2800,
          'grenade-fab',
          1.5,
        );
      }
    } else {
      this.grenadeRechargeTimer = 0;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.killMarkerTimer > 0) this.killMarkerTimer = Math.max(0, this.killMarkerTimer - dt);
    if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    if (this.healFlashTimer > 0) this.healFlashTimer = Math.max(0, this.healFlashTimer - dt);
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) {
        this.waveBannerText = null;
        this.waveBannerSubtext = null;
      }
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.calloutText = null;
      }
    }

    const now = performance.now();
    this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 6200);
    this.statusNotifications = this.statusNotifications.filter((n) => now - n.timestamp < n.ttlMs);
    this.damageIndicators = this.damageIndicators.filter((d) => now - d.timestamp < 1100);

    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const fd = this.floatingDamages[i];
      fd.life -= dt;
      fd.worldPos.y += dt * 1.1;
      if (fd.life <= 0) {
        this.floatingDamages.splice(i, 1);
      }
    }
  }

  private updateWeapons(dt: number): void {
    const def = WEAPONS[this.activeWeaponId];
    const eff = this.getActiveStats(this.activeWeaponId);
    const state = this.weaponStates.get(this.activeWeaponId)!;
    const kb = this.settings.keybinds;

    if (this.drawTimer > 0) this.drawTimer = Math.max(0, this.drawTimer - dt);
    if (this.grenadeRecoverTimer > 0) {
      this.grenadeRecoverTimer = Math.max(0, this.grenadeRecoverTimer - dt);
    }
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      if (this.inspectTimer <= 0) this.isInspecting = false;
    }

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.finishReload();
      }
    }

    this.currentBloom = Math.max(0, this.currentBloom - def.handling.bloomRecoveryRate * dt);
    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 12, dt);
    this.recoilYawOffset = THREE.MathUtils.damp(this.recoilYawOffset, 0, 12, dt);

    const isHoldingWeapon = this.mode === 'war20' || this.activeHotbarKind === 'weapon';
    const inputActive = !this.paused && !this.matchEnded && !this.war20ShopOpen;
    this.fireHeld =
      inputActive && isHoldingWeapon && !this.isAimingGrenade && this.isActionHeld(kb.fire);
    this.adsHeld =
      inputActive && isHoldingWeapon && !this.isAimingGrenade && this.isActionHeld(kb.ads);

    const prevAds = this.isAds;
    this.isAds =
      this.adsHeld &&
      isHoldingWeapon &&
      !this.isReloading &&
      !this.isAimingGrenade &&
      !this.isGrenadeEquipped &&
      this.grenadeRecoverTimer <= 0.02 &&
      !this.paused &&
      !this.matchEnded;
    if (this.isAds !== prevAds) {
      this.emitHudSnapshot();
    }

    const canOperate =
      isHoldingWeapon &&
      this.drawTimer <= 0 &&
      !this.isReloading &&
      !this.isAimingGrenade &&
      this.fireCooldown <= 0;

    // Minigun spin-up logic
    let spinUpRatio = 0;
    if (def.ballistics.spinUpTime > 0) {
      if (this.fireHeld && isHoldingWeapon && !this.isReloading && !this.isAimingGrenade && state.magAmmo > 0) {
        this.spinUpTimer = Math.min(def.ballistics.spinUpTime, this.spinUpTimer + dt);
        spinUpRatio = this.spinUpTimer / def.ballistics.spinUpTime;
        this.sound.playMinigunSpin(spinUpRatio);
      } else {
        this.spinUpTimer = Math.max(0, this.spinUpTimer - dt * 1.4);
        spinUpRatio = this.spinUpTimer / def.ballistics.spinUpTime;
      }
    } else {
      this.spinUpTimer = 0;
    }

    if (def.ballistics.chargeTime > 0) {
      if (this.fireHeld && canOperate && state.magAmmo > 0) {
        this.railChargeTimer += dt;
        if (this.railChargeTimer >= def.ballistics.chargeTime) {
          this.railChargeTimer = 0;
          this.executeFire();
          this.semiTriggerConsumed = true;
        }
      } else {
        if (
          this.railChargeTimer > def.ballistics.chargeTime * 0.45 &&
          canOperate &&
          state.magAmmo > 0
        ) {
          this.railChargeTimer = 0;
          this.executeFire();
        } else {
          this.railChargeTimer = Math.max(0, this.railChargeTimer - dt * 3);
        }
      }
    } else if (this.fireHeld && canOperate) {
      const spunUp =
        def.ballistics.spinUpTime <= 0 || this.spinUpTimer >= def.ballistics.spinUpTime * 0.95;
      if (spunUp && (def.ballistics.automatic || !this.semiTriggerConsumed)) {
        this.executeFire();
        if (!def.ballistics.automatic) {
          this.semiTriggerConsumed = true;
        }
      }
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const chargeRatio =
      def.ballistics.chargeTime > 0
        ? Math.min(1, this.railChargeTimer / def.ballistics.chargeTime)
        : 0;

    this.weaponController.update(dt, {
      isAds: this.isAds,
      isSprinting:
        this.isActionHeld(kb.sprint) &&
        this.isActionHeld(kb.moveForward) &&
        !this.isAds &&
        !this.isCrouching &&
        !this.isSliding,
      isSliding: this.isSliding,
      isAimingGrenade: this.isAimingGrenade || (this.mode !== 'war20' && this.activeHotbarKind === 'grenade'),
      activeGrenadeId: this.activeGrenadeId,
      activeItemMode: this.mode === 'war20' ? 'weapon' : this.activeHotbarKind,
      hasKnifeInHand: this.mode !== 'war20' && this.throwingKnifeCount > 0,
      moveSpeedRatio: horizSpeed / 8.5,
      isGrounded: this.isGrounded,
      weaponBobEnabled: this.settings.weaponBobEnabled,
      ammoRatio: state.magAmmo / Math.max(1, eff.magazineSize),
      chargeRatio,
      spinUpRatio,
      scopeMode: eff.scopeMode,
    });
  }

  private executeFire(): void {
    const def = WEAPONS[this.activeWeaponId];
    const eff = this.getActiveStats(this.activeWeaponId);
    const state = this.weaponStates.get(this.activeWeaponId)!;

    if (state.magAmmo <= 0) {
      this.sound.playDryFire();
      this.fireCooldown = 0.25;
      if (state.reserveAmmo <= 0) {
        this.pushStatusNotification(
          'ammo',
          `${def.code} Depleted`,
          'No reserve ammo — switch weapons or grab ammo crate',
          2800,
          `empty-${def.id}`,
          4,
        );
      }
      this.startReload();
      return;
    }

    if (this.overdriveRemaining <= 0) {
      state.magAmmo--;
    }

    this.isInspecting = false;
    this.inspectTimer = 0;

    const overdriveRate = this.overdriveRemaining > 0 ? 1.35 : 1.0;
    this.fireCooldown = 60 / (def.ballistics.fireRateRpm * overdriveRate);

    this.sound.playWeaponFire(this.activeWeaponId, eff.isSuppressed);
    this.weaponController.triggerFire();

    this.weaponController.getMuzzleWorldPosition(this._muzzlePos);
    this.shellPool.spawnEjectedCasing(
      this.activeWeaponId,
      this._muzzlePos,
      this._right.x,
      this._right.z,
      this.playerVel.x,
      this.playerVel.z,
      this.playerPos.y,
    );

    this._rayOrigin.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z,
    );
    this._camEuler.set(
      this.pitch + this.recoilPitchOffset,
      this.yaw + this.recoilYawOffset,
      0,
      'YXZ',
    );
    this._camQuat.setFromEuler(this._camEuler);
    this.weaponController.getMuzzleWorldPosition(this._muzzlePos);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const moveFactor = Math.min(1, horizSpeed / 8.5);
    const baseSpread = (this.isAds ? def.handling.adsSpread : def.handling.hipSpread) * eff.spreadScale;
    const totalSpread =
      baseSpread +
      moveFactor * def.handling.moveSpreadPenalty * eff.spreadScale +
      this.currentBloom;

    if (def.ballistics.projectileSpeed > 0) {
      this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat);
      this._rayDir.x += (Math.random() - 0.5) * totalSpread;
      this._rayDir.y += (Math.random() - 0.5) * totalSpread;
      this._rayDir.z += (Math.random() - 0.5) * totalSpread;
      this._rayDir.normalize();

      this.shotsFired++;
      this.combatTracker.recordShotFired(def.id, 1);
      this.spawnPlayerProjectile(this._muzzlePos, this._rayDir, def, eff.damage);
    } else {
      this.combatTracker.recordShotFired(def.id, def.ballistics.pellets);
      for (let p = 0; p < def.ballistics.pellets; p++) {
        this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat);
        this._rayDir.x += (Math.random() - 0.5) * totalSpread * 2;
        this._rayDir.y += (Math.random() - 0.5) * totalSpread * 2;
        this._rayDir.z += (Math.random() - 0.5) * totalSpread * 2;
        this._rayDir.normalize();

        this.shotsFired++;
        this.resolveHitscanRay(this._rayOrigin, this._rayDir, this._muzzlePos, def, eff.damage);
      }
    }

    this.currentBloom = Math.min(
      def.handling.maxBloom * eff.spreadScale,
      this.currentBloom + def.handling.bloomPerShot * eff.spreadScale,
    );
    const fireImpulseGain = Math.max(
      2.8,
      def.handling.bloomPerShot * 240 + def.handling.recoilVertical * 55,
    );
    this.crosshairFireImpulse = Math.min(
      20,
      this.crosshairFireImpulse + fireImpulseGain * (this.isAds ? 0.65 : 1.0),
    );
    const adsRecoilScale = (this.isAds ? 0.65 : 1.0) * eff.recoilScale;
    this.recoilPitchOffset = Math.min(
      0.16,
      this.recoilPitchOffset + def.handling.recoilVertical * adsRecoilScale,
    );
    this.recoilYawOffset +=
      (Math.random() - 0.5) * def.handling.recoilHorizontal * 2 * adsRecoilScale;

    if (state.magAmmo === 0 && state.reserveAmmo > 0) {
      this.startReload();
    }
  }

  private resolveHitscanRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    muzzlePos: THREE.Vector3,
    def: (typeof WEAPONS)[WeaponId],
    effectiveDamage: number,
  ): void {
    if (!this.collision || !this.enemyManager) return;

    const activeRange = this.getActiveStats(def.id).range;
    const worldHit = this.collision.raycastWorld(origin, dir, activeRange);
    const maxDist = worldHit ? worldHit.distance : activeRange;

    let hitBarrelIndex = -1;
    let barrelDist = maxDist;
    if (this.builtEnv) {
      for (let i = 0; i < this.builtEnv.barrels.length; i++) {
        const b = this.builtEnv.barrels[i];
        if (b.exploded) continue;
        this._tmpCenter.set(b.def.x, b.def.y + 0.7, b.def.z);
        const d = this.collision.raySphereIntersect(origin, dir, this._tmpCenter, 0.62, barrelDist);
        if (d !== null && d < barrelDist) {
          barrelDist = d;
          hitBarrelIndex = i;
        }
      }
    }

    // Test Red Team 20v20 Bots if in 20v20 War Mode
    let hitWarBot: {
      bot: War20Bot;
      dist: number;
      isHeadshot: boolean;
      point: THREE.Vector3;
    } | null = null;
    if (this.mode === 'war20' && this.war20Controller) {
      for (let i = 0; i < this.war20Controller.bots.length; i++) {
        const bot = this.war20Controller.bots[i];
        if (!bot.alive || bot.team !== 'red') continue;
        this._tmpHeadCenter.set(bot.pos.x, bot.pos.y + 1.72, bot.pos.z);
        const headT = this.collision.raySphereIntersect(
          origin,
          dir,
          this._tmpHeadCenter,
          0.32,
          hitWarBot ? hitWarBot.dist : maxDist,
        );
        if (headT !== null) {
          hitWarBot = {
            bot,
            dist: headT,
            isHeadshot: true,
            point: origin.clone().addScaledVector(dir, headT),
          };
          continue;
        }
        this._tmpBodyCenter.set(bot.pos.x, bot.pos.y + 1.0, bot.pos.z);
        const bodyT = this.collision.raySphereIntersect(
          origin,
          dir,
          this._tmpBodyCenter,
          0.56,
          hitWarBot ? hitWarBot.dist : maxDist,
        );
        if (bodyT !== null) {
          hitWarBot = {
            bot,
            dist: bodyT,
            isHeadshot: false,
            point: origin.clone().addScaledVector(dir, bodyT),
          };
        }
      }
    }

    interface HitCandidate {
      enemy: EnemyEntity;
      dist: number;
      isHeadshot: boolean;
      point: THREE.Vector3;
    }
    const candidates: HitCandidate[] = [];

    for (const enemy of this.enemyManager.enemies) {
      if (enemy.state === 'dead') continue;
      const spec = enemy.archetype;

      const headY = spec.isFlying
        ? enemy.rig.bodyGroup.position.y + spec.headHeightOffset
        : enemy.position.y + spec.headHeightOffset;
      this._tmpHeadCenter.set(enemy.position.x, headY, enemy.position.z);
      const headT = this.collision.raySphereIntersect(
        origin,
        dir,
        this._tmpHeadCenter,
        spec.headRadius * 1.18,
        maxDist,
      );

      if (headT !== null) {
        candidates.push({
          enemy,
          dist: headT,
          isHeadshot: true,
          point: origin.clone().addScaledVector(dir, headT),
        });
        continue;
      }

      const bodyCenterY = spec.isFlying
        ? enemy.rig.bodyGroup.position.y
        : enemy.position.y + spec.colliderHeight * 0.5;
      this._tmpBodyCenter.set(enemy.position.x, bodyCenterY, enemy.position.z);
      const bodyT = this.collision.raySphereIntersect(
        origin,
        dir,
        this._tmpBodyCenter,
        spec.colliderRadius * 1.12,
        maxDist,
      );
      if (bodyT !== null) {
        candidates.push({
          enemy,
          dist: bodyT,
          isHeadshot: false,
          point: origin.clone().addScaledVector(dir, bodyT),
        });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);

    // Test 1v1 Rival Duel opponent hitbox (supports lowered slide stance)
    let rivalHit: { dist: number; isHeadshot: boolean; point: THREE.Vector3 } | null = null;
    if (this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
      const heights = this.rivalDuel.getHitHeights();
      this._tmpHeadCenter.set(
        this.rivalDuel.position.x,
        this.rivalDuel.position.y + heights.headOffset,
        this.rivalDuel.position.z,
      );
      const headT = this.collision.raySphereIntersect(
        origin,
        dir,
        this._tmpHeadCenter,
        0.34,
        maxDist,
      );
      if (headT !== null) {
        rivalHit = {
          dist: headT,
          isHeadshot: true,
          point: origin.clone().addScaledVector(dir, headT),
        };
      } else {
        this._tmpBodyCenter.set(
          this.rivalDuel.position.x,
          this.rivalDuel.position.y + heights.bodyOffset,
          this.rivalDuel.position.z,
        );
        const bodyT = this.collision.raySphereIntersect(
          origin,
          dir,
          this._tmpBodyCenter,
          0.62,
          maxDist,
        );
        if (bodyT !== null) {
          rivalHit = {
            dist: bodyT,
            isHeadshot: false,
            point: origin.clone().addScaledVector(dir, bodyT),
          };
        }
      }
    }

    const maxHits = 1 + def.ballistics.pierceCount;
    let finalBeamEnd = worldHit
      ? worldHit.point.clone()
      : origin.clone().addScaledVector(dir, activeRange);

    const arch = getWeaponArchetype(def.id);
    const impactIntensity =
      arch === 'railgun' || arch === 'sniper'
        ? 1.6
        : arch === 'revolver'
          ? 1.25
          : arch === 'pump_shotgun' || arch === 'mag_shotgun' || arch === 'double_barrel'
            ? 0.55
            : arch === 'smg' || arch === 'p90'
              ? 0.75
              : 1.0;

    if (
      rivalHit &&
      this.rivalDuel &&
      (candidates.length === 0 || rivalHit.dist < candidates[0].dist) &&
      (hitBarrelIndex < 0 || rivalHit.dist < barrelDist)
    ) {
      const suit = getEffectiveSuitStats(this.suitUpgrades);
      let dmg = effectiveDamage;
      if (rivalHit.dist > def.ballistics.falloffStart) {
        const span = Math.max(1, activeRange - def.ballistics.falloffStart);
        const ratio = Math.min(1, (rivalHit.dist - def.ballistics.falloffStart) / span);
        dmg *= THREE.MathUtils.lerp(1, def.ballistics.falloffMinRatio, ratio);
      }
      if (rivalHit.isHeadshot) {
        dmg *= suit.critBonusMult;
      }
      const roundedDmg = Math.max(1, Math.round(dmg));
      const res = this.rivalDuel.applyDamage(roundedDmg, rivalHit.isHeadshot);
      const applied = rivalHit.isHeadshot ? Math.round(roundedDmg * 1.5) : roundedDmg;
      this.shotsHit++;
      this.damageDealt += applied;
      this.combatTracker.recordWeaponHit(def.id, applied, rivalHit.isHeadshot, true);
      this.pushFloatingDamage(rivalHit.point, applied, rivalHit.isHeadshot, res.shieldHit);
      this.hitMarkerTimer = 0.14;
      this.hitMarkerHeadshot = rivalHit.isHeadshot;
      if (res.killed) this.killMarkerTimer = 0.24;
      this.sound.playHitMarker(rivalHit.isHeadshot, res.killed);
      this.particleSystem.spawnSurfaceImpact(
        res.shieldHit ? 'shield' : rivalHit.isHeadshot ? 'enemy_crit' : 'enemy_armor',
        rivalHit.point.x,
        rivalHit.point.y,
        rivalHit.point.z,
        -dir.x,
        0.4,
        -dir.z,
        def.visual.tracerColor,
        impactIntensity,
      );
      finalBeamEnd = rivalHit.point;
      if (res.killed) {
        this.handleRivalKilledInDuel(def.code, def.id, rivalHit.isHeadshot, false, null);
      }
    } else if (
      hitWarBot &&
      this.war20Controller &&
      (hitBarrelIndex < 0 || hitWarBot.dist < barrelDist)
    ) {
      const suit = getEffectiveSuitStats(this.suitUpgrades);
      let dmg = effectiveDamage;
      if (hitWarBot.dist > def.ballistics.falloffStart) {
        const span = Math.max(1, activeRange - def.ballistics.falloffStart);
        const ratio = Math.min(1, (hitWarBot.dist - def.ballistics.falloffStart) / span);
        dmg *= THREE.MathUtils.lerp(1, def.ballistics.falloffMinRatio, ratio);
      }
      if (hitWarBot.isHeadshot) {
        dmg *= def.ballistics.headshotMultiplier * suit.critBonusMult;
      }
      const applied = Math.max(1, Math.round(dmg));
      const killEv = this.war20Controller.damageBot(
        hitWarBot.bot,
        applied,
        hitWarBot.isHeadshot,
        this.getPlayerCallsign(),
        'blue',
        def.id,
      );
      this.shotsHit++;
      this.damageDealt += applied;
      this.combatTracker.recordWeaponHit(def.id, applied, hitWarBot.isHeadshot, true);
      this.pushFloatingDamage(hitWarBot.point, applied, hitWarBot.isHeadshot, false);
      this.hitMarkerTimer = 0.14;
      this.hitMarkerHeadshot = hitWarBot.isHeadshot;
      const killed = killEv !== null;
      if (killed) {
        this.killMarkerTimer = 0.24;
        this.handleWar20PlayerKill(hitWarBot.bot, def.code, def.id, hitWarBot.isHeadshot, false, null);
      }
      this.sound.playHitMarker(hitWarBot.isHeadshot, killed);
      this.particleSystem.spawnSurfaceImpact(
        hitWarBot.isHeadshot ? 'enemy_crit' : 'enemy_armor',
        hitWarBot.point.x,
        hitWarBot.point.y,
        hitWarBot.point.z,
        -dir.x,
        0.4,
        -dir.z,
        def.visual.tracerColor,
        impactIntensity,
      );
      finalBeamEnd = hitWarBot.point;
    } else if (hitBarrelIndex >= 0 && (candidates.length === 0 || barrelDist < candidates[0].dist)) {
      finalBeamEnd = origin.clone().addScaledVector(dir, barrelDist);
      this.damageBarrel(hitBarrelIndex, effectiveDamage);
      this.particleSystem.spawnSurfaceImpact(
        'barrel',
        finalBeamEnd.x,
        finalBeamEnd.y,
        finalBeamEnd.z,
        -dir.x,
        0.5,
        -dir.z,
        def.visual.tracerColor,
        impactIntensity,
      );
    } else if (candidates.length > 0) {
      let anyHit = false;
      let anyHeadshot = false;
      let anyKill = false;
      const hitsToProcess = Math.min(maxHits, candidates.length);
      const suit = getEffectiveSuitStats(this.suitUpgrades);

      for (let i = 0; i < hitsToProcess; i++) {
        const c = candidates[i];
        if (c.dist > maxDist) break;

        let dmg = effectiveDamage;
        if (c.dist > def.ballistics.falloffStart) {
          const span = Math.max(1, def.ballistics.range - def.ballistics.falloffStart);
          const ratio = Math.min(1, (c.dist - def.ballistics.falloffStart) / span);
          dmg *= THREE.MathUtils.lerp(1, def.ballistics.falloffMinRatio, ratio);
        }
        if (c.isHeadshot) {
          dmg *= def.ballistics.headshotMultiplier * this.modifier.headshotBonusMult * suit.critBonusMult;
        }
        const roundedDmg = Math.max(1, Math.round(dmg));
        const res = this.enemyManager.applyDamage(
          c.enemy,
          roundedDmg,
          dir,
          false,
          def.ballistics.shieldDamageMultiplier,
        );

        anyHit = true;
        this.combatTracker.recordWeaponHit(
          def.id,
          res.appliedDamage,
          c.isHeadshot && !res.blockedByRiotShield,
          true,
        );
        if (c.isHeadshot && !res.blockedByRiotShield) anyHeadshot = true;
        if (res.shieldBroken) {
          this.sound.playShieldBreak();
          this.particleSystem.spawnShieldShatter(c.point.x, c.point.y, c.point.z);
          this.shellPool.spawnArmorShards(
            c.point.x,
            c.point.y,
            c.point.z,
            0x38bdf8,
            0x0ea5e9,
            7,
            c.enemy.position.y,
          );
          this.triggerCallout('Shield Shattered');
        }
        if (res.killed) {
          anyKill = true;
          this.shellPool.spawnArmorShards(
            c.point.x,
            c.point.y,
            c.point.z,
            c.enemy.archetype.armorColor,
            0,
            6,
            c.enemy.position.y,
          );
          this.handleEnemyKilled(c.enemy, def.code, def.id, c.isHeadshot, false, null);
        }

        this.damageDealt += res.appliedDamage;
        this.pushFloatingDamage(
          c.point,
          res.appliedDamage,
          c.isHeadshot && !res.blockedByRiotShield,
          res.hitShield,
        );
        const enemySurface = res.hitShield
          ? 'shield'
          : c.isHeadshot && !res.blockedByRiotShield
            ? 'enemy_crit'
            : 'enemy_armor';
        this.particleSystem.spawnSurfaceImpact(
          enemySurface,
          c.point.x,
          c.point.y,
          c.point.z,
          -dir.x,
          0.4,
          -dir.z,
          def.visual.tracerColor,
          impactIntensity,
        );

        if (i === hitsToProcess - 1 && def.ballistics.pierceCount === 0) {
          finalBeamEnd = c.point;
        }
      }

      if (anyHit) {
        this.shotsHit++;
        this.hitMarkerTimer = 0.14;
        this.hitMarkerHeadshot = anyHeadshot;
        if (anyKill) this.killMarkerTimer = 0.22;
        this.sound.playHitMarker(anyHeadshot, anyKill);
      }
    } else if (worldHit) {
      const decalTint =
        worldHit.materialType === 'cryo'
          ? 0x7dd3fc
          : worldHit.materialType === 'glass'
            ? 0xe0f2fe
            : worldHit.materialType === 'obsidian'
              ? 0xfda4af
              : 0xffffff;
      this.decalSystem.spawnBulletDecal(
        worldHit.point,
        worldHit.normal,
        arch === 'railgun' || arch === 'sniper' ? 0.34 : 0.22,
        decalTint,
      );
      this.particleSystem.spawnSurfaceImpact(
        worldHit.materialType,
        worldHit.point.x,
        worldHit.point.y,
        worldHit.point.z,
        worldHit.normal.x,
        worldHit.normal.y,
        worldHit.normal.z,
        def.visual.tracerColor,
        impactIntensity,
      );
    }

    const isHeavyBeam = arch === 'railgun' || arch === 'sniper';
    this.particleSystem.spawnTracerBeam(
      muzzlePos,
      finalBeamEnd,
      def.visual.tracerColor,
      isHeavyBeam ? 0.048 : 0.018,
      isHeavyBeam ? 0.22 : 0.075,
    );
  }

  private spawnPlayerProjectile(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    def: (typeof WEAPONS)[WeaponId],
    effectiveDamage: number,
  ): void {
    const mat = this.getProjMat(def.visual.tracerColor);
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.scale.setScalar(1.35);
    mesh.position.copy(muzzlePos);
    this.scene.add(mesh);

    this.playerProjectiles.push({
      mesh,
      position: muzzlePos.clone(),
      velocity: dir.clone().multiplyScalar(def.ballistics.projectileSpeed),
      damage: effectiveDamage,
      splashRadius: def.ballistics.splashRadius,
      splashFalloff: def.ballistics.splashFalloff,
      shieldDamageMultiplier: def.ballistics.shieldDamageMultiplier,
      colorHex: def.visual.tracerColor,
      life: 3.5,
      weaponId: def.id,
    });
  }

  private updateGrenadesAndPreview(dt: number): void {
    this._rayOrigin.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z,
    );
    this._camEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._camQuat.setFromEuler(this._camEuler);
    this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();

    this.grenadeSystem.updateAimPreview(
      this.isAimingGrenade && this.grenadeCount > 0,
      this._rayOrigin,
      this._rayDir,
      this.playerVel,
      this.activeGrenadeId,
    );

    const livingEnemies = this.enemyManager?.enemies ?? [];
    this.grenadeSystem.update(
      dt,
      livingEnemies,
      (bounce) => {
        const dist = bounce.position.distanceTo(this.playerPos);
        this.sound.playGrenadeBounce(bounce.impactSpeed, dist);
        const bounceIntensity = Math.min(1.1, Math.max(0.45, bounce.impactSpeed / 12));
        this.particleSystem.spawnSurfaceImpact(
          bounce.materialType,
          bounce.position.x,
          bounce.position.y,
          bounce.position.z,
          bounce.normal.x,
          bounce.normal.y,
          bounce.normal.z,
          bounce.colorHex,
          bounceIntensity,
        );
      },
      (det) => {
        const dist = det.position.distanceTo(this.playerPos);
        this.sound.playGrenadeDetonate(det.kind, dist);

        if (det.kind === 'emp') {
          this.particleSystem.spawnEmpPulse(
            det.position.x,
            det.position.y,
            det.position.z,
            det.def.radius,
          );
          this.decalSystem.spawnEmpDecal(det.position, det.def.radius);
        } else {
          this.particleSystem.spawnExplosion(
            det.position.x,
            det.position.y,
            det.position.z,
            det.def.radius,
            det.def.colorHex,
          );
          if (det.kind === 'thermite') {
            this.decalSystem.spawnThermiteSlag(det.position, det.def.radius);
          } else {
            this.decalSystem.spawnBlastScorch(
              det.position,
              this._upAxis,
              det.def.radius,
            );
          }
        }

        if (det.owner === 'player') {
          if (this.enemyManager) {
            let hitCount = 0;
            let killCount = 0;
            for (const e of this.enemyManager.enemies) {
              if (e.state === 'dead') continue;
              this._tmpCenter.set(
                e.position.x,
                e.archetype.isFlying
                  ? e.rig.bodyGroup.position.y
                  : e.position.y + e.archetype.colliderHeight * 0.5,
                e.position.z,
              );
              const d = det.position.distanceTo(this._tmpCenter);
              if (d <= det.def.radius) {
                const t = 1 - d / det.def.radius;
                const dmg = Math.round(det.def.damage * THREE.MathUtils.lerp(0.35, 1, t));
                this._tmpPushDir.subVectors(this._tmpCenter, det.position).normalize();
                const res = this.enemyManager.applyDamage(
                  e,
                  dmg,
                  this._tmpPushDir,
                  true,
                  det.def.shieldDamageMultiplier,
                );
                if (det.def.slowDuration > 0 && !res.killed) {
                  this.enemyManager.applyEmpSlow(e, det.def.slowDuration);
                }
                if (res.shieldBroken) {
                  this.sound.playShieldBreak();
                  this.particleSystem.spawnShieldShatter(
                    this._tmpCenter.x,
                    this._tmpCenter.y,
                    this._tmpCenter.z,
                  );
                }
                this.damageDealt += res.appliedDamage;
                this.combatTracker.recordGrenadeHit(det.kind, res.appliedDamage);
                this.pushFloatingDamage(this._tmpCenter, res.appliedDamage, false, res.hitShield);
                hitCount++;
                if (res.killed) {
                  killCount++;
                  this.handleEnemyKilled(e, det.def.code, this.activeWeaponId, false, true, det.kind);
                }
              }
            }
            if (hitCount > 0) {
              this.hitMarkerTimer = 0.18;
              this.hitMarkerHeadshot = false;
              if (killCount > 0) this.killMarkerTimer = 0.25;
              this.sound.playHitMarker(false, killCount > 0);
            }
          }

          if (this.mode === 'war20' && this.war20Controller) {
            const kList = this.war20Controller.damageBotsInRadius(
              det.position,
              det.def.radius,
              det.def.damage,
              'red',
              this.getPlayerCallsign(),
              'blue',
            );
            for (const kv of kList) {
              this.handleWar20PlayerKill(
                null,
                det.def.code,
                this.activeWeaponId,
                false,
                true,
                det.kind,
                kv.victimName,
              );
            }
          }

          if (this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
            this._tmpCenter.set(
              this.rivalDuel.position.x,
              this.rivalDuel.position.y + 1.05,
              this.rivalDuel.position.z,
            );
            const rd = det.position.distanceTo(this._tmpCenter);
            if (rd <= det.def.radius) {
              const t = 1 - rd / det.def.radius;
              const dmg = Math.round(det.def.damage * THREE.MathUtils.lerp(0.35, 1, t));
              const res = this.rivalDuel.applyDamage(dmg, false);
              if (det.kind === 'emp' && !res.killed) {
                this.rivalDuel.applyEmpSlow(det.def.slowDuration);
              }
              this.damageDealt += dmg;
              this.combatTracker.recordGrenadeHit(det.kind, dmg);
              this.pushFloatingDamage(this._tmpCenter, dmg, false, res.shieldHit);
              this.hitMarkerTimer = 0.18;
              if (res.killed) this.killMarkerTimer = 0.25;
              this.sound.playHitMarker(false, res.killed);
              if (res.killed) {
                this.handleRivalKilledInDuel(det.def.code, this.activeWeaponId, false, true, det.kind);
              }
            }
          }
        } else if (det.owner === 'rival' || det.owner === 'enemy') {
          if (dist < det.def.radius) {
            const t = 1 - dist / det.def.radius;
            const enemyGrenadeDmg = Math.round(det.def.damage * 0.42 * THREE.MathUtils.lerp(0.3, 1, t));
            if (det.kind === 'emp') {
              this.playerEmpSlowTimer = Math.max(this.playerEmpSlowTimer, det.def.slowDuration * 0.65);
            }
            if (enemyGrenadeDmg > 2) {
              this.damagePlayer(enemyGrenadeDmg, det.position.x, det.position.z);
            }
          }
        }

        // Chain-react fuel drums within blast radius
        if (this.builtEnv) {
          for (let i = 0; i < this.builtEnv.barrels.length; i++) {
            const b = this.builtEnv.barrels[i];
            if (b.exploded) continue;
            this._tmpPosA.set(b.def.x, b.def.y + 0.7, b.def.z);
            if (this._tmpPosA.distanceTo(det.position) < det.def.radius * 0.85) {
              this.damageBarrel(i, 999);
            }
          }
        }

        // Mild self-damage only from Player Frag
        if (det.owner === 'player' && det.kind === 'frag' && dist < det.def.radius * 0.65) {
          const selfDmg = Math.round((1 - dist / det.def.radius) * 24);
          if (selfDmg > 2) {
            this.damagePlayer(selfDmg, det.position.x, det.position.z);
          }
        }
      },
      (fireTick) => {
        if (fireTick.owner === 'rival' || fireTick.owner === 'enemy') {
          const dx = this.playerPos.x - fireTick.center.x;
          const dz = this.playerPos.z - fireTick.center.z;
          const dy = Math.abs(this.playerPos.y - fireTick.center.y);
          if (dx * dx + dz * dz <= fireTick.radius * fireTick.radius && dy < 3.4) {
            this.damagePlayer(Math.max(1, Math.round(fireTick.damage * 0.45)), fireTick.center.x, fireTick.center.z);
          }
          return;
        }
        if (this.enemyManager) {
          for (const e of this.enemyManager.enemies) {
            if (e.state === 'dead') continue;
            const dx = e.position.x - fireTick.center.x;
            const dz = e.position.z - fireTick.center.z;
            const dy = Math.abs(e.position.y - fireTick.center.y);
            if (dx * dx + dz * dz <= fireTick.radius * fireTick.radius && dy < 3.4) {
              const res = this.enemyManager.applyDamage(
                e,
                fireTick.damage,
                this._upAxis,
                true,
                1.0,
              );
              this.damageDealt += res.appliedDamage;
              this.combatTracker.recordGrenadeHit('thermite', res.appliedDamage);
              if (res.killed) {
                this.handleEnemyKilled(e, GRENADES.thermite.code, this.activeWeaponId, false, true, 'thermite');
              }
            }
          }
        }
        if (this.mode === 'war20' && this.war20Controller) {
          const kList = this.war20Controller.damageBotsInRadius(
            fireTick.center,
            fireTick.radius,
            fireTick.damage,
            'red',
            this.getPlayerCallsign(),
            'blue',
          );
          for (const kv of kList) {
            this.handleWar20PlayerKill(
              null,
              GRENADES.thermite.code,
              this.activeWeaponId,
              false,
              true,
              'thermite',
              kv.victimName,
            );
          }
        }
        if (this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
          const dx = this.rivalDuel.position.x - fireTick.center.x;
          const dz = this.rivalDuel.position.z - fireTick.center.z;
          const dy = Math.abs(this.rivalDuel.position.y - fireTick.center.y);
          if (dx * dx + dz * dz <= fireTick.radius * fireTick.radius && dy < 3.4) {
            const res = this.rivalDuel.applyDamage(fireTick.damage, false);
            this.damageDealt += fireTick.damage;
            this.combatTracker.recordGrenadeHit('thermite', fireTick.damage);
            if (res.killed) {
              this.handleRivalKilledInDuel(GRENADES.thermite.code, this.activeWeaponId, false, true, 'thermite');
            }
          }
        }
      },
      (x, y, z, radius) => {
        this.particleSystem.spawnThermiteEmbers(x, y, z, radius);
      },
    );
  }

  private updateProjectiles(dt: number): void {
    if (!this.collision || !this.enemyManager) return;

    for (let i = this.playerProjectiles.length - 1; i >= 0; i--) {
      const p = this.playerProjectiles[i];
      p.life -= dt;
      p.velocity.y -= 7.5 * dt;

      const stepDist = p.velocity.length() * dt;
      this._projVec.copy(p.velocity).normalize();
      const worldHit = this.collision.raycastWorld(p.position, this._projVec, stepDist + 0.15);

      let impacted = false;
      this._tmpHeadCenter.copy(p.position).addScaledVector(p.velocity, dt);
      let impactPoint = this._tmpHeadCenter;

      if (worldHit) {
        impacted = true;
        impactPoint = worldHit.point;
      } else {
        for (const e of this.enemyManager.enemies) {
          if (e.state === 'dead') continue;
          const centerY = e.archetype.isFlying
            ? e.rig.bodyGroup.position.y
            : e.position.y + e.archetype.colliderHeight * 0.5;
          const dist = Math.hypot(
            impactPoint.x - e.position.x,
            impactPoint.y - centerY,
            impactPoint.z - e.position.z,
          );
          if (dist < e.archetype.colliderRadius + 0.35) {
            impacted = true;
            break;
          }
        }
        if (!impacted && this.mode === 'war20' && this.war20Controller) {
          for (const bot of this.war20Controller.bots) {
            if (!bot.alive || bot.team !== 'red') continue;
            const dist = Math.hypot(
              impactPoint.x - bot.pos.x,
              impactPoint.y - (bot.pos.y + 1.0),
              impactPoint.z - bot.pos.z,
            );
            if (dist < 1.15) {
              impacted = true;
              break;
            }
          }
        }
        if (!impacted && this.mode === 'duel' && this.rivalDuel && this.rivalDuel.alive) {
          const dist = Math.hypot(
            impactPoint.x - this.rivalDuel.position.x,
            impactPoint.y - (this.rivalDuel.position.y + 1.0),
            impactPoint.z - this.rivalDuel.position.z,
          );
          if (dist < 1.15) {
            impacted = true;
          }
        }
      }

      if (impacted || p.life <= 0) {
        if (worldHit) {
          this.particleSystem.spawnSurfaceImpact(
            worldHit.materialType,
            worldHit.point.x,
            worldHit.point.y,
            worldHit.point.z,
            worldHit.normal.x,
            worldHit.normal.y,
            worldHit.normal.z,
            p.colorHex,
            1.35,
          );
        }
        this.detonateExplosion(
          impactPoint,
          p.splashRadius,
          p.damage,
          p.splashFalloff,
          p.shieldDamageMultiplier,
          p.colorHex,
          WEAPONS[p.weaponId],
          false,
        );
        this.scene.remove(p.mesh);
        this.playerProjectiles.splice(i, 1);
      } else {
        p.position.copy(impactPoint);
        p.mesh.position.copy(p.position);
      }
    }

    const playerCenterY = this.playerPos.y + this.currentEyeHeight * 0.65;
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.life -= dt;
      if (ep.gravity) {
        ep.velocity.y -= ep.gravity * dt;
      }
      const stepDist = ep.velocity.length() * dt;
      this._projVec.copy(ep.velocity).normalize();

      const worldHit = this.collision.raycastWorld(ep.position, this._projVec, stepDist);
      if (worldHit || ep.life <= 0) {
        const hitPos = worldHit ? worldHit.point : ep.position;
        if (ep.splashRadius && ep.splashRadius > 0) {
          this.particleSystem.spawnExplosion(
            hitPos.x,
            hitPos.y,
            hitPos.z,
            ep.splashRadius,
            ep.colorHex ?? 0xfacc15,
          );
          if (worldHit) {
            this.particleSystem.spawnSurfaceImpact(
              worldHit.materialType,
              worldHit.point.x,
              worldHit.point.y,
              worldHit.point.z,
              worldHit.normal.x,
              worldHit.normal.y,
              worldHit.normal.z,
              ep.colorHex ?? 0xfacc15,
              1.1,
            );
          }
          this.sound.playExplosion(hitPos.distanceTo(this.playerPos));
          const distToP = Math.hypot(
            hitPos.x - this.playerPos.x,
            hitPos.y - playerCenterY,
            hitPos.z - this.playerPos.z,
          );
          if (distToP < ep.splashRadius) {
            const splashDmg = Math.max(
              4,
              Math.round(ep.damage * (1 - distToP / ep.splashRadius)),
            );
            this.damagePlayer(splashDmg, hitPos.x, hitPos.z);
          }
        } else if (worldHit) {
          this.particleSystem.spawnSurfaceImpact(
            worldHit.materialType,
            worldHit.point.x,
            worldHit.point.y,
            worldHit.point.z,
            worldHit.normal.x,
            worldHit.normal.y,
            worldHit.normal.z,
            ep.colorHex ?? 0xf43f5e,
            0.8,
          );
        }
        this.scene.remove(ep.mesh);
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      ep.position.addScaledVector(ep.velocity, dt);
      ep.mesh.position.copy(ep.position);

      const dx = ep.position.x - this.playerPos.x;
      const dy = ep.position.y - playerCenterY;
      const dz = ep.position.z - this.playerPos.z;
      if (dx * dx + dz * dz < 0.58 * 0.58 && Math.abs(dy) < 0.98) {
        if (ep.splashRadius && ep.splashRadius > 0) {
          this.particleSystem.spawnExplosion(
            ep.position.x,
            ep.position.y,
            ep.position.z,
            ep.splashRadius,
            ep.colorHex ?? 0xfacc15,
          );
          this.sound.playExplosion(0);
        }
        this.damagePlayer(ep.damage, ep.sourceX, ep.sourceZ);
        this.scene.remove(ep.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private detonateExplosion(
    center: THREE.Vector3,
    radius: number,
    maxDamage: number,
    minRatio: number,
    shieldDamageMultiplier: number,
    colorHex: number,
    weaponDef: (typeof WEAPONS)[WeaponId] | null,
    isBarrel: boolean,
  ): void {
    this.particleSystem.spawnExplosion(center.x, center.y, center.z, radius, colorHex);
    this.decalSystem.spawnBlastScorch(center, this._upAxis, radius);
    const distToPlayer = center.distanceTo(this.playerPos);
    this.sound.playExplosion(distToPlayer);

    if (this.enemyManager) {
      let hitCount = 0;
      let killCount = 0;
      const floorY = this.collision ? this.collision.getGroundHeightAt(center.x, center.z, center.y) : 0;
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        this._tmpCenter.set(
          e.position.x,
          e.archetype.isFlying
            ? e.rig.bodyGroup.position.y
            : e.position.y + e.archetype.colliderHeight * 0.5,
          e.position.z,
        );
        const dist = center.distanceTo(this._tmpCenter);
        if (dist <= radius) {
          const t = 1 - dist / radius;
          const dmg = Math.round(maxDamage * THREE.MathUtils.lerp(minRatio, 1, t));
          this._tmpPushDir.subVectors(this._tmpCenter, center).normalize();
          const res = this.enemyManager.applyDamage(
            e,
            dmg,
            this._tmpPushDir,
            true,
            shieldDamageMultiplier,
          );
          if (res.shieldBroken) {
            this.sound.playShieldBreak();
            this.particleSystem.spawnShieldShatter(
              this._tmpCenter.x,
              this._tmpCenter.y,
              this._tmpCenter.z,
            );
            this.shellPool.spawnArmorShards(
              this._tmpCenter.x,
              this._tmpCenter.y,
              this._tmpCenter.z,
              0x38bdf8,
              0x0ea5e9,
              6,
              floorY,
            );
          }
          this.damageDealt += res.appliedDamage;
          if (!isBarrel && weaponDef) {
            this.combatTracker.recordWeaponHit(weaponDef.id, res.appliedDamage, false, hitCount === 0);
          }
          this.pushFloatingDamage(this._tmpCenter, res.appliedDamage, false, res.hitShield);
          hitCount++;
          if (res.killed) {
            killCount++;
            this.shellPool.spawnArmorShards(
              this._tmpCenter.x,
              this._tmpCenter.y,
              this._tmpCenter.z,
              e.archetype.primaryColor,
              e.archetype.visorColor,
              7,
              floorY,
            );
            const label = isBarrel ? 'Fuel Drum' : (weaponDef?.code ?? 'AR-40');
            this.handleEnemyKilled(e, label, weaponDef?.id ?? 'carbine', false, isBarrel, null);
          }
        }
      }
      if (hitCount > 0) {
        this.shotsHit++;
        this.hitMarkerTimer = 0.16;
        this.hitMarkerHeadshot = false;
        if (killCount > 0) this.killMarkerTimer = 0.25;
        this.sound.playHitMarker(false, killCount > 0);
      }
    }

    if (this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
      this._tmpCenter.set(
        this.rivalDuel.position.x,
        this.rivalDuel.position.y + 1.05,
        this.rivalDuel.position.z,
      );
      const rDist = center.distanceTo(this._tmpCenter);
      if (rDist <= radius) {
        const t = 1 - rDist / radius;
        const dmg = Math.round(maxDamage * THREE.MathUtils.lerp(minRatio, 1, t));
        const res = this.rivalDuel.applyDamage(dmg, false);
        this.damageDealt += dmg;
        this.pushFloatingDamage(this._tmpCenter, dmg, false, res.shieldHit);
        this.hitMarkerTimer = 0.16;
        if (res.killed) this.killMarkerTimer = 0.25;
        this.sound.playHitMarker(false, res.killed);
        if (res.killed) {
          const label = isBarrel ? 'Fuel Drum' : (weaponDef?.code ?? 'AR-40');
          this.handleRivalKilledInDuel(label, weaponDef?.id ?? 'carbine', false, isBarrel, null);
        }
      }
    }

    if (this.builtEnv) {
      for (let i = 0; i < this.builtEnv.barrels.length; i++) {
        const b = this.builtEnv.barrels[i];
        if (b.exploded) continue;
        this._tmpPosA.set(b.def.x, b.def.y + 0.7, b.def.z);
        if (this._tmpPosA.distanceTo(center) < radius * 0.85) {
          this.damageBarrel(i, 999);
        }
      }
    }

    if (this.mode === 'war20' && this.war20Controller) {
      const kList = this.war20Controller.damageBotsInRadius(
        center,
        radius,
        maxDamage,
        'red',
        this.getPlayerCallsign(),
        'blue',
      );
      for (const kv of kList) {
        this.handleWar20PlayerKill(
          null,
          weaponDef?.code ?? 'AR-40',
          weaponDef?.id ?? this.activeWeaponId,
          false,
          isBarrel,
          null,
          kv.victimName,
        );
      }
    }

    if (distToPlayer < radius * 0.75) {
      const selfDmg = Math.round((1 - distToPlayer / radius) * 26);
      if (selfDmg > 2) {
        this.damagePlayer(selfDmg, center.x, center.z);
      }
    }
  }

  private damageBarrel(index: number, damage: number): void {
    if (!this.builtEnv) return;
    const b = this.builtEnv.barrels[index];
    if (!b || b.exploded) return;
    b.hp -= damage;
    if (b.hp <= 0) {
      b.exploded = true;
      b.mesh.visible = false;
      b.respawnTimer = 24;
      const center = new THREE.Vector3(b.def.x, b.def.y + 0.7, b.def.z);
      this.detonateExplosion(center, 6.8, 170, 0.35, 1.2, 0xf97316, null, true);
    }
  }

  private awardCredits(amount: number): void {
    const rounded = Math.max(0, Math.round(amount));
    if (rounded <= 0) return;
    this.creditsEarned += rounded;
    this.callbacks.onCreditDelta?.(rounded);
  }

  private pushStatusNotification(
    kind: StatusNotificationKind,
    title: string,
    detail?: string,
    ttlMs = 3400,
    cooldownKey?: string,
    cooldownSec = 3.0,
  ): void {
    const now = performance.now();
    if (cooldownKey) {
      const last = this.statusCooldowns.get(cooldownKey) ?? 0;
      if (now - last < cooldownSec * 1000) return;
      this.statusCooldowns.set(cooldownKey, now);
    }

    this.statusNotifications.unshift({
      id: this.nextEventId++,
      kind,
      title,
      detail,
      timestamp: now,
      ttlMs,
    });
    if (this.statusNotifications.length > 4) {
      this.statusNotifications.length = 4;
    }
  }

  private triggerCallout(text: string): void {
    this.calloutText = text;
    this.calloutTimer = 2.0;
  }

  private handleEnemyKilled(
    enemy: EnemyEntity,
    weaponLabel: string,
    weaponId: WeaponId,
    isHeadshot: boolean,
    isExplosive: boolean,
    grenadeKind: GrenadeId | null = null,
  ): void {
    this.kills++;
    if (isHeadshot) this.headshots++;
    this.currentStreak++;
    if (this.currentStreak > this.bestStreak) this.bestStreak = this.currentStreak;

    const isSlidingKill = this.isSliding;
    const isAirborneKill = !this.isGrounded;

    this.combatTracker.recordKill({
      sourceWeaponId: weaponId,
      grenadeKind,
      isHeadshot,
      isBarrel: isExplosive && !grenadeKind,
      isSliding: isSlidingKill,
      isAirborne: isAirborneKill,
    });

    this.combo++;
    this.comboTimer = 5.5;
    const comboMult = 1 + Math.min(2.0, (this.combo - 1) * 0.15);
    const hsBonus = isHeadshot ? 1.25 * this.modifier.headshotBonusMult : 1.0;
    const maneuverMult = isSlidingKill ? 1.15 : isAirborneKill ? 1.1 : 1.0;
    const points = Math.round(
      enemy.archetype.scoreValue *
        comboMult *
        hsBonus *
        maneuverMult *
        this.difficulty.scoreMultiplier *
        this.modifier.scoreMultiplier,
    );
    this.score += points;

    const suit = getEffectiveSuitStats(this.suitUpgrades);
    const creditGain = Math.round(
      enemy.archetype.creditReward *
        (isHeadshot ? 1.2 : 1.0) *
        (isSlidingKill ? 1.15 : 1.0) *
        this.difficulty.creditMultiplier *
        this.modifier.creditMultiplier *
        suit.creditBonusMult,
    );
    this.awardCredits(creditGain);

    if (suit.killSiphonAmount > 0 && !this.matchEnded) {
      const shieldNeed = Math.max(0, this.maxShield - this.shield);
      const shieldGain = Math.min(shieldNeed, suit.killSiphonAmount);
      this.shield += shieldGain;
      const remHp = suit.killSiphonAmount - shieldGain;
      if (remHp > 0 && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + remHp);
      }
      this.healFlashTimer = 0.2;
    }

    if (isSlidingKill && isHeadshot) {
      this.triggerCallout('Kinetic Slide Headshot +15% CR');
    } else if (isSlidingKill) {
      this.triggerCallout('Kinetic Slide Takedown');
    } else if (isAirborneKill) {
      this.triggerCallout('Aerial Slide-Hop Elimination');
    } else if (this.combo >= 5 && this.combo % 5 === 0) {
      this.triggerCallout(`${this.combo}× Multi-Kill Streak`);
    }

    if (this.currentStreak >= 5 && this.currentStreak % 5 === 0) {
      this.pushStatusNotification(
        'combat',
        `${this.currentStreak}× Elimination Streak`,
        `Combo multiplier ×${comboMult.toFixed(2)}`,
        3200,
      );
    }

    const sourceKind: KillFeedItem['sourceKind'] = grenadeKind
      ? 'grenade'
      : isExplosive
        ? 'barrel'
        : 'weapon';

    this.killFeed.unshift({
      id: this.nextEventId++,
      killerName: this.getPlayerCallsign(),
      killerTeam: 'player',
      victimName: enemy.archetype.name,
      victimTeam: 'hostile',
      weaponId,
      weaponName: weaponLabel,
      sourceKind,
      grenadeId: grenadeKind ?? undefined,
      enemyName: enemy.archetype.name,
      isHeadshot,
      isExplosive,
      isSlidingKill,
      isAirborneKill,
      creditsAwarded: creditGain,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 6) this.killFeed.length = 6;

    if (this.mode === 'range') {
      const nonBossPool = ENEMY_ORDER.filter((t) => t !== 'warden');
      const randomType = nonBossPool[Math.floor(Math.random() * nonBossPool.length)];
      this.pendingSpawns.push({ enemyType: randomType, delay: 2.2 });
    }
  }

  private damagePlayer(amount: number, sourceX: number, sourceZ: number): void {
    if (this.matchEnded) return;
    this.timeSinceLastDamage = 0;
    this.damageTaken += amount;
    this.damageFlashTimer = 0.28;

    const prevShield = this.shield;
    const hitShield = prevShield > 0;
    this.sound.playPlayerHurt(hitShield);

    let rem = amount;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, rem);
      this.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      this.health = Math.max(0, this.health - rem);
    }

    if (prevShield > 0 && this.shield <= 0) {
      this.wasShieldDepleted = true;
      this.pushStatusNotification(
        'warning',
        'Shields Depleted',
        'Armor integrity exposed — evade to recharge',
        3600,
        'shield-broken',
        4,
      );
    }
    if (this.health > 0 && this.health <= 30 && !this.wasLowHealthNotified) {
      this.wasLowHealthNotified = true;
      this.pushStatusNotification(
        'warning',
        'Critical Armor Integrity',
        'Seek Med-Gel pickup immediately',
        4000,
        'low-health',
        6,
      );
    }

    const dx = sourceX - this.playerPos.x;
    const dz = sourceZ - this.playerPos.z;
    const worldAngle = Math.atan2(dx, -dz);
    const relAngle = worldAngle + this.yaw;
    this.damageIndicators.push({
      id: this.nextEventId++,
      angleRad: relAngle,
      intensity: Math.min(1, amount / 25),
      timestamp: performance.now(),
    });

    if (this.health <= 0) {
      if (this.mode === 'duel') {
        if (this.duelPhase === 'fighting' && this.rivalDuel) {
          this.duelRivalScore++;
          this.duelPhase = 'round_end';
          this.duelPhaseTimer = 2.4;
          this.duelLastWinner = 'rival';
          const rivalCallsign = this.rivalDuel.persona.callsign;
          const rivalWeapon = WEAPONS[this.rivalDuel.activeWeaponId];
          this.killFeed.unshift({
            id: this.nextEventId++,
            killerName: rivalCallsign,
            killerTeam: 'hostile',
            victimName: this.getPlayerCallsign(),
            victimTeam: 'player',
            weaponId: rivalWeapon.id,
            weaponName: rivalWeapon.code,
            sourceKind: 'weapon',
            enemyName: this.getPlayerCallsign(),
            isHeadshot: false,
            isExplosive: false,
            isSlidingKill: false,
            isAirborneKill: false,
            creditsAwarded: 0,
            timestamp: performance.now(),
          });
          if (this.killFeed.length > 6) this.killFeed.length = 6;
          this.showWaveBanner(
            `ROUND ${this.duelRoundNumber} LOST`,
            `${rivalCallsign} leads ${this.duelRivalScore}–${this.duelPlayerScore}`,
          );
        }
        return;
      }

      if (this.mode === 'war20' && this.war20Controller) {
        if (this.war20RespawnTimer > 0) return;
        this.war20Controller.blueTickets = Math.max(0, this.war20Controller.blueTickets - 1);
        this.war20Controller.redKills++;
        this.killFeed.unshift({
          id: this.nextEventId++,
          killerName: 'RED VANGUARD',
          killerTeam: 'hostile',
          victimName: this.getPlayerCallsign(),
          victimTeam: 'player',
          weaponId: 'carbine',
          weaponName: 'AR-40',
          sourceKind: 'weapon',
          enemyName: this.getPlayerCallsign(),
          isHeadshot: false,
          isExplosive: false,
          isSlidingKill: false,
          isAirborneKill: false,
          creditsAwarded: 0,
          timestamp: performance.now(),
        });
        if (this.killFeed.length > 6) this.killFeed.length = 6;

        if (this.war20Controller.blueTickets <= 0) {
          this.finishMatch(false);
        } else {
          this.war20RespawnTimer = 3.0;
          this.fireHeld = false;
          this.adsHeld = false;
          this.isAds = false;
          this.isAimingGrenade = false;
          this.showWaveBanner('KIA — REDEPLOYING', 'Respawning at Blue FOB in 3s');
          this.emitHudSnapshot();
        }
        return;
      }

      this.finishMatch(false);
    }
  }

  private updateEnvironmentInteractiveProps(dt: number): void {
    if (!this.builtEnv) return;

    for (const jp of this.builtEnv.jumpPads) {
      jp.ringMesh.position.y = 0.26 + Math.sin(this.elapsedSeconds * 5) * 0.05;
      const dx = this.playerPos.x - jp.def.x;
      const dz = this.playerPos.z - jp.def.z;
      const dy = Math.abs(this.playerPos.y - jp.def.y);
      if (dx * dx + dz * dz < jp.def.radius * jp.def.radius && dy < 1.2 && this.playerVel.y < 6) {
        this.playerVel.y = jp.def.boostY;
        this.playerVel.x += -Math.sin(this.yaw) * jp.def.boostForward;
        this.playerVel.z += -Math.cos(this.yaw) * jp.def.boostForward;
        this.isGrounded = false;
        this.isSliding = false;
        this.isAirMomentumBoosted = true;
        this.sound.playJumpPad();
      }
    }

    for (const b of this.builtEnv.barrels) {
      if (b.exploded) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.exploded = false;
          b.hp = 42;
          b.mesh.visible = true;
        }
      }
    }

    for (const pk of this.builtEnv.pickups) {
      if (!pk.active) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) {
          pk.active = true;
          pk.orbMesh.visible = true;
        }
        continue;
      }

      pk.orbMesh.rotation.y += dt * 2.1;
      pk.orbMesh.position.y = 0.85 + Math.sin(this.elapsedSeconds * 3.2) * 0.14;

      const dx = this.playerPos.x - pk.def.x;
      const dz = this.playerPos.z - pk.def.z;
      const dy = Math.abs(this.playerPos.y - pk.def.y);
      if (dx * dx + dz * dz < 1.45 * 1.45 && dy < 1.7) {
        let consumed = false;
        if (pk.def.kind === 'health' && this.health < this.maxHealth) {
          const heal = Math.round(pk.def.amount * this.difficulty.pickupHealMultiplier);
          this.health = Math.min(this.maxHealth, this.health + heal);
          this.healFlashTimer = 0.25;
          if (this.health > 30) this.wasLowHealthNotified = false;
          this.pushStatusNotification('shield', 'Armor Repaired', `+${heal} Armor Integrity`, 2400);
          consumed = true;
        } else if (pk.def.kind === 'shield' && this.shield < this.maxShield) {
          const boost = Math.round(pk.def.amount * this.difficulty.pickupHealMultiplier);
          this.shield = Math.min(this.maxShield, this.shield + boost);
          if (this.shield >= this.maxShield) this.wasShieldDepleted = false;
          this.healFlashTimer = 0.25;
          this.pushStatusNotification('shield', 'Shield Cell Absorbed', `+${boost} Shield Charge`, 2400);
          consumed = true;
        } else if (pk.def.kind === 'ammo') {
          const suit = getEffectiveSuitStats(this.suitUpgrades);
          for (const id of ALL_WEAPON_ORDER) {
            const st = this.weaponStates.get(id);
            if (!st || !st.unlocked) continue;
            const eff = this.getActiveStats(id);
            if (st.reserveAmmo < eff.maxReserve) {
              st.reserveAmmo = Math.min(
                eff.maxReserve,
                st.reserveAmmo + Math.ceil(eff.magazineSize * 1.25 * suit.ammoPickupMult),
              );
              consumed = true;
            }
          }
          if (this.grenadeCount < this.maxGrenades) {
            this.grenadeCount++;
            consumed = true;
          }
          if (consumed) {
            this.pushStatusNotification('ammo', 'Munitions Resupplied', 'All weapon reserves replenished', 2400);
          }
        } else if (pk.def.kind === 'overdrive') {
          this.overdriveRemaining = pk.def.amount;
          this.hadOverdriveActive = true;
          this.pushStatusNotification(
            'overdrive',
            'Overdrive Engaged',
            '+35% Fire Rate · Infinite Mag · +20% Speed',
            3200,
          );
          consumed = true;
        }

        if (consumed) {
          pk.active = false;
          pk.orbMesh.visible = false;
          pk.respawnTimer = pk.def.respawnTime;
          this.sound.playPickup(pk.def.kind);
        }
      }
    }
  }

  private startWave(num: number): void {
    this.waveNumber = num;
    this.combatTracker.markWaveStarted(this.elapsedSeconds);
    const waveDef =
      this.mode === 'campaign' ? this.sector.waves[num - 1] : generateEndlessWave(num);

    this.waveTitle = waveDef.title;
    this.pendingSpawns = [];

    let accDelay = 0.4;
    let hasBoss = false;
    for (const entry of waveDef.entries) {
      const count = Math.max(1, Math.round(entry.count * this.difficulty.spawnCountMultiplier));
      if (entry.enemyType === 'warden') hasBoss = true;
      for (let i = 0; i < count; i++) {
        this.pendingSpawns.push({
          enemyType: entry.enemyType,
          delay: accDelay,
        });
        accDelay += entry.spawnDelay;
      }
    }

    this.sound.playWaveStart(hasBoss);
    this.showWaveBanner(
      `Wave ${num}${this.mode === 'campaign' ? ` / ${this.totalWaves}` : ''} · ${waveDef.title}`,
      waveDef.subtitle,
    );
  }

  private spawnTrainingRangeSquad(): void {
    if (!this.enemyManager) return;
    const spawns = this.sector.enemySpawns;
    const types: EnemyTypeId[] = [
      'drone',
      'interceptor',
      'gunship',
      'trooper',
      'stalker',
      'breacher',
      'sniper',
      'artillery',
      'heavy',
    ];
    for (let i = 0; i < Math.min(types.length, spawns.length); i++) {
      const sp = spawns[i];
      const t = types[i];
      this.enemyManager.spawnEnemy(t, sp.x, sp.y, sp.z);
    }
  }

  private updateWavesAndEnemies(dt: number): void {
    if (!this.enemyManager) return;

    if (this.pendingSpawns.length > 0) {
      for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
        this.pendingSpawns[i].delay -= dt;
        if (this.pendingSpawns[i].delay <= 0) {
          const req = this.pendingSpawns[i];
          this.pendingSpawns.splice(i, 1);
          this.spawnEnemyAtBestPoint(req.enemyType);
        }
      }
    }

    this._tmpEyePos.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z,
    );

    this.enemyManager.update(
      dt,
      this.elapsedSeconds,
      this.playerPos,
      this._tmpEyePos,
      (shot) => {
        const mat = this.getProjMat(shot.colorHex);
        const mesh = new THREE.Mesh(this.projGeo, mat);
        mesh.scale.setScalar(shot.splashRadius ? 1.55 : shot.isHeavy ? 1.1 : 0.72);
        mesh.position.copy(shot.origin);
        this.scene.add(mesh);

        this.enemyProjectiles.push({
          mesh,
          position: shot.origin,
          velocity: shot.direction.multiplyScalar(shot.speed),
          damage: shot.damage,
          life: shot.gravity ? 4.8 : 3.5,
          sourceX: shot.enemy.position.x,
          sourceZ: shot.enemy.position.z,
          gravity: shot.gravity,
          splashRadius: shot.splashRadius,
          colorHex: shot.colorHex,
        });

        this.sound.playEnemyFire(shot.origin.distanceTo(this.playerPos), shot.isHeavy);
      },
      (distance) => {
        this.sound.playSniperCharge(distance);
      },
    );

    if (
      this.mode !== 'range' &&
      this.pendingSpawns.length === 0 &&
      this.enemyManager.getLivingCount() === 0
    ) {
      if (this.betweenWaveTimer <= 0) {
        this.combatTracker.markWaveCleared(this.elapsedSeconds);
        const bonus =
          this.mode === 'campaign'
            ? this.sector.waves[this.waveNumber - 1]?.bonusScore ?? 500
            : 400 + this.waveNumber * 250;
        const scaledScoreBonus = Math.round(
          bonus * this.difficulty.scoreMultiplier * this.modifier.scoreMultiplier,
        );
        this.score += scaledScoreBonus;
        const waveCredits = Math.round(
          (45 + this.waveNumber * 25) *
            this.difficulty.creditMultiplier *
            this.modifier.creditMultiplier,
        );
        this.awardCredits(waveCredits);

        if (this.mode === 'campaign' && this.waveNumber >= this.totalWaves) {
          this.finishMatch(true);
          return;
        }
        this.betweenWaveTimer = 3.2;
        this.showWaveBanner(
          `Wave ${this.waveNumber} Cleared`,
          `+${scaledScoreBonus} Score · +${waveCredits} Credits · Preparing next hostile wave`,
        );
      } else {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.startWave(this.waveNumber + 1);
        }
      }
    }
  }

  private spawnEnemyAtBestPoint(typeId: EnemyTypeId): void {
    if (!this.enemyManager) return;
    const spec = ENEMY_ARCHETYPES[typeId];
    const spawns = this.sector.enemySpawns;

    let candidates = spawns.filter((sp) => {
      if (spec.isBoss) return sp.tier === 'boss';
      if (spec.isFlying) return sp.tier === 'air' || sp.tier === 'elevated';
      if (typeId === 'sniper') return sp.tier === 'elevated';
      return sp.tier === 'ground' || sp.tier === 'elevated';
    });
    if (candidates.length === 0) candidates = spawns;

    let chosen = candidates[Math.floor(Math.random() * candidates.length)];
    for (let attempt = 0; attempt < 5; attempt++) {
      const c = candidates[Math.floor(Math.random() * candidates.length)];
      const d = Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z);
      if (d > 14) {
        chosen = c;
        break;
      }
    }

    const jitterX = (Math.random() - 0.5) * 2.2;
    const jitterZ = (Math.random() - 0.5) * 2.2;
    this.enemyManager.spawnEnemy(typeId, chosen.x + jitterX, chosen.y, chosen.z + jitterZ);
  }

  private updateCameraTransform(dt: number): void {
    const def = WEAPONS[this.activeWeaponId];

    // Sub-stepped spring-damper landing compression dip (unconditionally stable across frame hitches)
    const dipSubSteps = Math.max(1, Math.min(6, Math.ceil(dt * 120)));
    const dipDt = dt / dipSubSteps;
    for (let i = 0; i < dipSubSteps; i++) {
      const dipForce = -140 * this.cameraLandDip - 18 * this.cameraLandDipVel;
      this.cameraLandDipVel += dipForce * dipDt;
      this.cameraLandDip += this.cameraLandDipVel * dipDt;
    }
    if (!Number.isFinite(this.cameraLandDip) || !Number.isFinite(this.cameraLandDipVel)) {
      this.cameraLandDip = 0;
      this.cameraLandDipVel = 0;
    } else {
      this.cameraLandDip = THREE.MathUtils.clamp(this.cameraLandDip, -0.26, 0.08);
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const speedFov = Math.min(6.5, Math.max(0, horizSpeed - 9.0) * 0.45);
    const camEff = this.getActiveStats(this.activeWeaponId);
    const targetFov = this.isAds
      ? camEff.adsFov
      : this.isSliding
        ? this.settings.fov + 11
        : this.dashImpulseTimer > 0
          ? this.settings.fov + 8
          : this.settings.fov + speedFov;

    if (Number.isFinite(targetFov) && Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight + this.visualStepOffsetY + this.cameraLandDip,
      this.playerPos.z,
    );
    this.camera.rotation.set(
      this.pitch + this.recoilPitchOffset,
      this.yaw + this.recoilYawOffset,
      this.cameraRoll,
      'YXZ',
    );
  }

  private startReload(): void {
    if (this.isReloading) return;
    const eff = this.getActiveStats(this.activeWeaponId);
    const state = this.weaponStates.get(this.activeWeaponId)!;
    if (state.magAmmo >= eff.magazineSize || state.reserveAmmo <= 0) return;

    const isEmptyReload = state.magAmmo === 0;
    const tacticalScale = isEmptyReload ? 1.0 : 0.85;
    const wasAds = this.isAds;
    this.isReloading = true;
    this.isInspecting = false;
    this.inspectTimer = 0;
    this.isAds = false;
    this.reloadTotal =
      eff.reloadTime * tacticalScale * (this.overdriveRemaining > 0 ? 0.65 : 1.0);
    this.reloadTimer = this.reloadTotal;
    this.sound.playReloadStart(this.activeWeaponId, this.reloadTotal, isEmptyReload);
    this.weaponController.triggerReload(this.reloadTotal, isEmptyReload);
    if (wasAds) {
      this.emitHudSnapshot();
    }
  }

  private finishReload(): void {
    this.isReloading = false;
    const eff = this.getActiveStats(this.activeWeaponId);
    const state = this.weaponStates.get(this.activeWeaponId)!;
    const needed = eff.magazineSize - state.magAmmo;
    const transfer = Math.min(needed, state.reserveAmmo);
    state.magAmmo += transfer;
    state.reserveAmmo -= transfer;
    this.sound.playReloadFinish();
  }

  public switchWeapon(id: WeaponId): void {
    const st = this.weaponStates.get(id);
    if (!st || !st.unlocked) return;

    this.activeHotbarKind = 'weapon';
    if (id === this.activeWeaponId) {
      if (this.isAimingGrenade || this.isGrenadeEquipped) {
        this.isGrenadeEquipped = false;
        this.isAimingGrenade = false;
        this.sound.playWeaponSwitch();
      }
      this.emitHudSnapshot();
      return;
    }

    const eff = this.getActiveStats(id);
    this.activeWeaponId = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isInspecting = false;
    this.inspectTimer = 0;
    this.isGrenadeEquipped = false;
    this.isAimingGrenade = false;
    this.grenadeRecoverTimer = 0;
    this.railChargeTimer = 0;
    this.spinUpTimer = 0;
    this.fireCooldown = Math.min(this.fireCooldown, eff.drawTime);
    this.isAds = this.adsHeld && !this.paused && !this.matchEnded;
    this.drawTimer = eff.drawTime;
    this.weaponController.setActiveWeapon(id, false, eff.drawTime);
    this.sound.playWeaponSwitch();
    this.emitHudSnapshot();
  }

  public selectHotbarSlot(slotIndex: number): void {
    if (this.mode === 'war20') return;
    const item = this.hotbarOrder[slotIndex] ?? DEFAULT_HOTBAR_ORDER[slotIndex];
    if (!item) return;

    if (item === 'gun0' || item === 'gun1' || item === 'gun2') {
      const gunIdx = item === 'gun0' ? 0 : item === 'gun1' ? 1 : 2;
      const weaponId = this.normalSelectedGuns[gunIdx];
      if (weaponId && this.weaponStates.get(weaponId)?.unlocked) {
        this.switchWeapon(weaponId);
      }
      return;
    }

    if (item === 'grenade') {
      this.activeHotbarKind = 'grenade';
      this.isReloading = false;
      this.reloadTimer = 0;
      this.isInspecting = false;
      this.inspectTimer = 0;
      this.isAds = false;
      this.adsHeld = false;
      this.fireHeld = false;
      this.isGrenadeEquipped = true;
      this.isAimingGrenade = this.grenadeCount > 0;
      if (this.grenadeCount > 0) {
        this.sound.playGrenadePin();
      } else {
        this.sound.playWeaponSwitch();
      }
      this.emitHudSnapshot();
      return;
    }

    if (item === 'knife') {
      this.activeHotbarKind = 'knife';
      this.isReloading = false;
      this.reloadTimer = 0;
      this.isInspecting = false;
      this.inspectTimer = 0;
      this.isAds = false;
      this.adsHeld = false;
      this.fireHeld = false;
      this.isGrenadeEquipped = false;
      this.isAimingGrenade = false;
      this.sound.playWeaponSwitch();
      this.emitHudSnapshot();
    }
  }

  public toggleGrenadeEquip(): void {
    if (this.grenadeCount <= 0) {
      this.isGrenadeEquipped = false;
      this.isAimingGrenade = false;
      this.sound.playDryFire();
      this.emitHudSnapshot();
      return;
    }
    if (this.isAimingGrenade) {
      this.isGrenadeEquipped = false;
      this.isAimingGrenade = false;
      this.activeHotbarKind = 'weapon';
      this.sound.playWeaponSwitch();
    } else {
      this.isReloading = false;
      this.reloadTimer = 0;
      this.isInspecting = false;
      this.inspectTimer = 0;
      this.isAds = false;
      this.isGrenadeEquipped = true;
      this.isAimingGrenade = true;
      this.activeHotbarKind = 'grenade';
      this.sound.playGrenadePin();
    }
    this.emitHudSnapshot();
  }

  private cycleGrenadeType(): void {
    const idx = GRENADE_ORDER.indexOf(this.activeGrenadeId);
    const nextIdx = (idx + 1) % GRENADE_ORDER.length;
    this.activeGrenadeId = GRENADE_ORDER[nextIdx];
    this.sound.playUiClick();
    this.emitHudSnapshot();
  }

  private releaseThrownGrenade(fromClick = false): void {
    if (!this.isAimingGrenade) return;
    if (this.grenadeCount <= 0) {
      this.isAimingGrenade = false;
      this.isGrenadeEquipped = false;
      this.sound.playDryFire();
      this.emitHudSnapshot();
      return;
    }

    this.grenadeCount--;
    this._rayOrigin.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z,
    );
    this._camEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._camQuat.setFromEuler(this._camEuler);
    this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();

    this.grenadeSystem.spawnGrenade(
      this.activeGrenadeId,
      this._rayOrigin,
      this._rayDir,
      this.playerVel,
    );
    this.combatTracker.recordGrenadeThrown(this.activeGrenadeId);
    this.weaponController.triggerGrenadeThrow();
    this.sound.playGrenadeThrow();

    if (fromClick && this.isGrenadeEquipped && this.grenadeCount > 0) {
      this.isAimingGrenade = true;
    } else if (this.activeHotbarKind === 'grenade' && this.isGrenadeEquipped) {
      this.isAimingGrenade = false;
      this.isGrenadeEquipped = true;
    } else {
      this.isAimingGrenade = false;
      this.isGrenadeEquipped = false;
      this.grenadeRecoverTimer = 0.22;
      this.activeHotbarKind = 'weapon';
    }
    this.emitHudSnapshot();
  }

  private triggerDash(): void {
    if (this.dashCharges <= 0 || this.dashImpulseTimer > 0) return;
    const kb = this.settings.keybinds;
    this.dashCharges--;
    this.dashImpulseTimer = 0.16;
    this.combatTracker.recordDash();

    const fwd =
      (this.isActionHeld(kb.moveForward) ? 1 : 0) - (this.isActionHeld(kb.moveBackward) ? 1 : 0);
    const strafe =
      (this.isActionHeld(kb.moveRight) ? 1 : 0) - (this.isActionHeld(kb.moveLeft) ? 1 : 0);

    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    if (fwd === 0 && strafe === 0) {
      this.dashDir.copy(this._fwd);
    } else {
      this.dashDir
        .set(
          this._fwd.x * fwd + this._right.x * strafe,
          0,
          this._fwd.z * fwd + this._right.z * strafe,
        )
        .normalize();
    }
    this.sound.playDash();
  }

  private showWaveBanner(text: string, subtext: string): void {
    this.waveBannerText = text;
    this.waveBannerSubtext = subtext;
    this.waveBannerTimer = 3.2;
  }

  private pushFloatingDamage(
    worldPos: THREE.Vector3,
    amount: number,
    isHeadshot: boolean,
    isShield: boolean,
  ): void {
    this.floatingDamages.push({
      id: this.nextEventId++,
      worldPos: worldPos.clone(),
      amount,
      isHeadshot,
      isShield,
      life: 0.72,
      maxLife: 0.72,
    });
    if (this.floatingDamages.length > 18) this.floatingDamages.shift();
  }

  private finishMatch(victory: boolean): void {
    this.matchEnded = true;
    this.running = false;
    this.stopLoop();
    this.sound.stopAmbient();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }

    if (victory) {
      const victoryBonus =
        this.mode === 'duel'
          ? Math.round(120 * this.duelDifficulty.creditMultiplier)
          : this.mode === 'war20'
            ? Math.round(180 * this.difficulty.creditMultiplier)
            : Math.round(120 * this.difficulty.creditMultiplier * this.modifier.creditMultiplier);
      this.awardCredits(victoryBonus);
    }

    this.callbacks.onMatchEnd({
      sectorId: this.sector.id,
      mode: this.mode,
      difficulty: this.difficulty.id,
      duelDifficultyLabel: this.mode === 'duel' ? this.duelDifficulty.label : undefined,
      modifierId: this.modifier.id,
      score: this.score,
      creditsEarned: this.creditsEarned,
      kills: this.kills,
      headshots: this.headshots,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      wavesCleared: victory ? this.totalWaves : Math.max(0, this.waveNumber - 1),
      totalWaves: this.totalWaves,
      bestStreak: this.bestStreak,
      elapsedSeconds: this.elapsedSeconds,
      victory,
      breakdown: this.combatTracker.buildBreakdown(),
      duelSummary:
        this.mode === 'duel' && this.rivalDuel
          ? {
              rivalName: this.rivalDuel.persona.callsign,
              playerWins: this.duelPlayerScore,
              rivalWins: this.duelRivalScore,
              roundsToWin: this.duelRoundsToWin,
              difficultyLabel: this.duelDifficulty.label,
            }
          : undefined,
      war20Summary:
        this.mode === 'war20' && this.war20Controller
          ? {
              blueTickets: this.war20Controller.blueTickets,
              redTickets: this.war20Controller.redTickets,
              blueKills: this.war20Controller.blueKills,
              redKills: this.war20Controller.redKills,
              equippedWeaponId: this.activeWeaponId,
            }
          : undefined,
    });
  }

  private emitHudSnapshot(): void {
    const def = WEAPONS[this.activeWeaponId];
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const spreadPx = Math.round(this.smoothedCrosshairSpreadPx);

    const radarRange = this.mode === 'war20' ? 190 : 34;
    const radarBlips: RadarBlip[] = [];
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);

    if (this.enemyManager) {
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.position.x - this.playerPos.x;
        const dz = e.position.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / radarRange;
        const rz = (dx * sinY + dz * cosY) / radarRange;
        const mag = Math.hypot(rx, rz);
        const clampedX = mag > 0.94 ? (rx / mag) * 0.94 : rx;
        const clampedZ = mag > 0.94 ? (rz / mag) * 0.94 : rz;
        radarBlips.push({
          x: clampedX,
          z: clampedZ,
          kind: e.archetype.isBoss ? 'boss' : 'enemy',
          color: e.archetype.isBoss ? '#FACC15' : '#EF4444',
          isElevated: Math.abs(e.position.y - this.playerPos.y) > 2.2,
        });
      }
    }

    if (this.mode === 'war20' && this.war20Controller) {
      const uavActive = this.war20UavRemaining > 0;
      const effectiveRadarRange = uavActive ? 420 : radarRange;
      for (const bot of this.war20Controller.bots) {
        if (!bot.alive) continue;
        if (bot.team === 'red' && !uavActive) {
          const distSq =
            (bot.pos.x - this.playerPos.x) ** 2 + (bot.pos.z - this.playerPos.z) ** 2;
          if (distSq > 220 * 220) continue;
        }
        const dx = bot.pos.x - this.playerPos.x;
        const dz = bot.pos.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / effectiveRadarRange;
        const rz = (dx * sinY + dz * cosY) / effectiveRadarRange;
        const mag = Math.hypot(rx, rz);
        const clampedX = mag > 0.94 ? (rx / mag) * 0.94 : rx;
        const clampedZ = mag > 0.94 ? (rz / mag) * 0.94 : rz;
        radarBlips.push({
          x: clampedX,
          z: clampedZ,
          kind: bot.team === 'blue' ? 'ally' : 'enemy',
          color: bot.team === 'blue' ? '#38BDF8' : uavActive ? '#FBBF24' : '#EF4444',
          isElevated: Math.abs(bot.pos.y - this.playerPos.y) > 4.5,
        });
      }
      for (const sec of this.war20Controller.sectors) {
        const dx = sec.x - this.playerPos.x;
        const dz = sec.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / effectiveRadarRange;
        const rz = (dx * sinY + dz * cosY) / effectiveRadarRange;
        const mag = Math.hypot(rx, rz);
        radarBlips.push({
          x: mag > 0.92 ? (rx / mag) * 0.92 : rx,
          z: mag > 0.92 ? (rz / mag) * 0.92 : rz,
          kind: 'waypoint',
          color:
            sec.owner === 'blue' ? '#38BDF8' : sec.owner === 'red' ? '#EF4444' : '#FACC15',
          isElevated: false,
        });
      }
    }

    if (this.rivalDuel && this.rivalDuel.alive) {
      const dx = this.rivalDuel.position.x - this.playerPos.x;
      const dz = this.rivalDuel.position.z - this.playerPos.z;
      const rx = (dx * cosY - dz * sinY) / radarRange;
      const rz = (dx * sinY + dz * cosY) / radarRange;
      const mag = Math.hypot(rx, rz);
      radarBlips.push({
        x: mag > 0.94 ? (rx / mag) * 0.94 : rx,
        z: mag > 0.94 ? (rz / mag) * 0.94 : rz,
        kind: 'rival',
        color: '#FF3B5C',
        isElevated: Math.abs(this.rivalDuel.position.y - this.playerPos.y) > 2.2,
      });
    }

    if (this.builtEnv) {
      for (const pk of this.builtEnv.pickups) {
        if (!pk.active) continue;
        const dx = pk.def.x - this.playerPos.x;
        const dz = pk.def.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / radarRange;
        const rz = (dx * sinY + dz * cosY) / radarRange;
        if (rx * rx + rz * rz <= 0.95) {
          radarBlips.push({
            x: rx,
            z: rz,
            kind: 'pickup',
            color:
              pk.def.kind === 'health'
                ? '#10B981'
                : pk.def.kind === 'shield'
                  ? '#06B6D4'
                  : '#F59E0B',
            isElevated: false,
          });
        }
      }
    }

    for (const gr of this.grenadeSystem.activeGrenades) {
      const dx = gr.position.x - this.playerPos.x;
      const dz = gr.position.z - this.playerPos.z;
      const rx = (dx * cosY - dz * sinY) / radarRange;
      const rz = (dx * sinY + dz * cosY) / radarRange;
      if (rx * rx + rz * rz <= 0.95) {
        radarBlips.push({
          x: rx,
          z: rz,
          kind: 'grenade',
          color: gr.def.accentHexStr,
          isElevated: false,
        });
      }
    }

    if (this.mode !== 'war20') {
      for (const sk of this.stuckKnives) {
        const dx = sk.position.x - this.playerPos.x;
        const dz = sk.position.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / radarRange;
        const rz = (dx * sinY + dz * cosY) / radarRange;
        const mag = Math.hypot(rx, rz);
        radarBlips.push({
          x: mag > 0.94 ? (rx / mag) * 0.94 : rx,
          z: mag > 0.94 ? (rz / mag) * 0.94 : rz,
          kind: 'knife',
          color: '#22D3EE',
          isElevated: false,
        });
      }
    }

    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const projectedDamages: FloatingDamageNumber[] = [];
    for (const fd of this.floatingDamages) {
      this._projVec.copy(fd.worldPos).project(this.camera);
      if (this._projVec.z > 1) continue;
      projectedDamages.push({
        id: fd.id,
        screenX: ((this._projVec.x + 1) / 2) * w,
        screenY: ((-this._projVec.y + 1) / 2) * h,
        amount: fd.amount,
        isHeadshot: fd.isHeadshot,
        isShield: fd.isShield,
        opacity: Math.max(0, fd.life / fd.maxLife),
      });
    }

    const boss = this.enemyManager?.getActiveBoss();
    const kb = this.settings.keybinds;

    const duelState: DuelHudState | null =
      this.mode === 'duel' && this.rivalDuel
        ? {
            rivalName: this.rivalDuel.persona.callsign,
            rivalTitle: this.rivalDuel.persona.title,
            difficultyLabel: this.duelDifficulty.label,
            rivalWeaponId: this.rivalDuel.activeWeaponId,
            rivalHp: Math.ceil(this.rivalDuel.hp),
            rivalMaxHp: this.rivalDuel.maxHp,
            rivalShield: Math.ceil(this.rivalDuel.shield),
            rivalMaxShield: this.rivalDuel.maxShield,
            rivalIsSliding: this.rivalDuel.isSliding,
            playerWins: this.duelPlayerScore,
            rivalWins: this.duelRivalScore,
            roundsToWin: this.duelRoundsToWin,
            currentRound: this.duelRoundNumber,
            roundPhase: this.duelPhase,
            roundCountdown: Math.max(0, this.duelPhaseTimer),
            lastRoundWinner: this.duelLastWinner,
          }
        : null;

    const war20Hud = this.buildWar20HudState();
    const resolvedHotbarKind: ActiveHotbarKind =
      this.mode === 'war20' ? 'weapon' : this.activeHotbarKind;

    const hotbarSlots = this.hotbarOrder.map((item, slotIndex) => {
      if (item === 'knife') {
        return {
          slotIndex,
          item,
          kind: 'knife' as ActiveHotbarKind,
          label: 'K-TAC BLADE',
          sublabel: 'LMB Throw · RMB Stab',
          ammoCount: this.throwingKnifeCount,
          maxAmmo: this.maxThrowingKnives,
          isActive: resolvedHotbarKind === 'knife',
        };
      }
      if (item === 'grenade') {
        const gDef = GRENADES[this.activeGrenadeId];
        return {
          slotIndex,
          item,
          kind: 'grenade' as ActiveHotbarKind,
          label: gDef.code,
          sublabel: gDef.name,
          ammoCount: this.grenadeCount,
          maxAmmo: this.maxGrenades,
          isActive: resolvedHotbarKind === 'grenade',
        };
      }
      const gunIdx = item === 'gun0' ? 0 : item === 'gun1' ? 1 : 2;
      const wid = this.normalSelectedGuns[gunIdx] ?? 'carbine';
      const wDef = WEAPONS[wid];
      const st = this.weaponStates.get(wid);
      return {
        slotIndex,
        item,
        kind: 'weapon' as ActiveHotbarKind,
        weaponId: wid,
        label: wDef.code,
        sublabel: wDef.name,
        ammoCount: st?.magAmmo ?? 0,
        maxAmmo: st?.reserveAmmo ?? 0,
        isActive: resolvedHotbarKind === 'weapon' && this.activeWeaponId === wid,
      };
    });

    const snapshot: HudSnapshot = {
      mode: this.mode,
      playerCallsign: this.getPlayerCallsign(),
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      shield: Math.ceil(this.shield),
      maxShield: this.maxShield,
      stamina: Math.round(this.stamina),
      moveSpeedMps: Number(horizSpeed.toFixed(1)),
      peakSpeedMps: this.combatTracker.getPeakSpeed(),
      dashCharges: this.dashCharges,
      maxDashCharges: this.maxDashCharges,
      dashCooldownRatio:
        this.dashCharges < this.maxDashCharges
          ? this.dashRechargeTimer / Math.max(0.2, this.dashCooldown)
          : 1,
      slideCooldownRatio: 1 - this.slideCooldownTimer / SLIDE_COOLDOWN_SEC,
      isSprinting: this.isActionHeld(kb.sprint) && this.isActionHeld(kb.moveForward),
      isCrouching: this.isCrouching,
      isSliding: this.isSliding,
      isAds: this.isAds,
      isReloading: this.isReloading,
      isInspecting: this.isInspecting,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / Math.max(0.1, this.reloadTotal) : 0,
      chargeProgress:
        def.ballistics.chargeTime > 0
          ? Math.min(1, this.railChargeTimer / def.ballistics.chargeTime)
          : 0,
      spinUpProgress:
        def.ballistics.spinUpTime > 0
          ? Math.min(1, this.spinUpTimer / def.ballistics.spinUpTime)
          : 0,
      overdriveRemaining: this.overdriveRemaining,
      activeWeaponId: this.activeWeaponId,
      activeScopeMode: this.getActiveStats(this.activeWeaponId).scopeMode,
      activeOpticShortName: this.getActiveStats(this.activeWeaponId).opticShortName,
      activeHotbarKind: resolvedHotbarKind,
      hotbarSlots,
      weapons: ALL_WEAPON_ORDER.map((id) => ({ ...this.weaponStates.get(id)! })),
      activeGrenadeId: this.activeGrenadeId,
      grenadeCount: this.grenadeCount,
      maxGrenades: this.maxGrenades,
      grenadeRechargeRatio:
        this.grenadeCount < this.maxGrenades
          ? this.grenadeRechargeTimer / Math.max(0.5, this.grenadeRechargeTime)
          : 1,
      isAimingGrenade: this.isAimingGrenade,
      throwingKnifeCount: this.mode === 'war20' ? 0 : this.throwingKnifeCount,
      maxThrowingKnives: this.mode === 'war20' ? 0 : this.maxThrowingKnives,
      knifeCooldownRatio: Math.max(0, Math.min(1, 1 - this.knifeMeleeCooldown / 0.55)),
      currentSpreadPx: spreadPx,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      killMarkerTimer: this.killMarkerTimer,
      damageFlashTimer: this.damageFlashTimer,
      healFlashTimer: this.healFlashTimer,
      score: this.score,
      creditsEarned: this.creditsEarned,
      combo: this.combo,
      comboTimerRatio: Math.max(0, this.comboTimer / 5.5),
      waveNumber: this.waveNumber,
      totalWaves: this.totalWaves,
      waveTitle: this.waveTitle,
      enemiesRemaining: (this.enemyManager?.getLivingCount() ?? 0) + this.pendingSpawns.length,
      waveBannerText: this.waveBannerText,
      waveBannerSubtext: this.waveBannerSubtext,
      calloutText: this.calloutText,
      interactionPrompt: this.computeInteractionPrompt(),
      pointerLocked: this.pointerLocked,
      fps: this.currentFps,
      elapsedSeconds: this.elapsedSeconds,
      kills: this.kills,
      headshots: this.headshots,
      slideKills: this.combatTracker.getSlideKills(),
      accuracy:
        this.shotsFired > 0
          ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100))
          : 0,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.yaw,
      radarBlips,
      killFeed: [...this.killFeed],
      statusNotifications: [...this.statusNotifications],
      damageIndicators: [...this.damageIndicators],
      floatingDamages: projectedDamages,
      activeBoss: boss
        ? {
            name: boss.archetype.name,
            hp: boss.hp,
            maxHp: boss.maxHp,
            shield: boss.shield,
            maxShield: boss.maxShield,
          }
        : null,
      duelState,
      war20: war20Hud,
    };

    this.callbacks.onHudUpdate(snapshot);
  }

  private getActiveStats(id: WeaponId) {
    const att =
      this.mode === 'war20'
        ? (this.war20Attachments[id] ?? getDefaultAttachmentsForWeapon(id))
        : (this.normalAttachments[id] ?? getDefaultAttachmentsForWeapon(id));
    return getEffectiveWeaponStats(WEAPONS[id], this.weaponUpgrades[id], att);
  }

  private getPlayerCallsign(): string {
    return this.settings.playerCallsign?.trim().toUpperCase() || 'VIPER-1';
  }

  private resetPlayerLoadoutAndVitals(singleWeaponId?: WeaponId): void {
    const suit = getEffectiveSuitStats(this.suitUpgrades);
    this.maxDashCharges = suit.maxDashCharges;
    this.dashCharges = suit.maxDashCharges;
    this.dashCooldown = suit.dashCooldown;
    this.dashRechargeTimer = 0;
    this.stamina = 100;

    this.maxHealth = suit.maxHealth;
    this.health = suit.maxHealth;
    this.maxShield = Math.round(suit.maxShield * this.modifier.playerShieldScale);
    this.shield = this.maxShield;
    this.shieldRegenRate = suit.shieldRegenRate;
    this.shieldRegenDelay = suit.shieldRegenDelay;
    this.timeSinceLastDamage = 10;
    this.overdriveRemaining = 0;

    this.maxGrenades = suit.maxGrenades + this.modifier.extraGrenades;
    this.grenadeCount = this.maxGrenades;
    this.grenadeRechargeTime = suit.grenadeRechargeTime * this.modifier.grenadeCooldownScale;
    this.grenadeRechargeTimer = 0;
    this.isAimingGrenade = false;
    this.isGrenadeEquipped = false;
    this.grenadeRecoverTimer = 0;

    // Clear lingering thrown/stuck knives between rounds/starts
    for (const tk of this.thrownKnives) this.scene.remove(tk.mesh);
    this.thrownKnives = [];
    for (const sk of this.stuckKnives) this.scene.remove(sk.mesh);
    this.stuckKnives = [];
    this.knifeMeleeCooldown = 0;

    const isSingleGun = this.mode === 'war20';
    this.throwingKnifeCount = isSingleGun ? 0 : this.maxThrowingKnives;

    const validLoadout =
      this.normalSelectedGuns.length === 3
        ? this.normalSelectedGuns
        : (['carbine', 'shotgun', 'railgun'] as [WeaponId, WeaponId, WeaponId]);
    const chosen: WeaponId = isSingleGun ? (singleWeaponId ?? 'carbine') : validLoadout[0];

    this.weaponStates.clear();
    for (const id of ALL_WEAPON_ORDER) {
      const eff = this.getActiveStats(id);
      const isUnlocked = isSingleGun ? id === chosen : validLoadout.includes(id);
      this.weaponStates.set(id, {
        id,
        magAmmo: eff.magazineSize,
        reserveAmmo: eff.startingReserve,
        unlocked: isUnlocked,
      });
    }
    this.activeWeaponId = chosen;
    this.activeHotbarKind = 'weapon';
    const initialDrawTime = this.getActiveStats(chosen).drawTime;
    this.weaponController.setActiveWeapon(chosen, true, initialDrawTime);
    this.weaponController.applyWeaponUpgrades(this.weaponUpgrades);

    if (isSingleGun) {
      for (const id of ALL_WEAPON_ORDER) {
        this.weaponController.applyWeaponAttachments(
          id,
          this.war20Attachments[id] ?? getDefaultAttachmentsForWeapon(id),
        );
      }
    } else {
      for (const id of validLoadout) {
        this.weaponController.applyWeaponAttachments(
          id,
          this.normalAttachments[id] ?? getDefaultAttachmentsForWeapon(id),
        );
      }
    }
    this.fireCooldown = 0;
    this.drawTimer = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isInspecting = false;
    this.inspectTimer = 0;
    this.railChargeTimer = 0;
    this.spinUpTimer = 0;
    this.currentBloom = 0;
    this.recoilPitchOffset = 0;
    this.recoilYawOffset = 0;
    this.adsHeld = false;
    this.isAds = false;
    this.fireHeld = false;
  }

  // =========================================================================
  // 1v1 ADAPTIVE AI RIVAL DUEL MODE (5 DIFFICULTIES · FULL PLAYER PARITY)
  // =========================================================================

  public startDuel(
    sectorId: SectorId,
    duelDifficultyId: DuelDifficultyId,
    rivalId: RivalPersonaId,
    roundsToWin = 4,
    loadout?: {
      guns: [WeaponId, WeaponId, WeaponId];
      hotbarOrder: HotbarSlotItem[];
      attachments: Partial<Record<WeaponId, EquippedAttachments>>;
    },
  ): void {
    this.clearCurrentMatch();

    this.camera.far = 320;
    this.camera.updateProjectionMatrix();

    this.sector = SECTORS[sectorId];
    this.mode = 'duel';
    this.duelDifficulty = DUEL_DIFFICULTIES[duelDifficultyId] ?? DUEL_DIFFICULTIES.veteran;
    this.difficulty = DIFFICULTIES.veteran;
    this.modifier = ARENA_MODIFIERS.standard;
    this.war20Attachments = {};
    if (loadout) {
      this.normalSelectedGuns = [...loadout.guns];
      this.hotbarOrder = loadout.hotbarOrder.length === 5 ? [...loadout.hotbarOrder] : [...DEFAULT_HOTBAR_ORDER];
      this.normalAttachments = { ...loadout.attachments };
    }
    this.combatTracker.reset();

    this.scene.background = new THREE.Color(this.sector.skyColor);
    this.scene.fog = new THREE.FogExp2(this.sector.fogColor, this.sector.fogDensity);

    const builder = new EnvironmentBuilder(this.textures);
    const shadows = !this.isSoftwareGl && this.settings.shadowsEnabled;
    this.builtEnv = builder.build(this.sector, shadows);
    this.scene.add(this.builtEnv.root);

    this.collision = new CollisionSystem(this.sector);
    this.grenadeSystem.setCollision(this.collision);
    this.enemyManager = new EnemyManager(
      this.scene,
      this.enemyModelFactory,
      this.collision,
      this.difficulty,
    );

    const persona = RIVAL_PERSONAS[rivalId] ?? RIVAL_PERSONAS.kraken;
    this.duelRivalId = persona.id;
    this.duelRoundsToWin = Math.max(1, Math.min(7, roundsToWin));
    this.duelPlayerScore = 0;
    this.duelRivalScore = 0;
    this.duelRoundNumber = 1;
    this.duelLastWinner = null;

    this.rivalDuel = new RivalDuelController(
      this.scene,
      persona,
      this.collision,
      this.sector.jumpPads,
      this.duelDifficulty,
    );

    this.score = 0;
    this.creditsEarned = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.currentStreak = 0;
    this.bestStreak = 0;
    this.elapsedSeconds = 0;
    this.matchEnded = false;

    this.killFeed = [];
    this.statusNotifications = [];
    this.statusCooldowns.clear();
    this.damageIndicators = [];
    this.floatingDamages = [];
    this.pendingSpawns = [];
    this.totalWaves = this.duelRoundsToWin;
    this.waveNumber = 1;
    this.waveTitle = `1v1 vs ${persona.callsign}`;

    this.resetDuelRound();

    this.sound.init();
    this.sound.startAmbient();
    this.running = true;
    this.paused = false;
    this.lastTimeMs = performance.now();
    this.emitHudSnapshot();
    this.startLoop();
  }

  private resetDuelRound(): void {
    if (!this.collision || !this.rivalDuel) return;
    this.resetPlayerLoadoutAndVitals();

    for (const p of this.playerProjectiles) this.scene.remove(p.mesh);
    this.playerProjectiles = [];
    for (const ep of this.enemyProjectiles) this.scene.remove(ep.mesh);
    this.enemyProjectiles = [];
    this.grenadeSystem.clear();
    this.grenadeSystem.setCollision(this.collision);

    this.playerPos.set(
      this.sector.playerSpawn.x,
      this.sector.playerSpawn.y,
      this.sector.playerSpawn.z,
    );
    this.playerVel.set(0, 0, 0);
    this.yaw = this.sector.playerYaw;
    this.pitch = 0;
    this.currentEyeHeight = STAND_EYE_HEIGHT;
    this.isGrounded = true;
    this.isSliding = false;
    this.isCrouching = false;

    // Pick enemy spawn furthest from player
    let bestSpawn = this.sector.enemySpawns[0];
    let bestDist = -1;
    for (const sp of this.sector.enemySpawns) {
      const d = Math.hypot(sp.x - this.playerPos.x, sp.z - this.playerPos.z);
      if (sp.tier !== 'air' && d > bestDist) {
        bestDist = d;
        bestSpawn = sp;
      }
    }
    const rX = bestSpawn ? bestSpawn.x : 0;
    const rY = bestSpawn ? bestSpawn.y : 0;
    const rZ = bestSpawn ? bestSpawn.z : -20;
    const facePlayerYaw = Math.atan2(this.playerPos.x - rX, this.playerPos.z - rZ);
    this.rivalDuel.resetForRound(rX, rY, rZ, facePlayerYaw);

    this.duelPhase = 'intro';
    this.duelPhaseTimer = 2.0;
    this.waveNumber = this.duelRoundNumber;
    this.sound.playWaveStart(false);
    this.showWaveBanner(
      `ROUND ${this.duelRoundNumber} · ${this.duelDifficulty.label.toUpperCase()}`,
      `${this.getPlayerCallsign()} vs ${this.rivalDuel.persona.callsign} (First to ${this.duelRoundsToWin})`,
    );
  }

  private handleRivalKilledInDuel(
    weaponLabel: string,
    weaponId: WeaponId,
    isHeadshot: boolean,
    isExplosive: boolean,
    grenadeKind: GrenadeId | null,
  ): void {
    if (!this.rivalDuel || this.duelPhase !== 'fighting') return;
    this.kills++;
    if (isHeadshot) this.headshots++;
    this.currentStreak++;
    if (this.currentStreak > this.bestStreak) this.bestStreak = this.currentStreak;

    this.duelPlayerScore++;
    this.duelLastWinner = 'player';
    this.duelPhase = 'round_end';
    this.duelPhaseTimer = 2.2;

    const suit = getEffectiveSuitStats(this.suitUpgrades);
    const creditGain = Math.round(
      110 * this.duelDifficulty.creditMultiplier * (isHeadshot ? 1.25 : 1.0) * suit.creditBonusMult,
    );
    this.score += Math.round(500 * this.duelDifficulty.scoreMultiplier);
    this.awardCredits(creditGain);

    if (suit.killSiphonAmount > 0 && !this.matchEnded) {
      const shieldNeed = Math.max(0, this.maxShield - this.shield);
      const shieldGain = Math.min(shieldNeed, suit.killSiphonAmount);
      this.shield += shieldGain;
      const remHp = suit.killSiphonAmount - shieldGain;
      if (remHp > 0 && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + remHp);
      }
      this.healFlashTimer = 0.2;
    }

    this.killFeed.unshift({
      id: this.nextEventId++,
      killerName: this.getPlayerCallsign(),
      killerTeam: 'player',
      victimName: this.rivalDuel.persona.callsign,
      victimTeam: 'hostile',
      weaponId,
      weaponName: weaponLabel,
      sourceKind: grenadeKind ? 'grenade' : isExplosive ? 'barrel' : 'weapon',
      grenadeId: grenadeKind ?? undefined,
      enemyName: this.rivalDuel.persona.callsign,
      isHeadshot,
      isExplosive,
      isSlidingKill: this.isSliding,
      isAirborneKill: !this.isGrounded,
      creditsAwarded: creditGain,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 6) this.killFeed.length = 6;

    this.showWaveBanner(
      `ROUND ${this.duelRoundNumber} WON`,
      `${this.getPlayerCallsign()} ${this.duelPlayerScore} – ${this.duelRivalScore} ${this.rivalDuel.persona.callsign}`,
    );
  }

  private updateDuelMode(dt: number): void {
    if (!this.rivalDuel) return;

    if (this.duelPhase === 'intro') {
      this.duelPhaseTimer -= dt;
      this.rivalDuel.update(dt, this.elapsedSeconds, this.playerPos, false);
      if (this.duelPhaseTimer <= 0) {
        this.duelPhase = 'fighting';
        this.showWaveBanner('FIGHT!', `Engage ${this.rivalDuel.persona.callsign}`);
      }
      return;
    }

    if (this.duelPhase === 'fighting') {
      const out = this.rivalDuel.update(dt, this.elapsedSeconds, this.playerPos, true);
      if (out.startedDash) {
        this.sound.playDash();
      }
      if (out.startedSlide) {
        this.sound.playSlideBoost();
      }
      if (out.slideSparkPos) {
        this.particleSystem.spawnSlideSparks(
          out.slideSparkPos.x,
          out.slideSparkPos.y,
          out.slideSparkPos.z,
          out.slideDirX,
          out.slideDirZ,
        );
      }
      if (out.grenade) {
        this.grenadeSystem.spawnGrenade(
          out.grenade.kind,
          out.grenade.origin,
          out.grenade.direction,
          out.grenade.carrierVelocity,
          'rival',
        );
        this.sound.playGrenadeThrow();
      }
      if (out.shot) {
        const shot = out.shot;
        const mat = this.getProjMat(shot.colorHex);
        const mesh = new THREE.Mesh(this.projGeo, mat);
        mesh.scale.setScalar(shot.weaponId === 'railgun' ? 1.35 : 0.9);
        mesh.position.copy(shot.origin);
        this.scene.add(mesh);

        this.enemyProjectiles.push({
          mesh,
          position: shot.origin,
          velocity: shot.direction.multiplyScalar(shot.speed),
          damage: shot.damage,
          life: 3.5,
          sourceX: this.rivalDuel.position.x,
          sourceZ: this.rivalDuel.position.z,
          colorHex: shot.colorHex,
        });
        this.sound.playEnemyFire(
          shot.origin.distanceTo(this.playerPos),
          shot.weaponId === 'railgun',
        );
      }
      return;
    }

    if (this.duelPhase === 'round_end') {
      this.duelPhaseTimer -= dt;
      if (this.duelPhaseTimer <= 0) {
        if (
          this.duelPlayerScore >= this.duelRoundsToWin ||
          this.duelRivalScore >= this.duelRoundsToWin
        ) {
          this.duelPhase = 'match_end';
          this.finishMatch(this.duelPlayerScore >= this.duelRoundsToWin);
        } else {
          this.duelRoundNumber++;
          this.resetDuelRound();
        }
      }
    }
  }

  // =========================================================================
  // 20V20 COMBINED ARMS WARFARE MODE (ALPINE VALLEY 1000x1000m)
  // =========================================================================

  public startWar20(
    difficultyId: DifficultyId,
    equippedWeaponId: WeaponId,
    initialCash = 500,
    attachmentsMap: Partial<Record<WeaponId, EquippedAttachments>> = {},
  ): void {
    this.clearCurrentMatch();

    this.camera.far = 1350;
    this.camera.updateProjectionMatrix();

    this.mode = 'war20';
    this.sector = WAR20_SECTOR;
    this.difficulty = DIFFICULTIES[difficultyId];
    this.modifier = ARENA_MODIFIERS.standard;
    this.war20Cash = Math.max(0, initialCash);
    this.war20RespawnTimer = 0;
    this.war20ShopOpen = false;
    this.war20Attachments = { ...attachmentsMap };
    this.war20SquadOrder = 'advance';
    this.war20UavRemaining = 0;
    this.war20AirstrikeCooldown = 0;
    this.war20AirstrikeVolley = [];
    this.war20ContractPoolIdx = 0;
    this.war20Contract = this.createNextWar20Contract();
    this.combatTracker.reset();

    // Crisp Alpine Valley daytime lighting
    this.war20AmbientLight = new THREE.AmbientLight(0xffffff, 0.56);
    this.war20HemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x3b4d36, 0.78);
    this.war20SunLight = new THREE.DirectionalLight(0xfff3db, 1.4);
    this.war20SunLight.position.set(160, 260, 110);
    this.scene.add(this.war20AmbientLight, this.war20HemiLight, this.war20SunLight);
    this.scene.background = new THREE.Color(0x7cb8e8);
    this.scene.fog = new THREE.FogExp2(0x9bc4e6, 0.0014);

    const shadows = !this.isSoftwareGl && this.settings.shadowsEnabled;
    const warBuilder = new War20Builder(this.textures);
    this.builtEnv = warBuilder.build(shadows);
    this.scene.add(this.builtEnv.root);

    this.collision = new CollisionSystem(WAR20_SECTOR, getWar20TerrainHeight);
    this.grenadeSystem.setCollision(this.collision);
    this.enemyManager = new EnemyManager(
      this.scene,
      this.enemyModelFactory,
      this.collision,
      this.difficulty,
    );

    this.war20Controller = new War20Controller(this.scene, this.collision, this.difficulty);
    this.war20Controller.squadOrder = this.war20SquadOrder;
    this.war20BlueAlive = 20;
    this.war20RedAlive = 20;

    const spawnY = getWar20TerrainHeight(WAR20_BLUE_FOB.x, WAR20_BLUE_FOB.z);
    this.playerPos.set(WAR20_BLUE_FOB.x, spawnY, WAR20_BLUE_FOB.z);
    this.playerVel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.currentEyeHeight = STAND_EYE_HEIGHT;
    this.isGrounded = true;
    this.wasGrounded = true;
    this.isSliding = false;
    this.isCrouching = false;

    this.resetPlayerLoadoutAndVitals(equippedWeaponId);

    this.score = 0;
    this.creditsEarned = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.currentStreak = 0;
    this.bestStreak = 0;
    this.elapsedSeconds = 0;
    this.matchEnded = false;

    this.killFeed = [];
    this.statusNotifications = [];
    this.statusCooldowns.clear();
    this.damageIndicators = [];
    this.floatingDamages = [];
    this.pendingSpawns = [];
    this.totalWaves = 1;
    this.waveNumber = 1;
    this.waveTitle = '20v20 · Alpine Valley';

    this.sound.init();
    this.sound.startAmbient();
    this.running = true;
    this.paused = false;
    this.lastTimeMs = performance.now();

    this.sound.playWaveStart(false);
    this.showWaveBanner(
      '20V20 ALPINE VALLEY',
      `[V] Squad Order · [R] Reload · [${this.settings.keybinds.shop.replace('Key', '')}] Armory & Support`,
    );
    this.emitHudSnapshot();
    this.startLoop();
  }

  private createNextWar20Contract(): War20ContractStatus {
    const contracts: War20ContractStatus[] = [
      {
        id: 'elim_5',
        title: 'Frontline Elimination',
        description: 'Eliminate 5 Red soldiers',
        progress: 0,
        target: 5,
        rewardCash: 160,
      },
      {
        id: 'headshot_3',
        title: 'Marksman Precision',
        description: 'Score 3 headshots on Red forces',
        progress: 0,
        target: 3,
        rewardCash: 190,
      },
      {
        id: 'sector_cap',
        title: 'Sector Superiority',
        description: 'Help capture Sector A, B, or C for Blue',
        progress: 0,
        target: 1,
        rewardCash: 220,
      },
      {
        id: 'elim_8',
        title: 'Valley Sweeper',
        description: 'Eliminate 8 Red soldiers',
        progress: 0,
        target: 8,
        rewardCash: 260,
      },
    ];
    const c = contracts[this.war20ContractPoolIdx % contracts.length];
    this.war20ContractPoolIdx++;
    return { ...c };
  }

  private advanceWar20Contract(kind: 'kill' | 'headshot' | 'sector'): void {
    if (!this.war20Contract) return;
    let inc = false;
    if (this.war20Contract.id === 'elim_5' || this.war20Contract.id === 'elim_8') {
      inc = kind === 'kill';
    } else if (this.war20Contract.id === 'headshot_3') {
      inc = kind === 'headshot';
    } else if (this.war20Contract.id === 'sector_cap') {
      inc = kind === 'sector';
    }
    if (!inc) return;

    this.war20Contract.progress++;
    if (this.war20Contract.progress >= this.war20Contract.target) {
      const reward = this.war20Contract.rewardCash;
      this.war20Cash += reward;
      this.callbacks.onWar20CashChange?.(this.war20Cash);
      this.sound.playUpgradePurchase();
      this.triggerCallout(`CONTRACT COMPLETE +$${reward}`);
      this.pushStatusNotification(
        'overdrive',
        `${this.war20Contract.title} Complete`,
        `Earned +$${reward} War Cash`,
        3200,
      );
      this.war20Contract = this.createNextWar20Contract();
    }
  }

  private updateWar20Mode(dt: number): void {
    if (!this.war20Controller) return;

    if (this.war20UavRemaining > 0) {
      this.war20UavRemaining = Math.max(0, this.war20UavRemaining - dt);
    }
    if (this.war20AirstrikeCooldown > 0) {
      this.war20AirstrikeCooldown = Math.max(0, this.war20AirstrikeCooldown - dt);
    }

    for (let i = this.war20AirstrikeVolley.length - 1; i >= 0; i--) {
      const shell = this.war20AirstrikeVolley[i];
      shell.delay -= dt;
      if (shell.delay <= 0) {
        const y = getWar20TerrainHeight(shell.x, shell.z);
        this.detonateExplosion(
          new THREE.Vector3(shell.x, y + 0.4, shell.z),
          14.5,
          240,
          0.3,
          1.4,
          0xf97316,
          null,
          false,
        );
        this.war20AirstrikeVolley.splice(i, 1);
      }
    }

    const over = this.war20Controller.isMatchOver();
    if (over.over) {
      this.finishMatch(over.winner === 'blue');
      return;
    }

    const eff = this.getActiveStats(this.activeWeaponId);
    this.war20Controller.squadOrder = this.war20SquadOrder;

    const res = this.war20Controller.update(
      dt,
      this.playerPos,
      this.war20RespawnTimer <= 0 && !this.war20ShopOpen,
      this.getPlayerCallsign(),
      eff.isSuppressed,
    );

    this.war20BlueAlive = res.blueAliveCount;
    this.war20RedAlive = res.redAliveCount;

    // Sync sector beacon colors with live control state
    if (this.builtEnv?.sectorBeacons) {
      for (const beacon of this.builtEnv.sectorBeacons) {
        const st = this.war20Controller.sectors.find((s) => s.id === beacon.id);
        if (!st) continue;
        const hex =
          st.owner === 'blue' ? 0x38bdf8 : st.owner === 'red' ? 0xef4444 : 0xfacc15;
        beacon.ringMat.color.setHex(hex);
        beacon.beamMat.color.setHex(hex);
        beacon.orbMat.color.setHex(hex);
        beacon.orbMat.emissive.setHex(hex);
        beacon.orbMesh.rotation.y += dt * 1.4;
      }
    }

    for (const cap of res.sectorCaptures) {
      if (cap.newOwner === 'blue') {
        if (cap.playerContributed) {
          this.war20Cash += 120;
          this.callbacks.onWar20CashChange?.(this.war20Cash);
          this.advanceWar20Contract('sector');
          this.triggerCallout(`${cap.sectorName} CAPTURED +$120`);
        } else {
          this.triggerCallout(`BLUE CAPTURED ${cap.sectorName}`);
        }
        this.sound.playSupportCallIn('uav');
      } else {
        this.triggerCallout(`RED SEIZED ${cap.sectorName}`);
      }
    }

    let tracerBudget = 14;
    for (let i = 0; i < res.shots.length && tracerBudget > 0; i++) {
      const s = res.shots[i];
      const dist = s.origin.distanceTo(this.playerPos);
      if (dist < 220) {
        tracerBudget--;
        const shotArch = getWeaponArchetype(s.weaponId);
        const isSniperShot = shotArch === 'sniper' || shotArch === 'railgun';
        this.particleSystem.spawnTracerBeam(
          s.origin,
          s.targetPoint,
          s.team === 'blue' ? 0x38bdf8 : 0xff3b5c,
          isSniperShot ? 0.036 : 0.016,
          isSniperShot ? 0.14 : 0.075,
        );
      }
    }

    for (const k of res.kills) {
      const wDef = WEAPONS[k.weaponId] ?? WEAPONS.carbine;
      this.killFeed.unshift({
        id: this.nextEventId++,
        killerName: k.killerName,
        killerTeam: k.killerTeam === 'blue' ? 'ally' : 'hostile',
        victimName: k.victimName,
        victimTeam: k.victimTeam === 'blue' ? 'ally' : 'hostile',
        weaponId: k.weaponId,
        weaponName: wDef.code,
        sourceKind: 'weapon',
        enemyName: k.victimName,
        isHeadshot: k.isHeadshot,
        isExplosive: false,
        isSlidingKill: false,
        isAirborneKill: false,
        creditsAwarded: 0,
        timestamp: performance.now(),
      });
      if (this.killFeed.length > 6) this.killFeed.length = 6;
    }

    if (res.playerDamage > 0 && this.war20RespawnTimer <= 0 && !this.war20ShopOpen) {
      const fx = res.playerDamageFromPos?.x ?? this.playerPos.x;
      const fz = res.playerDamageFromPos?.z ?? this.playerPos.z;
      this.damagePlayer(res.playerDamage, fx, fz);
    }
  }

  private handleWar20PlayerKill(
    bot: War20Bot | null,
    weaponLabel: string,
    weaponId: WeaponId,
    isHeadshot: boolean,
    isExplosive: boolean,
    grenadeKind: GrenadeId | null,
    fallbackVictimName = 'Red Soldier',
    sourceKindOverride?: KillFeedItem['sourceKind'],
  ): void {
    this.kills++;
    if (isHeadshot) this.headshots++;
    this.currentStreak++;
    if (this.currentStreak > this.bestStreak) this.bestStreak = this.currentStreak;
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 5.5;

    const creditGain = Math.round(
      (isHeadshot ? 45 : 35) * this.difficulty.creditMultiplier,
    );
    const scoreGain = Math.round(
      (isHeadshot ? 200 : 140) * this.difficulty.scoreMultiplier,
    );
    this.score += scoreGain;
    this.awardCredits(creditGain);

    const cashGain = isHeadshot ? 100 : sourceKindOverride === 'knife' ? 115 : 75;
    this.war20Cash += cashGain;
    this.callbacks.onWar20CashChange?.(this.war20Cash);

    this.advanceWar20Contract('kill');
    if (isHeadshot) this.advanceWar20Contract('headshot');

    const victimCallsign = bot?.callsign ?? fallbackVictimName;

    this.killFeed.unshift({
      id: this.nextEventId++,
      killerName: this.getPlayerCallsign(),
      killerTeam: 'player',
      victimName: victimCallsign,
      victimTeam: 'hostile',
      weaponId,
      weaponName: weaponLabel,
      sourceKind:
        sourceKindOverride ??
        (grenadeKind ? 'grenade' : isExplosive ? 'barrel' : 'weapon'),
      grenadeId: grenadeKind ?? undefined,
      enemyName: victimCallsign,
      isHeadshot,
      isExplosive,
      isSlidingKill: this.isSliding,
      isAirborneKill: !this.isGrounded,
      creditsAwarded: creditGain,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 6) this.killFeed.length = 6;

    this.killMarkerTimer = 0.25;
    this.sound.playHitMarker(isHeadshot, true);
  }

  private respawnPlayerAtWar20Fob(): void {
    this.war20RespawnTimer = 0;
    const rx = WAR20_BLUE_FOB.x + (Math.random() - 0.5) * 14;
    const rz = WAR20_BLUE_FOB.z + (Math.random() - 0.5) * 8;
    const ry = getWar20TerrainHeight(rx, rz);
    this.playerPos.set(rx, ry, rz);
    this.playerVel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.isGrounded = true;
    this.isSliding = false;
    this.isCrouching = false;

    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.wasShieldDepleted = false;
    this.wasLowHealthNotified = false;

    const st = this.weaponStates.get(this.activeWeaponId);
    if (st) {
      const eff = this.getActiveStats(this.activeWeaponId);
      st.magAmmo = eff.magazineSize;
      st.reserveAmmo = eff.startingReserve;
    }
    this.grenadeCount = Math.max(this.grenadeCount, 1);

    this.sound.playWaveStart(false);
    this.showWaveBanner('REDEPLOYED AT BLUE FOB', 'Push north to support the 20v20 frontline');
    this.emitHudSnapshot();
  }

  public setWar20ShopOpen(open: boolean): void {
    this.war20ShopOpen = open;
    if (open) {
      this.keys = {};
      this.fireHeld = false;
      this.adsHeld = false;
      this.isAds = false;
      this.isAimingGrenade = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
    this.emitHudSnapshot();
  }

  public war20BuyOrEquipWeapon(
    weaponId: WeaponId,
    price: number,
    alreadyOwned: boolean,
  ): boolean {
    if (this.mode !== 'war20') return false;
    if (!alreadyOwned) {
      if (this.war20Cash < price) {
        this.sound.playDryFire();
        return false;
      }
      this.war20Cash -= price;
      this.callbacks.onWar20CashChange?.(this.war20Cash);
      this.callbacks.onWar20WeaponUnlocked?.(weaponId);
    }

    // Strict 1-Gun Rule in 20v20: lock every other weapon so only the chosen gun is carried
    for (const id of ALL_WEAPON_ORDER) {
      const st = this.weaponStates.get(id);
      if (!st) continue;
      st.unlocked = id === weaponId;
      if (id === weaponId) {
        const eff = this.getActiveStats(id);
        st.magAmmo = eff.magazineSize;
        st.reserveAmmo = eff.startingReserve;
      }
    }

    this.activeWeaponId = weaponId;
    const att = this.war20Attachments[weaponId] ?? getDefaultAttachmentsForWeapon(weaponId);
    this.weaponController.applyWeaponAttachments(weaponId, att);
    const eff = this.getActiveStats(weaponId);
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isInspecting = false;
    this.isGrenadeEquipped = false;
    this.isAimingGrenade = false;
    this.drawTimer = eff.drawTime;
    this.weaponController.setActiveWeapon(weaponId, true, eff.drawTime);
    this.sound.playUpgradePurchase();
    this.emitHudSnapshot();
    return true;
  }

  public war20UpdateAttachment(weaponId: WeaponId, attachments: EquippedAttachments): void {
    this.war20Attachments[weaponId] = { ...attachments };
    this.weaponController.applyWeaponAttachments(weaponId, attachments);
    if (this.mode === 'war20' && this.activeWeaponId === weaponId) {
      const st = this.weaponStates.get(weaponId);
      const eff = this.getActiveStats(weaponId);
      if (st) {
        st.magAmmo = Math.min(st.magAmmo, eff.magazineSize);
        if (st.magAmmo <= 0 && st.reserveAmmo > 0) {
          st.magAmmo = eff.magazineSize;
        }
        st.reserveAmmo = Math.max(st.reserveAmmo, eff.startingReserve);
      }
    }
    this.emitHudSnapshot();
  }

  public war20BuySupply(kind: 'armor' | 'ammo' | 'health', price: number): boolean {
    if (this.mode !== 'war20') return false;
    if (this.war20Cash < price) {
      this.sound.playDryFire();
      return false;
    }
    this.war20Cash -= price;
    this.callbacks.onWar20CashChange?.(this.war20Cash);

    if (kind === 'armor') {
      this.shield = this.maxShield;
      this.wasShieldDepleted = false;
      this.sound.playPickup('shield');
    } else if (kind === 'health') {
      this.health = this.maxHealth;
      this.healFlashTimer = 0.35;
      this.wasLowHealthNotified = false;
      this.sound.playPickup('health');
    } else {
      const st = this.weaponStates.get(this.activeWeaponId);
      if (st) {
        const eff = this.getActiveStats(this.activeWeaponId);
        st.magAmmo = eff.magazineSize;
        st.reserveAmmo = eff.maxReserve;
      }
      this.grenadeCount = this.maxGrenades;
      this.sound.playPickup('ammo');
    }

    this.emitHudSnapshot();
    return true;
  }

  public war20BuySupport(kind: War20SupportId, priceOverride?: number): boolean {
    if (this.mode !== 'war20') return false;
    const def = WAR20_SUPPORT_CALLINS.find((s) => s.id === kind);
    const price = priceOverride ?? def?.price ?? 150;
    if (kind === 'airstrike' && this.war20AirstrikeCooldown > 0) {
      this.sound.playDryFire();
      return false;
    }
    if (this.war20Cash < price) {
      this.sound.playDryFire();
      return false;
    }

    this.war20Cash -= price;
    this.callbacks.onWar20CashChange?.(this.war20Cash);
    this.sound.playSupportCallIn(kind);

    if (kind === 'supply') {
      this.health = this.maxHealth;
      this.shield = this.maxShield;
      this.wasShieldDepleted = false;
      this.wasLowHealthNotified = false;
      this.healFlashTimer = 0.35;
      const st = this.weaponStates.get(this.activeWeaponId);
      if (st) {
        const eff = this.getActiveStats(this.activeWeaponId);
        st.magAmmo = eff.magazineSize;
        st.reserveAmmo = eff.maxReserve;
      }
      this.grenadeCount = this.maxGrenades;
      this.triggerCallout('SUPPLY DROP DEPLOYED');
    } else if (kind === 'uav') {
      this.war20UavRemaining = 25;
      this.triggerCallout('UAV RECON SWEEP ACTIVE (25s)');
    } else if (kind === 'overdrive') {
      this.overdriveRemaining = Math.max(this.overdriveRemaining, 12);
      this.triggerCallout('COMBAT STIM OVERDRIVE (12s)');
    } else if (kind === 'airstrike') {
      this.war20AirstrikeCooldown = 28;
      this._rayOrigin.set(
        this.playerPos.x,
        this.playerPos.y + this.currentEyeHeight,
        this.playerPos.z,
      );
      this._camEuler.set(this.pitch, this.yaw, 0, 'YXZ');
      this._camQuat.setFromEuler(this._camEuler);
      this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();
      const strikeHit = this.collision?.raycastWorld(this._rayOrigin, this._rayDir, 260);
      const cx = strikeHit ? strikeHit.point.x : this.playerPos.x + this._rayDir.x * 65;
      const cz = strikeHit ? strikeHit.point.z : this.playerPos.z + this._rayDir.z * 65;

      for (let s = 0; s < 6; s++) {
        this.war20AirstrikeVolley.push({
          delay: 0.9 + s * 0.32,
          x: cx + (Math.random() - 0.5) * 24,
          z: cz + (Math.random() - 0.5) * 24,
        });
      }
      this.triggerCallout('MORTAR BARRAGE INBOUND!');
    }

    this.emitHudSnapshot();
    return true;
  }

  public cycleWar20SquadOrder(): void {
    if (this.mode !== 'war20' || !this.war20Controller) return;
    const orderCycle: War20SquadOrder[] = ['advance', 'follow', 'hold'];
    const idx = orderCycle.indexOf(this.war20SquadOrder);
    this.war20SquadOrder = orderCycle[(idx + 1) % orderCycle.length];
    this.war20Controller.squadOrder = this.war20SquadOrder;
    const label =
      this.war20SquadOrder === 'advance'
        ? 'SQUAD ORDER: ADVANCE SECTORS'
        : this.war20SquadOrder === 'follow'
          ? 'SQUAD ORDER: ESCORT ME'
          : 'SQUAD ORDER: HOLD OBJECTIVES';
    this.triggerCallout(label);
    this.sound.playWeaponSwitch();
    this.emitHudSnapshot();
  }

  private buildWar20HudState(): War20HudState | null {
    if (this.mode !== 'war20' || !this.war20Controller) return null;

    const classCountsBlue = {
      sniper: 0,
      shotgunner: 0,
      rifleman: 0,
      smg: 0,
      heavy: 0,
    };
    const classCountsRed = {
      sniper: 0,
      shotgunner: 0,
      rifleman: 0,
      smg: 0,
      heavy: 0,
    };

    for (const bot of this.war20Controller.bots) {
      if (bot.team === 'blue') classCountsBlue[bot.classId]++;
      else classCountsRed[bot.classId]++;
    }

    let objectiveLabel =
      this.playerPos.z < -80
        ? 'ASSAULTING RED RIDGE'
        : this.playerPos.z > 120
          ? 'BLUE FOB PERIMETER'
          : 'CENTRAL VALLEY';
    for (const sec of WAR20_SECTORS) {
      if (Math.hypot(this.playerPos.x - sec.x, this.playerPos.z - sec.z) <= sec.radius + 6) {
        objectiveLabel = `CONTESTING SECTOR ${sec.code} · ${sec.name.toUpperCase()}`;
        break;
      }
    }

    return {
      blueAlive: this.war20BlueAlive,
      redAlive: this.war20RedAlive,
      blueTickets: this.war20Controller.blueTickets,
      redTickets: this.war20Controller.redTickets,
      maxTickets: 60,
      warCash: this.war20Cash,
      equippedWeaponId: this.activeWeaponId,
      shopOpen: this.war20ShopOpen,
      playerRespawnTimer: Math.max(0, this.war20RespawnTimer),
      blueKills: this.war20Controller.blueKills,
      redKills: this.war20Controller.redKills,
      sectorObjectiveLabel: objectiveLabel,
      classCountsBlue,
      classCountsRed,
      sectors: this.war20Controller.sectors.map((s) => ({ ...s })),
      activeContract: this.war20Contract ? { ...this.war20Contract } : null,
      squadOrder: this.war20SquadOrder,
      uavRemaining: this.war20UavRemaining,
      airstrikeCooldown: this.war20AirstrikeCooldown,
      isSuppressedWeapon: this.getActiveStats(this.activeWeaponId).isSuppressed,
    };
  }

  // =========================================================================
  // COMBAT KNIFE (NORMAL MODE ONLY — STAB RMB, THROW LMB, STRICT 3 GROUND PICKUPS)
  // =========================================================================

  private spawnGroundedKnifePickup(hitX: number, hitY: number, hitZ: number): void {
    const halfW = (this.sector?.arenaWidth ?? 64) * 0.5 - 1.2;
    const halfD = (this.sector?.arenaDepth ?? 64) * 0.5 - 1.2;
    const landX = THREE.MathUtils.clamp(hitX, -halfW, halfW);
    const landZ = THREE.MathUtils.clamp(hitZ, -halfD, halfD);
    const groundY = this.collision
      ? this.collision.getGroundHeightAt(landX, landZ, hitY + 0.85, 0.75)
      : 0;

    const mesh = createThrowingKnifeMesh();
    mesh.position.set(landX, groundY + 0.06, landZ);
    mesh.rotation.set(Math.PI * 0.42, Math.random() * Math.PI * 2, 0.14);

    const ringGeo = new THREE.RingGeometry(0.28, 0.4, 20);
    ringGeo.rotateX(-Math.PI * 0.5);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(0, -0.02, 0);
    mesh.add(ringMesh);

    this.scene.add(mesh);
    this.stuckKnives.push({
      mesh,
      ringMesh,
      position: new THREE.Vector3(landX, groundY + 0.06, landZ),
      age: 0,
    });
  }

  private executeKnifeStab(): void {
    if (this.mode === 'war20') return;
    if (this.throwingKnifeCount <= 0) {
      this.sound.playDryFire();
      this.triggerCallout('0/3 KNIVES — PICK UP FROM GROUND');
      return;
    }
    if (this.knifeMeleeCooldown > 0) return;

    const suit = getEffectiveSuitStats(this.suitUpgrades);
    this.knifeMeleeCooldown = 0.5;
    this.isAds = false;
    this.weaponController.triggerKnifeStab();
    this.sound.playKnifeSlash();

    this._rayOrigin.set(this.playerPos.x, this.playerPos.y + this.currentEyeHeight, this.playerPos.z);
    this._camEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._camQuat.setFromEuler(this._camEuler);
    this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();

    const meleeRange = 3.25;
    let anyHit = false;
    let anyKill = false;
    const baseStabDmg = Math.round(135 * suit.knifeDamageMult);

    if (this.enemyManager) {
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        this._tmpCenter.set(e.position.x, e.position.y + e.archetype.colliderHeight * 0.5, e.position.z);
        const d = this._rayOrigin.distanceTo(this._tmpCenter);
        if (d <= meleeRange) {
          this._tmpPushDir.subVectors(this._tmpCenter, this._rayOrigin).normalize();
          if (this._tmpPushDir.dot(this._rayDir) > 0.5) {
            const res = this.enemyManager.applyDamage(e, baseStabDmg, this._rayDir, false, 1.5);
            this.damageDealt += res.appliedDamage;
            this.pushFloatingDamage(this._tmpCenter, res.appliedDamage, true, res.hitShield);
            anyHit = true;
            if (res.killed) {
              anyKill = true;
              this.handleEnemyKilled(e, 'K-TAC KNIFE', this.activeWeaponId, false, false, null);
            }
            break;
          }
        }
      }
    }

    if (!anyHit && this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
      this._tmpCenter.set(this.rivalDuel.position.x, this.rivalDuel.position.y + 1.0, this.rivalDuel.position.z);
      const d = this._rayOrigin.distanceTo(this._tmpCenter);
      if (d <= meleeRange) {
        this._tmpPushDir.subVectors(this._tmpCenter, this._rayOrigin).normalize();
        if (this._tmpPushDir.dot(this._rayDir) > 0.5) {
          const res = this.rivalDuel.applyDamage(baseStabDmg, false);
          this.damageDealt += baseStabDmg;
          this.pushFloatingDamage(this._tmpCenter, baseStabDmg, true, res.shieldHit);
          anyHit = true;
          if (res.killed) {
            anyKill = true;
            this.handleRivalKilledInDuel('K-TAC KNIFE', this.activeWeaponId, false, false, null);
          }
        }
      }
    }

    if (anyHit) {
      this.hitMarkerTimer = 0.18;
      this.hitMarkerHeadshot = true;
      if (anyKill) this.killMarkerTimer = 0.25;
      this.sound.playKnifeHit(anyKill);
    } else if (this.collision) {
      const worldHit = this.collision.raycastWorld(this._rayOrigin, this._rayDir, 2.5);
      if (worldHit) {
        this.sound.playKnifeHit(false);
        this.particleSystem.spawnSurfaceImpact(
          worldHit.materialType,
          worldHit.point.x,
          worldHit.point.y,
          worldHit.point.z,
          worldHit.normal.x,
          worldHit.normal.y,
          worldHit.normal.z,
          0x94a3b8,
          0.6,
        );
      }
    }
  }

  private executeThrowKnife(): void {
    if (this.mode === 'war20') return;
    if (this.throwingKnifeCount <= 0) {
      this.sound.playDryFire();
      this.triggerCallout('0/3 KNIVES — PICK UP THROWN KNIVES');
      return;
    }

    const suit = getEffectiveSuitStats(this.suitUpgrades);
    this.throwingKnifeCount--;
    this.weaponController.triggerKnifeThrow();
    this.sound.playKnifeSlash();

    this._rayOrigin.set(this.playerPos.x, this.playerPos.y + this.currentEyeHeight - 0.08, this.playerPos.z);
    this._camEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._camQuat.setFromEuler(this._camEuler);
    this._rayDir.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();

    const mesh = createThrowingKnifeMesh();
    mesh.position.copy(this._rayOrigin);
    mesh.quaternion.copy(this._camQuat);
    this.scene.add(mesh);

    this.thrownKnives.push({
      mesh,
      position: this._rayOrigin.clone(),
      velocity: this._rayDir.clone().multiplyScalar(38 * suit.knifeThrowSpeedMult).addScaledVector(this.playerVel, 0.3),
      life: 4.5,
    });
    this.emitHudSnapshot();
  }

  private updateKnives(dt: number): void {
    if (this.knifeMeleeCooldown > 0) this.knifeMeleeCooldown = Math.max(0, this.knifeMeleeCooldown - dt);
    if (this.mode === 'war20') return;

    const suit = getEffectiveSuitStats(this.suitUpgrades);

    // 1. Update airborne throwing knives — every throw always settles onto ground to be retrieved
    for (let i = this.thrownKnives.length - 1; i >= 0; i--) {
      const tk = this.thrownKnives[i];
      tk.life -= dt;
      tk.velocity.y -= 12.0 * dt;
      const stepDist = tk.velocity.length() * dt;
      this._projVec.copy(tk.velocity).normalize();
      const worldHit = this.collision?.raycastWorld(tk.position, this._projVec, stepDist + 0.25) ?? null;

      let hitPos: THREE.Vector3 | null = null;
      const nextPos = tk.position.clone().addScaledVector(tk.velocity, dt);

      if (this.enemyManager) {
        for (const e of this.enemyManager.enemies) {
          if (e.state === 'dead') continue;
          const cy = e.archetype.isFlying
            ? e.rig.bodyGroup.position.y
            : e.position.y + e.archetype.colliderHeight * 0.55;
          if (Math.hypot(nextPos.x - e.position.x, nextPos.y - cy, nextPos.z - e.position.z) < e.archetype.colliderRadius + 0.45) {
            const isHead = nextPos.y > e.position.y + e.archetype.headHeightOffset - 0.3;
            const dmg = Math.round((isHead ? 230 * suit.critBonusMult : 145) * suit.knifeDamageMult);
            const res = this.enemyManager.applyDamage(e, dmg, this._projVec, false, 1.35);
            this.damageDealt += res.appliedDamage;
            this.pushFloatingDamage(nextPos, res.appliedDamage, isHead, res.hitShield);
            this.hitMarkerTimer = 0.16;
            if (res.killed) this.killMarkerTimer = 0.24;
            this.sound.playKnifeHit(res.killed);
            if (res.killed) this.handleEnemyKilled(e, 'K-TAC KNIFE', this.activeWeaponId, isHead, false, null);
            hitPos = nextPos.clone();
            break;
          }
        }
      }

      if (!hitPos && this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
        if (Math.hypot(nextPos.x - this.rivalDuel.position.x, nextPos.y - (this.rivalDuel.position.y + 1.05), nextPos.z - this.rivalDuel.position.z) < 0.85) {
          const dmg = Math.round(145 * suit.knifeDamageMult);
          const res = this.rivalDuel.applyDamage(dmg, true);
          this.damageDealt += dmg;
          this.pushFloatingDamage(nextPos, dmg, true, res.shieldHit);
          this.hitMarkerTimer = 0.16;
          if (res.killed) this.killMarkerTimer = 0.24;
          this.sound.playKnifeHit(res.killed);
          if (res.killed) this.handleRivalKilledInDuel('K-TAC KNIFE', this.activeWeaponId, true, false, null);
          hitPos = nextPos.clone();
        }
      }

      if (hitPos) {
        this.scene.remove(tk.mesh);
        this.spawnGroundedKnifePickup(hitPos.x, hitPos.y, hitPos.z);
        this.thrownKnives.splice(i, 1);
      } else if (worldHit) {
        this.scene.remove(tk.mesh);
        this.spawnGroundedKnifePickup(worldHit.point.x, worldHit.point.y, worldHit.point.z);
        this.thrownKnives.splice(i, 1);
      } else if (tk.life <= 0) {
        this.scene.remove(tk.mesh);
        this.spawnGroundedKnifePickup(nextPos.x, nextPos.y, nextPos.z);
        this.thrownKnives.splice(i, 1);
      } else {
        tk.position.copy(nextPos);
        tk.mesh.position.copy(nextPos);
        tk.mesh.rotateX(-18 * dt);
      }
    }

    // 2. Grounded knife retrieval (auto-pickup when walking over + glowing cyan beacon ring)
    const pickupRadiusSq = suit.knifePickupRadius * suit.knifePickupRadius;
    for (let i = this.stuckKnives.length - 1; i >= 0; i--) {
      const sk = this.stuckKnives[i];
      sk.age += dt;
      const pulse = 0.88 + 0.18 * Math.sin(this.elapsedSeconds * 5 + i);
      sk.ringMesh.scale.setScalar(pulse);

      if (sk.age > 0.32 && this.throwingKnifeCount < this.maxThrowingKnives) {
        const dx = sk.position.x - this.playerPos.x;
        const dz = sk.position.z - this.playerPos.z;
        const dy = Math.abs(sk.position.y - this.playerPos.y);
        if (dx * dx + dz * dz <= pickupRadiusSq && dy < 2.2) {
          this.throwingKnifeCount++;
          this.scene.remove(sk.mesh);
          this.stuckKnives.splice(i, 1);
          this.sound.playPickup('ammo');
          this.pushStatusNotification(
            'ammo',
            'Combat Knife Recovered',
            `${this.throwingKnifeCount}/${this.maxThrowingKnives} knives ready`,
            1800,
          );
          this.emitHudSnapshot();
        }
      }
    }
  }

  private computeInteractionPrompt(): string | null {
    if (this.mode !== 'war20') {
      for (const sk of this.stuckKnives) {
        if (sk.position.distanceToSquared(this.playerPos) <= 3.5 * 3.5 && this.throwingKnifeCount < this.maxThrowingKnives) {
          return `[${this.settings.keybinds.interact.replace('Key', '')}] Pick Up Combat Knife (${this.throwingKnifeCount}/${this.maxThrowingKnives})`;
        }
      }
    }
    return null;
  }

  private handleInteractAction(): void {
    if (this.mode === 'war20') return;
    for (let i = 0; i < this.stuckKnives.length; i++) {
      const sk = this.stuckKnives[i];
      if (sk.position.distanceToSquared(this.playerPos) <= 3.5 * 3.5 && this.throwingKnifeCount < this.maxThrowingKnives) {
        this.throwingKnifeCount++;
        this.scene.remove(sk.mesh);
        this.stuckKnives.splice(i, 1);
        this.sound.playPickup('ammo');
        this.emitHudSnapshot();
        return;
      }
    }
  }


  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onWebglLost);
    canvas.addEventListener('webglcontextrestored', this.onWebglRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('webglcontextlost', this.onWebglLost);
    canvas.removeEventListener('webglcontextrestored', this.onWebglRestored);
  }

  private onResize = (): void => {
    const w = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    const wasLocked = this.pointerLocked;
    this.pointerLocked = locked;
    this.dragLooking = false;
    if (locked && !wasLocked) {
      this.pointerLockSettleEvents = 2;
    }
    if (
      wasLocked &&
      !locked &&
      this.running &&
      !this.paused &&
      !this.matchEnded &&
      !this.war20ShopOpen
    ) {
      this.callbacks.onPauseRequested();
    }
    this.emitHudSnapshot();
  };

  private handleBindingDown(code: string): void {
    const kb = this.settings.keybinds;

    if (code === kb.fire) {
      if (this.mode !== 'war20' && this.activeHotbarKind === 'knife') {
        this.executeThrowKnife();
        return;
      }
      if (this.isAimingGrenade || (this.mode !== 'war20' && this.activeHotbarKind === 'grenade')) {
        if (!this.isAimingGrenade && this.grenadeCount > 0) {
          this.isAimingGrenade = true;
        }
        this.releaseThrownGrenade(true);
        return;
      }
      this.fireHeld = true;
      this.semiTriggerConsumed = false;
      return;
    }

    if (code === kb.ads) {
      if (this.mode !== 'war20' && this.activeHotbarKind === 'knife') {
        this.executeKnifeStab();
        return;
      }
      if (this.isAimingGrenade || (this.mode !== 'war20' && this.activeHotbarKind === 'grenade')) {
        this.isAimingGrenade = false;
        this.isGrenadeEquipped = false;
        this.activeHotbarKind = 'weapon';
        this.adsHeld = false;
        this.isAds = false;
        this.sound.playWeaponSwitch();
        this.emitHudSnapshot();
      } else {
        this.adsHeld = true;
        const canAdsNow =
          !this.isReloading &&
          !this.isGrenadeEquipped &&
          this.grenadeRecoverTimer <= 0.02;
        if (canAdsNow && !this.isAds) {
          this.isAds = true;
          this.emitHudSnapshot();
        }
      }
      return;
    }

    if (code === kb.reload) {
      if (this.mode === 'war20' || this.activeHotbarKind === 'weapon') {
        this.startReload();
      }
    }
    if (code === kb.dash) this.triggerDash();
    if (code === kb.slide) this.triggerSlide();
    if (code === kb.interact) this.handleInteractAction();
    if (code === kb.cycleGrenade) this.cycleGrenadeType();
    if (code === kb.inspect && !this.isReloading) {
      this.isInspecting = true;
      this.inspectTimer = 2.1;
      this.weaponController.triggerInspect();
      this.sound.playWeaponInspect();
    }
    if (code === kb.grenade && this.grenadeCount > 0 && !this.isAimingGrenade) {
      this.isReloading = false;
      this.reloadTimer = 0;
      this.isInspecting = false;
      this.inspectTimer = 0;
      this.isAds = false;
      this.isGrenadeEquipped = false;
      this.isAimingGrenade = true;
      this.sound.playGrenadePin();
      this.emitHudSnapshot();
    }
    if (this.mode === 'war20') {
      if (code === 'Digit6') this.war20BuySupport('supply');
      if (code === 'Digit7') this.war20BuySupport('uav');
      if (code === 'Digit8') this.war20BuySupport('overdrive');
      if (code === 'Digit9') this.war20BuySupport('airstrike');
      if (code === 'KeyV') this.cycleWar20SquadOrder();
    } else {
      if (code === kb.slot1) this.selectHotbarSlot(0);
      if (code === kb.slot2) this.selectHotbarSlot(1);
      if (code === kb.slot3) this.selectHotbarSlot(2);
      if (code === kb.slot4) this.selectHotbarSlot(3);
      if (code === kb.slot5) this.selectHotbarSlot(4);
    }
  }

  private handleBindingUp(code: string): void {
    const kb = this.settings.keybinds;
    if (code === kb.fire) {
      this.fireHeld = false;
      this.semiTriggerConsumed = false;
    }
    if (code === kb.ads) {
      this.adsHeld = false;
      if (this.isAds) {
        this.isAds = false;
        this.emitHudSnapshot();
      }
    }
    if (code === kb.grenade && this.isAimingGrenade && !this.isGrenadeEquipped) {
      this.releaseThrownGrenade(false);
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.running || this.matchEnded) return;
    const kb = this.settings.keybinds;

    if (e.code === kb.shop && this.mode === 'war20' && !this.paused) {
      e.preventDefault();
      this.callbacks.onWar20ShopToggle?.();
      return;
    }

    if (this.war20ShopOpen) {
      if (e.code === 'Escape' || e.code === kb.pause) {
        this.callbacks.onWar20ShopToggle?.();
      }
      return;
    }

    if (e.code === kb.pause || (e.code === 'Escape' && !this.pointerLocked)) {
      this.callbacks.onPauseRequested();
      return;
    }

    if (this.paused) return;

    const wasHeld = Boolean(this.keys[e.code]);
    this.keys[e.code] = true;

    if (!wasHeld) {
      this.handleBindingDown(e.code);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    this.handleBindingUp(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.matchEnded || this.war20ShopOpen) return;
    this.sound.init();

    if (!this.pointerLocked) {
      this.requestPointerLock();
      this.dragLooking = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    const code = `Mouse${e.button}`;
    const wasHeld = Boolean(this.keys[code]);
    this.keys[code] = true;

    if (code === this.settings.keybinds.shop && this.mode === 'war20') {
      this.callbacks.onWar20ShopToggle?.();
      return;
    }

    if (!wasHeld) {
      this.handleBindingDown(code);
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    this.dragLooking = false;
    const code = `Mouse${e.button}`;
    this.keys[code] = false;
    this.handleBindingUp(code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.matchEnded || this.war20ShopOpen) return;

    const kb = this.settings.keybinds;
    if (
      kb.ads === 'Mouse2' &&
      typeof e.buttons === 'number' &&
      (e.buttons & 2) !== 0 &&
      !this.isAimingGrenade &&
      !this.isGrenadeEquipped &&
      !this.adsHeld
    ) {
      this.adsHeld = true;
    }

    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      if (this.pointerLockSettleEvents > 0) {
        this.pointerLockSettleEvents--;
        return;
      }
      dx = e.movementX || 0;
      dy = e.movementY || 0;
      // Reject Chromium / iframe pointer-lock warp spike glitches
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.abs(dx) > 360 || Math.abs(dy) > 360) {
        return;
      }
      dx = THREE.MathUtils.clamp(dx, -160, 160);
      dy = THREE.MathUtils.clamp(dy, -160, 160);
    } else if (this.dragLooking) {
      dx = THREE.MathUtils.clamp(e.clientX - this.lastPointerX, -160, 160);
      dy = THREE.MathUtils.clamp(e.clientY - this.lastPointerY, -160, 160);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      return;
    }

    // True DPI + sensitivity + ADS sensitivity scaling
    const dpiScale = 800 / Math.max(100, this.settings.mouseDpi);
    const adsSensMult = this.isAds ? this.settings.adsSensitivityMultiplier : 1.0;
    const sens = 0.0021 * this.settings.mouseSensitivity * dpiScale * adsSensMult;
    const invert = this.settings.invertY ? -1 : 1;

    this.yaw = Math.atan2(Math.sin(this.yaw - dx * sens), Math.cos(this.yaw - dx * sens));
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * invert, -1.46, 1.46);
    if (!Number.isFinite(this.yaw)) this.yaw = 0;
    if (!Number.isFinite(this.pitch)) this.pitch = 0;
    this.weaponController.addLookSway(dx, dy);
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.running || this.paused || this.matchEnded || this.war20ShopOpen) return;
    if (this.mode === 'war20') return;

    const currentItem: HotbarSlotItem =
      this.activeHotbarKind === 'knife'
        ? 'knife'
        : this.activeHotbarKind === 'grenade'
          ? 'grenade'
          : this.activeWeaponId === this.normalSelectedGuns[1]
            ? 'gun1'
            : this.activeWeaponId === this.normalSelectedGuns[2]
              ? 'gun2'
              : 'gun0';
    const curSlotIdx = Math.max(0, this.hotbarOrder.indexOf(currentItem));
    const dir = e.deltaY > 0 ? 1 : -1;
    const nextSlotIdx = (curSlotIdx + dir + this.hotbarOrder.length) % this.hotbarOrder.length;
    this.selectHotbarSlot(nextSlotIdx);
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.running && !this.paused && !this.matchEnded) {
      e.preventDefault();
    }
  };

  private onWindowBlur = (): void => {
    this.keys = {};
    this.fireHeld = false;
    this.adsHeld = false;
    this.dragLooking = false;
    if (this.isAds) {
      this.isAds = false;
      this.emitHudSnapshot();
    }
  };

  private onWebglLost = (e: Event): void => {
    e.preventDefault();
    this.stopLoop();
    this.callbacks.onContextLost();
  };

  private onWebglRestored = (): void => {
    this.callbacks.onContextRestored();
    if (this.running && !this.paused) {
      this.lastTimeMs = performance.now();
      this.startLoop();
    }
  };

  public dispose(): void {
    this.disposed = true;
    this.running = false;
    this.clearCurrentMatch();
    this.unbindEvents();
    this.sound.stopAmbient();
    this.weaponController.dispose();
    this.enemyModelFactory.dispose();
    this.particleSystem.dispose();
    this.grenadeSystem.dispose();
    this.decalSystem.dispose();
    this.shellPool.dispose();
    this.textureFactory.dispose();
    this.projGeo.dispose();
    this.projMatCache.forEach((m) => m.dispose());
    this.projMatCache.clear();
    this.envTexture?.dispose();
    this.envTexture = null;
    this.renderer.dispose();
  }
}
