import * as THREE from 'three';
import { ENEMY_ARCHETYPES } from '../data/enemies';
import { EnemyTypeId } from '../types';
import {
  createBeveledBoxGeo,
  createCableGeo,
  createDetailedBarrelGeo,
  createExtrudedProfileGeo,
  createHexFrameGeo,
  createLatheGeo,
  createMechTorsoGeo,
  createShoulderPauldronGeo,
  createSideSilhouetteGeo,
  mergeGeos,
} from './GeometryKit';

export interface EnemyModelRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup?: THREE.Group;
  headGroup?: THREE.Group;
  headMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  leftForearm?: THREE.Group;
  rightForearm?: THREE.Group;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  leftKnee?: THREE.Group;
  rightKnee?: THREE.Group;
  rearLeftLeg?: THREE.Group;
  rearRightLeg?: THREE.Group;
  rearLeftKnee?: THREE.Group;
  rearRightKnee?: THREE.Group;
  turretGroup?: THREE.Group;
  mortarPod?: THREE.Group;
  shieldMesh?: THREE.Mesh;
  nacelleL?: THREE.Group;
  nacelleR?: THREE.Group;
  rotorA?: THREE.Object3D;
  rotorB?: THREE.Object3D;
  rotaryBarrelA?: THREE.Object3D;
  rotaryBarrelB?: THREE.Object3D;
  radarDish?: THREE.Object3D;
  reactorCore?: THREE.Object3D;
  thrusterPlumes: THREE.Mesh[];
  muzzlePoint: THREE.Object3D;
  contactShadow: THREE.Mesh;
  flashableMaterials: THREE.MeshStandardMaterial[];
  originalEmissives: number[];
  baseRightArmRotX: number;
  baseLeftArmRotX: number;
  spawnAnim: number;
}

export interface EnemyAnimHints {
  telegraphRatio?: number;
  strafeVel?: number;
  isCharging?: boolean;
}

export class EnemyModelFactory {
  private sharedGeometries: THREE.BufferGeometry[] = [];
  private sharedTrimMat: THREE.MeshStandardMaterial;
  private sharedJointMat: THREE.MeshStandardMaterial;
  private sharedDarkSteelMat: THREE.MeshStandardMaterial;
  private sharedVisorMats = new Map<number, THREE.MeshBasicMaterial>();
  private sharedPlumeMats = new Map<number, THREE.MeshBasicMaterial>();
  private shadowTexture: THREE.Texture;

  constructor(shadowTexture: THREE.Texture) {
    this.shadowTexture = shadowTexture;
    this.sharedTrimMat = new THREE.MeshStandardMaterial({
      color: 0xc2d0e2,
      metalness: 0.9,
      roughness: 0.22,
    });
    this.sharedJointMat = new THREE.MeshStandardMaterial({
      color: 0x243044,
      metalness: 0.72,
      roughness: 0.36,
    });
    this.sharedDarkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x161f2d,
      metalness: 0.8,
      roughness: 0.34,
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.sharedGeometries.push(geo);
    return geo;
  }

  private getVisorMat(colorHex: number): THREE.MeshBasicMaterial {
    let m = this.sharedVisorMats.get(colorHex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: colorHex });
      this.sharedVisorMats.set(colorHex, m);
    }
    return m;
  }

  private getPlumeMat(colorHex: number): THREE.MeshBasicMaterial {
    let m = this.sharedPlumeMats.get(colorHex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      this.sharedPlumeMats.set(colorHex, m);
    }
    return m;
  }

  private createRotorAssembly(radius: number, blades = 4): THREE.Group {
    const rotor = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [];
    parts.push(new THREE.CylinderGeometry(radius * 0.17, radius * 0.22, 0.09, 10));
    for (let i = 0; i < blades; i++) {
      const ang = (i / blades) * Math.PI * 2;
      const blade = createBeveledBoxGeo(radius * 1.92, 0.018, radius * 0.24, 0.004, 0.01);
      blade.rotateX(0.24);
      blade.rotateY(ang);
      parts.push(blade);
    }
    const mesh = new THREE.Mesh(this.trackGeo(mergeGeos(parts, true)), this.sharedTrimMat);
    rotor.add(mesh);
    return rotor;
  }

  private createRotaryGatlingCluster(
    length: number,
    radius: number,
    barrelMat: THREE.Material,
    glowMat: THREE.Material,
  ): THREE.Group {
    const cluster = new THREE.Group();
    const barrelParts: THREE.BufferGeometry[] = [];
    const ringRadius = radius * 0.56;
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const bbl = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, length, 6);
      bbl.rotateX(Math.PI / 2);
      bbl.translate(Math.cos(ang) * ringRadius, Math.sin(ang) * ringRadius, 0);
      barrelParts.push(bbl);
    }
    for (const cz of [-length * 0.22, length * 0.18, length * 0.44]) {
      const collar = new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.06, 12);
      collar.rotateX(Math.PI / 2);
      collar.translate(0, 0, cz);
      barrelParts.push(collar);
    }
    const barrelsMesh = new THREE.Mesh(this.trackGeo(mergeGeos(barrelParts, true)), barrelMat);
    cluster.add(barrelsMesh);

    const muzzleGlow = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(ringRadius, radius * 0.14, 6, 14)),
      glowMat,
    );
    muzzleGlow.position.z = length * 0.5;
    cluster.add(muzzleGlow);
    return cluster;
  }

  /**
   * Articulated 2-segment Mech Leg with separate Hip and Knee pivots
   * so droids genuinely bend knees during strides, crouches, and deaths!
   */
  private createArticulatedMechLeg(
    length: number,
    width: number,
    primaryMat: THREE.Material,
    armorMat: THREE.Material,
    trimMat: THREE.Material,
    jointMat: THREE.Material,
  ): { leg: THREE.Group; knee: THREE.Group } {
    const leg = new THREE.Group();

    const hipJoint = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(width * 0.52, 10, 8)),
      jointMat,
    );
    leg.add(hipJoint);

    const thigh = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(width * 1.04, length * 0.48, width * 1.12, 0.02, 0.04)),
      primaryMat,
    );
    thigh.position.y = -length * 0.24;
    thigh.castShadow = true;
    leg.add(thigh);

    // Side hip armor flange
    const hipFlange = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(width * 1.24, length * 0.22, width * 0.72, 0.015, 0.03)),
      armorMat,
    );
    hipFlange.position.set(0, -length * 0.16, 0);
    leg.add(hipFlange);

    // Piston hydraulic actuator behind thigh
    const piston = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(width * 0.15, width * 0.18, length * 0.38, 8)),
      trimMat,
    );
    piston.position.set(0, -length * 0.26, -width * 0.54);
    leg.add(piston);

    // Articulated Knee Pivot at -length * 0.49
    const knee = new THREE.Group();
    knee.position.set(0, -length * 0.49, 0);
    leg.add(knee);

    const kneeDrum = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(width * 0.42, width * 0.42, width * 1.18, 10)),
      jointMat,
    );
    kneeDrum.rotation.z = Math.PI / 2;
    knee.add(kneeDrum);

    const kneeShield = new THREE.Mesh(
      this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-width * 0.08, -length * 0.09],
            [width * 0.44, -length * 0.06],
            [width * 0.46, length * 0.1],
            [-width * 0.08, length * 0.12],
          ],
          width * 1.12,
          0.015,
          0.015,
        ),
      ),
      trimMat,
    );
    kneeShield.position.set(0, 0, width * 0.26);
    knee.add(kneeShield);

    const shin = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(width * 1.16, length * 0.46, width * 1.22, 0.025, 0.05)),
      armorMat,
    );
    shin.position.y = -length * 0.23;
    shin.castShadow = true;
    knee.add(shin);

    // Multi-toe armored stabilizer boot anchored cleanly at bottom of shin
    const footParts: THREE.BufferGeometry[] = [];
    const mainFoot = createBeveledBoxGeo(width * 1.32, length * 0.12, width * 1.68, 0.02, 0.04);
    mainFoot.translate(0, -length * 0.45, width * 0.28);
    footParts.push(mainFoot);
    const heelSpur = createBeveledBoxGeo(width * 0.85, length * 0.09, width * 0.65, 0.015, 0.03);
    heelSpur.translate(0, -length * 0.46, -width * 0.54);
    footParts.push(heelSpur);

    const foot = new THREE.Mesh(this.trackGeo(mergeGeos(footParts, true)), jointMat);
    knee.add(foot);

    return { leg, knee };
  }

  /**
   * Articulated 2-segment Spider Leg with Hip and Knee pivots for Quad Artillery Walker.
   */
  private createSpiderLeg(
    x: number,
    y: number,
    z: number,
    yawAngle: number,
    primaryMat: THREE.Material,
    armorMat: THREE.Material,
    jointMat: THREE.Material,
  ): { leg: THREE.Group; knee: THREE.Group } {
    const leg = new THREE.Group();
    leg.position.set(x, y, z);
    leg.rotation.y = yawAngle;

    const hipServo = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10)),
      jointMat,
    );
    hipServo.rotation.z = Math.PI / 2;
    leg.add(hipServo);

    const upper = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.22, 0.19, 0.68, 0.02, 0.03)),
      primaryMat,
    );
    upper.position.set(0, 0.09, 0.31);
    upper.rotation.x = -0.35;
    upper.castShadow = true;
    leg.add(upper);

    // Articulated knee pivot at outer knuckle
    const knee = new THREE.Group();
    knee.position.set(0, 0.18, 0.6);
    leg.add(knee);

    const kneeSphere = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.145, 10, 8)),
      jointMat,
    );
    knee.add(kneeSphere);

    const lower = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.19, 0.98, 0.21, 0.02, 0.03)),
      armorMat,
    );
    lower.position.set(0, -0.51, 0.09);
    lower.rotation.x = -0.16;
    lower.castShadow = true;
    knee.add(lower);

    const piston = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.036, 0.046, 0.56, 6)),
      this.sharedTrimMat,
    );
    piston.position.set(0, -0.22, -0.1);
    piston.rotation.x = 0.45;
    knee.add(piston);

    const foot = new THREE.Mesh(
      this.trackGeo(
        createLatheGeo(
          [
            [0.24, 0],
            [0.19, 0.08],
            [0.12, 0.16],
            [0, 0.16],
          ],
          8,
          'y',
        ),
      ),
      jointMat,
    );
    foot.position.set(0, -1.04, 0.16);
    knee.add(foot);

    return { leg, knee };
  }

  private createWeaponArm(
    x: number,
    y: number,
    length: number,
    armorMat: THREE.Material,
    jointMat: THREE.Material,
    glowMat: THREE.Material,
    withRotary = false,
  ): { arm: THREE.Group; forearm: THREE.Group; rotary?: THREE.Group } {
    const arm = new THREE.Group();
    arm.position.set(x, y, 0);

    const pauldron = new THREE.Mesh(
      this.trackGeo(createShoulderPauldronGeo(0.92)),
      armorMat,
    );
    pauldron.position.y = -0.02;
    arm.add(pauldron);

    const upperArm = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.32, 0.42, 0.32, 0.03, 0.04)),
      jointMat,
    );
    upperArm.position.y = -0.22;
    arm.add(upperArm);

    // Articulated elbow/forearm group
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.38, 0);
    arm.add(forearm);

    const elbowJoint = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.15, 8, 8)),
      this.sharedTrimMat,
    );
    forearm.add(elbowJoint);

    let rotary: THREE.Group | undefined;
    if (withRotary) {
      const gunHousing = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.32, 0.28, 0.48, 0.025, 0.04)),
        armorMat,
      );
      gunHousing.position.set(0, 0, 0.24);
      forearm.add(gunHousing);

      rotary = this.createRotaryGatlingCluster(length * 0.88, 0.145, this.sharedTrimMat, glowMat);
      rotary.position.set(0, 0, 0.48 + length * 0.4);
      forearm.add(rotary);
    } else {
      const cannon = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(length, 0.125, 1, true, 12)),
        jointMat,
      );
      cannon.position.set(0, 0, 0.1);
      forearm.add(cannon);

      const barrelTip = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.14, 0.032, 6, 12)),
        glowMat,
      );
      barrelTip.position.set(0, 0, length * 0.94);
      forearm.add(barrelTip);
    }

    return { arm, forearm, rotary };
  }

  public createEnemyRig(typeId: EnemyTypeId): EnemyModelRig {
    const spec = ENEMY_ARCHETYPES[typeId];
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const isStalker = typeId === 'stalker';
    const primaryMat = new THREE.MeshStandardMaterial({
      color: spec.primaryColor,
      roughness: 0.34,
      metalness: 0.72,
      transparent: isStalker,
      opacity: isStalker ? 0.78 : 1.0,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: spec.armorColor,
      roughness: 0.22,
      metalness: 0.92,
      transparent: isStalker,
      opacity: isStalker ? 0.86 : 1.0,
    });
    const trimMat = this.sharedTrimMat;
    const darkJointMat = this.sharedJointMat;
    const darkSteelMat = this.sharedDarkSteelMat;
    const visorMat = this.getVisorMat(spec.visorColor);
    const plumeMat = this.getPlumeMat(spec.visorColor);

    const flashableMaterials = [primaryMat, armorMat];
    const originalEmissives = flashableMaterials.map((m) => m.emissive.getHex());

    const shadowRadius = spec.colliderRadius * 1.65;
    const contactShadow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(shadowRadius * 2, shadowRadius * 2)),
      new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: spec.isFlying ? 0.32 : 0.56,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.025;
    root.add(contactShadow);

    let torsoGroup: THREE.Group | undefined;
    let headGroup: THREE.Group | undefined;
    let headMesh!: THREE.Mesh;
    let visorMesh!: THREE.Mesh;
    let leftArm: THREE.Group | undefined;
    let rightArm: THREE.Group | undefined;
    let leftForearm: THREE.Group | undefined;
    let rightForearm: THREE.Group | undefined;
    let leftLeg: THREE.Group | undefined;
    let rightLeg: THREE.Group | undefined;
    let leftKnee: THREE.Group | undefined;
    let rightKnee: THREE.Group | undefined;
    let rearLeftLeg: THREE.Group | undefined;
    let rearRightLeg: THREE.Group | undefined;
    let rearLeftKnee: THREE.Group | undefined;
    let rearRightKnee: THREE.Group | undefined;
    let turretGroup: THREE.Group | undefined;
    let mortarPod: THREE.Group | undefined;
    let shieldMesh: THREE.Mesh | undefined;
    let nacelleL: THREE.Group | undefined;
    let nacelleR: THREE.Group | undefined;
    let rotorA: THREE.Object3D | undefined;
    let rotorB: THREE.Object3D | undefined;
    let rotaryBarrelA: THREE.Object3D | undefined;
    let rotaryBarrelB: THREE.Object3D | undefined;
    let radarDish: THREE.Object3D | undefined;
    let reactorCore: THREE.Object3D | undefined;
    const thrusterPlumes: THREE.Mesh[] = [];
    let baseRightArmRotX = 0;
    let baseLeftArmRotX = 0;
    const muzzlePoint = new THREE.Object3D();

    if (typeId === 'drone') {
      // Vesper Scout Drone: Sculpted Hex Carapace, Articulated Tilt-Rotors, Cyclops Scanner Eye, Tail Fins
      bodyGroup.position.y = spec.hoverAltitude;

      const chassisGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.48, -0.14],
            [0.42, -0.12],
            [0.54, 0.06],
            [0.24, 0.25],
            [-0.4, 0.23],
            [-0.56, 0.04],
          ],
          0.68,
          0.03,
          0.03,
        ),
      );
      const hull = new THREE.Mesh(chassisGeo, armorMat);
      hull.castShadow = true;
      bodyGroup.add(hull);

      const upperShell = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.56, 0.12, 0.64, 0.02, 0.05)),
        primaryMat,
      );
      upperShell.position.set(0, 0.24, -0.04);
      bodyGroup.add(upperShell);

      // Ventral Stabilization Gyro Ring + Core
      const gyroRing = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.28, 0.035, 6, 16)),
        trimMat,
      );
      gyroRing.rotation.x = Math.PI / 2;
      gyroRing.position.set(0, -0.16, 0);
      bodyGroup.add(gyroRing);

      // Swept Twin Tail Stabilizer Fins
      const tailFinGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.35, 0.12],
            [-0.1, 0.12],
            [-0.48, 0.44],
            [-0.64, 0.4],
          ],
          0.035,
          0.005,
          0.005,
        ),
      );
      for (const sx of [-0.18, 0.18]) {
        const fin = new THREE.Mesh(tailFinGeo, trimMat);
        fin.position.set(sx, 0.04, -0.18);
        fin.rotation.z = sx < 0 ? 0.24 : -0.24;
        bodyGroup.add(fin);
      }

      // Telemetry Whip Antennas
      for (const sx of [-0.2, 0.2]) {
        const antenna = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.012, 0.022, 0.38, 6)),
          trimMat,
        );
        antenna.position.set(sx, 0.42, -0.24);
        bodyGroup.add(antenna);
      }

      // Articulated Gimbal Sensor Eye HeadGroup
      headGroup = new THREE.Group();
      headGroup.position.set(0, 0.02, 0.44);
      bodyGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.24, 14, 10)),
        darkJointMat,
      );
      headGroup.add(headMesh);

      const opticShroud = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.18, -0.06],
              [0.2, 0.06],
              [0.145, 0.09],
              [0.12, 0.02],
            ],
            14,
            'z',
          ),
        ),
        trimMat,
      );
      opticShroud.position.z = 0.1;
      headGroup.add(opticShroud);

      visorMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.14, 12, 10)),
        visorMat,
      );
      visorMesh.position.z = 0.12;
      headGroup.add(visorMesh);

      // Articulated Tilt-Nacelle Arms & Ducted Turbines
      const shroudGeo = this.trackGeo(
        createLatheGeo(
          [
            [0.35, -0.09],
            [0.38, 0],
            [0.35, 0.1],
            [0.28, 0.1],
            [0.28, -0.09],
          ],
          16,
          'y',
        ),
      );
      const strutGeo = this.trackGeo(createBeveledBoxGeo(0.52, 0.09, 0.2, 0.015, 0.02));
      const plumeGeo = this.trackGeo(new THREE.ConeGeometry(0.16, 0.48, 8));

      const leftStrut = new THREE.Mesh(strutGeo, primaryMat);
      leftStrut.position.set(-0.52, 0.08, 0);
      const rightStrut = new THREE.Mesh(strutGeo, primaryMat);
      rightStrut.position.set(0.52, 0.08, 0);
      bodyGroup.add(leftStrut, rightStrut);

      nacelleL = new THREE.Group();
      nacelleL.position.set(-0.84, 0.08, 0);
      const shroudL = new THREE.Mesh(shroudGeo, armorMat);
      rotorA = this.createRotorAssembly(0.29, 4);
      rotorA.position.y = 0.02;
      const plumeL = new THREE.Mesh(plumeGeo, plumeMat);
      plumeL.rotation.x = Math.PI;
      plumeL.position.y = -0.3;
      nacelleL.add(shroudL, rotorA, plumeL);
      bodyGroup.add(nacelleL);
      thrusterPlumes.push(plumeL);

      nacelleR = new THREE.Group();
      nacelleR.position.set(0.84, 0.08, 0);
      const shroudR = new THREE.Mesh(shroudGeo, armorMat);
      rotorB = this.createRotorAssembly(0.29, 4);
      rotorB.position.y = 0.02;
      const plumeR = new THREE.Mesh(plumeGeo, plumeMat);
      plumeR.rotation.x = Math.PI;
      plumeR.position.y = -0.3;
      nacelleR.add(shroudR, rotorB, plumeR);
      bodyGroup.add(nacelleR);
      thrusterPlumes.push(plumeR);

      // Articulated Chin Micro Plasma Gun Turret
      turretGroup = new THREE.Group();
      turretGroup.position.set(0, -0.22, 0.22);
      const chinGun = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.4, 0.048, 1, false, 10)),
        darkSteelMat,
      );
      turretGroup.add(chinGun);
      muzzlePoint.position.set(0, 0, 0.42);
      turretGroup.add(muzzlePoint);
      bodyGroup.add(turretGroup);
    } else if (typeId === 'interceptor') {
      // Hornet Interceptor: Swept-Wing Striker with Canards, Articulated Nose Sensor, Chin Twin Cannons & Vector Nozzles
      bodyGroup.position.y = spec.hoverAltitude;

      const fuselageGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.78, -0.06],
            [0.64, -0.14],
            [0.9, 0.0],
            [0.44, 0.19],
            [-0.58, 0.22],
            [-0.78, 0.08],
          ],
          0.44,
          0.025,
          0.025,
        ),
      );
      const hull = new THREE.Mesh(fuselageGeo, armorMat);
      hull.castShadow = true;
      bodyGroup.add(hull);

      const wingPts: Array<[number, number]> = [
        [0, -0.45],
        [1.04, 0.35],
        [1.04, 0.54],
        [0.15, 0.22],
      ];
      const wingRGeo = this.trackGeo(createExtrudedProfileGeo(wingPts, 0.055, 0.01, 0.01));
      wingRGeo.rotateX(Math.PI / 2);
      const wingR = new THREE.Mesh(wingRGeo, primaryMat);
      wingR.position.set(0.14, 0.02, -0.06);
      bodyGroup.add(wingR);

      const wingL = new THREE.Mesh(wingRGeo, primaryMat);
      wingL.scale.x = -1;
      wingL.position.set(-0.14, 0.02, -0.06);
      bodyGroup.add(wingL);

      // Forward-Swept Canards + Glowing Wingtip Laser Emitters
      const canardGeo = this.trackGeo(createBeveledBoxGeo(0.45, 0.035, 0.18, 0.006, 0.01));
      for (const sx of [-1, 1]) {
        const canard = new THREE.Mesh(canardGeo, trimMat);
        canard.position.set(sx * 0.38, 0.04, 0.42);
        canard.rotation.y = sx * -0.35;
        bodyGroup.add(canard);

        const tipBeacon = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.28)),
          visorMat,
        );
        tipBeacon.position.set(sx * 1.15, 0.01, -0.46);
        bodyGroup.add(tipBeacon);
      }

      const tailGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.55, 0.14],
            [-0.18, 0.14],
            [-0.45, 0.58],
            [-0.7, 0.54],
          ],
          0.042,
          0.008,
          0.008,
        ),
      );
      const tailL = new THREE.Mesh(tailGeo, trimMat);
      tailL.position.set(-0.28, 0, -0.08);
      tailL.rotation.z = 0.24;
      const tailR = new THREE.Mesh(tailGeo, trimMat);
      tailR.position.set(0.28, 0, -0.08);
      tailR.rotation.z = -0.24;
      bodyGroup.add(tailL, tailR);

      headGroup = new THREE.Group();
      headGroup.position.set(0, 0.04, 0.58);
      bodyGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.34, 0.22, 0.44, 0.03, 0.06)),
        primaryMat,
      );
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.28, 0.1, 0.18, 0.01, 0.02)),
        visorMat,
      );
      visorMesh.position.set(0, 0, 0.16);
      headGroup.add(visorMesh);

      // Articulated Twin Chin Pulse Cannons
      turretGroup = new THREE.Group();
      turretGroup.position.set(0, -0.14, 0.35);
      const bblGeo = this.trackGeo(createDetailedBarrelGeo(0.46, 0.035, 1, false, 8));
      for (const sx of [-0.12, 0.12]) {
        const bbl = new THREE.Mesh(bblGeo, darkSteelMat);
        bbl.position.set(sx, 0, 0.15);
        turretGroup.add(bbl);
      }
      muzzlePoint.position.set(0, 0, 0.62);
      turretGroup.add(muzzlePoint);
      bodyGroup.add(turretGroup);

      const nozzleGeo = this.trackGeo(
        createLatheGeo(
          [
            [0.14, 0],
            [0.16, -0.14],
            [0.11, -0.24],
            [0.08, -0.22],
          ],
          12,
          'z',
        ),
      );
      const plumeGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.62, 8));
      for (const sx of [-0.26, 0.26]) {
        const noz = new THREE.Mesh(nozzleGeo, darkSteelMat);
        noz.position.set(sx, 0, -0.64);
        bodyGroup.add(noz);

        const plume = new THREE.Mesh(plumeGeo, plumeMat);
        plume.rotation.x = -Math.PI / 2;
        plume.position.set(sx, 0, -1.06);
        bodyGroup.add(plume);
        thrusterPlumes.push(plume);
      }
    } else if (typeId === 'gunship') {
      // Valkyrie Gunship: Heavy VTOL with Tilt-Rotor Nacelles, Missile Racks, Dorsal Radar & Chin Rotary Cannon
      bodyGroup.position.y = spec.hoverAltitude;

      const hullGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-1.18, -0.28],
            [0.98, -0.34],
            [1.34, 0.02],
            [0.84, 0.5],
            [-0.88, 0.52],
            [-1.28, 0.16],
          ],
          1.16,
          0.06,
          0.06,
        ),
      );
      const fuselage = new THREE.Mesh(hullGeo, armorMat);
      fuselage.castShadow = true;
      bodyGroup.add(fuselage);

      const spine = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.7, 0.28, 1.58, 0.04, 0.08)),
        primaryMat,
      );
      spine.position.set(0, 0.55, -0.15);
      bodyGroup.add(spine);

      // Dorsal Sweeping Radar Dish
      radarDish = new THREE.Group();
      radarDish.position.set(0, 0.78, -0.55);
      const dishBar = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.68, 0.08, 0.14, 0.01, 0.02)),
        trimMat,
      );
      radarDish.add(dishBar);
      bodyGroup.add(radarDish);

      // Cockpit Canopy HeadGroup
      headGroup = new THREE.Group();
      headGroup.position.set(0, 0.06, 0.96);
      bodyGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.76, 0.45, 0.64, 0.05, 0.1)),
        primaryMat,
      );
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.64, 0.24, 0.2, 0.02, 0.04)),
        visorMat,
      );
      visorMesh.position.set(0, 0.04, 0.28);
      headGroup.add(visorMesh);

      const podShroudGeo = this.trackGeo(
        createLatheGeo(
          [
            [0.56, -0.18],
            [0.6, 0],
            [0.56, 0.2],
            [0.44, 0.2],
            [0.44, -0.18],
          ],
          16,
          'y',
        ),
      );
      const wingArmGeo = this.trackGeo(createBeveledBoxGeo(1.08, 0.18, 0.58, 0.03, 0.05));
      const podMissileGeo = this.trackGeo(createBeveledBoxGeo(0.34, 0.28, 0.88, 0.03, 0.04));
      const plumeGeo = this.trackGeo(new THREE.ConeGeometry(0.28, 0.9, 10));

      for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(wingArmGeo, primaryMat);
        arm.position.set(sx * 0.98, 0.16, -0.05);
        arm.rotation.z = sx * -0.12;
        bodyGroup.add(arm);

        const missileRack = new THREE.Mesh(podMissileGeo, trimMat);
        missileRack.position.set(sx * 1.05, -0.14, 0.12);
        bodyGroup.add(missileRack);

        const missileTips = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.06)),
          visorMat,
        );
        missileTips.position.set(sx * 1.05, -0.14, 0.56);
        bodyGroup.add(missileTips);
      }

      // Tiltable Wingtip Rotor Nacelles
      nacelleL = new THREE.Group();
      nacelleL.position.set(-1.58, 0.16, -0.05);
      const shroudL = new THREE.Mesh(podShroudGeo, darkJointMat);
      rotorA = this.createRotorAssembly(0.44, 4);
      rotorA.position.y = 0.06;
      const plumeL = new THREE.Mesh(plumeGeo, plumeMat);
      plumeL.rotation.x = Math.PI;
      plumeL.position.y = -0.58;
      nacelleL.add(shroudL, rotorA, plumeL);
      bodyGroup.add(nacelleL);
      thrusterPlumes.push(plumeL);

      nacelleR = new THREE.Group();
      nacelleR.position.set(1.58, 0.16, -0.05);
      const shroudR = new THREE.Mesh(podShroudGeo, darkJointMat);
      rotorB = this.createRotorAssembly(0.44, 4);
      rotorB.position.y = 0.06;
      const plumeR = new THREE.Mesh(plumeGeo, plumeMat);
      plumeR.rotation.x = Math.PI;
      plumeR.position.y = -0.58;
      nacelleR.add(shroudR, rotorB, plumeR);
      bodyGroup.add(nacelleR);
      thrusterPlumes.push(plumeR);

      // Chin-Mounted Articulated 6-Barrel Rotary Gatling Turret
      turretGroup = new THREE.Group();
      turretGroup.position.set(0, -0.42, 0.52);
      rotaryBarrelA = this.createRotaryGatlingCluster(0.74, 0.135, trimMat, visorMat);
      rotaryBarrelA.position.z = 0.28;
      turretGroup.add(rotaryBarrelA);
      muzzlePoint.position.set(0, 0, 0.78);
      turretGroup.add(muzzlePoint);
      bodyGroup.add(turretGroup);
    } else if (typeId === 'trooper') {
      // Enforcer Trooper: Articulated Waist Torso, Swivel Helmet, Comms Backpack + 2-Segment Knees + Combat Carbine
      const pelvis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.56, 0.22, 0.36, 0.025, 0.04)),
        darkJointMat,
      );
      pelvis.position.y = 0.74;
      bodyGroup.add(pelvis);

      const legL = this.createArticulatedMechLeg(0.74, 0.19, primaryMat, armorMat, trimMat, darkJointMat);
      leftLeg = legL.leg;
      leftKnee = legL.knee;
      leftLeg.position.set(-0.2, 0.74, 0);

      const legR = this.createArticulatedMechLeg(0.74, 0.19, primaryMat, armorMat, trimMat, darkJointMat);
      rightLeg = legR.leg;
      rightKnee = legR.knee;
      rightLeg.position.set(0.2, 0.74, 0);
      bodyGroup.add(leftLeg, rightLeg);

      // Articulated Torso Group pivoted at waist (y = 0.84)
      torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.84;
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(
        this.trackGeo(createMechTorsoGeo(0.78, 0.72, 0.44)),
        armorMat,
      );
      torso.position.y = 0.32;
      torso.castShadow = true;
      torsoGroup.add(torso);

      const coreGlow = new THREE.Mesh(
        this.trackGeo(new THREE.OctahedronGeometry(0.11, 0)),
        visorMat,
      );
      coreGlow.position.set(0, 0.36, 0.25);
      torsoGroup.add(coreGlow);

      // Tactical Comms Backpack + Whip Antenna + Power Conduit
      const backpack = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.48, 0.48, 0.24, 0.025, 0.04)),
        primaryMat,
      );
      backpack.position.set(0, 0.34, -0.3);
      const packGlow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 0.28, 0.04)),
        visorMat,
      );
      packGlow.position.set(0, 0.34, -0.43);
      const antenna = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.018, 0.45, 6)),
        trimMat,
      );
      antenna.position.set(-0.18, 0.76, -0.32);
      torsoGroup.add(backpack, packGlow, antenna);

      // Articulated Head Group
      headGroup = new THREE.Group();
      headGroup.position.y = 0.88;
      torsoGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [-0.18, -0.15],
              [0.16, -0.15],
              [0.2, 0.04],
              [0.1, 0.18],
              [-0.16, 0.17],
              [-0.21, 0.02],
            ],
            0.34,
            0.025,
            0.025,
          ),
        ),
        primaryMat,
      );
      headMesh.castShadow = true;
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.28, 0.1, 0.12, 0.01, 0.02)),
        visorMat,
      );
      visorMesh.position.set(0, 0.01, 0.16);
      headGroup.add(visorMesh);

      // Left Support Arm (braced forward ready stance)
      leftArm = new THREE.Group();
      leftArm.position.set(-0.48, 0.56, 0);
      const lPauldron = new THREE.Mesh(this.trackGeo(createShoulderPauldronGeo(0.72)), armorMat);
      const lUpper = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.17, 0.28, 0.19, 0.02, 0.03)),
        primaryMat,
      );
      lUpper.position.y = -0.14;
      leftForearm = new THREE.Group();
      leftForearm.position.set(0, -0.28, 0);
      leftForearm.rotation.x = -0.75;
      leftForearm.rotation.z = -0.32;
      const lLower = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.15, 0.3, 0.17, 0.015, 0.02)),
        armorMat,
      );
      lLower.position.y = -0.14;
      leftForearm.add(lLower);
      leftArm.add(lPauldron, lUpper, leftForearm);
      torsoGroup.add(leftArm);

      // Right Rifle Arm
      rightArm = new THREE.Group();
      rightArm.position.set(0.48, 0.56, 0);
      const rPauldron = new THREE.Mesh(this.trackGeo(createShoulderPauldronGeo(0.72)), armorMat);
      const rUpper = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.17, 0.28, 0.19, 0.02, 0.03)),
        primaryMat,
      );
      rUpper.position.y = -0.14;
      rightForearm = new THREE.Group();
      rightForearm.position.set(0, -0.28, 0);
      const rLower = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.15, 0.28, 0.17, 0.015, 0.02)),
        armorMat,
      );
      rLower.position.y = -0.12;
      const rifleBody = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.11, 0.18, 0.58, 0.015, 0.02)),
        darkSteelMat,
      );
      rifleBody.position.set(-0.05, -0.1, 0.24);
      const rifleBarrel = new THREE.Mesh(
        this.trackGeo(createDetailedBarrelGeo(0.46, 0.038, 1, true, 10)),
        trimMat,
      );
      rifleBarrel.position.set(-0.05, -0.08, 0.48);
      muzzlePoint.position.set(-0.05, -0.08, 0.96);
      rightForearm.add(rLower, rifleBody, rifleBarrel, muzzlePoint);
      rightArm.add(rPauldron, rUpper, rightForearm);
      torsoGroup.add(rightArm);
    } else if (typeId === 'stalker') {
      // Phantom Stalker: Digitigrade Legs, Forward-Hunched Phase Assassin, Spine Blades & Plasma Wrist Sabers
      const pelvis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.44, 0.2, 0.3, 0.02, 0.03)),
        darkJointMat,
      );
      pelvis.position.y = 0.74;
      bodyGroup.add(pelvis);

      const legL = this.createArticulatedMechLeg(0.75, 0.15, primaryMat, armorMat, trimMat, darkJointMat);
      leftLeg = legL.leg;
      leftKnee = legL.knee;
      leftLeg.position.set(-0.18, 0.74, 0);

      const legR = this.createArticulatedMechLeg(0.75, 0.15, primaryMat, armorMat, trimMat, darkJointMat);
      rightLeg = legR.leg;
      rightKnee = legR.knee;
      rightLeg.position.set(0.18, 0.74, 0);
      bodyGroup.add(leftLeg, rightLeg);

      torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.82;
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(
        this.trackGeo(createMechTorsoGeo(0.66, 0.68, 0.38)),
        primaryMat,
      );
      torso.position.y = 0.3;
      torso.castShadow = true;
      torsoGroup.add(torso);

      // Phase Cloak Spine Fins & Energy Core
      const finGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.1, 0],
            [0.08, 0],
            [-0.24, 0.52],
            [-0.32, 0.42],
          ],
          0.04,
          0.005,
          0.005,
        ),
      );
      for (const sx of [-0.14, 0.14]) {
        const fin = new THREE.Mesh(finGeo, trimMat);
        fin.position.set(sx, 0.54, -0.18);
        torsoGroup.add(fin);
      }

      headGroup = new THREE.Group();
      headGroup.position.y = 0.84;
      torsoGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [-0.15, -0.14],
              [0.14, -0.14],
              [0.24, 0.02],
              [0.04, 0.2],
              [-0.2, 0.14],
            ],
            0.28,
            0.02,
            0.02,
          ),
        ),
        armorMat,
      );
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.24, 0.075, 0.14, 0.008, 0.01)),
        visorMat,
      );
      visorMesh.position.set(0, 0, 0.18);
      headGroup.add(visorMesh);

      const bladeGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [0, -0.03],
            [0.58, 0],
            [0.7, 0.05],
            [0.06, 0.07],
          ],
          0.026,
          0.004,
          0.004,
        ),
      );

      leftArm = new THREE.Group();
      leftArm.position.set(-0.4, 0.56, 0);
      const lArmMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.14, 0.28, 0.16, 0.02, 0.02)),
        armorMat,
      );
      lArmMesh.position.y = -0.14;
      leftForearm = new THREE.Group();
      leftForearm.position.y = -0.26;
      const lForeMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.13, 0.26, 0.15, 0.015, 0.02)),
        primaryMat,
      );
      lForeMesh.position.y = -0.12;
      const bladeL = new THREE.Mesh(bladeGeo, visorMat);
      bladeL.position.set(-0.04, -0.16, 0.1);
      leftForearm.add(lForeMesh, bladeL);
      leftArm.add(lArmMesh, leftForearm);
      torsoGroup.add(leftArm);

      rightArm = new THREE.Group();
      rightArm.position.set(0.4, 0.56, 0);
      const rArmMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.14, 0.28, 0.16, 0.02, 0.02)),
        armorMat,
      );
      rArmMesh.position.y = -0.14;
      rightForearm = new THREE.Group();
      rightForearm.position.y = -0.26;
      const rForeMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.13, 0.26, 0.15, 0.015, 0.02)),
        primaryMat,
      );
      rForeMesh.position.y = -0.12;
      const bladeR = new THREE.Mesh(bladeGeo, visorMat);
      bladeR.position.set(0.04, -0.16, 0.1);
      muzzlePoint.position.set(0.04, -0.12, 0.65);
      rightForearm.add(rForeMesh, bladeR, muzzlePoint);
      rightArm.add(rArmMesh, rightForearm);
      torsoGroup.add(rightArm);
    } else if (typeId === 'breacher') {
      // Riot Breacher: Heavy Hex Energy Shield + Articulated Knees + Shoulder Strobe + Scatter Cannon
      const pelvis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.72, 0.24, 0.42, 0.03, 0.05)),
        darkJointMat,
      );
      pelvis.position.y = 0.78;
      bodyGroup.add(pelvis);

      const legL = this.createArticulatedMechLeg(0.78, 0.24, primaryMat, armorMat, trimMat, darkJointMat);
      leftLeg = legL.leg;
      leftKnee = legL.knee;
      leftLeg.position.set(-0.24, 0.78, 0);

      const legR = this.createArticulatedMechLeg(0.78, 0.24, primaryMat, armorMat, trimMat, darkJointMat);
      rightLeg = legR.leg;
      rightKnee = legR.knee;
      rightLeg.position.set(0.24, 0.78, 0);
      bodyGroup.add(leftLeg, rightLeg);

      torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.9;
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(
        this.trackGeo(createMechTorsoGeo(0.98, 0.84, 0.56)),
        armorMat,
      );
      torso.position.y = 0.34;
      torso.castShadow = true;
      torsoGroup.add(torso);

      const heavyPack = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.7, 0.62, 0.34, 0.03, 0.05)),
        primaryMat,
      );
      heavyPack.position.set(0, 0.38, -0.36);
      torsoGroup.add(heavyPack);

      headGroup = new THREE.Group();
      headGroup.position.y = 0.94;
      torsoGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.4, 0.34, 0.4, 0.04, 0.08)),
        primaryMat,
      );
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.32, 0.1, 0.12, 0.01, 0.02)),
        visorMat,
      );
      visorMesh.position.set(0, 0, 0.18);
      headGroup.add(visorMesh);

      // Left Shield Arm + Hexagonal Energy Riot Shield
      leftArm = new THREE.Group();
      leftArm.position.set(-0.56, 0.58, 0.1);
      const lPauldron = new THREE.Mesh(this.trackGeo(createShoulderPauldronGeo(0.95)), armorMat);
      leftArm.add(lPauldron);

      const shieldMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.15,
        metalness: 0.25,
        transparent: true,
        opacity: 0.56,
      });
      shieldMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(1.06, 1.56, 0.06, 0.01, 0.14)),
        shieldMat,
      );
      shieldMesh.position.set(0.22, -0.3, 0.46);

      const hexFrame = new THREE.Mesh(
        this.trackGeo(createHexFrameGeo(1.18, 1.68, 0.11, 0.1)),
        trimMat,
      );
      shieldMesh.add(hexFrame);

      const viewportSlot = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.55, 0.12, 0.11, 0.01, 0.02)),
        visorMat,
      );
      viewportSlot.position.y = 0.44;
      shieldMesh.add(viewportSlot);

      leftArm.add(shieldMesh);
      torsoGroup.add(leftArm);

      const rightWep = this.createWeaponArm(0.58, 0.58, 0.74, armorMat, darkJointMat, visorMat);
      rightArm = rightWep.arm;
      rightForearm = rightWep.forearm;
      torsoGroup.add(rightArm);
      muzzlePoint.position.set(0, 0, 0.85);
      rightForearm.add(muzzlePoint);
    } else if (typeId === 'sniper') {
      // Specter Rail Sniper: Articulated Knees (crouches on laser lock!), Recon Hood, Twin-Rail Accelerator
      const pelvis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.5, 0.2, 0.34, 0.02, 0.03)),
        darkJointMat,
      );
      pelvis.position.y = 0.76;
      bodyGroup.add(pelvis);

      const legL = this.createArticulatedMechLeg(0.76, 0.16, primaryMat, armorMat, trimMat, darkJointMat);
      leftLeg = legL.leg;
      leftKnee = legL.knee;
      leftLeg.position.set(-0.18, 0.76, 0);

      const legR = this.createArticulatedMechLeg(0.76, 0.16, primaryMat, armorMat, trimMat, darkJointMat);
      rightLeg = legR.leg;
      rightKnee = legR.knee;
      rightLeg.position.set(0.18, 0.76, 0);
      bodyGroup.add(leftLeg, rightLeg);

      torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.86;
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(
        this.trackGeo(createMechTorsoGeo(0.68, 0.74, 0.4)),
        primaryMat,
      );
      torso.position.y = 0.32;
      torso.castShadow = true;
      torsoGroup.add(torso);

      const reconMast = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.015, 0.025, 0.58, 6)),
        trimMat,
      );
      reconMast.position.set(0.22, 0.82, -0.2);
      torsoGroup.add(reconMast);

      headGroup = new THREE.Group();
      headGroup.position.y = 0.9;
      torsoGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(
          createSideSilhouetteGeo(
            [
              [-0.22, -0.15],
              [0.16, -0.15],
              [0.24, 0.05],
              [0.08, 0.22],
              [-0.24, 0.18],
            ],
            0.34,
            0.03,
            0.03,
          ),
        ),
        armorMat,
      );
      headGroup.add(headMesh);

      const scopeEye = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 10)),
        trimMat,
      );
      scopeEye.rotation.x = Math.PI / 2;
      scopeEye.position.set(0.08, 0.02, 0.22);
      headGroup.add(scopeEye);

      visorMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.068, 10, 8)),
        visorMat,
      );
      visorMesh.position.set(0.08, 0.02, 0.29);
      headGroup.add(visorMesh);

      leftArm = new THREE.Group();
      leftArm.position.set(-0.42, 0.58, 0);
      const lArm = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.14, 0.44, 0.16, 0.02, 0.02)),
        armorMat,
      );
      lArm.position.y = -0.2;
      leftArm.add(lArm);
      torsoGroup.add(leftArm);

      rightArm = new THREE.Group();
      rightArm.position.set(0.42, 0.58, 0);
      const rArm = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.16, 0.36, 0.18, 0.02, 0.02)),
        armorMat,
      );
      rArm.position.y = -0.18;
      rightForearm = new THREE.Group();
      rightForearm.position.set(-0.08, -0.28, 0.12);

      const railBody = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.12, 0.16, 0.88, 0.015, 0.02)),
        darkSteelMat,
      );
      railBody.position.z = 0.24;
      const railTop = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.06, 0.04, 0.9, 0.008, 0.01)),
        trimMat,
      );
      railTop.position.set(0, 0.08, 0.58);
      const railBot = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.06, 0.04, 0.9, 0.008, 0.01)),
        trimMat,
      );
      railBot.position.set(0, -0.04, 0.58);
      const plasmaCore = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.035, 0.05, 0.84)),
        visorMat,
      );
      plasmaCore.position.set(0, 0.02, 0.58);
      muzzlePoint.position.set(0, 0.02, 1.05);
      rightForearm.add(railBody, railTop, railBot, plasmaCore, muzzlePoint);
      rightArm.add(rArm, rightForearm);
      torsoGroup.add(rightArm);
    } else if (typeId === 'heavy') {
      // Aegis Juggernaut: Broad-Shouldered Mech, Spinning Chest Core, Twin Exhaust Stacks, 6-Barrel Gatling + Articulated Knees
      const pelvis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.84, 0.28, 0.52, 0.03, 0.05)),
        darkJointMat,
      );
      pelvis.position.y = 0.9;
      bodyGroup.add(pelvis);

      const legL = this.createArticulatedMechLeg(0.9, 0.3, primaryMat, armorMat, trimMat, darkJointMat);
      leftLeg = legL.leg;
      leftKnee = legL.knee;
      leftLeg.position.set(-0.34, 0.9, 0);

      const legR = this.createArticulatedMechLeg(0.9, 0.3, primaryMat, armorMat, trimMat, darkJointMat);
      rightLeg = legR.leg;
      rightKnee = legR.knee;
      rightLeg.position.set(0.34, 0.9, 0);
      bodyGroup.add(leftLeg, rightLeg);

      torsoGroup = new THREE.Group();
      torsoGroup.position.y = 1.04;
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(
        this.trackGeo(createMechTorsoGeo(1.18, 1.05, 0.72)),
        armorMat,
      );
      torso.position.y = 0.38;
      torso.castShadow = true;
      torsoGroup.add(torso);

      const chestCore = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8)),
        visorMat,
      );
      chestCore.rotation.x = Math.PI / 2;
      chestCore.position.set(0, 0.44, 0.38);
      torsoGroup.add(chestCore);

      for (const sx of [-0.36, 0.36]) {
        const stack = new THREE.Mesh(
          this.trackGeo(createLatheGeo([[0.09, 0], [0.1, 0.45], [0.13, 0.52]], 10, 'y')),
          darkSteelMat,
        );
        stack.position.set(sx, 0.78, -0.28);
        torsoGroup.add(stack);
      }

      headGroup = new THREE.Group();
      headGroup.position.y = 1.04;
      torsoGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.46, 0.34, 0.44, 0.04, 0.08)),
        primaryMat,
      );
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.38, 0.11, 0.14, 0.01, 0.02)),
        visorMat,
      );
      visorMesh.position.set(0, 0, 0.2);
      headGroup.add(visorMesh);

      leftArm = new THREE.Group();
      leftArm.position.set(-0.74, 0.68, 0);
      const lPauldron = new THREE.Mesh(this.trackGeo(createShoulderPauldronGeo(1.15)), armorMat);
      const lArmMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.32, 0.72, 0.34, 0.03, 0.04)),
        primaryMat,
      );
      lArmMesh.position.y = -0.34;
      leftArm.add(lPauldron, lArmMesh);
      torsoGroup.add(leftArm);

      const rightWep = this.createWeaponArm(
        0.74,
        0.68,
        0.92,
        armorMat,
        darkJointMat,
        visorMat,
        true,
      );
      rightArm = rightWep.arm;
      rightForearm = rightWep.forearm;
      rotaryBarrelA = rightWep.rotary;
      const ammoFeed = new THREE.Mesh(
        this.trackGeo(
          createCableGeo(
            [
              [-0.14, 0.04, -0.26],
              [-0.22, -0.2, -0.14],
              [-0.1, -0.36, 0.15],
            ],
            0.055,
            10,
            6,
          ),
        ),
        this.sharedTrimMat,
      );
      rightArm.add(ammoFeed);
      torsoGroup.add(rightArm);

      muzzlePoint.position.set(0, 0, 1.25);
      rightForearm.add(muzzlePoint);
    } else if (typeId === 'artillery') {
      // Bastion Siege Walker: Articulated 4-Leg Spider Chassis + Swivel Turret + Elevating Twin Mortars + Rotating Radar
      const baseRing = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0, 0],
              [0.92, 0],
              [0.98, 0.22],
              [0.72, 0.42],
              [0, 0.42],
            ],
            14,
            'y',
          ),
        ),
        darkJointMat,
      );
      baseRing.position.y = 0.76;
      bodyGroup.add(baseRing);

      const fl = this.createSpiderLeg(-0.56, 0.88, 0.52, -Math.PI * 0.25, primaryMat, armorMat, darkJointMat);
      leftLeg = fl.leg;
      leftKnee = fl.knee;
      const fr = this.createSpiderLeg(0.56, 0.88, 0.52, Math.PI * 0.25, primaryMat, armorMat, darkJointMat);
      rightLeg = fr.leg;
      rightKnee = fr.knee;
      const rl = this.createSpiderLeg(-0.56, 0.88, -0.52, -Math.PI * 0.75, primaryMat, armorMat, darkJointMat);
      rearLeftLeg = rl.leg;
      rearLeftKnee = rl.knee;
      const rr = this.createSpiderLeg(0.56, 0.88, -0.52, Math.PI * 0.75, primaryMat, armorMat, darkJointMat);
      rearRightLeg = rr.leg;
      rearRightKnee = rr.knee;
      bodyGroup.add(leftLeg, rightLeg, rearLeftLeg, rearRightLeg);

      turretGroup = new THREE.Group();
      turretGroup.position.set(0, 1.24, 0);
      bodyGroup.add(turretGroup);

      const turretHull = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(1.12, 0.58, 1.26, 0.05, 0.12)),
        armorMat,
      );
      turretHull.castShadow = true;
      turretGroup.add(turretHull);

      radarDish = new THREE.Group();
      radarDish.position.set(-0.4, 0.42, -0.22);
      const dish = new THREE.Mesh(
        this.trackGeo(
          createLatheGeo(
            [
              [0.02, 0],
              [0.24, 0.05],
              [0.34, 0.16],
              [0.32, 0.18],
            ],
            12,
            'y',
          ),
        ),
        trimMat,
      );
      dish.rotation.x = Math.PI * 0.35;
      radarDish.add(dish);
      turretGroup.add(radarDish);

      headGroup = new THREE.Group();
      headGroup.position.set(0, 0.34, 0.42);
      turretGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.5, 0.34, 0.44, 0.03, 0.06)),
        primaryMat,
      );
      headGroup.add(headMesh);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.42, 0.13, 0.12, 0.01, 0.02)),
        visorMat,
      );
      visorMesh.position.set(0, 0, 0.2);
      headGroup.add(visorMesh);

      // Elevating Twin Mortar Pod
      mortarPod = new THREE.Group();
      mortarPod.position.set(0, 0.14, 0.05);
      turretGroup.add(mortarPod);

      const mortarGeo = this.trackGeo(
        createLatheGeo(
          [
            [0.19, 0],
            [0.2, 0.35],
            [0.16, 0.4],
            [0.16, 0.92],
            [0.21, 0.98],
            [0.21, 1.12],
            [0.12, 1.12],
          ],
          14,
          'z',
        ),
      );
      for (const sx of [-0.44, 0.44]) {
        const mortar = new THREE.Mesh(mortarGeo, darkSteelMat);
        mortar.position.set(sx, 0, 0);
        mortar.rotation.x = -0.35;
        mortarPod.add(mortar);

        const glowCollar = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.18, 0.035, 6, 12)),
          visorMat,
        );
        glowCollar.position.set(sx, 0.34, 0.85);
        glowCollar.rotation.x = -0.35;
        mortarPod.add(glowCollar);
      }

      muzzlePoint.position.set(0, 0.42, 1.08);
      mortarPod.add(muzzlePoint);
    } else {
      // Boss: Overseer Warden Dreadnought — Towering Articulated Colossus + Rotating Reactor Ring + Twin 6-Barrel Gatlings
      const pelvis = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(1.18, 0.36, 0.72, 0.04, 0.08)),
        darkJointMat,
      );
      pelvis.position.y = 1.26;
      bodyGroup.add(pelvis);

      const legL = this.createArticulatedMechLeg(1.26, 0.42, primaryMat, armorMat, trimMat, darkJointMat);
      leftLeg = legL.leg;
      leftKnee = legL.knee;
      leftLeg.position.set(-0.48, 1.26, 0);

      const legR = this.createArticulatedMechLeg(1.26, 0.42, primaryMat, armorMat, trimMat, darkJointMat);
      rightLeg = legR.leg;
      rightKnee = legR.knee;
      rightLeg.position.set(0.48, 1.26, 0);
      bodyGroup.add(leftLeg, rightLeg);

      torsoGroup = new THREE.Group();
      torsoGroup.position.y = 1.44;
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(
        this.trackGeo(createMechTorsoGeo(1.75, 1.48, 1.05)),
        armorMat,
      );
      torso.position.y = 0.58;
      torso.castShadow = true;
      torsoGroup.add(torso);

      reactorCore = new THREE.Group();
      reactorCore.position.set(0, 0.64, 0.56);
      const coreMesh = new THREE.Mesh(
        this.trackGeo(new THREE.OctahedronGeometry(0.32, 1)),
        visorMat,
      );
      const coreBezel = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.38, 0.06, 8, 18)),
        trimMat,
      );
      reactorCore.add(coreMesh, coreBezel);
      torsoGroup.add(reactorCore);

      const podGeo = this.trackGeo(createBeveledBoxGeo(0.56, 0.42, 0.64, 0.04, 0.06));
      for (const sx of [-0.88, 0.88]) {
        const pod = new THREE.Mesh(podGeo, primaryMat);
        pod.position.set(sx, 1.4, -0.08);
        torsoGroup.add(pod);

        const tips = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.08)),
          visorMat,
        );
        tips.position.set(sx, 1.4, 0.24);
        torsoGroup.add(tips);
      }

      headGroup = new THREE.Group();
      headGroup.position.y = 1.6;
      torsoGroup.add(headGroup);

      headMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.64, 0.5, 0.6, 0.05, 0.1)),
        primaryMat,
      );
      headGroup.add(headMesh);

      const hornGeo = this.trackGeo(
        createSideSilhouetteGeo(
          [
            [-0.1, 0],
            [0.14, 0],
            [0.02, 0.42],
            [-0.16, 0.36],
          ],
          0.08,
          0.01,
          0.01,
        ),
      );
      const hornL = new THREE.Mesh(hornGeo, trimMat);
      hornL.position.set(-0.34, 0.12, 0.08);
      hornL.rotation.z = 0.25;
      const hornR = new THREE.Mesh(hornGeo, trimMat);
      hornR.position.set(0.34, 0.12, 0.08);
      hornR.rotation.z = -0.25;
      headGroup.add(hornL, hornR);

      visorMesh = new THREE.Mesh(
        this.trackGeo(createBeveledBoxGeo(0.52, 0.16, 0.16, 0.01, 0.02)),
        visorMat,
      );
      visorMesh.position.set(0, 0, 0.28);
      headGroup.add(visorMesh);

      const leftWep = this.createWeaponArm(
        -1.12,
        1.0,
        1.24,
        armorMat,
        darkJointMat,
        visorMat,
        true,
      );
      leftArm = leftWep.arm;
      leftForearm = leftWep.forearm;
      rotaryBarrelB = leftWep.rotary;

      const rightWep = this.createWeaponArm(
        1.12,
        1.0,
        1.24,
        armorMat,
        darkJointMat,
        visorMat,
        true,
      );
      rightArm = rightWep.arm;
      rightForearm = rightWep.forearm;
      rotaryBarrelA = rightWep.rotary;

      torsoGroup.add(leftArm, rightArm);

      muzzlePoint.position.set(0, 0, 1.56);
      rightForearm.add(muzzlePoint);
    }

    if (rightArm) {
      baseRightArmRotX = rightArm.rotation.x;
    }
    if (leftArm) {
      baseLeftArmRotX = leftArm.rotation.x;
    }

    root.scale.setScalar(0.05);

    return {
      root,
      bodyGroup,
      torsoGroup,
      headGroup,
      headMesh,
      visorMesh,
      leftArm,
      rightArm,
      leftForearm,
      rightForearm,
      leftLeg,
      rightLeg,
      leftKnee,
      rightKnee,
      rearLeftLeg,
      rearRightLeg,
      rearLeftKnee,
      rearRightKnee,
      turretGroup,
      mortarPod,
      shieldMesh,
      nacelleL,
      nacelleR,
      rotorA,
      rotorB,
      rotaryBarrelA,
      rotaryBarrelB,
      radarDish,
      reactorCore,
      thrusterPlumes,
      muzzlePoint,
      contactShadow,
      flashableMaterials,
      originalEmissives,
      baseRightArmRotX,
      baseLeftArmRotX,
      spawnAnim: 0,
    };
  }

  public animateRig(
    rig: EnemyModelRig,
    typeId: EnemyTypeId,
    dt: number,
    elapsed: number,
    speed: number,
    hitFlashTimer: number,
    empSlowTimer: number,
    fireRecoilTimer: number,
    isDead: boolean,
    deathTimer: number,
    deathTiltSign: number,
    hints?: EnemyAnimHints,
  ): void {
    const spec = ENEMY_ARCHETYPES[typeId];
    const telegraphRatio = hints?.telegraphRatio ?? 0;
    const strafeVel = hints?.strafeVel ?? 0;
    const isCharging = Boolean(hints?.isCharging);

    // Smooth spawn deploy curve (0 -> 1 over ~0.3s)
    if (rig.spawnAnim < 1) {
      rig.spawnAnim = Math.min(1, rig.spawnAnim + dt * 3.5);
      const s = 1 - Math.pow(1 - rig.spawnAnim, 3);
      rig.root.scale.setScalar(0.05 + 0.95 * s);
    }

    const flashing = hitFlashTimer > 0;
    const empActive = empSlowTimer > 0;

    for (let i = 0; i < rig.flashableMaterials.length; i++) {
      const mat = rig.flashableMaterials[i];
      if (flashing) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.95;
      } else if (empActive) {
        mat.emissive.setHex(0x06b6d4);
        mat.emissiveIntensity = 0.45 + Math.sin(elapsed * 18) * 0.2;
      } else if (telegraphRatio > 0.05) {
        mat.emissive.setHex(spec.visorColor);
        mat.emissiveIntensity = telegraphRatio * 0.45;
      } else {
        mat.emissive.setHex(rig.originalEmissives[i]);
        mat.emissiveIntensity = 0;
      }
      if (typeId === 'stalker') {
        mat.opacity = flashing || empActive ? 0.95 : 0.66 + Math.sin(elapsed * 5) * 0.12;
      }
    }

    if (isDead) {
      const fall = Math.min(1, deathTimer * 3.2);
      const ease = 1 - Math.pow(1 - fall, 2);
      rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(0, -Math.PI / 2, ease);
      rig.bodyGroup.rotation.z = THREE.MathUtils.lerp(0, deathTiltSign * 0.4, ease);
      rig.bodyGroup.position.y = THREE.MathUtils.lerp(
        spec.isFlying ? spec.hoverAltitude : 0,
        0.26,
        ease,
      );
      if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.85, ease);
      if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.65, ease);
      if (rig.torsoGroup) rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.35, ease);
      if (rig.rotorA) rig.rotorA.rotation.y += dt * Math.max(0, 20 * (1 - fall));
      if (rig.rotorB) rig.rotorB.rotation.y -= dt * Math.max(0, 20 * (1 - fall));
      for (let i = 0; i < rig.thrusterPlumes.length; i++) {
        rig.thrusterPlumes[i].scale.setScalar(Math.max(0.01, 1 - fall));
      }
      (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.45 * (1 - fall),
      );
      return;
    }

    // Pulse thruster plumes & rotate reactor cores / gatlings / radar
    for (let i = 0; i < rig.thrusterPlumes.length; i++) {
      const pulse = 0.85 + Math.sin(elapsed * 28 + i * 1.5) * 0.24;
      rig.thrusterPlumes[i].scale.set(1, pulse, 1);
    }

    const spinRate =
      fireRecoilTimer > 0 || telegraphRatio > 0.2 ? 26 : empActive ? 2.5 : 7.5;
    if (rig.rotaryBarrelA) rig.rotaryBarrelA.rotation.z += dt * spinRate;
    if (rig.rotaryBarrelB) rig.rotaryBarrelB.rotation.z -= dt * spinRate;
    if (rig.radarDish) rig.radarDish.rotation.y += dt * (empActive ? 0.6 : telegraphRatio > 0 ? 5.5 : 2.3);
    if (rig.reactorCore) {
      rig.reactorCore.rotation.z += dt * (telegraphRatio > 0 ? 5.0 : 1.8);
      rig.reactorCore.rotation.y += dt * 1.2;
    }

    // Tactile hit-flinch & firing kick waves
    const hitFlinch = flashing ? Math.sin((hitFlashTimer / 0.085) * Math.PI) * 0.16 : 0;
    const recoilKick =
      fireRecoilTimer > 0 ? Math.sin((fireRecoilTimer / 0.16) * Math.PI) * 0.3 : 0;

    // Head scanning & telegraph focus animation
    if (rig.headGroup) {
      const scanYaw = telegraphRatio > 0 ? 0 : Math.sin(elapsed * 1.9) * 0.14;
      const headPitch = -hitFlinch * 1.15 + recoilKick * 0.15;
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, scanYaw, 10, dt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, headPitch, 16, dt);
    }

    // Weapon arm / forearm kick & telegraph raise
    if (rig.rightArm) {
      const telLift = telegraphRatio > 0 && typeId === 'warden' ? -telegraphRatio * 0.22 : 0;
      rig.rightArm.rotation.x = rig.baseRightArmRotX - recoilKick * 0.65 + telLift;
    }
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x = -recoilKick * 0.5;
      rig.rightForearm.position.z =
        (typeId === 'sniper' ? 0.12 : 0) - recoilKick * 0.14;
    }
    if (typeId === 'warden' && rig.leftArm) {
      rig.leftArm.rotation.x = rig.baseLeftArmRotX - recoilKick * 0.6 - telegraphRatio * 0.22;
    }

    // Aerial Droid Animations (tilt nacelles, banking roll into strafes, hover breathing)
    if (spec.isFlying) {
      const bobAmp = typeId === 'gunship' ? 0.14 : 0.22;
      const bobFreq = empActive ? 1.5 : typeId === 'interceptor' ? 4.4 : 3.2;
      rig.bodyGroup.position.y = spec.hoverAltitude + Math.sin(elapsed * bobFreq) * bobAmp;

      const bankTarget =
        THREE.MathUtils.clamp(-strafeVel * 0.045, -0.36, 0.36) +
        Math.sin(elapsed * (typeId === 'interceptor' ? 3.6 : 2.1)) *
          (typeId === 'interceptor' ? 0.14 : 0.06) +
        (empActive ? Math.sin(elapsed * 24) * 0.06 : 0);
      rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, bankTarget, 9, dt);

      const pitchTarget = Math.min(0.24, speed * 0.022) - hitFlinch * 0.9;
      rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, pitchTarget, 10, dt);

      const nacelleTilt = Math.min(0.42, speed * 0.04) - hitFlinch * 0.25;
      if (rig.nacelleL) {
        rig.nacelleL.rotation.x = THREE.MathUtils.damp(rig.nacelleL.rotation.x, nacelleTilt, 10, dt);
      }
      if (rig.nacelleR) {
        rig.nacelleR.rotation.x = THREE.MathUtils.damp(rig.nacelleR.rotation.x, nacelleTilt, 10, dt);
      }
      if (rig.turretGroup) {
        rig.turretGroup.rotation.x = -recoilKick * 0.35;
      }

      const rotorRate = empActive ? 10 : typeId === 'gunship' ? 24 : 32;
      if (rig.rotorA) rig.rotorA.rotation.y += dt * rotorRate;
      if (rig.rotorB) rig.rotorB.rotation.y -= dt * rotorRate;
      return;
    }

    // Quadruped Siege Walker Animation (Diagonal spider leg stepping + Mortar Elevation + Turret Recoil)
    if (typeId === 'artillery') {
      if (rig.turretGroup) {
        rig.turretGroup.position.y = 1.24 - recoilKick * 0.18;
        rig.turretGroup.rotation.x = -recoilKick * 0.22 - hitFlinch * 0.45;
      }
      if (rig.mortarPod) {
        const mortarElev = -telegraphRatio * 0.38 + recoilKick * 0.28;
        rig.mortarPod.rotation.x = THREE.MathUtils.damp(rig.mortarPod.rotation.x, mortarElev, 12, dt);
      }
      if (rig.leftLeg && rig.rightLeg && rig.rearLeftLeg && rig.rearRightLeg) {
        if (speed > 0.25) {
          const gaitFreq = empActive ? 3.5 : 7.2;
          const phaseA = Math.sin(elapsed * gaitFreq);
          const phaseB = -phaseA;
          // Diagonal gait pairs (FL + RR move opposite FR + RL) with knee lift!
          rig.leftLeg.rotation.z = phaseA * 0.26;
          rig.rearRightLeg.rotation.z = phaseA * 0.26;
          rig.rightLeg.rotation.z = phaseB * 0.26;
          rig.rearLeftLeg.rotation.z = phaseB * 0.26;

          if (rig.leftKnee) rig.leftKnee.rotation.z = Math.max(0, phaseA) * 0.22;
          if (rig.rearRightKnee) rig.rearRightKnee.rotation.z = Math.max(0, phaseA) * 0.22;
          if (rig.rightKnee) rig.rightKnee.rotation.z = Math.max(0, phaseB) * 0.22;
          if (rig.rearLeftKnee) rig.rearLeftKnee.rotation.z = Math.max(0, phaseB) * 0.22;

          rig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * gaitFreq)) * 0.06;
        } else {
          rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 10, dt);
          rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 10, dt);
          rig.rearLeftLeg.rotation.z = THREE.MathUtils.damp(rig.rearLeftLeg.rotation.z, 0, 10, dt);
          rig.rearRightLeg.rotation.z = THREE.MathUtils.damp(rig.rearRightLeg.rotation.z, 0, 10, dt);
          if (rig.leftKnee) rig.leftKnee.rotation.z = THREE.MathUtils.damp(rig.leftKnee.rotation.z, 0, 10, dt);
          if (rig.rightKnee) rig.rightKnee.rotation.z = THREE.MathUtils.damp(rig.rightKnee.rotation.z, 0, 10, dt);
          if (rig.rearLeftKnee) rig.rearLeftKnee.rotation.z = THREE.MathUtils.damp(rig.rearLeftKnee.rotation.z, 0, 10, dt);
          if (rig.rearRightKnee) rig.rearRightKnee.rotation.z = THREE.MathUtils.damp(rig.rearRightKnee.rotation.z, 0, 10, dt);
          rig.bodyGroup.position.y = Math.sin(elapsed * 2.0) * 0.025;
        }
      }
      return;
    }

    // Articulated Bipedal Combat Droids (Trooper, Stalker, Breacher, Sniper, Heavy, Warden)
    if (rig.leftLeg && rig.rightLeg) {
      const isSniperAiming = typeId === 'sniper' && telegraphRatio > 0.05;

      if (isSniperAiming) {
        // Sniper drops into a steady kneeling combat brace while locking target laser
        const kneel = telegraphRatio;
        rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, -0.22 * kneel, 10, dt);
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.42 * kneel, 10, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.35 * kneel, 10, dt);
        if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.72 * kneel, 10, dt);
        if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.45 * kneel, 10, dt);
        if (rig.torsoGroup) {
          rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, 0.14 * kneel - hitFlinch, 12, dt);
          rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rig.torsoGroup.rotation.y, 0, 12, dt);
        }
      } else if (speed > 0.35) {
        const strideFreq = empActive
          ? 5.2
          : typeId === 'stalker'
            ? 14.0
            : typeId === 'warden' || typeId === 'heavy'
              ? 7.2
              : 9.8;
        const phase = elapsed * strideFreq;
        const amp = typeId === 'stalker' ? 0.68 : typeId === 'heavy' || typeId === 'warden' ? 0.42 : 0.52;
        const stride = Math.sin(phase) * amp;

        rig.leftLeg.rotation.x = stride;
        rig.rightLeg.rotation.x = -stride;

        // Articulated Knee Bend on forward swing recovery!
        if (rig.leftKnee) {
          rig.leftKnee.rotation.x = Math.max(0, Math.cos(phase)) * (amp * 0.95);
        }
        if (rig.rightKnee) {
          rig.rightKnee.rotation.x = Math.max(0, -Math.cos(phase)) * (amp * 0.95);
        }

        // Counter-rotating torso twist & sprint lean
        if (rig.torsoGroup) {
          const lean = typeId === 'stalker' ? 0.2 : isCharging ? 0.12 : 0.05;
          rig.torsoGroup.rotation.x = lean - hitFlinch - recoilKick * 0.12;
          rig.torsoGroup.rotation.y = -Math.sin(phase) * (typeId === 'stalker' ? 0.16 : 0.08);
          rig.torsoGroup.rotation.z = THREE.MathUtils.clamp(-strafeVel * 0.018, -0.1, 0.1);
        }

        // Dynamic arm swing / shield brace
        if (rig.leftArm && typeId !== 'warden') {
          if (typeId === 'breacher') {
            // Breacher raises & angles shield across centerline while charging
            rig.leftArm.rotation.x = isCharging ? -0.18 : 0;
            rig.leftArm.rotation.y = isCharging ? 0.24 : 0.08;
          } else {
            const armAmp = typeId === 'stalker' ? 0.95 : typeId === 'trooper' ? 0.28 : 0.55;
            rig.leftArm.rotation.x = rig.baseLeftArmRotX - stride * armAmp;
          }
        }
        if (typeId === 'stalker' && rig.rightArm) {
          rig.rightArm.rotation.x = rig.baseRightArmRotX + stride * 0.85 - recoilKick;
        }

        const bobAmp = typeId === 'heavy' || typeId === 'warden' ? 0.065 : 0.085;
        rig.bodyGroup.position.y = Math.abs(Math.cos(phase)) * bobAmp;
        rig.bodyGroup.rotation.x = -hitFlinch * 0.4;
      } else {
        // Alert Idle Combat Breathing & Stance Sway
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
        if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.06, 10, dt);
        if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.06, 10, dt);

        if (rig.leftArm && typeId !== 'warden') {
          const idleArm = typeId === 'breacher' ? -0.06 : Math.sin(elapsed * 2.1) * 0.05;
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, idleArm, 10, dt);
          if (typeId === 'breacher') {
            rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, 0.14, 10, dt);
          }
        }
        if (rig.torsoGroup) {
          rig.torsoGroup.rotation.x = THREE.MathUtils.damp(
            rig.torsoGroup.rotation.x,
            Math.sin(elapsed * 2.4) * 0.03 - hitFlinch - recoilKick * 0.15,
            14,
            dt,
          );
          rig.torsoGroup.rotation.y = THREE.MathUtils.damp(
            rig.torsoGroup.rotation.y,
            Math.sin(elapsed * 1.4) * 0.05,
            8,
            dt,
          );
          rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, 0, 10, dt);
        }
        rig.bodyGroup.position.y = Math.sin(elapsed * 2.4) * 0.025;
        rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
          rig.bodyGroup.rotation.x,
          -hitFlinch * 0.5,
          14,
          dt,
        );
      }
    }
  }

  public disposeRig(rig: EnemyModelRig): void {
    rig.flashableMaterials.forEach((m) => m.dispose());
    (rig.contactShadow.material as THREE.Material).dispose();
    if (rig.shieldMesh) {
      (rig.shieldMesh.material as THREE.Material).dispose();
      rig.shieldMesh.children.forEach((ch) => {
        if (
          ch instanceof THREE.Mesh &&
          ch.material !== this.sharedTrimMat &&
          !this.sharedVisorMats.has((ch.material as THREE.MeshBasicMaterial).color?.getHex?.())
        ) {
          (ch.material as THREE.Material).dispose();
        }
      });
    }
  }

  public dispose(): void {
    this.sharedGeometries.forEach((g) => g.dispose());
    this.sharedGeometries = [];
    this.sharedTrimMat.dispose();
    this.sharedJointMat.dispose();
    this.sharedDarkSteelMat.dispose();
    this.sharedVisorMats.forEach((m) => m.dispose());
    this.sharedVisorMats.clear();
    this.sharedPlumeMats.forEach((m) => m.dispose());
    this.sharedPlumeMats.clear();
  }
}
