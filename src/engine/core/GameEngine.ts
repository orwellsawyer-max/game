import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CombatTracker } from '../analytics/CombatTracker';
import { RadioVoiceEngine } from '../audio/RadioVoiceEngine';
import { SoundEngine } from '../audio/SoundEngine';
import {
  CAMPAIGN_MISSIONS,
  isMissionUnlocked,
  STORY_MISSION_COUNT,
} from '../data/campaignStory';
import {
  CITY_FUEL_PUMPS,
  CITY_INTERIORS,
  getOpenWorldTerrainHeight,
  getRegionAtPosition,
  OPEN_WORLD_BARRELS,
  OPEN_WORLD_COLLIDERS,
  OPEN_WORLD_INTEL,
  OPEN_WORLD_PICKUPS,
  OPEN_WORLD_RAMPS,
  OPEN_WORLD_REGIONS,
  snapPointToOpenWorldGround,
} from '../data/campaignWorld';
import { RIVAL_PERSONAS } from '../data/duelRivals';
import { ENEMY_ARCHETYPES, ENEMY_ORDER } from '../data/enemies';
import { generateEndlessWave, SECTORS } from '../data/levels';
import {
  ARENA_MODIFIERS,
  DIFFICULTIES,
  getEffectiveSuitStats,
  getEffectiveWeaponStats,
  GRENADE_ORDER,
  GRENADES,
  WEAPON_ORDER,
  WEAPONS,
} from '../data/weapons';
import { DecalSystem } from '../graphics/DecalSystem';
import { EnemyModelFactory } from '../graphics/EnemyModels';
import { BuiltEnvironment, EnvironmentBuilder } from '../graphics/EnvironmentBuilder';
import { ActiveDoor, BuiltOpenWorld, OpenWorldBuilder } from '../graphics/OpenWorldBuilder';
import { ShellAndDebrisPool } from '../graphics/ShellAndDebrisPool';
import { ProceduralTextureSet, TextureFactory } from '../graphics/TextureFactory';
import { ActiveVehicle, updateVehiclePhysics, VEHICLE_SPECS } from '../graphics/VehicleRig';
import { WeaponViewmodelController } from '../graphics/WeaponModels';
import { CollisionSystem } from '../physics/CollisionSystem';
import { GrenadeSystem } from '../physics/GrenadeSystem';
import {
  ActiveChoicePrompt,
  ActiveCutsceneHud,
  ActiveInteractionType,
  ActiveShopState,
  ArenaModifierDef,
  ArenaModifierId,
  CampaignSaveSlot,
  CareerRecord,
  CutsceneScript,
  DamageDirectionIndicator,
  DifficultyConfig,
  DifficultyId,
  DuelHudState,
  EnemyTypeId,
  FloatingDamageNumber,
  GameMode,
  GameSettings,
  GrenadeId,
  HudSnapshot,
  KillFeedItem,
  MatchStats,
  MissionStageDef,
  OpenWorldHudState,
  OpenWorldMissionDef,
  OpenWorldRegionId,
  PlayerStatusNotification,
  RadarBlip,
  RivalPersonaId,
  ScreenWaypointHud,
  SectorDefinition,
  SectorId,
  ShopItemDef,
  SpeechBubbleHud,
  StatusNotificationKind,
  SuitUpgradeLevels,
  WeaponId,
  WeaponRuntimeState,
  WeaponUpgradeLevels,
} from '../types';
import { CityNpc, CitySimulation } from './CitySimulation';
import { EnemyEntity, EnemyManager } from './EnemyAI';
import { ParticleSystem } from './ParticleSystem';
import { RivalDuelController } from './RivalDuelController';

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
  onCampaignSaveUpdate?: (slot: CampaignSaveSlot) => void;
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
  private builtOpenWorld: BuiltOpenWorld | null = null;
  private collision: CollisionSystem | null = null;
  private enemyManager: EnemyManager | null = null;
  private radioVoice: RadioVoiceEngine;

  // 1v1 Adaptive AI Rival Duel State
  private rivalDuel: RivalDuelController | null = null;
  private duelRivalId: RivalPersonaId = 'kraken';
  private duelRoundsToWin = 4;
  private duelPlayerScore = 0;
  private duelRivalScore = 0;
  private duelRoundNumber = 1;
  private duelPhase: 'intro' | 'fighting' | 'round_end' | 'match_end' = 'intro';
  private duelPhaseTimer = 0;
  private duelLastWinner: 'player' | 'rival' | null = null;

  // Open-World Campaign & Cutscene State
  private activeCampaignSlot: CampaignSaveSlot | null = null;
  private trackedMissionId: string | null = null;
  private activeMission: OpenWorldMissionDef | null = null;
  private activeStageIndex = 0;
  private stageHoldTimer = 0;
  private stageEnemiesSpawned = false;
  private activeMissionBossName: string | null = null;
  private customWaypoint: { x: number; y: number; z: number; label: string } | null = null;
  private activeVehicle: ActiveVehicle | null = null;
  private vehicleCamPos = new THREE.Vector3();
  private nearbyInteraction: {
    kind: ActiveInteractionType;
    id: string;
    label: string;
    promptText: string;
  } | null = null;
  private activeCutscene: {
    script: CutsceneScript;
    elapsed: number;
    totalDuration: number;
    onComplete: () => void;
  } | null = null;
  private campaignAutoSaveTimer = 0;
  private lastSavedElapsed = 0;
  private citySim: CitySimulation | null = null;
  private activeChoice: ActiveChoicePrompt | null = null;
  private activeShop: ActiveShopState | null = null;
  private stageChoiceOpened = false;
  private pendingChoiceCombatResolve = false;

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

  // Player Physics & Hypershot Slide State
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
    this.radioVoice = new RadioVoiceEngine(sound);
    this.radioVoice.setPlayerCallsign(settings.playerCallsign);
    this.radioVoice.setMuted(settings.masterVolume <= 0.02);
    this.settings = { ...settings, keybinds: { ...settings.keybinds } };
    this.weaponUpgrades = career.weaponUpgrades;
    this.suitUpgrades = career.suitUpgrades;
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
      for (const id of WEAPON_ORDER) {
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
  ): void {
    this.clearCurrentMatch();

    this.camera.far = 320;
    this.camera.updateProjectionMatrix();

    this.sector = SECTORS[sectorId];
    this.mode = mode;
    this.difficulty = DIFFICULTIES[difficultyId];
    this.modifier = ARENA_MODIFIERS[modifierId] ?? ARENA_MODIFIERS.standard;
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

    // Reset all 5 weapons using effective upgraded capacities
    this.weaponStates.clear();
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[id]);
      this.weaponStates.set(id, {
        id,
        magAmmo: eff.magazineSize,
        reserveAmmo: eff.startingReserve,
        unlocked: true,
      });
    }
    this.activeWeaponId = 'carbine';
    const initialDrawTime = getEffectiveWeaponStats(
      WEAPONS['carbine'],
      this.weaponUpgrades['carbine'],
    ).drawTime;
    this.weaponController.setActiveWeapon('carbine', true, initialDrawTime);
    this.weaponController.applyWeaponUpgrades(this.weaponUpgrades);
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
        '5 weapons & 3 grenades ready',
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
    this.radioVoice.stopAll();
    this.activeCutscene = null;
    this.activeVehicle = null;
    this.activeMission = null;
    this.activeStageIndex = 0;
    this.stageHoldTimer = 0;
    this.stageEnemiesSpawned = false;
    this.activeMissionBossName = null;
    this.nearbyInteraction = null;
    this.customWaypoint = null;
    this.activeCampaignSlot = null;
    this.activeChoice = null;
    this.activeShop = null;
    this.stageChoiceOpened = false;
    this.pendingChoiceCombatResolve = false;
    this.weaponController.container.visible = true;

    if (this.citySim) {
      this.citySim.dispose();
      this.citySim = null;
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
    this.builtOpenWorld = null;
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
    if (this.paused || this.matchEnded || this.activeChoice || this.activeShop) return;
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
    this.radioVoice.setPlayerCallsign(next.playerCallsign);
    this.radioVoice.setMuted(next.masterVolume <= 0.02);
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
    this.radioVoice.update(dt);

    if (this.activeChoice || this.activeShop) {
      this.builtEnv?.updateAnimatedProps(this.elapsedSeconds, dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) {
        this.hudEmitTimer = 0;
        this.emitHudSnapshot();
      }
      return;
    }

    if (this.activeCutscene) {
      this.updateCutscene(dt);
      this.builtEnv?.updateAnimatedProps(this.elapsedSeconds, dt);
      this.particleSystem.update(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.05) {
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

    if (this.activeVehicle && this.collision) {
      this.weaponController.container.visible = false;
      this.updateVehicleDriving(dt);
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

    this.updatePlayerRecoveryAndTimers(dt);
    this.updateProjectiles(dt);
    this.updateEnvironmentInteractiveProps(dt);
    this.builtEnv?.updateAnimatedProps(this.elapsedSeconds, dt);

    if (this.mode === 'duel') {
      this.updateDuelMode(dt);
    } else if (this.mode === 'open_world') {
      this.updateOpenWorldSimulation(dt);
    } else {
      this.updateWavesAndEnemies(dt);
    }

    this.particleSystem.update(dt);
    this.decalSystem.update(dt);
    this.shellPool.update(dt);
    this.updateCameraTransform(dt);

    const horizSpeed = this.activeVehicle
      ? Math.abs(this.activeVehicle.speed)
      : Math.hypot(this.playerVel.x, this.playerVel.z);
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
    const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[this.activeWeaponId]);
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
    const wantsForward =
      (this.isActionHeld(kb.moveForward) ? 1 : 0) - (this.isActionHeld(kb.moveBackward) ? 1 : 0);
    const wantsStrafe =
      (this.isActionHeld(kb.moveRight) ? 1 : 0) - (this.isActionHeld(kb.moveLeft) ? 1 : 0);
    const wantsCrouch =
      this.isActionHeld(kb.slide) || Boolean(this.keys['ControlLeft']);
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
      this.stamina = Math.min(100, this.stamina + dt * 24);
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
    const baseSpeed = 8.5 * def.handling.moveSpeedMultiplier * overdriveSpeed;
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
    const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[this.activeWeaponId]);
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

    const prevAds = this.isAds;
    this.isAds =
      this.adsHeld &&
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
      this.drawTimer <= 0 && !this.isReloading && !this.isAimingGrenade && this.fireCooldown <= 0;

    // Minigun spin-up logic
    let spinUpRatio = 0;
    if (def.ballistics.spinUpTime > 0) {
      if (this.fireHeld && !this.isReloading && !this.isAimingGrenade && state.magAmmo > 0) {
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
      isAimingGrenade: this.isAimingGrenade,
      activeGrenadeId: this.activeGrenadeId,
      moveSpeedRatio: horizSpeed / 8.5,
      isGrounded: this.isGrounded,
      weaponBobEnabled: this.settings.weaponBobEnabled,
      ammoRatio: state.magAmmo / Math.max(1, eff.magazineSize),
      chargeRatio,
      spinUpRatio,
    });
  }

  private executeFire(): void {
    const def = WEAPONS[this.activeWeaponId];
    const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[this.activeWeaponId]);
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

    this.sound.playWeaponFire(this.activeWeaponId);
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

    if (this.citySim) {
      this.citySim.alertGunfire(origin);
    }

    const worldHit = this.collision.raycastWorld(origin, dir, def.ballistics.range);
    const maxDist = worldHit ? worldHit.distance : def.ballistics.range;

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

    let hitPumpIndex = -1;
    let pumpDist = maxDist;
    if (this.builtOpenWorld) {
      for (let i = 0; i < this.builtOpenWorld.fuelPumps.length; i++) {
        const fp = this.builtOpenWorld.fuelPumps[i];
        if (fp.destroyed) continue;
        this._tmpCenter.set(fp.def.x, fp.def.y + 1.25, fp.def.z);
        const d = this.collision.raySphereIntersect(origin, dir, this._tmpCenter, 0.9, pumpDist);
        if (d !== null && d < pumpDist) {
          pumpDist = d;
          hitPumpIndex = i;
        }
      }
    }

    let hitCityNpc: { npc: CityNpc; dist: number; isHeadshot: boolean; point: THREE.Vector3 } | null = null;
    if (this.citySim) {
      const allCityActors = [...this.citySim.policeUnits, ...this.citySim.npcs];
      for (const npc of allCityActors) {
        if (!npc.alive) continue;
        this._tmpHeadCenter.set(npc.pos.x, npc.pos.y + 1.62, npc.pos.z);
        const headT = this.collision.raySphereIntersect(origin, dir, this._tmpHeadCenter, 0.25, maxDist);
        if (headT !== null && (!hitCityNpc || headT < hitCityNpc.dist)) {
          hitCityNpc = {
            npc,
            dist: headT,
            isHeadshot: true,
            point: origin.clone().addScaledVector(dir, headT),
          };
          continue;
        }
        this._tmpBodyCenter.set(npc.pos.x, npc.pos.y + 0.96, npc.pos.z);
        const bodyT = this.collision.raySphereIntersect(origin, dir, this._tmpBodyCenter, 0.46, maxDist);
        if (bodyT !== null && (!hitCityNpc || bodyT < hitCityNpc.dist)) {
          hitCityNpc = {
            npc,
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

    // Also test 1v1 Rival Duel opponent hitbox
    let rivalHit: { dist: number; isHeadshot: boolean; point: THREE.Vector3 } | null = null;
    if (this.rivalDuel && this.rivalDuel.alive && this.duelPhase === 'fighting') {
      this._tmpHeadCenter.set(
        this.rivalDuel.position.x,
        this.rivalDuel.position.y + 1.82,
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
          this.rivalDuel.position.y + 1.08,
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
      : origin.clone().addScaledVector(dir, def.ballistics.range);

    const impactIntensity =
      def.id === 'railgun'
        ? 1.6
        : def.id === 'revolver'
          ? 1.25
          : def.id === 'shotgun'
            ? 0.55
            : def.id === 'smg'
              ? 0.75
              : 1.0;

    if (
      rivalHit &&
      this.rivalDuel &&
      (candidates.length === 0 || rivalHit.dist < candidates[0].dist) &&
      (hitBarrelIndex < 0 || rivalHit.dist < barrelDist)
    ) {
      let dmg = effectiveDamage;
      if (rivalHit.dist > def.ballistics.falloffStart) {
        const span = Math.max(1, def.ballistics.range - def.ballistics.falloffStart);
        const ratio = Math.min(1, (rivalHit.dist - def.ballistics.falloffStart) / span);
        dmg *= THREE.MathUtils.lerp(1, def.ballistics.falloffMinRatio, ratio);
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
      hitPumpIndex >= 0 &&
      this.builtOpenWorld &&
      this.citySim &&
      (candidates.length === 0 || pumpDist < candidates[0].dist) &&
      (hitBarrelIndex < 0 || pumpDist < barrelDist)
    ) {
      finalBeamEnd = origin.clone().addScaledVector(dir, pumpDist);
      const fp = this.builtOpenWorld.fuelPumps[hitPumpIndex];
      this.citySim.damageFuelPump(fp, effectiveDamage);
      this.hitMarkerTimer = 0.12;
      this.sound.playHitMarker(false, false);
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
    } else if (
      hitCityNpc &&
      this.citySim &&
      (candidates.length === 0 || hitCityNpc.dist < candidates[0].dist) &&
      (hitBarrelIndex < 0 || hitCityNpc.dist < barrelDist)
    ) {
      const dmg = Math.max(1, Math.round(effectiveDamage * (hitCityNpc.isHeadshot ? 1.8 : 1.0)));
      const killed = this.citySim.damageNpc(hitCityNpc.npc, dmg, this.playerPos);
      this.shotsHit++;
      this.damageDealt += dmg;
      this.pushFloatingDamage(hitCityNpc.point, dmg, hitCityNpc.isHeadshot, false);
      this.hitMarkerTimer = 0.14;
      this.hitMarkerHeadshot = hitCityNpc.isHeadshot;
      if (killed) this.killMarkerTimer = 0.22;
      this.sound.playHitMarker(hitCityNpc.isHeadshot, killed);
      this.particleSystem.spawnSurfaceImpact(
        hitCityNpc.isHeadshot ? 'enemy_crit' : 'enemy_armor',
        hitCityNpc.point.x,
        hitCityNpc.point.y,
        hitCityNpc.point.z,
        -dir.x,
        0.4,
        -dir.z,
        def.visual.tracerColor,
        impactIntensity,
      );
      finalBeamEnd = hitCityNpc.point;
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
          dmg *= def.ballistics.headshotMultiplier * this.modifier.headshotBonusMult;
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
        def.id === 'railgun' ? 0.34 : 0.22,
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

    const isRail = def.id === 'railgun';
    this.particleSystem.spawnTracerBeam(
      muzzlePos,
      finalBeamEnd,
      def.visual.tracerColor,
      isRail ? 0.055 : 0.018,
      isRail ? 0.24 : 0.075,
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

        // Mild self-damage only from Frag
        if (det.kind === 'frag' && dist < det.def.radius * 0.65) {
          const selfDmg = Math.round((1 - dist / det.def.radius) * 24);
          if (selfDmg > 2) {
            this.damagePlayer(selfDmg, det.position.x, det.position.z);
          }
        }
      },
      (fireTick) => {
        if (!this.enemyManager) return;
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

    if (this.builtOpenWorld && this.citySim) {
      for (const fp of this.builtOpenWorld.fuelPumps) {
        if (fp.destroyed) continue;
        this._tmpPosA.set(fp.def.x, fp.def.y + 1.0, fp.def.z);
        if (this._tmpPosA.distanceTo(center) < radius * 0.9) {
          this.citySim.damageFuelPump(fp, 999);
        }
      }
      for (const npc of [...this.citySim.policeUnits, ...this.citySim.npcs]) {
        if (!npc.alive) continue;
        const d = npc.pos.distanceTo(center);
        if (d <= radius) {
          const t = 1 - d / radius;
          this.citySim.damageNpc(npc, Math.round(maxDamage * THREE.MathUtils.lerp(minRatio, 1, t)), center);
        }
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

    const creditGain = Math.round(
      enemy.archetype.creditReward *
        (isHeadshot ? 1.2 : 1.0) *
        (isSlidingKill ? 1.15 : 1.0) *
        this.difficulty.creditMultiplier *
        this.modifier.creditMultiplier,
    );
    this.awardCredits(creditGain);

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
    if (this.matchEnded || this.activeCutscene) return;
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

      if (this.mode === 'open_world') {
        this.respawnPlayerAtCampaignCheckpoint();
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
          for (const id of WEAPON_ORDER) {
            const st = this.weaponStates.get(id)!;
            const eff = getEffectiveWeaponStats(WEAPONS[id], this.weaponUpgrades[id]);
            if (st.reserveAmmo < eff.maxReserve) {
              st.reserveAmmo = Math.min(
                eff.maxReserve,
                st.reserveAmmo + Math.ceil(eff.magazineSize * 1.25),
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
    if (this.activeCutscene) return;

    if (this.activeVehicle) {
      const vSpec = VEHICLE_SPECS[this.activeVehicle.kind];
      const targetFov = this.keys[this.settings.keybinds.sprint] && this.activeVehicle.boostMeter > 0.1
        ? this.settings.fov + 9
        : this.settings.fov + 3;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }

      const behindDist = vSpec.cameraDist;
      const heightOff = vSpec.cameraHeight;
      const lookYaw = this.activeVehicle.yaw;
      const desiredX = this.activeVehicle.position.x + Math.sin(lookYaw) * behindDist;
      const desiredZ = this.activeVehicle.position.z + Math.cos(lookYaw) * behindDist;
      const groundAtCam = getOpenWorldTerrainHeight(desiredX, desiredZ);
      const desiredY = Math.max(groundAtCam + 1.4, this.activeVehicle.position.y + heightOff);

      if (this.vehicleCamPos.lengthSq() < 0.01) {
        this.vehicleCamPos.set(desiredX, desiredY, desiredZ);
      } else {
        this.vehicleCamPos.x = THREE.MathUtils.damp(this.vehicleCamPos.x, desiredX, 10, dt);
        this.vehicleCamPos.y = THREE.MathUtils.damp(this.vehicleCamPos.y, desiredY, 10, dt);
        this.vehicleCamPos.z = THREE.MathUtils.damp(this.vehicleCamPos.z, desiredZ, 10, dt);
      }

      this.camera.position.copy(this.vehicleCamPos);
      this.camera.lookAt(
        this.activeVehicle.position.x - Math.sin(lookYaw) * 6,
        this.activeVehicle.position.y + 1.5,
        this.activeVehicle.position.z - Math.cos(lookYaw) * 6,
      );
      return;
    }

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
    const targetFov = this.isAds
      ? def.handling.adsFov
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
    const def = WEAPONS[this.activeWeaponId];
    const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[this.activeWeaponId]);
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
    this.sound.playReloadStart(this.activeWeaponId);
    this.weaponController.triggerReload(this.reloadTotal, isEmptyReload);
    if (wasAds) {
      this.emitHudSnapshot();
    }
  }

  private finishReload(): void {
    this.isReloading = false;
    const def = WEAPONS[this.activeWeaponId];
    const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[this.activeWeaponId]);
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

    if (id === this.activeWeaponId) {
      if (this.isAimingGrenade || this.isGrenadeEquipped) {
        this.isGrenadeEquipped = false;
        this.isAimingGrenade = false;
        this.sound.playWeaponSwitch();
        this.emitHudSnapshot();
      }
      return;
    }

    const eff = getEffectiveWeaponStats(WEAPONS[id], this.weaponUpgrades[id]);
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
      this.sound.playWeaponSwitch();
    } else {
      this.isReloading = false;
      this.reloadTimer = 0;
      this.isInspecting = false;
      this.inspectTimer = 0;
      this.isAds = false;
      this.isGrenadeEquipped = true;
      this.isAimingGrenade = true;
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
    } else {
      this.isAimingGrenade = false;
      this.isGrenadeEquipped = false;
      this.grenadeRecoverTimer = 0.22;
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
      const victoryBonus = Math.round(
        120 * this.difficulty.creditMultiplier * this.modifier.creditMultiplier,
      );
      this.awardCredits(victoryBonus);
    }

    this.callbacks.onMatchEnd({
      sectorId: this.sector.id,
      mode: this.mode,
      difficulty: this.difficulty.id,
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
            }
          : undefined,
    });
  }

  private emitHudSnapshot(): void {
    const def = WEAPONS[this.activeWeaponId];
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const spreadPx = Math.round(this.smoothedCrosshairSpreadPx);

    const radarRange = this.mode === 'open_world' ? 110 : 34;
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

    if (this.builtOpenWorld) {
      for (const veh of this.builtOpenWorld.vehicles) {
        if (veh.occupied) continue;
        const dx = veh.position.x - this.playerPos.x;
        const dz = veh.position.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / radarRange;
        const rz = (dx * sinY + dz * cosY) / radarRange;
        if (rx * rx + rz * rz <= 0.95) {
          radarBlips.push({
            x: rx,
            z: rz,
            kind: veh.isPoliceUnit ? 'police' : 'vehicle',
            color: veh.isPoliceUnit ? '#60A5FA' : veh.kind === 'bus' ? '#FBBF24' : '#38BDF8',
            isElevated: false,
          });
        }
      }
      for (const inter of CITY_INTERIORS) {
        if (inter.kind === 'suburban_house') continue;
        const dx = inter.center.x - this.playerPos.x;
        const dz = inter.center.z - this.playerPos.z;
        const rx = (dx * cosY - dz * sinY) / radarRange;
        const rz = (dx * sinY + dz * cosY) / radarRange;
        const mag = Math.hypot(rx, rz);
        radarBlips.push({
          x: mag > 0.94 ? (rx / mag) * 0.94 : rx,
          z: mag > 0.94 ? (rz / mag) * 0.94 : rz,
          kind: 'shop',
          color: inter.accentHex,
          isElevated: false,
        });
      }
      if (this.citySim) {
        for (const cop of this.citySim.policeUnits) {
          if (!cop.alive) continue;
          const dx = cop.pos.x - this.playerPos.x;
          const dz = cop.pos.z - this.playerPos.z;
          const rx = (dx * cosY - dz * sinY) / radarRange;
          const rz = (dx * sinY + dz * cosY) / radarRange;
          const mag = Math.hypot(rx, rz);
          radarBlips.push({
            x: mag > 0.94 ? (rx / mag) * 0.94 : rx,
            z: mag > 0.94 ? (rz / mag) * 0.94 : rz,
            kind: 'police',
            color: '#3B82F6',
            isElevated: false,
          });
        }
      }
      if (!this.activeMission && this.activeCampaignSlot) {
        for (const mb of this.builtOpenWorld.missionBeacons) {
          if (!mb.group.visible) continue;
          const dx = mb.pos.x - this.playerPos.x;
          const dz = mb.pos.z - this.playerPos.z;
          const rx = (dx * cosY - dz * sinY) / radarRange;
          const rz = (dx * sinY + dz * cosY) / radarRange;
          const mag = Math.hypot(rx, rz);
          radarBlips.push({
            x: mag > 0.94 ? (rx / mag) * 0.94 : rx,
            z: mag > 0.94 ? (rz / mag) * 0.94 : rz,
            kind: 'mission',
            color: '#F59E0B',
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
            rivalWeaponId: this.rivalDuel.activeWeaponId,
            rivalHp: Math.ceil(this.rivalDuel.hp),
            rivalMaxHp: this.rivalDuel.maxHp,
            rivalShield: Math.ceil(this.rivalDuel.shield),
            rivalMaxShield: this.rivalDuel.maxShield,
            playerWins: this.duelPlayerScore,
            rivalWins: this.duelRivalScore,
            roundsToWin: this.duelRoundsToWin,
            currentRound: this.duelRoundNumber,
            roundPhase: this.duelPhase,
            roundCountdown: Math.max(0, this.duelPhaseTimer),
            lastRoundWinner: this.duelLastWinner,
          }
        : null;

    const activeDialogue = this.radioVoice.getActiveHud();
    const openWorldHud = this.buildOpenWorldHudState(w, h);
    const cutsceneHud: ActiveCutsceneHud | null = this.activeCutscene
      ? {
          title: this.activeCutscene.script.title,
          locationLabel: this.activeCutscene.script.locationLabel,
          progress: Math.min(
            1,
            this.activeCutscene.elapsed / Math.max(0.5, this.activeCutscene.totalDuration),
          ),
          dialogue: activeDialogue,
        }
      : null;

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
      weapons: WEAPON_ORDER.map((id) => ({ ...this.weaponStates.get(id)! })),
      activeGrenadeId: this.activeGrenadeId,
      grenadeCount: this.grenadeCount,
      maxGrenades: this.maxGrenades,
      grenadeRechargeRatio:
        this.grenadeCount < this.maxGrenades
          ? this.grenadeRechargeTimer / Math.max(0.5, this.grenadeRechargeTime)
          : 1,
      isAimingGrenade: this.isAimingGrenade,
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
      interactionPrompt: this.nearbyInteraction?.promptText ?? null,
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
            name: this.activeMissionBossName ?? boss.archetype.name,
            hp: boss.hp,
            maxHp: boss.maxHp,
            shield: boss.shield,
            maxShield: boss.maxShield,
          }
        : null,
      duelState,
      openWorld: openWorldHud,
      activeDialogue,
      cutscene: cutsceneHud,
    };

    this.callbacks.onHudUpdate(snapshot);
  }

  private getPlayerCallsign(): string {
    return this.settings.playerCallsign?.trim().toUpperCase() || 'VIPER-1';
  }

  private resetPlayerLoadoutAndVitals(): void {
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

    this.weaponStates.clear();
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      const eff = getEffectiveWeaponStats(def, this.weaponUpgrades[id]);
      const isOwned =
        this.mode === 'open_world' && this.activeCampaignSlot
          ? this.activeCampaignSlot.ownedWeapons.includes(id)
          : true;
      this.weaponStates.set(id, {
        id,
        magAmmo: eff.magazineSize,
        reserveAmmo: eff.startingReserve,
        unlocked: isOwned,
      });
    }
    this.activeWeaponId = 'carbine';
    const initialDrawTime = getEffectiveWeaponStats(
      WEAPONS['carbine'],
      this.weaponUpgrades['carbine'],
    ).drawTime;
    this.weaponController.setActiveWeapon('carbine', true, initialDrawTime);
    this.weaponController.applyWeaponUpgrades(this.weaponUpgrades);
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
  // 1v1 ADAPTIVE AI RIVAL DUEL MODE
  // =========================================================================

  public startDuel(
    sectorId: SectorId,
    difficultyId: DifficultyId,
    rivalId: RivalPersonaId,
    roundsToWin = 4,
  ): void {
    this.clearCurrentMatch();

    this.camera.far = 320;
    this.camera.updateProjectionMatrix();

    this.sector = SECTORS[sectorId];
    this.mode = 'duel';
    this.difficulty = DIFFICULTIES[difficultyId];
    this.modifier = ARENA_MODIFIERS.standard;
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
      this.difficulty,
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
      `ROUND ${this.duelRoundNumber} · 1V1 DUEL`,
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

    const creditGain = Math.round(110 * this.difficulty.creditMultiplier * (isHeadshot ? 1.25 : 1.0));
    this.score += Math.round(500 * this.difficulty.scoreMultiplier);
    this.awardCredits(creditGain);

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
      const shot = this.rivalDuel.update(dt, this.elapsedSeconds, this.playerPos, true);
      if (shot) {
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
        this.sound.playEnemyFire(shot.origin.distanceTo(this.playerPos), shot.weaponId === 'railgun');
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
  // OPEN-WORLD STORY CAMPAIGN MODE (1200m x 1200m SEAMLESS MAP)
  // =========================================================================

  public startOpenWorld(slot: CampaignSaveSlot, difficultyId: DifficultyId): void {
    this.clearCurrentMatch();

    this.camera.far = 1400;
    this.camera.updateProjectionMatrix();

    this.mode = 'open_world';
    this.difficulty = DIFFICULTIES[difficultyId];
    this.modifier = ARENA_MODIFIERS.standard;
    this.combatTracker.reset();

    const clonedSlot: CampaignSaveSlot = {
      ...slot,
      ownedWeapons: slot.ownedWeapons?.length ? [...slot.ownedWeapons] : ['carbine', 'revolver'],
      storyFlags: { ...(slot.storyFlags ?? {}) },
      robbedLocationIds: [...(slot.robbedLocationIds ?? [])],
      playerPos: { ...slot.playerPos },
      completedMissionIds: [...slot.completedMissionIds],
      liberatedRegions: [...slot.liberatedRegions],
      unlockedFastTravelRegions: [...slot.unlockedFastTravelRegions],
      collectedIntelIds: [...slot.collectedIntelIds],
    };
    this.activeCampaignSlot = clonedSlot;

    this.sector = {
      id: 'obsidian',
      name: 'New Veridia City',
      location: 'Veridia Metropolitan Coast',
      environmentType: 'outdoor',
      description: 'Living GTA-style crime city with enterable interiors, shops, traffic, NPCs, and police pursuits.',
      tacticalSummary: 'Open-world criminal operations & free roam',
      arenaWidth: 1020,
      arenaDepth: 1020,
      skyColor: 0x5c85b8,
      fogColor: 0x7398c4,
      fogDensity: 0.0012,
      ambientSkyColor: 0xe0f2fe,
      ambientGroundColor: 0x334155,
      sunColor: 0xfff5e4,
      sunIntensity: 2.1,
      sunPosition: { x: 160, y: 240, z: 140 },
      accentColorHex: '#F59E0B',
      playerSpawn: { x: clonedSlot.playerPos.x, y: clonedSlot.playerPos.y, z: clonedSlot.playerPos.z },
      playerYaw: clonedSlot.playerPos.yaw,
      colliders: OPEN_WORLD_COLLIDERS,
      ramps: OPEN_WORLD_RAMPS,
      jumpPads: [],
      barrels: OPEN_WORLD_BARRELS,
      pickups: OPEN_WORLD_PICKUPS,
      enemySpawns: [],
      accentLights: [],
      waves: [],
    };

    this.scene.background = new THREE.Color(0x5c85b8);
    this.scene.fog = new THREE.FogExp2(0x7398c4, 0.0012);

    const shadows = !this.isSoftwareGl && this.settings.shadowsEnabled;
    const owBuilder = new OpenWorldBuilder(this.textures);
    this.builtOpenWorld = owBuilder.build(shadows, clonedSlot.collectedIntelIds);

    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.4);
    const sun = new THREE.DirectionalLight(0xfff5e4, 2.05);
    sun.position.set(160, 240, 140);
    if (shadows) {
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 20;
      sun.shadow.camera.far = 540;
      const d = 150;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
    }
    this.builtOpenWorld.root.add(ambient, hemi, sun);

    this.builtEnv = this.builtOpenWorld;
    this.scene.add(this.builtOpenWorld.root);

    this.collision = new CollisionSystem(this.sector, getOpenWorldTerrainHeight);
    this.grenadeSystem.setCollision(this.collision);
    this.enemyManager = new EnemyManager(
      this.scene,
      this.enemyModelFactory,
      this.collision,
      this.difficulty,
    );

    this.citySim = new CitySimulation(
      this.builtOpenWorld,
      this.collision,
      shadows,
      {
        onDialogue: (lines, interrupt) => {
          this.radioVoice.enqueue(lines, interrupt);
        },
        onAmbientChatter: (line) => {
          if (
            !this.radioVoice.isSpeaking() &&
            !this.activeCutscene &&
            !this.activeChoice &&
            !this.activeShop &&
            !this.paused
          ) {
            this.radioVoice.enqueue([line], false);
          }
        },
        onPoliceShoot: (origin, target, dmg, isSwat) => {
          const mat = this.getProjMat(isSwat ? 0x38bdf8 : 0xfbbf24);
          const mesh = new THREE.Mesh(this.projGeo, mat);
          mesh.scale.setScalar(isSwat ? 0.95 : 0.72);
          mesh.position.set(origin.x, origin.y, origin.z);
          this.scene.add(mesh);

          const dir = new THREE.Vector3(
            target.x - origin.x,
            target.y - origin.y,
            target.z - origin.z,
          ).normalize();
          this.enemyProjectiles.push({
            mesh,
            position: new THREE.Vector3(origin.x, origin.y, origin.z),
            velocity: dir.multiplyScalar(isSwat ? 64 : 52),
            damage: dmg,
            life: 2.8,
            sourceX: origin.x,
            sourceZ: origin.z,
            colorHex: isSwat ? 0x38bdf8 : 0xfbbf24,
          });
          this.sound.playEnemyFire(
            Math.hypot(origin.x - this.playerPos.x, origin.z - this.playerPos.z),
            isSwat,
          );
        },
        onPlayerBusted: (fineCash) => {
          if (this.activeVehicle) this.dismountVehicle();
          if (this.activeCampaignSlot) {
            this.activeCampaignSlot.credits = Math.max(0, this.activeCampaignSlot.credits - fineCash);
          }
          this.playerPos.set(145, getOpenWorldTerrainHeight(145, 96) + 0.05, 96);
          this.playerVel.set(0, 0, 0);
          this.health = this.maxHealth;
          this.shield = this.maxShield;
          this.showWaveBanner(`BUSTED BY NVPD · -$${fineCash}`, 'Released outside Eastside Precinct');
          this.pushStatusNotification('warning', 'Busted by NVPD', `Paid $${fineCash} bail & released on Midtown East.`);
          this.persistOpenWorldSave();
        },
        onWantedChanged: (stars, mode) => {
          if (stars > 0) {
            this.pushStatusNotification(
              'warning',
              `WANTED LEVEL ${stars}★`,
              mode === 'arresting'
                ? 'Officers attempting arrest — run or drive away!'
                : mode === 'searching'
                  ? 'Out of sight — evade police until heat cools!'
                  : 'Lethal force authorized! Break line of sight!',
              3600,
              'wanted_lvl',
              1.2,
            );
          } else {
            this.pushStatusNotification('shield', 'HEAT CLEARED', 'NVPD called off the search.', 3000);
          }
        },
        onDoorSound: (opening) => this.sound.playDoorLatch(opening),
        onHonkSound: (isBus) => this.sound.playCarHorn(isBus),
        onSirenBlip: () => this.sound.playPoliceSirenBlip(),
        onBustTickSound: () => this.sound.playBustAlarm(),
        onFuelPumpExplode: (pos) => {
          this.detonateExplosion(pos, 8.5, 220, 0.35, 1.4, 0xf97316, null, true);
        },
        onNpcKilled: (npc) => {
          this.kills++;
          this.killFeed.unshift({
            id: this.nextEventId++,
            killerName: this.getPlayerCallsign(),
            killerTeam: 'player',
            victimName: npc.name,
            victimTeam: 'hostile',
            weaponId: this.activeWeaponId,
            weaponName: WEAPONS[this.activeWeaponId].code,
            sourceKind: 'weapon',
            enemyName: npc.name,
            isHeadshot: false,
            isExplosive: false,
            isSlidingKill: false,
            isAirborneKill: false,
            creditsAwarded: 0,
            timestamp: performance.now(),
          });
          if (this.killFeed.length > 6) this.killFeed.length = 6;
        },
      },
    );

    const snapped = snapPointToOpenWorldGround(
      { x: clonedSlot.playerPos.x, y: 0, z: clonedSlot.playerPos.z },
      0.05,
    );
    this.playerPos.set(snapped.x, snapped.y, snapped.z);
    this.playerVel.set(0, 0, 0);
    this.yaw = clonedSlot.playerPos.yaw;
    this.pitch = 0;
    this.currentEyeHeight = STAND_EYE_HEIGHT;
    this.isGrounded = true;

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
    this.damageIndicators = [];
    this.floatingDamages = [];
    this.pendingSpawns = [];
    this.campaignAutoSaveTimer = 0;
    this.lastSavedElapsed = 0;

    const nextStory = CAMPAIGN_MISSIONS.find(
      (m) =>
        !clonedSlot.completedMissionIds.includes(m.id) &&
        isMissionUnlocked(m, clonedSlot.completedMissionIds),
    );
    this.trackedMissionId = nextStory?.id ?? null;
    this.refreshOpenWorldBeacons();

    this.radioVoice.setPlayerCallsign(clonedSlot.callsign || this.getPlayerCallsign());

    this.sound.init();
    this.sound.startAmbient();
    this.running = true;
    this.paused = false;
    this.lastTimeMs = performance.now();

    if (clonedSlot.completedMissionIds.length === 0) {
      this.radioVoice.enqueue([
        {
          id: 'ow_welcome_city',
          speakerId: 'nadia',
          text: 'Welcome to New Veridia, {PLAYER}. Step into the golden beacon outside the safehouse for your first score, steal a cab, or explore Midtown’s gun shop and 24/7 petrol station.',
          durationSec: 6.2,
        },
      ]);
      this.showWaveBanner('NEW VERIDIA CITY · FREE MODE', 'Step into Job 01 Beacon, visit Shops, or press M for City Map');
    } else if (nextStory) {
      this.showWaveBanner(
        'NEW VERIDIA · FREE ROAM',
        `Next Job Ready: ${nextStory.title} (${OPEN_WORLD_REGIONS[nextStory.regionId].name})`,
      );
    } else {
      this.showWaveBanner('KING OF NEW VERIDIA', 'All Story Jobs Complete — City Free Mode');
    }

    this.emitHudSnapshot();
    this.startLoop();
  }

  private refreshOpenWorldBeacons(): void {
    if (!this.builtOpenWorld || !this.activeCampaignSlot) return;
    const completed = this.activeCampaignSlot.completedMissionIds;

    for (const mb of this.builtOpenWorld.missionBeacons) {
      const mDef = CAMPAIGN_MISSIONS.find((m) => m.id === mb.missionId);
      if (!mDef) {
        mb.group.visible = false;
        continue;
      }
      const unlocked = isMissionUnlocked(mDef, completed);
      const alreadyDone = completed.includes(mDef.id);
      mb.group.visible = !this.activeMission && unlocked && !alreadyDone;
    }
  }

  public launchOpenWorldMission(missionId: string): void {
    if (this.mode !== 'open_world' || !this.activeCampaignSlot) return;
    const mission = CAMPAIGN_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    if (!isMissionUnlocked(mission, this.activeCampaignSlot.completedMissionIds)) return;

    // Exit vehicle cleanly if driving
    if (this.activeVehicle) {
      this.dismountVehicle();
    }

    // Clear ambient patrols so mission fights stay clean
    this.enemyManager?.clear();
    for (const ep of this.enemyProjectiles) this.scene.remove(ep.mesh);
    this.enemyProjectiles = [];

    this.activeMission = mission;
    this.trackedMissionId = mission.id;
    this.activeStageIndex = 0;
    this.stageHoldTimer = 0;
    this.stageEnemiesSpawned = false;
    this.activeMissionBossName = null;
    this.refreshOpenWorldBeacons();

    // Teleport player smoothly near mission perimeter if very far (> 180m) when launched from map
    const distToStart = Math.hypot(
      this.playerPos.x - mission.startBeaconPos.x,
      this.playerPos.z - mission.startBeaconPos.z,
    );
    if (distToStart > 160) {
      const snap = snapPointToOpenWorldGround(
        { x: mission.startBeaconPos.x, y: 0, z: mission.startBeaconPos.z + 8 },
        0.05,
      );
      this.playerPos.set(snap.x, snap.y, snap.z);
      this.playerVel.set(0, 0, 0);
    }

    this.startCutscene(mission.introCutscene, () => {
      this.beginCurrentMissionStage();
    });
  }

  public openWorldFastTravel(regionId: OpenWorldRegionId): void {
    if (this.mode !== 'open_world' || !this.activeCampaignSlot) return;
    if (!this.activeCampaignSlot.unlockedFastTravelRegions.includes(regionId)) return;

    if (this.activeVehicle) {
      this.dismountVehicle();
    }
    const reg = OPEN_WORLD_REGIONS[regionId];
    const snap = snapPointToOpenWorldGround(reg.fastTravelPos, 0.05);
    this.playerPos.set(snap.x, snap.y, snap.z);
    this.playerVel.set(0, 0, 0);
    this.showWaveBanner(`FAST TRAVEL · ${reg.name.toUpperCase()}`, reg.subtitle);
    this.sound.playMissionChime(false);
    this.persistOpenWorldSave();
    this.emitHudSnapshot();
  }

  public setOpenWorldWaypoint(x: number, z: number, label: string): void {
    if (this.mode !== 'open_world') return;
    const y = getOpenWorldTerrainHeight(x, z);
    this.customWaypoint = { x, y, z, label };
    this.sound.playUiClick();
    this.emitHudSnapshot();
  }

  public trackOpenWorldMission(missionId: string): void {
    if (this.mode !== 'open_world') return;
    const mission = CAMPAIGN_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    this.trackedMissionId = mission.id;
    this.setOpenWorldWaypoint(
      mission.startBeaconPos.x,
      mission.startBeaconPos.z,
      mission.title,
    );
  }

  public skipCutscene(): void {
    if (!this.activeCutscene) return;
    const onDone = this.activeCutscene.onComplete;
    this.activeCutscene = null;
    this.radioVoice.stopAll();
    this.weaponController.container.visible = !this.activeVehicle;
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    onDone();
    this.emitHudSnapshot();
  }

  private startCutscene(script: CutsceneScript, onComplete: () => void): void {
    const totalDuration = Math.max(
      2.5,
      script.keyframes.reduce((acc, k) => acc + k.duration, 0),
    );
    this.activeCutscene = {
      script,
      elapsed: 0,
      totalDuration,
      onComplete,
    };
    this.fireHeld = false;
    this.adsHeld = false;
    this.isAds = false;
    this.isAimingGrenade = false;
    this.weaponController.container.visible = false;
    this.radioVoice.enqueue(script.dialogue, true);
    this.emitHudSnapshot();
  }

  private updateCutscene(dt: number): void {
    const cs = this.activeCutscene;
    if (!cs) return;
    cs.elapsed += dt;

    const kfs = cs.script.keyframes;
    if (kfs.length > 0) {
      let acc = 0;
      let chosen = kfs[kfs.length - 1];
      let nextKf = chosen;
      let localT = 1;

      for (let i = 0; i < kfs.length; i++) {
        const kf = kfs[i];
        if (cs.elapsed <= acc + kf.duration || i === kfs.length - 1) {
          chosen = kf;
          nextKf = kfs[Math.min(i + 1, kfs.length - 1)];
          localT = Math.min(1, Math.max(0, (cs.elapsed - acc) / Math.max(0.2, kf.duration)));
          break;
        }
        acc += kf.duration;
      }

      const smooth = localT * localT * (3 - 2 * localT);
      const px = THREE.MathUtils.lerp(chosen.pos.x, nextKf.pos.x, smooth);
      const py = THREE.MathUtils.lerp(chosen.pos.y, nextKf.pos.y, smooth);
      const pz = THREE.MathUtils.lerp(chosen.pos.z, nextKf.pos.z, smooth);
      const lx = THREE.MathUtils.lerp(chosen.lookAt.x, nextKf.lookAt.x, smooth);
      const ly = THREE.MathUtils.lerp(chosen.lookAt.y, nextKf.lookAt.y, smooth);
      const lz = THREE.MathUtils.lerp(chosen.lookAt.z, nextKf.lookAt.z, smooth);
      const fov = THREE.MathUtils.lerp(
        chosen.fov ?? 62,
        nextKf.fov ?? chosen.fov ?? 62,
        smooth,
      );

      this.camera.position.set(px, py, pz);
      this.camera.lookAt(lx, ly, lz);
      if (Math.abs(this.camera.fov - fov) > 0.1) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    }

    if (cs.elapsed >= cs.totalDuration) {
      this.skipCutscene();
    }
  }

  private beginCurrentMissionStage(): void {
    if (!this.activeMission || !this.enemyManager) return;
    const stage: MissionStageDef | undefined = this.activeMission.stages[this.activeStageIndex];
    if (!stage) {
      this.completeActiveMission();
      return;
    }

    this.stageHoldTimer = 0;
    this.stageEnemiesSpawned = false;
    this.stageChoiceOpened = false;
    this.pendingChoiceCombatResolve = false;
    this.activeMissionBossName = null;

    if (this.builtOpenWorld) {
      const ty = Math.max(
        getOpenWorldTerrainHeight(stage.targetPos.x, stage.targetPos.z),
        stage.targetPos.y,
      );
      this.builtOpenWorld.objectiveMarkerGroup.position.set(stage.targetPos.x, ty, stage.targetPos.z);
      this.builtOpenWorld.objectiveMarkerGroup.visible = true;
    }

    if (stage.commsOnStart && stage.commsOnStart.length > 0) {
      this.radioVoice.enqueue(stage.commsOnStart);
    }

    this.sound.playMissionChime(false);
    this.showWaveBanner(
      `${this.activeMission.codename} · STAGE ${this.activeStageIndex + 1}/${this.activeMission.stages.length}`,
      stage.title,
    );

    if (stage.type !== 'travel_to' && stage.type !== 'extract' && stage.type !== 'choice_encounter') {
      this.spawnStageEnemies(stage);
    }
  }

  private spawnStageEnemies(stage: MissionStageDef): void {
    if (!this.enemyManager || this.stageEnemiesSpawned || !stage.enemies) return;
    this.stageEnemiesSpawned = true;

    for (const group of stage.enemies) {
      const spread = group.spread ?? 16;
      const count = Math.max(1, Math.round(group.count * (group.type === 'warden' ? 1 : this.difficulty.spawnCountMultiplier)));
      for (let i = 0; i < count; i++) {
        const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
        const dist = 4 + Math.random() * spread;
        let ex = stage.targetPos.x + Math.cos(angle) * dist;
        let ez = stage.targetPos.z + Math.sin(angle) * dist;
        // Keep mission spawns from materializing directly in the player's face
        const pdx = ex - this.playerPos.x;
        const pdz = ez - this.playerPos.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist < 26) {
          const pushAng = pDist > 0.5 ? Math.atan2(pdz, pdx) : angle;
          ex = THREE.MathUtils.clamp(this.playerPos.x + Math.cos(pushAng) * 30, -280, 280);
          ez = THREE.MathUtils.clamp(this.playerPos.z + Math.sin(pushAng) * 30, -280, 280);
        }
        const ey = getOpenWorldTerrainHeight(ex, ez);
        const ent = this.enemyManager.spawnEnemy(group.type, ex, ey, ez);
        if (group.hvtName && group.type === 'warden') {
          this.activeMissionBossName = group.hvtName;
          ent.archetype = { ...ent.archetype, name: group.hvtName };
        }
      }
    }
  }

  private completeActiveMission(): void {
    if (!this.activeMission || !this.activeCampaignSlot) return;
    const finished = this.activeMission;
    this.activeMission = null;
    this.activeMissionBossName = null;
    if (this.builtOpenWorld) {
      this.builtOpenWorld.objectiveMarkerGroup.visible = false;
    }

    if (!this.activeCampaignSlot.completedMissionIds.includes(finished.id)) {
      this.activeCampaignSlot.completedMissionIds.push(finished.id);
    }
    if (
      finished.liberatesRegion &&
      !this.activeCampaignSlot.liberatedRegions.includes(finished.regionId)
    ) {
      this.activeCampaignSlot.liberatedRegions.push(finished.regionId);
    }
    if (!this.activeCampaignSlot.unlockedFastTravelRegions.includes(finished.regionId)) {
      this.activeCampaignSlot.unlockedFastTravelRegions.push(finished.regionId);
    }

    const reward = Math.round(finished.rewardCredits * this.difficulty.creditMultiplier);
    this.activeCampaignSlot.credits += reward;
    this.awardCredits(reward);

    const nextStory = CAMPAIGN_MISSIONS.find(
      (m) =>
        !this.activeCampaignSlot!.completedMissionIds.includes(m.id) &&
        isMissionUnlocked(m, this.activeCampaignSlot!.completedMissionIds),
    );
    this.trackedMissionId = nextStory?.id ?? null;
    this.refreshOpenWorldBeacons();
    this.persistOpenWorldSave();

    this.sound.playMissionChime(true);
    this.startCutscene(finished.outroCutscene, () => {
      this.showWaveBanner(
        `OPERATION COMPLETE · +${reward} CR`,
        finished.liberatesRegion
          ? `${OPEN_WORLD_REGIONS[finished.regionId].name} Liberated & Fast-Travel Unlocked`
          : finished.title,
      );
      this.refreshOpenWorldBeacons();
    });
  }

  private respawnPlayerAtCampaignCheckpoint(): void {
    if (this.activeVehicle) {
      this.dismountVehicle();
    }
    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.wasShieldDepleted = false;
    this.wasLowHealthNotified = false;
    this.playerVel.set(0, 0, 0);

    for (const ep of this.enemyProjectiles) this.scene.remove(ep.mesh);
    this.enemyProjectiles = [];

    if (this.activeMission) {
      const stage = this.activeMission.stages[this.activeStageIndex];
      const basePos = stage ? this.activeMission.startBeaconPos : OPEN_WORLD_REGIONS.harbor_docks.fastTravelPos;
      const snap = snapPointToOpenWorldGround(
        { x: basePos.x, y: 0, z: basePos.z + 10 },
        0.05,
      );
      this.playerPos.set(snap.x, snap.y, snap.z);
      this.stageHoldTimer = 0;
    } else {
      const harbor = OPEN_WORLD_REGIONS.harbor_docks.fastTravelPos;
      const snap = snapPointToOpenWorldGround(harbor, 0.05);
      this.playerPos.set(snap.x, snap.y, snap.z);
    }

    this.citySim?.clearWanted();
    this.resetPlayerLoadoutAndVitals();
    this.showWaveBanner('PATCHED UP AT HARBOR SAFEHOUSE', 'Back on the street — keep moving');
    this.sound.playMissionChime(false);
  }

  private updateVehicleDriving(dt: number): void {
    if (!this.activeVehicle || !this.collision) return;
    const kb = this.settings.keybinds;
    const throttle =
      (this.isActionHeld(kb.moveForward) ? 1 : 0) -
      (this.isActionHeld(kb.moveBackward) ? 1 : 0);
    const steer =
      (this.isActionHeld(kb.moveLeft) ? 1 : 0) -
      (this.isActionHeld(kb.moveRight) ? 1 : 0);
    const boosting = this.isActionHeld(kb.sprint);

    const boosted = updateVehiclePhysics(
      this.activeVehicle,
      dt,
      throttle,
      steer,
      boosting,
      this.collision,
    );
    if (boosted) {
      this.sound.playVehicleBoost();
    }

    this.playerPos.copy(this.activeVehicle.position);
    this.yaw = this.activeVehicle.yaw;

    // Kinetic Vehicle Ramming against enemies
    if (this.enemyManager && Math.abs(this.activeVehicle.speed) > 9.5) {
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        const d = Math.hypot(
          e.position.x - this.activeVehicle.position.x,
          e.position.z - this.activeVehicle.position.z,
        );
        if (d < 2.65) {
          const ramDmg = Math.round(Math.abs(this.activeVehicle.speed) * 4.8);
          this._tmpPushDir
            .set(
              e.position.x - this.activeVehicle.position.x,
              0.4,
              e.position.z - this.activeVehicle.position.z,
            )
            .normalize();
          const res = this.enemyManager.applyDamage(e, ramDmg, this._tmpPushDir, true, 1.5);
          this.damageDealt += res.appliedDamage;
          this.pushFloatingDamage(e.position.clone().setY(e.position.y + 1.5), res.appliedDamage, false, res.hitShield);
          this.sound.playHitMarker(false, res.killed);
          if (res.killed) {
            this.kills++;
            const creditGain = Math.round(e.archetype.creditReward * this.difficulty.creditMultiplier);
            this.awardCredits(creditGain);
            this.killFeed.unshift({
              id: this.nextEventId++,
              killerName: this.getPlayerCallsign(),
              killerTeam: 'player',
              victimName: e.archetype.name,
              victimTeam: 'hostile',
              weaponId: 'carbine',
              weaponName: 'Recon Buggy',
              sourceKind: 'vehicle',
              enemyName: e.archetype.name,
              isHeadshot: false,
              isExplosive: false,
              isSlidingKill: false,
              isAirborneKill: false,
              creditsAwarded: creditGain,
              timestamp: performance.now(),
            });
            if (this.killFeed.length > 6) this.killFeed.length = 6;
          }
        }
      }
    }
  }

  private dismountVehicle(): void {
    if (!this.activeVehicle) return;
    const veh = this.activeVehicle;
    veh.occupied = false;
    veh.speed = 0;
    this.activeVehicle = null;
    this.weaponController.container.visible = true;

    const exitX = veh.position.x - Math.cos(veh.yaw) * 2.6;
    const exitZ = veh.position.z + Math.sin(veh.yaw) * 2.6;
    const snap = snapPointToOpenWorldGround({ x: exitX, y: 0, z: exitZ }, 0.05);
    this.playerPos.set(snap.x, snap.y, snap.z);
    this.playerVel.set(0, 0, 0);
    this.isGrounded = true;
    this.sound.playUiClick();
  }

  private getShopItemsForKind(kind: ActiveShopState['kind']): ShopItemDef[] {
    if (kind === 'gun_shop') {
      return [
        { id: 'buy_sg', name: 'SG-12 Breacher Shotgun', category: 'weapon', weaponId: 'shotgun', description: 'Heavy pump shotgun for close-quarters street fights.', price: 450 },
        { id: 'buy_smg', name: 'SM-95 Viper Submachine', category: 'weapon', weaponId: 'smg', description: 'Rapid-fire compact SMG ideal for drive-by & alley sweeps.', price: 550 },
        { id: 'buy_rail', name: 'RG-09 Helix Railgun', category: 'weapon', weaponId: 'railgun', description: 'High-penetration heavy rifle for Syndicate armor & SWAT.', price: 950 },
        { id: 'buy_ammo_gun', name: 'Full Magazine Crate', category: 'ammo', description: 'Refills ammo reserves on every firearm you own.', price: 90 },
        { id: 'buy_armor_gun', name: 'Tactical Kevlar Vest', category: 'armor', amount: 100, description: 'Restores shield armor plating to 100%.', price: 140 },
        { id: 'buy_frag_gun', name: '2x Fragmentation Grenades', category: 'grenade', amount: 2, description: 'Adds 2 grenades to your belt.', price: 120 },
      ];
    }
    if (kind === 'chop_shop') {
      return [
        { id: 'buy_smg_chop', name: 'SM-95 Viper Submachine', category: 'weapon', weaponId: 'smg', description: 'Serial-scrubbed SMG straight out of Tariq’s tool chest.', price: 520 },
        { id: 'buy_armor_chop', name: 'Heavy Garage Armor Vest', category: 'armor', amount: 100, description: 'Full 100% Kevlar Shield plating.', price: 125 },
        { id: 'buy_ammo_chop', name: 'Crate of Hot Ammo', category: 'ammo', description: 'Restocks every firearm in your bag.', price: 85 },
        { id: 'buy_frag_chop', name: '2x Frag Grenades', category: 'grenade', amount: 2, description: 'Adds 2 fragmentation grenades.', price: 110 },
      ];
    }
    if (kind === 'pawn_shop') {
      return [
        { id: 'buy_sg_pawn', name: 'Pawned SG-12 Shotgun', category: 'weapon', weaponId: 'shotgun', description: 'Discount street sweeper with fresh shells.', price: 420 },
        { id: 'buy_armor_pawn', name: 'Second-Hand Vest', category: 'armor', amount: 85, description: 'Restores +85 Armor Shield.', price: 105 },
        { id: 'buy_ammo_pawn', name: 'Loose Box of Shells & Mags', category: 'ammo', description: 'Tops off ammo reserves.', price: 80 },
      ];
    }
    if (kind === 'petrol_mart') {
      return [
        { id: 'buy_snack', name: 'Energy Bar & Soda', category: 'health', amount: 45, description: 'Quick street snack restoring +45 HP.', price: 45 },
        { id: 'buy_medkit', name: 'Trauma First-Aid Kit', category: 'health', amount: 100, description: 'Restores health to 100%.', price: 110 },
        { id: 'buy_vest_mart', name: 'Light Street Vest', category: 'armor', amount: 75, description: 'Restores +75 Armor Shield.', price: 115 },
      ];
    }
    if (kind === 'cafe' || kind === 'club') {
      return [
        {
          id: 'buy_espresso',
          name: kind === 'club' ? 'Pulse Neon Tonic' : 'Double Veridia Espresso',
          category: 'health',
          amount: 55,
          description: 'Restores +55 Health & steadies nerves.',
          price: 40,
        },
        {
          id: 'buy_pastry',
          name: kind === 'club' ? 'VIP Lounge Recovery Pack' : 'Gourmet Deli Platter',
          category: 'health',
          amount: 100,
          description: 'Restores full 100% Health.',
          price: 95,
        },
        {
          id: 'buy_armor_club',
          name: 'Bouncer Under-Shirt Vest',
          category: 'armor',
          amount: 70,
          description: 'Restores +70 Armor Shield.',
          price: 110,
        },
      ];
    }
    if (kind === 'precinct') {
      return [
        {
          id: 'buy_bail_clear',
          name: 'Bribe Desk Sgt. / Wipe Warrant',
          category: 'armor',
          amount: 0,
          description: 'Slips cash across the front desk to erase all active NVPD Wanted Stars.',
          price: 180,
        },
        {
          id: 'buy_precinct_vest',
          name: 'Surplus NVPD Patrol Vest',
          category: 'armor',
          amount: 100,
          description: 'Quietly picks up a full 100% Kevlar Shield.',
          price: 150,
        },
      ];
    }
    if (kind === 'diner_fence') {
      return [
        { id: 'buy_coffee', name: 'Sal’s Diner Special', category: 'health', amount: 65, description: 'Hot meal & espresso restoring +65 HP.', price: 55 },
        { id: 'buy_ammo_diner', name: 'Under-the-Table Ammo', category: 'ammo', description: 'Full ammo reload for all owned weapons.', price: 100 },
        { id: 'buy_armor_diner', name: 'Stolen Security Vest', category: 'armor', amount: 100, description: 'Full 100% Kevlar Shield.', price: 130 },
      ];
    }
    return [
      { id: 'safe_ammo', name: 'Safehouse Spare Ammo', category: 'ammo', description: 'Grab spare mags from Nadia’s crate.', price: 0 },
      { id: 'safe_grenade', name: 'Safehouse Frag Pack', category: 'grenade', amount: 1, description: 'Grab a spare grenade.', price: 0 },
    ];
  }

  private openCityShop(interiorId: string): void {
    if (!this.activeCampaignSlot) return;
    const inter = CITY_INTERIORS.find((i) => i.id === interiorId);
    if (
      !inter ||
      inter.kind === 'suburban_house' ||
      inter.kind === 'bank' ||
      inter.kind === 'warehouse' ||
      inter.kind === 'tower_lobby'
    ) {
      return;
    }

    this.fireHeld = false;
    this.adsHeld = false;
    this.isAds = false;
    this.keys = {};
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }

    const robbed = this.activeCampaignSlot.robbedLocationIds.includes(inter.id);
    this.activeShop = {
      interiorId: inter.id,
      shopName: inter.name,
      keeperName: inter.keeperName ?? 'Clerk',
      kind: inter.kind,
      canRob: inter.kind !== 'safehouse' && inter.kind !== 'precinct',
      alreadyRobbed: robbed,
      items: this.getShopItemsForKind(inter.kind),
    };
    this.sound.playUiClick();
    this.emitHudSnapshot();
  }

  public buyShopItem(itemId: string): void {
    if (!this.activeShop || !this.activeCampaignSlot) return;
    const item = this.activeShop.items.find((i) => i.id === itemId);
    if (!item) return;

    if (item.category === 'weapon' && item.weaponId && this.activeCampaignSlot.ownedWeapons.includes(item.weaponId)) {
      this.pushStatusNotification('ammo', 'Already Owned', `${item.name} is already in your loadout.`);
      return;
    }

    if (this.activeCampaignSlot.credits < item.price) {
      this.sound.playDryFire();
      this.pushStatusNotification('warning', 'Insufficient Cash', `Need $${item.price} to buy ${item.name}.`);
      return;
    }

    this.activeCampaignSlot.credits -= item.price;
    this.sound.playCashRegister();

    if (item.id === 'buy_bail_clear') {
      this.citySim?.clearWanted();
      this.pushStatusNotification('shield', 'Record Scrubbed', 'Desk Sgt. Miller cleared your NVPD warrants.');
    } else if (item.category === 'weapon' && item.weaponId) {
      if (!this.activeCampaignSlot.ownedWeapons.includes(item.weaponId)) {
        this.activeCampaignSlot.ownedWeapons.push(item.weaponId);
      }
      const st = this.weaponStates.get(item.weaponId);
      const eff = getEffectiveWeaponStats(WEAPONS[item.weaponId], this.weaponUpgrades[item.weaponId]);
      if (st) {
        st.unlocked = true;
        st.magAmmo = eff.magazineSize;
        st.reserveAmmo = eff.startingReserve;
      }
      this.switchWeapon(item.weaponId);
      this.pushStatusNotification('combat', 'Weapon Purchased', `${item.name} equipped!`);
    } else if (item.category === 'ammo') {
      for (const wId of WEAPON_ORDER) {
        const st = this.weaponStates.get(wId);
        if (st && st.unlocked) {
          const eff = getEffectiveWeaponStats(WEAPONS[wId], this.weaponUpgrades[wId]);
          st.magAmmo = eff.magazineSize;
          st.reserveAmmo = eff.startingReserve;
        }
      }
      this.pushStatusNotification('ammo', 'Ammo Restocked', 'All firearms topped off.');
    } else if (item.category === 'health') {
      this.health = Math.min(this.maxHealth, this.health + (item.amount ?? 50));
      this.healFlashTimer = 0.35;
      this.pushStatusNotification('shield', 'Healed', `Health restored to ${Math.round(this.health)}.`);
    } else if (item.category === 'armor') {
      this.shield = Math.min(this.maxShield, this.shield + (item.amount ?? 100));
      this.pushStatusNotification('shield', 'Armor Equipped', `Shield at ${Math.round(this.shield)}.`);
    } else if (item.category === 'grenade') {
      this.grenadeCount = Math.min(this.maxGrenades, this.grenadeCount + (item.amount ?? 1));
      this.pushStatusNotification('ordnance', 'Ordnance Added', `Grenades: ${this.grenadeCount}/${this.maxGrenades}.`);
    }

    this.persistOpenWorldSave();
    this.emitHudSnapshot();
  }

  public robActiveShop(): void {
    if (!this.activeShop || !this.activeCampaignSlot || !this.citySim) return;
    if (!this.activeShop.canRob || this.activeShop.alreadyRobbed) return;

    const shopId = this.activeShop.interiorId;
    const loot =
      shopId === 'int_gun_shop'
        ? 550
        : shopId === 'int_industrial_garage'
          ? 520
          : shopId === 'int_pawn_shop' || shopId === 'int_club'
            ? 480
            : shopId === 'int_diner_fence'
              ? 420
              : 380;
    this.activeCampaignSlot.robbedLocationIds.push(shopId);
    this.activeCampaignSlot.credits += loot;
    this.activeCampaignSlot.streetRep += 20;
    this.sound.playCashRegister();

    const keeper = this.citySim.npcs.find((n) => n.interiorId === shopId);
    if (keeper) {
      keeper.state = 'hands_up';
      keeper.waitTimer = 15;
    }

    this.citySim.reportCrime('robbery', this.playerPos);
    this.pushStatusNotification('warning', `STORE ROBBED · +$${loot}`, 'NVPD dispatched from Eastside Precinct! Get out!');
    this.closeCityModal();
    this.persistOpenWorldSave();
  }

  public safehouseRest(): void {
    if (!this.activeCampaignSlot) return;
    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.healFlashTimer = 0.4;
    for (const wId of WEAPON_ORDER) {
      const st = this.weaponStates.get(wId);
      if (st && st.unlocked) {
        const eff = getEffectiveWeaponStats(WEAPONS[wId], this.weaponUpgrades[wId]);
        st.magAmmo = eff.magazineSize;
        st.reserveAmmo = eff.startingReserve;
      }
    }
    this.citySim?.clearWanted();
    this.sound.playMissionChime(false);
    this.showWaveBanner('SAFEHOUSE RESTED', 'Full Health, Armor & Wanted Level Scrubbed');
    this.closeCityModal();
    this.persistOpenWorldSave();
  }

  public closeCityModal(): void {
    if (!this.activeShop) return;
    this.activeShop = null;
    this.emitHudSnapshot();
    this.requestPointerLock();
  }

  public selectDialogueChoice(optionId: string): void {
    if (!this.activeChoice || !this.activeCampaignSlot || !this.activeMission) return;
    const opt = this.activeChoice.options.find((o) => o.id === optionId);
    if (!opt) return;

    if (opt.cashCost && this.activeCampaignSlot.credits < opt.cashCost) {
      this.sound.playDryFire();
      this.pushStatusNotification('warning', 'Not Enough Cash', `You need $${opt.cashCost} for this option.`);
      return;
    }

    if (opt.cashCost) {
      this.activeCampaignSlot.credits -= opt.cashCost;
      this.sound.playCashRegister();
    }
    if (opt.cashReward) {
      this.activeCampaignSlot.credits += opt.cashReward;
      this.sound.playCashRegister();
    }
    if (opt.repDelta) {
      this.activeCampaignSlot.streetRep = Math.max(0, this.activeCampaignSlot.streetRep + opt.repDelta);
    }
    if (opt.storyFlag) {
      this.activeCampaignSlot.storyFlags[this.activeChoice.id] = opt.storyFlag;
    }
    if (opt.wantedDelta && this.citySim) {
      if (opt.wantedDelta > 0) {
        this.citySim.reportCrime(opt.wantedDelta >= 2 ? 'assault' : 'robbery', this.playerPos);
      } else {
        this.citySim.clearWanted();
      }
    }

    this.radioVoice.enqueue([opt.outcomeLine], true);

    const stage = this.activeMission.stages[this.activeStageIndex];
    this.activeChoice = null;

    if (opt.spawnHostiles && stage) {
      this.spawnStageEnemies(stage);
      if (!opt.advanceStage) {
        this.pendingChoiceCombatResolve = true;
      }
    }

    if (opt.advanceStage) {
      this.pendingChoiceCombatResolve = false;
      this.activeStageIndex++;
      this.beginCurrentMissionStage();
    }

    this.persistOpenWorldSave();
    this.emitHudSnapshot();
    this.requestPointerLock();
  }

  private triggerOpenWorldInteract(): void {
    if (this.activeVehicle) {
      // If parked right next to a gas pump while driving, pressing F/G or E outside refuels;
      // Wait: if user is inside car at gas pump and nearbyInteraction is 'fuel_pump', handle refuel!
      if (this.nearbyInteraction?.kind === 'fuel_pump' && this.citySim && this.builtOpenWorld) {
        const fp = this.builtOpenWorld.fuelPumps.find((p) => p.def.id === this.nearbyInteraction!.id);
        if (fp && !fp.destroyed && this.citySim.refuelVehicle(this.activeVehicle)) {
          this.sound.playRefuelWrench();
          this.pushStatusNotification('shield', 'Tank Refueled & Repaired', `${this.activeVehicle.label} at 100% fuel & hull.`);
          return;
        }
      }
      this.dismountVehicle();
      return;
    }
    if (!this.nearbyInteraction || !this.builtOpenWorld || !this.activeCampaignSlot) return;

    const item = this.nearbyInteraction;
    if (item.kind === 'vehicle') {
      const veh = this.builtOpenWorld.vehicles.find((v) => v.id === item.id);
      if (veh) {
        const carjacked = this.citySim?.hijackVehicle(veh) ?? false;
        veh.occupied = true;
        this.activeVehicle = veh;
        this.vehicleCamPos.copy(this.camera.position);
        this.isSliding = false;
        this.isCrouching = false;
        this.isAds = false;
        this.fireHeld = false;
        this.sound.playVehicleBoost();
        if (carjacked) {
          this.pushStatusNotification('warning', `Hijacked ${veh.label}`, 'Driver thrown out — watch out for NVPD!');
        }
        this.emitHudSnapshot();
      }
    } else if (item.kind === 'door') {
      const door = this.builtOpenWorld.doors.find((d) => d.def.id === item.id);
      if (door && this.citySim) {
        this.citySim.toggleDoor(door);
      }
    } else if (item.kind === 'shop') {
      this.openCityShop(item.id);
    } else if (item.kind === 'safe') {
      const villa = CITY_INTERIORS.find((i) => i.id === item.id);
      if (villa && !this.activeCampaignSlot.robbedLocationIds.includes(villa.id)) {
        const cash = villa.safeLootCash ?? 1250;
        this.activeCampaignSlot.robbedLocationIds.push(villa.id);
        this.activeCampaignSlot.credits += cash;
        this.activeCampaignSlot.streetRep += 35;
        this.sound.playCashRegister();
        this.citySim?.reportCrime('robbery', this.playerPos);
        this.pushStatusNotification('combat', `${villa.name} Safe Cracked · +$${cash}`, 'Escape before NVPD arrives!');
        this.persistOpenWorldSave();
      }
    } else if (item.kind === 'atm') {
      const atm = this.builtOpenWorld.atmNodes.find((a) => a.id === item.id);
      if (atm && atm.cooldownTimer <= 0) {
        atm.cooldownTimer = 45;
        this.activeCampaignSlot.credits += 85;
        this.sound.playCashRegister();
        if (Math.random() < 0.35) {
          this.citySim?.reportCrime('robbery', this.playerPos);
        }
        this.pushStatusNotification('combat', 'ATM Skimmed · +$85', 'Grabbed unmarked twenties from the dispenser.');
        this.persistOpenWorldSave();
      }
    } else if (item.kind === 'vending') {
      if (this.activeCampaignSlot.credits >= 20) {
        this.activeCampaignSlot.credits -= 20;
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.healFlashTimer = 0.3;
        this.sound.playCashRegister();
        this.pushStatusNotification('shield', 'Sprunk Soda (-$20)', 'Health restored +25 HP.');
        this.persistOpenWorldSave();
      } else {
        this.sound.playDryFire();
        this.pushStatusNotification('warning', 'Insufficient Cash', 'Need $20 for Sprunk Soda.');
      }
    } else if (item.kind === 'fuel_pump') {
      const nearestVeh = this.builtOpenWorld.vehicles.find(
        (v) => Math.hypot(v.position.x - this.playerPos.x, v.position.z - this.playerPos.z) < 8,
      );
      if (nearestVeh && this.citySim) {
        this.citySim.refuelVehicle(nearestVeh);
        this.sound.playRefuelWrench();
        this.pushStatusNotification('shield', 'Refueled', `${nearestVeh.label} topped up to 100%.`);
      }
    } else if (item.kind === 'npc') {
      const npc = this.citySim?.npcs.find((n) => n.id === item.id);
      if (npc && this.citySim) {
        this.citySim.talkToNpc(npc, this.playerPos);
      }
    } else if (item.kind === 'mission_beacon') {
      this.launchOpenWorldMission(item.id);
    } else if (item.kind === 'intel') {
      const node = this.builtOpenWorld.intelNodes.find((n) => n.intelId === item.id);
      const intelDef = OPEN_WORLD_INTEL.find((d) => d.id === item.id);
      if (node && intelDef && !node.collected) {
        node.collected = true;
        node.group.visible = false;
        if (!this.activeCampaignSlot.collectedIntelIds.includes(intelDef.id)) {
          this.activeCampaignSlot.collectedIntelIds.push(intelDef.id);
        }
        this.activeCampaignSlot.credits += intelDef.creditReward;
        this.awardCredits(intelDef.creditReward);
        this.sound.playCashRegister();
        this.pushStatusNotification(
          'combat',
          `Cash Stash: ${intelDef.title}`,
          `${intelDef.loreText} (+$${intelDef.creditReward})`,
          5200,
        );
        this.persistOpenWorldSave();
      }
    } else if (item.kind === 'hack_terminal') {
      this.stageHoldTimer += 2.6;
      this.sound.playUiClick();
      this.triggerCallout('Decryption Pulse +25%');
    }
  }

  private updateOpenWorldSimulation(dt: number): void {
    if (!this.builtOpenWorld || !this.enemyManager || !this.activeCampaignSlot) return;

    if (this.citySim) {
      const horizSpeed = this.activeVehicle
        ? Math.abs(this.activeVehicle.speed)
        : Math.hypot(this.playerVel.x, this.playerVel.z);
      this.citySim.update(
        dt,
        this.elapsedSeconds,
        this.playerPos,
        Boolean(this.activeVehicle),
        horizSpeed,
        this.radioVoice.getActiveSpeakerWorldPos(),
        this.radioVoice.isSpeaking(),
        Boolean(this.weaponController.container.visible && !this.activeVehicle),
      );
    }

    // Run hostile syndicate / cartel AI in the world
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

    // Check active mission stage objectives
    if (this.activeMission) {
      const stage = this.activeMission.stages[this.activeStageIndex];
      if (stage) {
        const dist = Math.hypot(
          this.playerPos.x - stage.targetPos.x,
          this.playerPos.z - stage.targetPos.z,
        );
        let stageDone = false;

        if (stage.type === 'choice_encounter') {
          if (!this.stageChoiceOpened && dist <= stage.radius && stage.choicePrompt) {
            this.stageChoiceOpened = true;
            this.activeChoice = stage.choicePrompt;
            this.fireHeld = false;
            this.adsHeld = false;
            this.isAds = false;
            this.keys = {};
            if (document.pointerLockElement === this.renderer.domElement) {
              document.exitPointerLock();
            }
            this.emitHudSnapshot();
            return;
          }
          if (
            this.pendingChoiceCombatResolve &&
            this.stageEnemiesSpawned &&
            this.enemyManager.getLivingCount() === 0
          ) {
            this.pendingChoiceCombatResolve = false;
            stageDone = true;
          }
        } else if (stage.type === 'travel_to' || stage.type === 'extract') {
          if (dist <= stage.radius) stageDone = true;
        } else if (
          stage.type === 'eliminate_squad' ||
          stage.type === 'intercept_convoy' ||
          stage.type === 'eliminate_hvt'
        ) {
          if (this.stageEnemiesSpawned && this.enemyManager.getLivingCount() === 0) {
            stageDone = true;
          }
        } else if (stage.type === 'hack_terminal' || stage.type === 'hold_zone') {
          const holdReq = stage.holdSeconds ?? 10;
          if (dist <= stage.radius + 4) {
            this.stageHoldTimer += dt;
          }
          if (this.stageHoldTimer >= holdReq) {
            stageDone = true;
          }
        }

        if (stageDone) {
          if (stage.commsOnComplete && stage.commsOnComplete.length > 0) {
            this.radioVoice.enqueue(stage.commsOnComplete);
          }
          this.activeStageIndex++;
          this.beginCurrentMissionStage();
        }
      }
    }

    // Update nearby context-sensitive [E] interaction prompt
    this.nearbyInteraction = null;
    if (this.activeVehicle) {
      const nearPump = this.builtOpenWorld.fuelPumps.find(
        (fp) =>
          !fp.destroyed &&
          Math.hypot(fp.def.x - this.playerPos.x, fp.def.z - this.playerPos.z) < 5.6 &&
          (this.activeVehicle!.fuel < 0.96 || this.activeVehicle!.hp < 98),
      );
      if (nearPump) {
        this.nearbyInteraction = {
          kind: 'fuel_pump',
          id: nearPump.def.id,
          label: 'Apex Fuel Pump',
          promptText: `Press E to Refuel & Repair ${this.activeVehicle.label}`,
        };
      } else {
        this.nearbyInteraction = {
          kind: 'vehicle',
          id: this.activeVehicle.id,
          label: this.activeVehicle.label,
          promptText: 'Press E to Exit Vehicle · Shift Boost',
        };
      }
    } else {
      if (this.activeMission) {
        const stage = this.activeMission.stages[this.activeStageIndex];
        if (stage && stage.type === 'hack_terminal') {
          const d = Math.hypot(
            this.playerPos.x - stage.targetPos.x,
            this.playerPos.z - stage.targetPos.z,
          );
          if (d < 8) {
            this.nearbyInteraction = {
              kind: 'hack_terminal',
              id: stage.id,
              label: stage.title,
              promptText: 'Press E to Boost Hack (+25%)',
            };
          }
        }
      }

      if (!this.nearbyInteraction && !this.activeMission) {
        for (const mb of this.builtOpenWorld.missionBeacons) {
          if (!mb.group.visible) continue;
          const d = Math.hypot(this.playerPos.x - mb.pos.x, this.playerPos.z - mb.pos.z);
          if (d < 5.2) {
            const mDef = CAMPAIGN_MISSIONS.find((m) => m.id === mb.missionId);
            if (mDef) {
              this.nearbyInteraction = {
                kind: 'mission_beacon',
                id: mDef.id,
                label: mDef.title,
                promptText: `Press E to Start Job: ${mDef.title}`,
              };
              break;
            }
          }
        }
      }

      // Interior Shops, Precinct Desk & Safehouse Counters
      if (!this.nearbyInteraction) {
        for (const inter of CITY_INTERIORS) {
          if (
            inter.kind === 'suburban_house' ||
            inter.kind === 'bank' ||
            inter.kind === 'warehouse' ||
            inter.kind === 'tower_lobby' ||
            !inter.keeperPos
          ) {
            continue;
          }
          const d = Math.hypot(this.playerPos.x - inter.keeperPos.x, this.playerPos.z - inter.keeperPos.z);
          if (d < 3.9) {
            this.nearbyInteraction = {
              kind: 'shop',
              id: inter.id,
              label: inter.name,
              promptText:
                inter.kind === 'safehouse'
                  ? 'Press E for Safehouse Stash, Rest & Heat Scrub'
                  : inter.kind === 'precinct'
                    ? 'Press E for Precinct Desk (Bribe / Clear Heat)'
                    : `Press E to Shop / Rob ${inter.name}`,
            };
            break;
          }
        }
      }

      // Vaults & Bedroom Wall Safes
      if (!this.nearbyInteraction) {
        for (const inter of CITY_INTERIORS) {
          if (!inter.safePos || this.activeCampaignSlot.robbedLocationIds.includes(inter.id)) continue;
          const d = Math.hypot(this.playerPos.x - inter.safePos.x, this.playerPos.z - inter.safePos.z);
          if (d < 3.2) {
            this.nearbyInteraction = {
              kind: 'safe',
              id: inter.id,
              label: `${inter.name} Safe`,
              promptText: `Press E to Crack Safe (+$${inter.safeLootCash ?? 1250})`,
            };
            break;
          }
        }
      }

      // Street ATMs & Vending Machines
      if (!this.nearbyInteraction) {
        for (const atm of this.builtOpenWorld.atmNodes) {
          const d = Math.hypot(this.playerPos.x - atm.pos.x, this.playerPos.z - atm.pos.z);
          if (d < 3.1) {
            if (atm.kind === 'vending') {
              this.nearbyInteraction = {
                kind: 'vending',
                id: atm.id,
                label: atm.label,
                promptText: 'Press E to Buy Sprunk Soda ($20 · +25 HP)',
              };
              break;
            } else if (atm.cooldownTimer <= 0) {
              this.nearbyInteraction = {
                kind: 'atm',
                id: atm.id,
                label: atm.label,
                promptText: 'Press E to Skim / Withdraw $85 Cash',
              };
              break;
            }
          }
        }
      }

      // Hinged Swinging Doors
      if (!this.nearbyInteraction) {
        for (const door of this.builtOpenWorld.doors) {
          const cx = door.closedCollider.x;
          const cz = door.closedCollider.z;
          const d = Math.hypot(this.playerPos.x - cx, this.playerPos.z - cz);
          if (d < 3.1) {
            this.nearbyInteraction = {
              kind: 'door',
              id: door.def.id,
              label: 'Door',
              promptText: door.isOpen ? 'Press E to Close Door' : 'Press E to Open Door',
            };
            break;
          }
        }
      }

      if (!this.nearbyInteraction) {
        for (const intel of this.builtOpenWorld.intelNodes) {
          if (intel.collected) continue;
          const d = Math.hypot(this.playerPos.x - intel.pos.x, this.playerPos.z - intel.pos.z);
          if (d < 3.8) {
            const def = OPEN_WORLD_INTEL.find((i) => i.id === intel.intelId);
            this.nearbyInteraction = {
              kind: 'intel',
              id: intel.intelId,
              label: def?.title ?? 'Cash Stash',
              promptText: `Press E to Grab ${def?.title ?? 'Cash Stash'} (+$${def?.creditReward ?? 300})`,
            };
            break;
          }
        }
      }

      if (!this.nearbyInteraction) {
        for (const veh of this.builtOpenWorld.vehicles) {
          if (veh.occupied) continue;
          const d = Math.hypot(this.playerPos.x - veh.position.x, this.playerPos.z - veh.position.z);
          if (d < 4.6) {
            this.nearbyInteraction = {
              kind: 'vehicle',
              id: veh.id,
              label: veh.label,
              promptText: veh.hasDriver
                ? `Press E to Hijack ${veh.label}`
                : `Press E to Drive ${veh.label}`,
            };
            break;
          }
        }
      }

      // Talk to Pedestrians / Homeowners
      if (!this.nearbyInteraction && this.citySim) {
        for (const npc of this.citySim.npcs) {
          if (!npc.alive) continue;
          const d = Math.hypot(this.playerPos.x - npc.pos.x, this.playerPos.z - npc.pos.z);
          if (d < 3.3) {
            this.nearbyInteraction = {
              kind: 'npc',
              id: npc.id,
              label: npc.name,
              promptText: `Press E to Talk to ${npc.name}`,
            };
            break;
          }
        }
      }
    }

    this.campaignAutoSaveTimer += dt;
    if (this.campaignAutoSaveTimer >= 15) {
      this.campaignAutoSaveTimer = 0;
      this.persistOpenWorldSave();
    }
  }

  public persistOpenWorldSave(): void {
    if (this.mode !== 'open_world' || !this.activeCampaignSlot) return;
    const deltaSec = Math.max(0, Math.round(this.elapsedSeconds - this.lastSavedElapsed));
    this.lastSavedElapsed = this.elapsedSeconds;
    this.activeCampaignSlot.playtimeSeconds += deltaSec;
    this.activeCampaignSlot.updatedAt = Date.now();
    this.activeCampaignSlot.playerPos = {
      x: Number(this.playerPos.x.toFixed(1)),
      y: Number(this.playerPos.y.toFixed(1)),
      z: Number(this.playerPos.z.toFixed(1)),
      yaw: Number(this.yaw.toFixed(3)),
    };
    this.activeCampaignSlot.activeMissionId = this.activeMission?.id ?? null;
    this.activeCampaignSlot.activeStageIndex = this.activeStageIndex;
    this.callbacks.onCampaignSaveUpdate?.({ ...this.activeCampaignSlot });
  }

  private buildOpenWorldHudState(viewW: number, viewH: number): OpenWorldHudState | null {
    if (this.mode !== 'open_world' || !this.activeCampaignSlot) return null;

    const reg = getRegionAtPosition(this.playerPos.x, this.playerPos.z);
    const regionName = reg ? reg.name : 'New Veridia Boulevard';
    const isFriendlyZone = Boolean(
      reg && (reg.startsFriendly || this.activeCampaignSlot.liberatedRegions.includes(reg.id)),
    );

    const stage = this.activeMission?.stages[this.activeStageIndex] ?? null;
    let stageProgressRatio: number | null = null;
    let stageProgressLabel: string | null = null;
    if (stage) {
      if (stage.type === 'hack_terminal' || stage.type === 'hold_zone') {
        const req = stage.holdSeconds ?? 10;
        stageProgressRatio = Math.min(1, this.stageHoldTimer / req);
        stageProgressLabel = `${Math.round(stageProgressRatio * 100)}%`;
      } else if (
        stage.type === 'eliminate_squad' ||
        stage.type === 'intercept_convoy' ||
        stage.type === 'eliminate_hvt'
      ) {
        const alive = this.enemyManager?.getLivingCount() ?? 0;
        stageProgressLabel = `${alive} HOSTILES LEFT`;
      }
    }

    const screenMarkers: ScreenWaypointHud[] = [];
    const projectMarker = (
      wx: number,
      wy: number,
      wz: number,
      label: string,
      color: string,
      sublabel?: string,
    ) => {
      const distM = Math.round(Math.hypot(wx - this.playerPos.x, wz - this.playerPos.z));
      this._projVec.set(wx, wy, wz).project(this.camera);
      const inFront = this._projVec.z < 1;
      let sx = ((this._projVec.x + 1) / 2) * viewW;
      let sy = ((-this._projVec.y + 1) / 2) * viewH;
      if (!inFront) {
        sx = viewW - sx;
        sy = viewH - 60;
      }
      sx = THREE.MathUtils.clamp(sx, 48, viewW - 48);
      sy = THREE.MathUtils.clamp(sy, 72, viewH - 92);
      screenMarkers.push({
        label,
        sublabel,
        screenX: sx,
        screenY: sy,
        distanceM: distM,
        color,
        inFront,
      });
    };

    let waypointLabel: string | null = null;
    let waypointDistanceM: number | null = null;

    if (this.activeMission && stage) {
      const ty = Math.max(getOpenWorldTerrainHeight(stage.targetPos.x, stage.targetPos.z), stage.targetPos.y);
      projectMarker(stage.targetPos.x, ty + 4.5, stage.targetPos.z, stage.title, '#00D2FF', 'OBJECTIVE');
      waypointLabel = stage.title;
      waypointDistanceM = Math.round(
        Math.hypot(stage.targetPos.x - this.playerPos.x, stage.targetPos.z - this.playerPos.z),
      );
    } else if (this.customWaypoint) {
      projectMarker(
        this.customWaypoint.x,
        this.customWaypoint.y + 4,
        this.customWaypoint.z,
        this.customWaypoint.label,
        '#38BDF8',
        'GPS',
      );
      waypointLabel = this.customWaypoint.label;
      waypointDistanceM = Math.round(
        Math.hypot(this.customWaypoint.x - this.playerPos.x, this.customWaypoint.z - this.playerPos.z),
      );
    } else if (this.trackedMissionId) {
      const m = CAMPAIGN_MISSIONS.find((item) => item.id === this.trackedMissionId);
      if (m) {
        const ty = getOpenWorldTerrainHeight(m.startBeaconPos.x, m.startBeaconPos.z);
        projectMarker(m.startBeaconPos.x, ty + 5, m.startBeaconPos.z, m.codename, '#F59E0B', 'MISSION');
        waypointLabel = m.title;
        waypointDistanceM = Math.round(
          Math.hypot(m.startBeaconPos.x - this.playerPos.x, m.startBeaconPos.z - this.playerPos.z),
        );
      }
    }

    const activeDialogue = this.radioVoice.getActiveHud();
    const speakerWorldPos = this.radioVoice.getActiveSpeakerWorldPos();
    let speechBubble: SpeechBubbleHud | null = null;
    if (activeDialogue && speakerWorldPos && !this.activeCutscene) {
      this._projVec.set(speakerWorldPos.x, speakerWorldPos.y + 2.22, speakerWorldPos.z).project(this.camera);
      const inFront = this._projVec.z < 1;
      if (inFront) {
        speechBubble = {
          speakerName: activeDialogue.callsign,
          text: activeDialogue.text,
          accentColor: activeDialogue.accentColor,
          screenX: THREE.MathUtils.clamp(((this._projVec.x + 1) / 2) * viewW, 130, viewW - 130),
          screenY: THREE.MathUtils.clamp(((-this._projVec.y + 1) / 2) * viewH, 70, viewH - 130),
          inFront: true,
        };
      }
    }

    return {
      regionName,
      isFriendlyZone,
      cash: this.activeCampaignSlot.credits,
      streetRep: this.activeCampaignSlot.streetRep,
      wanted: this.citySim
        ? this.citySim.getWantedHudState()
        : { stars: 0, policeMode: 'none', arrestProgress: 0, searchTimerRatio: 0 },
      activeMissionId: this.activeMission?.id ?? null,
      activeMissionTitle: this.activeMission?.title ?? null,
      activeMissionKind: this.activeMission?.kind ?? null,
      stageTitle: stage?.title ?? null,
      stageInstruction: stage?.instruction ?? null,
      stageProgressRatio,
      stageProgressLabel,
      waypointLabel,
      waypointDistanceM,
      inVehicle: Boolean(this.activeVehicle),
      vehicleLabel: this.activeVehicle?.label ?? null,
      vehicleKind: this.activeVehicle?.kind ?? null,
      vehicleSpeedKph: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      vehicleBoostRatio: this.activeVehicle ? this.activeVehicle.boostMeter : 0,
      vehicleFuelRatio: this.activeVehicle ? this.activeVehicle.fuel : 1,
      completedMissionsCount: this.activeCampaignSlot.completedMissionIds.length,
      totalStoryMissionsCount: STORY_MISSION_COUNT,
      liberatedRegionsCount: this.activeCampaignSlot.liberatedRegions.length,
      collectedIntelCount: this.activeCampaignSlot.collectedIntelIds.length,
      totalIntelCount: OPEN_WORLD_INTEL.length,
      screenMarkers,
      speechBubble,
      activeChoice: this.activeChoice,
      activeShop: this.activeShop,
    };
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
      !this.activeChoice &&
      !this.activeShop
    ) {
      this.callbacks.onPauseRequested();
    }
    this.emitHudSnapshot();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.running || this.matchEnded) return;
    const kb = this.settings.keybinds;

    if (this.activeShop) {
      if (e.code === 'Escape' || e.code === 'KeyE') {
        this.closeCityModal();
      }
      return;
    }
    if (this.activeChoice) {
      return;
    }

    if (e.code === kb.pause || (e.code === 'Escape' && !this.pointerLocked)) {
      this.callbacks.onPauseRequested();
      return;
    }

    if (this.paused) return;

    if (this.activeCutscene) {
      if (e.code === 'Space') {
        e.preventDefault();
        this.skipCutscene();
      }
      return;
    }

    const wasHeld = Boolean(this.keys[e.code]);
    this.keys[e.code] = true;

    if (!wasHeld) {
      if (
        this.mode === 'open_world' &&
        (e.code === 'KeyE' || e.code === 'KeyF') &&
        (this.activeVehicle || this.nearbyInteraction)
      ) {
        this.triggerOpenWorldInteract();
        return;
      }

      if (!this.activeVehicle) {
        if (e.code === kb.reload) this.startReload();
        if (e.code === kb.dash) this.triggerDash();
        if (e.code === kb.slide) this.triggerSlide();
        if (e.code === kb.cycleGrenade) this.cycleGrenadeType();
        if (e.code === kb.inspect && !this.isReloading) {
          this.isInspecting = true;
          this.inspectTimer = 2.1;
          this.weaponController.triggerInspect();
          this.sound.playWeaponInspect();
        }
        if (e.code === kb.grenade && this.grenadeCount > 0 && !this.isAimingGrenade) {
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
        if (e.code === 'Digit6') {
          this.toggleGrenadeEquip();
        }
      }
    }

    if (!this.activeVehicle) {
      if (e.code === 'Digit1') this.switchWeapon('carbine');
      if (e.code === 'Digit2') this.switchWeapon('shotgun');
      if (e.code === 'Digit3') this.switchWeapon('railgun');
      if (e.code === 'Digit4') this.switchWeapon('smg');
      if (e.code === 'Digit5') this.switchWeapon('revolver');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (
      e.code === this.settings.keybinds.grenade &&
      this.isAimingGrenade &&
      !this.isGrenadeEquipped
    ) {
      this.releaseThrownGrenade(false);
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.matchEnded) return;
    if (this.activeCutscene || this.activeVehicle || this.activeChoice || this.activeShop) return;
    this.sound.init();

    if (!this.pointerLocked) {
      this.requestPointerLock();
      this.dragLooking = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    if (e.button === 0) {
      if (this.isAimingGrenade) {
        this.releaseThrownGrenade(true);
        return;
      }
      this.fireHeld = true;
      this.semiTriggerConsumed = false;
    } else if (e.button === 2) {
      if (this.isAimingGrenade) {
        this.isAimingGrenade = false;
        this.isGrenadeEquipped = false;
        this.adsHeld = false;
        this.isAds = false;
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
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    this.dragLooking = false;
    if (e.button === 0) {
      this.fireHeld = false;
      this.semiTriggerConsumed = false;
    } else if (e.button === 2) {
      this.adsHeld = false;
      if (this.isAds) {
        this.isAds = false;
        this.emitHudSnapshot();
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.matchEnded) return;

    if (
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
    if (!this.running || this.paused || this.matchEnded || this.activeChoice || this.activeShop) return;
    const idx = WEAPON_ORDER.indexOf(this.activeWeaponId);
    const dir = e.deltaY > 0 ? 1 : -1;
    for (let step = 1; step <= WEAPON_ORDER.length; step++) {
      const nextIdx = (idx + dir * step + WEAPON_ORDER.length * 2) % WEAPON_ORDER.length;
      const cand = WEAPON_ORDER[nextIdx];
      if (this.weaponStates.get(cand)?.unlocked) {
        this.switchWeapon(cand);
        break;
      }
    }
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
