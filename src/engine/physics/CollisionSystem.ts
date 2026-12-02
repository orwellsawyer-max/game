import * as THREE from 'three';
import { BoxColliderDef, ColliderMaterialType, RampDef, SectorDefinition } from '../types';

export interface RaycastWorldHit {
  distance: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  colliderId: string;
  materialType: ColliderMaterialType;
}

const CELL_SIZE = 24;

export class CollisionSystem {
  private boxes: BoxColliderDef[];
  private dynamicBoxes: BoxColliderDef[] = [];
  private ramps: RampDef[];
  private halfWidth: number;
  private halfDepth: number;
  private playableHalfWidth: number;
  private playableHalfDepth: number;
  private floorMaterial: ColliderMaterialType;
  private terrainHeightFn?: (x: number, z: number) => number;

  // Spatial grid for dense city worlds
  private useGrid = false;
  private grid = new Map<number, number[]>();
  private visitedStamp: Uint32Array = new Uint32Array(0);
  private visitToken = 1;

  // Scratch vectors to prevent GC churn
  private _invDir = new THREE.Vector3();

  constructor(
    sector: SectorDefinition,
    terrainHeightFn?: (x: number, z: number) => number,
    playableHalfOverride?: number,
  ) {
    this.boxes = sector.colliders;
    this.ramps = sector.ramps;
    this.halfWidth = sector.arenaWidth / 2 - 0.5;
    this.halfDepth = sector.arenaDepth / 2 - 0.5;
    const defaultPlayable =
      terrainHeightFn && this.halfWidth >= 450 ? 370 : this.halfWidth;
    this.playableHalfWidth = playableHalfOverride ?? defaultPlayable;
    this.playableHalfDepth = playableHalfOverride ?? defaultPlayable;
    this.terrainHeightFn = terrainHeightFn;
    this.floorMaterial =
      sector.id === 'cryo'
        ? 'cryo'
        : sector.id === 'obsidian' || sector.id === 'vault'
          ? 'obsidian'
          : 'concrete';

    if (this.boxes.length > 48) {
      this.buildSpatialGrid();
    }
  }

  private cellKey(cx: number, cz: number): number {
    // Supports coordinates well beyond +/- 4000m without collisions
    return ((cx + 512) << 12) | ((cz + 512) & 0xfff);
  }

  private buildSpatialGrid(): void {
    this.useGrid = true;
    this.grid.clear();
    this.visitedStamp = new Uint32Array(this.boxes.length);

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      const minCx = Math.floor((b.x - b.width * 0.5 - 0.5) / CELL_SIZE);
      const maxCx = Math.floor((b.x + b.width * 0.5 + 0.5) / CELL_SIZE);
      const minCz = Math.floor((b.z - b.depth * 0.5 - 0.5) / CELL_SIZE);
      const maxCz = Math.floor((b.z + b.depth * 0.5 + 0.5) / CELL_SIZE);

      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = this.cellKey(cx, cz);
          let arr = this.grid.get(key);
          if (!arr) {
            arr = [];
            this.grid.set(key, arr);
          }
          arr.push(i);
        }
      }
    }
  }

  public setDynamicBoxes(boxes: BoxColliderDef[]): void {
    this.dynamicBoxes = boxes;
  }

  private nextToken(): number {
    this.visitToken++;
    if (this.visitToken >= 0x7fffffff) {
      this.visitedStamp.fill(0);
      this.visitToken = 1;
    }
    return this.visitToken;
  }

  /**
   * Computes highest walkable surface directly beneath (x, z) reachable from currentFootY.
   */
  public getGroundHeightAt(
    x: number,
    z: number,
    currentFootY: number,
    stepUpTolerance = 0.7,
  ): number {
    let highest = this.terrainHeightFn ? this.terrainHeightFn(x, z) : 0;

    if (this.useGrid) {
      const cx = Math.floor(x / CELL_SIZE);
      const cz = Math.floor(z / CELL_SIZE);
      const list = this.grid.get(this.cellKey(cx, cz));
      if (list) {
        for (let k = 0; k < list.length; k++) {
          const b = this.boxes[list[k]];
          if (!b.walkableTop) continue;
          const topY = b.y + b.height;
          if (topY > currentFootY + stepUpTolerance) continue;
          const halfW = b.width * 0.5 + 0.18;
          const halfD = b.depth * 0.5 + 0.18;
          if (x >= b.x - halfW && x <= b.x + halfW && z >= b.z - halfD && z <= b.z + halfD) {
            if (topY > highest) highest = topY;
          }
        }
      }
    } else {
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (!b.walkableTop) continue;
        const topY = b.y + b.height;
        if (topY > currentFootY + stepUpTolerance) continue;
        const halfW = b.width * 0.5 + 0.18;
        const halfD = b.depth * 0.5 + 0.18;
        if (x >= b.x - halfW && x <= b.x + halfW && z >= b.z - halfD && z <= b.z + halfD) {
          if (topY > highest) highest = topY;
        }
      }
    }

    for (let i = 0; i < this.dynamicBoxes.length; i++) {
      const b = this.dynamicBoxes[i];
      if (!b.walkableTop) continue;
      const topY = b.y + b.height;
      if (topY > currentFootY + stepUpTolerance) continue;
      const halfW = b.width * 0.5 + 0.18;
      const halfD = b.depth * 0.5 + 0.18;
      if (x >= b.x - halfW && x <= b.x + halfW && z >= b.z - halfD && z <= b.z + halfD) {
        if (topY > highest) highest = topY;
      }
    }

    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const rampH = this.sampleRampHeight(r, x, z);
      if (rampH !== null && rampH <= currentFootY + stepUpTolerance + 0.35) {
        if (rampH > highest) highest = rampH;
      }
    }

    return highest;
  }

  public getSurfaceMaterialAt(
    x: number,
    z: number,
    currentFootY: number,
    stepUpTolerance = 0.7,
  ): ColliderMaterialType {
    let highest = this.terrainHeightFn ? this.terrainHeightFn(x, z) : 0;
    let bestMat: ColliderMaterialType = this.floorMaterial;

    const checkBox = (b: BoxColliderDef) => {
      if (!b.walkableTop) return;
      const topY = b.y + b.height;
      if (topY > currentFootY + stepUpTolerance) return;
      const halfW = b.width * 0.5 + 0.18;
      const halfD = b.depth * 0.5 + 0.18;
      if (x >= b.x - halfW && x <= b.x + halfW && z >= b.z - halfD && z <= b.z + halfD) {
        if (topY > highest) {
          highest = topY;
          bestMat = b.materialType;
        }
      }
    };

    if (this.useGrid) {
      const list = this.grid.get(this.cellKey(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE)));
      if (list) {
        for (let k = 0; k < list.length; k++) checkBox(this.boxes[list[k]]);
      }
    } else {
      for (let i = 0; i < this.boxes.length; i++) checkBox(this.boxes[i]);
    }

    for (let i = 0; i < this.dynamicBoxes.length; i++) {
      checkBox(this.dynamicBoxes[i]);
    }

    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const rampH = this.sampleRampHeight(r, x, z);
      if (rampH !== null && rampH <= currentFootY + stepUpTolerance + 0.35) {
        if (rampH > highest) {
          highest = rampH;
          bestMat = r.materialType;
        }
      }
    }

    return bestMat;
  }

  private sampleRampHeight(r: RampDef, x: number, z: number): number | null {
    if (r.axis === 'z') {
      const halfW = r.width / 2 + 0.15;
      const halfL = r.length / 2 + 0.15;
      if (x < r.x - halfW || x > r.x + halfW || z < r.z - halfL || z > r.z + halfL) {
        return null;
      }
      const localZ = (z - (r.z - r.length / 2)) / r.length;
      const t = r.direction === -1 ? 1 - localZ : localZ;
      const clampedT = Math.max(0, Math.min(1, t));
      return r.yBottom + clampedT * (r.yTop - r.yBottom);
    } else {
      const halfL = r.length / 2 + 0.15;
      const halfW = r.width / 2 + 0.15;
      if (x < r.x - halfL || x > r.x + halfL || z < r.z - halfW || z > r.z + halfW) {
        return null;
      }
      const localX = (x - (r.x - r.length / 2)) / r.length;
      const t = r.direction === 1 ? localX : 1 - localX;
      const clampedT = Math.max(0, Math.min(1, t));
      return r.yBottom + clampedT * (r.yTop - r.yBottom);
    }
  }

  private resolveBoxPush(
    b: BoxColliderDef,
    pos: THREE.Vector3,
    radius: number,
    footY: number,
    headY: number,
    stepUpHeight: number,
  ): boolean {
    const bBottom = b.y;
    const bTop = b.y + b.height;
    if (headY <= bBottom + 0.05 || footY >= bTop - 0.05) return false;
    if (b.walkableTop && bTop - footY <= stepUpHeight) return false;

    const minX = b.x - b.width * 0.5;
    const maxX = b.x + b.width * 0.5;
    const minZ = b.z - b.depth * 0.5;
    const maxZ = b.z + b.depth * 0.5;

    const closestX = Math.max(minX, Math.min(pos.x, maxX));
    const closestZ = Math.max(minZ, Math.min(pos.z, maxZ));

    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(pos.x - minX);
        const penRight = Math.abs(maxX - pos.x);
        const penTop = Math.abs(pos.z - minZ);
        const penBottom = Math.abs(maxZ - pos.z);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);

        if (minPen === penLeft) pos.x = minX - radius;
        else if (minPen === penRight) pos.x = maxX + radius;
        else if (minPen === penTop) pos.z = minZ - radius;
        else pos.z = maxZ + radius;
      }
      return true;
    }
    return false;
  }

  /**
   * Resolves horizontal cylinder-vs-AABB collisions with smooth wall sliding.
   */
  public resolveHorizontalMovement(
    pos: THREE.Vector3,
    radius: number,
    height: number,
    stepUpHeight = 0.65,
  ): void {
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) {
      pos.x = 0;
      pos.z = 0;
    }
    const maxW = this.playableHalfWidth - radius;
    const maxD = this.playableHalfDepth - radius;
    pos.x = Math.max(-maxW, Math.min(maxW, pos.x));
    pos.z = Math.max(-maxD, Math.min(maxD, pos.z));

    const footY = pos.y;
    const headY = pos.y + height;

    for (let pass = 0; pass < 2; pass++) {
      if (this.useGrid) {
        const minCx = Math.floor((pos.x - radius - 0.4) / CELL_SIZE);
        const maxCx = Math.floor((pos.x + radius + 0.4) / CELL_SIZE);
        const minCz = Math.floor((pos.z - radius - 0.4) / CELL_SIZE);
        const maxCz = Math.floor((pos.z + radius + 0.4) / CELL_SIZE);
        const token = this.nextToken();

        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cz = minCz; cz <= maxCz; cz++) {
            const list = this.grid.get(this.cellKey(cx, cz));
            if (!list) continue;
            for (let k = 0; k < list.length; k++) {
              const idx = list[k];
              if (this.visitedStamp[idx] === token) continue;
              this.visitedStamp[idx] = token;
              this.resolveBoxPush(this.boxes[idx], pos, radius, footY, headY, stepUpHeight);
            }
          }
        }
      } else {
        for (let i = 0; i < this.boxes.length; i++) {
          this.resolveBoxPush(this.boxes[i], pos, radius, footY, headY, stepUpHeight);
        }
      }

      for (let i = 0; i < this.dynamicBoxes.length; i++) {
        this.resolveBoxPush(this.dynamicBoxes[i], pos, radius, footY, headY, stepUpHeight);
      }
    }

    // Zero-clip mountain / cliff collision when heightfield terrain is active
    if (this.terrainHeightFn) {
      const probeRadius = radius + 0.14;
      for (let pass = 0; pass < 3; pass++) {
        // 1. Steep-slope downhill repulsion (works both grounded and airborne below cliff crest)
        const probeDist = radius + 0.35;
        const hCenter = this.terrainHeightFn(pos.x, pos.z);
        const hPx = this.terrainHeightFn(pos.x + probeDist, pos.z);
        const hNx = this.terrainHeightFn(pos.x - probeDist, pos.z);
        const hPz = this.terrainHeightFn(pos.x, pos.z + probeDist);
        const hNz = this.terrainHeightFn(pos.x, pos.z - probeDist);
        const dhdx = (hPx - hNx) / (2 * probeDist);
        const dhdz = (hPz - hNz) / (2 * probeDist);
        const slope = Math.hypot(dhdx, dhdz);

        if (slope > 0.78 && pos.y <= hCenter + 2.2) {
          const pushLen = Math.min(0.9, (slope - 0.78) * 0.58 + 0.06);
          pos.x -= (dhdx / slope) * pushLen;
          pos.z -= (dhdz / slope) * pushLen;
        }

        // 2. Radial terrain wall check: prevents walking or jumping sideways into rising terrain faces
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const nx = Math.cos(ang);
          const nz = Math.sin(ang);
          const px = pos.x + nx * probeRadius;
          const pz = pos.z + nz * probeRadius;
          const probeH = this.terrainHeightFn(px, pz);
          if (probeH > pos.y + stepUpHeight) {
            const localSlope = (probeH - hCenter) / probeRadius;
            if (localSlope > 0.72) {
              const pushBack = Math.min(0.32, (probeH - (pos.y + stepUpHeight)) * 0.45 + 0.04);
              pos.x -= nx * pushBack;
              pos.z -= nz * pushBack;
            }
          }
        }

        pos.x = Math.max(-maxW, Math.min(maxW, pos.x));
        pos.z = Math.max(-maxD, Math.min(maxD, pos.z));
      }

      // Unconditional floor clamp: never allow entity feet below terrain triangles (even mid-air)
      const finalGround = this.terrainHeightFn(pos.x, pos.z);
      if (pos.y < finalGround) {
        pos.y = finalGround;
      }
    }
  }

  /**
   * Resolves horizontal cylinder-vs-AABB collisions for airborne enemies at their flight altitude.
   */
  public resolveFlyingMovement(
    pos: THREE.Vector3,
    flightY: number,
    radius: number,
    halfHeight: number,
  ): boolean {
    let collided = false;
    const minBoundX = -this.halfWidth + radius;
    const maxBoundX = this.halfWidth - radius;
    const minBoundZ = -this.halfDepth + radius;
    const maxBoundZ = this.halfDepth - radius;

    if (pos.x < minBoundX) {
      pos.x = minBoundX;
      collided = true;
    } else if (pos.x > maxBoundX) {
      pos.x = maxBoundX;
      collided = true;
    }
    if (pos.z < minBoundZ) {
      pos.z = minBoundZ;
      collided = true;
    } else if (pos.z > maxBoundZ) {
      pos.z = maxBoundZ;
      collided = true;
    }

    const flyBottom = flightY - halfHeight;
    const flyTop = flightY + halfHeight;

    for (let pass = 0; pass < 2; pass++) {
      if (this.useGrid) {
        const minCx = Math.floor((pos.x - radius - 0.4) / CELL_SIZE);
        const maxCx = Math.floor((pos.x + radius + 0.4) / CELL_SIZE);
        const minCz = Math.floor((pos.z - radius - 0.4) / CELL_SIZE);
        const maxCz = Math.floor((pos.z + radius + 0.4) / CELL_SIZE);
        const token = this.nextToken();

        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cz = minCz; cz <= maxCz; cz++) {
            const list = this.grid.get(this.cellKey(cx, cz));
            if (!list) continue;
            for (let k = 0; k < list.length; k++) {
              const idx = list[k];
              if (this.visitedStamp[idx] === token) continue;
              this.visitedStamp[idx] = token;
              if (this.resolveBoxPush(this.boxes[idx], pos, radius, flyBottom, flyTop, 0)) {
                collided = true;
              }
            }
          }
        }
      } else {
        for (let i = 0; i < this.boxes.length; i++) {
          if (this.resolveBoxPush(this.boxes[i], pos, radius, flyBottom, flyTop, 0)) {
            collided = true;
          }
        }
      }
    }

    return collided;
  }

  /**
   * Ray-vs-Arena-Boxes + Floor intersection accelerated with spatial grid.
   */
  public raycastWorld(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
  ): RaycastWorldHit | null {
    let bestDist = maxDistance;
    let bestNormalX = 0;
    let bestNormalY = 1;
    let bestNormalZ = 0;
    let bestId = '';
    let bestMaterial: ColliderMaterialType = this.floorMaterial;
    let hitFound = false;

    if (this.terrainHeightFn) {
      // Long-range terrain ray march (up to 980m for 20v20 mountain & ridge sniping)
      const step = 1.8;
      const maxRay = Math.min(maxDistance, 980);
      let prevT = 0;
      for (let t = step; t <= maxRay; t += step) {
        const px = origin.x + direction.x * t;
        const py = origin.y + direction.y * t;
        const pz = origin.z + direction.z * t;
        if (py > 85 && direction.y > 0.02) break;
        const th = this.terrainHeightFn(px, pz);
        if (py <= th) {
          let lo = prevT;
          let hi = t;
          for (let it = 0; it < 6; it++) {
            const mid = (lo + hi) * 0.5;
            const mx = origin.x + direction.x * mid;
            const my = origin.y + direction.y * mid;
            const mz = origin.z + direction.z * mid;
            if (my <= this.terrainHeightFn(mx, mz)) hi = mid;
            else lo = mid;
          }
          if (hi < bestDist) {
            const hx = origin.x + direction.x * hi;
            const hz = origin.z + direction.z * hi;
            const dhdx =
              (this.terrainHeightFn(hx + 0.6, hz) - this.terrainHeightFn(hx - 0.6, hz)) / 1.2;
            const dhdz =
              (this.terrainHeightFn(hx, hz + 0.6) - this.terrainHeightFn(hx, hz - 0.6)) / 1.2;
            const nLen = Math.hypot(dhdx, 1, dhdz) || 1;
            bestDist = hi;
            bestNormalX = -dhdx / nLen;
            bestNormalY = 1 / nLen;
            bestNormalZ = -dhdz / nLen;
            bestId = 'terrain';
            bestMaterial = this.floorMaterial;
            hitFound = true;
          }
          break;
        }
        prevT = t;
      }
    } else if (direction.y < -0.0001 && origin.y > 0) {
      const tFloor = -origin.y / direction.y;
      if (tFloor > 0 && tFloor < bestDist) {
        bestDist = tFloor;
        bestNormalX = 0;
        bestNormalY = 1;
        bestNormalZ = 0;
        bestId = 'floor';
        bestMaterial = this.floorMaterial;
        hitFound = true;
      }
    }

    this._invDir.set(
      Math.abs(direction.x) > 1e-7 ? 1 / direction.x : 1e7,
      Math.abs(direction.y) > 1e-7 ? 1 / direction.y : 1e7,
      Math.abs(direction.z) > 1e-7 ? 1 / direction.z : 1e7,
    );

    const testBox = (b: BoxColliderDef) => {
      const minX = b.x - b.width * 0.5;
      const maxX = b.x + b.width * 0.5;
      const minY = b.y;
      const maxY = b.y + b.height;
      const minZ = b.z - b.depth * 0.5;
      const maxZ = b.z + b.depth * 0.5;

      const t1 = (minX - origin.x) * this._invDir.x;
      const t2 = (maxX - origin.x) * this._invDir.x;
      const t3 = (minY - origin.y) * this._invDir.y;
      const t4 = (maxY - origin.y) * this._invDir.y;
      const t5 = (minZ - origin.z) * this._invDir.z;
      const t6 = (maxZ - origin.z) * this._invDir.z;

      const tminX = Math.min(t1, t2);
      const tmaxX = Math.max(t1, t2);
      const tminY = Math.min(t3, t4);
      const tmaxY = Math.max(t3, t4);
      const tminZ = Math.min(t5, t6);
      const tmaxZ = Math.max(t5, t6);

      const tEnter = Math.max(tminX, tminY, tminZ);
      const tExit = Math.min(tmaxX, tmaxY, tmaxZ);

      if (tExit >= Math.max(0, tEnter) && tEnter > 0 && tEnter < bestDist) {
        bestDist = tEnter;
        bestId = b.id;
        bestMaterial = b.materialType;
        hitFound = true;

        if (tEnter === tminX) {
          bestNormalX = direction.x > 0 ? -1 : 1;
          bestNormalY = 0;
          bestNormalZ = 0;
        } else if (tEnter === tminY) {
          bestNormalX = 0;
          bestNormalY = direction.y > 0 ? -1 : 1;
          bestNormalZ = 0;
        } else {
          bestNormalX = 0;
          bestNormalY = 0;
          bestNormalZ = direction.z > 0 ? -1 : 1;
        }
      }
    };

    if (this.useGrid) {
      // Sample 2D grid cells along the ray segment (super fast for dense city)
      const rayEnd = Math.min(bestDist, maxDistance);
      const steps = Math.max(1, Math.ceil(rayEnd / (CELL_SIZE * 0.55)));
      const token = this.nextToken();
      let lastCx = 999999;
      let lastCz = 999999;

      for (let s = 0; s <= steps; s++) {
        const d = (s / steps) * rayEnd;
        if (d > bestDist) break;
        const px = origin.x + direction.x * d;
        const pz = origin.z + direction.z * d;
        const cx = Math.floor(px / CELL_SIZE);
        const cz = Math.floor(pz / CELL_SIZE);
        if (cx === lastCx && cz === lastCz) continue;
        lastCx = cx;
        lastCz = cz;

        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const list = this.grid.get(this.cellKey(cx + ox, cz + oz));
            if (!list) continue;
            for (let k = 0; k < list.length; k++) {
              const idx = list[k];
              if (this.visitedStamp[idx] === token) continue;
              this.visitedStamp[idx] = token;
              testBox(this.boxes[idx]);
            }
          }
        }
      }
    } else {
      for (let i = 0; i < this.boxes.length; i++) {
        testBox(this.boxes[i]);
      }
    }

    for (let i = 0; i < this.dynamicBoxes.length; i++) {
      testBox(this.dynamicBoxes[i]);
    }

    if (!hitFound) return null;

    return {
      distance: bestDist,
      point: new THREE.Vector3(
        origin.x + direction.x * bestDist,
        origin.y + direction.y * bestDist,
        origin.z + direction.z * bestDist,
      ),
      normal: new THREE.Vector3(bestNormalX, bestNormalY, bestNormalZ),
      colliderId: bestId,
      materialType: bestMaterial,
    };
  }

  public hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;

    const dir = new THREE.Vector3(dx / dist, dy / dist, dz / dist);
    const hit = this.raycastWorld(from, dir, dist - 0.15);
    return hit === null;
  }

  public raySphereIntersect(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    center: THREE.Vector3,
    radius: number,
    maxDist: number,
  ): number | null {
    const ocX = origin.x - center.x;
    const ocY = origin.y - center.y;
    const ocZ = origin.z - center.z;
    const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
    const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t = -b - sqrtD;
    if (t > 0 && t < maxDist) return t;
    const t2 = -b + sqrtD;
    if (t2 > 0 && t2 < maxDist) return t2;
    return null;
  }
}
