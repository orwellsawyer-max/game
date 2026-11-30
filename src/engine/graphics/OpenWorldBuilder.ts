import * as THREE from 'three';
import {
  CITY_ATMS,
  CITY_AVENUES_X,
  CITY_BENCHES,
  CITY_BUS_STOPS,
  CITY_DOORS,
  CITY_FUEL_PUMPS,
  CITY_HYDRANTS,
  CITY_INTERIORS,
  CITY_NEON_SIGNS,
  CITY_STREETLAMPS,
  CITY_STREETS_Z,
  CITY_TRAFFIC_LIGHTS,
  CITY_TREES,
  getOpenWorldTerrainHeight,
  OPEN_WORLD_BARRELS,
  OPEN_WORLD_COLLIDERS,
  OPEN_WORLD_INTEL,
  OPEN_WORLD_PICKUPS,
  OPEN_WORLD_RAMPS,
  OPEN_WORLD_ROADS,
  OPEN_WORLD_VEHICLES,
  SIDEWALK_HEIGHT,
} from '../data/campaignWorld';
import { CAMPAIGN_MISSIONS } from '../data/campaignStory';
import { BoxColliderDef, DoorDef, FuelPumpDef, Vec3Tuple } from '../types';
import { ActiveBarrel, ActivePickup, BuiltEnvironment } from './EnvironmentBuilder';
import { ProceduralTextureSet } from './TextureFactory';
import { ActiveVehicle, createCityVehicleRig } from './VehicleRig';

export interface ActiveMissionBeacon {
  missionId: string;
  group: THREE.Group;
  columnMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  pos: THREE.Vector3;
}

export interface ActiveIntelNode {
  intelId: string;
  group: THREE.Group;
  caseMesh: THREE.Mesh;
  pos: THREE.Vector3;
  collected: boolean;
}

export interface ActiveDoor {
  def: DoorDef;
  pivot: THREE.Group;
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
  closedCollider: BoxColliderDef;
}

export interface ActiveFuelPump {
  def: FuelPumpDef;
  group: THREE.Group;
  hp: number;
  destroyed: boolean;
  respawnTimer: number;
}

export interface ActiveAtmNode {
  id: string;
  kind: 'atm' | 'vending';
  label: string;
  pos: Vec3Tuple;
  cooldownTimer: number;
}

export interface ActiveTrafficLight {
  x: number;
  z: number;
  nsRed: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
}

export interface BuiltOpenWorld extends BuiltEnvironment {
  vehicles: ActiveVehicle[];
  missionBeacons: ActiveMissionBeacon[];
  intelNodes: ActiveIntelNode[];
  doors: ActiveDoor[];
  fuelPumps: ActiveFuelPump[];
  atmNodes: ActiveAtmNode[];
  trafficLights: ActiveTrafficLight[];
  objectiveMarkerGroup: THREE.Group;
  objectiveBeamMesh: THREE.Mesh;
  objectiveRingMesh: THREE.Mesh;
}

export class OpenWorldBuilder {
  private textures: ProceduralTextureSet;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;
  }

  public build(
    shadowsEnabled: boolean,
    collectedIntelIds: string[],
  ): BuiltOpenWorld {
    const root = new THREE.Group();
    const disposablesGeo: THREE.BufferGeometry[] = [];
    const disposablesMat: THREE.Material[] = [];
    const disposablesTex: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposablesGeo.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposablesMat.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposablesTex.push(t);
      return t;
    };

    const cloneScaledTex = (base: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture => {
      const t = trackTex(base.clone());
      t.needsUpdate = true;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(Math.max(1, rx), Math.max(1, ry));
      return t;
    };

    const walkableMeshes: THREE.Mesh[] = [];
    const wallMeshes: THREE.Mesh[] = [];

    // 1. Base City Terrain (1040 x 1040, raised bright stone sidewalks vs recessed asphalt roads)
    const terrainSize = 1040;
    const segs = 128;
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs));
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = getOpenWorldTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      if (vx < -315) {
        col.setHex(0x64748b);
      } else if (Math.max(Math.abs(vx), Math.abs(vz)) > 345) {
        col.setHex(0x274029);
      } else {
        col.setHex(0xe2e8f0); // Crisp light stone footpath modulated by sidewalkMap
      }

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const sidewalkGroundTex = cloneScaledTex(this.textures.sidewalkMap, 140, 140);
    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: sidewalkGroundTex,
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.05,
      }),
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = shadowsEnabled;
    root.add(terrainMesh);
    walkableMeshes.push(terrainMesh);

    // 2. Coastal Western Harbor Ocean Surface & Seawall
    const waterGeo = trackGeo(new THREE.PlaneGeometry(380, 1060));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0c4a6e,
        roughness: 0.14,
        metalness: 0.68,
      }),
    );
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(-508, -0.45, 0);
    root.add(waterMesh);

    const seawallMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 1.4, 640)),
      trackMat(new THREE.MeshStandardMaterial({ map: this.textures.concreteMap, roughness: 0.78 })),
    );
    seawallMesh.position.set(-317, 0.2, 0);
    root.add(seawallMesh);

    // 3. Super-Obvious Dark Charcoal Asphalt Roads + Crisp Raised Concrete Curbs
    const asphaltRoadTexX = cloneScaledTex(this.textures.cityAsphaltMap, 1, 24);
    const asphaltRoadTexZ = cloneScaledTex(this.textures.cityAsphaltMap, 1, 24);

    for (const road of OPEN_WORLD_ROADS) {
      const dx = road.x2 - road.x1;
      const dz = road.z2 - road.z1;
      const len = Math.hypot(dx, dz);
      const geo = trackGeo(new THREE.PlaneGeometry(road.width, len));
      geo.rotateX(-Math.PI / 2);
      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: road.axis === 'z' ? asphaltRoadTexZ : asphaltRoadTexX,
          roughness: 0.82,
          metalness: 0.08,
        }),
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((road.x1 + road.x2) * 0.5, 0.02, (road.z1 + road.z2) * 0.5);
      if (road.axis === 'x') {
        mesh.rotation.y = Math.PI / 2;
      }
      mesh.receiveShadow = shadowsEnabled;
      root.add(mesh);
      walkableMeshes.push(mesh);
    }

    // Crisp Raised Stone Block Curbs (InstancedMesh along all block perimeters)
    const curbBlockCenters = [-180, -60, 60, 180];
    const curbGeo = trackGeo(new THREE.BoxGeometry(100.8, SIDEWALK_HEIGHT + 0.06, 0.48));
    const curbMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68, metalness: 0.06 }),
    );
    const curbSegments: { x: number; z: number; rotY: number }[] = [];
    for (const bx of curbBlockCenters) {
      for (const bz of curbBlockCenters) {
        curbSegments.push({ x: bx, z: bz - 52.6, rotY: 0 });
        curbSegments.push({ x: bx, z: bz + 52.6, rotY: 0 });
        curbSegments.push({ x: bx - 52.6, z: bz, rotY: Math.PI / 2 });
        curbSegments.push({ x: bx + 52.6, z: bz, rotY: Math.PI / 2 });
      }
    }
    const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbSegments.length);
    const dummy = new THREE.Object3D();
    curbSegments.forEach((seg, idx) => {
      dummy.position.set(seg.x, (SIDEWALK_HEIGHT + 0.06) * 0.5, seg.z);
      dummy.rotation.set(0, seg.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      curbInst.setMatrixAt(idx, dummy.matrix);
    });
    curbInst.instanceMatrix.needsUpdate = true;
    curbInst.computeBoundingSphere();
    curbInst.receiveShadow = shadowsEnabled;
    root.add(curbInst);

    // Corner Yellow No-Parking Curbs at Intersections + Stop Bars + Crosswalks + Manholes
    const interGeo = trackGeo(new THREE.PlaneGeometry(14.4, 14.4));
    interGeo.rotateX(-Math.PI / 2);
    const interMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.85, metalness: 0.08 }),
    );
    const stripeGeo = trackGeo(new THREE.PlaneGeometry(0.92, 2.9));
    stripeGeo.rotateX(-Math.PI / 2);
    const stripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const stopBarGeo = trackGeo(new THREE.PlaneGeometry(6.0, 0.55));
    stopBarGeo.rotateX(-Math.PI / 2);
    const manholeGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 12));
    const manholeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.75 }));

    const yellowCurbGeo = trackGeo(new THREE.BoxGeometry(5.5, SIDEWALK_HEIGHT + 0.08, 0.52));
    const yellowCurbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }));

    for (const ax of CITY_AVENUES_X) {
      for (const sz of CITY_STREETS_Z) {
        const sq = new THREE.Mesh(interGeo, interMat);
        sq.position.set(ax, 0.028, sz);
        sq.receiveShadow = shadowsEnabled;
        root.add(sq);

        const mh = new THREE.Mesh(manholeGeo, manholeMat);
        mh.position.set(ax + 1.8, 0.032, sz - 1.6);
        root.add(mh);

        // Zebra Crosswalks
        for (let k = -2; k <= 2; k++) {
          const sN = new THREE.Mesh(stripeGeo, stripeMat);
          sN.position.set(ax + k * 2.15, 0.036, sz - 8.8);
          const sS = new THREE.Mesh(stripeGeo, stripeMat);
          sS.position.set(ax + k * 2.15, 0.036, sz + 8.8);
          const sW = new THREE.Mesh(stripeGeo, stripeMat);
          sW.rotation.y = Math.PI / 2;
          sW.position.set(ax - 8.8, 0.036, sz + k * 2.15);
          const sE = new THREE.Mesh(stripeGeo, stripeMat);
          sE.rotation.y = Math.PI / 2;
          sE.position.set(ax + 8.8, 0.036, sz + k * 2.15);
          root.add(sN, sS, sW, sE);
        }

        // White Stop Bars on approaching right-hand lanes
        const sbN = new THREE.Mesh(stopBarGeo, stripeMat);
        sbN.position.set(ax - 3.6, 0.035, sz - 11.2);
        const sbS = new THREE.Mesh(stopBarGeo, stripeMat);
        sbS.position.set(ax + 3.6, 0.035, sz + 11.2);
        const sbW = new THREE.Mesh(stopBarGeo, stripeMat);
        sbW.rotation.y = Math.PI / 2;
        sbW.position.set(ax - 11.2, 0.035, sz + 3.6);
        const sbE = new THREE.Mesh(stopBarGeo, stripeMat);
        sbE.rotation.y = Math.PI / 2;
        sbE.position.set(ax + 11.2, 0.035, sz - 3.6);
        root.add(sbN, sbS, sbW, sbE);

        // Yellow Intersection Corner Curbs
        for (const sx of [-1, 1]) {
          for (const cz of [-1, 1]) {
            const yc = new THREE.Mesh(yellowCurbGeo, yellowCurbMat);
            yc.position.set(ax + sx * 10.2, (SIDEWALK_HEIGHT + 0.08) * 0.5, sz + cz * 7.42);
            root.add(yc);
          }
        }
      }
    }

    // 4. Green Grass Patches (Central City Park, Hillcrest Suburban Lawns & Harbor Quay Pad)
    const parkGrassTex = cloneScaledTex(this.textures.grassParkMap, 12, 12);
    const parkMat = trackMat(new THREE.MeshStandardMaterial({ map: parkGrassTex, roughness: 0.92 }));
    const centralPark = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(94, 94)), parkMat);
    centralPark.rotation.x = -Math.PI / 2;
    centralPark.position.set(-60, SIDEWALK_HEIGHT + 0.02, -60);
    centralPark.receiveShadow = shadowsEnabled;
    root.add(centralPark);

    // Park Concrete Cross-Paths + Central Fountain
    const pathMat = trackMat(new THREE.MeshStandardMaterial({ map: this.textures.sidewalkMap, roughness: 0.85 }));
    const pathNS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.04, 94)), pathMat);
    pathNS.position.set(-60, SIDEWALK_HEIGHT + 0.03, -60);
    const pathEW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(94, 0.04, 5.5)), pathMat);
    pathEW.position.set(-60, SIDEWALK_HEIGHT + 0.03, -60);
    const fountainRim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(5.2, 5.6, 0.8, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })),
    );
    fountainRim.position.set(-60, SIDEWALK_HEIGHT + 0.4, -60);
    const fountainWater = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(4.4, 4.4, 0.6, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.4 })),
    );
    fountainWater.position.set(-60, SIDEWALK_HEIGHT + 0.54, -60);
    root.add(pathNS, pathEW, fountainRim, fountainWater);

    // Hillcrest Suburbs green lawns
    const suburbLawn = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(102, 102)),
      trackMat(new THREE.MeshStandardMaterial({ map: cloneScaledTex(this.textures.grassParkMap, 14, 14), roughness: 0.92 })),
    );
    suburbLawn.rotation.x = -Math.PI / 2;
    suburbLawn.position.set(185, SIDEWALK_HEIGHT + 0.015, -195);
    suburbLawn.receiveShadow = shadowsEnabled;
    root.add(suburbLawn);

    // 5. Textured City Buildings, Stepped Skyscrapers, Rooftop Helipads, Shops & Houses
    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.concreteMap,
        bumpMap: this.textures.concreteBump,
        bumpScale: 0.03,
        roughness: 0.72,
        metalness: 0.12,
      }),
    );
    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.steelDeckMap,
        roughness: 0.4,
        metalness: 0.65,
      }),
    );
    const obsidianMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.obsidianMap,
        roughness: 0.3,
        metalness: 0.55,
      }),
    );
    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.crateMap,
        roughness: 0.6,
        metalness: 0.2,
      }),
    );
    const brickMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cloneScaledTex(this.textures.brickStorefrontMap, 3, 2),
        roughness: 0.78,
        metalness: 0.08,
      }),
    );
    const stuccoMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cloneScaledTex(this.textures.houseStuccoMap, 3, 2),
        roughness: 0.8,
        metalness: 0.05,
      }),
    );
    const glassTowerMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getGlassTowerMat = (w: number, h: number) => {
      const rx = Math.max(2, Math.round(w / 9));
      const ry = Math.max(3, Math.round(h / 10));
      const key = `${rx}x${ry}`;
      let mat = glassTowerMatCache.get(key);
      if (!mat) {
        const tex = cloneScaledTex(this.textures.skyscraperGlassMap, rx, ry);
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            map: tex,
            emissiveMap: tex,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.16,
            roughness: 0.22,
            metalness: 0.72,
          }),
        );
        glassTowerMatCache.set(key, mat);
      }
      return mat;
    };

    const trimCache = new Map<number, THREE.MeshBasicMaterial>();
    const getTrimMat = (hex: number) => {
      let m = trimCache.get(hex);
      if (!m) {
        m = trackMat(new THREE.MeshBasicMaterial({ color: hex }));
        trimCache.set(hex, m);
      }
      return m;
    };

    const spireLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
    const heliPadMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));

    for (const box of OPEN_WORLD_COLLIDERS) {
      let mat: THREE.Material = concreteMat;
      if (box.facadeStyle === 'glass_tower') {
        mat = getGlassTowerMat(Math.max(box.width, box.depth), box.height);
      } else if (box.facadeStyle === 'brick_shop') {
        mat = brickMat;
      } else if (box.facadeStyle === 'house_stucco') {
        mat = stuccoMat;
      } else if (box.materialType === 'obsidian') {
        mat = obsidianMat;
      } else if (box.materialType === 'steel' || box.materialType === 'pillar' || box.materialType === 'catwalk') {
        mat = steelMat;
      } else if (box.materialType === 'crate') {
        mat = crateMat;
      }

      const geo = trackGeo(new THREE.BoxGeometry(box.width, box.height, box.depth));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.x, box.y + box.height / 2, box.z);
      mesh.castShadow = shadowsEnabled && box.castsShadow;
      mesh.receiveShadow = shadowsEnabled;
      root.add(mesh);

      if (box.walkableTop) walkableMeshes.push(mesh);
      else wallMeshes.push(mesh);

      if (box.trimColor !== undefined) {
        const trimGeo = trackGeo(
          new THREE.BoxGeometry(box.width + 0.12, 0.2, box.depth + 0.12),
        );
        const trimMesh = new THREE.Mesh(trimGeo, getTrimMat(box.trimColor));
        trimMesh.position.set(box.x, box.y + box.height - 0.1, box.z);
        root.add(trimMesh);
      }

      // Stepped skyscraper crowns, rooftop spires & helipads on tall towers
      if (box.facadeStyle === 'glass_tower' && box.height >= 30) {
        const crownH = box.height >= 55 ? 8.5 : 4.2;
        const crown = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(box.width * 0.66, crownH, box.depth * 0.66)),
          getGlassTowerMat(box.width * 0.66, crownH),
        );
        crown.position.set(box.x, box.y + box.height + crownH * 0.5, box.z);
        root.add(crown);

        const mechPod = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(box.width * 0.34, 2.2, box.depth * 0.34)),
          steelMat,
        );
        mechPod.position.set(box.x + box.width * 0.12, box.y + box.height + crownH + 1.1, box.z);
        root.add(mechPod);

        if (box.height >= 48) {
          const spire = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.14, 0.34, 12, 6)),
            steelMat,
          );
          spire.position.set(box.x, box.y + box.height + crownH + 6, box.z);
          const beaconTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 8, 8)), spireLightMat);
          beaconTip.position.set(box.x, box.y + box.height + crownH + 12.2, box.z);
          root.add(spire, beaconTip);
        }

        if (box.height >= 64) {
          const padRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.2, 4.8, 20)), heliPadMat);
          padRing.rotation.x = -Math.PI / 2;
          padRing.position.set(box.x - box.width * 0.12, box.y + box.height + crownH + 0.08, box.z);
          root.add(padRing);
        }
      }
    }

    // 6. Furnished Interior Floors, Lights, Props & Vault Safes for all 14 Enterable Buildings
    const woodFloorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cloneScaledTex(this.textures.woodFloorMap, 4, 4),
        roughness: 0.65,
      }),
    );
    const tileFloorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cloneScaledTex(this.textures.interiorTileMap, 5, 5),
        roughness: 0.45,
      }),
    );

    for (const interior of CITY_INTERIORS) {
      const isWood =
        interior.kind === 'safehouse' ||
        interior.kind === 'suburban_house' ||
        interior.kind === 'cafe' ||
        interior.kind === 'pawn_shop';
      const floor = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(interior.width - 0.5, interior.depth - 0.5)),
        isWood ? woodFloorMat : tileFloorMat,
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(interior.center.x, interior.center.y + 0.03, interior.center.z);
      floor.receiveShadow = shadowsEnabled;
      root.add(floor);

      const panelColor = interior.kind === 'club' ? 0xe879f9 : interior.kind === 'precinct' ? 0xbae6fd : 0xfef3c7;
      const panel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.4, 0.08, 1.4)),
        trackMat(new THREE.MeshBasicMaterial({ color: panelColor })),
      );
      panel.position.set(interior.center.x, interior.center.y + interior.height - 0.08, interior.center.z);
      root.add(panel);

      const lightColor = interior.kind === 'club' ? 0xd946ef : 0xfffbeb;
      const interiorLight = new THREE.PointLight(lightColor, 1.9, 20, 1.4);
      interiorLight.position.set(interior.center.x, interior.center.y + interior.height - 0.45, interior.center.z);
      root.add(interiorLight);

      if (interior.registerPos) {
        const reg = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.55, 0.36, 0.42)),
          trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 })),
        );
        reg.position.set(interior.registerPos.x, interior.registerPos.y + 1.24, interior.registerPos.z);
        const regScreen = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.4, 0.2, 0.05)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399 })),
        );
        regScreen.position.set(interior.registerPos.x, interior.registerPos.y + 1.48, interior.registerPos.z);
        root.add(reg, regScreen);
      }

      if (interior.safePos) {
        const safeDial = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 14)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 })),
        );
        safeDial.rotation.x = Math.PI / 2;
        safeDial.position.set(interior.safePos.x, interior.safePos.y + 0.98, interior.safePos.z + 0.66);
        root.add(safeDial);
      }

      if (interior.kind === 'suburban_house') {
        const tv = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.2, 1.15, 0.1)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
        );
        tv.position.set(interior.center.x - 4, interior.center.y + 1.72, interior.center.z - 4.5);
        root.add(tv);
      } else if (interior.kind === 'bank') {
        const glassDiv = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(7.8, 1.1, 0.08)),
          trackMat(new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.42 })),
        );
        glassDiv.position.set(40, SIDEWALK_HEIGHT + 1.7, 41.2);
        root.add(glassDiv);
      } else if (interior.kind === 'club') {
        const eqWall = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(5.0, 1.8, 0.15)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0xa855f7 })),
        );
        eqWall.position.set(30, SIDEWALK_HEIGHT + 2.2, 163.5);
        root.add(eqWall);
      } else if (interior.kind === 'precinct') {
        const dispatchBoard = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(4.2, 1.5, 0.14)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0x2563eb })),
        );
        dispatchBoard.position.set(160, SIDEWALK_HEIGHT + 2.2, 55.4);
        root.add(dispatchBoard);
      } else if (interior.kind === 'chop_shop') {
        for (const px of [-160.5, -156.5]) {
          const liftPost = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.32, 3.6, 0.32)),
            yellowCurbMat,
          );
          liftPost.position.set(px, SIDEWALK_HEIGHT + 1.8, -162);
          root.add(liftPost);
        }
      } else if (interior.kind === 'safehouse') {
        const laptopBase = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.6, 0.05, 0.42)),
          steelMat,
        );
        laptopBase.position.set(-184, SIDEWALK_HEIGHT + 0.92, 192.2);
        const laptopScreen = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.6, 0.42, 0.04)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0x00d2ff })),
        );
        laptopScreen.position.set(-184, SIDEWALK_HEIGHT + 1.13, 192.0);
        laptopScreen.rotation.x = 0.2;
        root.add(laptopBase, laptopScreen);
      }
    }

    // 7. Hinged Interactive Doors (Swing Smoothly Open/Closed)
    const doors: ActiveDoor[] = [];
    const handleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }));
    const doorGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.55,
      }),
    );

    for (const dDef of CITY_DOORS) {
      const pivot = new THREE.Group();
      pivot.position.set(dDef.hingeX, dDef.hingeY, dDef.hingeZ);
      pivot.rotation.y = dDef.closedYaw;

      const leafMat = trackMat(
        new THREE.MeshStandardMaterial({ color: dDef.color, roughness: 0.5, metalness: 0.25 }),
      );
      const leaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(dDef.width, dDef.height, dDef.thickness)),
        leafMat,
      );
      leaf.position.set(dDef.width * 0.5, dDef.height * 0.5, 0);
      leaf.castShadow = shadowsEnabled;
      pivot.add(leaf);

      if (dDef.hasWindow) {
        const win = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(dDef.width * 0.55, dDef.height * 0.38, dDef.thickness + 0.03)),
          doorGlassMat,
        );
        win.position.set(dDef.width * 0.5, dDef.height * 0.64, 0);
        pivot.add(win);
      }

      const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.26)), handleMat);
      handle.position.set(dDef.width * 0.86, 1.15, 0);
      pivot.add(handle);

      root.add(pivot);

      const isEastWest = Math.abs(Math.sin(dDef.closedYaw)) > 0.7;
      const closedCollider: BoxColliderDef = {
        id: `col_${dDef.id}`,
        x: dDef.hingeX + Math.cos(dDef.closedYaw) * (dDef.width * 0.5),
        y: dDef.hingeY,
        z: dDef.hingeZ - Math.sin(dDef.closedYaw) * (dDef.width * 0.5),
        width: isEastWest ? 0.36 : dDef.width,
        height: dDef.height,
        depth: isEastWest ? dDef.width : 0.36,
        materialType: 'steel',
        walkableTop: false,
        castsShadow: false,
      };

      doors.push({
        def: dDef,
        pivot,
        isOpen: false,
        currentAngle: dDef.closedYaw,
        targetAngle: dDef.closedYaw,
        closedCollider,
      });
    }

    // 8. Functional & Explodable Gas Station Fuel Pumps
    const fuelPumps: ActiveFuelPump[] = [];
    const pumpRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.35 }));
    const pumpScreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399 }));

    for (const fp of CITY_FUEL_PUMPS) {
      const grp = new THREE.Group();
      grp.position.set(fp.x, fp.y, fp.z);

      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.25, 1.4)), concreteMat);
      plinth.position.y = 0.125;
      const pumpBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.95, 0.72)), pumpRedMat);
      pumpBody.position.y = 1.22;
      pumpBody.castShadow = shadowsEnabled;
      const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.76)), pumpScreenMat);
      screen.position.y = 1.65;
      const topper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.24, 0.78)), steelMat);
      topper.position.y = 2.26;
      grp.add(plinth, pumpBody, screen, topper);
      root.add(grp);

      fuelPumps.push({
        def: fp,
        group: grp,
        hp: 65,
        destroyed: false,
        respawnTimer: 0,
      });
    }

    // 9. Interactive ATMs & Soda Vending Machines
    const atmNodes: ActiveAtmNode[] = [];
    const atmBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 }));
    const atmScreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    const vendBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35, metalness: 0.3 }));
    const vendPanelMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    for (const aDef of CITY_ATMS) {
      const g = new THREE.Group();
      g.position.set(aDef.x, aDef.y, aDef.z);
      g.rotation.y = aDef.yaw;

      const body = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.92, aDef.kind === 'vending' ? 2.05 : 1.65, 0.72)),
        aDef.kind === 'vending' ? vendBodyMat : atmBodyMat,
      );
      body.position.y = aDef.kind === 'vending' ? 1.02 : 0.82;
      body.castShadow = shadowsEnabled;

      const screen = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.62, aDef.kind === 'vending' ? 1.15 : 0.42, 0.06)),
        aDef.kind === 'vending' ? vendPanelMat : atmScreenMat,
      );
      screen.position.set(0, aDef.kind === 'vending' ? 1.15 : 1.18, 0.37);
      g.add(body, screen);
      root.add(g);

      atmNodes.push({
        id: aDef.id,
        kind: aDef.kind,
        label: aDef.label,
        pos: { x: aDef.x, y: aDef.y, z: aDef.z },
        cooldownTimer: 0,
      });
    }

    // 10. Animated Intersection Traffic Lights
    const trafficLights: ActiveTrafficLight[] = [];
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8));
    const armGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.18, 0.18));
    const headBoxGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.4, 0.55));
    const bulbGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 8));

    for (const tl of CITY_TRAFFIC_LIGHTS) {
      const grp = new THREE.Group();
      grp.position.set(tl.x, SIDEWALK_HEIGHT, tl.z);
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.y = 3.1;
      const arm = new THREE.Mesh(armGeo, steelMat);
      arm.position.set(-2.0, 5.9, 0);
      const head = new THREE.Mesh(headBoxGeo, obsidianMat);
      head.position.set(-3.8, 5.4, 0);

      const nsRed = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2244 }));
      const nsGreen = trackMat(new THREE.MeshBasicMaterial({ color: 0x064e3b }));
      const ewRed = trackMat(new THREE.MeshBasicMaterial({ color: 0x450a0a }));
      const ewGreen = trackMat(new THREE.MeshBasicMaterial({ color: 0x10b981 }));

      const bNsR = new THREE.Mesh(bulbGeo, nsRed);
      bNsR.position.set(-3.8, 5.75, 0.3);
      const bNsG = new THREE.Mesh(bulbGeo, nsGreen);
      bNsG.position.set(-3.8, 5.05, 0.3);
      const bEwR = new THREE.Mesh(bulbGeo, ewRed);
      bEwR.position.set(-3.5, 5.75, 0);
      const bEwG = new THREE.Mesh(bulbGeo, ewGreen);
      bEwG.position.set(-3.5, 5.05, 0);

      grp.add(pole, arm, head, bNsR, bNsG, bEwR, bEwG);
      root.add(grp);
      trafficLights.push({ x: tl.x, z: tl.z, nsRed, nsGreen, ewRed, ewGreen });
    }

    // 11. Bus Stop Shelters, Fire Hydrants & Park Benches
    const busShelterRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.4 }));
    const busGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.38 }));
    const woodBenchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 }));
    const hydrantMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.35 }));
    const busRoadBoxMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true }));

    for (const bs of CITY_BUS_STOPS) {
      const bg = new THREE.Group();
      bg.position.set(bs.x, SIDEWALK_HEIGHT, bs.z);
      bg.rotation.y = bs.yaw;

      const backGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 2.3, 0.1)), busGlassMat);
      backGlass.position.set(0, 1.25, -0.8);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.14, 1.9)), busShelterRoofMat);
      roof.position.set(0, 2.45, 0);
      const pL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8)), steelMat);
      pL.position.set(-2.0, 1.2, -0.78);
      const pR = pL.clone();
      pR.position.x = 2.0;
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 0.12, 0.55)), woodBenchMat);
      seat.position.set(0, 0.52, -0.4);
      const postSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.8, 0.1)), trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
      postSign.position.set(2.3, 2.1, 0.5);
      bg.add(backGlass, roof, pL, pR, seat, postSign);
      root.add(bg);

      // Painted yellow road bus bay box beside curb
      const bay = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 10.5)), busRoadBoxMat);
      bay.rotation.x = -Math.PI / 2;
      bay.position.set(bs.x + (bs.x > 0 ? -4.8 : 4.8), 0.04, bs.z);
      root.add(bay);
    }

    const hydrantBodyGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.2, 0.72, 10));
    const hydrantCapGeo = trackGeo(new THREE.SphereGeometry(0.18, 10, 8));
    for (const fh of CITY_HYDRANTS) {
      const hg = new THREE.Group();
      hg.position.set(fh.x, SIDEWALK_HEIGHT, fh.z);
      const hb = new THREE.Mesh(hydrantBodyGeo, hydrantMat);
      hb.position.y = 0.36;
      const hc = new THREE.Mesh(hydrantCapGeo, hydrantMat);
      hc.position.y = 0.72;
      hg.add(hb, hc);
      root.add(hg);
    }

    for (const bn of CITY_BENCHES) {
      const bng = new THREE.Group();
      bng.position.set(bn.x, SIDEWALK_HEIGHT, bn.z);
      bng.rotation.y = bn.yaw;
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.1, 0.58)), woodBenchMat);
      seat.position.y = 0.46;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.42, 0.08)), woodBenchMat);
      back.position.set(0, 0.74, -0.25);
      back.rotation.x = -0.15;
      const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.46, 0.5)), steelMat);
      legL.position.set(-0.9, 0.23, 0);
      const legR = legL.clone();
      legR.position.x = 0.9;
      bng.add(seat, back, legL, legR);
      root.add(bng);
    }

    // 12. Crisp Procedural Neon Storefront Signs & Rooftop Avenue Billboards
    const billboardSigns = [
      ...CITY_NEON_SIGNS,
      { x: -14, y: 12, z: 129, yaw: Math.PI / 2, width: 12, height: 4.5, text: 'SPRUNK ENERGY · 99¢', bgHex: '#064e3b', fgHex: '#4ade80' },
      { x: 14, y: 14, z: -129, yaw: -Math.PI / 2, width: 13, height: 4.8, text: 'VERIDIA BANK VAULT', bgHex: '#0f172a', fgHex: '#fbbf24' },
      { x: -128, y: 11, z: -14, yaw: 0, width: 12, height: 4.2, text: 'REDLINE CHOP SHOP', bgHex: '#2e1065', fgHex: '#e879f9' },
    ];
    for (const sign of billboardSigns) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = sign.bgHex;
        ctx.fillRect(0, 0, 512, 128);
        ctx.strokeStyle = sign.fgHex;
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 496, 112);
        ctx.fillStyle = sign.fgHex;
        ctx.font = 'bold 42px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sign.text, 256, 66);
      }
      const tex = trackTex(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      const sMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sign.width, sign.height, 0.28)),
        trackMat(new THREE.MeshBasicMaterial({ map: tex })),
      );
      sMesh.position.set(sign.x, sign.y, sign.z);
      sMesh.rotation.y = sign.yaw;
      root.add(sMesh);
    }

    // 13. City Park & Suburban Trees + Streetlamps
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.4, 8));
    const crownGeo = trackGeo(new THREE.IcosahedronGeometry(2.4, 1));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }));
    const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 }));
    for (const tr of CITY_TREES) {
      const g = new THREE.Group();
      g.position.set(tr.x, SIDEWALK_HEIGHT, tr.z);
      g.scale.setScalar(tr.scale);
      const t = new THREE.Mesh(trunkGeo, trunkMat);
      t.position.y = 1.7;
      t.castShadow = shadowsEnabled;
      const c = new THREE.Mesh(crownGeo, crownMat);
      c.position.y = 4.6;
      c.castShadow = shadowsEnabled;
      g.add(t, c);
      root.add(g);
    }

    const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 6.4, 8));
    const lampBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    for (const sl of CITY_STREETLAMPS) {
      const lg = new THREE.Group();
      lg.position.set(sl.x, SIDEWALK_HEIGHT, sl.z);
      lg.rotation.y = sl.yaw;
      const p = new THREE.Mesh(lampPostGeo, steelMat);
      p.position.y = 3.2;
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.12, 0.12)), steelMat);
      arm.position.set(0.85, 6.3, 0);
      const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.16, 0.3)), lampBulbMat);
      bulb.position.set(1.55, 6.18, 0);
      lg.add(p, arm, bulb);
      root.add(lg);
    }

    // 14. Ramps, Explosive Barrels, Pickups
    for (const ramp of OPEN_WORLD_RAMPS) {
      const rise = ramp.yTop - ramp.yBottom;
      const hyp = Math.hypot(ramp.length, rise);
      const slopeAngle = Math.atan2(rise, ramp.length);
      const geo = trackGeo(new THREE.BoxGeometry(ramp.width, 0.4, hyp));
      const mesh = new THREE.Mesh(geo, concreteMat);
      mesh.position.set(ramp.x, (ramp.yBottom + ramp.yTop) * 0.5 - 0.15, ramp.z);
      mesh.rotation.z = ramp.direction === 1 ? slopeAngle : -slopeAngle;
      root.add(mesh);
      walkableMeshes.push(mesh);
    }

    const barrels: ActiveBarrel[] = [];
    const barrelBodyGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 1.28, 12));
    const barrelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.45 }),
    );
    for (const bd of OPEN_WORLD_BARRELS) {
      const gy = getOpenWorldTerrainHeight(bd.x, bd.z);
      const grp = new THREE.Group();
      grp.position.set(bd.x, Math.max(gy, bd.y), bd.z);
      const body = new THREE.Mesh(barrelBodyGeo, barrelMat);
      body.position.y = 0.64;
      body.castShadow = shadowsEnabled;
      grp.add(body);
      root.add(grp);
      barrels.push({
        def: { ...bd, y: Math.max(gy, bd.y) },
        mesh: grp,
        hp: 40,
        exploded: false,
        respawnTimer: 0,
      });
    }

    const pickups: ActivePickup[] = [];
    const orbGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));
    for (const pk of OPEN_WORLD_PICKUPS) {
      const gy = getOpenWorldTerrainHeight(pk.x, pk.z);
      const py = Math.max(gy, pk.y);
      const colHex =
        pk.kind === 'health'
          ? 0x10b981
          : pk.kind === 'shield'
            ? 0x00d2ff
            : pk.kind === 'overdrive'
              ? 0xff3b5c
              : 0xf59e0b;
      const grp = new THREE.Group();
      grp.position.set(pk.x, py, pk.z);
      const orb = new THREE.Mesh(
        orbGeo,
        trackMat(
          new THREE.MeshStandardMaterial({
            color: colHex,
            emissive: colHex,
            emissiveIntensity: 0.85,
            roughness: 0.2,
            metalness: 0.4,
          }),
        ),
      );
      orb.position.y = 0.95;
      grp.add(orb);
      root.add(grp);
      pickups.push({
        def: { ...pk, y: py },
        group: grp,
        orbMesh: orb,
        active: true,
        respawnTimer: 0,
      });
    }

    // 15. Parked Drivable City Vehicles
    const vehicles: ActiveVehicle[] = [];
    for (const vDef of OPEN_WORLD_VEHICLES) {
      const veh = createCityVehicleRig(
        vDef.id,
        vDef.label,
        vDef.kind,
        vDef.x,
        vDef.z,
        vDef.yaw,
        shadowsEnabled,
        vDef.id.includes('pier') ? 0xe11d48 : vDef.id.includes('downtown') ? 0x1e293b : undefined,
      );
      root.add(veh.root);
      vehicles.push(veh);
    }

    // 16. World Mission Start Beacons
    const missionBeacons: ActiveMissionBeacon[] = [];
    const beaconColGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.4, 24, 14, 1, true));
    const beaconRingGeo = trackGeo(new THREE.TorusGeometry(1.85, 0.12, 8, 28));

    for (const mission of CAMPAIGN_MISSIONS) {
      const colorHex =
        mission.kind === 'story'
          ? 0xf59e0b
          : mission.kind === 'outpost'
            ? 0xff3b5c
            : 0x00d2ff;
      const by = getOpenWorldTerrainHeight(mission.startBeaconPos.x, mission.startBeaconPos.z);
      const grp = new THREE.Group();
      grp.position.set(mission.startBeaconPos.x, by, mission.startBeaconPos.z);

      const colMesh = new THREE.Mesh(
        beaconColGeo,
        trackMat(
          new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      colMesh.position.y = 12;

      const ringMesh = new THREE.Mesh(
        beaconRingGeo,
        trackMat(new THREE.MeshBasicMaterial({ color: colorHex })),
      );
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 0.3;

      grp.add(colMesh, ringMesh);
      root.add(grp);
      missionBeacons.push({
        missionId: mission.id,
        group: grp,
        columnMesh: colMesh,
        ringMesh,
        pos: grp.position,
      });
    }

    // 17. Discoverable Cash Stashes & Evidence Cases
    const intelNodes: ActiveIntelNode[] = [];
    const intelGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.25, 0.48));
    const intelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.5,
      }),
    );

    for (const intel of OPEN_WORLD_INTEL) {
      const already = collectedIntelIds.includes(intel.id);
      const iy = Math.max(getOpenWorldTerrainHeight(intel.pos.x, intel.pos.z), intel.pos.y);
      const grp = new THREE.Group();
      grp.position.set(intel.pos.x, iy + 0.65, intel.pos.z);
      grp.visible = !already;

      const caseMesh = new THREE.Mesh(intelGeo, intelMat);
      grp.add(caseMesh);
      root.add(grp);
      intelNodes.push({
        intelId: intel.id,
        group: grp,
        caseMesh,
        pos: grp.position,
        collected: already,
      });
    }

    // 18. Active Mission Objective Marker
    const objectiveMarkerGroup = new THREE.Group();
    objectiveMarkerGroup.visible = false;
    const objectiveBeamMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.6, 1.2, 48, 12, 1, true)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    objectiveBeamMesh.position.y = 24;
    const objectiveRingMesh = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(4.5, 5.0, 32)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.68,
        }),
      ),
    );
    objectiveRingMesh.rotation.x = -Math.PI / 2;
    objectiveRingMesh.position.y = 0.25;
    objectiveMarkerGroup.add(objectiveBeamMesh, objectiveRingMesh);
    root.add(objectiveMarkerGroup);

    const updateAnimatedProps = (elapsedSeconds: number, dt: number) => {
      for (const d of doors) {
        d.currentAngle = THREE.MathUtils.damp(d.currentAngle, d.targetAngle, 9, dt);
        d.pivot.rotation.y = d.currentAngle;
      }

      for (const atm of atmNodes) {
        if (atm.cooldownTimer > 0) {
          atm.cooldownTimer = Math.max(0, atm.cooldownTimer - dt);
        }
      }

      const nsGreenPhase = Math.floor(elapsedSeconds / 8) % 2 === 0;
      for (const tl of trafficLights) {
        tl.nsGreen.color.setHex(nsGreenPhase ? 0x10b981 : 0x052e16);
        tl.nsRed.color.setHex(nsGreenPhase ? 0x3b0712 : 0xff2244);
        tl.ewGreen.color.setHex(nsGreenPhase ? 0x052e16 : 0x10b981);
        tl.ewRed.color.setHex(nsGreenPhase ? 0xff2244 : 0x3b0712);
      }

      for (const fp of fuelPumps) {
        if (fp.destroyed) {
          fp.respawnTimer -= dt;
          if (fp.respawnTimer <= 0) {
            fp.destroyed = false;
            fp.hp = 65;
            fp.group.visible = true;
          }
        }
      }

      for (const pk of pickups) {
        if (!pk.active) {
          pk.respawnTimer -= dt;
          if (pk.respawnTimer <= 0) {
            pk.active = true;
            pk.group.visible = true;
          }
          continue;
        }
        pk.orbMesh.rotation.y += dt * 1.8;
        pk.orbMesh.position.y = 0.95 + Math.sin(elapsedSeconds * 2.8 + pk.def.x) * 0.14;
      }

      for (const b of barrels) {
        if (b.exploded) {
          b.respawnTimer -= dt;
          if (b.respawnTimer <= 0) {
            b.exploded = false;
            b.hp = 40;
            b.mesh.visible = true;
          }
        }
      }

      for (const mb of missionBeacons) {
        if (mb.group.visible) {
          mb.ringMesh.position.y = 0.45 + Math.sin(elapsedSeconds * 3.0) * 0.18;
          mb.columnMesh.rotation.y += dt * 0.8;
        }
      }

      for (const intel of intelNodes) {
        if (!intel.collected) {
          intel.caseMesh.rotation.y += dt * 1.4;
          intel.caseMesh.position.y = Math.sin(elapsedSeconds * 2.5 + intel.pos.x) * 0.14;
        }
      }

      if (objectiveMarkerGroup.visible) {
        objectiveBeamMesh.rotation.y += dt * 1.1;
        const pulse = 1 + Math.sin(elapsedSeconds * 4) * 0.06;
        objectiveRingMesh.scale.set(pulse, pulse, 1);
      }
    };

    const dispose = () => {
      for (const g of disposablesGeo) g.dispose();
      for (const m of disposablesMat) m.dispose();
      for (const t of disposablesTex) t.dispose();
      for (const v of vehicles) {
        v.root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) mesh.material.forEach((mt) => mt.dispose());
            else mesh.material?.dispose();
          }
        });
      }
    };

    return {
      root,
      barrels,
      pickups,
      jumpPads: [],
      walkableMeshes,
      wallMeshes,
      vehicles,
      missionBeacons,
      intelNodes,
      doors,
      fuelPumps,
      atmNodes,
      trafficLights,
      objectiveMarkerGroup,
      objectiveBeamMesh,
      objectiveRingMesh,
      updateAnimatedProps,
      dispose,
    };
  }
}
