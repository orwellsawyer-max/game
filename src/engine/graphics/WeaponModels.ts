import * as THREE from 'three';
import { WEAPONS } from '../data/weapons';
import { GrenadeId, WeaponId, WeaponUpgradeLevels } from '../types';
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
  root: THREE.Group;
  modelGroup: THREE.Group;
  boltMesh: THREE.Mesh;
  magazineMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  emissiveStrip: THREE.Mesh;
  muzzleFlashSprite: THREE.Mesh;
  chargeGlowMesh?: THREE.Mesh;
  cylinderGroup?: THREE.Group;
  upgradeMuzzleBrake: THREE.Group;
  upgradeOpticShroud: THREE.Group;
  upgradeExtMagShoe: THREE.Mesh;
  upgradeOverclockCore: THREE.Mesh;
  handTargets: WeaponHandTargets;
  baseMagPos: THREE.Vector3;
  baseBoltPos: THREE.Vector3;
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
    this.buildAllWeapons();
    if (options?.showHands !== false) {
      this.handsRig = new ViewmodelHandsRig();
      this.container.add(this.handsRig.root);
    }
    this.setActiveWeapon('carbine', true);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.sharedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.sharedMaterials.push(mat);
    return mat;
  }

  private buildAllWeapons(): void {
    (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
      const rig = this.createWeaponRig(id);
      rig.root.visible = id === this.activeId;
      this.container.add(rig.root);
      this.rigs.set(id, rig);
    });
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
          emissiveIntensity: 0.35,
          roughness: 0.08,
          metalness: 0.2,
          transparent: true,
          opacity: 0.42,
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
  ): void {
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
    modelGroup.add(shroud);

    const riser = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.034 * scale, 0.012 * scale, 0.072 * scale, 0.002, 0.003)),
      pal.anodizedTrimMat,
    );
    riser.position.set(0, yBase - 0.004 * scale, zBase);
    modelGroup.add(riser);

    const lens = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.034 * scale, 0.026 * scale)),
      pal.opticGlassMat,
    );
    lens.position.set(0, yBase + 0.024 * scale, zBase);
    modelGroup.add(lens);

    const reticleRing = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.006 * scale, 0.0082 * scale, 18)),
      pal.reticleMat,
    );
    reticleRing.position.set(0, yBase + 0.024 * scale, zBase - 0.001);
    modelGroup.add(reticleRing);

    const reticleDot = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.0018 * scale, 8)),
      pal.reticleMat,
    );
    reticleDot.position.set(0, yBase + 0.024 * scale, zBase - 0.001);
    modelGroup.add(reticleDot);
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

  private createWeaponRig(id: WeaponId): WeaponRig {
    const def = WEAPONS[id];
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

    const rightGrip = new THREE.Object3D();
    const leftGrip = new THREE.Object3D();
    const magGrip = new THREE.Object3D();
    const boltRack = new THREE.Object3D();

    let muzzleZ = -0.45;
    let muzzleY = 0.03;
    let opticY = 0.08;
    let opticZ = 0.02;
    const magCorePos = new THREE.Vector3(0, -0.04, -0.07);
    const corePos = new THREE.Vector3(0, 0.02, -0.06);

    if (id === 'carbine') {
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

      this.addHoloOptic(modelGroup, pal, 0.072, 0.02, 1.0);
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
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.028, -0.05);
    } else if (id === 'shotgun') {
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

      // Tritium Ghost-Ring Rear + Winged Front Blade
      const ghostRing = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.011, 0.0028, 6, 14)),
        pal.anodizedTrimMat,
      );
      ghostRing.position.set(0, 0.072, 0.095);
      const frontPost = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.005, 0.018, 0.01)),
        pal.tritiumMat,
      );
      frontPost.position.set(0, 0.068, -0.49);
      modelGroup.add(ghostRing, frontPost);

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
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.026, -0.1);
    } else if (id === 'smg') {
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

      // Angled Canted Stick Magazine + Witness Window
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

      this.addHoloOptic(modelGroup, pal, 0.058, 0.0, 0.85);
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
      magCorePos.copy(magazineMesh.position);
      corePos.set(0, 0.02, -0.04);
    } else {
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

      this.addHoloOptic(modelGroup, pal, 0.056, -0.01, 0.72);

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
      magCorePos.set(0, -0.02, -0.02);
      corePos.set(0, 0.018, -0.14);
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

    const hip = def.visual.hipOffset;
    root.position.set(hip.x, hip.y, hip.z);

    return {
      id,
      root,
      modelGroup,
      boltMesh,
      magazineMesh,
      muzzlePoint,
      emissiveStrip,
      muzzleFlashSprite,
      chargeGlowMesh,
      cylinderGroup,
      upgradeMuzzleBrake: upgrades.upgradeMuzzleBrake,
      upgradeOpticShroud: upgrades.upgradeOpticShroud,
      upgradeExtMagShoe: upgrades.upgradeExtMagShoe,
      upgradeOverclockCore: upgrades.upgradeOverclockCore,
      handTargets: { rightGrip, leftGrip, magGrip, boltRack },
      baseMagPos: magazineMesh.position.clone(),
      baseBoltPos: boltMesh.position.clone(),
    };
  }

  public applyWeaponUpgrades(upgrades: Record<WeaponId, WeaponUpgradeLevels>): void {
    (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
      const rig = this.rigs.get(id);
      const upg = upgrades[id];
      if (!rig || !upg) return;

      rig.upgradeMuzzleBrake.visible = upg.stability >= 1;
      rig.upgradeOpticShroud.visible = upg.handling >= 1;
      rig.upgradeExtMagShoe.visible = upg.capacity >= 1 && id !== 'shotgun' && id !== 'revolver';
      rig.upgradeOverclockCore.visible = upg.damage >= 1;
    });
  }

  public setActiveWeapon(id: WeaponId, instant = false, drawDuration?: number): void {
    this.activeId = id;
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
    return this.rigs.get(id)?.modelGroup ?? null;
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

    if (this.activeId === 'revolver') {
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
      moveSpeedRatio: number;
      isGrounded: boolean;
      weaponBobEnabled: boolean;
      ammoRatio: number;
      chargeRatio: number;
      spinUpRatio: number;
    },
  ): void {
    const rig = this.rigs.get(this.activeId);
    if (!rig) return;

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
    const adsDampRate = this.activeId === 'railgun' ? 26 : 24;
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

    // TaCZ Draw Flourish: crisp diagonal snap up + wrist settle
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
    let magVisible = true;
    let reloadBoltPull = 0;
    const isReloading = this.reloadAnimTimer > 0;
    let reloadProgress = 0;

    if (isReloading) {
      this.reloadAnimTimer = Math.max(0, this.reloadAnimTimer - dt);
      reloadProgress = 1 - this.reloadAnimTimer / this.reloadDuration;
      const t = reloadProgress;
      const mainCurve = Math.sin(t * Math.PI);
      const isEmpty = this.isEmptyReload;

      if (this.activeId === 'shotgun') {
        // TaCZ Tube-Fed Shotgun: sharp cant sideways -> 3x crisp shell stuff pulses -> optional empty pump rack!
        const loopEnd = isEmpty ? 0.70 : 0.86;
        const gateCurve = t < loopEnd ? Math.sin((t / loopEnd) * Math.PI) : 0;
        const shellPulse =
          t >= 0.14 && t < loopEnd
            ? Math.sin((((t - 0.14) / (loopEnd - 0.14)) * 3.0 % 1.0) * Math.PI)
            : 0;
        const rackPhase =
          isEmpty && t >= 0.70 && t <= 0.90 ? Math.sin(((t - 0.70) / 0.20) * Math.PI) : 0;
        reloadX = -0.028 * mainCurve + 0.012 * shellPulse;
        reloadY = -0.042 * mainCurve + 0.016 * shellPulse - 0.025 * rackPhase;
        reloadZ = 0.02 * shellPulse + 0.03 * rackPhase;
        reloadRoll = -0.72 * Math.min(1, gateCurve * 1.4) + 0.22 * rackPhase;
        reloadPitch = 0.26 * gateCurve - 0.18 * rackPhase;
        reloadYaw = -0.18 * gateCurve;
        reloadBoltPull = rackPhase * 0.105;
      } else if (this.activeId === 'revolver') {
        // TaCZ Revolver: swing cylinder -> tip barrel upward to dump brass -> speedloader drive -> wrist flick snap shut
        const cylCurve = t >= 0.08 && t <= 0.84 ? Math.sin(((t - 0.08) / 0.76) * Math.PI) : 0;
        const ejectTip = t >= 0.16 && t <= 0.36 ? Math.sin(((t - 0.16) / 0.20) * Math.PI) : 0;
        const loaderSeat = t >= 0.56 && t <= 0.68 ? Math.sin(((t - 0.56) / 0.12) * Math.PI) : 0;
        const flickClose = t >= 0.74 && t <= 0.86 ? Math.sin(((t - 0.74) / 0.12) * Math.PI) : 0;
        reloadX = -0.022 * mainCurve;
        reloadY = -0.046 * mainCurve + 0.018 * loaderSeat;
        reloadZ = 0.024 * ejectTip;
        reloadRoll = 0.70 * cylCurve - 0.34 * flickClose;
        reloadPitch = -0.18 * mainCurve + 0.42 * ejectTip - 0.10 * loaderSeat;
        reloadYaw = -0.28 * cylCurve;
      } else if (isEmpty) {
        // TaCZ Empty Reload: snappy mag-eject flick -> hard mag slap -> charging handle/bolt pull!
        const ejectFlick = t < 0.18 ? Math.sin((t / 0.18) * Math.PI) : 0;
        const insertSnap = t >= 0.52 && t <= 0.64 ? Math.sin(((t - 0.52) / 0.12) * Math.PI) : 0;
        const rackPhase = t >= 0.66 && t <= 0.86 ? Math.sin(((t - 0.66) / 0.20) * Math.PI) : 0;
        reloadX = -0.036 * mainCurve + 0.018 * ejectFlick;
        reloadY = -0.064 * mainCurve + 0.028 * insertSnap + 0.012 * rackPhase;
        reloadZ = 0.025 * rackPhase;
        reloadRoll = 0.58 * mainCurve + 0.22 * ejectFlick - 0.28 * rackPhase;
        reloadPitch = -0.24 * mainCurve + 0.14 * insertSnap - 0.12 * rackPhase;
        reloadYaw = 0.24 * mainCurve;

        if (t < 0.34) {
          const dropT = t / 0.34;
          magDropY = -0.24 * dropT * dropT;
          magDropX = -0.04 * dropT;
        } else if (t < 0.50) {
          magVisible = false;
        } else if (t < 0.62) {
          const seatT = 1 - (t - 0.50) / 0.12;
          magDropY = -0.06 * seatT;
        }
        reloadBoltPull = rackPhase * 0.078;
      } else {
        // TaCZ Tactical Reload (round in chamber): swift cant, fast mag swap + punch in, zero bolt pull!
        const insertSnap = t >= 0.64 && t <= 0.78 ? Math.sin(((t - 0.64) / 0.14) * Math.PI) : 0;
        reloadX = -0.032 * mainCurve;
        reloadY = -0.056 * mainCurve + 0.026 * insertSnap;
        reloadRoll = 0.56 * mainCurve;
        reloadPitch = -0.20 * mainCurve + 0.13 * insertSnap;
        reloadYaw = 0.22 * mainCurve;

        if (t < 0.42) {
          const dropT = t / 0.42;
          magDropY = -0.20 * dropT * dropT;
          magDropX = -0.03 * dropT;
        } else if (t < 0.62) {
          magVisible = false;
        } else if (t < 0.74) {
          const seatT = 1 - (t - 0.62) / 0.12;
          magDropY = -0.055 * seatT;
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
        (this.activeId === 'carbine' || this.activeId === 'smg' || this.activeId === 'railgun') &&
        t > 0.46 &&
        t < 0.68
      ) {
        inspectBoltPeek = Math.sin(((t - 0.46) / 0.22) * Math.PI) * 0.028;
      } else if (this.activeId === 'revolver' && t > 0.44 && t < 0.52) {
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
    const adsRecoilRoll = recoilRoll * (1 - this.adsBlend * 0.80);

    const baseX = THREE.MathUtils.lerp(hip.x, ads.x, this.adsBlend);
    const baseY = THREE.MathUtils.lerp(hip.y, ads.y, this.adsBlend);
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
        grenadeDropY -
        sprintCant * 0.044 -
        slideCant * 0.025,
      baseZ + adsRecoilZ + sprintCant * 0.028 + reloadZ + inspectZ,
    );

    rig.root.rotation.set(
      adsRecoilPitch +
        drawPitch * adsStability +
        reloadPitch +
        inspectPitch -
        sprintCant * 0.20 +
        slideCant * 0.08,
      sprintCant * 0.56 + drawYaw * adsStability + reloadYaw + inspectYaw + slideCant * 0.12,
      adsRecoilRoll +
        bobRoll +
        drawRoll * adsStability +
        reloadRoll +
        inspectRoll +
        slideCant * 0.36 +
        sprintCant * 0.34,
    );

    const hideForRailScope =
      this.activeId === 'railgun' && options.isAds && this.adsBlend > 0.45;
    rig.modelGroup.visible = !hideForRailScope;
    if (this.handsRig) {
      this.handsRig.root.visible = !hideForRailScope;
    }

    if (this.activeId === 'shotgun') {
      rig.boltMesh.position.z = rig.baseBoltPos.z + boltOffset * 1.65 + reloadBoltPull;
    } else if (this.activeId === 'revolver') {
      rig.boltMesh.rotation.x = -boltOffset * 5.2;
    } else {
      rig.boltMesh.position.z = rig.baseBoltPos.z + boltOffset + reloadBoltPull + inspectBoltPeek;
    }

    if (
      this.activeId === 'carbine' ||
      this.activeId === 'smg' ||
      this.activeId === 'railgun'
    ) {
      rig.magazineMesh.visible = magVisible;
      rig.magazineMesh.position.set(
        rig.baseMagPos.x + magDropX,
        rig.baseMagPos.y + magDropY,
        rig.baseMagPos.z,
      );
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
