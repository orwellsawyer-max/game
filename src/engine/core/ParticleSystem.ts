import * as THREE from 'three';
import { ImpactSurfaceMaterial } from '../types';

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  thickness: number;
  stretch: number;
  color: THREE.Color;
  bounce: boolean;
  restitution: number;
  floorY: number;
}

interface DebrisParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  sx: number;
  sy: number;
  sz: number;
  color: THREE.Color;
  bounce: boolean;
  restitution: number;
  floorY: number;
}

interface PuffParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  buoyancy: number;
  drag: number;
  life: number;
  maxLife: number;
  startSize: number;
  peakSize: number;
  rot: number;
  rotSpeed: number;
  color: THREE.Color;
}

interface PooledBeam {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseRadius: number;
}

interface PooledRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface PooledFlash {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

const MAX_SPARKS = 180;
const MAX_DEBRIS = 150;
const MAX_CRYSTALS = 100;
const MAX_PUFFS = 110;
const MAX_BEAMS = 16;
const MAX_RINGS = 8;
const MAX_FLASHES = 24;

function pickPalette(palette: readonly number[]): number {
  return palette[(Math.random() * palette.length) | 0];
}

function createFlashTexture(isRing: boolean): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);

  if (isRing) {
    const grad = ctx.createRadialGradient(half, half, half * 0.25, half, half, half * 0.96);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.86, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else {
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half * 0.94);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.78)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle crisp 4-point star flare
    ctx.save();
    ctx.translate(half, half);
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI / 2);
      const flare = ctx.createLinearGradient(-half, 0, half, 0);
      flare.addColorStop(0, 'rgba(255,255,255,0)');
      flare.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      flare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = flare;
      ctx.fillRect(-half * 0.9, -2.2, half * 1.8, 4.4);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const CONCRETE_DEBRIS_COLORS = [0x94a3b8, 0x78716c, 0xa8a29e, 0x64748b] as const;
const CONCRETE_PUFF_COLORS = [0xd6d3d1, 0xa8a29e, 0x9ca3af] as const;

const WALL_SPARK_COLORS = [0xfbbf24, 0xf59e0b, 0xfef08a] as const;
const WALL_DEBRIS_COLORS = [0x475569, 0x64748b, 0x334155] as const;
const WALL_PUFF_COLORS = [0x94a3b8, 0xcbd5e1] as const;

const STEEL_SPARK_COLORS = [0xffffff, 0xfef08a, 0xfbbf24, 0xf97316] as const;

const PILLAR_SPARK_COLORS = [0xf59e0b, 0xfde68a, 0xfb923c] as const;
const PILLAR_DEBRIS_COLORS = [0x334155, 0x475569, 0x64748b] as const;

const CRATE_DEBRIS_COLORS = [0xd97706, 0xb45309, 0x92400e, 0xca8a04] as const;
const CRATE_PUFF_COLORS = [0xd6b88c, 0xb89b72] as const;

const CRYO_CRYSTAL_COLORS = [0xffffff, 0xe0f2fe, 0xbae6fd, 0x38bdf8] as const;
const CRYO_PUFF_COLORS = [0xe0f2fe, 0xbae6fd, 0x7dd3fc] as const;

const OBSIDIAN_CRYSTAL_COLORS = [0x1e1b2e, 0x3b1d4a, 0x0f172a, 0x4c1d95] as const;
const OBSIDIAN_SPARK_COLORS = [0xf43f5e, 0xe879f9, 0xfb7185, 0xfda4af] as const;
const OBSIDIAN_PUFF_COLORS = [0x334155, 0x1e293b] as const;

const GLASS_CRYSTAL_COLORS = [0xffffff, 0xe0f2fe, 0xbae6fd, 0x93c5fd] as const;

const BARREL_SPARK_COLORS = [0xfef08a, 0xf97316, 0xef4444, 0xfbbf24] as const;
const BARREL_DEBRIS_COLORS = [0x991b1b, 0x7f1d1d, 0x374151] as const;
const BARREL_PUFF_COLORS = [0x374151, 0x1f2937] as const;

const SHIELD_SPARK_COLORS = [0xe0f2fe, 0x22d3ee, 0x38bdf8, 0x67e8f9] as const;

const ARMOR_SPARK_COLORS = [0xfef08a, 0xf59e0b, 0xfb923c] as const;
const ARMOR_DEBRIS_COLORS = [0x475569, 0x64748b, 0x94a3b8] as const;
const CRIT_SPARK_COLORS = [0xffffff, 0xef4444, 0xfbbf24, 0xf87171] as const;

export class ParticleSystem {
  private scene: THREE.Scene;

  private sparks: SparkParticle[] = [];
  private sparkCursor = 0;
  private instancedSparks: THREE.InstancedMesh;
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.MeshBasicMaterial;

  private debris: DebrisParticle[] = [];
  private debrisCursor = 0;
  private instancedDebris: THREE.InstancedMesh;
  private debrisGeo: THREE.BufferGeometry;
  private debrisMat: THREE.MeshLambertMaterial;

  private crystals: DebrisParticle[] = [];
  private crystalCursor = 0;
  private instancedCrystals: THREE.InstancedMesh;
  private crystalGeo: THREE.BufferGeometry;
  private crystalMat: THREE.MeshPhongMaterial;

  private puffs: PuffParticle[] = [];
  private puffCursor = 0;
  private instancedPuffs: THREE.InstancedMesh;
  private puffGeo: THREE.BufferGeometry;
  private puffMat: THREE.MeshLambertMaterial;

  private beams: PooledBeam[] = [];
  private beamCursor = 0;
  private beamGeo: THREE.CylinderGeometry;

  private rings: PooledRing[] = [];
  private ringCursor = 0;
  private ringGeo: THREE.RingGeometry;

  private flashes: PooledFlash[] = [];
  private flashCursor = 0;
  private flashGeo: THREE.PlaneGeometry;
  private starFlashTex: THREE.CanvasTexture;
  private ringFlashTex: THREE.CanvasTexture;

  // Zero-GC scratch objects
  private _dummy = new THREE.Object3D();
  private _color = new THREE.Color();
  private _start = new THREE.Vector3();
  private _end = new THREE.Vector3();
  private _mid = new THREE.Vector3();
  private _dir = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);
  private _zAxis = new THREE.Vector3(0, 0, 1);
  private _quat = new THREE.Quaternion();
  private _nrm = new THREE.Vector3();
  private _tangentA = new THREE.Vector3();
  private _tangentB = new THREE.Vector3();
  private _velDir = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Velocity-aligned additive sparks
    this.sparkGeo = new THREE.OctahedronGeometry(0.058, 0);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.instancedSparks = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_SPARKS);
    this.instancedSparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedSparks.frustumCulled = false;
    this.instancedSparks.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_SPARKS * 3),
      3,
    );
    this.instancedSparks.instanceColor.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 14,
        drag: 1.5,
        life: 0,
        maxLife: 1,
        thickness: 1,
        stretch: 2,
        color: new THREE.Color(0xffffff),
        bounce: true,
        restitution: 0.45,
        floorY: 0.04,
      });
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.setScalar(0);
      this._dummy.updateMatrix();
      this.instancedSparks.setMatrixAt(i, this._dummy.matrix);
      this.instancedSparks.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.instancedSparks.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instancedSparks);

    // 2. Solid tumbling material debris (concrete chips, splinters, armor plates)
    this.debrisGeo = new THREE.DodecahedronGeometry(0.068, 0);
    this.debrisMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.instancedDebris = new THREE.InstancedMesh(this.debrisGeo, this.debrisMat, MAX_DEBRIS);
    this.instancedDebris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedDebris.frustumCulled = false;
    this.instancedDebris.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_DEBRIS * 3),
      3,
    );
    this.instancedDebris.instanceColor.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris.push(this.makeEmptyDebris());
      this.instancedDebris.setMatrixAt(i, this._dummy.matrix);
      this.instancedDebris.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.instancedDebris.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instancedDebris);

    // 3. Specular translucent crystal shards (glass, cryo ice, obsidian basalt glass)
    this.crystalGeo = new THREE.OctahedronGeometry(0.078, 0);
    this.crystalMat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      emissive: 0x0b1622,
      specular: 0xffffff,
      shininess: 120,
      transparent: true,
      opacity: 0.84,
      flatShading: true,
    });
    this.instancedCrystals = new THREE.InstancedMesh(
      this.crystalGeo,
      this.crystalMat,
      MAX_CRYSTALS,
    );
    this.instancedCrystals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedCrystals.frustumCulled = false;
    this.instancedCrystals.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_CRYSTALS * 3),
      3,
    );
    this.instancedCrystals.instanceColor.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_CRYSTALS; i++) {
      this.crystals.push(this.makeEmptyDebris());
      this.instancedCrystals.setMatrixAt(i, this._dummy.matrix);
      this.instancedCrystals.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.instancedCrystals.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instancedCrystals);

    // 4. Soft expanding dust / frost vapor / ash puffs
    this.puffGeo = new THREE.IcosahedronGeometry(0.16, 1);
    this.puffMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.instancedPuffs = new THREE.InstancedMesh(this.puffGeo, this.puffMat, MAX_PUFFS);
    this.instancedPuffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedPuffs.frustumCulled = false;
    this.instancedPuffs.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_PUFFS * 3),
      3,
    );
    this.instancedPuffs.instanceColor.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffs.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        buoyancy: 0.6,
        drag: 4.0,
        life: 0,
        maxLife: 1,
        startSize: 0.6,
        peakSize: 1.8,
        rot: 0,
        rotSpeed: 1,
        color: new THREE.Color(0xffffff),
      });
      this.instancedPuffs.setMatrixAt(i, this._dummy.matrix);
      this.instancedPuffs.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.instancedPuffs.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instancedPuffs);

    // 5. Tracer beams
    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    for (let i = 0; i < MAX_BEAMS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.beamGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.beams.push({ active: false, mesh, mat, life: 0, maxLife: 0.1, baseRadius: 0.02 });
    }

    // 6. Shockwave ground rings
    this.ringGeo = new THREE.RingGeometry(0.75, 1.0, 20);
    for (let i = 0; i < MAX_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.rings.push({ active: false, mesh, mat, life: 0, maxLife: 0.4, maxRadius: 5 });
    }

    // 7. Normal-aligned surface impact flashes / plasma ripples
    this.flashGeo = new THREE.PlaneGeometry(1, 1);
    this.starFlashTex = createFlashTexture(false);
    this.ringFlashTex = createFlashTexture(true);
    for (let i = 0; i < MAX_FLASHES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.starFlashTex,
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.flashGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.flashes.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.08,
        startScale: 0.3,
        endScale: 0.7,
        baseOpacity: 0.95,
      });
    }
  }

  private makeEmptyDebris(): DebrisParticle {
    return {
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      gravity: 18,
      drag: 0.8,
      life: 0,
      maxLife: 1,
      sx: 1,
      sy: 1,
      sz: 1,
      color: new THREE.Color(0xffffff),
      bounce: true,
      restitution: 0.3,
      floorY: 0.04,
    };
  }

  private buildTangentBasis(nx: number, ny: number, nz: number): void {
    this._nrm.set(nx, ny, nz);
    if (this._nrm.lengthSq() < 0.0001) {
      this._nrm.set(0, 1, 0);
    } else {
      this._nrm.normalize();
    }
    if (Math.abs(this._nrm.y) < 0.92) {
      this._tangentA.set(0, 1, 0).cross(this._nrm).normalize();
    } else {
      this._tangentA.set(1, 0, 0).cross(this._nrm).normalize();
    }
    this._tangentB.crossVectors(this._nrm, this._tangentA).normalize();
  }

  private allocSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    drag: number,
    life: number,
    thickness: number,
    stretch: number,
    hexColor: number,
    bounce = true,
    restitution = 0.5,
  ): void {
    let slot: SparkParticle | null = null;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (!this.sparks[i].active) {
        slot = this.sparks[i];
        break;
      }
    }
    if (!slot) {
      slot = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
    }

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.drag = drag;
    slot.life = life;
    slot.maxLife = life;
    slot.thickness = thickness;
    slot.stretch = stretch;
    slot.color.setHex(hexColor);
    slot.bounce = bounce;
    slot.restitution = restitution;
    slot.floorY = 0.04;
  }

  private allocDebrisOrCrystal(
    pool: DebrisParticle[],
    isCrystal: boolean,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    drag: number,
    life: number,
    sx: number,
    sy: number,
    sz: number,
    hexColor: number,
    bounce: boolean,
    restitution: number,
  ): void {
    const maxLen = pool.length;
    let slot: DebrisParticle | null = null;
    for (let i = 0; i < maxLen; i++) {
      if (!pool[i].active) {
        slot = pool[i];
        break;
      }
    }
    if (!slot) {
      if (isCrystal) {
        slot = pool[this.crystalCursor];
        this.crystalCursor = (this.crystalCursor + 1) % maxLen;
      } else {
        slot = pool[this.debrisCursor];
        this.debrisCursor = (this.debrisCursor + 1) % maxLen;
      }
    }

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rx = Math.random() * Math.PI * 2;
    slot.ry = Math.random() * Math.PI * 2;
    slot.rz = Math.random() * Math.PI * 2;
    slot.vrx = (Math.random() - 0.5) * 18;
    slot.vry = (Math.random() - 0.5) * 18;
    slot.vrz = (Math.random() - 0.5) * 18;
    slot.gravity = gravity;
    slot.drag = drag;
    slot.life = life;
    slot.maxLife = life;
    slot.sx = sx;
    slot.sy = sy;
    slot.sz = sz;
    slot.color.setHex(hexColor);
    slot.bounce = bounce;
    slot.restitution = restitution;
    slot.floorY = 0.04;
  }

  private allocPuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    buoyancy: number,
    drag: number,
    life: number,
    startSize: number,
    peakSize: number,
    hexColor: number,
  ): void {
    let slot: PuffParticle | null = null;
    for (let i = 0; i < MAX_PUFFS; i++) {
      if (!this.puffs[i].active) {
        slot = this.puffs[i];
        break;
      }
    }
    if (!slot) {
      slot = this.puffs[this.puffCursor];
      this.puffCursor = (this.puffCursor + 1) % MAX_PUFFS;
    }

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.buoyancy = buoyancy;
    slot.drag = drag;
    slot.life = life;
    slot.maxLife = life;
    slot.startSize = startSize;
    slot.peakSize = peakSize;
    slot.rot = Math.random() * Math.PI * 2;
    slot.rotSpeed = (Math.random() - 0.5) * 2.2;
    slot.color.setHex(hexColor);
  }

  private allocFlash(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration: number,
    isRing = false,
    baseOpacity = 0.92,
  ): void {
    this._nrm.set(nx, ny, nz);
    if (this._nrm.lengthSq() < 0.0001) this._nrm.set(0, 1, 0);
    else this._nrm.normalize();

    const f = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % MAX_FLASHES;

    f.active = true;
    f.life = duration;
    f.maxLife = duration;
    f.startScale = startScale;
    f.endScale = endScale;
    f.baseOpacity = baseOpacity;

    const targetTex = isRing ? this.ringFlashTex : this.starFlashTex;
    if (f.mat.map !== targetTex) {
      f.mat.map = targetTex;
      f.mat.needsUpdate = true;
    }
    f.mat.color.setHex(colorHex);
    f.mat.opacity = baseOpacity;

    f.mesh.position.set(
      x + this._nrm.x * 0.032,
      y + this._nrm.y * 0.032,
      z + this._nrm.z * 0.032,
    );
    this._quat.setFromUnitVectors(this._zAxis, this._nrm);
    f.mesh.quaternion.copy(this._quat);
    f.mesh.rotateZ(Math.random() * Math.PI * 2);
    f.mesh.scale.setScalar(startScale);
    f.mesh.visible = true;
  }

  private emitConeSparks(
    x: number,
    y: number,
    z: number,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    tangentSpread: number,
    gravity: number,
    drag: number,
    minLife: number,
    maxLife: number,
    thickness: number,
    stretch: number,
    palette: readonly number[],
    bounce: boolean,
    restitution: number,
    weaponTintHex?: number,
    weaponTintChance = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const nSpd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const tA = (Math.random() - 0.5) * 2 * tangentSpread;
      const tB = (Math.random() - 0.5) * 2 * tangentSpread;

      const vx = this._nrm.x * nSpd + this._tangentA.x * tA + this._tangentB.x * tB;
      const vy = this._nrm.y * nSpd + this._tangentA.y * tA + this._tangentB.y * tB;
      const vz = this._nrm.z * nSpd + this._tangentA.z * tA + this._tangentB.z * tB;

      const col =
        weaponTintHex !== undefined && Math.random() < weaponTintChance
          ? weaponTintHex
          : pickPalette(palette);

      this.allocSpark(
        x + this._nrm.x * 0.02,
        y + this._nrm.y * 0.02,
        z + this._nrm.z * 0.02,
        vx,
        vy,
        vz,
        gravity,
        drag,
        minLife + Math.random() * (maxLife - minLife),
        thickness * (0.8 + Math.random() * 0.5),
        stretch * (0.75 + Math.random() * 0.55),
        col,
        bounce,
        restitution,
      );
    }
  }

  private emitConeDebris(
    pool: DebrisParticle[],
    isCrystal: boolean,
    x: number,
    y: number,
    z: number,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    tangentSpread: number,
    gravity: number,
    drag: number,
    minLife: number,
    maxLife: number,
    baseSx: number,
    baseSy: number,
    baseSz: number,
    palette: readonly number[],
    bounce: boolean,
    restitution: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const nSpd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const tA = (Math.random() - 0.5) * 2 * tangentSpread;
      const tB = (Math.random() - 0.5) * 2 * tangentSpread;

      const vx = this._nrm.x * nSpd + this._tangentA.x * tA + this._tangentB.x * tB;
      const vy = this._nrm.y * nSpd + this._tangentA.y * tA + this._tangentB.y * tB + 0.65;
      const vz = this._nrm.z * nSpd + this._tangentA.z * tA + this._tangentB.z * tB;

      const jitter = 0.65 + Math.random() * 0.7;
      this.allocDebrisOrCrystal(
        pool,
        isCrystal,
        x + this._nrm.x * 0.03,
        y + this._nrm.y * 0.03,
        z + this._nrm.z * 0.03,
        vx,
        vy,
        vz,
        gravity,
        drag,
        minLife + Math.random() * (maxLife - minLife),
        baseSx * jitter,
        baseSy * (0.7 + Math.random() * 0.6),
        baseSz * jitter,
        pickPalette(palette),
        bounce,
        restitution,
      );
    }
  }

  private emitPuffs(
    x: number,
    y: number,
    z: number,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    tangentSpread: number,
    buoyancy: number,
    drag: number,
    minLife: number,
    maxLife: number,
    startSize: number,
    peakSize: number,
    palette: readonly number[],
  ): void {
    for (let i = 0; i < count; i++) {
      const nSpd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const tA = (Math.random() - 0.5) * 2 * tangentSpread;
      const tB = (Math.random() - 0.5) * 2 * tangentSpread;
      const vx = this._nrm.x * nSpd + this._tangentA.x * tA + this._tangentB.x * tB;
      const vy = this._nrm.y * nSpd + this._tangentA.y * tA + this._tangentB.y * tB;
      const vz = this._nrm.z * nSpd + this._tangentA.z * tA + this._tangentB.z * tB;
      const scaleMul = 0.78 + Math.random() * 0.52;

      this.allocPuff(
        x + this._nrm.x * 0.05 + (Math.random() - 0.5) * 0.08,
        y + this._nrm.y * 0.05 + (Math.random() - 0.5) * 0.08,
        z + this._nrm.z * 0.05 + (Math.random() - 0.5) * 0.08,
        vx,
        vy,
        vz,
        buoyancy,
        drag,
        minLife + Math.random() * (maxLife - minLife),
        startSize * scaleMul,
        peakSize * scaleMul,
        pickPalette(palette),
      );
    }
  }

  /**
   * Surface-material-driven Three.js particle impact feedback.
   * Each material produces a distinct combination of spark streaks, solid debris chips,
   * specular crystal shards, dust/vapor plumes, and normal-aligned surface flashes.
   */
  public spawnSurfaceImpact(
    surface: ImpactSurfaceMaterial,
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    weaponColorHex = 0xf59e0b,
    intensity = 1.0,
  ): void {
    this.buildTangentBasis(nx, ny, nz);
    const scale = Math.max(0.45, Math.min(2.0, intensity));
    const nCount = (base: number) => Math.max(1, Math.round(base * scale));

    switch (surface) {
      case 'concrete': {
        // Masonry chips + billowing gray-tan dust cloud + tiny muted ember flecks
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          nCount(6),
          2.2,
          5.2,
          2.6,
          19,
          0.9,
          0.32,
          0.56,
          0.95,
          0.8,
          0.9,
          CONCRETE_DEBRIS_COLORS,
          true,
          0.22,
        );
        this.emitPuffs(
          x,
          y,
          z,
          nCount(4),
          0.9,
          2.1,
          1.4,
          0.85,
          4.2,
          0.35,
          0.62,
          0.55 * scale,
          1.75 * scale,
          CONCRETE_PUFF_COLORS,
        );
        this.emitConeSparks(
          x,
          y,
          z,
          Math.max(1, Math.round(2 * scale)),
          2.5,
          4.8,
          2.2,
          16,
          2.4,
          0.1,
          0.18,
          0.55,
          1.6,
          WALL_SPARK_COLORS,
          false,
          0.2,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xe7e5e4, 0.2 * scale, 0.48 * scale, 0.065, false, 0.72);
        break;
      }

      case 'wall': {
        // Reinforced bunker cladding: dark composite chips + crisp sparks + subtle dust
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(4),
          4.2,
          8.5,
          3.4,
          14,
          1.4,
          0.16,
          0.28,
          0.8,
          2.8,
          WALL_SPARK_COLORS,
          true,
          0.48,
          weaponColorHex,
          0.2,
        );
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          nCount(4),
          2.5,
          5.5,
          2.4,
          18,
          0.8,
          0.28,
          0.48,
          0.85,
          0.6,
          0.85,
          WALL_DEBRIS_COLORS,
          true,
          0.3,
        );
        this.emitPuffs(
          x,
          y,
          z,
          Math.max(1, Math.round(2 * scale)),
          0.8,
          1.8,
          1.1,
          0.7,
          4.4,
          0.28,
          0.48,
          0.45 * scale,
          1.35 * scale,
          WALL_PUFF_COLORS,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xfde68a, 0.22 * scale, 0.52 * scale, 0.06, false, 0.85);
        break;
      }

      case 'steel':
      case 'catwalk': {
        // Pure metallic ricochet: high-velocity white-hot/gold-orange streaks, high bounce, zero dust
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(9),
          6.8,
          14.5,
          5.2,
          15,
          1.1,
          0.2,
          0.4,
          0.88,
          4.4,
          STEEL_SPARK_COLORS,
          true,
          0.62,
          weaponColorHex,
          0.18,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xfef08a, 0.28 * scale, 0.68 * scale, 0.065, false, 0.98);
        break;
      }

      case 'pillar': {
        // Heavy structural column: dense mineral/metal chunks + amber sparks + smoke puff
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(5),
          4.5,
          9.2,
          3.6,
          15,
          1.3,
          0.18,
          0.32,
          0.82,
          3.2,
          PILLAR_SPARK_COLORS,
          true,
          0.5,
        );
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          nCount(5),
          2.8,
          6.0,
          2.5,
          20,
          0.7,
          0.3,
          0.55,
          1.05,
          0.85,
          0.95,
          PILLAR_DEBRIS_COLORS,
          true,
          0.32,
        );
        this.emitPuffs(
          x,
          y,
          z,
          Math.max(1, Math.round(2 * scale)),
          0.9,
          1.8,
          1.2,
          0.6,
          4.0,
          0.3,
          0.52,
          0.5 * scale,
          1.45 * scale,
          WALL_PUFF_COLORS,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xfbbf24, 0.24 * scale, 0.56 * scale, 0.06, false, 0.88);
        break;
      }

      case 'crate': {
        // Polymer/wood cargo crate: elongated splinters + warm tan sawdust puffs
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          nCount(7),
          2.6,
          6.2,
          3.1,
          16,
          1.1,
          0.34,
          0.6,
          0.45,
          1.85,
          0.28,
          CRATE_DEBRIS_COLORS,
          true,
          0.34,
        );
        this.emitPuffs(
          x,
          y,
          z,
          nCount(3),
          0.8,
          2.0,
          1.3,
          0.75,
          4.3,
          0.32,
          0.56,
          0.5 * scale,
          1.55 * scale,
          CRATE_PUFF_COLORS,
        );
        this.emitConeSparks(
          x,
          y,
          z,
          Math.max(1, Math.round(2 * scale)),
          3.0,
          5.6,
          2.5,
          14,
          2.0,
          0.1,
          0.18,
          0.6,
          1.8,
          WALL_SPARK_COLORS,
          false,
          0.25,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xfde047, 0.2 * scale, 0.45 * scale, 0.055, false, 0.78);
        break;
      }

      case 'cryo': {
        // Sub-zero ice conduit: specular cyan/white ice crystals + cool lingering frost mist + cold ring flash
        this.emitConeDebris(
          this.crystals,
          true,
          x,
          y,
          z,
          nCount(8),
          3.2,
          7.4,
          3.4,
          17,
          0.6,
          0.34,
          0.62,
          0.55,
          1.75,
          0.55,
          CRYO_CRYSTAL_COLORS,
          true,
          0.48,
        );
        this.emitPuffs(
          x,
          y,
          z,
          nCount(4),
          0.8,
          2.1,
          1.6,
          -0.45, // Cold vapor settles gently
          3.6,
          0.42,
          0.74,
          0.6 * scale,
          2.1 * scale,
          CRYO_PUFF_COLORS,
        );
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(3),
          4.0,
          7.8,
          3.0,
          10,
          1.6,
          0.14,
          0.26,
          0.72,
          2.5,
          CRYO_CRYSTAL_COLORS,
          true,
          0.45,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0x38bdf8, 0.22 * scale, 0.66 * scale, 0.095, true, 0.88);
        break;
      }

      case 'obsidian': {
        // Volcanic basalt monolith: razor-sharp black glass shards + glowing magenta/crimson embers + dark ash plume
        this.emitConeDebris(
          this.crystals,
          true,
          x,
          y,
          z,
          nCount(6),
          3.0,
          6.8,
          3.0,
          18,
          0.7,
          0.32,
          0.58,
          0.8,
          1.55,
          0.28,
          OBSIDIAN_CRYSTAL_COLORS,
          true,
          0.38,
        );
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(6),
          3.8,
          8.6,
          3.8,
          9,
          1.2,
          0.22,
          0.42,
          0.85,
          2.9,
          OBSIDIAN_SPARK_COLORS,
          true,
          0.45,
        );
        this.emitPuffs(
          x,
          y,
          z,
          Math.max(1, Math.round(2 * scale)),
          0.7,
          1.6,
          1.1,
          1.1,
          3.9,
          0.32,
          0.56,
          0.48 * scale,
          1.55 * scale,
          OBSIDIAN_PUFF_COLORS,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xf43f5e, 0.24 * scale, 0.6 * scale, 0.08, false, 0.9);
        break;
      }

      case 'glass': {
        // Reinforced glass prism shatter: abundant bright sky-blue/white shards + sharp white glint, zero smoke
        this.emitConeDebris(
          this.crystals,
          true,
          x,
          y,
          z,
          nCount(10),
          3.6,
          8.4,
          4.2,
          16,
          0.5,
          0.36,
          0.68,
          0.95,
          1.65,
          0.18,
          GLASS_CRYSTAL_COLORS,
          true,
          0.58,
        );
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(4),
          4.5,
          9.0,
          3.8,
          12,
          1.5,
          0.12,
          0.24,
          0.7,
          2.6,
          GLASS_CRYSTAL_COLORS,
          true,
          0.55,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xffffff, 0.25 * scale, 0.72 * scale, 0.075, false, 0.96);
        break;
      }

      case 'barrel': {
        // Volatile fuel drum: fierce orange-red sparks + charred crimson metal flakes + dark soot puff
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(8),
          5.2,
          11.0,
          4.4,
          13,
          1.2,
          0.18,
          0.35,
          0.95,
          3.6,
          BARREL_SPARK_COLORS,
          true,
          0.5,
        );
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          Math.max(1, Math.round(3 * scale)),
          2.8,
          5.8,
          2.5,
          18,
          0.8,
          0.26,
          0.46,
          0.85,
          0.32,
          0.85,
          BARREL_DEBRIS_COLORS,
          true,
          0.35,
        );
        this.emitPuffs(
          x,
          y,
          z,
          Math.max(1, Math.round(2 * scale)),
          0.9,
          1.8,
          1.1,
          1.4,
          3.8,
          0.28,
          0.48,
          0.48 * scale,
          1.45 * scale,
          BARREL_PUFF_COLORS,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xf97316, 0.28 * scale, 0.7 * scale, 0.075, false, 0.95);
        break;
      }

      case 'shield': {
        // Energy barrier impact: electric cyan plasma streaks + normal-aligned expanding shock ring, zero solid debris
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(8),
          4.2,
          9.5,
          5.6,
          4,
          2.2,
          0.16,
          0.3,
          0.88,
          3.4,
          SHIELD_SPARK_COLORS,
          false,
          0.2,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0x22d3ee, 0.2 * scale, 0.95 * scale, 0.13, true, 0.95);
        break;
      }

      case 'enemy_crit': {
        // Headshot / critical hit: crimson-gold arc sparks + hot titanium shrapnel + sharp crit star flash
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(9),
          5.4,
          11.2,
          4.6,
          12,
          1.3,
          0.18,
          0.34,
          1.0,
          3.9,
          CRIT_SPARK_COLORS,
          true,
          0.45,
        );
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          nCount(4),
          3.0,
          6.5,
          2.8,
          18,
          0.7,
          0.25,
          0.45,
          0.95,
          0.32,
          0.9,
          ARMOR_DEBRIS_COLORS,
          true,
          0.4,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xef4444, 0.32 * scale, 0.82 * scale, 0.085, false, 0.98);
        break;
      }

      case 'enemy_armor':
      default: {
        // Armored droid chassis hit: amber-orange titanium sparks + metallic armor flakes
        this.emitConeSparks(
          x,
          y,
          z,
          nCount(6),
          4.5,
          9.4,
          3.8,
          13,
          1.4,
          0.16,
          0.3,
          0.85,
          3.2,
          ARMOR_SPARK_COLORS,
          true,
          0.48,
          weaponColorHex,
          0.15,
        );
        this.emitConeDebris(
          this.debris,
          false,
          x,
          y,
          z,
          Math.max(1, Math.round(3 * scale)),
          2.6,
          5.5,
          2.4,
          18,
          0.8,
          0.24,
          0.42,
          0.95,
          0.28,
          0.9,
          ARMOR_DEBRIS_COLORS,
          true,
          0.38,
        );
        this.allocFlash(x, y, z, nx, ny, nz, 0xf59e0b, 0.24 * scale, 0.58 * scale, 0.065, false, 0.9);
        break;
      }
    }
  }

  public spawnImpactSparks(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    colorHex: number,
    count = 5,
  ): void {
    this.buildTangentBasis(nx, ny, nz);
    const n = Math.min(8, Math.max(1, count));
    const palette = [colorHex, 0xffffff] as const;
    this.emitConeSparks(
      x,
      y,
      z,
      n,
      4.0,
      8.2,
      3.5,
      14,
      1.3,
      0.16,
      0.32,
      0.82,
      3.0,
      palette,
      true,
      0.5,
    );
    this.allocFlash(x, y, z, nx, ny, nz, colorHex, 0.2, 0.5, 0.06, false, 0.85);
  }

  public spawnSlideSparks(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
  ): void {
    for (let i = 0; i < 2; i++) {
      const col = i === 0 ? 0x38bdf8 : 0xf59e0b;
      this.allocSpark(
        x + (Math.random() - 0.5) * 0.4,
        y + 0.08,
        z + (Math.random() - 0.5) * 0.4,
        -dirX * (2.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 2.2,
        1.4 + Math.random() * 2.2,
        -dirZ * (2.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 2.2,
        13,
        1.4,
        0.16 + Math.random() * 0.14,
        0.75,
        2.6,
        col,
        true,
        0.45,
      );
    }
  }

  public spawnShieldShatter(x: number, y: number, z: number): void {
    for (let i = 0; i < 14; i++) {
      const theta = Math.random() * Math.PI * 2;
      const spd = 4.0 + Math.random() * 5.2;
      this.allocSpark(
        x,
        y,
        z,
        Math.cos(theta) * spd,
        1.5 + Math.random() * 4.2,
        Math.sin(theta) * spd,
        10,
        1.5,
        0.26 + Math.random() * 0.22,
        1.05,
        3.2,
        i % 2 === 0 ? 0x22d3ee : 0xe0f2fe,
        true,
        0.45,
      );
    }
    this.allocRing(x, y, z, 2.8, 0x22d3ee, 0.28);
  }

  private allocRing(
    x: number,
    y: number,
    z: number,
    radius: number,
    colorHex: number,
    duration: number,
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    r.active = true;
    r.life = duration;
    r.maxLife = duration;
    r.maxRadius = radius;
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.85;
    r.mesh.position.set(x, y, z);
    r.mesh.scale.setScalar(0.4);
    r.mesh.visible = true;
  }

  public spawnEmpPulse(x: number, y: number, z: number, radius = 8.0): void {
    for (let i = 0; i < 20; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const spd = 5 + Math.random() * (radius * 1.9);
      this.allocSpark(
        x,
        y + 0.25,
        z,
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd * 0.55 + 1.5,
        Math.sin(phi) * Math.sin(theta) * spd,
        4,
        1.8,
        0.32 + Math.random() * 0.3,
        1.35 + Math.random() * 0.9,
        3.5,
        i % 3 === 0 ? 0xe0f2fe : 0x06b6d4,
        false,
        0.2,
      );
    }
    this.allocRing(x, y + 0.14, z, radius, 0x22d3ee, 0.42);
  }

  public spawnThermiteEmbers(x: number, y: number, z: number, radius: number): void {
    for (let i = 0; i < 4; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius * 0.88;
      this.allocSpark(
        x + Math.cos(angle) * dist,
        y + 0.15,
        z + Math.sin(angle) * dist,
        (Math.random() - 0.5) * 1.4,
        2.6 + Math.random() * 3.0,
        (Math.random() - 0.5) * 1.4,
        -1.5,
        0.8,
        0.3 + Math.random() * 0.3,
        0.95,
        2.2,
        i % 2 === 0 ? 0xf97316 : 0xfacc15,
        false,
        0.2,
      );
    }
  }

  public spawnExplosion(x: number, y: number, z: number, radius = 5.5, colorHex = 0xf97316): void {
    for (let i = 0; i < 22; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.85;
      const spd = 4.5 + Math.random() * (radius * 2.1);
      const vx = Math.sin(phi) * Math.cos(theta) * spd;
      const vy = Math.cos(phi) * spd * 0.8 + 2.5;
      const vz = Math.sin(phi) * Math.sin(theta) * spd;
      const col = i % 3 === 0 ? 0xfef08a : i % 2 === 0 ? colorHex : 0xef4444;
      this.allocSpark(
        x,
        y + 0.3,
        z,
        vx,
        vy,
        vz,
        9,
        1.2,
        0.28 + Math.random() * 0.34,
        1.5 + Math.random() * 1.2,
        3.2,
        col,
        true,
        0.35,
      );
    }
    for (let i = 0; i < 10; i++) {
      const theta = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * (radius * 1.1);
      this.allocPuff(
        x + Math.cos(theta) * 0.4,
        y + 0.35,
        z + Math.sin(theta) * 0.4,
        Math.cos(theta) * spd,
        1.4 + Math.random() * 3.2,
        Math.sin(theta) * spd,
        1.6,
        3.2,
        0.55 + Math.random() * 0.4,
        1.2,
        3.4,
        i % 2 === 0 ? 0x374151 : 0x52525b,
      );
    }
    this.allocRing(x, y + 0.12, z, radius, colorHex, 0.36);
  }

  public spawnTracerBeam(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    radius = 0.025,
    duration = 0.1,
  ): void {
    this._start.copy(start);
    this._end.copy(end);
    this._dir.subVectors(this._end, this._start);
    const length = this._dir.length();
    if (length < 0.05) return;

    this._dir.divideScalar(length);
    this._mid.addVectors(this._start, this._end).multiplyScalar(0.5);
    this._quat.setFromUnitVectors(this._up, this._dir);

    const b = this.beams[this.beamCursor];
    this.beamCursor = (this.beamCursor + 1) % MAX_BEAMS;

    b.active = true;
    b.life = duration;
    b.maxLife = duration;
    b.baseRadius = radius;
    b.mat.color.setHex(colorHex);
    b.mat.opacity = 0.9;
    b.mesh.position.copy(this._mid);
    b.mesh.quaternion.copy(this._quat);
    b.mesh.scale.set(radius, length, radius);
    b.mesh.visible = true;
  }

  private updateDebrisPool(
    pool: DebrisParticle[],
    instanced: THREE.InstancedMesh,
    dt: number,
  ): void {
    let dirty = false;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;

      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        instanced.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.vy -= p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      if (p.bounce && p.y < p.floorY) {
        p.y = p.floorY;
        p.vy = Math.abs(p.vy) * p.restitution;
        p.vx *= 0.68;
        p.vz *= 0.68;
        p.vrx *= 0.6;
        p.vry *= 0.6;
        p.vrz *= 0.6;
      }

      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      const t = 1 - p.life / p.maxLife;
      const shrink = t > 0.72 ? (1 - t) / 0.28 : 1.0;

      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.rx, p.ry, p.rz);
      this._dummy.scale.set(p.sx * shrink, p.sy * shrink, p.sz * shrink);
      this._dummy.updateMatrix();
      instanced.setMatrixAt(i, this._dummy.matrix);
      instanced.setColorAt(i, p.color);
    }

    if (dirty) {
      instanced.instanceMatrix.needsUpdate = true;
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    }
  }

  public update(dt: number): void {
    // 1. Update velocity-aligned additive sparks
    let sparksDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;

      sparksDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.instancedSparks.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.vy -= p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      if (p.bounce && p.y < p.floorY) {
        p.y = p.floorY;
        p.vy = Math.abs(p.vy) * p.restitution;
        p.vx *= 0.74;
        p.vz *= 0.74;
      }

      const remaining = Math.max(0, p.life / p.maxLife);
      const spdSq = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz;
      const spd = spdSq > 0.0001 ? Math.sqrt(spdSq) : 0.01;

      this._velDir.set(p.vx / spd, p.vy / spd, p.vz / spd);
      this._quat.setFromUnitVectors(this._up, this._velDir);

      const width = p.thickness * (0.25 + 0.75 * remaining);
      const length = width * Math.max(1.0, Math.min(p.stretch * 1.45, spd * 0.42 * p.stretch));

      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.quaternion.copy(this._quat);
      this._dummy.scale.set(width, length, width);
      this._dummy.updateMatrix();
      this.instancedSparks.setMatrixAt(i, this._dummy.matrix);

      // Additive intensity fade so each spark dims smoothly to zero
      const fade = remaining * (0.4 + 0.6 * remaining);
      this._color.copy(p.color).multiplyScalar(fade);
      this.instancedSparks.setColorAt(i, this._color);
    }
    if (sparksDirty) {
      this.instancedSparks.instanceMatrix.needsUpdate = true;
      if (this.instancedSparks.instanceColor) this.instancedSparks.instanceColor.needsUpdate = true;
    }

    // 2. Update solid material debris & 3. specular crystal shards
    this.updateDebrisPool(this.debris, this.instancedDebris, dt);
    this.updateDebrisPool(this.crystals, this.instancedCrystals, dt);

    // 4. Update expanding dust / frost vapor / ash puffs
    let puffsDirty = false;
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;

      puffsDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.instancedPuffs.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.buoyancy * dt;
      p.vz *= damp;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) p.y = 0.08;
      p.rot += p.rotSpeed * dt;

      const t = 1 - p.life / p.maxLife;
      let scale: number;
      if (t < 0.38) {
        scale = THREE.MathUtils.lerp(p.startSize, p.peakSize, t / 0.38);
      } else {
        const shrinkT = (t - 0.38) / 0.62;
        scale = p.peakSize * (1 - shrinkT * shrinkT);
      }

      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.rot, p.rot * 0.7, 0);
      this._dummy.scale.setScalar(Math.max(0.01, scale));
      this._dummy.updateMatrix();
      this.instancedPuffs.setMatrixAt(i, this._dummy.matrix);
      this.instancedPuffs.setColorAt(i, p.color);
    }
    if (puffsDirty) {
      this.instancedPuffs.instanceMatrix.needsUpdate = true;
      if (this.instancedPuffs.instanceColor) this.instancedPuffs.instanceColor.needsUpdate = true;
    }

    // 5. Tracer beams
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.mesh.visible = false;
      } else {
        const ratio = b.life / b.maxLife;
        b.mat.opacity = ratio * 0.92;
        const r = b.baseRadius * (0.35 + ratio * 0.65);
        b.mesh.scale.x = r;
        b.mesh.scale.z = r;
      }
    }

    // 6. Shockwave ground rings
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
      } else {
        const t = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(0.4 + t * r.maxRadius);
        r.mat.opacity = (1 - t) * 0.8;
      }
    }

    // 7. Normal-aligned surface impact flashes
    for (let i = 0; i < MAX_FLASHES; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        f.mesh.visible = false;
      } else {
        const t = 1 - f.life / f.maxLife;
        const s = THREE.MathUtils.lerp(f.startScale, f.endScale, t);
        f.mesh.scale.setScalar(s);
        f.mat.opacity = f.baseOpacity * (1 - t) * (1 - t);
      }
    }
  }

  private clearInstancedPool(
    items: { active: boolean }[],
    instanced: THREE.InstancedMesh,
  ): void {
    this._dummy.position.set(0, -999, 0);
    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = 0; i < items.length; i++) {
      items[i].active = false;
      instanced.setMatrixAt(i, this._dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }

  public clear(): void {
    this.clearInstancedPool(this.sparks, this.instancedSparks);
    this.clearInstancedPool(this.debris, this.instancedDebris);
    this.clearInstancedPool(this.crystals, this.instancedCrystals);
    this.clearInstancedPool(this.puffs, this.instancedPuffs);

    for (const b of this.beams) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const f of this.flashes) {
      f.active = false;
      f.mesh.visible = false;
    }
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.instancedSparks);
    this.scene.remove(this.instancedDebris);
    this.scene.remove(this.instancedCrystals);
    this.scene.remove(this.instancedPuffs);

    for (const b of this.beams) {
      this.scene.remove(b.mesh);
      b.mat.dispose();
    }
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    for (const f of this.flashes) {
      this.scene.remove(f.mesh);
      f.mat.dispose();
    }

    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.crystalGeo.dispose();
    this.crystalMat.dispose();
    this.puffGeo.dispose();
    this.puffMat.dispose();
    this.beamGeo.dispose();
    this.ringGeo.dispose();
    this.flashGeo.dispose();
    this.starFlashTex.dispose();
    this.ringFlashTex.dispose();
  }
}
