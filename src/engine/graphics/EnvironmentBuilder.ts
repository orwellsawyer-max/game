import * as THREE from 'three';
import {
  BarrelDef,
  BoxColliderDef,
  JumpPadDef,
  PickupKind,
  PickupSpawnDef,
  RampDef,
  SectorDefinition,
} from '../types';
import { ArenaPropsBuilder } from './ArenaPropsBuilder';
import {
  createBeveledBoxGeo,
  createCableGeo,
  createExtrudedProfileGeo,
  createLatheGeo,
  mergeGeos,
} from './GeometryKit';
import { ProceduralTextureSet } from './TextureFactory';

export interface ActiveBarrel {
  def: BarrelDef;
  mesh: THREE.Group;
  hp: number;
  exploded: boolean;
  respawnTimer: number;
  liquidMesh?: THREE.Mesh;
}

export interface ActivePickup {
  def: PickupSpawnDef;
  group: THREE.Group;
  orbMesh: THREE.Object3D;
  gyroA?: THREE.Mesh;
  gyroB?: THREE.Mesh;
  active: boolean;
  respawnTimer: number;
}

export interface ActiveJumpPad {
  def: JumpPadDef;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  outerRingMesh?: THREE.Mesh;
  fanMesh?: THREE.Mesh;
  beamMesh?: THREE.Mesh;
}

export interface SectorBeaconVisual {
  id: 'alpha' | 'bravo' | 'charlie';
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  orbMat: THREE.MeshStandardMaterial;
  orbMesh: THREE.Mesh;
}

export interface BuiltEnvironment {
  root: THREE.Group;
  barrels: ActiveBarrel[];
  pickups: ActivePickup[];
  jumpPads: ActiveJumpPad[];
  walkableMeshes: THREE.Mesh[];
  wallMeshes: THREE.Mesh[];
  sectorBeacons?: SectorBeaconVisual[];
  updateAnimatedProps: (elapsedSeconds: number, dt: number) => void;
  dispose: () => void;
}

export class EnvironmentBuilder {
  private textures: ProceduralTextureSet;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;
  }

  public build(sector: SectorDefinition, shadowsEnabled: boolean): BuiltEnvironment {
    const root = new THREE.Group();
    const disposablesGeo: THREE.BufferGeometry[] = [];
    const disposablesMat: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposablesGeo.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposablesMat.push(m);
      return m;
    };

    const accentNum = parseInt(sector.accentColorHex.replace('#', ''), 16) || 0x38bdf8;

    // PBR Standard Materials tuned for RoomEnvironment IBL + bright 3-point visibility + 120 FPS
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map:
          sector.id === 'cryo'
            ? this.textures.cryoTileMap
            : sector.id === 'obsidian'
              ? this.textures.obsidianMap
              : this.textures.concreteMap,
        bumpMap: this.textures.concreteBump,
        bumpScale: 0.035,
        roughness: sector.id === 'cryo' ? 0.34 : 0.62,
        metalness: sector.id === 'cryo' ? 0.25 : 0.18,
      }),
    );

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.wallPanelMap,
        bumpMap: this.textures.wallPanelBump,
        bumpScale: 0.045,
        roughness: 0.44,
        metalness: 0.56,
      }),
    );

    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.steelDeckMap,
        bumpMap: this.textures.steelDeckBump,
        bumpScale: 0.04,
        roughness: 0.38,
        metalness: 0.72,
      }),
    );

    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.crateMap,
        roughness: 0.52,
        metalness: 0.35,
      }),
    );

    const pillarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: sector.id === 'cryo' ? 0x647e9e : 0x52627a,
        roughness: 0.36,
        metalness: 0.68,
      }),
    );

    const cryoMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.cryoTileMap,
        color: 0xdff8ff,
        roughness: 0.24,
        metalness: 0.32,
      }),
    );

    const obsidianMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.obsidianMap,
        bumpMap: this.textures.concreteBump,
        bumpScale: 0.04,
        roughness: 0.35,
        metalness: 0.52,
      }),
    );

    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.55,
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.58,
      }),
    );

    const hazardMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.hazardStripeMap,
        roughness: 0.48,
        metalness: 0.4,
      }),
    );

    const plinthMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x263042,
        roughness: 0.44,
        metalness: 0.72,
      }),
    );

    const copingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3c4c63,
        roughness: 0.36,
        metalness: 0.78,
      }),
    );

    const trimCache = new Map<number, THREE.MeshBasicMaterial>();
    const getTrimMat = (hex: number): THREE.MeshBasicMaterial => {
      let m = trimCache.get(hex);
      if (!m) {
        m = trackMat(new THREE.MeshBasicMaterial({ color: hex }));
        trimCache.set(hex, m);
      }
      return m;
    };

    // Main Arena Floor
    const floorW = sector.arenaWidth + 10;
    const floorD = sector.arenaDepth + 10;
    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(floorW, floorD)),
      floorMat,
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = shadowsEnabled;
    root.add(floorMesh);

    const walkableMeshes: THREE.Mesh[] = [floorMesh];
    const wallMeshes: THREE.Mesh[] = [];

    // Bright, crisp 3-point arena lighting rig
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.58);
    root.add(ambientLight);

    const hemi = new THREE.HemisphereLight(
      sector.ambientSkyColor,
      sector.ambientGroundColor,
      1.5,
    );
    root.add(hemi);

    const sun = new THREE.DirectionalLight(sector.sunColor, sector.sunIntensity * 1.12);
    sun.position.set(sector.sunPosition.x, sector.sunPosition.y, sector.sunPosition.z);
    if (shadowsEnabled) {
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 105;
      const d = 44;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0008;
      sun.shadow.normalBias = 0.035;
    }
    root.add(sun);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    rimLight.position.set(-sector.sunPosition.x * 0.85, 26, -sector.sunPosition.z * 0.85);
    root.add(rimLight);

    // Distant sculpted rocky ridge silhouette ring
    const mountainCount = 18;
    const mtGeo = trackGeo(new THREE.ConeGeometry(34, 46, 5));
    const mtMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2d3a4f,
        roughness: 0.85,
        metalness: 0.1,
        flatShading: true,
      }),
    );
    const mtInst = new THREE.InstancedMesh(mtGeo, mtMat, mountainCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < mountainCount; i++) {
      const angle = (i / mountainCount) * Math.PI * 2;
      const dist = 128 + (i % 4) * 20;
      const scaleY = 0.85 + (i % 3) * 0.35;
      dummy.position.set(Math.cos(angle) * dist, scaleY * 18 - 8, Math.sin(angle) * dist);
      dummy.rotation.set(0, angle + 0.3, 0);
      dummy.scale.set(1.1, scaleY, 1.1);
      dummy.updateMatrix();
      mtInst.setMatrixAt(i, dummy.matrix);
    }
    mtInst.instanceMatrix.needsUpdate = true;
    mtInst.computeBoundingSphere();
    root.add(mtInst);

    // Ceiling for indoor & atrium arenas
    if (sector.environmentType !== 'outdoor') {
      const ceilHeight = sector.id === 'cryo' ? 14.2 : sector.id === 'reactor' ? 14.8 : 12.2;
      const ceilMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x354459,
          roughness: 0.65,
          metalness: 0.45,
        }),
      );
      const ceiling = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(floorW, floorD)),
        ceilMat,
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = ceilHeight;
      root.add(ceiling);

      const lightGeo = trackGeo(new THREE.BoxGeometry(16, 0.16, 0.55));
      const lightMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: sector.id === 'cryo' ? 0xbae6fd : 0xffffff,
        }),
      );
      const lightInst = new THREE.InstancedMesh(lightGeo, lightMat, 8);
      for (let i = 0; i < 4; i++) {
        const z = -sector.arenaDepth * 0.36 + (i / 3) * sector.arenaDepth * 0.72;
        dummy.position.set(-14, ceilHeight - 0.1, z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        lightInst.setMatrixAt(i * 2, dummy.matrix);
        dummy.position.set(14, ceilHeight - 0.1, z);
        dummy.updateMatrix();
        lightInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      }
      lightInst.instanceMatrix.needsUpdate = true;
      lightInst.computeBoundingSphere();
      root.add(lightInst);
    }

    // Shared architectural dressing geometries for colliders
    const pillarCollarGeo = trackGeo(createBeveledBoxGeo(1.08, 0.24, 1.08, 0.03, 0.08));
    const crateLatchGeo = trackGeo(createBeveledBoxGeo(0.28, 0.16, 0.12, 0.015, 0.02));
    const cornerGuardParts: THREE.BufferGeometry[] = [];
    const pillarBumperGeo = trackGeo(createBeveledBoxGeo(0.22, 1.0, 0.22, 0.02, 0.03));

    // Architectural Colliders with Base Plinths, Crown Coping, Pillar Ribbing & Crate Latches
    for (const col of sector.colliders) {
      const mat = this.pickColliderMaterial(col.materialType, {
        concreteMat: floorMat,
        wallMat,
        steelMat,
        crateMat,
        pillarMat,
        cryoMat,
        obsidianMat,
        glassMat,
      });

      const mesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(col.width, col.height, col.depth)),
        mat,
      );
      mesh.position.set(col.x, col.y + col.height / 2, col.z);
      mesh.castShadow = shadowsEnabled && col.castsShadow;
      mesh.receiveShadow = shadowsEnabled;
      root.add(mesh);

      if (col.walkableTop) {
        walkableMeshes.push(mesh);
      } else {
        wallMeshes.push(mesh);
      }

      // Baseboard Plinth Kickplate (offset +0.005m above col.y to prevent floor Z-fighting)
      if (col.height >= 1.4 && col.width < 50 && col.depth < 50) {
        const plinthMesh = new THREE.Mesh(
          trackGeo(createBeveledBoxGeo(col.width + 0.14, 0.19, col.depth + 0.14, 0.02, 0.04)),
          plinthMat,
        );
        plinthMesh.position.set(col.x, col.y + 0.1, col.z);
        root.add(plinthMesh);
      } else if (col.height >= 1.4) {
        const wallPlinth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(col.width + 0.1, 0.2, col.depth + 0.1)),
          plinthMat,
        );
        wallPlinth.position.set(col.x, col.y + 0.105, col.z);
        root.add(wallPlinth);
      }

      // Crown Coping & Recessed Side LED Fascia (kept strictly below col.y + col.height so top decks never z-fight!)
      const trimCol = col.trimColor ?? (col.materialType === 'catwalk' ? accentNum : undefined);
      if ((trimCol !== undefined || col.walkableTop) && col.height >= 0.4 && col.materialType !== 'glass') {
        const copingH = Math.min(0.11, col.height * 0.2);
        const copingMesh = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(col.width + 0.06, copingH, col.depth + 0.06)),
          copingMat,
        );
        copingMesh.position.set(col.x, col.y + col.height - copingH * 0.5 - 0.04, col.z);
        root.add(copingMesh);

        const neonTrimMesh = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(col.width + 0.09, 0.036, col.depth + 0.09)),
          getTrimMat(trimCol ?? accentNum),
        );
        neonTrimMesh.position.set(col.x, col.y + col.height - 0.085, col.z);
        root.add(neonTrimMesh);
      }

      // Pillar Rib Collars & Corner Guards
      if (col.materialType === 'pillar' && col.height >= 4.0) {
        const bands = Math.min(3, Math.floor(col.height / 3.2));
        for (let b = 1; b <= bands; b++) {
          const collar = new THREE.Mesh(pillarCollarGeo, copingMat);
          collar.scale.set(col.width, 1, col.depth);
          collar.position.set(col.x, col.y + (col.height / (bands + 1)) * b, col.z);
          root.add(collar);
        }
        // Vertical corner guards on pillars
        const stripH = col.height * 0.78;
        const hw = col.width * 0.5 + 0.01;
        const hd = col.depth * 0.5 + 0.01;
        for (const [cx, cz] of [
          [-hw, -hd],
          [hw, -hd],
          [-hw, hd],
          [hw, hd],
        ]) {
          const guard = new THREE.Mesh(pillarBumperGeo, plinthMat);
          guard.scale.set(1, stripH, 1);
          guard.position.set(col.x + cx * 0.96, col.y + col.height * 0.5, col.z + cz * 0.96);
          root.add(guard);
        }
      }

      // Cargo Crate Armored Corner Bumpers & Side Lock Latches
      if (col.materialType === 'crate' && col.width <= 16 && col.depth <= 16) {
        const latchF = new THREE.Mesh(crateLatchGeo, copingMat);
        latchF.position.set(col.x, col.y + col.height * 0.5, col.z + col.depth * 0.5 + 0.03);
        const latchB = new THREE.Mesh(crateLatchGeo, copingMat);
        latchB.position.set(col.x, col.y + col.height * 0.5, col.z - col.depth * 0.5 - 0.03);
        root.add(latchF, latchB);
      }

      // Elevated Bridge Support Columns & Underglow (only for suspended spans with space underneath)
      if (col.materialType === 'catwalk' && col.y > 0.25 && col.height >= 0.4) {
        const underGlow = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(col.width * 0.85, col.depth * 0.85)),
          trackMat(
            new THREE.MeshBasicMaterial({
              color: accentNum,
              transparent: true,
              opacity: 0.16,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          ),
        );
        underGlow.rotation.x = Math.PI / 2;
        underGlow.position.set(col.x, col.y - 0.02, col.z);
        root.add(underGlow);

        const postH = col.y;
        const postGeo = trackGeo(createBeveledBoxGeo(0.42, postH, 0.42, 0.03, 0.05));
        const halfW = col.width / 2 - 0.38;
        const halfD = col.depth / 2 - 0.38;
        const posts = [
          { px: col.x - halfW, pz: col.z - halfD },
          { px: col.x + halfW, pz: col.z - halfD },
          { px: col.x - halfW, pz: col.z + halfD },
          { px: col.x + halfW, pz: col.z + halfD },
        ];
        for (const { px, pz } of posts) {
          const post = new THREE.Mesh(postGeo, plinthMat);
          post.position.set(px, postH * 0.5, pz);
          root.add(post);
        }
      }
    }
    if (cornerGuardParts.length > 0) {
      cornerGuardParts.forEach((g) => g.dispose());
    }

    // High-Detail Ramps with Stepped Non-Skid Cleats & Truss Side Girders
    for (const ramp of sector.ramps) {
      const rampMesh = this.createRampMesh(
        ramp,
        ramp.materialType === 'obsidian' ? obsidianMat : steelMat,
        hazardMat,
        copingMat,
        shadowsEnabled,
        trackGeo,
        accentNum,
        getTrimMat,
      );
      root.add(rampMesh);
      walkableMeshes.push(rampMesh);
    }

    // Lathe-Turned Kinetic Jump Pads with Spinning 6-Blade Fans
    const jumpPads: ActiveJumpPad[] = [];
    for (const jp of sector.jumpPads) {
      const activePad = this.createJumpPadMesh(jp, trackGeo, trackMat);
      root.add(activePad.group);
      jumpPads.push(activePad);
    }

    // High-Detail Lathe-Turned Ribbed Ordnance Barrels
    const barrels: ActiveBarrel[] = [];
    for (const b of sector.barrels) {
      const barrelObj = this.createBarrelMesh(b, trackGeo, trackMat, shadowsEnabled);
      root.add(barrelObj.mesh);
      barrels.push(barrelObj);
    }

    // Sculpted 3D Supply Pickups
    const pickups: ActivePickup[] = [];
    for (const pk of sector.pickups) {
      const pkObj = this.createPickupMesh(pk, trackGeo, trackMat);
      root.add(pkObj.group);
      pickups.push(pkObj);
    }

    const animators: Array<(elapsed: number, dt: number) => void> = [];

    // Populate Handcrafted Architectural Scenery & Skyline Vistas
    const propsBuilder = new ArenaPropsBuilder(this.textures);
    propsBuilder.populate(sector, root, trackGeo, trackMat, animators, accentNum);

    // Atmospheric Motes
    this.createAtmosphericMotes(sector, root, trackGeo, trackMat, animators);

    // Floor Tactical Decals
    this.buildFloorDecals(sector, root, trackGeo, trackMat, accentNum);

    // Upgraded Sector Centerpiece Landmarks
    this.buildSectorLandmarks(sector, root, trackGeo, trackMat, animators);

    return {
      root,
      barrels,
      pickups,
      jumpPads,
      walkableMeshes,
      wallMeshes,
      updateAnimatedProps: (elapsedSeconds: number, dt: number) => {
        for (let i = 0; i < animators.length; i++) {
          animators[i](elapsedSeconds, dt);
        }
        for (let i = 0; i < jumpPads.length; i++) {
          const jp = jumpPads[i];
          if (jp.outerRingMesh) jp.outerRingMesh.rotation.z += dt * 1.6;
          if (jp.ringMesh) jp.ringMesh.rotation.z -= dt * 2.4;
          if (jp.fanMesh) jp.fanMesh.rotation.y += dt * 9.5;
          if (jp.beamMesh) {
            jp.beamMesh.scale.y = 1.0 + Math.sin(elapsedSeconds * 4.5 + i) * 0.16;
          }
        }
        for (let i = 0; i < pickups.length; i++) {
          const pk = pickups[i];
          if (pk.active) {
            pk.orbMesh.rotation.y += dt * 1.7;
            const hoverY = 0.88 + Math.sin(elapsedSeconds * 2.8 + i) * 0.11;
            pk.orbMesh.position.y = hoverY;
            if (pk.gyroA) {
              pk.gyroA.rotation.x += dt * 2.1;
              pk.gyroA.rotation.y += dt * 1.2;
              pk.gyroA.position.y = hoverY;
            }
            if (pk.gyroB) {
              pk.gyroB.rotation.z -= dt * 2.4;
              pk.gyroB.rotation.x -= dt * 1.4;
              pk.gyroB.position.y = hoverY;
            }
          }
        }
        for (let i = 0; i < barrels.length; i++) {
          const b = barrels[i];
          if (!b.exploded && b.liquidMesh) {
            const mat = b.liquidMesh.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.65 + Math.sin(elapsedSeconds * 3.5 + i) * 0.25;
          }
        }
      },
      dispose: () => {
        disposablesGeo.forEach((g) => g.dispose());
        disposablesMat.forEach((m) => m.dispose());
      },
    };
  }

  private createAtmosphericMotes(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    animators: Array<(elapsed: number, dt: number) => void>,
  ): void {
    const moteCount = 120;
    const positions = new Float32Array(moteCount * 3);
    const halfW = sector.arenaWidth * 0.45;
    const halfD = sector.arenaDepth * 0.45;

    for (let i = 0; i < moteCount; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * halfW * 2;
      positions[i * 3 + 1] = 0.5 + Math.random() * 8.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * halfD * 2;
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const accentColor = new THREE.Color(sector.accentColorHex);
    const moteMat = trackMat(
      new THREE.PointsMaterial({
        color: accentColor.lerp(new THREE.Color(0xffffff), 0.55),
        size: 0.16,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    const points = new THREE.Points(geo, moteMat);
    root.add(points);

    animators.push((elapsed) => {
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        arr[i * 3 + 1] += Math.sin(elapsed + i) * 0.003;
        arr[i * 3 + 0] += Math.cos(elapsed * 0.5 + i) * 0.002;
        if (arr[i * 3 + 1] > 9.5) arr[i * 3 + 1] = 0.6;
        if (arr[i * 3 + 1] < 0.5) arr[i * 3 + 1] = 9.4;
      }
      posAttr.needsUpdate = true;
    });
  }

  private buildFloorDecals(
    _sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    accentNum: number,
  ): void {
    const decalMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentNum,
        transparent: true,
        opacity: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1.5,
        polygonOffsetUnits: -1.5,
      }),
    );

    const ringA = new THREE.Mesh(trackGeo(new THREE.RingGeometry(5.2, 5.4, 36)), decalMat);
    ringA.rotation.x = -Math.PI / 2;
    ringA.position.set(0, 0.02, 0);
    root.add(ringA);

    const ringB = new THREE.Mesh(trackGeo(new THREE.RingGeometry(9.6, 9.85, 48)), decalMat);
    ringB.rotation.x = -Math.PI / 2;
    ringB.position.set(0, 0.02, 0);
    root.add(ringB);

    const hashGeo = trackGeo(new THREE.PlaneGeometry(1.6, 0.2));
    const hashes = [
      { x: 0, z: -5.3, rot: 0 },
      { x: 0, z: 5.3, rot: 0 },
      { x: -5.3, z: 0, rot: Math.PI / 2 },
      { x: 5.3, z: 0, rot: Math.PI / 2 },
    ];
    for (const h of hashes) {
      const hashMesh = new THREE.Mesh(hashGeo, decalMat);
      hashMesh.rotation.x = -Math.PI / 2;
      hashMesh.rotation.z = h.rot;
      hashMesh.position.set(h.x, 0.02, h.z);
      root.add(hashMesh);
    }
  }

  private buildSectorLandmarks(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    animators: Array<(elapsed: number, dt: number) => void>,
  ): void {
    const accentNum = parseInt(sector.accentColorHex.replace('#', ''), 16) || 0x38bdf8;
    const glowMat = trackMat(new THREE.MeshBasicMaterial({ color: accentNum }));
    const steelBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f4e66,
        roughness: 0.34,
        metalness: 0.82,
      }),
    );
    const chromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb0c0d4,
        roughness: 0.2,
        metalness: 0.92,
      }),
    );

    if (sector.id === 'foundry') {
      // Sculpted Lathe Slag Smelting Turbine Core + Dual Counter-Rotating Impeller Rings
      const shroudGeo = trackGeo(
        createLatheGeo(
          [
            [2.7, 0],
            [2.45, 0.55],
            [2.2, 1.4],
            [2.55, 1.9],
            [2.3, 2.2],
            [1.6, 2.2],
            [1.6, 1.5],
          ],
          18,
          'y',
        ),
      );
      const hub = new THREE.Mesh(shroudGeo, steelBodyMat);
      hub.position.set(0, 1.2, 0);
      root.add(hub);

      const moltenCore = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(1.38, 1)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b })),
      );
      moltenCore.position.set(0, 3.2, 0);
      root.add(moltenCore);

      const cageRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(2.0, 0.11, 8, 24)),
        chromeMat,
      );
      cageRing.rotation.x = Math.PI / 2;
      cageRing.position.set(0, 3.45, 0);
      root.add(cageRing);

      const impeller = new THREE.Group();
      impeller.position.set(0, 3.65, 0);
      const bladeGeo = trackGeo(createBeveledBoxGeo(2.85, 0.14, 0.52, 0.02, 0.04));
      for (let i = 0; i < 6; i++) {
        const vane = new THREE.Mesh(bladeGeo, steelBodyMat);
        const ang = (i / 6) * Math.PI * 2;
        vane.rotation.y = ang;
        vane.rotation.x = 0.25;
        vane.position.set(Math.cos(ang) * 1.45, 0, Math.sin(ang) * 1.45);
        impeller.add(vane);
      }
      root.add(impeller);

      animators.push((elapsed, dt) => {
        impeller.rotation.y += dt * 1.05;
        moltenCore.rotation.y -= dt * 0.6;
        moltenCore.scale.setScalar(1 + Math.sin(elapsed * 3.5) * 0.04);
      });
    } else if (sector.id === 'cryo') {
      // Sculpted Multi-Tier Cryo Crystal Lattice + Twin Gimbal Containment Rings
      const crystal = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(1.55, 0)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x06b6d4,
            emissiveIntensity: 0.9,
            roughness: 0.1,
            metalness: 0.25,
          }),
        ),
      );
      crystal.position.set(0, 6.8, 0);
      crystal.scale.set(0.85, 2.2, 0.85);
      root.add(crystal);

      const emitterRingGeo = trackGeo(new THREE.TorusGeometry(3.2, 0.11, 8, 28));
      const ringA = new THREE.Mesh(emitterRingGeo, glowMat);
      ringA.position.set(0, 6.8, 0);
      root.add(ringA);

      const ringB = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(2.5, 0.08, 8, 24)),
        chromeMat,
      );
      ringB.position.set(0, 6.8, 0);
      root.add(ringB);

      animators.push((elapsed, dt) => {
        crystal.rotation.y += dt * 0.95;
        crystal.position.y = 6.8 + Math.sin(elapsed * 2.2) * 0.35;
        ringA.rotation.x = Math.sin(elapsed * 0.7) * 0.45;
        ringA.rotation.z += dt * 1.1;
        ringB.rotation.y -= dt * 1.4;
        ringB.rotation.x = Math.cos(elapsed * 0.8) * 0.5;
      });
    } else if (sector.id === 'obsidian') {
      // Floating Obsidian Siege Core + Orbiting Laser Emitter Pylons
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(0, 7.6, 0);
      const beaconSpire = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(1.65, 0)),
        glowMat,
      );
      beaconSpire.scale.set(0.75, 2.2, 0.75);
      beaconGroup.add(beaconSpire);

      const halo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(2.4, 0.1, 8, 24)),
        chromeMat,
      );
      halo.rotation.x = Math.PI / 2;
      beaconGroup.add(halo);
      root.add(beaconGroup);

      animators.push((elapsed, dt) => {
        beaconGroup.rotation.y += dt * 1.25;
        beaconGroup.position.y = 7.6 + Math.sin(elapsed * 2.5) * 0.32;
        halo.rotation.z += dt * 1.6;
      });
    } else if (sector.id === 'dock') {
      // Multi-part Automated Overhead Cargo Hoist Gantry Crane + Cable Hook
      const craneArm = new THREE.Mesh(
        trackGeo(createBeveledBoxGeo(24, 0.75, 1.4, 0.06, 0.1)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x10b981,
            roughness: 0.38,
            metalness: 0.72,
          }),
        ),
      );
      craneArm.position.set(0, 8.6, 0);
      root.add(craneArm);

      const hoistGroup = new THREE.Group();
      hoistGroup.position.set(0, 8.15, 0);
      const trolley = new THREE.Mesh(
        trackGeo(createBeveledBoxGeo(2.6, 1.0, 2.0, 0.06, 0.1)),
        steelBodyMat,
      );
      hoistGroup.add(trolley);

      const magnetPod = new THREE.Mesh(
        trackGeo(
          createLatheGeo(
            [
              [0.14, 0],
              [0.14, -1.2],
              [0.75, -1.5],
              [0.75, -1.75],
              [0, -1.75],
            ],
            12,
            'y',
          ),
        ),
        chromeMat,
      );
      hoistGroup.add(magnetPod);

      const beacon = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.28, 10, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b })),
      );
      beacon.position.y = 0.75;
      hoistGroup.add(beacon);
      root.add(hoistGroup);

      animators.push((elapsed) => {
        hoistGroup.position.x = Math.sin(elapsed * 0.6) * 7.2;
      });
    } else if (sector.id === 'reactor') {
      // Twin-Ring Fusion Accelerator Column with Helical Energy Coils
      const plasmaColumn = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 13.5, 14)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.45,
          }),
        ),
      );
      plasmaColumn.position.set(0, 6.8, 0);
      root.add(plasmaColumn);

      const ringA = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(3.8, 0.18, 8, 26)),
        glowMat,
      );
      ringA.position.set(0, 7.0, 0);
      root.add(ringA);

      const ringB = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(5.1, 0.15, 8, 28)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc })),
      );
      ringB.position.set(0, 7.2, 0);
      root.add(ringB);

      animators.push((elapsed, dt) => {
        ringA.rotation.x = Math.sin(elapsed * 0.8) * 0.55;
        ringA.rotation.y += dt * 1.3;
        ringB.rotation.z = Math.cos(elapsed * 0.9) * 0.45;
        ringB.rotation.y -= dt * 1.0;
      });
    } else if (sector.id === 'spire') {
      // Sculpted Stratosphere Radar Dish Assembly
      const dishGroup = new THREE.Group();
      dishGroup.position.set(0, 8.8, -26);

      const dishGeo = trackGeo(
        createLatheGeo(
          [
            [0.2, 0],
            [1.6, 0.25],
            [3.2, 1.15],
            [3.12, 1.24],
            [1.52, 0.34],
            [0.2, 0.12],
          ],
          20,
          'y',
        ),
      );
      const dish = new THREE.Mesh(dishGeo, steelBodyMat);
      dish.rotation.x = Math.PI * 0.25;
      dishGroup.add(dish);

      const feedHorn = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 2.2, 8)),
        glowMat,
      );
      feedHorn.position.set(0, 1.3, 1.1);
      feedHorn.rotation.x = Math.PI * 0.25;
      dishGroup.add(feedHorn);
      root.add(dishGroup);

      animators.push((elapsed) => {
        dishGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.85;
      });
    } else if (sector.id === 'vault') {
      // Obsidian Sanctum Hyper-Crystal + Orbiting Armored Monolith Shards
      const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.5, 0)), glowMat);
      crystal.position.set(0, 8.5, 0);
      crystal.scale.set(0.9, 1.9, 0.9);
      root.add(crystal);

      const orbitGroup = new THREE.Group();
      orbitGroup.position.set(0, 8.5, 0);
      const shardGeo = trackGeo(createBeveledBoxGeo(0.55, 1.25, 0.55, 0.08, 0.12));
      for (let i = 0; i < 4; i++) {
        const shard = new THREE.Mesh(shardGeo, steelBodyMat);
        const ang = (i / 4) * Math.PI * 2;
        shard.position.set(Math.cos(ang) * 2.8, 0, Math.sin(ang) * 2.8);
        shard.rotation.y = -ang;
        orbitGroup.add(shard);
      }
      root.add(orbitGroup);

      animators.push((elapsed, dt) => {
        crystal.rotation.y += dt * 1.25;
        crystal.position.y = 8.5 + Math.sin(elapsed * 2.2) * 0.35;
        orbitGroup.rotation.y -= dt * 1.5;
        orbitGroup.rotation.x = Math.sin(elapsed * 1.1) * 0.22;
      });
    }
  }

  private pickColliderMaterial(
    type: BoxColliderDef['materialType'],
    mats: {
      concreteMat: THREE.Material;
      wallMat: THREE.Material;
      steelMat: THREE.Material;
      crateMat: THREE.Material;
      pillarMat: THREE.Material;
      cryoMat: THREE.Material;
      obsidianMat: THREE.Material;
      glassMat: THREE.Material;
    },
  ): THREE.Material {
    switch (type) {
      case 'wall':
        return mats.wallMat;
      case 'steel':
      case 'catwalk':
        return mats.steelMat;
      case 'crate':
        return mats.crateMat;
      case 'pillar':
        return mats.pillarMat;
      case 'cryo':
        return mats.cryoMat;
      case 'obsidian':
        return mats.obsidianMat;
      case 'glass':
        return mats.glassMat;
      default:
        return mats.concreteMat;
    }
  }

  private createRampMesh(
    ramp: RampDef,
    surfaceMat: THREE.Material,
    trimMat: THREE.Material,
    copingMat: THREE.Material,
    shadowsEnabled: boolean,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    accentNum: number,
    getTrimMat: (hex: number) => THREE.MeshBasicMaterial,
  ): THREE.Mesh {
    const rise = ramp.yTop - ramp.yBottom;
    const run = ramp.length;
    const slopeLen = Math.hypot(run, rise);
    const angle = Math.atan2(rise, run);
    const deckLen = Math.max(0.5, slopeLen - 0.06);

    const w = ramp.axis === 'z' ? ramp.width : deckLen;
    const d = ramp.axis === 'z' ? deckLen : ramp.width;

    const geo = trackGeo(new THREE.BoxGeometry(w, 0.24, d));
    const mesh = new THREE.Mesh(geo, surfaceMat);

    // Exact top-face alignment with yBottom/yTop so ramp ends sit flush with platforms without poking above
    const midY = (ramp.yBottom + ramp.yTop) / 2 - 0.12 * Math.cos(angle);
    mesh.position.set(ramp.x, midY, ramp.z);

    if (ramp.axis === 'z') {
      mesh.rotation.x = ramp.direction === -1 ? angle : -angle;
    } else {
      mesh.rotation.z = ramp.direction === 1 ? angle : -angle;
    }

    mesh.castShadow = shadowsEnabled;
    mesh.receiveShadow = shadowsEnabled;

    // Anti-slip horizontal tread cleats merged into 1 geo!
    const cleatParts: THREE.BufferGeometry[] = [];
    const cleatCount = Math.max(4, Math.floor(deckLen / 0.85));
    for (let i = 0; i < cleatCount; i++) {
      const t = (i + 0.5) / cleatCount - 0.5;
      if (ramp.axis === 'z') {
        const bar = new THREE.BoxGeometry(ramp.width - 0.55, 0.03, 0.11);
        bar.translate(0, 0.135, t * (deckLen - 0.45));
        cleatParts.push(bar);
      } else {
        const bar = new THREE.BoxGeometry(0.11, 0.03, ramp.width - 0.55);
        bar.translate(t * (deckLen - 0.45), 0.135, 0);
        cleatParts.push(bar);
      }
    }
    const cleatsMesh = new THREE.Mesh(trackGeo(mergeGeos(cleatParts, true)), copingMat);
    mesh.add(cleatsMesh);

    // Armored Guard Curbs + Neon Guide Runners (inset from ramp ends so they never clip into platforms)
    const railLen = Math.max(0.4, deckLen - 0.28);
    const railGeo = trackGeo(
      new THREE.BoxGeometry(
        ramp.axis === 'z' ? 0.16 : railLen,
        0.22,
        ramp.axis === 'z' ? railLen : 0.16,
      ),
    );
    const railL = new THREE.Mesh(railGeo, trimMat);
    const railR = new THREE.Mesh(railGeo, trimMat);
    const neonRailGeo = trackGeo(
      new THREE.BoxGeometry(
        ramp.axis === 'z' ? 0.05 : railLen * 0.96,
        0.04,
        ramp.axis === 'z' ? railLen * 0.96 : 0.05,
      ),
    );
    const neonL = new THREE.Mesh(neonRailGeo, getTrimMat(accentNum));
    const neonR = new THREE.Mesh(neonRailGeo, getTrimMat(accentNum));
    neonL.position.y = 0.132;
    neonR.position.y = 0.132;

    if (ramp.axis === 'z') {
      railL.position.set(-ramp.width / 2 + 0.08, 0.13, 0);
      railR.position.set(ramp.width / 2 - 0.08, 0.13, 0);
    } else {
      railL.position.set(0, 0.13, -ramp.width / 2 + 0.08);
      railR.position.set(0, 0.13, ramp.width / 2 - 0.08);
    }
    railL.add(neonL);
    railR.add(neonR);
    mesh.add(railL, railR);

    return mesh;
  }

  private createJumpPadMesh(
    def: JumpPadDef,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
  ): ActiveJumpPad {
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);

    const baseMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.4, metalness: 0.78 }),
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x52637c, roughness: 0.3, metalness: 0.88 }),
    );
    const glowMat = trackMat(new THREE.MeshBasicMaterial({ color: def.color }));

    // Lathe-turned sculpted turbine housing cradle
    const cowlGeo = trackGeo(
      createLatheGeo(
        [
          [def.radius * 1.22, 0],
          [def.radius * 1.12, 0.16],
          [def.radius * 0.96, 0.24],
          [def.radius * 0.72, 0.24],
          [def.radius * 0.68, 0.08],
          [0, 0.08],
        ],
        16,
        'y',
      ),
    );
    const cowl = new THREE.Mesh(cowlGeo, baseMat);
    group.add(cowl);

    // 6-Blade Spinning Kinetic Rotor Fan recessed inside the pad
    const fanParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(def.radius * 0.56, 0.03, 0.18);
      blade.rotateX(0.32);
      blade.translate(def.radius * 0.32, 0, 0);
      blade.rotateY(ang);
      fanParts.push(blade);
    }
    fanParts.push(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 10));
    const fanMesh = new THREE.Mesh(trackGeo(mergeGeos(fanParts, true)), trimMat);
    fanMesh.position.y = 0.15;
    group.add(fanMesh);

    // Outer & Inner counter-rotating electromagnetic rings
    const outerRingMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(def.radius * 0.84, 0.075, 8, 22)),
      glowMat,
    );
    outerRingMesh.rotation.x = Math.PI / 2;
    outerRingMesh.position.y = 0.26;
    group.add(outerRingMesh);

    const ringMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(def.radius * 0.52, 0.055, 8, 18)),
      glowMat,
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.28;
    group.add(ringMesh);

    // Vertical upward energy vortex cylinder
    const beamGeo = trackGeo(
      new THREE.CylinderGeometry(def.radius * 0.42, def.radius * 0.56, 2.3, 14, 1, true),
    );
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.y = 1.25;
    group.add(beamMesh);

    // 4 Corner Hydraulic Anchor Clamps
    const clampGeo = trackGeo(createBeveledBoxGeo(0.24, 0.3, 0.34, 0.02, 0.04));
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const clamp = new THREE.Mesh(clampGeo, trimMat);
      clamp.position.set(
        Math.cos(ang) * def.radius * 1.06,
        0.16,
        Math.sin(ang) * def.radius * 1.06,
      );
      clamp.rotation.y = -ang;
      group.add(clamp);
    }

    return { def, group, ringMesh, outerRingMesh, fanMesh, beamMesh };
  }

  private createBarrelMesh(
    def: BarrelDef,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    shadowsEnabled: boolean,
  ): ActiveBarrel {
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);

    const redBodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35, metalness: 0.55 }),
    );
    const steelRimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.85 }),
    );
    const hazardMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.hazardStripeMap,
        roughness: 0.45,
        metalness: 0.4,
      }),
    );
    const glowMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }),
    );

    // Lathe-turned ribbed industrial pressure canister
    const drumGeo = trackGeo(
      createLatheGeo(
        [
          [0.0, 0],
          [0.49, 0],
          [0.49, 0.09],
          [0.45, 0.13],
          [0.45, 0.42],
          [0.5, 0.46],
          [0.5, 0.53],
          [0.45, 0.57],
          [0.45, 0.85],
          [0.5, 0.89],
          [0.5, 0.96],
          [0.45, 1.0],
          [0.45, 1.28],
          [0.49, 1.32],
          [0.49, 1.4],
          [0.36, 1.43],
          [0.0, 1.43],
        ],
        16,
        'y',
      ),
    );
    const drum = new THREE.Mesh(drumGeo, redBodyMat);
    drum.castShadow = shadowsEnabled;
    drum.receiveShadow = shadowsEnabled;
    group.add(drum);

    // Hazard belt collar
    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.47, 0.47, 0.24, 16)),
      hazardMat,
    );
    band.position.y = 0.71;
    group.add(band);

    // Glowing sight-glass plasma level gauge
    const gaugeHousing = new THREE.Mesh(
      trackGeo(createBeveledBoxGeo(0.2, 0.42, 0.08, 0.015, 0.02)),
      steelRimMat,
    );
    gaugeHousing.position.set(0, 1.05, 0.46);
    const gaugeDisplay = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8)),
      glowMat,
    );
    gaugeDisplay.position.set(0, 1.05, 0.49);
    group.add(gaugeHousing, gaugeDisplay);

    // Side braided pressure transfer tube
    const sideHose = new THREE.Mesh(
      trackGeo(
        createCableGeo(
          [
            [0.36, 1.42, 0],
            [0.54, 1.25, 0.12],
            [0.54, 0.4, 0.12],
            [0.46, 0.25, 0],
          ],
          0.032,
          10,
          6,
        ),
      ),
      steelRimMat,
    );
    group.add(sideHose);

    // Top pressure valve wheel
    const valveStem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8)),
      steelRimMat,
    );
    valveStem.position.set(0, 1.46, 0);
    const valveWheel = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.12, 0.025, 6, 12)),
      steelRimMat,
    );
    valveWheel.rotation.x = Math.PI / 2;
    valveWheel.position.set(0, 1.52, 0);
    group.add(valveStem, valveWheel);

    return {
      def,
      mesh: group,
      hp: 42,
      exploded: false,
      respawnTimer: 0,
      liquidMesh: gaugeDisplay,
    };
  }

  private createPickupMesh(
    def: PickupSpawnDef,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
  ): ActivePickup {
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);

    const colorMap: Record<PickupKind, number> = {
      health: 0x10b981,
      shield: 0x06b6d4,
      ammo: 0xf59e0b,
      overdrive: 0xf43f5e,
    };
    const color = colorMap[def.kind];

    const pedestalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.4, metalness: 0.78 }),
    );
    const metalTrimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.88 }),
    );
    const glowMat = trackMat(new THREE.MeshBasicMaterial({ color }));
    const whiteGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));

    // Sculpted hexagonal projector cradle
    const pad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.7, 0.88, 0.16, 6)),
      pedestalMat,
    );
    pad.position.y = 0.08;
    group.add(pad);

    const ringPlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.58, 0.62, 0.06, 6)),
      metalTrimMat,
    );
    ringPlate.position.y = 0.18;
    group.add(ringPlate);

    const baseGlowRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.5, 0.038, 6, 18)),
      glowMat,
    );
    baseGlowRing.rotation.x = Math.PI / 2;
    baseGlowRing.position.y = 0.22;
    group.add(baseGlowRing);

    // Recognizable Multi-Part 3D Floating Pickup Icon
    const iconGroup = new THREE.Group();
    iconGroup.position.y = 0.88;

    if (def.kind === 'health') {
      // 3D Medical Cross enclosed in armored rings
      const vBar = createBeveledBoxGeo(0.16, 0.5, 0.16, 0.02, 0.02);
      const hBar = createBeveledBoxGeo(0.5, 0.16, 0.16, 0.02, 0.02);
      const cross = new THREE.Mesh(trackGeo(mergeGeos([vBar, hBar], true)), glowMat);
      iconGroup.add(cross);
    } else if (def.kind === 'shield') {
      // Escutcheon Hex Shield Badge
      const shieldPts: Array<[number, number]> = [
        [0, -0.34],
        [0.28, -0.1],
        [0.26, 0.24],
        [0, 0.34],
        [-0.26, 0.24],
        [-0.28, -0.1],
      ];
      const badge = new THREE.Mesh(
        trackGeo(createExtrudedProfileGeo(shieldPts, 0.14, 0.025, 0.025)),
        glowMat,
      );
      const innerDiamond = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.16, 0)),
        whiteGlowMat,
      );
      innerDiamond.position.z = 0.09;
      iconGroup.add(badge, innerDiamond);
    } else if (def.kind === 'ammo') {
      // Armored Munitions Crate + Twin Brass Cartridges
      const crate = new THREE.Mesh(
        trackGeo(createBeveledBoxGeo(0.48, 0.34, 0.32, 0.03, 0.05)),
        glowMat,
      );
      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.52, 0.08, 0.35)),
        metalTrimMat,
      );
      iconGroup.add(crate, band);
    } else {
      // Hyper-Velocity Overdrive Plasma Core
      const core = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(0.32, 0)),
        glowMat,
      );
      const halo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.42, 0.04, 6, 16)),
        whiteGlowMat,
      );
      halo.rotation.x = Math.PI / 3;
      iconGroup.add(core, halo);
    }
    group.add(iconGroup);

    const gyroGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.025, 6, 20));
    const gyroA = new THREE.Mesh(gyroGeo, glowMat);
    gyroA.position.y = 0.88;
    gyroA.rotation.x = Math.PI / 4;
    group.add(gyroA);

    const gyroB = new THREE.Mesh(gyroGeo, glowMat);
    gyroB.position.y = 0.88;
    gyroB.rotation.z = Math.PI / 4;
    group.add(gyroB);

    return {
      def,
      group,
      orbMesh: iconGroup,
      gyroA,
      gyroB,
      active: true,
      respawnTimer: 0,
    };
  }
}
