import * as THREE from 'three';
import {
  getWar20RoadFactor,
  getWar20TerrainHeight,
  WAR20_BLUE_FOB,
  WAR20_BOULDERS,
  WAR20_BUNKERS,
  WAR20_GRID_N,
  WAR20_RED_FOB,
  WAR20_SECTOR,
  WAR20_SECTORS,
  WAR20_SIZE,
  WAR20_TREES,
} from '../data/war20Map';
import {
  ActiveJumpPad,
  ActivePickup,
  BuiltEnvironment,
  SectorBeaconVisual,
} from './EnvironmentBuilder';
import { ProceduralTextureSet } from './TextureFactory';

export class War20Builder {
  private textures: ProceduralTextureSet;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;
  }

  public build(shadowsEnabled: boolean): BuiltEnvironment {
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

    const walkableMeshes: THREE.Mesh[] = [];
    const wallMeshes: THREE.Mesh[] = [];
    const jumpPads: ActiveJumpPad[] = [];
    const pickups: ActivePickup[] = [];
    const sectorBeacons: SectorBeaconVisual[] = [];

    // 1. 1000x1000m Alpine Valley Terrain Mesh (200x200 grid matching collision heightfield)
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(WAR20_SIZE, WAR20_SIZE, WAR20_GRID_N, WAR20_GRID_N));
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colorArray = new Float32Array(posAttr.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getWar20TerrainHeight(x, z);
      posAttr.setY(i, y);

      const hx = getWar20TerrainHeight(x + 2.5, z) - getWar20TerrainHeight(x - 2.5, z);
      const hz = getWar20TerrainHeight(x, z + 2.5) - getWar20TerrainHeight(x, z - 2.5);
      const slope = Math.hypot(hx, hz) / 5.0;

      const road = getWar20RoadFactor(x, z);
      const distBlue = Math.hypot(x - WAR20_BLUE_FOB.x, z - WAR20_BLUE_FOB.z);
      const distRed = Math.hypot(x - WAR20_RED_FOB.x, z - WAR20_RED_FOB.z);
      const inFob = distBlue < 34 || distRed < 34 || Math.hypot(x, z) < 25;

      if (y > 32) {
        col.setRGB(0.76, 0.81, 0.86);
      } else if (slope > 0.72 || y > 22) {
        const shade = 0.42 + ((Math.sin(x * 0.21 + z * 0.17) + 1) * 0.5) * 0.12;
        col.setRGB(shade, shade * 0.98, shade * 0.95);
      } else if (road > 0.45) {
        col.setRGB(0.49, 0.44, 0.36);
      } else if (inFob) {
        col.setRGB(0.36, 0.39, 0.42);
      } else {
        const vary = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.05;
        col.setRGB(0.21 + vary, 0.36 + vary * 1.1, 0.18 + vary * 0.5);
      }

      colorArray[i * 3] = col.r;
      colorArray[i * 3 + 1] = col.g;
      colorArray[i * 3 + 2] = col.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.textures.grassParkMap,
        roughness: 0.92,
        metalness: 0.04,
      }),
    );
    if (terrainMat.map) {
      terrainMat.map.repeat.set(95, 95);
    }

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = shadowsEnabled;
    root.add(terrainMesh);
    walkableMeshes.push(terrainMesh);

    // 2. Instanced Alpine Pine Forest
    const treeCount = WAR20_TREES.length;
    if (treeCount > 0) {
      const dummy = new THREE.Object3D();
      const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 4.2, 7));
      trunkGeo.translate(0, 2.1, 0);
      const trunkMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x4b3423, roughness: 0.94, metalness: 0.02 }),
      );

      const lowerPineGeo = trackGeo(new THREE.ConeGeometry(2.35, 5.2, 7));
      lowerPineGeo.translate(0, 5.1, 0);
      const upperPineGeo = trackGeo(new THREE.ConeGeometry(1.65, 4.4, 7));
      upperPineGeo.translate(0, 7.6, 0);

      const pineMatLower = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.88, metalness: 0.02 }),
      );
      const pineMatUpper = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x286136, roughness: 0.86, metalness: 0.02 }),
      );

      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      const lowInst = new THREE.InstancedMesh(lowerPineGeo, pineMatLower, treeCount);
      const highInst = new THREE.InstancedMesh(upperPineGeo, pineMatUpper, treeCount);

      trunkInst.castShadow = shadowsEnabled;
      lowInst.castShadow = shadowsEnabled;
      highInst.castShadow = shadowsEnabled;
      lowInst.receiveShadow = shadowsEnabled;

      for (let i = 0; i < treeCount; i++) {
        const t = WAR20_TREES[i];
        dummy.position.set(t.x, t.y - 0.35, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        lowInst.setMatrixAt(i, dummy.matrix);
        highInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      lowInst.instanceMatrix.needsUpdate = true;
      highInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      lowInst.computeBoundingSphere();
      highInst.computeBoundingSphere();
      root.add(trunkInst, lowInst, highInst);
    }

    // 3. Instanced Boulders
    const boulderCount = WAR20_BOULDERS.length;
    if (boulderCount > 0) {
      const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
      const boulderMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x646b75,
          roughness: 0.84,
          metalness: 0.08,
        }),
      );
      const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
      boulderInst.castShadow = shadowsEnabled;
      boulderInst.receiveShadow = shadowsEnabled;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < boulderCount; i++) {
        const b = WAR20_BOULDERS[i];
        dummy.position.set(b.x, b.y + b.scaleY * 0.42, b.z);
        dummy.rotation.set(0.18, b.rotY, 0.12);
        dummy.scale.set(b.scaleX, b.scaleY, b.scaleZ);
        dummy.updateMatrix();
        boulderInst.setMatrixAt(i, dummy.matrix);
      }
      boulderInst.instanceMatrix.needsUpdate = true;
      boulderInst.computeBoundingSphere();
      root.add(boulderInst);
    }

    // 4. Concrete Bunkers & Tactical Trim
    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.wallPanelMap,
        color: 0x6c7584,
        roughness: 0.82,
        metalness: 0.14,
      }),
    );
    const blueStripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
        roughness: 0.4,
      }),
    );
    const redStripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.75,
        roughness: 0.4,
      }),
    );
    const neutralStripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
        roughness: 0.4,
      }),
    );

    WAR20_BUNKERS.forEach((b) => {
      const mesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.width, b.height, b.depth)),
        concreteMat,
      );
      mesh.position.set(b.x, b.y + b.height * 0.5, b.z);
      mesh.castShadow = shadowsEnabled;
      mesh.receiveShadow = shadowsEnabled;
      root.add(mesh);
      walkableMeshes.push(mesh);
      wallMeshes.push(mesh);

      const stripeMat =
        b.team === 'blue' ? blueStripeMat : b.team === 'red' ? redStripeMat : neutralStripeMat;
      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.width + 0.14, 0.22, b.depth + 0.14)),
        stripeMat,
      );
      trim.position.set(b.x, b.y + b.height - 0.16, b.z);
      root.add(trim);
    });

    // 5. Ramps
    const rampMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.28 }),
    );
    WAR20_SECTOR.ramps.forEach((r) => {
      const dy = r.yTop - r.yBottom;
      const len = Math.hypot(r.length, dy);
      const angle = Math.atan2(dy, r.length);
      const geo = trackGeo(new THREE.BoxGeometry(r.width, 0.35, len));
      const mesh = new THREE.Mesh(geo, rampMat);
      mesh.position.set(r.x, (r.yBottom + r.yTop) * 0.5 - 0.16, r.z);
      mesh.rotation.x = r.direction === -1 ? angle : -angle;
      mesh.receiveShadow = shadowsEnabled;
      mesh.castShadow = shadowsEnabled;
      root.add(mesh);
      walkableMeshes.push(mesh);
    });

    // 6. Blue & Red FOB Flag Spires & Field Gun Shop Crate Terminal at Blue FOB
    const buildFobFlag = (fx: number, fz: number, colorHex: number) => {
      const fy = getWar20TerrainHeight(fx, fz);
      const pole = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 14, 8)),
        concreteMat,
      );
      pole.position.set(fx, fy + 7, fz);
      root.add(pole);

      const banner = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.2, 2.2, 0.18)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 0.85,
          }),
        ),
      );
      banner.position.set(fx + 2.1, fy + 12.6, fz);
      root.add(banner);
    };
    buildFobFlag(-14, WAR20_BLUE_FOB.z + 4, 0x0ea5e9);
    buildFobFlag(14, WAR20_RED_FOB.z - 4, 0xef4444);

    // Blue FOB Armory / Gun Shop Crate Kiosk
    const shopX = 7.5;
    const shopZ = WAR20_BLUE_FOB.z - 8;
    const shopY = getWar20TerrainHeight(shopX, shopZ);
    const shopBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 1.35, 1.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 })),
    );
    shopBase.position.set(shopX, shopY + 0.68, shopZ);
    root.add(shopBase);

    const shopHolo = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 0.72, 0.12)),
      trackMat(
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 }),
      ),
    );
    shopHolo.position.set(shopX, shopY + 2.1, shopZ);
    root.add(shopHolo);

    // 7. Jump Pads
    WAR20_SECTOR.jumpPads.forEach((jp) => {
      const group = new THREE.Group();
      group.position.set(jp.x, jp.y + 0.08, jp.z);
      const baseMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(jp.radius, jp.radius * 1.08, 0.25, 16)),
        concreteMat,
      );
      const ringMesh = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(jp.radius * 0.78, 0.14, 8, 24)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: jp.color,
            emissive: jp.color,
            emissiveIntensity: 1.4,
          }),
        ),
      );
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 0.16;
      group.add(baseMesh, ringMesh);
      root.add(group);
      jumpPads.push({ def: jp, group, ringMesh });
    });

    // 8. Field Pickups
    const pickupColors: Record<string, number> = {
      health: 0x22c55e,
      shield: 0x0ea5e9,
      ammo: 0xf59e0b,
      overdrive: 0xc026d3,
    };
    WAR20_SECTOR.pickups.forEach((pk) => {
      const group = new THREE.Group();
      group.position.set(pk.x, pk.y, pk.z);
      const c = pickupColors[pk.kind] ?? 0x38bdf8;
      const orbMesh = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.42, 0)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: c,
            emissive: c,
            emissiveIntensity: 1.2,
            roughness: 0.25,
          }),
        ),
      );
      orbMesh.position.y = 0.85;
      group.add(orbMesh);
      root.add(group);
      pickups.push({
        def: pk,
        group,
        orbMesh,
        active: true,
        respawnTimer: 0,
      });
    });

    // 9. Capturable Sector Beacons (Alpha / Bravo / Charlie)
    WAR20_SECTORS.forEach((sec) => {
      const sy = getWar20TerrainHeight(sec.x, sec.z);
      const ringMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
        }),
      );
      const ring = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(sec.radius - 0.55, sec.radius, 40)),
        ringMat,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sec.x, sy + 0.28, sec.z);
      root.add(ring);

      const pylon = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 6.2, 8)),
        concreteMat,
      );
      pylon.position.set(sec.x, sy + 3.1, sec.z);
      root.add(pylon);

      const beamMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.24,
        }),
      );
      const beam = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 42, 12)),
        beamMat,
      );
      beam.position.set(sec.x, sy + 21, sec.z);
      root.add(beam);

      const orbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        }),
      );
      const orbMesh = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.85, 0)), orbMat);
      orbMesh.position.set(sec.x, sy + 6.9, sec.z);
      root.add(orbMesh);

      sectorBeacons.push({
        id: sec.id,
        ringMat,
        beamMat,
        orbMat,
        orbMesh,
      });
    });

    return {
      root,
      barrels: [],
      pickups,
      jumpPads,
      walkableMeshes,
      wallMeshes,
      sectorBeacons,
      updateAnimatedProps: (elapsedSeconds: number, dt: number) => {
        shopHolo.rotation.y += dt * 1.1;
        shopHolo.position.y = shopY + 2.1 + Math.sin(elapsedSeconds * 2.5) * 0.12;
        for (let i = 0; i < pickups.length; i++) {
          const p = pickups[i];
          if (!p.active) continue;
          p.orbMesh.rotation.y += dt * 2.2;
          p.orbMesh.position.y = 0.85 + Math.sin(elapsedSeconds * 3 + i) * 0.14;
        }
        for (let i = 0; i < jumpPads.length; i++) {
          jumpPads[i].ringMesh.rotation.z += dt * 1.8;
        }
        for (let i = 0; i < sectorBeacons.length; i++) {
          sectorBeacons[i].orbMesh.rotation.y += dt * 1.6;
        }
      },
      dispose: () => {
        disposablesGeo.forEach((g) => g.dispose());
        disposablesMat.forEach((m) => m.dispose());
      },
    };
  }
}
