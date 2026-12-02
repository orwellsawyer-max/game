import * as THREE from 'three';
import { GRENADES } from '../data/weapons';
import { EnemyEntity } from '../core/EnemyAI';
import { CollisionSystem } from './CollisionSystem';
import { ColliderMaterialType, GrenadeDefinition, GrenadeId } from '../types';
import {
  createBeveledBoxGeo,
  createCableGeo,
  createLatheGeo,
  mergeGeos,
} from '../graphics/GeometryKit';

export type GrenadeOwner = 'player' | 'rival' | 'ally' | 'enemy';

export interface ActiveThrownGrenade {
  id: number;
  kind: GrenadeId;
  owner: GrenadeOwner;
  def: GrenadeDefinition;
  mesh: THREE.Group;
  blinkMat: THREE.MeshBasicMaterial;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  angularVel: THREE.Vector3;
  fuseRemaining: number;
  bounces: number;
  age: number;
  impactTriggered: boolean;
}

export interface ActiveFireZone {
  id: number;
  owner: GrenadeOwner;
  center: THREE.Vector3;
  radius: number;
  dps: number;
  remaining: number;
  tickTimer: number;
  emberTimer: number;
  ringMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
}

export interface GrenadeDetonationEvent {
  kind: GrenadeId;
  owner: GrenadeOwner;
  def: GrenadeDefinition;
  position: THREE.Vector3;
}

export interface GrenadeBounceEvent {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  impactSpeed: number;
  colorHex: number;
  materialType: ColliderMaterialType;
}

export interface FireTickEvent {
  owner: GrenadeOwner;
  center: THREE.Vector3;
  radius: number;
  damage: number;
}

const GRAVITY = 21.5;
const AIR_DRAG = 0.14;
const GRENADE_RADIUS = 0.14;
const PREVIEW_STEPS = 38;
const PREVIEW_DT = 0.045;

export class GrenadeSystem {
  private scene: THREE.Scene;
  private collision: CollisionSystem | null = null;
  private nextId = 1;

  public activeGrenades: ActiveThrownGrenade[] = [];
  public fireZones: ActiveFireZone[] = [];

  // Trajectory arc preview visuals
  private previewLine: THREE.Line;
  private previewPositions: Float32Array;
  private previewImpactMarker: THREE.Mesh;
  private previewLineMat: THREE.LineBasicMaterial;
  private previewMarkerMat: THREE.MeshBasicMaterial;

  // Shared high-detail CAD geometries for grenade bodies & fire rings
  private fragBodyGeo: THREE.BufferGeometry;
  private fragSpoonGeo: THREE.BufferGeometry;
  private empBodyGeo: THREE.BufferGeometry;
  private empCoilGeo: THREE.BufferGeometry;
  private thermiteBodyGeo: THREE.BufferGeometry;
  private thermiteCapGeo: THREE.BufferGeometry;
  private bandGeo = new THREE.TorusGeometry(0.095, 0.015, 8, 18);
  private pinRingGeo = new THREE.TorusGeometry(0.028, 0.005, 6, 14);
  private fireRingGeo = new THREE.RingGeometry(0.82, 1.0, 36);
  private fireCoreGeo = new THREE.CircleGeometry(0.95, 32);

  // Scratch vectors
  private _stepVel = new THREE.Vector3();
  private _nextPos = new THREE.Vector3();
  private _dir = new THREE.Vector3();
  private _simPos = new THREE.Vector3();
  private _simVel = new THREE.Vector3();
  private _normalComp = new THREE.Vector3();
  private _tangent = new THREE.Vector3();
  private _upNormal = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Frag grenade: ribbed pineapple fragmentation shell + neck collar
    this.fragBodyGeo = createLatheGeo(
      [
        [0.0, -0.13],
        [0.055, -0.125],
        [0.088, -0.09],
        [0.105, -0.055],
        [0.092, -0.038],
        [0.114, -0.018],
        [0.114, 0.018],
        [0.092, 0.038],
        [0.105, 0.058],
        [0.082, 0.095],
        [0.044, 0.12],
        [0.048, 0.145],
        [0.032, 0.155],
        [0.0, 0.155],
      ],
      14,
      'y',
    );
    const spoonTop = createBeveledBoxGeo(0.046, 0.028, 0.056, 0.004, 0.006);
    spoonTop.translate(0, 0.155, 0);
    const spoonArm = createBeveledBoxGeo(0.026, 0.15, 0.018, 0.003, 0.004);
    spoonArm.rotateX(0.18);
    spoonArm.translate(0, 0.068, -0.108);
    this.fragSpoonGeo = mergeGeos([spoonTop, spoonArm], true);

    // 2. EMP grenade: finned cylindrical flux core + top dome + external conduit
    const empLathe = createLatheGeo(
      [
        [0.0, -0.13],
        [0.078, -0.125],
        [0.092, -0.1],
        [0.092, -0.072],
        [0.068, -0.065],
        [0.068, -0.02],
        [0.094, -0.012],
        [0.094, 0.012],
        [0.068, 0.02],
        [0.068, 0.065],
        [0.092, 0.072],
        [0.092, 0.105],
        [0.072, 0.128],
        [0.042, 0.142],
        [0.0, 0.145],
      ],
      16,
      'y',
    );
    const empConduitA = createCableGeo(
      [
        [0.078, -0.09, 0],
        [0.108, -0.04, 0],
        [0.108, 0.04, 0],
        [0.078, 0.09, 0],
      ],
      0.011,
      10,
      6,
    );
    const empConduitB = empConduitA.clone();
    empConduitB.rotateY(Math.PI);
    this.empBodyGeo = mergeGeos([empLathe, empConduitA, empConduitB], true);
    this.empCoilGeo = new THREE.TorusGeometry(0.082, 0.012, 8, 18);

    // 3. Thermite canister: armored hex barrel + vent nozzles
    const thermBody = new THREE.CylinderGeometry(0.088, 0.092, 0.25, 6);
    const thermRibTop = createBeveledBoxGeo(0.19, 0.032, 0.19, 0.005, 0.02);
    thermRibTop.translate(0, 0.082, 0);
    const thermRibBot = createBeveledBoxGeo(0.19, 0.032, 0.19, 0.005, 0.02);
    thermRibBot.translate(0, -0.082, 0);
    this.thermiteBodyGeo = mergeGeos([thermBody, thermRibTop, thermRibBot], true);

    const igniter = createBeveledBoxGeo(0.09, 0.045, 0.09, 0.006, 0.012);
    igniter.translate(0, 0.14, 0);
    const nozzleL = new THREE.CylinderGeometry(0.022, 0.028, 0.04, 8);
    nozzleL.translate(-0.045, 0.145, 0);
    const nozzleR = new THREE.CylinderGeometry(0.022, 0.028, 0.04, 8);
    nozzleR.translate(0.045, 0.145, 0);
    this.thermiteCapGeo = mergeGeos([igniter, nozzleL, nozzleR], true);

    this.previewPositions = new Float32Array(PREVIEW_STEPS * 3);
    const previewGeo = new THREE.BufferGeometry();
    previewGeo.setAttribute('position', new THREE.BufferAttribute(this.previewPositions, 3));
    this.previewLineMat = new THREE.LineBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.78,
    });
    this.previewLine = new THREE.Line(previewGeo, this.previewLineMat);
    this.previewLine.visible = false;
    this.previewLine.frustumCulled = false;
    this.scene.add(this.previewLine);

    const markerGeo = new THREE.RingGeometry(0.32, 0.48, 24);
    this.previewMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.previewImpactMarker = new THREE.Mesh(markerGeo, this.previewMarkerMat);
    this.previewImpactMarker.rotation.x = -Math.PI / 2;
    this.previewImpactMarker.visible = false;
    this.scene.add(this.previewImpactMarker);
  }

  public setCollision(collision: CollisionSystem | null): void {
    this.collision = collision;
  }

  private buildGrenadeMesh(kind: GrenadeId): { group: THREE.Group; blinkMat: THREE.MeshBasicMaterial } {
    const def = GRENADES[kind];
    const group = new THREE.Group();

    const shellMat = new THREE.MeshStandardMaterial({
      color: kind === 'frag' ? 0x3b4859 : kind === 'emp' ? 0x263449 : 0x3a2e2b,
      roughness: 0.34,
      metalness: 0.78,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.88,
    });

    const blinkMat = new THREE.MeshBasicMaterial({
      color: def.colorHex,
    });

    if (kind === 'frag') {
      const body = new THREE.Mesh(this.fragBodyGeo, shellMat);
      group.add(body);
      const band = new THREE.Mesh(this.bandGeo, blinkMat);
      band.rotation.x = Math.PI / 2;
      group.add(band);
      const spoon = new THREE.Mesh(this.fragSpoonGeo, trimMat);
      group.add(spoon);
      const pin = new THREE.Mesh(this.pinRingGeo, trimMat);
      pin.position.set(0.045, 0.145, 0.025);
      pin.rotation.y = Math.PI / 3;
      group.add(pin);
    } else if (kind === 'emp') {
      const body = new THREE.Mesh(this.empBodyGeo, shellMat);
      group.add(body);
      for (const yOff of [-0.044, 0, 0.044]) {
        const coil = new THREE.Mesh(this.empCoilGeo, blinkMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = yOff;
        group.add(coil);
      }
      const pin = new THREE.Mesh(this.pinRingGeo, trimMat);
      pin.position.set(0, 0.152, 0.03);
      group.add(pin);
    } else {
      const body = new THREE.Mesh(this.thermiteBodyGeo, shellMat);
      group.add(body);
      const coreBand = new THREE.Mesh(this.bandGeo, blinkMat);
      coreBand.rotation.x = Math.PI / 2;
      coreBand.scale.setScalar(1.04);
      group.add(coreBand);
      const topCap = new THREE.Mesh(this.thermiteCapGeo, trimMat);
      group.add(topCap);
      const nozzleGlow = new THREE.Mesh(this.pinRingGeo, blinkMat);
      nozzleGlow.rotation.x = Math.PI / 2;
      nozzleGlow.position.y = 0.165;
      group.add(nozzleGlow);
    }

    return { group, blinkMat };
  }

  public spawnGrenade(
    kind: GrenadeId,
    origin: THREE.Vector3,
    aimDir: THREE.Vector3,
    playerVelocity: THREE.Vector3,
    owner: GrenadeOwner = 'player',
  ): void {
    const def = GRENADES[kind];
    const { group, blinkMat } = this.buildGrenadeMesh(kind);

    let startPos = origin.clone().addScaledVector(aimDir, 0.55);
    if (this.collision) {
      const wallCheck = this.collision.raycastWorld(origin, aimDir, 0.62);
      if (wallCheck) {
        startPos = wallCheck.point.clone().addScaledVector(wallCheck.normal, GRENADE_RADIUS + 0.04);
      }
    }
    group.position.copy(startPos);
    this.scene.add(group);

    const velocity = aimDir
      .clone()
      .multiplyScalar(def.throwSpeed)
      .addScaledVector(playerVelocity, 0.34);
    velocity.y += def.upwardBoost;

    const angularVel = new THREE.Vector3(
      (Math.random() - 0.5) * 14 + 8,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 14,
    );

    this.activeGrenades.push({
      id: this.nextId++,
      kind,
      owner,
      def,
      mesh: group,
      blinkMat,
      position: startPos,
      velocity,
      angularVel,
      fuseRemaining: def.fuseTime,
      bounces: 0,
      age: 0,
      impactTriggered: false,
    });
  }

  public updateAimPreview(
    visible: boolean,
    origin: THREE.Vector3,
    aimDir: THREE.Vector3,
    playerVelocity: THREE.Vector3,
    kind: GrenadeId,
  ): void {
    if (!visible || !this.collision) {
      this.previewLine.visible = false;
      this.previewImpactMarker.visible = false;
      return;
    }

    const def = GRENADES[kind];
    this.previewLineMat.color.setHex(def.colorHex);
    this.previewMarkerMat.color.setHex(def.colorHex);

    this._simPos.copy(origin).addScaledVector(aimDir, 0.55);
    this._simVel
      .copy(aimDir)
      .multiplyScalar(def.throwSpeed)
      .addScaledVector(playerVelocity, 0.34);
    this._simVel.y += def.upwardBoost;

    let hitFound = false;
    let lastValidX = this._simPos.x;
    let lastValidY = this._simPos.y;
    let lastValidZ = this._simPos.z;
    let impactNormalY = 1;

    for (let i = 0; i < PREVIEW_STEPS; i++) {
      this.previewPositions[i * 3] = this._simPos.x;
      this.previewPositions[i * 3 + 1] = this._simPos.y;
      this.previewPositions[i * 3 + 2] = this._simPos.z;

      if (hitFound) continue;

      this._simVel.y -= GRAVITY * PREVIEW_DT;
      const damp = Math.max(0, 1 - AIR_DRAG * PREVIEW_DT);
      this._simVel.multiplyScalar(damp);

      const speed = this._simVel.length();
      const stepDist = speed * PREVIEW_DT;
      if (stepDist > 0.001) {
        this._dir.copy(this._simVel).divideScalar(stepDist);
        const hit = this.collision.raycastWorld(this._simPos, this._dir, stepDist + GRENADE_RADIUS);
        if (hit) {
          this._simPos.copy(hit.point).addScaledVector(hit.normal, GRENADE_RADIUS);
          lastValidX = this._simPos.x;
          lastValidY = this._simPos.y;
          lastValidZ = this._simPos.z;
          impactNormalY = hit.normal.y;
          hitFound = true;
          continue;
        }
      }

      this._simPos.addScaledVector(this._simVel, PREVIEW_DT);
      const groundH = this.collision.getGroundHeightAt(this._simPos.x, this._simPos.z, this._simPos.y + 0.3, 0.4);
      if (this._simPos.y <= groundH + GRENADE_RADIUS) {
        this._simPos.y = groundH + GRENADE_RADIUS;
        lastValidX = this._simPos.x;
        lastValidY = this._simPos.y;
        lastValidZ = this._simPos.z;
        impactNormalY = 1;
        hitFound = true;
      } else {
        lastValidX = this._simPos.x;
        lastValidY = this._simPos.y;
        lastValidZ = this._simPos.z;
      }
    }

    const posAttr = this.previewLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
    this.previewLine.visible = true;

    this.previewImpactMarker.position.set(lastValidX, lastValidY + 0.05, lastValidZ);
    if (Math.abs(impactNormalY) > 0.5) {
      this.previewImpactMarker.rotation.set(-Math.PI / 2, 0, 0);
    }
    const radiusPreviewScale = def.radius * 0.42;
    this.previewImpactMarker.scale.setScalar(Math.max(0.9, radiusPreviewScale * 0.35));
    this.previewImpactMarker.visible = hitFound;
  }

  public update(
    dt: number,
    enemies: EnemyEntity[],
    onBounce: (evt: GrenadeBounceEvent) => void,
    onDetonate: (evt: GrenadeDetonationEvent) => void,
    onFireTick: (evt: FireTickEvent) => void,
    onThermiteEmbers: (x: number, y: number, z: number, radius: number) => void,
  ): void {
    const subSteps = 3;
    const subDt = dt / subSteps;

    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.age += dt;
      g.fuseRemaining -= dt;

      // Blink frequency increases as fuse nears zero
      const blinkFreq = g.fuseRemaining < 0.6 ? 26 : 9;
      const blinkOn = Math.sin(g.age * blinkFreq) > 0;
      g.blinkMat.color.setHex(blinkOn ? g.def.colorHex : 0xffffff);

      let directEnemyImpact = false;

      if (this.collision) {
        for (let s = 0; s < subSteps; s++) {
          g.velocity.y -= GRAVITY * subDt;
          const airFactor = Math.max(0, 1 - AIR_DRAG * subDt);
          g.velocity.multiplyScalar(airFactor);

          this._stepVel.copy(g.velocity).multiplyScalar(subDt);
          const stepDist = this._stepVel.length();

          if (stepDist > 0.0005) {
            this._dir.copy(this._stepVel).divideScalar(stepDist);
            const hit = this.collision.raycastWorld(
              g.position,
              this._dir,
              stepDist + GRENADE_RADIUS,
            );

            if (hit) {
              const impactSpeed = g.velocity.length();
              // Push slightly outside surface normal
              g.position.copy(hit.point).addScaledVector(hit.normal, GRENADE_RADIUS + 0.01);

              // Reflect velocity: v' = v - (1 + restitution) * (v · n) * n
              const vDotN = g.velocity.dot(hit.normal);
              if (vDotN < 0) {
                g.velocity.addScaledVector(hit.normal, -(1 + g.def.restitution) * vDotN);
                // Apply tangential friction using zero-GC scratch vectors
                this._normalComp.copy(hit.normal).multiplyScalar(g.velocity.dot(hit.normal));
                this._tangent.copy(g.velocity).sub(this._normalComp).multiplyScalar(g.def.friction);
                g.velocity.copy(this._normalComp).add(this._tangent);
              }

              g.angularVel.multiplyScalar(0.65);
              g.bounces++;

              if (impactSpeed > 2.2) {
                onBounce({
                  position: g.position.clone(),
                  normal: hit.normal.clone(),
                  impactSpeed,
                  colorHex: g.def.colorHex,
                  materialType: hit.materialType,
                });
              }

              if (g.def.detonateOnImpact && !g.impactTriggered) {
                g.impactTriggered = true;
                g.fuseRemaining = Math.min(g.fuseRemaining, g.kind === 'thermite' ? 0.06 : 0.22);
              }
            } else {
              this._nextPos.copy(g.position).add(this._stepVel);
              const groundY = this.collision.getGroundHeightAt(
                this._nextPos.x,
                this._nextPos.z,
                this._nextPos.y + 0.35,
                0.45,
              );
              if (this._nextPos.y <= groundY + GRENADE_RADIUS) {
                const impactSpeed = Math.abs(g.velocity.y);
                this._nextPos.y = groundY + GRENADE_RADIUS;
                if (g.velocity.y < 0) {
                  g.velocity.y = -g.velocity.y * g.def.restitution;
                  g.velocity.x *= g.def.friction;
                  g.velocity.z *= g.def.friction;
                  g.bounces++;
                  if (impactSpeed > 2.0) {
                    const matType = this.collision.getSurfaceMaterialAt(
                      this._nextPos.x,
                      this._nextPos.z,
                      this._nextPos.y + 0.35,
                      0.45,
                    );
                    onBounce({
                      position: this._nextPos.clone(),
                      normal: this._upNormal,
                      impactSpeed,
                      colorHex: g.def.colorHex,
                      materialType: matType,
                    });
                  }
                  if (g.def.detonateOnImpact && !g.impactTriggered) {
                    g.impactTriggered = true;
                    g.fuseRemaining = Math.min(g.fuseRemaining, g.kind === 'thermite' ? 0.05 : 0.2);
                  }
                }
              }
              g.position.copy(this._nextPos);
            }
          }

          // Check direct proximity bounce against living enemies
          for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
            const e = enemies[eIdx];
            if (e.state === 'dead') continue;
            const eCenterY = e.archetype.isFlying
              ? e.rig.bodyGroup.position.y
              : e.position.y + e.archetype.colliderHeight * 0.55;
            const dx = g.position.x - e.position.x;
            const dy = g.position.y - eCenterY;
            const dz = g.position.z - e.position.z;
            const hitR = e.archetype.colliderRadius + GRENADE_RADIUS + 0.12;
            if (dx * dx + dz * dz < hitR * hitR && Math.abs(dy) < e.archetype.colliderHeight * 0.6) {
              directEnemyImpact = true;
              g.velocity.multiplyScalar(-0.35);
              g.velocity.y = Math.max(1.5, Math.abs(g.velocity.y));
              g.fuseRemaining = Math.min(g.fuseRemaining, 0.08);
              break;
            }
          }
          if (directEnemyImpact) break;
        }
      }

      // Spin mesh visually while airborne/rolling
      const linSpeed = g.velocity.length();
      if (linSpeed > 0.35) {
        g.mesh.rotation.x += g.angularVel.x * dt;
        g.mesh.rotation.y += g.angularVel.y * dt;
        g.mesh.rotation.z += g.angularVel.z * dt;
      }
      g.mesh.position.copy(g.position);

      if (g.fuseRemaining <= 0) {
        const detPos = g.position.clone();
        const kind = g.kind;
        const def = g.def;
        const owner = g.owner;

        if (kind === 'thermite') {
          this.spawnFireZone(detPos, def.radius, def.burnDps, def.burnDuration, owner);
        }

        this.scene.remove(g.mesh);
        g.mesh.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        this.activeGrenades.splice(i, 1);

        onDetonate({ kind, owner, def, position: detPos });
      }
    }

    // Update active Thermite burn zones
    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const fz = this.fireZones[i];
      fz.remaining -= dt;
      fz.tickTimer -= dt;
      fz.emberTimer -= dt;

      const fade = Math.min(1, fz.remaining / 0.8);
      (fz.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
      (fz.coreMesh.material as THREE.MeshBasicMaterial).opacity = 0.24 * fade;
      fz.ringMesh.rotation.z += dt * 1.8;

      if (fz.emberTimer <= 0) {
        fz.emberTimer = 0.09;
        onThermiteEmbers(fz.center.x, fz.center.y, fz.center.z, fz.radius);
      }

      if (fz.tickTimer <= 0) {
        fz.tickTimer = 0.25;
        onFireTick({
          owner: fz.owner,
          center: fz.center,
          radius: fz.radius,
          damage: Math.round(fz.dps * 0.25),
        });
      }

      if (fz.remaining <= 0) {
        this.scene.remove(fz.ringMesh);
        this.scene.remove(fz.coreMesh);
        (fz.ringMesh.material as THREE.Material).dispose();
        (fz.coreMesh.material as THREE.Material).dispose();
        this.fireZones.splice(i, 1);
      }
    }
  }

  private spawnFireZone(
    center: THREE.Vector3,
    radius: number,
    dps: number,
    duration: number,
    owner: GrenadeOwner,
  ): void {
    const groundY = this.collision
      ? this.collision.getGroundHeightAt(center.x, center.z, center.y + 0.6, 0.5)
      : center.y;
    const zoneCenter = new THREE.Vector3(center.x, groundY + 0.08, center.z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(this.fireRingGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.copy(zoneCenter);
    ringMesh.scale.setScalar(radius);
    this.scene.add(ringMesh);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(this.fireCoreGeo, coreMat);
    coreMesh.rotation.x = -Math.PI / 2;
    coreMesh.position.copy(zoneCenter);
    coreMesh.scale.setScalar(radius);
    this.scene.add(coreMesh);

    this.fireZones.push({
      id: this.nextId++,
      owner,
      center: zoneCenter,
      radius,
      dps,
      remaining: duration,
      tickTimer: 0.05,
      emberTimer: 0.02,
      ringMesh,
      coreMesh,
    });
  }

  public clear(): void {
    this.previewLine.visible = false;
    this.previewImpactMarker.visible = false;

    for (const g of this.activeGrenades) {
      this.scene.remove(g.mesh);
      g.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    this.activeGrenades = [];

    for (const fz of this.fireZones) {
      this.scene.remove(fz.ringMesh);
      this.scene.remove(fz.coreMesh);
      (fz.ringMesh.material as THREE.Material).dispose();
      (fz.coreMesh.material as THREE.Material).dispose();
    }
    this.fireZones = [];
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.previewLine);
    this.scene.remove(this.previewImpactMarker);
    this.previewLine.geometry.dispose();
    this.previewLineMat.dispose();
    this.previewImpactMarker.geometry.dispose();
    this.previewMarkerMat.dispose();
    this.fragBodyGeo.dispose();
    this.fragSpoonGeo.dispose();
    this.empBodyGeo.dispose();
    this.empCoilGeo.dispose();
    this.thermiteBodyGeo.dispose();
    this.thermiteCapGeo.dispose();
    this.bandGeo.dispose();
    this.pinRingGeo.dispose();
    this.fireRingGeo.dispose();
    this.fireCoreGeo.dispose();
  }
}
