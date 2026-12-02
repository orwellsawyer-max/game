import * as THREE from 'three';
import { getWeaponArchetype } from '../data/weapons';
import { WeaponId } from '../types';
import { createBeveledBoxGeo, createLatheGeo, mergeGeos } from './GeometryKit';

interface PhysicsDebris {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
  floorY: number;
  bounces: number;
  restitution: number;
  baseScale: number;
}

const MAX_DEBRIS = 32;

export class ShellAndDebrisPool {
  private scene: THREE.Scene;
  private brassGeo: THREE.BufferGeometry;
  private shotgunHullGeo: THREE.BufferGeometry;
  private shardGeo: THREE.BufferGeometry;
  private brassMat: THREE.MeshStandardMaterial;
  private shotgunMat: THREE.MeshStandardMaterial;
  private energyMat: THREE.MeshBasicMaterial;
  private shardMatCache = new Map<number, THREE.MeshStandardMaterial>();
  private items: PhysicsDebris[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Lathe-turned bottlenecked brass cartridge casing with extractor rim
    this.brassGeo = createLatheGeo(
      [
        [0.0, -0.028],
        [0.0115, -0.028],
        [0.0115, -0.023],
        [0.0088, -0.021],
        [0.011, -0.018],
        [0.0105, 0.008],
        [0.0076, 0.016],
        [0.0074, 0.028],
        [0.0055, 0.028],
        [0.0055, 0.019],
      ],
      10,
      'z',
    );

    // Lathe-turned ribbed 12G shotgun hull with stepped brass rim base
    this.shotgunHullGeo = createLatheGeo(
      [
        [0.0, -0.032],
        [0.0185, -0.032],
        [0.0185, -0.026],
        [0.016, -0.024],
        [0.0172, -0.014],
        [0.0168, 0.031],
        [0.014, 0.031],
        [0.0135, 0.016],
      ],
      10,
      'z',
    );

    // Jagged beveled composite armor plate fragment
    const plateMain = createBeveledBoxGeo(0.16, 0.042, 0.13, 0.008, 0.025);
    const plateFin = createBeveledBoxGeo(0.09, 0.032, 0.11, 0.006, 0.015);
    plateFin.rotateY(0.55);
    plateFin.rotateX(0.28);
    plateFin.translate(0.035, 0.02, -0.02);
    this.shardGeo = mergeGeos([plateMain, plateFin], true);

    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.24,
      metalness: 0.9,
    });
    this.shotgunMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.18,
    });
    this.energyMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  }

  private getShardMat(colorHex: number): THREE.MeshStandardMaterial {
    let mat = this.shardMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.36,
        metalness: 0.68,
      });
      this.shardMatCache.set(colorHex, mat);
    }
    return mat;
  }

  public spawnEjectedCasing(
    weaponId: WeaponId,
    origin: THREE.Vector3,
    rightX: number,
    rightZ: number,
    playerVelX: number,
    playerVelZ: number,
    floorY: number,
  ): void {
    const arch = getWeaponArchetype(weaponId);
    if (arch === 'launcher') return;

    const isShotgun =
      arch === 'pump_shotgun' || arch === 'mag_shotgun' || arch === 'double_barrel';
    const isEnergy = arch === 'railgun';
    const isHeavy =
      arch === 'revolver' || arch === 'sniper' || arch === 'dmr' || arch === 'lmg';

    const geo = isShotgun ? this.shotgunHullGeo : this.brassGeo;
    const mat = isShotgun ? this.shotgunMat : isEnergy ? this.energyMat : this.brassMat;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      origin.x + rightX * 0.14,
      origin.y - 0.04,
      origin.z + rightZ * 0.14,
    );
    const baseScale = isHeavy ? 1.2 : 1.0;
    if (baseScale !== 1.0) {
      mesh.scale.setScalar(baseScale);
    }

    const ejectSpeed = isShotgun ? 3.8 : 4.6 + Math.random() * 1.4;
    this.pushItem({
      mesh,
      vx: playerVelX * 0.45 + rightX * ejectSpeed + (Math.random() - 0.5) * 1.1,
      vy: 2.3 + Math.random() * 1.3,
      vz: playerVelZ * 0.45 + rightZ * ejectSpeed + (Math.random() - 0.5) * 1.1,
      rx: (Math.random() - 0.5) * 20,
      ry: (Math.random() - 0.5) * 20,
      rz: (Math.random() - 0.5) * 20,
      life: 1.8,
      maxLife: 1.8,
      floorY: floorY + 0.025,
      bounces: 0,
      restitution: 0.42,
      baseScale,
    });
  }

  public spawnArmorShards(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    _emissiveHex: number,
    count: number,
    floorY: number,
  ): void {
    const clampedCount = Math.min(4, count);
    const mat = this.getShardMat(colorHex);
    for (let i = 0; i < clampedCount; i++) {
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      mesh.position.set(x, y, z);
      const baseScale = 0.65 + Math.random() * 0.7;
      mesh.scale.setScalar(baseScale);

      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.0;
      this.pushItem({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.8 + Math.random() * 4.5,
        vz: Math.sin(angle) * spd,
        rx: (Math.random() - 0.5) * 16,
        ry: (Math.random() - 0.5) * 16,
        rz: (Math.random() - 0.5) * 16,
        life: 1.6,
        maxLife: 1.6,
        floorY: floorY + 0.06,
        bounces: 0,
        restitution: 0.36,
        baseScale,
      });
    }
  }

  private pushItem(item: PhysicsDebris): void {
    if (this.items.length >= MAX_DEBRIS) {
      const oldest = this.items.shift()!;
      this.scene.remove(oldest.mesh);
    }
    this.scene.add(item.mesh);
    this.items.push(item);
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      if (it.life <= 0) {
        this.scene.remove(it.mesh);
        this.items.splice(i, 1);
        continue;
      }

      if (it.bounces < 2 || it.mesh.position.y > it.floorY + 0.01) {
        it.vy -= 18.0 * dt;
        it.mesh.position.x += it.vx * dt;
        it.mesh.position.y += it.vy * dt;
        it.mesh.position.z += it.vz * dt;

        it.mesh.rotation.x += it.rx * dt;
        it.mesh.rotation.y += it.ry * dt;
        it.mesh.rotation.z += it.rz * dt;

        if (it.mesh.position.y <= it.floorY) {
          it.mesh.position.y = it.floorY;
          if (Math.abs(it.vy) > 1.2 && it.bounces < 2) {
            it.vy = -it.vy * it.restitution;
            it.vx *= 0.65;
            it.vz *= 0.65;
            it.rx *= 0.5;
            it.ry *= 0.5;
            it.rz *= 0.5;
            it.bounces++;
          } else {
            it.vy = 0;
            it.vx *= 0.72;
            it.vz *= 0.72;
            it.rx = 0;
            it.rz = 0;
            it.bounces = 2;
          }
        }
      }

      if (it.life < 0.35) {
        it.mesh.scale.setScalar(Math.max(0.01, (it.life / 0.35) * it.baseScale));
      }
    }
  }

  public clear(): void {
    for (const it of this.items) {
      this.scene.remove(it.mesh);
    }
    this.items = [];
  }

  public dispose(): void {
    this.clear();
    this.brassGeo.dispose();
    this.shotgunHullGeo.dispose();
    this.shardGeo.dispose();
    this.brassMat.dispose();
    this.shotgunMat.dispose();
    this.energyMat.dispose();
    this.shardMatCache.forEach((m) => m.dispose());
    this.shardMatCache.clear();
  }
}
