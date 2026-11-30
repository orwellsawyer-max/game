import * as THREE from 'three';
import { SectorDefinition } from '../types';
import {
  createBeveledBoxGeo,
  createCableGeo,
  createExtrudedProfileGeo,
  createGantryTrussGeo,
  createLatheGeo,
  mergeGeos,
} from './GeometryKit';
import { ProceduralTextureSet } from './TextureFactory';

/**
 * Handcrafted Architectural Arena Dressing Builder.
 * Adds instanced wall buttresses, overhead gantry trusses, catwalk safety railings,
 * braided pipe manifolds, floor exhaust turbines, holographic sector banners,
 * and scenic orbital/skyline vistas while preserving 120 FPS draw-call budgets.
 */
export class ArenaPropsBuilder {
  private textures: ProceduralTextureSet;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;
  }

  public populate(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    animators: Array<(elapsed: number, dt: number) => void>,
    accentNum: number,
  ): void {
    const darkSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b485e,
        roughness: 0.42,
        metalness: 0.78,
      }),
    );
    const brightSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.34,
        metalness: 0.84,
      }),
    );
    const copperPipeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.32,
        metalness: 0.85,
      }),
    );
    const conduitMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2a3444,
        roughness: 0.48,
        metalness: 0.65,
      }),
    );
    const accentGlowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentNum,
      }),
    );
    const softBeaconMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
      }),
    );
    const holoPanelMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.holoGridMap,
        color: accentNum,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    // 1. Scenic Panorama: Gradient Sky, Orbital Ring, Planet Crescent, Megastructures & Cruisers
    this.buildScenicVista(
      sector,
      root,
      trackGeo,
      trackMat,
      animators,
      accentNum,
      darkSteelMat,
      brightSteelMat,
      accentGlowMat,
      softBeaconMat,
    );

    // 2. Perimeter Wall Buttresses, Overhead Conduit Pipes & Glowing Bus Bars
    this.buildPerimeterArchitecture(
      sector,
      root,
      trackGeo,
      trackMat,
      accentNum,
      darkSteelMat,
      brightSteelMat,
      copperPipeMat,
      conduitMat,
      accentGlowMat,
      holoPanelMat,
    );

    // 3. Overhead Gantry Trusses & Suspended Floodlight Fixtures (indoor & atrium)
    if (sector.environmentType !== 'outdoor') {
      this.buildOverheadGantries(
        sector,
        root,
        trackGeo,
        trackMat,
        accentNum,
        darkSteelMat,
        brightSteelMat,
        accentGlowMat,
      );
    } else {
      // Outdoor perimeter floodlight towers & security holo-fencing atop parapets
      this.buildOutdoorSkyTowers(
        sector,
        root,
        trackGeo,
        trackMat,
        accentNum,
        darkSteelMat,
        brightSteelMat,
        accentGlowMat,
      );
    }

    // 4. Catwalk Safety Railings along walkable upper ledges (respecting ramp openings!)
    this.buildCatwalkRailings(
      sector,
      root,
      trackGeo,
      brightSteelMat,
      darkSteelMat,
      accentGlowMat,
    );

    // 5. Embedded Floor Exhaust Turbine Grates & Ramp Approach Chevrons
    this.buildFloorTurbinesAndChevrons(
      sector,
      root,
      trackGeo,
      trackMat,
      animators,
      accentNum,
      darkSteelMat,
      brightSteelMat,
    );

    // 6. Corner Industrial Chiller / Capacitor / Reactor Assemblies
    this.buildCornerMachinery(
      sector,
      root,
      trackGeo,
      trackMat,
      animators,
      accentNum,
      darkSteelMat,
      brightSteelMat,
      copperPipeMat,
      accentGlowMat,
    );
  }

  private buildScenicVista(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    animators: Array<(elapsed: number, dt: number) => void>,
    accentNum: number,
    darkSteelMat: THREE.Material,
    brightSteelMat: THREE.Material,
    accentGlowMat: THREE.Material,
    beaconMat: THREE.Material,
  ): void {
    // Vertex-colored gradient atmospheric sky dome
    const skyGeo = trackGeo(new THREE.SphereGeometry(210, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const pos = skyGeo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const zenith = new THREE.Color(sector.skyColor).lerp(new THREE.Color(0x0f172a), 0.25);
    const midSky = new THREE.Color(sector.skyColor).lerp(new THREE.Color(sector.ambientSkyColor), 0.35);
    const horizon = new THREE.Color(sector.ambientSkyColor).lerp(new THREE.Color(accentNum), 0.16);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp(y / 190, 0, 1);
      if (t < 0.25) {
        tmpCol.copy(horizon).lerp(midSky, t / 0.25);
      } else {
        tmpCol.copy(midSky).lerp(zenith, (t - 0.25) / 0.75);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const skyMat = trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
      }),
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.y = -12;
    root.add(skyMesh);

    // Distant Planet / Orbital Moon + Sunlit Ring (dramatic silhouette on outdoor/atrium maps)
    const moonGroup = new THREE.Group();
    moonGroup.position.set(-88, 72, -135);
    const moon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(19, 24, 18)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          emissive: sector.ambientSkyColor,
          emissiveIntensity: 0.25,
          roughness: 0.75,
          metalness: 0.08,
          fog: false,
        }),
      ),
    );
    moonGroup.add(moon);

    const planetRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(24, 33, 48)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: sector.ambientSkyColor,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          fog: false,
        }),
      ),
    );
    planetRing.rotation.set(Math.PI * 0.4, 0.25, -0.3);
    moonGroup.add(planetRing);
    root.add(moonGroup);

    // Distant Sci-Fi Megastructure Skyline Ring (Instanced towers + spire tips + warning beacons)
    const towerCount = 24;
    const towerGeoParts: THREE.BufferGeometry[] = [];
    const baseShaft = new THREE.BoxGeometry(10, 48, 10);
    towerGeoParts.push(baseShaft);
    const upperStep = new THREE.BoxGeometry(7.2, 22, 7.2);
    upperStep.translate(0, 32, 0);
    towerGeoParts.push(upperStep);
    const spireMast = new THREE.CylinderGeometry(0.3, 0.9, 18, 6);
    spireMast.translate(0, 48, 0);
    towerGeoParts.push(spireMast);
    const mergedTowerGeo = trackGeo(mergeGeos(towerGeoParts, true));

    const towerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.55,
        metalness: 0.65,
        fog: true,
      }),
    );
    const towerInst = new THREE.InstancedMesh(mergedTowerGeo, towerMat, towerCount);

    const beaconGeo = trackGeo(new THREE.BoxGeometry(1.1, 1.1, 1.1));
    const beaconInst = new THREE.InstancedMesh(beaconGeo, accentGlowMat, towerCount);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < towerCount; i++) {
      const ang = (i / towerCount) * Math.PI * 2 + 0.14;
      const dist = 104 + (i % 3) * 18;
      const hScale = 0.75 + ((i * 7) % 5) * 0.24;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      dummy.position.set(x, 12 * hScale - 10, z);
      dummy.rotation.set(0, -ang, 0);
      dummy.scale.set(0.85 + (i % 2) * 0.35, hScale, 0.85 + (i % 2) * 0.35);
      dummy.updateMatrix();
      towerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 12 * hScale - 10 + 57 * hScale, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      beaconInst.setMatrixAt(i, dummy.matrix);
    }
    towerInst.instanceMatrix.needsUpdate = true;
    towerInst.computeBoundingSphere();
    beaconInst.instanceMatrix.needsUpdate = true;
    beaconInst.computeBoundingSphere();
    root.add(towerInst, beaconInst);

    // Orbital Cargo Cruisers drifting slowly in outer airspace
    const cruiserHullGeo = trackGeo(
      mergeGeos(
        [
          createBeveledBoxGeo(4.2, 1.8, 14, 0.35, 0.45),
          (() => {
            const bridge = createBeveledBoxGeo(2.6, 1.4, 4.4, 0.2, 0.3);
            bridge.translate(0, 1.4, -2.5);
            return bridge;
          })(),
          (() => {
            const podL = createLatheGeo(
              [
                [0.45, -2.5],
                [0.85, -1.2],
                [0.85, 1.8],
                [0.55, 2.5],
              ],
              10,
              'z',
            );
            podL.translate(-2.8, -0.2, -3.5);
            return podL;
          })(),
          (() => {
            const podR = createLatheGeo(
              [
                [0.45, -2.5],
                [0.85, -1.2],
                [0.85, 1.8],
                [0.55, 2.5],
              ],
              10,
              'z',
            );
            podR.translate(2.8, -0.2, -3.5);
            return podR;
          })(),
        ],
        true,
      ),
    );

    const cruisers: Array<{ group: THREE.Group; radius: number; speed: number; y: number; phase: number }> = [];
    const cruiserCount = sector.environmentType === 'outdoor' ? 3 : 2;
    for (let c = 0; c < cruiserCount; c++) {
      const cg = new THREE.Group();
      const hull = new THREE.Mesh(cruiserHullGeo, c % 2 === 0 ? darkSteelMat : brightSteelMat);
      cg.add(hull);

      const thrusterL = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.6, 8, 8)),
        beaconMat,
      );
      thrusterL.position.set(-2.8, -0.2, -6.2);
      const thrusterR = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.6, 8, 8)),
        beaconMat,
      );
      thrusterR.position.set(2.8, -0.2, -6.2);
      cg.add(thrusterL, thrusterR);

      const navLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.35, 0.35, 0.35)),
        accentGlowMat,
      );
      navLight.position.set(0, 2.3, -2.5);
      cg.add(navLight);

      const radius = 84 + c * 22;
      const y = 34 + c * 11;
      root.add(cg);
      cruisers.push({ group: cg, radius, speed: 0.045 + c * 0.015, y, phase: c * 2.1 });
    }

    // Cloud Deck Rim for outdoor high-altitude arenas ('spire' & 'obsidian')
    if (sector.environmentType === 'outdoor') {
      const cloudRing = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(56, 175, 42)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: sector.ambientSkyColor,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      cloudRing.rotation.x = -Math.PI / 2;
      cloudRing.position.y = -4.5;
      root.add(cloudRing);
    }

    animators.push((elapsed) => {
      for (const cr of cruisers) {
        const ang = elapsed * cr.speed + cr.phase;
        cr.group.position.set(
          Math.cos(ang) * cr.radius,
          cr.y + Math.sin(elapsed * 0.6 + cr.phase) * 1.4,
          Math.sin(ang) * cr.radius,
        );
        cr.group.rotation.y = -ang;
      }
    });
  }

  private buildPerimeterArchitecture(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    accentNum: number,
    darkSteelMat: THREE.Material,
    brightSteelMat: THREE.Material,
    copperPipeMat: THREE.Material,
    conduitMat: THREE.Material,
    accentGlowMat: THREE.Material,
    holoPanelMat: THREE.Material,
  ): void {
    const hw = sector.arenaWidth * 0.5 - 1.1;
    const hd = sector.arenaDepth * 0.5 - 1.1;
    const wallH = sector.environmentType === 'outdoor' ? 3.2 : 11.4;

    // Angled heavy architectural wall buttress profile (single merged geo instanced around perimeter)
    const ribParts: THREE.BufferGeometry[] = [];
    const mainRib = createBeveledBoxGeo(1.1, wallH, 1.1, 0.08, 0.14);
    mainRib.translate(0, wallH * 0.5, 0);
    ribParts.push(mainRib);

    const baseGusset = createExtrudedProfileGeo(
      [
        [-0.7, 0],
        [0.7, 0],
        [0.45, 2.2],
        [-0.45, 2.2],
      ],
      1.3,
      0.04,
      0.04,
    );
    baseGusset.rotateY(Math.PI / 2);
    ribParts.push(baseGusset);

    const capHead = createBeveledBoxGeo(1.36, 0.55, 1.36, 0.06, 0.12);
    capHead.translate(0, wallH - 0.3, 0);
    ribParts.push(capHead);

    const buttressGeo = trackGeo(mergeGeos(ribParts, true));
    const ledStripGeo = trackGeo(new THREE.BoxGeometry(0.16, Math.min(wallH * 0.72, 7.5), 0.14));

    const ribPositions: Array<{ x: number; z: number; rotY: number }> = [];
    const stepX = 11.5;
    for (let x = -hw + 7; x <= hw - 7; x += stepX) {
      ribPositions.push({ x, z: -hd, rotY: 0 });
      ribPositions.push({ x, z: hd, rotY: Math.PI });
    }
    const stepZ = 11.5;
    for (let z = -hd + 7; z <= hd - 7; z += stepZ) {
      ribPositions.push({ x: -hw, z, rotY: Math.PI / 2 });
      ribPositions.push({ x: hw, z, rotY: -Math.PI / 2 });
    }

    if (ribPositions.length > 0) {
      const ribInst = new THREE.InstancedMesh(buttressGeo, darkSteelMat, ribPositions.length);
      const ledInst = new THREE.InstancedMesh(ledStripGeo, accentGlowMat, ribPositions.length);
      const dummy = new THREE.Object3D();

      for (let i = 0; i < ribPositions.length; i++) {
        const rp = ribPositions[i];
        dummy.position.set(rp.x, 0, rp.z);
        dummy.rotation.set(0, rp.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        ribInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(
          rp.x + Math.sin(rp.rotY) * 0.58,
          Math.min(wallH * 0.45, 4.2),
          rp.z + Math.cos(rp.rotY) * 0.58,
        );
        dummy.updateMatrix();
        ledInst.setMatrixAt(i, dummy.matrix);
      }
      ribInst.instanceMatrix.needsUpdate = true;
      ribInst.computeBoundingSphere();
      ledInst.instanceMatrix.needsUpdate = true;
      ledInst.computeBoundingSphere();
      root.add(ribInst, ledInst);
    }

    // Perimeter Horizontal Conduit Pipe Runs + Glowing Bus Strip along walls (at safe height above player collision!)
    const conduitY = sector.environmentType === 'outdoor' ? 1.25 : 4.6;
    const pipeNS = trackGeo(
      createCableGeo(
        [
          [-hw + 1, conduitY, -hd + 0.55],
          [0, conduitY, -hd + 0.55],
          [hw - 1, conduitY, -hd + 0.55],
        ],
        0.18,
        8,
        6,
      ),
    );
    const pipeNorth = new THREE.Mesh(pipeNS, copperPipeMat);
    const pipeSouth = new THREE.Mesh(pipeNS, copperPipeMat);
    pipeSouth.position.z = hd * 2 - 1.1;
    root.add(pipeNorth, pipeSouth);

    const pipeEW = trackGeo(
      createCableGeo(
        [
          [-hw + 0.55, conduitY, -hd + 1],
          [-hw + 0.55, conduitY, 0],
          [-hw + 0.55, conduitY, hd - 1],
        ],
        0.18,
        8,
        6,
      ),
    );
    const pipeWest = new THREE.Mesh(pipeEW, conduitMat);
    const pipeEast = new THREE.Mesh(pipeEW, conduitMat);
    pipeEast.position.x = hw * 2 - 1.1;
    root.add(pipeWest, pipeEast);

    // Holographic Tactical Sector Banners mounted high on North & South walls
    if (sector.environmentType !== 'outdoor') {
      const bannerGeo = trackGeo(new THREE.PlaneGeometry(14, 3.2));
      const frameGeo = trackGeo(createBeveledBoxGeo(14.5, 3.6, 0.25, 0.06, 0.1));

      const bannerSpecs = [
        { x: 0, y: 8.6, z: -hd + 0.25, rotY: 0 },
        { x: 0, y: 8.6, z: hd - 0.25, rotY: Math.PI },
      ];
      for (const b of bannerSpecs) {
        const frame = new THREE.Mesh(frameGeo, brightSteelMat);
        frame.position.set(b.x, b.y, b.z);
        frame.rotation.y = b.rotY;
        root.add(frame);

        const holo = new THREE.Mesh(bannerGeo, holoPanelMat);
        holo.position.set(b.x, b.y, b.z + (b.rotY === 0 ? 0.16 : -0.16));
        holo.rotation.y = b.rotY;
        root.add(holo);
      }
    }

    // Subtle colored ground trim beacon studs along wall baseboards
    const beaconStudGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.18));
    const studMat = trackMat(new THREE.MeshBasicMaterial({ color: accentNum }));
    const studCount = Math.min(24, ribPositions.length);
    if (studCount > 0) {
      const studInst = new THREE.InstancedMesh(beaconStudGeo, studMat, studCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < studCount; i++) {
        const rp = ribPositions[i];
        dummy.position.set(
          rp.x + Math.sin(rp.rotY) * 0.72,
          0.16,
          rp.z + Math.cos(rp.rotY) * 0.72,
        );
        dummy.rotation.set(0, rp.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        studInst.setMatrixAt(i, dummy.matrix);
      }
      studInst.instanceMatrix.needsUpdate = true;
      studInst.computeBoundingSphere();
      root.add(studInst);
    }
  }

  private buildOverheadGantries(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    accentNum: number,
    darkSteelMat: THREE.Material,
    brightSteelMat: THREE.Material,
    accentGlowMat: THREE.Material,
  ): void {
    const ceilH = sector.id === 'cryo' ? 14.2 : sector.id === 'reactor' ? 14.8 : 12.2;
    const spanX = sector.arenaWidth - 4;
    const trussGeo = trackGeo(createGantryTrussGeo(spanX, 1.35, 1.25, 10));

    const zRows = [-sector.arenaDepth * 0.3, 0, sector.arenaDepth * 0.3];
    const trussInst = new THREE.InstancedMesh(trussGeo, darkSteelMat, zRows.length);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < zRows.length; i++) {
      dummy.position.set(0, ceilH - 0.85, zRows[i]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trussInst.setMatrixAt(i, dummy.matrix);
    }
    trussInst.instanceMatrix.needsUpdate = true;
    trussInst.computeBoundingSphere();
    root.add(trussInst);

    // Suspended Armored Floodlight Pods & Soft Volumetric Light Cones
    const podHousingGeo = trackGeo(
      mergeGeos(
        [
          createBeveledBoxGeo(1.8, 0.36, 0.9, 0.04, 0.08),
          (() => {
            const stem = new THREE.CylinderGeometry(0.1, 0.1, 0.6, 6);
            stem.translate(0, 0.45, 0);
            return stem;
          })(),
        ],
        true,
      ),
    );
    const lensGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.08, 0.65));
    const coneGeo = trackGeo(new THREE.ConeGeometry(4.2, 7.5, 14, 1, true));
    const lensMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const coneMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentNum,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    const podX = [-15, 15];
    const totalPods = zRows.length * podX.length;
    const podInst = new THREE.InstancedMesh(podHousingGeo, brightSteelMat, totalPods);
    const lensInst = new THREE.InstancedMesh(lensGeo, lensMat, totalPods);
    const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, totalPods);

    let idx = 0;
    for (const z of zRows) {
      for (const x of podX) {
        dummy.position.set(x, ceilH - 1.9, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        podInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(x, ceilH - 2.08, z);
        dummy.updateMatrix();
        lensInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(x, ceilH - 5.8, z);
        dummy.updateMatrix();
        coneInst.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    podInst.instanceMatrix.needsUpdate = true;
    podInst.computeBoundingSphere();
    lensInst.instanceMatrix.needsUpdate = true;
    lensInst.computeBoundingSphere();
    coneInst.instanceMatrix.needsUpdate = true;
    coneInst.computeBoundingSphere();
    root.add(podInst, lensInst, coneInst);

    // Longitudinal Cross Conduit Beam
    const spineGeo = trackGeo(createBeveledBoxGeo(1.1, 0.55, sector.arenaDepth - 4, 0.04, 0.08));
    const spineL = new THREE.Mesh(spineGeo, brightSteelMat);
    spineL.position.set(-15, ceilH - 0.45, 0);
    const spineR = new THREE.Mesh(spineGeo, brightSteelMat);
    spineR.position.set(15, ceilH - 0.45, 0);
    root.add(spineL, spineR);

    // Glow accent strips along longitudinal spines
    const stripGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.1, sector.arenaDepth - 8));
    const stripL = new THREE.Mesh(stripGeo, accentGlowMat);
    stripL.position.set(-15, ceilH - 0.75, 0);
    const stripR = new THREE.Mesh(stripGeo, accentGlowMat);
    stripR.position.set(15, ceilH - 0.75, 0);
    root.add(stripL, stripR);
  }

  private buildOutdoorSkyTowers(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    accentNum: number,
    darkSteelMat: THREE.Material,
    brightSteelMat: THREE.Material,
    accentGlowMat: THREE.Material,
  ): void {
    const hw = sector.arenaWidth * 0.5 - 1.2;
    const hd = sector.arenaDepth * 0.5 - 1.2;

    // 4 Corner Stadium Pylon Light Towers framing outdoor arenas
    const pylonParts: THREE.BufferGeometry[] = [];
    const mast = createBeveledBoxGeo(1.5, 13.5, 1.5, 0.08, 0.15);
    mast.translate(0, 6.75, 0);
    pylonParts.push(mast);
    const head = createBeveledBoxGeo(3.6, 1.4, 2.2, 0.08, 0.15);
    head.translate(0, 13.8, 0.4);
    pylonParts.push(head);
    const pylonGeo = trackGeo(mergeGeos(pylonParts, true));
    const emitterGeo = trackGeo(new THREE.BoxGeometry(3.0, 0.85, 0.25));
    const emitterMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));

    const corners = [
      { x: -hw, z: -hd, rot: Math.PI * 0.25 },
      { x: hw, z: -hd, rot: -Math.PI * 0.25 },
      { x: -hw, z: hd, rot: Math.PI * 0.75 },
      { x: hw, z: hd, rot: -Math.PI * 0.75 },
    ];
    for (const c of corners) {
      const pylon = new THREE.Mesh(pylonGeo, darkSteelMat);
      pylon.position.set(c.x, 0, c.z);
      pylon.rotation.y = c.rot;
      root.add(pylon);

      const emitter = new THREE.Mesh(emitterGeo, emitterMat);
      emitter.position.set(0, 13.8, 1.45);
      pylon.add(emitter);
    }

    // Perimeter Holographic Energy Fence above low parapets
    const fenceMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentNum,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const barGeoH = trackGeo(new THREE.BoxGeometry(sector.arenaWidth - 4, 0.06, 0.06));
    const barGeoV = trackGeo(new THREE.BoxGeometry(0.06, 0.06, sector.arenaDepth - 4));

    for (const zSign of [-1, 1]) {
      const rail = new THREE.Mesh(barGeoH, accentGlowMat);
      rail.position.set(0, 4.1, zSign * hd);
      root.add(rail);

      const field = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sector.arenaWidth - 4, 1.4)),
        fenceMat,
      );
      field.position.set(0, 3.4, zSign * hd);
      root.add(field);
    }
    for (const xSign of [-1, 1]) {
      const rail = new THREE.Mesh(barGeoV, accentGlowMat);
      rail.position.set(xSign * hw, 4.1, 0);
      root.add(rail);

      const field = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sector.arenaDepth - 4, 1.4)),
        fenceMat,
      );
      field.rotation.y = Math.PI / 2;
      field.position.set(xSign * hw, 3.4, 0);
      root.add(field);
    }

    // Corner Antenna Dishes
    const dishGeo = trackGeo(
      createLatheGeo(
        [
          [0.05, 0],
          [0.9, 0.18],
          [1.6, 0.65],
          [1.52, 0.7],
          [0.82, 0.24],
          [0.05, 0.06],
        ],
        14,
        'y',
      ),
    );
    for (let i = 0; i < 2; i++) {
      const dish = new THREE.Mesh(dishGeo, brightSteelMat);
      dish.position.set(i === 0 ? -hw + 2.5 : hw - 2.5, 4.2, -hd + 2.5);
      dish.rotation.x = 0.55;
      dish.rotation.z = i === 0 ? -0.3 : 0.3;
      root.add(dish);
    }
  }

  private buildCatwalkRailings(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    brightSteelMat: THREE.Material,
    darkSteelMat: THREE.Material,
    accentGlowMat: THREE.Material,
  ): void {
    // Place crisp double-bar railings along walkable elevated catwalks & bridges
    // while keeping openings where ramps connect so movement feels unrestricted.
    const railParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const addRailingSegment = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      yBase: number,
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1.2) return;
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const yaw = Math.atan2(dx, dz);

      const posts = Math.max(2, Math.floor(len / 3.2) + 1);
      for (let p = 0; p < posts; p++) {
        const t = posts === 1 ? 0.5 : p / (posts - 1);
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const post = new THREE.BoxGeometry(0.08, 0.92, 0.08);
        post.translate(px, yBase + 0.46, pz);
        railParts.push(post);
      }

      const topBar = new THREE.BoxGeometry(0.075, 0.075, len);
      topBar.rotateY(yaw);
      topBar.translate(midX, yBase + 0.9, midZ);
      railParts.push(topBar);

      const midBar = new THREE.BoxGeometry(0.045, 0.045, len);
      midBar.rotateY(yaw);
      midBar.translate(midX, yBase + 0.5, midZ);
      railParts.push(midBar);

      const led = new THREE.BoxGeometry(0.028, 0.028, len * 0.92);
      led.rotateY(yaw);
      led.translate(midX, yBase + 0.94, midZ);
      glowParts.push(led);
    };

    const overlapsRamp = (px: number, pz: number, yTop: number): boolean => {
      for (const r of sector.ramps) {
        if (Math.abs(r.yTop - yTop) > 0.6) continue;
        const rxMin = r.x - (r.axis === 'x' ? r.length * 0.5 + 1.4 : r.width * 0.5 + 1.1);
        const rxMax = r.x + (r.axis === 'x' ? r.length * 0.5 + 1.4 : r.width * 0.5 + 1.1);
        const rzMin = r.z - (r.axis === 'z' ? r.length * 0.5 + 1.4 : r.width * 0.5 + 1.1);
        const rzMax = r.z + (r.axis === 'z' ? r.length * 0.5 + 1.4 : r.width * 0.5 + 1.1);
        if (px >= rxMin && px <= rxMax && pz >= rzMin && pz <= rzMax) {
          return true;
        }
      }
      return false;
    };

    const touchesConnectedDeck = (px: number, pz: number, yTop: number, ownId: string): boolean => {
      for (const other of sector.colliders) {
        if (other.id === ownId || !other.walkableTop) continue;
        const otherTop = other.y + other.height;
        if (Math.abs(otherTop - yTop) > 0.65) continue;
        if (
          Math.abs(px - other.x) <= other.width * 0.5 + 0.35 &&
          Math.abs(pz - other.z) <= other.depth * 0.5 + 0.35
        ) {
          return true;
        }
      }
      return false;
    };

    for (const col of sector.colliders) {
      if (col.materialType !== 'catwalk' || !col.walkableTop) continue;
      const topY = col.y + col.height;
      const hw = col.width * 0.5 - 0.14;
      const hd = col.depth * 0.5 - 0.14;

      // Test each of the 4 edges in chunks so ramp openings & platform junctions stay wide open!
      const edges: Array<[number, number, number, number]> = [
        [col.x - hw, col.z - hd, col.x + hw, col.z - hd],
        [col.x - hw, col.z + hd, col.x + hw, col.z + hd],
        [col.x - hw, col.z - hd, col.x - hw, col.z + hd],
        [col.x + hw, col.z - hd, col.x + hw, col.z + hd],
      ];

      for (const [ex1, ez1, ex2, ez2] of edges) {
        const edgeLen = Math.hypot(ex2 - ex1, ez2 - ez1);
        const segs = Math.max(1, Math.round(edgeLen / 5.0));
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const sx1 = THREE.MathUtils.lerp(ex1, ex2, t0);
          const sz1 = THREE.MathUtils.lerp(ez1, ez2, t0);
          const sx2 = THREE.MathUtils.lerp(ex1, ex2, t1);
          const sz2 = THREE.MathUtils.lerp(ez1, ez2, t1);
          const mx = (sx1 + sx2) * 0.5;
          const mz = (sz1 + sz2) * 0.5;
          if (!overlapsRamp(mx, mz, topY) && !touchesConnectedDeck(mx, mz, topY, col.id)) {
            addRailingSegment(sx1, sz1, sx2, sz2, topY);
          }
        }
      }
    }

    if (railParts.length > 0) {
      const mergedRails = trackGeo(mergeGeos(railParts, true));
      const railsMesh = new THREE.Mesh(mergedRails, brightSteelMat);
      root.add(railsMesh);
    }
    if (glowParts.length > 0) {
      const mergedGlow = trackGeo(mergeGeos(glowParts, true));
      const glowMesh = new THREE.Mesh(mergedGlow, accentGlowMat);
      root.add(glowMesh);
    }

    // Also add protective gusset brackets under bridge overhangs
    for (const col of sector.colliders) {
      if (col.materialType === 'catwalk' && col.y >= 1.5 && col.width >= 16) {
        const trussGeo = trackGeo(createGantryTrussGeo(col.width * 0.92, 0.7, col.depth * 0.72, 6));
        const truss = new THREE.Mesh(trussGeo, darkSteelMat);
        truss.position.set(col.x, col.y - 0.37, col.z);
        root.add(truss);
      }
    }
  }

  private buildFloorTurbinesAndChevrons(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    animators: Array<(elapsed: number, dt: number) => void>,
    accentNum: number,
    darkSteelMat: THREE.Material,
    brightSteelMat: THREE.Material,
  ): void {
    // Animated holographic directional chevrons leading onto every ramp
    const chevronMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.chevronMap,
        color: accentNum,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    const chevGeo = trackGeo(new THREE.PlaneGeometry(2.4, 2.8));
    for (const r of sector.ramps) {
      if (r.yBottom > 0.2) continue;
      const offsetDist = r.length * 0.5 + 1.85;
      const cx =
        r.axis === 'x' ? r.x - r.direction * offsetDist : r.x;
      const cz =
        r.axis === 'z' ? r.z - r.direction * offsetDist : r.z;

      const chev = new THREE.Mesh(chevGeo, chevronMat);
      chev.rotation.x = -Math.PI / 2;
      if (r.axis === 'z') {
        chev.rotation.z = r.direction === -1 ? 0 : Math.PI;
      } else {
        chev.rotation.z = r.direction === 1 ? -Math.PI / 2 : Math.PI / 2;
      }
      chev.position.set(cx, r.yBottom + 0.025, cz);
      root.add(chev);
    }

    // 4 Embedded Floor Exhaust Fan Grates at Arena Quadrants
    const fanFrameGeo = trackGeo(
      createLatheGeo(
        [
          [1.65, 0],
          [1.65, 0.06],
          [1.38, 0.06],
          [1.38, 0.01],
        ],
        12,
        'y',
      ),
    );

    const bladeGeoParts: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(1.15, 0.03, 0.28);
      blade.rotateX(0.35);
      blade.translate(0.62, 0, 0);
      blade.rotateY(ang);
      bladeGeoParts.push(blade);
    }
    const hub = new THREE.CylinderGeometry(0.28, 0.32, 0.08, 10);
    bladeGeoParts.push(hub);
    const fanRotorGeo = trackGeo(mergeGeos(bladeGeoParts, true));

    const grateBars: THREE.BufferGeometry[] = [];
    for (let g = -1.0; g <= 1.01; g += 0.5) {
      const bar = new THREE.BoxGeometry(2.6, 0.03, 0.08);
      bar.translate(0, 0.055, g);
      grateBars.push(bar);
    }
    const grateGeo = trackGeo(mergeGeos(grateBars, true));

    const ventRotors: THREE.Mesh[] = [];
    const ventPositions: Array<[number, number]> = [
      [-sector.arenaWidth * 0.28, sector.arenaDepth * 0.34],
      [sector.arenaWidth * 0.28, sector.arenaDepth * 0.34],
      [-sector.arenaWidth * 0.28, -sector.arenaDepth * 0.34],
      [sector.arenaWidth * 0.28, -sector.arenaDepth * 0.34],
    ];

    for (const [vx, vz] of ventPositions) {
      // Skip if covered by a solid ground-level collider
      let blocked = false;
      for (const col of sector.colliders) {
        if (
          col.y <= 0.2 &&
          Math.abs(vx - col.x) < col.width * 0.5 + 1.8 &&
          Math.abs(vz - col.z) < col.depth * 0.5 + 1.8
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const ring = new THREE.Mesh(fanFrameGeo, darkSteelMat);
      ring.position.set(vx, 0.01, vz);
      root.add(ring);

      const grate = new THREE.Mesh(grateGeo, brightSteelMat);
      grate.position.set(vx, 0.01, vz);
      root.add(grate);

      const rotor = new THREE.Mesh(fanRotorGeo, brightSteelMat);
      rotor.position.set(vx, 0.03, vz);
      root.add(rotor);
      ventRotors.push(rotor);
    }

    animators.push((_, dt) => {
      this.textures.chevronMap.offset.y -= dt * 1.1;
      for (let i = 0; i < ventRotors.length; i++) {
        ventRotors[i].rotation.y += dt * (2.6 + (i % 2) * 0.7);
      }
    });
  }

  private buildCornerMachinery(
    sector: SectorDefinition,
    root: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T,
    animators: Array<(elapsed: number, dt: number) => void>,
    accentNum: number,
    darkSteelMat: THREE.Material,
    brightSteelMat: THREE.Material,
    copperPipeMat: THREE.Material,
    accentGlowMat: THREE.Material,
  ): void {
    // High-craftsmanship industrial Coolant/Capacitor Silos in perimeter corner nooks
    const siloBodyGeo = trackGeo(
      createLatheGeo(
        [
          [0, 0],
          [1.25, 0],
          [1.25, 0.45],
          [1.05, 0.55],
          [1.05, 3.6],
          [1.2, 3.75],
          [1.2, 4.15],
          [0.75, 4.55],
          [0, 4.55],
        ],
        14,
        'y',
      ),
    );
    const coilRingGeo = trackGeo(new THREE.TorusGeometry(1.16, 0.08, 6, 16));
    const coreTubeGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 2.8, 10));
    const pipeArcGeo = trackGeo(
      createCableGeo(
        [
          [0.85, 0.6, 0],
          [1.45, 1.8, 0.3],
          [1.35, 3.3, 0],
          [0.65, 4.2, 0],
        ],
        0.1,
        10,
        6,
      ),
    );

    const pulseMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentNum,
        transparent: true,
        opacity: 0.85,
      }),
    );

    const hw = sector.arenaWidth * 0.5 - 3.6;
    const hd = sector.arenaDepth * 0.5 - 3.6;
    const cornerSpots = [
      { x: -hw, z: -hd, rotY: Math.PI * 0.25 },
      { x: hw, z: -hd, rotY: -Math.PI * 0.25 },
      { x: -hw, z: hd, rotY: Math.PI * 0.75 },
      { x: hw, z: hd, rotY: -Math.PI * 0.75 },
    ];

    for (const spot of cornerSpots) {
      let overlaps = false;
      for (const col of sector.colliders) {
        if (
          col.y <= 1.0 &&
          col.width < 50 &&
          col.depth < 50 &&
          Math.abs(spot.x - col.x) < col.width * 0.5 + 1.8 &&
          Math.abs(spot.z - col.z) < col.depth * 0.5 + 1.8
        ) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const unit = new THREE.Group();
      unit.position.set(spot.x, 0, spot.z);
      unit.rotation.y = spot.rotY;

      const tank = new THREE.Mesh(siloBodyGeo, darkSteelMat);
      unit.add(tank);

      for (const ry of [1.1, 2.1, 3.1]) {
        const ring = new THREE.Mesh(coilRingGeo, brightSteelMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        unit.add(ring);
      }

      const gaugeCore = new THREE.Mesh(coreTubeGeo, pulseMat);
      gaugeCore.position.set(0, 2.1, 1.02);
      unit.add(gaugeCore);

      const sidePipe = new THREE.Mesh(pipeArcGeo, copperPipeMat);
      unit.add(sidePipe);

      const capGlow = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.65, 0.05, 6, 14)),
        accentGlowMat,
      );
      capGlow.rotation.x = Math.PI / 2;
      capGlow.position.y = 4.58;
      unit.add(capGlow);

      root.add(unit);
    }

    animators.push((elapsed) => {
      pulseMat.opacity = 0.65 + Math.sin(elapsed * 3.2) * 0.25;
    });
  }
}
