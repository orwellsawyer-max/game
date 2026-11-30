import * as THREE from 'three';

type DecalKind = 'bullet' | 'blast' | 'emp' | 'thermite' | 'skid';

interface PooledDecal {
  active: boolean;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  baseOpacity: number;
}

const MAX_DECALS = 32;
const _up = new THREE.Vector3(0, 0, 1);
const _nrm = new THREE.Vector3();
const _quat = new THREE.Quaternion();

function createRadialDecalTexture(
  innerColor: string,
  midColor: string,
  edgeColor: string,
  ring = false,
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half * 0.92);
  if (ring) {
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.55, innerColor);
    grad.addColorStop(0.78, midColor);
    grad.addColorStop(1, edgeColor);
  } else {
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.42, midColor);
    grad.addColorStop(1, edgeColor);
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSkidTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 32, 64);

  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  grad.addColorStop(0.25, 'rgba(14, 165, 233, 0.45)');
  grad.addColorStop(0.75, 'rgba(245, 158, 11, 0.38)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(5, 3, 7, 58);
  ctx.fillRect(20, 3, 7, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class DecalSystem {
  private scene: THREE.Scene;
  private planeGeo: THREE.PlaneGeometry;
  private textures: Record<DecalKind, THREE.CanvasTexture>;
  private pool: PooledDecal[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.planeGeo = new THREE.PlaneGeometry(1, 1);

    this.textures = {
      bullet: createRadialDecalTexture(
        'rgba(12, 14, 18, 0.95)',
        'rgba(45, 52, 64, 0.65)',
        'rgba(0, 0, 0, 0)',
      ),
      blast: createRadialDecalTexture(
        'rgba(8, 10, 12, 0.92)',
        'rgba(40, 28, 22, 0.72)',
        'rgba(0, 0, 0, 0)',
      ),
      emp: createRadialDecalTexture(
        'rgba(56, 189, 248, 0.72)',
        'rgba(14, 165, 233, 0.35)',
        'rgba(0, 0, 0, 0)',
        true,
      ),
      thermite: createRadialDecalTexture(
        'rgba(249, 115, 22, 0.85)',
        'rgba(124, 45, 18, 0.65)',
        'rgba(0, 0, 0, 0)',
      ),
      skid: createSkidTexture(),
    };

    for (let i = 0; i < MAX_DECALS; i++) {
      const material = new THREE.MeshBasicMaterial({
        map: this.textures.bullet,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.planeGeo, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.pool.push({
        active: false,
        mesh,
        material,
        age: 0,
        maxAge: 6,
        baseOpacity: 0.8,
      });
    }
  }

  public spawnBulletDecal(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    size = 0.24,
    tintHex = 0xffffff,
  ): void {
    this.spawnDecal('bullet', point, normal, size, size, 8, 0.8, tintHex);
  }

  public spawnBlastScorch(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    radius: number,
  ): void {
    const scale = Math.max(1.8, radius * 0.78);
    this.spawnDecal('blast', point, normal, scale, scale, 12, 0.8, 0xffffff);
  }

  public spawnEmpDecal(point: THREE.Vector3, radius: number): void {
    const scale = Math.max(2.2, radius * 0.95);
    _nrm.set(0, 1, 0);
    this.spawnDecal('emp', point, _nrm, scale, scale, 5, 0.72, 0xffffff);
  }

  public spawnThermiteSlag(point: THREE.Vector3, radius: number): void {
    const scale = Math.max(2.2, radius * 1.15);
    _nrm.set(0, 1, 0);
    this.spawnDecal('thermite', point, _nrm, scale, scale, 8, 0.75, 0xffffff);
  }

  public spawnSlideSkid(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
  ): void {
    const d = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_DECALS;

    d.active = true;
    d.age = 0;
    d.maxAge = 2.6;
    d.baseOpacity = 0.52;
    d.material.map = this.textures.skid;
    d.material.color.setHex(0xffffff);
    d.material.opacity = 0.52;
    d.material.needsUpdate = true;

    d.mesh.position.set(x, y + 0.024, z);
    d.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-dirX, -dirZ));
    d.mesh.scale.set(0.75, 1.45, 1);
    d.mesh.visible = true;
  }

  private spawnDecal(
    kind: DecalKind,
    point: THREE.Vector3,
    normal: THREE.Vector3,
    width: number,
    height: number,
    maxAge: number,
    baseOpacity: number,
    tintHex: number,
  ): void {
    _nrm.copy(normal);
    if (_nrm.lengthSq() < 0.001) _nrm.set(0, 1, 0);
    _nrm.normalize();

    const d = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_DECALS;

    d.active = true;
    d.age = 0;
    d.maxAge = maxAge;
    d.baseOpacity = baseOpacity;
    if (d.material.map !== this.textures[kind]) {
      d.material.map = this.textures[kind];
      d.material.needsUpdate = true;
    }
    d.material.color.setHex(tintHex);
    d.material.opacity = baseOpacity;

    d.mesh.position.copy(point).addScaledVector(_nrm, 0.022);
    _quat.setFromUnitVectors(_up, _nrm);
    d.mesh.quaternion.copy(_quat);
    d.mesh.rotateZ(Math.random() * Math.PI * 2);
    d.mesh.scale.set(width, height, 1);
    d.mesh.visible = true;
  }

  public update(dt: number): void {
    for (let i = 0; i < MAX_DECALS; i++) {
      const d = this.pool[i];
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.maxAge) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const remaining = 1 - d.age / d.maxAge;
      if (remaining < 0.3) {
        d.material.opacity = d.baseOpacity * (remaining / 0.3);
      }
    }
  }

  public clear(): void {
    for (const d of this.pool) {
      d.active = false;
      d.mesh.visible = false;
    }
  }

  public dispose(): void {
    this.clear();
    for (const d of this.pool) {
      this.scene.remove(d.mesh);
      d.material.dispose();
    }
    this.pool = [];
    this.planeGeo.dispose();
    Object.values(this.textures).forEach((t) => t.dispose());
  }
}
