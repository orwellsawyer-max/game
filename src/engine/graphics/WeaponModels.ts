import * as THREE from 'three';
import {
  getDefaultAttachmentsForWeapon,
  getWeaponArchetype,
  WEAPONS,
} from '../data/weapons';
import {
  ActiveHotbarKind,
  AttachmentId,
  EquippedAttachments,
  GrenadeId,
  ScopeOverlayMode,
  WeaponArchetype,
  WeaponId,
  WeaponUpgradeLevels,
} from '../types';
import {
  createBeveledBoxGeo,
  createCableGeo,
  createDetailedBarrelGeo,
  createExtrudedProfileGeo,
  createLatheGeo,
  createPicatinnyRailGeo,
  createSideSilhouetteGeo,
  createVentShroudGeo,
  mergeGeos,
  Spring1D,
} from './GeometryKit';
import { ViewmodelHandsRig, WeaponHandTargets } from './ViewmodelHands';

export interface WeaponRig {
  id: WeaponId;
  archetype: WeaponArchetype;
  root: THREE.Group;
  modelGroup: THREE.Group;
  boltMesh: THREE.Mesh;
  magazineMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  emissiveStrip: THREE.Mesh;
  muzzleFlashSprite: THREE.Mesh;
  chargeGlowMesh?: THREE.Mesh;
  cylinderGroup?: THREE.Group;
  barrelHingeGroup?: THREE.Group;
  topCoverGroup?: THREE.Group;
  minigunBarrelGroup?: THREE.Group;
  upgradeMuzzleBrake: THREE.Group;
  upgradeOpticShroud: THREE.Group;
  upgradeExtMagShoe: THREE.Mesh;
  upgradeOverclockCore: THREE.Mesh;
  attachmentOptics: Partial<Record<AttachmentId, THREE.Object3D>>;
  attachmentMuzzles: Partial<Record<AttachmentId, THREE.Object3D>>;
  attachmentUnderbarrels: Partial<Record<AttachmentId, THREE.Object3D>>;
  magExtSleeve: THREE.Mesh;
  handTargets: WeaponHandTargets;
  baseMagPos: THREE.Vector3;
  baseMagRot: THREE.Euler;
  baseBoltPos: THREE.Vector3;
  opticMountY: number;
  builtinHoloReticleOffset: number;
  ironAdsY: number;
  activeOpticId: AttachmentId;
  primaryMat: THREE.MeshStandardMaterial;
  anodizedTrimMat: THREE.MeshStandardMaterial;
  defaultPrimaryHex: number;
  defaultTrimHex: number;
}

interface WeaponMaterialPalette {
  primaryMat: THREE.MeshStandardMaterial;
  anodizedTrimMat: THREE.MeshStandardMaterial;
  darkPolymerMat: THREE.MeshStandardMaterial;
  carbonMat: THREE.MeshStandardMaterial;
  barrelSteelMat: THREE.MeshStandardMaterial;
  chromeBoltMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  copperCoilMat: THREE.MeshStandardMaterial;
  woodGripMat: THREE.MeshStandardMaterial;
  opticGlassMat: THREE.MeshStandardMaterial;
  accentGlowMat: THREE.MeshStandardMaterial;
  reticleMat: THREE.MeshBasicMaterial;
  tritiumMat: THREE.MeshBasicMaterial;
  oledBgMat: THREE.MeshStandardMaterial;
  flashMat: THREE.MeshBasicMaterial;
}

export class WeaponViewmodelController {
  public readonly container: THREE.Group;
  private rigs: Map<WeaponId, WeaponRig> = new Map();
  private activeId: WeaponId = 'carbine';
  private pendingUpgrades: Record<WeaponId, WeaponUpgradeLevels> | null = null;
  private pendingAttachments: Partial<Record<WeaponId, EquippedAttachments>> = {};

  // Critically-damped Spring Kinematics for silky-smooth gunplay
  private recoilZSpring = new Spring1D(0);
  private recoilPitchSpring = new Spring1D(0);
  private recoilRollSpring = new Spring1D(0);
  private boltSpring = new Spring1D(0);
  private swayXSpring = new Spring1D(0);
  private swayYSpring = new Spring1D(0);
  private landDipSpring = new Spring1D(0);
  private switchOffsetSpring = new Spring1D(0);

  private adsBlend = 0;
  private bobPhase = 0;
  private muzzleFlashTimer = 0;
  private reloadAnimTimer = 0;
  private reloadDuration = 1.5;
  private isEmptyReload = true;

  private drawAnimTimer = 0;
  private drawDuration = 0.36;
  private inspectTimer = 0;
  private readonly inspectDuration = 2.4;
  private grenadeHoldBlend = 0;
  private grenadeThrowImpulse = 0;
  private knifeActionTimer = 0;
  private knifeActionDuration = 0.32;
  private knifeActionKind: 'stab' | 'throw' = 'stab';
  private knifeGroup: THREE.Group | null = null;
  private cylinderTargetAngle = 0;
  private cylinderCurrentAngle = 0;
  private slideBlend = 0;
  private sprintBlend = 0;
  private triggerPullTimer = 0;
  private instantHandsSnap = true;
  private handsRig: ViewmodelHandsRig | null = null;

  private sharedMaterials: THREE.Material[] = [];
  private sharedGeometries: THREE.BufferGeometry[] = [];

  constructor(options?: { showHands?: boolean }) {
    this.container = new THREE.Group();
    if (options?.showHands !== false) {
      this.handsRig = new ViewmodelHandsRig();
      this.container.add(this.handsRig.root);
      this.knifeGroup = this.buildCombatKnifeViewmodel();
      this.knifeGroup.visible = false;
      this.container.add(this.knifeGroup);
    }
    this.setActiveWeapon('carbine', true);
  }

  private buildCombatKnifeViewmodel(): THREE.Group {
    const g = buildDetailedCombatKnifeGroup(
      (geo) => this.trackGeo(geo),
      (mat) => this.trackMat(mat),
    );
    return g;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.sharedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.sharedMaterials.push(mat);
    return mat;
  }

  private getOrCreateRig(id: WeaponId): WeaponRig {
    const existing = this.rigs.get(id);
    if (existing) return existing;
    const rig = this.createWeaponRig(id);
    rig.root.visible = id === this.activeId;
    this.container.add(rig.root);
    this.rigs.set(id, rig);
    if (this.pendingUpgrades) {
      this.applyUpgradesToRig(rig, this.pendingUpgrades[id]);
    }
    const att = this.pendingAttachments[id] ?? getDefaultAttachmentsForWeapon(id);
    this.applyAttachmentsToRig(rig, att);
    return rig;
  }

  private createPalette(id: WeaponId): WeaponMaterialPalette {
    const v = WEAPONS[id].visual;
    return {
      primaryMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: v.primaryColor,
          roughness: 0.32,
          metalness: 0.84,
        }),
      ),
      anodizedTrimMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3b495e,
          roughness: 0.28,
          metalness: 0.88,
        }),
      ),
      darkPolymerMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: v.secondaryColor,
          roughness: 0.68,
          metalness: 0.2,
        }),
      ),
      carbonMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x161d28,
          roughness: 0.48,
          metalness: 0.42,
        }),
      ),
      barrelSteelMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x7c8ca3,
          roughness: 0.2,
          metalness: 0.94,
        }),
      ),
      chromeBoltMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdbe4ef,
          roughness: 0.14,
          metalness: 0.96,
        }),
      ),
      brassMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xeab308,
          roughness: 0.24,
          metalness: 0.9,
        }),
      ),
      copperCoilMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.24,
          metalness: 0.9,
        }),
      ),
      woodGripMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x6b4426,
          roughness: 0.56,
          metalness: 0.08,
        }),
      ),
      opticGlassMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.12,
          roughness: 0.06,
          metalness: 0.1,
          transparent: true,
          opacity: 0.11,
          depthWrite: false,
        }),
      ),
      accentGlowMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: v.accentColor,
          emissive: v.accentColor,
          emissiveIntensity: 1.5,
          roughness: 0.2,
          metalness: 0.3,
        }),
      ),
      reticleMat: this.trackMat(
        new THREE.MeshBasicMaterial({
          color: v.accentColor,
          transparent: true,
          opacity: 0.95,
        }),
      ),
      tritiumMat: this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
        }),
      ),
      oledBgMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b1220,
          emissive: 0x0f172a,
          emissiveIntensity: 0.4,
          roughness: 0.12,
          metalness: 0.15,
        }),
      ),
      flashMat: this.trackMat(
        new THREE.MeshBasicMaterial({
          color: v.muzzleColor,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    };
  }

  private addTriggerAndGuard(
    modelGroup: THREE.Group,
    pal: WeaponMaterialPalette,
    zCenter: number,
    yCenter: number,
  ): void {
    const guardPts: Array<[number, number]> = [
      [zCenter - 0.036, yCenter + 0.014],
      [zCenter + 0.032, yCenter + 0.014],
      [zCenter + 0.026, yCenter - 0.028],
      [zCenter - 0.024, yCenter - 0.028],
    ];
    const holePts: Array<[number, number]> = [
      [zCenter - 0.025, yCenter + 0.006],
      [zCenter - 0.016, yCenter - 0.02],
      [zCenter + 0.018, yCenter - 0.02],
      [zCenter + 0.022, yCenter + 0.006],
    ];
    const guard = new THREE.Mesh(
      this.trackGeo(createSideSilhouetteGeo(guardPts, 0.014, 0.002, 0.002, 1, [holePts])),
      pal.darkPolymerMat,
    );
    modelGroup.add(guard);

    const triggerPts: Array<[number, number]> = [
      [zCenter - 0.004, yCenter + 0.006],
      [zCenter + 0.006, yCenter + 0.006],
      [zCenter + 0.012, yCenter - 0.014],
      [zCenter + 0.004, yCenter - 0.015],
    ];
    const trigger = new THREE.Mesh(
      this.trackGeo(createSideSilhouetteGeo(triggerPts, 0.006, 0.001, 0.001)),
      pal.chromeBoltMat,
    );
    modelGroup.add(trigger);
  }

  private addRearOled(
    modelGroup: THREE.Group,
    pal: WeaponMaterialPalette,
    x: number,
    y: number,
    z: number,
    rotX = -0.22,
  ): void {
    const bezel = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.032, 0.022, 0.012, 0.002, 0.003)),
      pal.anodizedTrimMat,
    );
    bezel.position.set(x, y, z);
    bezel.rotation.x = rotX;
    modelGroup.add(bezel);

    const screen = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.025, 0.015, 0.003)),
      pal.oledBgMat,
    );
    screen.position.set(0, 0, 0.006);
    bezel.add(screen);

    const barTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.0035, 0.002)),
      pal.reticleMat,
    );
    barTop.position.set(0, 0.003, 0.0078);
    bezel.add(barTop);

    const barBot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.014, 0.0025, 0.002)),
      pal.tritiumMat,
    );
    barBot.position.set(-0.002, -0.003, 0.0078);
    bezel.add(barBot);
  }

  private addHoloOptic(
    modelGroup: THREE.Group,
    pal: WeaponMaterialPalette,
    yBase: number,
    zBase: number,
    scale = 1.0,
  ): THREE.Group {
    const holoGroup = new THREE.Group();
    const hoodPts: Array<[number, number]> = [
      [-0.044, 0],
      [0.044, 0],
      [0.038, 0.046],
      [-0.038, 0.046],
    ];
    const holePts: Array<[number, number]> = [
      [-0.034, 0.008],
      [-0.028, 0.039],
      [0.028, 0.039],
      [0.034, 0.008],
    ];
    const shroud = new THREE.Mesh(
      this.trackGeo(createSideSilhouetteGeo(hoodPts, 0.044, 0.0025, 0.0025, 1, [holePts])),
      pal.carbonMat,
    );
    shroud.rotation.y = Math.PI / 2;
    shroud.scale.setScalar(scale);
    shroud.position.set(0, yBase, zBase);
    holoGroup.add(shroud);

    const riser = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.034 * scale, 0.007 * scale, 0.072 * scale, 0.002, 0.002)),
      pal.anodizedTrimMat,
    );
    riser.position.set(0, yBase - 0.002 * scale, zBase);
    holoGroup.add(riser);

    const lens = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.034 * scale, 0.026 * scale)),
      pal.opticGlassMat,
    );
    lens.position.set(0, yBase + 0.024 * scale, zBase);
    holoGroup.add(lens);

    const reticleRing = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.006 * scale, 0.0082 * scale, 18)),
      pal.reticleMat,
    );
    reticleRing.position.set(0, yBase + 0.024 * scale, zBase - 0.001);
    holoGroup.add(reticleRing);

    const reticleDot = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.0018 * scale, 8)),
      pal.reticleMat,
    );
    reticleDot.position.set(0, yBase + 0.024 * scale, zBase - 0.001);
    holoGroup.add(reticleDot);
    modelGroup.add(holoGroup);
    return holoGroup;
  }

  private buildMuzzleFlash(pal: WeaponMaterialPalette, zPos: number, yPos: number): THREE.Mesh {
    const finA = new THREE.ConeGeometry(0.032, 0.14, 4);
    finA.rotateX(-Math.PI / 2);
    finA.translate(0, 0, -0.06);
    const finB = new THREE.PlaneGeometry(0.11, 0.11);
    const finC = new THREE.PlaneGeometry(0.11, 0.11);
    finC.rotateZ(Math.PI / 4);
    const flashGeo = this.trackGeo(mergeGeos([finA, finB, finC], true));
    const mesh = new THREE.Mesh(flashGeo, pal.flashMat);
    mesh.position.set(0, yPos, zPos);
    mesh.visible = false;
    return mesh;
  }

  private buildUpgradeAttachments(
    pal: WeaponMaterialPalette,
    muzzleZ: number,
    muzzleY: number,
    opticY: number,
    opticZ: number,
    magPos: THREE.Vector3,
    corePos: THREE.Vector3,
  ): {
    upgradeMuzzleBrake: THREE.Group;
    upgradeOpticShroud: THREE.Group;
    upgradeExtMagShoe: THREE.Mesh;
    upgradeOverclockCore: THREE.Mesh;
  } {
    // 1. Muzzle Brake / Compensator
    const upgradeMuzzleBrake = new THREE.Group();
    upgradeMuzzleBrake.position.set(0, muzzleY, muzzleZ);
    const brakeBody = new THREE.Mesh(
      this.trackGeo(
        createLatheGeo(
          [
            [0.017, 0],
            [0.022, -0.012],
            [0.022, -0.024],
            [0.015, -0.028],
            [0.023, -0.036],
            [0.023, -0.052],
            [0.011, -0.056],
          ],
          12,
          'z',
        ),
      ),
      pal.anodizedTrimMat,
    );
    const brakeRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.023, 0.003, 6, 12)),
      pal.brassMat,
    );
    brakeRing.position.z = -0.044;
    upgradeMuzzleBrake.add(brakeBody, brakeRing);
    upgradeMuzzleBrake.visible = false;

    // 2. Upgraded Optic Shroud Wings
    const upgradeOpticShroud = new THREE.Group();
    upgradeOpticShroud.position.set(0, opticY, opticZ);
    const wingGeo = this.trackGeo(createBeveledBoxGeo(0.008, 0.036, 0.072, 0.002, 0.003));
    const wingL = new THREE.Mesh(wingGeo, pal.anodizedTrimMat);
    wingL.position.set(-0.026, 0, 0);
    wingL.rotation.z = -0.14;
    const wingR = new THREE.Mesh(wingGeo, pal.anodizedTrimMat);
    wingR.position.set(0.026, 0, 0);
    wingR.rotation.z = 0.14;
    const capBar = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.054, 0.007, 0.074, 0.002, 0.002)),
      pal.accentGlowMat,
    );
    capBar.position.set(0, 0.021, 0);
    upgradeOpticShroud.add(wingL, wingR, capBar);
    upgradeOpticShroud.visible = false;

    // 3. Extended Mag Shoe
    const upgradeExtMagShoe = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.034, 0.032, 0.06, 0.003, 0.005)),
      pal.brassMat,
    );
    upgradeExtMagShoe.position.set(magPos.x, magPos.y - 0.095, magPos.z - 0.012);
    upgradeExtMagShoe.visible = false;

    // 4. Overclock Plasma Capacitor Core
    const upgradeOverclockCore = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.064, 0.022, 0.105, 0.003, 0.004)),
      pal.accentGlowMat,
    );
    upgradeOverclockCore.position.copy(corePos);
    upgradeOverclockCore.visible = false;

    return {
      upgradeMuzzleBrake,
      upgradeOpticShroud,
      upgradeExtMagShoe,
      upgradeOverclockCore,
    };
  }

  private buildAttachmentMounts(
    modelGroup: THREE.Group,
    pal: WeaponMaterialPalette,
    muzzleZ: number,
    muzzleY: number,
    opticMountY: number,
    opticMountZ: number,
    underY: number,
    underZ: number,
    builtinHolo?: THREE.Group,
    builtinScope?: THREE.Group,
    builtinIron?: THREE.Group,
  ): {
    attachmentOptics: Partial<Record<AttachmentId, THREE.Object3D>>;
    attachmentMuzzles: Partial<Record<AttachmentId, THREE.Object3D>>;
    attachmentUnderbarrels: Partial<Record<AttachmentId, THREE.Object3D>>;
  } {
    const attachmentOptics: Partial<Record<AttachmentId, THREE.Object3D>> = {};
    const attachmentMuzzles: Partial<Record<AttachmentId, THREE.Object3D>> = {};
    const attachmentUnderbarrels: Partial<Record<AttachmentId, THREE.Object3D>> = {};

    // Iron Sights (uses custom iron group if supplied, e.g. pump_shotgun ghost-ring)
    if (builtinIron) {
      modelGroup.add(builtinIron);
      attachmentOptics.opt_iron = builtinIron;
    } else {
      const ironGroup = new THREE.Group();
      const rearPost = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.024, 0.018, 0.016, 0.002, 0.002)),
        pal.anodizedTrimMat,
      );
      rearPost.position.set(0, opticMountY + 0.009, opticMountZ + 0.075);
      const frontPost = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.005, 0.016, 0.01)),
        pal.tritiumMat,
      );
      frontPost.position.set(0, opticMountY + 0.01, muzzleZ + 0.08);
      ironGroup.add(rearPost, frontPost);
      modelGroup.add(ironGroup);
      attachmentOptics.opt_iron = ironGroup;
    }

    // Red Dot Reflex (wide open arch & slim base for clear sight picture on shotguns & rifles)
    const rdsGroup = new THREE.Group();
    const rdsBase = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.028, 0.007, 0.044, 0.002, 0.002)),
      pal.anodizedTrimMat,
    );
    rdsBase.position.set(0, opticMountY + 0.0035, opticMountZ);
    const rdsArch = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.021, 0.0022, 6, 18, Math.PI)),
      pal.carbonMat,
    );
    rdsArch.position.set(0, opticMountY + 0.009, opticMountZ - 0.004);
    const rdsGlass = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.019, 16, 0, Math.PI)),
      pal.opticGlassMat,
    );
    rdsGlass.position.set(0, opticMountY + 0.009, opticMountZ - 0.004);
    const rdsDot = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.002, 10)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e })),
    );
    rdsDot.position.set(0, opticMountY + 0.022, opticMountZ - 0.004);
    rdsGroup.add(rdsBase, rdsArch, rdsGlass, rdsDot);
    modelGroup.add(rdsGroup);
    attachmentOptics.opt_red_dot = rdsGroup;

    // Holo Sight
    attachmentOptics.opt_holo =
      builtinHolo ?? this.addHoloOptic(modelGroup, pal, opticMountY, opticMountZ, 0.92);

    // 4x ACOG Prism
    const acogGroup = new THREE.Group();
    const acogTube = new THREE.Mesh(
      this.trackGeo(
        createLatheGeo(
          [
            [0.018, 0.06],
            [0.015, 0.01],
            [0.015, -0.035],
            [0.022, -0.065],
            [0.022, -0.082],
          ],
          14,
          'z',
        ),
      ),
      pal.anodizedTrimMat,
    );
    acogTube.position.set(0, opticMountY + 0.024, opticMountZ);
    const acogFiber = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.006, 0.005, 0.075)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.8,
        }),
      ),
    );
    acogFiber.position.set(0, opticMountY + 0.044, opticMountZ - 0.01);
    const acogMount = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.026, 0.018, 0.064, 0.002, 0.002)),
      pal.carbonMat,
    );
    acogMount.position.set(0, opticMountY + 0.008, opticMountZ);
    acogGroup.add(acogTube, acogFiber, acogMount);
    modelGroup.add(acogGroup);
    attachmentOptics.opt_acog_4x = acogGroup;

    // 8x Long-Range Scope
    if (builtinScope) {
      attachmentOptics.opt_sniper_8x = builtinScope;
    } else {
      const scopeGroup = new THREE.Group();
      const scopeBody = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.02, 0.095],
              [0.02, 0.055],
              [0.013, 0.035],
              [0.013, -0.065],
              [0.025, -0.098],
              [0.025, -0.148],
            ],
            14,
            'z',
          ),
        ),
        pal.anodizedTrimMat,
      );
      scopeBody.position.set(0, opticMountY + 0.026, opticMountZ - 0.02);
      const scopeRings = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.026, 0.022, 0.096, 0.002, 0.002)),
        pal.carbonMat,
      );
      scopeRings.position.set(0, opticMountY + 0.008, opticMountZ - 0.02);
      scopeGroup.add(scopeBody, scopeRings);
      modelGroup.add(scopeGroup);
      attachmentOptics.opt_sniper_8x = scopeGroup;
    }

    // 12x Thermal Scope
    const thermGroup = new THREE.Group();
    const thermBody = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.042, 0.042, 0.14, 0.004, 0.004)),
      pal.carbonMat,
    );
    thermBody.position.set(0, opticMountY + 0.026, opticMountZ - 0.015);
    const thermObjective = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.023, 0.021, 0.048, 14)),
      pal.anodizedTrimMat,
    );
    thermObjective.rotation.x = Math.PI / 2;
    thermObjective.position.set(0, opticMountY + 0.026, opticMountZ - 0.098);
    const thermGlow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.045, 0.006, 0.065)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 1.5,
        }),
      ),
    );
    thermGlow.position.set(0, opticMountY + 0.032, opticMountZ - 0.015);
    thermGroup.add(thermBody, thermObjective, thermGlow);
    modelGroup.add(thermGroup);
    attachmentOptics.opt_thermal_12x = thermGroup;

    // Muzzle Attachments
    const silGroup = new THREE.Group();
    silGroup.position.set(0, muzzleY, muzzleZ);
    const silBody = new THREE.Mesh(
      this.trackGeo(
        createLatheGeo(
          [
            [0.018, 0.004],
            [0.02, -0.012],
            [0.02, -0.145],
            [0.014, -0.155],
          ],
          14,
          'z',
        ),
      ),
      pal.carbonMat,
    );
    const silRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.014, 14)),
      pal.anodizedTrimMat,
    );
    silRing.rotation.x = Math.PI / 2;
    silRing.position.z = -0.018;
    silGroup.add(silBody, silRing);
    modelGroup.add(silGroup);
    attachmentMuzzles.muz_silencer = silGroup;

    const compGroup = new THREE.Group();
    compGroup.position.set(0, muzzleY, muzzleZ);
    const compBody = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.032, 0.028, 0.056, 0.003, 0.003)),
      pal.anodizedTrimMat,
    );
    compBody.position.z = -0.026;
    compGroup.add(compBody);
    modelGroup.add(compGroup);
    attachmentMuzzles.muz_compensator = compGroup;

    const heavyBblGroup = new THREE.Group();
    heavyBblGroup.position.set(0, muzzleY, muzzleZ);
    const heavySleeve = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.017, 0.019, 0.11, 12)),
      pal.barrelSteelMat,
    );
    heavySleeve.rotation.x = Math.PI / 2;
    heavySleeve.position.z = -0.052;
    heavyBblGroup.add(heavySleeve);
    modelGroup.add(heavyBblGroup);
    attachmentMuzzles.muz_heavy_barrel = heavyBblGroup;

    // Underbarrel Attachments
    const vertGripGroup = new THREE.Group();
    vertGripGroup.position.set(0, underY, underZ);
    const vertStem = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.024, 0.088, 0.028, 0.004, 0.004)),
      pal.darkPolymerMat,
    );
    vertStem.position.y = -0.042;
    vertGripGroup.add(vertStem);
    modelGroup.add(vertGripGroup);
    attachmentUnderbarrels.ub_vert_grip = vertGripGroup;

    const angledGroup = new THREE.Group();
    angledGroup.position.set(0, underY, underZ);
    const angledBody = new THREE.Mesh(
      this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.038, 0],
            [0.036, 0],
            [0.016, -0.044],
            [-0.014, -0.044],
          ],
          0.024,
          0.003,
          0.003,
        ),
      ),
      pal.anodizedTrimMat,
    );
    angledGroup.add(angledBody);
    modelGroup.add(angledGroup);
    attachmentUnderbarrels.ub_angled_grip = angledGroup;

    const laserGroup = new THREE.Group();
    laserGroup.position.set(0.034, underY + 0.016, underZ - 0.02);
    const peqBox = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.022, 0.022, 0.056, 0.002, 0.002)),
      pal.carbonMat,
    );
    const laserBeam = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0014, 0.0014, 1.35, 6)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    laserBeam.rotation.x = Math.PI / 2;
    laserBeam.position.z = -0.7;
    laserGroup.add(peqBox, laserBeam);
    modelGroup.add(laserGroup);
    attachmentUnderbarrels.ub_tac_laser = laserGroup;

    return {
      attachmentOptics,
      attachmentMuzzles,
      attachmentUnderbarrels,
    };
  }

  private createWeaponRig(id: WeaponId): WeaponRig {
    const def = WEAPONS[id];
    const arch = getWeaponArchetype(id);
    const pal = this.createPalette(id);

    const root = new THREE.Group();
    const modelGroup = new THREE.Group();
    modelGroup.scale.setScalar(def.visual.scale);
    root.add(modelGroup);

    const muzzlePoint = new THREE.Object3D();
    let boltMesh!: THREE.Mesh;
    let magazineMesh!: THREE.Mesh;
    let emissiveStrip!: THREE.Mesh;
    let muzzleFlashSprite!: THREE.Mesh;
    let chargeGlowMesh: THREE.Mesh | undefined;
    let cylinderGroup: THREE.Group | undefined;
    let barrelHingeGroup: THREE.Group | undefined;
    let topCoverGroup: THREE.Group | undefined;
    let minigunBarrelGroup: THREE.Group | undefined;
    let builtinHolo: THREE.Group | undefined;
    let builtinScope: THREE.Group | undefined;
    let builtinIron: THREE.Group | undefined;
    let builtinHoloReticleOffset = 0.024 * 0.92;

    const rightGrip = new THREE.Object3D();
    const leftGrip = new THREE.Object3D();
    const magGrip = new THREE.Object3D();
    const boltRack = new THREE.Object3D();

    let muzzleZ = -0.45;
    let muzzleY = 0.03;
    let opticY = 0.08;
    let opticZ = 0.02;
    let opticMountY = 0.068;
    let opticMountZ = 0.02;
    let underY = -0.008;
    let underZ = -0.22;
    const magCorePos = new THREE.Vector3(0, -0.04, -0.07);
    const corePos = new THREE.Vector3(0, 0.02, -0.06);

    if (arch === 'carbine') {
      // MK-IV Pulse Carbine: Sculpted Upper/Lower AR Receiver, M-LOK Shroud, Gas Tube, Fluted Barrel
      const upperGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.14, 0.002],
            [0.14, 0.002],
            [0.14, 0.046],
            [0.11, 0.062],
            [-0.13, 0.062],
            [-0.14, 0.045],
          ],
          0.056,
          0.004,
          0.004,
        ),
      );
      modelGroup.add(new THREE.Mesh(upperGeo, pal.primaryMat));

      const lowerGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.135, -0.052],
            [-0.045, -0.052],
            [-0.025, -0.022],
            [0.125, -0.022],
            [0.125, 0.006],
            [-0.135, 0.006],
          ],
          0.05,
          0.003,
          0.003,
        ),
      );
      modelGroup.add(new THREE.Mesh(lowerGeo, pal.anodizedTrimMat));

      // Top Full-Length Picatinny Rail
      const topRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.46, 0.024, 0.01, 0.018)),
        pal.carbonMat,
      );
      topRail.position.set(0, 0.064, -0.1);
      modelGroup.add(topRail);

      // Vented M-LOK Handguard Shroud
      const shroud = new THREE.Mesh(
        this.trackGeo(createVentShroudGeo(0.058, 0.062, 0.24, 5)),
        pal.darkPolymerMat,
      );
      shroud.position.set(0, 0.028, -0.25);
      modelGroup.add(shroud);

      // Fluted Precision Barrel + Muzzle Compensator
      const barrel = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.32, 0.012, -1, true, 14)),
        pal.barrelSteelMat,
      );
      barrel.position.set(0, 0.032, -0.14);
      modelGroup.add(barrel);

      // Exposed Braided Gas Block Tube along upper receiver
      const gasTube = new THREE.Mesh(
        this.trackGeo(
          createCableGeo(
            [
              [0, 0.044, -0.12],
              [0.018, 0.048, -0.22],
              [0.018, 0.042, -0.34],
              [0, 0.038, -0.36],
            ],
            0.004,
            10,
            6,
          ),
        ),
        pal.chromeBoltMat,
      );
      modelGroup.add(gasTube);

      // Angled Foregrip under handguard
      const foregripPts: Array<[number, number]> = [
        [-0.035, 0],
        [0.03, 0],
        [0.012, -0.058],
        [-0.018, -0.058],
      ];
      const foregrip = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(foregripPts, 0.026, 0.003, 0.003)),
        pal.darkPolymerMat,
      );
      foregrip.position.set(0, -0.004, -0.25);
      modelGroup.add(foregrip);

      // Ergonomic Textured Pistol Grip
      const gripPts: Array<[number, number]> = [
        [-0.018, 0],
        [0.022, 0],
        [0.048, -0.11],
        [0.012, -0.118],
      ];
      const grip = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(gripPts, 0.034, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.02, 0.088);
      modelGroup.add(grip);

      this.addTriggerAndGuard(modelGroup, pal, 0.04, -0.034);

      // Skeletonized Precision Buttstock with Rubber Pad
      const stockPts: Array<[number, number]> = [
        [0.12, 0.005],
        [0.32, 0.012],
        [0.32, -0.075],
        [0.27, -0.075],
        [0.21, -0.022],
        [0.12, -0.022],
      ];
      const stockHole: Array<[number, number]> = [
        [0.18, -0.005],
        [0.28, -0.005],
        [0.28, -0.045],
        [0.23, -0.022],
      ];
      const stock = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(stockPts, 0.032, 0.003, 0.003, 1, [stockHole])),
        pal.darkPolymerMat,
      );
      stock.position.set(0, 0.01, 0);
      modelGroup.add(stock);

      // Charging Handle & Selector Switch
      const chargingHandle = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.042, 0.012, 0.028, 0.002, 0.002)),
        pal.anodizedTrimMat,
      );
      chargingHandle.position.set(0, 0.048, 0.142);
      modelGroup.add(chargingHandle);

      // Reciprocating Chrome Bolt Carrier
      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.012, 0.024, 0.082, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.026, 0.034, -0.02);
      modelGroup.add(boltMesh);

      // Curved Tactical Polymer Magazine + Brass Top Cartridge
      const magPts: Array<[number, number]> = [
        [-0.028, 0],
        [0.028, 0],
        [0.018, -0.14],
        [-0.044, -0.132],
      ];
      magazineMesh = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(magPts, 0.028, 0.003, 0.003)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.038, -0.085);
      const magBrass = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.016, 0.01, 0.042, 0.002, 0.002)),
        pal.brassMat,
      );
      magBrass.position.set(0, -0.008, 0);
      magazineMesh.add(magBrass);
      modelGroup.add(magazineMesh);

      // Emissive Accent Strip & Holo Optic & Rear OLED
      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.062, 0.007, 0.18)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.028, -0.16);
      modelGroup.add(emissiveStrip);

      builtinHolo = this.addHoloOptic(modelGroup, pal, 0.072, 0.02, 1.0);
      builtinHoloReticleOffset = 0.024 * 1.0;
      this.addRearOled(modelGroup, pal, 0, 0.04, 0.145);

      rightGrip.position.set(0.032, -0.056, 0.118);
      leftGrip.position.set(-0.022, -0.042, -0.185);
      magGrip.position.set(-0.02, -0.06, 0.04);
      boltRack.position.set(-0.028, 0.056, 0.195);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.46;
      muzzleY = 0.032;
      opticY = 0.095;
      opticZ = 0.02;
      opticMountY = 0.072;
      opticMountZ = 0.02;
      underY = -0.004;
      underZ = -0.25;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.028, -0.05);
    } else if (arch === 'pump_shotgun') {
      // Vanguard M8 Breacher: Milled Receiver, Lathe Barrel + Mag Tube, Ribbed Pump, 4x Side-Saddle 12G Shells
      const recPts: Array<[number, number]> = [
        [-0.13, -0.032],
        [0.14, -0.025],
        [0.135, 0.054],
        [-0.13, 0.054],
      ];
      modelGroup.add(
        new THREE.Mesh(
          this.trackGeo(createSideSilhouetteGeo(recPts, 0.062, 0.005, 0.005)),
          pal.primaryMat,
        ),
      );

      // Top Heatshield & Picatinny Rail
      const topRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.24, 0.026, 0.01, 0.018)),
        pal.carbonMat,
      );
      topRail.position.set(0, 0.058, -0.01);
      modelGroup.add(topRail);

      // Heavy Lathe-Turned 12-Gauge Barrel with Ribbed Choke
      const barrel = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.42, 0.017, -1, true, 16)),
        pal.barrelSteelMat,
      );
      barrel.position.set(0, 0.034, -0.12);
      modelGroup.add(barrel);

      // Underbarrel Tubular Magazine + Barrel Clamp
      const magTube = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.014, 0],
              [0.014, -0.35],
              [0.017, -0.36],
              [0.017, -0.385],
              [0.0, -0.39],
            ],
            12,
            'z',
          ),
        ),
        pal.anodizedTrimMat,
      );
      magTube.position.set(0, -0.004, -0.12);
      modelGroup.add(magTube);

      const bblClamp = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.038, 0.062, 0.026, 0.003, 0.004)),
        pal.carbonMat,
      );
      bblClamp.position.set(0, 0.016, -0.42);
      modelGroup.add(bblClamp);

      // Side-Saddle Shell Carrier with 4 Detailed Red+Brass 12-Gauge Shells on Left Side
      const saddlePlate = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.01, 0.044, 0.135, 0.002, 0.003)),
        pal.carbonMat,
      );
      saddlePlate.position.set(-0.035, 0.012, -0.02);
      modelGroup.add(saddlePlate);

      const shellHullGeo = this.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.042, 10));
      const shellBrassGeo = this.trackGeo(new THREE.CylinderGeometry(0.0096, 0.0096, 0.014, 10));
      const shellRedMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.18 }),
      );
      for (let s = 0; s < 4; s++) {
        const sz = -0.065 + s * 0.03;
        const hull = new THREE.Mesh(shellHullGeo, shellRedMat);
        hull.position.set(-0.044, 0.016, sz);
        const brass = new THREE.Mesh(shellBrassGeo, pal.brassMat);
        brass.position.set(-0.044, -0.008, sz);
        modelGroup.add(hull, brass);
      }

      // Reciprocating Ribbed Pump Forend (boltMesh moves back/forward cleanly on shot!)
      const pumpParts: THREE.BufferGeometry[] = [];
      pumpParts.push(createBeveledBoxGeo(0.056, 0.046, 0.175, 0.006, 0.008));
      for (let r = 0; r < 6; r++) {
        const rib = new THREE.BoxGeometry(0.06, 0.049, 0.01);
        rib.translate(0, 0, -0.065 + r * 0.026);
        pumpParts.push(rib);
      }
      boltMesh = new THREE.Mesh(this.trackGeo(mergeGeos(pumpParts, true)), pal.darkPolymerMat);
      boltMesh.position.set(0, -0.006, -0.27);
      modelGroup.add(boltMesh);

      // Chrome Ejection Port Insert
      const ejectBolt = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.008, 0.026, 0.075, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      ejectBolt.position.set(0.032, 0.024, -0.015);
      modelGroup.add(ejectBolt);

      // Pistol Grip + Heavy Combat Stock
      const gripPts: Array<[number, number]> = [
        [-0.016, 0],
        [0.024, 0],
        [0.056, -0.105],
        [0.016, -0.115],
      ];
      const grip = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(gripPts, 0.036, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.024, 0.092);
      modelGroup.add(grip);

      const stock = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [0.125, 0.035],
              [0.34, 0.02],
              [0.34, -0.075],
              [0.24, -0.065],
              [0.125, -0.02],
            ],
            0.038,
            0.004,
            0.004,
          ),
        ),
        pal.darkPolymerMat,
      );
      modelGroup.add(stock);

      this.addTriggerAndGuard(modelGroup, pal, 0.045, -0.034);

      // Tritium Ghost-Ring Rear + Winged Front Blade (toggled inside opt_iron so optics are unobstructed)
      builtinIron = new THREE.Group();
      const ghostRing = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.011, 0.0026, 6, 14)),
        pal.anodizedTrimMat,
      );
      ghostRing.position.set(0, 0.072, 0.095);
      const frontPost = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.005, 0.018, 0.01)),
        pal.tritiumMat,
      );
      frontPost.position.set(0, 0.068, -0.49);
      builtinIron.add(ghostRing, frontPost);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.066, 0.007, 0.14)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.024, -0.03);
      modelGroup.add(emissiveStrip);

      this.addRearOled(modelGroup, pal, 0, 0.042, 0.142);

      // Dummy magazineMesh for uniform rig interface
      magazineMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.01, 0.01, 0.01)),
        pal.carbonMat,
      );
      magazineMesh.visible = false;
      modelGroup.add(magazineMesh);

      rightGrip.position.set(0.032, -0.062, 0.128);
      leftGrip.position.set(-0.024, -0.038, 0.06);
      boltMesh.add(leftGrip);
      magGrip.position.set(0, -0.035, 0.02);
      boltRack.position.set(-0.024, -0.038, -0.18);
      modelGroup.add(rightGrip, magGrip, boltRack);

      muzzleZ = -0.54;
      muzzleY = 0.034;
      opticY = 0.088;
      opticZ = -0.01;
      opticMountY = 0.064;
      opticMountZ = -0.01;
      magCorePos.set(0, -0.02, -0.2);
      corePos.set(0, 0.026, -0.04);
    } else if (id === 'railgun') {
      // Helios X9 Railgun: Twin Magnetic Rails, Copper Induction Coils, Exposed Plasma Core, Braided Cables
      const chassisGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.18, -0.045],
            [0.28, -0.045],
            [0.32, 0.048],
            [0.14, 0.064],
            [-0.18, 0.062],
          ],
          0.068,
          0.005,
          0.005,
          1,
          [
            [
              [0.15, -0.025],
              [0.25, -0.025],
              [0.25, 0.025],
              [0.15, 0.025],
            ],
          ],
        ),
      );
      modelGroup.add(new THREE.Mesh(chassisGeo, pal.primaryMat));

      // Twin Cantilevered Parallel Accelerator Rails extending to -0.68
      const railGeo = this.trackGeo(createBeveledBoxGeo(0.018, 0.022, 0.56, 0.002, 0.003));
      const railTop = new THREE.Mesh(railGeo, pal.barrelSteelMat);
      railTop.position.set(0, 0.048, -0.4);
      const railBot = new THREE.Mesh(railGeo, pal.barrelSteelMat);
      railBot.position.set(0, 0.0, -0.4);
      modelGroup.add(railTop, railBot);

      // 6 Copper Electromagnetic Accelerator Induction Coils along the rails
      const coilGeo = this.trackGeo(createBeveledBoxGeo(0.046, 0.072, 0.016, 0.002, 0.004));
      for (let c = 0; c < 6; c++) {
        const coil = new THREE.Mesh(coilGeo, pal.copperCoilMat);
        coil.position.set(0, 0.024, -0.21 - c * 0.072);
        modelGroup.add(coil);
      }

      // Exposed Glowing Plasma Capacitor Core Between the Rails
      chargeGlowMesh = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 10)),
        pal.accentGlowMat,
      );
      chargeGlowMesh.rotation.x = Math.PI / 2;
      chargeGlowMesh.position.set(0, 0.024, -0.4);
      modelGroup.add(chargeGlowMesh);

      // Twin High-Voltage Braided Power Conduits feeding the coils
      for (const side of [-1, 1]) {
        const cable = new THREE.Mesh(
          this.trackGeo(
            createCableGeo(
              [
                [side * 0.032, -0.02, -0.04],
                [side * 0.044, -0.012, -0.14],
                [side * 0.038, 0.022, -0.26],
                [side * 0.024, 0.024, -0.35],
              ],
              0.0055,
              12,
              6,
            ),
          ),
          pal.carbonMat,
        );
        modelGroup.add(cable);
      }

      // Precision Sniper Scope with Objective Hood & Etched Reticle Lens
      const scopeTube = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.018, 0.1],
              [0.018, 0.06],
              [0.013, 0.045],
              [0.013, -0.07],
              [0.024, -0.1],
              [0.024, -0.155],
            ],
            14,
            'z',
          ),
        ),
        pal.anodizedTrimMat,
      );
      scopeTube.position.set(0, 0.095, -0.02);
      modelGroup.add(scopeTube);

      const scopeLens = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.016, 14)),
        pal.opticGlassMat,
      );
      scopeLens.position.set(0, 0.095, 0.081);
      modelGroup.add(scopeLens);

      const scopeDot = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.005, 0.0068, 16)),
        pal.reticleMat,
      );
      scopeDot.position.set(0, 0.095, 0.08);
      modelGroup.add(scopeDot);

      const scopeMounts = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.028, 0.024, 0.09, 0.002, 0.003)),
        pal.carbonMat,
      );
      scopeMounts.position.set(0, 0.072, -0.02);
      modelGroup.add(scopeMounts);

      // Bolt & Energy Cell Magazine
      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.016, 0.02, 0.075, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.036, 0.035, 0.02);
      modelGroup.add(boltMesh);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.036, 0.11, 0.068, 0.003, 0.004)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.068, -0.08);
      const cellGlow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.04, 0.065, 0.024)),
        pal.accentGlowMat,
      );
      magazineMesh.add(cellGlow);
      modelGroup.add(magazineMesh);

      this.addTriggerAndGuard(modelGroup, pal, 0.04, -0.045);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.072, 0.008, 0.22)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.032, -0.02);
      modelGroup.add(emissiveStrip);

      this.addRearOled(modelGroup, pal, 0, 0.054, 0.28);

      rightGrip.position.set(0.034, -0.064, 0.135);
      leftGrip.position.set(-0.024, -0.044, -0.17);
      magGrip.position.set(-0.02, -0.04, 0.04);
      boltRack.position.set(-0.028, 0.048, 0.06);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.68;
      muzzleY = 0.024;
      opticY = 0.115;
      opticZ = -0.02;
      opticMountY = 0.068;
      opticMountZ = -0.02;
      underY = -0.022;
      underZ = -0.22;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.026, -0.1);
    } else if (arch === 'sniper') {
      // SR-98 Spectre Bolt-Action .338 Sniper: Long Fluted Match Barrel, Muzzle Brake, 8x Precision Scope, Tactical Chassis
      const chassisGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.24, -0.042],
            [0.24, -0.036],
            [0.26, 0.042],
            [0.10, 0.056],
            [-0.24, 0.052],
          ],
          0.058,
          0.005,
          0.005,
        ),
      );
      modelGroup.add(new THREE.Mesh(chassisGeo, pal.primaryMat));

      // Precision Cheek Rest & Buttstock Extension
      const stockPad = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.052, 0.072, 0.12, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      stockPad.position.set(0, -0.004, 0.25);
      modelGroup.add(stockPad);

      const cheekRiser = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.044, 0.022, 0.11, 0.003, 0.003)),
        pal.anodizedTrimMat,
      );
      cheekRiser.position.set(0, 0.052, 0.16);
      modelGroup.add(cheekRiser);

      // Pistol Grip
      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.042, 0.105, 0.046, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.068, 0.13);
      grip.rotation.x = 0.28;
      modelGroup.add(grip);

      // Slotted Free-Float Handguard Forend
      const forend = new THREE.Mesh(
        this.trackGeo(createVentShroudGeo(0.054, 0.05, 0.26, 4)),
        pal.anodizedTrimMat,
      );
      forend.position.set(0, 0.015, -0.26);
      modelGroup.add(forend);

      // Folded Dual Bipod Legs beneath Forend
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 8)),
          pal.carbonMat,
        );
        leg.rotation.x = Math.PI / 2;
        leg.position.set(side * 0.032, -0.024, -0.32);
        modelGroup.add(leg);
      }

      // Long Heavy Fluted Match Barrel extending forward
      const barrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.014, 0.017, 0.56, 12)),
        pal.barrelSteelMat,
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.024, -0.52);
      modelGroup.add(barrel);

      // Dual-Chamber Tactical Muzzle Brake
      const brake = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.036, 0.034, 0.072, 0.003, 0.004)),
        pal.anodizedTrimMat,
      );
      brake.position.set(0, 0.024, -0.81);
      modelGroup.add(brake);

      // High-Magnification 8x Variable Sniper Scope + Turrets + Cantilever Rings
      builtinScope = new THREE.Group();
      const scopeTube = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.021, 0.115],
              [0.021, 0.068],
              [0.014, 0.048],
              [0.014, -0.075],
              [0.028, -0.115],
              [0.028, -0.185],
            ],
            16,
            'z',
          ),
        ),
        pal.anodizedTrimMat,
      );
      scopeTube.position.set(0, 0.098, -0.03);
      builtinScope.add(scopeTube);

      const turretTop = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 10)),
        pal.chromeBoltMat,
      );
      turretTop.position.set(0, 0.116, -0.03);
      builtinScope.add(turretTop);

      const scopeLens = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.018, 14)),
        pal.opticGlassMat,
      );
      scopeLens.position.set(0, 0.098, 0.086);
      builtinScope.add(scopeLens);

      const scopeDot = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.0045, 0.0062, 16)),
        pal.reticleMat,
      );
      scopeDot.position.set(0, 0.098, 0.085);
      builtinScope.add(scopeDot);

      const scopeMounts = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.028, 0.028, 0.11, 0.002, 0.003)),
        pal.carbonMat,
      );
      scopeMounts.position.set(0, 0.068, -0.03);
      builtinScope.add(scopeMounts);
      modelGroup.add(builtinScope);

      // Chromed Bolt Action & Handle + Detachable .338 Box Magazine
      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.018, 0.018, 0.08, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.032, 0.032, 0.015);
      modelGroup.add(boltMesh);

      const boltKnob = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.011, 8, 8)),
        pal.chromeBoltMat,
      );
      boltKnob.position.set(0.022, -0.008, 0.028);
      boltMesh.add(boltKnob);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.032, 0.095, 0.072, 0.003, 0.004)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.064, -0.075);
      modelGroup.add(magazineMesh);

      this.addTriggerAndGuard(modelGroup, pal, 0.04, -0.042);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.062, 0.007, 0.2)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.026, -0.03);
      modelGroup.add(emissiveStrip);

      this.addRearOled(modelGroup, pal, 0, 0.046, 0.24);

      rightGrip.position.set(0.034, -0.062, 0.13);
      leftGrip.position.set(-0.024, -0.036, -0.22);
      magGrip.position.set(-0.02, -0.04, 0.03);
      boltRack.position.set(-0.028, 0.046, 0.05);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = id === 'snp_barrett' ? -0.92 : -0.84;
      muzzleY = 0.024;
      opticY = 0.098;
      opticZ = -0.03;
      opticMountY = 0.062;
      opticMountZ = -0.03;
      underY = -0.022;
      underZ = -0.26;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.024, -0.1);
    } else if (arch === 'smg') {
      // Kestrel Vector SMG: Sleek Angled Super-V Hull, Integrated Fluted Suppressor, Canted Stick Mag, Folding Wire Stock
      const hullPts: Array<[number, number]> = [
        [-0.14, -0.042],
        [-0.08, -0.075],
        [-0.02, -0.075],
        [0.01, -0.024],
        [0.12, -0.024],
        [0.12, 0.048],
        [-0.145, 0.048],
      ];
      modelGroup.add(
        new THREE.Mesh(
          this.trackGeo(createSideSilhouetteGeo(hullPts, 0.052, 0.004, 0.004)),
          pal.primaryMat,
        ),
      );

      // Top Picatinny Rail
      const topRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.28, 0.022, 0.009, 0.016)),
        pal.carbonMat,
      );
      topRail.position.set(0, 0.052, -0.02);
      modelGroup.add(topRail);

      // Perforated Shroud + Lathe-Turned Integrated Suppressor with Cooling Ribs
      const shroud = new THREE.Mesh(
        this.trackGeo(createVentShroudGeo(0.052, 0.052, 0.12, 3)),
        pal.anodizedTrimMat,
      );
      shroud.position.set(0, 0.018, -0.19);
      modelGroup.add(shroud);

      const suppressor = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.018, 0],
              [0.02, -0.02],
              [0.017, -0.025],
              [0.02, -0.032],
              [0.017, -0.04],
              [0.02, -0.048],
              [0.019, -0.19],
              [0.012, -0.2],
            ],
            14,
            'z',
          ),
        ),
        pal.barrelSteelMat,
      );
      suppressor.position.set(0, 0.02, -0.18);
      modelGroup.add(suppressor);

      // Folding Wire Stock
      const wireStock = new THREE.Mesh(
        this.trackGeo(
          createCableGeo(
            [
              [0.016, 0.028, 0.12],
              [0.016, 0.026, 0.25],
              [0, -0.015, 0.265],
              [-0.016, -0.055, 0.25],
              [-0.016, -0.02, 0.12],
            ],
            0.006,
            12,
            6,
          ),
        ),
        pal.anodizedTrimMat,
      );
      modelGroup.add(wireStock);

      // Angled Canted Stick Magazine OR PP-19 Helical Drum
      if (id === 'smg_bizon') {
        magazineMesh = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.22, 14)),
          pal.carbonMat,
        );
        magazineMesh.rotation.x = Math.PI / 2;
        magazineMesh.position.set(0, -0.036, -0.16);
      } else {
        magazineMesh = new THREE.Mesh(
          this.trackGeo(createBeveledBoxGeo(0.026, 0.175, 0.04, 0.003, 0.004)),
          pal.carbonMat,
        );
        magazineMesh.rotation.x = 0.26;
        magazineMesh.position.set(0, -0.088, -0.068);
        const magWitness = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.029, 0.11, 0.012)),
          pal.brassMat,
        );
        magazineMesh.add(magWitness);
      }
      modelGroup.add(magazineMesh);

      // Ergonomic Grip + Stub Foregrip
      const grip = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [-0.014, 0],
              [0.02, 0],
              [0.042, -0.096],
              [0.01, -0.104],
            ],
            0.032,
            0.003,
            0.003,
          ),
        ),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.022, 0.085);
      modelGroup.add(grip);

      const foregrip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.024, 0.055, 0.028, 0.003, 0.003)),
        pal.darkPolymerMat,
      );
      foregrip.position.set(0, -0.032, -0.18);
      modelGroup.add(foregrip);

      this.addTriggerAndGuard(modelGroup, pal, 0.04, -0.032);

      // Compact Reciprocating Charging Bolt
      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.014, 0.016, 0.055, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(-0.028, 0.028, -0.03);
      modelGroup.add(boltMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.056, 0.006, 0.14)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.02, -0.02);
      modelGroup.add(emissiveStrip);

      builtinHolo = this.addHoloOptic(modelGroup, pal, 0.058, 0.0, 0.85);
      builtinHoloReticleOffset = 0.024 * 0.85;
      this.addRearOled(modelGroup, pal, 0, 0.034, 0.124);

      rightGrip.position.set(0.03, -0.056, 0.115);
      leftGrip.position.set(-0.02, -0.052, -0.12);
      magGrip.position.set(-0.018, -0.04, 0.04);
      boltRack.position.set(-0.045, 0.034, 0.03);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.38;
      muzzleY = 0.02;
      opticY = 0.078;
      opticZ = 0.0;
      opticMountY = 0.058;
      opticMountZ = 0.0;
      underY = -0.014;
      underZ = -0.16;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.02, -0.04);
    } else if (arch === 'revolver') {
      // HC-50 Revolver: Vented Underlug Frame, Fluted 6-Chamber Rotating Cylinder w/ Brass Cartridges, Walnut Grip, Cocking Hammer
      const framePts: Array<[number, number]> = [
        [-0.29, 0.005],
        [-0.08, 0.005],
        [-0.05, -0.026],
        [0.09, -0.026],
        [0.105, 0.034],
        [0.06, 0.052],
        [-0.29, 0.052],
      ];
      // Cutout window for the 6-shot cylinder!
      const cylHole: Array<[number, number]> = [
        [-0.068, -0.012],
        [0.024, -0.012],
        [0.024, 0.039],
        [-0.068, 0.039],
      ];
      const frame = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(framePts, 0.036, 0.0035, 0.0035, 1, [cylHole])),
        pal.primaryMat,
      );
      modelGroup.add(frame);

      // Full-Length Vented Barrel Rib + Lathe Crowned Heavy Barrel
      const topVentRib = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.21, 0.02, 0.008, 0.018)),
        pal.anodizedTrimMat,
      );
      topVentRib.position.set(0, 0.054, -0.17);
      modelGroup.add(topVentRib);

      const underlug = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.024, 0.026, 0.21, 0.003, 0.004)),
        pal.anodizedTrimMat,
      );
      underlug.position.set(0, -0.005, -0.18);
      modelGroup.add(underlug);

      const barrel = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.24, 0.014, -1, true, 14)),
        pal.barrelSteelMat,
      );
      barrel.position.set(0, 0.031, -0.068);
      modelGroup.add(barrel);

      // Rotating 6-Chamber Cylinder Group with 6 Individual Visible Brass+Copper Cartridges!
      cylinderGroup = new THREE.Group();
      cylinderGroup.position.set(0, 0.014, -0.022);
      const cylCore = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.084, 18)),
        pal.chromeBoltMat,
      );
      cylCore.rotation.x = Math.PI / 2;
      cylinderGroup.add(cylCore);

      // Fluted ribs & 6 visible rounds inside chambers
      const fluteGeo = this.trackGeo(new THREE.BoxGeometry(0.008, 0.006, 0.072));
      const bulletGeo = this.trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.088, 8));
      bulletGeo.rotateX(Math.PI / 2);
      for (let ch = 0; ch < 6; ch++) {
        const ang = (ch / 6) * Math.PI * 2;
        const fluteAng = ang + Math.PI / 6;
        const flute = new THREE.Mesh(fluteGeo, pal.anodizedTrimMat);
        flute.position.set(Math.cos(fluteAng) * 0.025, Math.sin(fluteAng) * 0.025, 0);
        flute.rotation.z = fluteAng;
        cylinderGroup.add(flute);

        const round = new THREE.Mesh(bulletGeo, pal.brassMat);
        round.position.set(Math.cos(ang) * 0.016, Math.sin(ang) * 0.016, 0.002);
        cylinderGroup.add(round);
      }
      modelGroup.add(cylinderGroup);

      // Contoured Walnut Wood Grip
      const woodGripPts: Array<[number, number]> = [
        [0.048, -0.018],
        [0.096, -0.01],
        [0.132, -0.118],
        [0.086, -0.128],
        [0.062, -0.075],
      ];
      const grip = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(woodGripPts, 0.036, 0.005, 0.005, 2)),
        pal.woodGripMat,
      );
      modelGroup.add(grip);

      this.addTriggerAndGuard(modelGroup, pal, 0.036, -0.032);

      // Pivoting Hammer Spur (`boltMesh` rotates cleanly on fire!)
      boltMesh = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [0, 0],
              [0.016, 0.004],
              [0.024, 0.022],
              [0.01, 0.026],
              [-0.004, 0.014],
            ],
            0.01,
            0.0015,
            0.0015,
          ),
        ),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0, 0.032, 0.095);
      modelGroup.add(boltMesh);

      // Fiber-Optic Tritium Front Blade + Micro Reflex Sight
      const frontSight = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.005, 0.014, 0.014)),
        pal.tritiumMat,
      );
      frontSight.position.set(0, 0.062, -0.285);
      modelGroup.add(frontSight);

      builtinHolo = this.addHoloOptic(modelGroup, pal, 0.056, -0.01, 0.72);
      builtinHoloReticleOffset = 0.024 * 0.72;

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.038, 0.005, 0.16)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.004, -0.17);
      modelGroup.add(emissiveStrip);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.01, 0.01, 0.01)),
        pal.brassMat,
      );
      magazineMesh.visible = false;
      modelGroup.add(magazineMesh);

      rightGrip.position.set(0.03, -0.056, 0.105);
      leftGrip.position.set(-0.025, -0.072, 0.095);
      magGrip.position.set(-0.02, -0.04, 0.03);
      boltRack.position.set(-0.052, 0.015, 0.01);
      modelGroup.add(rightGrip, leftGrip, magGrip, boltRack);

      muzzleZ = -0.32;
      muzzleY = 0.031;
      opticY = 0.072;
      opticZ = -0.01;
      opticMountY = 0.056;
      opticMountZ = -0.01;
      underY = -0.012;
      underZ = -0.16;
      magCorePos.set(0, -0.02, -0.02);
      corePos.set(0, 0.018, -0.14);
    } else if (arch === 'ak') {
      // Stamped AK-47 / AS-VAL Pattern
      const receiver = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.052, 0.056, 0.25, 0.004, 0.004)),
        pal.primaryMat,
      );
      receiver.position.set(0, 0.022, 0.01);
      modelGroup.add(receiver);

      const dustCover = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.046, 0.022, 0.23, 0.005, 0.005)),
        pal.anodizedTrimMat,
      );
      dustCover.position.set(0, 0.054, 0.01);
      modelGroup.add(dustCover);

      const handguard = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.048, 0.052, 0.19, 0.005, 0.005)),
        id === 'ar_asval' ? pal.darkPolymerMat : pal.woodGripMat,
      );
      handguard.position.set(0, 0.02, -0.2);
      modelGroup.add(handguard);

      const gasTube = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 10)),
        pal.anodizedTrimMat,
      );
      gasTube.rotation.x = Math.PI / 2;
      gasTube.position.set(0, 0.046, -0.2);
      modelGroup.add(gasTube);

      if (id === 'ar_asval') {
        const integralCan = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.24, 14)),
          pal.carbonMat,
        );
        integralCan.rotation.x = Math.PI / 2;
        integralCan.position.set(0, 0.024, -0.4);
        modelGroup.add(integralCan);
      } else {
        const barrel = new THREE.Mesh(
          this.trackGeo(createDetailedBarrelGeo(0.32, 0.011, -1, true, 12)),
          pal.barrelSteelMat,
        );
        barrel.position.set(0, 0.024, -0.2);
        modelGroup.add(barrel);
      }

      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.032, 0.11, 0.042, 0.004, 0.004)),
        id === 'ar_asval' ? pal.darkPolymerMat : pal.woodGripMat,
      );
      grip.position.set(0, -0.056, 0.088);
      grip.rotation.x = 0.34;
      modelGroup.add(grip);

      const stock = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [0.12, 0.038],
              [0.33, 0.016],
              [0.33, -0.072],
              [0.24, -0.062],
              [0.12, -0.018],
            ],
            0.034,
            0.004,
            0.004,
          ),
        ),
        id === 'ar_asval' ? pal.anodizedTrimMat : pal.woodGripMat,
      );
      modelGroup.add(stock);

      this.addTriggerAndGuard(modelGroup, pal, 0.036, -0.026);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.016, 0.016, 0.068, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.03, 0.032, -0.02);
      modelGroup.add(boltMesh);

      // Curved Banana Magazine
      const magPts: Array<[number, number]> = [
        [-0.028, 0],
        [0.028, 0],
        [0.004, -0.155],
        [-0.054, -0.14],
      ];
      magazineMesh = new THREE.Mesh(
        this.trackGeo(createSideSilhouetteGeo(magPts, 0.028, 0.003, 0.003)),
        id === 'ar_asval' ? pal.carbonMat : pal.brassMat,
      );
      magazineMesh.position.set(0, -0.028, -0.072);
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.056, 0.006, 0.14)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.022, -0.16);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.032, -0.056, 0.115);
      leftGrip.position.set(-0.022, -0.042, -0.19);
      magGrip.position.set(-0.02, -0.065, 0.03);
      boltRack.position.set(0.038, 0.036, -0.01);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = id === 'ar_asval' ? -0.52 : -0.49;
      muzzleY = 0.024;
      opticY = 0.088;
      opticZ = 0.01;
      opticMountY = 0.066;
      opticMountZ = 0.01;
      underY = -0.006;
      underZ = -0.21;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.022, -0.05);
    } else if (arch === 'bullpup') {
      // FAMAS / AUG Bullpup Compact Chassis (Rear Magwell)
      const body = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.058, 0.072, 0.48, 0.005, 0.005)),
        pal.primaryMat,
      );
      body.position.set(0, 0.022, 0.02);
      modelGroup.add(body);

      const carryRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.28, 0.024, 0.022, 0.018)),
        pal.carbonMat,
      );
      carryRail.position.set(0, 0.068, -0.02);
      modelGroup.add(carryRail);

      const barrel = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.24, 0.012, -1, true, 12)),
        pal.barrelSteelMat,
      );
      barrel.position.set(0, 0.028, -0.22);
      modelGroup.add(barrel);

      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.034, 0.105, 0.044, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.052, -0.04);
      grip.rotation.x = 0.28;
      modelGroup.add(grip);

      this.addTriggerAndGuard(modelGroup, pal, -0.08, -0.028);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.014, 0.018, 0.064, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(-0.032, 0.036, -0.08);
      modelGroup.add(boltMesh);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.028, 0.135, 0.062, 0.003, 0.003)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.068, 0.145);
      magazineMesh.rotation.x = -0.12;
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.062, 0.006, 0.16)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.026, -0.1);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.03, -0.056, -0.01);
      leftGrip.position.set(-0.022, -0.04, -0.21);
      magGrip.position.set(-0.02, -0.045, 0.03);
      boltRack.position.set(-0.036, 0.042, -0.08);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.45;
      muzzleY = 0.028;
      opticY = 0.098;
      opticZ = -0.02;
      opticMountY = 0.08;
      opticMountZ = -0.02;
      underY = -0.016;
      underZ = -0.2;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.024, 0.0);
    } else if (arch === 'p90') {
      // P90 Futuristic Thumbhole PDW + Top Horizontal 50-Round Magazine
      const hull = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [-0.18, -0.02],
              [0.24, -0.04],
              [0.24, 0.052],
              [-0.16, 0.052],
            ],
            0.054,
            0.005,
            0.005,
          ),
        ),
        pal.primaryMat,
      );
      modelGroup.add(hull);

      const topRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.14, 0.024, 0.014, 0.016)),
        pal.carbonMat,
      );
      topRail.position.set(0, 0.064, -0.12);
      modelGroup.add(topRail);

      const muzzle = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.013, 0.014, 0.09, 10)),
        pal.barrelSteelMat,
      );
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.022, -0.22);
      modelGroup.add(muzzle);

      this.addTriggerAndGuard(modelGroup, pal, -0.06, -0.012);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.012, 0.014, 0.042, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(-0.03, 0.032, -0.09);
      modelGroup.add(boltMesh);

      // Top Horizontal P90 Magazine
      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.046, 0.024, 0.25, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      magazineMesh.position.set(0, 0.056, 0.075);
      const roundsRow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.034, 0.012, 0.21)),
        pal.brassMat,
      );
      magazineMesh.add(roundsRow);
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.058, 0.006, 0.14)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.018, -0.06);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.03, -0.04, 0.02);
      leftGrip.position.set(-0.024, -0.032, -0.13);
      magGrip.position.set(-0.02, 0.025, 0.04);
      boltRack.position.set(-0.036, 0.036, -0.09);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.27;
      muzzleY = 0.022;
      opticY = 0.094;
      opticZ = -0.12;
      opticMountY = 0.072;
      opticMountZ = -0.12;
      underY = -0.022;
      underZ = -0.13;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.02, -0.02);
    } else if (arch === 'mag_shotgun') {
      // SPAS-12 / Saiga-12 Heavy Magazine-Fed Combat Shotgun
      const receiver = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.06, 0.064, 0.28, 0.004, 0.004)),
        pal.primaryMat,
      );
      receiver.position.set(0, 0.022, 0);
      modelGroup.add(receiver);

      const shroud = new THREE.Mesh(
        this.trackGeo(createVentShroudGeo(0.056, 0.058, 0.28, 5)),
        pal.anodizedTrimMat,
      );
      shroud.position.set(0, 0.022, -0.26);
      modelGroup.add(shroud);

      const barrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.016, 0.017, 0.42, 12)),
        pal.barrelSteelMat,
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.028, -0.28);
      modelGroup.add(barrel);

      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.034, 0.105, 0.044, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.052, 0.1);
      grip.rotation.x = 0.26;
      modelGroup.add(grip);

      const stock = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.042, 0.072, 0.19, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      stock.position.set(0, 0.01, 0.22);
      modelGroup.add(stock);

      this.addTriggerAndGuard(modelGroup, pal, 0.045, -0.028);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.014, 0.024, 0.078, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.032, 0.03, -0.01);
      modelGroup.add(boltMesh);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.036, 0.148, 0.078, 0.003, 0.003)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.068, -0.08);
      magazineMesh.rotation.x = 0.1;
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.064, 0.007, 0.16)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.022, -0.14);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.032, -0.056, 0.12);
      leftGrip.position.set(-0.024, -0.042, -0.22);
      magGrip.position.set(-0.02, -0.06, 0.04);
      boltRack.position.set(0.04, 0.036, 0.01);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.49;
      muzzleY = 0.028;
      opticY = 0.08;
      opticZ = 0.0;
      opticMountY = 0.056;
      opticMountZ = 0.0;
      underY = -0.014;
      underZ = -0.24;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.022, -0.05);
    } else if (arch === 'double_barrel') {
      // Olympia Over-Under Break-Action Shotgun with Hinged Barrel Group
      const stockAndReceiver = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [-0.08, -0.024],
              [0.12, -0.02],
              [0.32, -0.072],
              [0.32, 0.02],
              [0.12, 0.038],
              [-0.08, 0.048],
            ],
            0.054,
            0.005,
            0.005,
          ),
        ),
        pal.woodGripMat,
      );
      modelGroup.add(stockAndReceiver);

      const breakActionBlock = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.056, 0.058, 0.14, 0.004, 0.004)),
        pal.primaryMat,
      );
      breakActionBlock.position.set(0, 0.018, -0.02);
      modelGroup.add(breakActionBlock);

      this.addTriggerAndGuard(modelGroup, pal, 0.045, -0.026);

      // Pivoting Hinged Twin Barrel Assembly (`barrelHingeGroup`)
      barrelHingeGroup = new THREE.Group();
      barrelHingeGroup.position.set(0, 0.012, -0.09);

      const topBarrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.014, 0.015, 0.44, 12)),
        pal.barrelSteelMat,
      );
      topBarrel.rotation.x = Math.PI / 2;
      topBarrel.position.set(0, 0.026, -0.22);
      barrelHingeGroup.add(topBarrel);

      const botBarrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.014, 0.015, 0.44, 12)),
        pal.anodizedTrimMat,
      );
      botBarrel.rotation.x = Math.PI / 2;
      botBarrel.position.set(0, -0.002, -0.22);
      barrelHingeGroup.add(botBarrel);

      const woodForend = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.048, 0.036, 0.22, 0.005, 0.005)),
        pal.woodGripMat,
      );
      woodForend.position.set(0, -0.012, -0.13);
      barrelHingeGroup.add(woodForend);

      // Twin Visible Red+Brass Shells inside Breech!
      const shellRedMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
      );
      for (const yOff of [0.026, -0.002]) {
        const sMesh = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.055, 10)),
          shellRedMat,
        );
        sMesh.rotation.x = Math.PI / 2;
        sMesh.position.set(0, yOff, 0.015);
        barrelHingeGroup.add(sMesh);
      }

      modelGroup.add(barrelHingeGroup);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.012, 0.01, 0.038, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0, 0.052, 0.03);
      modelGroup.add(boltMesh);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.01, 0.01, 0.01)),
        pal.brassMat,
      );
      magazineMesh.visible = false;
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.058, 0.006, 0.1)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.018, -0.02);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.032, -0.044, 0.125);
      leftGrip.position.set(-0.024, -0.038, -0.22);
      magGrip.position.set(-0.02, -0.03, 0.02);
      boltRack.position.set(0.02, 0.056, 0.04);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.53;
      muzzleY = 0.038;
      opticY = 0.074;
      opticZ = -0.02;
      opticMountY = 0.05;
      opticMountZ = -0.02;
      underY = -0.02;
      underZ = -0.22;
      magCorePos.set(0, -0.02, -0.04);
      corePos.set(0, 0.018, -0.02);
    } else if (arch === 'dmr') {
      // MK14 EBR / Dragunov SVD Precision Designated Marksman Rifle
      const receiver = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.054, 0.062, 0.34, 0.004, 0.004)),
        pal.primaryMat,
      );
      receiver.position.set(0, 0.02, -0.02);
      modelGroup.add(receiver);

      const forend = new THREE.Mesh(
        this.trackGeo(createVentShroudGeo(0.052, 0.052, 0.28, 5)),
        id === 'dmr_svd' ? pal.woodGripMat : pal.anodizedTrimMat,
      );
      forend.position.set(0, 0.02, -0.28);
      modelGroup.add(forend);

      const barrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.48, 12)),
        pal.barrelSteelMat,
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.028, -0.44);
      modelGroup.add(barrel);

      const topRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.38, 0.022, 0.01, 0.018)),
        pal.carbonMat,
      );
      topRail.position.set(0, 0.056, -0.1);
      modelGroup.add(topRail);

      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.034, 0.105, 0.044, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.055, 0.11);
      grip.rotation.x = 0.28;
      modelGroup.add(grip);

      const stock = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.044, 0.072, 0.2, 0.004, 0.004)),
        id === 'dmr_svd' ? pal.woodGripMat : pal.darkPolymerMat,
      );
      stock.position.set(0, 0.01, 0.22);
      modelGroup.add(stock);

      this.addTriggerAndGuard(modelGroup, pal, 0.05, -0.03);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.014, 0.02, 0.076, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.03, 0.032, -0.02);
      modelGroup.add(boltMesh);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.03, 0.105, 0.068, 0.003, 0.003)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.058, -0.075);
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.058, 0.006, 0.18)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.022, -0.12);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.032, -0.056, 0.12);
      leftGrip.position.set(-0.022, -0.042, -0.22);
      magGrip.position.set(-0.02, -0.05, 0.03);
      boltRack.position.set(0.036, 0.038, 0.02);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.68;
      muzzleY = 0.028;
      opticY = 0.088;
      opticZ = -0.02;
      opticMountY = 0.062;
      opticMountZ = -0.02;
      underY = -0.014;
      underZ = -0.26;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.022, -0.06);
    } else if (arch === 'lmg') {
      // M249 SAW / RPK Heavy Squad Machine Gun with Hinged Top Feed Cover & Ammo Box
      const chassis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.074, 0.076, 0.36, 0.005, 0.005)),
        pal.primaryMat,
      );
      chassis.position.set(0, 0.02, -0.02);
      modelGroup.add(chassis);

      // Hinged Top Cover (`topCoverGroup`) opens during reload!
      topCoverGroup = new THREE.Group();
      topCoverGroup.position.set(0, 0.058, -0.14);
      const coverLid = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.068, 0.022, 0.22, 0.004, 0.004)),
        pal.anodizedTrimMat,
      );
      coverLid.position.set(0, 0.008, 0.11);
      topCoverGroup.add(coverLid);
      const coverRail = new THREE.Mesh(
        this.trackGeo(createPicatinnyRailGeo(0.18, 0.024, 0.01, 0.016)),
        pal.carbonMat,
      );
      coverRail.position.set(0, 0.022, 0.11);
      topCoverGroup.add(coverRail);
      modelGroup.add(topCoverGroup);

      const shroud = new THREE.Mesh(
        this.trackGeo(createVentShroudGeo(0.066, 0.066, 0.28, 6)),
        pal.carbonMat,
      );
      shroud.position.set(0, 0.02, -0.3);
      modelGroup.add(shroud);

      const heavyBarrel = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.42, 0.015, -1, true, 14)),
        pal.barrelSteelMat,
      );
      heavyBarrel.position.set(0, 0.028, -0.24);
      modelGroup.add(heavyBarrel);

      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.036, 0.105, 0.044, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.056, 0.11);
      grip.rotation.x = 0.26;
      modelGroup.add(grip);

      const stock = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.052, 0.082, 0.2, 0.005, 0.005)),
        pal.darkPolymerMat,
      );
      stock.position.set(0, 0.006, 0.24);
      modelGroup.add(stock);

      this.addTriggerAndGuard(modelGroup, pal, 0.048, -0.032);

      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.016, 0.022, 0.072, 0.002, 0.002)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.04, 0.028, -0.02);
      modelGroup.add(boltMesh);

      // Chunky 100-Round Box / Drum Magazine + Visible Brass Belt
      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.082, 0.115, 0.105, 0.005, 0.005)),
        pal.darkPolymerMat,
      );
      magazineMesh.position.set(0, -0.072, -0.08);
      const ammoBelt = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.068, 0.048, 0.042)),
        pal.brassMat,
      );
      ammoBelt.position.set(-0.025, 0.055, 0);
      magazineMesh.add(ammoBelt);
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.078, 0.008, 0.2)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.022, -0.14);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.036, -0.056, 0.12);
      leftGrip.position.set(-0.028, -0.046, -0.25);
      magGrip.position.set(-0.03, -0.05, 0.04);
      boltRack.position.set(0.046, 0.032, 0.02);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.66;
      muzzleY = 0.028;
      opticY = 0.102;
      opticZ = -0.03;
      opticMountY = 0.086;
      opticMountZ = -0.03;
      underY = -0.018;
      underZ = -0.26;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.024, -0.05);
    } else if (arch === 'minigun') {
      // Vulcan M134 6-Barrel Rotary Minigun
      const motorHousing = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.062, 0.068, 0.34, 16)),
        pal.primaryMat,
      );
      motorHousing.rotation.x = Math.PI / 2;
      motorHousing.position.set(0, 0.015, 0.04);
      modelGroup.add(motorHousing);

      // Rotating 6-Barrel Assembly (`minigunBarrelGroup`)
      minigunBarrelGroup = new THREE.Group();
      minigunBarrelGroup.position.set(0, 0.015, -0.13);
      const barrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.48, 8));
      barrelGeo.rotateX(Math.PI / 2);
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const bMesh = new THREE.Mesh(barrelGeo, pal.barrelSteelMat);
        bMesh.position.set(Math.cos(ang) * 0.036, Math.sin(ang) * 0.036, -0.24);
        minigunBarrelGroup.add(bMesh);
      }
      for (const clampZ of [-0.14, -0.32, -0.44]) {
        const clamp = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 14)),
          pal.anodizedTrimMat,
        );
        clamp.rotation.x = Math.PI / 2;
        clamp.position.z = clampZ;
        minigunBarrelGroup.add(clamp);
      }
      modelGroup.add(minigunBarrelGroup);

      // Top Chainsaw Carry Handle + Rear Spade Grip
      const topHandle = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.072, 0.048, 0.18, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      topHandle.position.set(0, 0.095, -0.05);
      modelGroup.add(topHandle);

      const rearGrip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.042, 0.1, 0.048, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      rearGrip.position.set(0, -0.045, 0.22);
      modelGroup.add(rearGrip);

      boltMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.02, 0.02, 0.06)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.045, 0.02, 0.02);
      modelGroup.add(boltMesh);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.11, 0.13, 0.16, 0.005, 0.005)),
        pal.carbonMat,
      );
      magazineMesh.position.set(-0.075, -0.068, -0.02);
      const chuteBelt = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.042, 0.05, 0.085)),
        pal.brassMat,
      );
      chuteBelt.position.set(0.045, 0.055, 0);
      magazineMesh.add(chuteBelt);
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.09, 0.008, 0.22)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.038, 0.02);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.036, -0.048, 0.22);
      leftGrip.position.set(-0.036, 0.085, -0.05);
      magGrip.position.set(-0.03, -0.04, 0.04);
      boltRack.position.set(0.05, 0.03, 0.02);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.61;
      muzzleY = 0.015;
      opticY = 0.13;
      opticZ = -0.05;
      opticMountY = 0.118;
      opticMountZ = -0.05;
      underY = -0.048;
      underZ = -0.18;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.02, 0.02);
    } else if (arch === 'pistol') {
      // Tactical Sidearm (USP / Five-seveN / Glock-18 / Desert Eagle)
      const isDeagle = id === 'pistol_deagle';
      const frameLen = isDeagle ? 0.24 : 0.19;
      const frame = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.034, 0.028, frameLen, 0.003, 0.003)),
        pal.darkPolymerMat,
      );
      frame.position.set(0, 0.004, -0.04);
      modelGroup.add(frame);

      // Reciprocating Slide (`boltMesh`)
      boltMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.036, 0.034, frameLen + 0.02, 0.003, 0.003)),
        pal.primaryMat,
      );
      boltMesh.position.set(0, 0.032, -0.04);
      modelGroup.add(boltMesh);

      const barrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 10)),
        pal.barrelSteelMat,
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.032, -0.04 - frameLen * 0.55);
      modelGroup.add(barrel);

      const grip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.032, 0.102, 0.046, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      grip.position.set(0, -0.046, 0.035);
      grip.rotation.x = 0.28;
      modelGroup.add(grip);

      this.addTriggerAndGuard(modelGroup, pal, -0.015, -0.018);

      magazineMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.024, 0.095, 0.036, 0.002, 0.002)),
        pal.carbonMat,
      );
      magazineMesh.position.set(0, -0.056, 0.036);
      magazineMesh.rotation.x = 0.28;
      modelGroup.add(magazineMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.038, 0.004, 0.12)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.018, -0.04);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.026, -0.048, 0.042);
      leftGrip.position.set(-0.022, -0.052, 0.034);
      magGrip.position.set(-0.016, -0.04, 0.02);
      boltRack.position.set(-0.022, 0.038, 0.02);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.06 - frameLen * 0.58;
      muzzleY = 0.032;
      opticY = 0.066;
      opticZ = 0.0;
      opticMountY = 0.05;
      opticMountZ = -0.01;
      underY = -0.01;
      underZ = -0.1;
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.02, -0.05);
    } else {
      // Shoulder-Fired Rocket Launcher (`lnch_rpg`)
      const tube = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.048, 0.046, 0.88, 16)),
        pal.primaryMat,
      );
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.02, -0.08);
      modelGroup.add(tube);

      const venturi = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.054, 0.068, 0.16, 16)),
        pal.anodizedTrimMat,
      );
      venturi.rotation.x = Math.PI / 2;
      venturi.position.set(0, 0.02, 0.4);
      modelGroup.add(venturi);

      const woodHeatShield = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.053, 0.053, 0.28, 14)),
        pal.woodGripMat,
      );
      woodHeatShield.rotation.x = Math.PI / 2;
      woodHeatShield.position.set(0, 0.02, 0.02);
      modelGroup.add(woodHeatShield);

      // Protruding RPG Warhead (`magazineMesh` slides forward/out on reload!)
      magazineMesh = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.024, 0.06],
              [0.058, -0.05],
              [0.058, -0.14],
              [0.012, -0.26],
            ],
            14,
            'z',
          ),
        ),
        pal.anodizedTrimMat,
      );
      magazineMesh.position.set(0, 0.02, -0.58);
      modelGroup.add(magazineMesh);

      const frontGrip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.032, 0.105, 0.042, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      frontGrip.position.set(0, -0.062, -0.14);
      modelGroup.add(frontGrip);

      const rearGrip = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.032, 0.105, 0.042, 0.004, 0.004)),
        pal.darkPolymerMat,
      );
      rearGrip.position.set(0, -0.062, 0.08);
      modelGroup.add(rearGrip);

      boltMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 0.016, 0.036)),
        pal.chromeBoltMat,
      );
      boltMesh.position.set(0.048, 0.02, -0.08);
      modelGroup.add(boltMesh);

      emissiveStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.098, 0.008, 0.16)),
        pal.accentGlowMat,
      );
      emissiveStrip.position.set(0, 0.02, -0.24);
      modelGroup.add(emissiveStrip);

      rightGrip.position.set(0.028, -0.062, -0.14);
      leftGrip.position.set(-0.026, -0.062, 0.08);
      magGrip.position.set(-0.02, -0.03, -0.05);
      boltRack.position.set(0.04, 0.03, -0.1);
      modelGroup.add(rightGrip, leftGrip, boltRack);
      magazineMesh.add(magGrip);

      muzzleZ = -0.82;
      muzzleY = 0.02;
      opticY = 0.096;
      opticZ = -0.18;
      opticMountY = 0.07;
      opticMountZ = -0.18;
      underY = -0.03;
      underZ = -0.24;
      magCorePos.set(0, -0.02, -0.18);
      corePos.set(0, 0.02, -0.18);
    }

    muzzlePoint.position.set(0, muzzleY, muzzleZ);
    modelGroup.add(muzzlePoint);

    muzzleFlashSprite = this.buildMuzzleFlash(pal, muzzleZ - 0.03, muzzleY);
    modelGroup.add(muzzleFlashSprite);

    const upgrades = this.buildUpgradeAttachments(
      pal,
      muzzleZ,
      muzzleY,
      opticY,
      opticZ,
      magCorePos,
      corePos,
    );
    modelGroup.add(
      upgrades.upgradeMuzzleBrake,
      upgrades.upgradeOpticShroud,
      upgrades.upgradeExtMagShoe,
      upgrades.upgradeOverclockCore,
    );

    const attachments = this.buildAttachmentMounts(
      modelGroup,
      pal,
      muzzleZ,
      muzzleY,
      opticMountY,
      opticMountZ,
      underY,
      underZ,
      builtinHolo,
      builtinScope,
      builtinIron,
    );

    const magExtSleeve = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.032, 0.036, 0.058, 0.003, 0.004)),
      pal.anodizedTrimMat,
    );
    magExtSleeve.position.set(0, -0.075, 0);
    magExtSleeve.visible = false;
    magazineMesh.add(magExtSleeve);

    const hip = def.visual.hipOffset;
    root.position.set(hip.x, hip.y, hip.z);

    return {
      id,
      archetype: arch,
      root,
      modelGroup,
      boltMesh,
      magazineMesh,
      muzzlePoint,
      emissiveStrip,
      muzzleFlashSprite,
      chargeGlowMesh,
      cylinderGroup,
      barrelHingeGroup,
      topCoverGroup,
      minigunBarrelGroup,
      upgradeMuzzleBrake: upgrades.upgradeMuzzleBrake,
      upgradeOpticShroud: upgrades.upgradeOpticShroud,
      upgradeExtMagShoe: upgrades.upgradeExtMagShoe,
      upgradeOverclockCore: upgrades.upgradeOverclockCore,
      attachmentOptics: attachments.attachmentOptics,
      attachmentMuzzles: attachments.attachmentMuzzles,
      attachmentUnderbarrels: attachments.attachmentUnderbarrels,
      magExtSleeve,
      handTargets: { rightGrip, leftGrip, magGrip, boltRack },
      baseMagPos: magazineMesh.position.clone(),
      baseMagRot: magazineMesh.rotation.clone(),
      baseBoltPos: boltMesh.position.clone(),
      opticMountY,
      builtinHoloReticleOffset,
      ironAdsY: def.visual.adsOffset.y,
      activeOpticId: getDefaultAttachmentsForWeapon(id).optic,
      primaryMat: pal.primaryMat,
      anodizedTrimMat: pal.anodizedTrimMat,
      defaultPrimaryHex: def.visual.primaryColor,
      defaultTrimHex: 0x3b495e,
    };
  }



  private applyUpgradesToRig(rig: WeaponRig, upg?: WeaponUpgradeLevels): void {
    if (!upg) return;
    rig.upgradeMuzzleBrake.visible = upg.stability >= 1;
    rig.upgradeOpticShroud.visible = upg.handling >= 1;
    rig.upgradeExtMagShoe.visible =
      upg.capacity >= 1 &&
      rig.archetype !== 'pump_shotgun' &&
      rig.archetype !== 'revolver' &&
      rig.archetype !== 'double_barrel' &&
      rig.archetype !== 'launcher';
    rig.upgradeOverclockCore.visible = upg.damage >= 1;
  }

  private applyAttachmentsToRig(rig: WeaponRig, att: EquippedAttachments): void {
    rig.activeOpticId = att.optic;
    (Object.keys(rig.attachmentOptics) as AttachmentId[]).forEach((optId) => {
      const obj = rig.attachmentOptics[optId];
      if (obj) obj.visible = optId === att.optic;
    });
    (Object.keys(rig.attachmentMuzzles) as AttachmentId[]).forEach((muzId) => {
      const obj = rig.attachmentMuzzles[muzId];
      if (obj) obj.visible = muzId === att.muzzle;
    });
    (Object.keys(rig.attachmentUnderbarrels) as AttachmentId[]).forEach((ubId) => {
      const obj = rig.attachmentUnderbarrels[ubId];
      if (obj) obj.visible = ubId === att.underbarrel;
    });
    const showExt =
      att.magazine === 'mag_ext' &&
      rig.archetype !== 'pump_shotgun' &&
      rig.archetype !== 'revolver' &&
      rig.archetype !== 'double_barrel' &&
      rig.archetype !== 'launcher';
    rig.magExtSleeve.visible = showExt;
  }

  public applyWeaponUpgrades(upgrades: Record<WeaponId, WeaponUpgradeLevels>): void {
    this.pendingUpgrades = upgrades;
    this.rigs.forEach((rig, id) => {
      this.applyUpgradesToRig(rig, upgrades[id]);
    });
  }

  public applyWeaponAttachments(id: WeaponId, attachments: EquippedAttachments): void {
    this.pendingAttachments[id] = { ...attachments };
    const rig = this.rigs.get(id);
    if (rig) {
      this.applyAttachmentsToRig(rig, attachments);
    }
  }

  public setActiveWeapon(id: WeaponId, instant = false, drawDuration?: number): void {
    this.activeId = id;
    this.getOrCreateRig(id);
    this.rigs.forEach((rig, key) => {
      rig.root.visible = key === id;
      rig.modelGroup.visible = true;
    });
    if (this.handsRig) {
      this.handsRig.root.visible = true;
    }
    this.reloadAnimTimer = 0;
    this.isEmptyReload = true;
    this.inspectTimer = 0;
    this.muzzleFlashTimer = 0;
    this.adsBlend = 0;
    this.sprintBlend = 0;
    this.grenadeHoldBlend = 0;
    this.grenadeThrowImpulse = 0;
    this.triggerPullTimer = 0;
    this.recoilZSpring.reset(0);
    this.recoilPitchSpring.reset(0);
    this.recoilRollSpring.reset(0);
    this.boltSpring.reset(0);
    this.landDipSpring.reset(0);
    if (instant) {
      this.slideBlend = 0;
      this.swayXSpring.reset(0);
      this.swayYSpring.reset(0);
    }
    if (drawDuration !== undefined && drawDuration > 0.05) {
      this.drawDuration = drawDuration;
    } else {
      this.drawDuration = WEAPONS[id].handling.drawTime;
    }
    this.switchOffsetSpring.reset(instant ? 0 : -0.16);
    this.drawAnimTimer = instant ? 0 : this.drawDuration;
    this.instantHandsSnap = instant;
  }

  public getRigForShowcase(id: WeaponId): THREE.Group | null {
    return this.getOrCreateRig(id).modelGroup;
  }

  public getKnifeForShowcase(): THREE.Group {
    const g = buildDetailedCombatKnifeGroup(
      (geo) => this.trackGeo(geo),
      (mat) => this.trackMat(mat),
    );
    g.scale.setScalar(1.55);
    return g;
  }

  public triggerFire(): void {
    const def = WEAPONS[this.activeId];
    this.recoilZSpring.impulse(def.handling.recoilKickback * 26);
    this.recoilPitchSpring.impulse(def.handling.recoilVertical * 52);
    this.recoilRollSpring.impulse((Math.random() - 0.5) * 1.4);
    this.boltSpring.reset(0.055);
    this.muzzleFlashTimer = 0.045;
    this.triggerPullTimer = 0.095;
    this.inspectTimer = 0;
    this.drawAnimTimer = 0;

    if (getWeaponArchetype(this.activeId) === 'revolver') {
      this.cylinderTargetAngle += Math.PI / 3;
    }
  }

  public triggerReload(duration: number, isEmpty = true): void {
    this.reloadDuration = Math.max(0.4, duration);
    this.reloadAnimTimer = this.reloadDuration;
    this.isEmptyReload = isEmpty;
    this.inspectTimer = 0;
    this.drawAnimTimer = 0;
  }

  public triggerInspect(): void {
    if (this.reloadAnimTimer > 0) return;
    this.inspectTimer = this.inspectDuration;
  }

  public triggerLandDip(impactSpeed: number): void {
    const dip = Math.min(0.068, Math.max(0.012, impactSpeed * 0.0044));
    this.landDipSpring.impulse(-dip * 16);
  }

  public triggerGrenadeThrow(): void {
    this.grenadeThrowImpulse = 0.28;
    this.inspectTimer = 0;
  }

  public triggerKnifeStab(): void {
    this.knifeActionKind = 'stab';
    this.knifeActionDuration = 0.32;
    this.knifeActionTimer = 0.32;
    this.inspectTimer = 0;
  }

  public triggerKnifeThrow(): void {
    this.knifeActionKind = 'throw';
    this.knifeActionDuration = 0.28;
    this.knifeActionTimer = 0.28;
    this.inspectTimer = 0;
  }

  public addLookSway(dx: number, dy: number): void {
    const cx = THREE.MathUtils.clamp(dx, -160, 160);
    const cy = THREE.MathUtils.clamp(dy, -160, 160);
    this.swayXSpring.target = THREE.MathUtils.clamp(
      this.swayXSpring.target - cx * 0.00018,
      -0.042,
      0.042,
    );
    this.swayYSpring.target = THREE.MathUtils.clamp(
      this.swayYSpring.target + cy * 0.00018,
      -0.042,
      0.042,
    );
  }

  public getMuzzleWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    const rig = this.rigs.get(this.activeId);
    if (!rig) return target.set(0, 0, 0);
    rig.muzzlePoint.getWorldPosition(target);
    return target;
  }

  public update(
    dt: number,
    options: {
      isAds: boolean;
      isSprinting: boolean;
      isSliding: boolean;
      isAimingGrenade: boolean;
      activeGrenadeId?: GrenadeId;
      activeItemMode?: ActiveHotbarKind;
      hasKnifeInHand?: boolean;
      moveSpeedRatio: number;
      isGrounded: boolean;
      weaponBobEnabled: boolean;
      ammoRatio: number;
      chargeRatio: number;
      spinUpRatio: number;
      scopeMode?: ScopeOverlayMode;
    },
  ): void {
    const rig = this.getOrCreateRig(this.activeId);
    const arch = rig.archetype;

    const def = WEAPONS[this.activeId];
    const hip = def.visual.hipOffset;
    const ads = def.visual.adsOffset;

    if (options.isAds || options.isAimingGrenade) {
      this.inspectTimer = 0;
    }

    const adsTarget =
      options.isAds &&
      this.reloadAnimTimer <= 0 &&
      !options.isAimingGrenade &&
      this.grenadeThrowImpulse <= 0.05 &&
      this.grenadeHoldBlend <= 0.25
        ? 1
        : 0;
    const isLongOptic =
      (options.scopeMode !== undefined && options.scopeMode !== 'none') ||
      arch === 'railgun' ||
      arch === 'sniper';
    const adsDampRate = isLongOptic ? 26 : 24;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, adsTarget, adsDampRate, dt);
    this.slideBlend = THREE.MathUtils.damp(this.slideBlend, options.isSliding ? 1 : 0, 14, dt);
    const sprintTarget =
      options.isSprinting &&
      !options.isAds &&
      !options.isSliding &&
      this.reloadAnimTimer <= 0 &&
      !options.isAimingGrenade
        ? 1
        : 0;
    this.sprintBlend = THREE.MathUtils.damp(
      this.sprintBlend,
      sprintTarget,
      options.isAds ? 28 : 13,
      dt,
    );
    if (sprintTarget > 0.5) {
      this.inspectTimer = 0;
    }
    this.grenadeHoldBlend = THREE.MathUtils.damp(
      this.grenadeHoldBlend,
      options.isAimingGrenade ? 1 : 0,
      14,
      dt,
    );
    if (this.grenadeThrowImpulse > 0) {
      this.grenadeThrowImpulse = Math.max(0, this.grenadeThrowImpulse - dt);
    }
    if (this.triggerPullTimer > 0) {
      this.triggerPullTimer = Math.max(0, this.triggerPullTimer - dt);
    }

    // Step Critically-Damped Springs
    const recoilZ = THREE.MathUtils.clamp(this.recoilZSpring.step(dt, 340, 0.78), -0.02, 0.14);
    const recoilPitch = THREE.MathUtils.clamp(this.recoilPitchSpring.step(dt, 310, 0.76), -0.04, 0.25);
    const recoilRoll = THREE.MathUtils.clamp(this.recoilRollSpring.step(dt, 280, 0.75), -0.1, 0.1);
    const boltOffset = Math.max(0, this.boltSpring.step(dt, 420, 0.85));
    const landDipOffset = THREE.MathUtils.clamp(this.landDipSpring.step(dt, 220, 0.76), -0.09, 0.04);
    const switchStiffness = adsTarget > 0.5 ? 440 : 250;
    const switchOffset = this.switchOffsetSpring.step(dt, switchStiffness, 0.86);

    this.swayXSpring.target = THREE.MathUtils.damp(this.swayXSpring.target, 0, 10, dt);
    this.swayYSpring.target = THREE.MathUtils.damp(this.swayYSpring.target, 0, 10, dt);
    const swayX = this.swayXSpring.step(dt, 210, 0.85);
    const swayY = this.swayYSpring.step(dt, 210, 0.85);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      rig.muzzleFlashSprite.visible = true;
      rig.muzzleFlashSprite.rotation.z += dt * 42;
      const s = 0.8 + Math.random() * 0.55;
      rig.muzzleFlashSprite.scale.set(s, s, s * 2.0);
    } else {
      rig.muzzleFlashSprite.visible = false;
    }

    if (rig.minigunBarrelGroup) {
      rig.minigunBarrelGroup.rotation.z += dt * (2.5 + options.spinUpRatio * 36.0);
    }

    let bobX = 0;
    let bobY = 0;
    let bobRoll = 0;
    if (
      options.weaponBobEnabled &&
      options.isGrounded &&
      !options.isSliding &&
      options.moveSpeedRatio > 0.08
    ) {
      const rate = options.isSprinting ? 13.0 : 8.8;
      this.bobPhase += dt * rate * Math.min(1.3, options.moveSpeedRatio);
      const sprintAmpBoost = 1 + this.sprintBlend * 0.65;
      const amp =
        (1 - this.adsBlend * 0.92) * 0.011 * sprintAmpBoost * Math.min(1.2, options.moveSpeedRatio);
      bobX = Math.cos(this.bobPhase) * amp;
      bobY = Math.abs(Math.sin(this.bobPhase)) * amp * 1.18;
      bobRoll = Math.sin(this.bobPhase) * 0.032 * this.sprintBlend * (1 - this.adsBlend * 0.85);
    } else {
      this.bobPhase += dt * 1.4;
      bobY = Math.sin(this.bobPhase) * 0.0018 * (1 - this.adsBlend * 0.85);
    }

    // Draw Flourish: crisp diagonal snap up + wrist settle
    let drawX = 0;
    let drawY = 0;
    let drawPitch = 0;
    let drawRoll = 0;
    let drawYaw = 0;
    if (this.drawAnimTimer > 0) {
      const drawDecay = adsTarget > 0.5 ? dt * 2.8 : dt;
      this.drawAnimTimer = Math.max(0, this.drawAnimTimer - drawDecay);
      const dp = 1 - this.drawAnimTimer / this.drawDuration;
      const inv = 1 - dp;
      const curve = inv * inv;
      const settle = Math.sin(dp * Math.PI);
      drawX = 0.04 * curve;
      drawY = -0.11 * curve;
      drawPitch = -0.45 * curve + 0.08 * settle;
      drawRoll = -0.42 * curve;
      drawYaw = -0.22 * curve;
    }

    let reloadX = 0;
    let reloadY = 0;
    let reloadZ = 0;
    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadYaw = 0;
    let magDropY = 0;
    let magDropX = 0;
    let magDropZ = 0;
    let magTiltX = 0;
    let magVisible = true;
    let reloadBoltPull = 0;
    let barrelHingeAngle = 0;
    let topCoverAngle = 0;
    const isReloading = this.reloadAnimTimer > 0;
    let reloadProgress = 0;

    if (isReloading) {
      this.reloadAnimTimer = Math.max(0, this.reloadAnimTimer - dt);
      reloadProgress = 1 - this.reloadAnimTimer / this.reloadDuration;
      const t = reloadProgress;
      const mainCurve = Math.sin(t * Math.PI);
      const isEmpty = this.isEmptyReload;

      if (arch === 'pump_shotgun') {
        const loopEnd = isEmpty ? 0.7 : 0.86;
        const gateCurve = t < loopEnd ? Math.sin((t / loopEnd) * Math.PI) : 0;
        const shellPulse =
          t >= 0.14 && t < loopEnd
            ? Math.sin((((t - 0.14) / (loopEnd - 0.14)) * 3.0 % 1.0) * Math.PI)
            : 0;
        const rackPhase =
          isEmpty && t >= 0.7 && t <= 0.9 ? Math.sin(((t - 0.7) / 0.2) * Math.PI) : 0;
        reloadX = -0.028 * mainCurve + 0.012 * shellPulse;
        reloadY = -0.042 * mainCurve + 0.016 * shellPulse - 0.025 * rackPhase;
        reloadZ = 0.02 * shellPulse + 0.03 * rackPhase;
        reloadRoll = -0.72 * Math.min(1, gateCurve * 1.4) + 0.22 * rackPhase;
        reloadPitch = 0.26 * gateCurve - 0.18 * rackPhase;
        reloadYaw = -0.18 * gateCurve;
        reloadBoltPull = rackPhase * 0.105;
      } else if (arch === 'double_barrel') {
        // Break-Action Over-Under: thumb lever flick -> hinge drops open -> twin shell push -> crisp snap shut
        const openEnv = t >= 0.08 && t <= 0.82 ? Math.sin(((t - 0.08) / 0.74) * Math.PI) : 0;
        const snapShut = t >= 0.74 && t <= 0.9 ? Math.sin(((t - 0.74) / 0.16) * Math.PI) : 0;
        const shellPush = t >= 0.42 && t <= 0.68 ? Math.sin(((t - 0.42) / 0.26) * Math.PI) : 0;
        barrelHingeAngle = 0.62 * Math.min(1, openEnv * 1.5);
        reloadX = -0.025 * mainCurve;
        reloadY = -0.048 * mainCurve + 0.02 * shellPush;
        reloadZ = 0.02 * shellPush;
        reloadRoll = 0.34 * mainCurve - 0.28 * snapShut;
        reloadPitch = -0.22 * openEnv + 0.24 * snapShut;
        reloadYaw = 0.18 * mainCurve;
      } else if (arch === 'revolver') {
        const cylCurve = t >= 0.08 && t <= 0.84 ? Math.sin(((t - 0.08) / 0.76) * Math.PI) : 0;
        const ejectTip = t >= 0.16 && t <= 0.36 ? Math.sin(((t - 0.16) / 0.2) * Math.PI) : 0;
        const loaderSeat = t >= 0.56 && t <= 0.68 ? Math.sin(((t - 0.56) / 0.12) * Math.PI) : 0;
        const flickClose = t >= 0.74 && t <= 0.86 ? Math.sin(((t - 0.74) / 0.12) * Math.PI) : 0;
        reloadX = -0.022 * mainCurve;
        reloadY = -0.046 * mainCurve + 0.018 * loaderSeat;
        reloadZ = 0.024 * ejectTip;
        reloadRoll = 0.7 * cylCurve - 0.34 * flickClose;
        reloadPitch = -0.18 * mainCurve + 0.42 * ejectTip - 0.1 * loaderSeat;
        reloadYaw = -0.28 * cylCurve;
      } else if (arch === 'lmg') {
        // Belt-Fed LMG: lift top cover -> unlatch box -> drop & replace box -> belt feed pull -> heavy cover slam + rack
        const coverEnv = t >= 0.12 && t <= 0.76 ? Math.sin(((t - 0.12) / 0.64) * Math.PI) : 0;
        const coverSlam = t >= 0.72 && t <= 0.86 ? Math.sin(((t - 0.72) / 0.14) * Math.PI) : 0;
        const rackPhase = t >= 0.82 && t <= 0.96 ? Math.sin(((t - 0.82) / 0.14) * Math.PI) : 0;
        topCoverAngle = -0.82 * Math.min(1, coverEnv * 1.7);
        reloadX = -0.04 * mainCurve;
        reloadY = -0.075 * mainCurve - 0.024 * coverSlam;
        reloadZ = 0.02 * rackPhase;
        reloadRoll = 0.42 * mainCurve;
        reloadPitch = -0.18 * mainCurve + 0.16 * coverSlam;
        reloadYaw = 0.26 * mainCurve;
        if (t < 0.36) {
          const dropT = Math.max(0, (t - 0.08) / 0.28);
          magDropY = -0.22 * dropT * dropT;
        } else if (t < 0.54) {
          magVisible = false;
        } else if (t < 0.68) {
          const seatT = 1 - (t - 0.54) / 0.14;
          magDropY = -0.09 * seatT;
        }
        reloadBoltPull = rackPhase * 0.085;
      } else if (arch === 'launcher') {
        // Front-Loaded RPG Rocket: tilt tube -> unscrew cap -> slide fresh warhead down barrel -> lock notch
        const warheadSlide = t >= 0.48 && t <= 0.82 ? (t - 0.48) / 0.34 : 0;
        const lockBump = t >= 0.8 && t <= 0.94 ? Math.sin(((t - 0.8) / 0.14) * Math.PI) : 0;
        reloadX = -0.065 * mainCurve;
        reloadY = -0.085 * mainCurve;
        reloadRoll = 0.52 * mainCurve;
        reloadPitch = -0.35 * mainCurve + 0.14 * lockBump;
        reloadYaw = 0.34 * mainCurve;
        if (t < 0.46) {
          magVisible = false;
        } else {
          magDropZ = -0.26 * (1 - warheadSlide);
        }
      } else if (arch === 'p90') {
        // P90 Top Magazine Swap: pull top mag upward + forward -> snap new 50-rd mag down
        const slapDown = t >= 0.68 && t <= 0.84 ? Math.sin(((t - 0.68) / 0.16) * Math.PI) : 0;
        reloadX = -0.03 * mainCurve;
        reloadY = -0.06 * mainCurve - 0.022 * slapDown;
        reloadRoll = 0.48 * mainCurve;
        reloadPitch = -0.24 * mainCurve + 0.14 * slapDown;
        reloadYaw = 0.28 * mainCurve;
        if (t < 0.34) {
          const liftT = t / 0.34;
          magDropY = 0.16 * liftT;
          magTiltX = -0.32 * liftT;
        } else if (t < 0.56) {
          magVisible = false;
        } else if (t < 0.72) {
          const seatT = 1 - (t - 0.56) / 0.16;
          magDropY = 0.12 * seatT;
        }
      } else if (isEmpty) {
        // Realistic Empty Mag Reload: release thumb latch -> weighted drop tilt -> firm upward mag seat -> bolt/slide rack!
        const ejectFlick = t < 0.18 ? Math.sin((t / 0.18) * Math.PI) : 0;
        const insertSnap = t >= 0.5 && t <= 0.64 ? Math.sin(((t - 0.5) / 0.14) * Math.PI) : 0;
        const rackPhase = t >= 0.66 && t <= 0.88 ? Math.sin(((t - 0.66) / 0.22) * Math.PI) : 0;
        reloadX = -0.038 * mainCurve + 0.018 * ejectFlick;
        reloadY = -0.066 * mainCurve + 0.032 * insertSnap + 0.012 * rackPhase;
        reloadZ = 0.026 * rackPhase;
        reloadRoll = 0.6 * mainCurve + 0.22 * ejectFlick - 0.28 * rackPhase;
        reloadPitch = -0.24 * mainCurve + 0.16 * insertSnap - 0.12 * rackPhase;
        reloadYaw = 0.24 * mainCurve;

        if (t < 0.34) {
          const dropT = t / 0.34;
          magDropY = -0.25 * dropT * dropT;
          magDropX = -0.045 * dropT;
          magTiltX = (arch === 'ak' ? -0.55 : 0.35) * dropT;
        } else if (t < 0.5) {
          magVisible = false;
        } else if (t < 0.64) {
          const seatT = 1 - (t - 0.5) / 0.14;
          magDropY = -0.08 * seatT;
          magTiltX = (arch === 'ak' ? -0.3 : 0.15) * seatT;
        }
        reloadBoltPull = rackPhase * 0.082;
      } else {
        // Tactical Reload: swift cant, smooth L-hand swap + punch in
        const insertSnap = t >= 0.62 && t <= 0.78 ? Math.sin(((t - 0.62) / 0.16) * Math.PI) : 0;
        reloadX = -0.032 * mainCurve;
        reloadY = -0.056 * mainCurve + 0.028 * insertSnap;
        reloadRoll = 0.56 * mainCurve;
        reloadPitch = -0.2 * mainCurve + 0.14 * insertSnap;
        reloadYaw = 0.22 * mainCurve;

        if (t < 0.4) {
          const dropT = t / 0.4;
          magDropY = -0.21 * dropT * dropT;
          magDropX = -0.03 * dropT;
          magTiltX = 0.28 * dropT;
        } else if (t < 0.6) {
          magVisible = false;
        } else if (t < 0.74) {
          const seatT = 1 - (t - 0.6) / 0.14;
          magDropY = -0.065 * seatT;
        }
      }
    }

    let inspectX = 0;
    let inspectY = 0;
    let inspectZ = 0;
    let inspectYaw = 0;
    let inspectPitch = 0;
    let inspectRoll = 0;
    let inspectBoltPeek = 0;
    const isInspecting = this.inspectTimer > 0;
    let inspectProgress = 0;
    if (isInspecting) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      inspectProgress = 1 - this.inspectTimer / this.inspectDuration;
      const t = inspectProgress;
      const env = Math.sin(t * Math.PI);
      const turnPhase = Math.sin(t * Math.PI * 2);
      inspectX = -0.095 * env;
      inspectY = 0.058 * env;
      inspectZ = 0.078 * env;
      inspectYaw = 0.62 * env + 0.42 * turnPhase;
      inspectPitch = 0.18 * env - 0.06 * turnPhase;
      inspectRoll = -0.52 * env + 0.36 * turnPhase;

      if (
        arch !== 'revolver' &&
        arch !== 'pump_shotgun' &&
        arch !== 'double_barrel' &&
        arch !== 'launcher' &&
        t > 0.46 &&
        t < 0.68
      ) {
        inspectBoltPeek = Math.sin(((t - 0.46) / 0.22) * Math.PI) * 0.028;
      } else if (arch === 'revolver' && t > 0.44 && t < 0.52) {
        this.cylinderTargetAngle += dt * 10;
      }
    }

    const adsClear = Math.max(0, 1 - this.adsBlend);
    const adsClearSq = adsClear * adsClear;

    const grenadeThrowRatio =
      this.grenadeThrowImpulse > 0 ? 1 - this.grenadeThrowImpulse / 0.28 : 0;
    const grenadeDropY =
      (-0.12 * this.grenadeHoldBlend - Math.sin(grenadeThrowRatio * Math.PI) * 0.09) *
      adsClearSq;

    const sprintCant = this.sprintBlend * adsClearSq;
    const slideCant = this.slideBlend * adsClearSq;
    const adsStability = adsClearSq;
    const adsSwayScale = 1 - this.adsBlend * 0.97;
    const adsRecoilZ = recoilZ * (1 - this.adsBlend * 0.68);
    const adsRecoilPitch = recoilPitch * (1 - this.adsBlend * 0.85);
    const adsRecoilRoll = recoilRoll * (1 - this.adsBlend * 0.8);

    const scale = def.visual.scale;
    let targetAdsY = rig.ironAdsY;
    if (rig.activeOpticId === 'opt_red_dot') {
      targetAdsY = -(rig.opticMountY + 0.022) * scale;
    } else if (rig.activeOpticId === 'opt_holo') {
      targetAdsY = -(rig.opticMountY + rig.builtinHoloReticleOffset) * scale;
    } else if (
      rig.activeOpticId === 'opt_acog_4x' ||
      rig.activeOpticId === 'opt_sniper_8x' ||
      rig.activeOpticId === 'opt_thermal_12x'
    ) {
      targetAdsY = -(rig.opticMountY + 0.025) * scale;
    }

    const activeItemMode = options.activeItemMode ?? 'weapon';
    const isKnifeEquipped = activeItemMode === 'knife';
    const hasKnifeInHand = options.hasKnifeInHand ?? true;

    let knifeDipY = 0;
    let knifeDipRoll = 0;
    if (this.knifeActionTimer > 0) {
      this.knifeActionTimer = Math.max(0, this.knifeActionTimer - dt);
      const kp = 1 - this.knifeActionTimer / this.knifeActionDuration;
      const arc = Math.sin(kp * Math.PI);
      knifeDipY = isKnifeEquipped ? 0 : -0.18 * arc;
      knifeDipRoll = isKnifeEquipped ? 0 : 0.34 * arc;
      if (this.knifeGroup) {
        this.knifeGroup.visible = true;
        if (this.knifeActionKind === 'stab') {
          this.knifeGroup.position.set(
            0.22 - arc * 0.44,
            -0.14 + Math.sin(kp * Math.PI * 1.4) * 0.05,
            -0.28 - arc * 0.3,
          );
          this.knifeGroup.rotation.set(0.28 - arc * 0.45, 0.72 - arc * 1.4, -0.65 + arc * 0.42);
        } else {
          this.knifeGroup.position.set(
            0.04 - arc * 0.1,
            -0.08 + (kp < 0.35 ? kp * 0.16 : (1 - kp) * 0.06),
            -0.22 - arc * 0.32,
          );
          this.knifeGroup.rotation.set(0.45 - kp * 2.1, 0.14, 0.18);
        }
      }
    } else if (this.knifeGroup) {
      if (isKnifeEquipped && hasKnifeInHand) {
        this.knifeGroup.visible = true;
        const twirl = isInspecting ? Math.sin(inspectProgress * Math.PI * 2) : 0;
        const sprintTilt = this.sprintBlend;
        this.knifeGroup.position.set(
          0.23 + bobX * 1.35 + swayX * 0.9 - sprintTilt * 0.05,
          -0.165 - bobY * 1.35 + swayY * 0.9 + landDipOffset * 0.7 + (isInspecting ? Math.sin(inspectProgress * Math.PI) * 0.045 : 0),
          -0.33 + sprintTilt * 0.03,
        );
        this.knifeGroup.rotation.set(
          0.34 + sprintTilt * 0.25 + (isInspecting ? inspectProgress * Math.PI * 2 : 0),
          0.56 - sprintTilt * 0.45 + twirl * 0.4,
          -0.36 - bobRoll * 1.4 - sprintTilt * 0.35,
        );
      } else {
        this.knifeGroup.visible = false;
      }
    }

    const baseX = THREE.MathUtils.lerp(hip.x, ads.x, this.adsBlend);
    const baseY = THREE.MathUtils.lerp(hip.y, targetAdsY, this.adsBlend);
    const baseZ = THREE.MathUtils.lerp(hip.z, ads.z, this.adsBlend);

    rig.root.position.set(
      baseX +
        bobX +
        swayX * adsSwayScale -
        sprintCant * 0.068 -
        slideCant * 0.045 +
        drawX * adsStability +
        reloadX +
        inspectX,
      baseY -
        bobY +
        swayY * adsSwayScale +
        switchOffset * adsStability +
        landDipOffset * adsStability +
        drawY * adsStability +
        reloadY +
        inspectY +
        grenadeDropY +
        knifeDipY -
        sprintCant * 0.044 -
        slideCant * 0.025,
      baseZ + adsRecoilZ + sprintCant * 0.028 + reloadZ + inspectZ,
    );

    rig.root.rotation.set(
      adsRecoilPitch +
        drawPitch * adsStability +
        reloadPitch +
        inspectPitch -
        sprintCant * 0.2 +
        slideCant * 0.08,
      sprintCant * 0.56 + drawYaw * adsStability + reloadYaw + inspectYaw + slideCant * 0.12,
      adsRecoilRoll +
        bobRoll +
        drawRoll * adsStability +
        reloadRoll +
        inspectRoll +
        knifeDipRoll +
        slideCant * 0.36 +
        sprintCant * 0.34,
    );

    const hasScopeOverlay =
      options.scopeMode !== undefined
        ? options.scopeMode !== 'none'
        : this.activeId === 'railgun' || this.activeId === 'sniper';
    const hideForScope = hasScopeOverlay && options.isAds && this.adsBlend > 0.22;
    rig.modelGroup.visible = !hideForScope && !isKnifeEquipped;
    if (this.handsRig) {
      this.handsRig.root.visible = !hideForScope && !isKnifeEquipped;
    }

    if (arch === 'pump_shotgun') {
      rig.boltMesh.position.z = rig.baseBoltPos.z + boltOffset * 1.65 + reloadBoltPull;
    } else if (arch === 'revolver') {
      rig.boltMesh.rotation.x = -boltOffset * 5.2;
    } else if (arch === 'pistol') {
      const slideLock =
        options.ammoRatio <= 0.001 && !isReloading ? 0.032 : 0;
      rig.boltMesh.position.z =
        rig.baseBoltPos.z + boltOffset * 1.25 + reloadBoltPull + inspectBoltPeek + slideLock;
    } else {
      rig.boltMesh.position.z = rig.baseBoltPos.z + boltOffset + reloadBoltPull + inspectBoltPeek;
    }

    if (rig.barrelHingeGroup) {
      rig.barrelHingeGroup.rotation.x = barrelHingeAngle;
    }
    if (rig.topCoverGroup) {
      rig.topCoverGroup.rotation.x = topCoverAngle;
    }

    if (arch !== 'pump_shotgun' && arch !== 'revolver' && arch !== 'double_barrel') {
      rig.magazineMesh.visible = magVisible;
      rig.magazineMesh.position.set(
        rig.baseMagPos.x + magDropX,
        rig.baseMagPos.y + magDropY,
        rig.baseMagPos.z + magDropZ,
      );
      rig.magazineMesh.rotation.x = rig.baseMagRot.x + magTiltX;
    }

    if (rig.cylinderGroup) {
      this.cylinderCurrentAngle = THREE.MathUtils.damp(
        this.cylinderCurrentAngle,
        this.cylinderTargetAngle,
        24,
        dt,
      );
      rig.cylinderGroup.rotation.z = this.cylinderCurrentAngle;
      if (isReloading) {
        const cylOpen =
          reloadProgress >= 0.08 && reloadProgress <= 0.84
            ? Math.sin(((reloadProgress - 0.08) / 0.76) * Math.PI)
            : 0;
        rig.cylinderGroup.position.x = -0.056 * Math.min(1, cylOpen * 1.9);
      } else {
        rig.cylinderGroup.position.x = THREE.MathUtils.damp(rig.cylinderGroup.position.x, 0, 18, dt);
      }
    }

    const stripMat = rig.emissiveStrip.material as THREE.MeshStandardMaterial;
    stripMat.emissiveIntensity = 0.65 + options.ammoRatio * 1.35;
    if (options.ammoRatio <= 0.2) {
      stripMat.emissive.setHex(0xef4444);
    } else {
      stripMat.emissive.setHex(def.visual.accentColor);
    }

    if (rig.chargeGlowMesh) {
      const cm = rig.chargeGlowMesh.material as THREE.MeshStandardMaterial;
      cm.emissiveIntensity = 0.9 + options.chargeRatio * 3.5;
    }

    if (this.handsRig) {
      this.handsRig.update(dt, this.activeId, rig.handTargets, {
        reloadProgress,
        isReloading,
        isEmptyReload: this.isEmptyReload,
        isInspecting,
        inspectProgress,
        isAimingGrenade: options.isAimingGrenade,
        grenadeThrowRatio,
        activeGrenadeId: options.activeGrenadeId ?? 'frag',
        triggerPull: this.triggerPullTimer > 0 ? this.triggerPullTimer / 0.095 : 0,
        adsBlend: this.adsBlend,
        sprintBlend: this.sprintBlend,
        slideBlend: this.slideBlend,
        movePhase: this.bobPhase,
        moveSpeedRatio: options.moveSpeedRatio,
        instant: this.instantHandsSnap,
      });
      this.instantHandsSnap = false;
    }
  }

  public dispose(): void {
    this.handsRig?.dispose();
    this.handsRig = null;
    this.sharedGeometries.forEach((g) => g.dispose());
    this.sharedMaterials.forEach((m) => m.dispose());
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.rigs.clear();
  }
}

let cachedKnurlTex: THREE.CanvasTexture | null = null;
function getKnifeKnurlTexture(): THREE.CanvasTexture {
  if (cachedKnurlTex) return cachedKnurlTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#182230';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  cachedKnurlTex = tex;
  return tex;
}

export function buildDetailedCombatKnifeGroup(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T = (g) => g,
  trackMat: <T extends THREE.Material>(m: T) => T = (m) => m,
): THREE.Group {
  const g = new THREE.Group();

  const satinSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.97 }),
  );
  const darkTinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.9 }),
  );
  const bolsterTitaniumMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.24, metalness: 0.92 }),
  );
  const brassFerruleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.92 }),
  );
  const g10GripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: getKnifeKnurlTexture(),
      roughness: 0.76,
      metalness: 0.18,
    }),
  );
  const cyanEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    }),
  );

  // 1. Dark TiN Machined Blade Spine Body (Tanto / Clip-Point Tactical Profile)
  const bladeCore = new THREE.Mesh(
    trackGeo(
      createSideSilhouetteGeo(
        [
          [-0.004, -0.008],
          [-0.14, -0.006],
          [-0.185, 0.008],
          [-0.155, 0.019],
          [-0.004, 0.019],
        ],
        0.006,
        0.001,
        0.001,
      ),
    ),
    darkTinMat,
  );
  g.add(bladeCore);

  // 2. Mirror-Honed Satin Cutting Edge Bevel (lower belly + tanto tip wedge)
  const edgeBevel = new THREE.Mesh(
    trackGeo(
      createSideSilhouetteGeo(
        [
          [-0.006, -0.016],
          [-0.142, -0.015],
          [-0.194, 0.009],
          [-0.18, 0.009],
          [-0.138, -0.005],
          [-0.006, -0.006],
        ],
        0.0028,
        0.0005,
        0.0005,
      ),
    ),
    satinSteelMat,
  );
  g.add(edgeBevel);

  // 3. Recessed Blood Groove (Fuller) + Glowing Cyan Micro-Channel along both blade faces
  for (const side of [-1, 1]) {
    const fullerSlot = new THREE.Mesh(
      trackGeo(createBeveledBoxGeo(0.0018, 0.005, 0.11, 0.0004, 0.0005)),
      satinSteelMat,
    );
    fullerSlot.position.set(side * 0.0032, 0.0095, -0.072);
    const glowStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0012, 0.0022, 0.092)),
      cyanEdgeMat,
    );
    glowStrip.position.set(side * 0.0036, 0.0095, -0.072);
    g.add(fullerSlot, glowStrip);
  }

  // 4. Serrated Tactical Spine Notches (6 Jimping Teeth on spine back)
  for (let i = 0; i < 6; i++) {
    const tooth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0045, 0.0045, 0.005)),
      satinSteelMat,
    );
    tooth.rotation.x = Math.PI / 4;
    tooth.position.set(0, 0.0195, -0.018 - i * 0.0095);
    g.add(tooth);
  }

  // 5. Machined Double Crossguard / Quillon Bolster + Brass Collar Ferrule
  const guardCore = new THREE.Mesh(
    trackGeo(createBeveledBoxGeo(0.026, 0.056, 0.013, 0.0025, 0.003)),
    bolsterTitaniumMat,
  );
  guardCore.position.set(0, 0.002, 0.001);
  const upperQuillon = new THREE.Mesh(
    trackGeo(createBeveledBoxGeo(0.018, 0.012, 0.016, 0.002, 0.002)),
    satinSteelMat,
  );
  upperQuillon.position.set(0, 0.027, -0.002);
  upperQuillon.rotation.x = 0.28;
  const lowerQuillon = new THREE.Mesh(
    trackGeo(createBeveledBoxGeo(0.018, 0.016, 0.018, 0.002, 0.002)),
    satinSteelMat,
  );
  lowerQuillon.position.set(0, -0.024, -0.004);
  lowerQuillon.rotation.x = -0.35;
  const ferrule = new THREE.Mesh(
    trackGeo(createBeveledBoxGeo(0.021, 0.032, 0.007, 0.001, 0.0015)),
    brassFerruleMat,
  );
  ferrule.position.set(0, 0.002, 0.011);
  g.add(guardCore, upperQuillon, lowerQuillon, ferrule);

  // 6. Full-Tang Exposed Steel Core Spine
  const tangSpine = new THREE.Mesh(
    trackGeo(createBeveledBoxGeo(0.007, 0.031, 0.118, 0.0015, 0.002)),
    satinSteelMat,
  );
  tangSpine.position.set(0, 0.001, 0.072);
  g.add(tangSpine);

  // 7. Sculpted Dual G10 Knurled Handle Scales + Finger Grooves
  const scaleProfile: Array<[number, number]> = [
    [0.014, -0.014],
    [0.042, -0.016],
    [0.068, -0.012],
    [0.095, -0.015],
    [0.125, -0.013],
    [0.127, 0.016],
    [0.07, 0.018],
    [0.014, 0.016],
  ];
  for (const side of [-1, 1]) {
    const scale = new THREE.Mesh(
      trackGeo(createSideSilhouetteGeo(scaleProfile, 0.0075, 0.002, 0.002)),
      g10GripMat,
    );
    scale.position.set(side * 0.0068, 0, 0);
    g.add(scale);

    // 3 Stainless Torx Retention Bolts per handle side
    for (let b = 0; b < 3; b++) {
      const bolt = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0035, 6)),
        satinSteelMat,
      );
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(side * 0.0108, 0.002, 0.034 + b * 0.036);
      g.add(bolt);
    }
  }

  // 8. Heavy Tungsten Skull-Crusher Pommel + Paracord Lanyard Ring
  const pommelCap = new THREE.Mesh(
    trackGeo(createBeveledBoxGeo(0.022, 0.034, 0.018, 0.003, 0.003)),
    bolsterTitaniumMat,
  );
  pommelCap.position.set(0, 0.001, 0.136);
  const pommelSpike = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.009, 0.02, 4)),
    satinSteelMat,
  );
  pommelSpike.rotation.x = Math.PI / 2;
  pommelSpike.position.set(0, 0.001, 0.153);
  const lanyardRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.0085, 0.002, 6, 12)),
    brassFerruleMat,
  );
  lanyardRing.rotation.y = Math.PI / 2;
  lanyardRing.position.set(0, -0.012, 0.146);
  g.add(pommelCap, pommelSpike, lanyardRing);

  return g;
}

export function createThrowingKnifeMesh(): THREE.Group {
  const g = buildDetailedCombatKnifeGroup();
  g.scale.setScalar(1.25);
  return g;
}
