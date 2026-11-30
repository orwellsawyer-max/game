import * as THREE from 'three';
import { getOpenWorldTerrainHeight } from '../data/campaignWorld';
import { CollisionSystem } from '../physics/CollisionSystem';
import { CityVehicleKind } from '../types';

export interface VehicleStatsSpec {
  maxSpeed: number;
  boostMaxSpeed: number;
  accel: number;
  turnRate: number;
  colliderRadius: number;
  height: number;
  wheelRadius: number;
  ramMultiplier: number;
  cameraDist: number;
  cameraHeight: number;
}

export const VEHICLE_SPECS: Record<CityVehicleKind, VehicleStatsSpec> = {
  sedan: {
    maxSpeed: 26,
    boostMaxSpeed: 36,
    accel: 19,
    turnRate: 2.05,
    colliderRadius: 1.5,
    height: 1.7,
    wheelRadius: 0.38,
    ramMultiplier: 4.5,
    cameraDist: 6.8,
    cameraHeight: 2.8,
  },
  taxi: {
    maxSpeed: 27,
    boostMaxSpeed: 37,
    accel: 20,
    turnRate: 2.1,
    colliderRadius: 1.5,
    height: 1.8,
    wheelRadius: 0.38,
    ramMultiplier: 4.5,
    cameraDist: 6.8,
    cameraHeight: 2.8,
  },
  sports: {
    maxSpeed: 36,
    boostMaxSpeed: 49,
    accel: 29,
    turnRate: 2.35,
    colliderRadius: 1.48,
    height: 1.45,
    wheelRadius: 0.38,
    ramMultiplier: 5.2,
    cameraDist: 6.6,
    cameraHeight: 2.6,
  },
  suv: {
    maxSpeed: 25,
    boostMaxSpeed: 34,
    accel: 18,
    turnRate: 1.85,
    colliderRadius: 1.65,
    height: 2.0,
    wheelRadius: 0.45,
    ramMultiplier: 6.5,
    cameraDist: 7.4,
    cameraHeight: 3.1,
  },
  police: {
    maxSpeed: 33,
    boostMaxSpeed: 44,
    accel: 26,
    turnRate: 2.2,
    colliderRadius: 1.55,
    height: 1.85,
    wheelRadius: 0.4,
    ramMultiplier: 5.8,
    cameraDist: 7.0,
    cameraHeight: 2.9,
  },
  bus: {
    maxSpeed: 21,
    boostMaxSpeed: 27,
    accel: 12.5,
    turnRate: 1.38,
    colliderRadius: 2.15,
    height: 2.95,
    wheelRadius: 0.52,
    ramMultiplier: 11.5,
    cameraDist: 10.6,
    cameraHeight: 4.3,
  },
};

export interface ActiveVehicle {
  id: string;
  label: string;
  kind: CityVehicleKind;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  headlights: THREE.Mesh[];
  sirenRedMat?: THREE.MeshBasicMaterial;
  sirenBlueMat?: THREE.MeshBasicMaterial;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  boostMeter: number;
  boostCooldown: number;
  fuel: number; // 0..1
  hp: number; // 0..100
  occupied: boolean;
  sirenOn: boolean;
  // Autonomous traffic / police patrol state
  isTraffic: boolean;
  isPoliceUnit: boolean;
  hasDriver: boolean;
  trafficAxis: 'x' | 'z';
  trafficDir: 1 | -1;
  laneCoord: number;
}

export function createCityVehicleRig(
  id: string,
  label: string,
  kind: CityVehicleKind,
  x: number,
  z: number,
  yaw: number,
  shadowsEnabled: boolean,
  colorVariant?: number,
): ActiveVehicle {
  const root = new THREE.Group();
  const y = getOpenWorldTerrainHeight(x, z);
  root.position.set(x, y, z);
  root.rotation.y = yaw;

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const spec = VEHICLE_SPECS[kind];
  const primaryPalette = [0x334155, 0x1d4ed8, 0xb91c1c, 0x0f766e, 0x64748b];
  const paintColor =
    kind === 'taxi'
      ? 0xfacc15
      : kind === 'police'
        ? 0x0f172a
        : kind === 'sports'
          ? (colorVariant ?? 0xe11d48)
          : kind === 'bus'
            ? 0x1d4ed8
            : kind === 'suv'
              ? 0x1e293b
              : primaryPalette[Math.abs(Math.round(x + z)) % primaryPalette.length];

  const paintMat = new THREE.MeshStandardMaterial({
    color: paintColor,
    roughness: kind === 'sports' ? 0.22 : 0.36,
    metalness: 0.62,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.6,
    metalness: 0.7,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.88,
    metalness: 0.1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: kind === 'sports' ? 0xf59e0b : 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    roughness: 0.1,
    metalness: 0.5,
    transparent: true,
    opacity: 0.78,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });

  const headlights: THREE.Mesh[] = [];
  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  let sirenRedMat: THREE.MeshBasicMaterial | undefined;
  let sirenBlueMat: THREE.MeshBasicMaterial | undefined;

  if (kind === 'bus') {
    // === METRO TRANSIT BUS 04 (2.5m wide x 9.2m long x 2.9m tall) ===
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.08, 9.2), paintMat);
    lowerHull.position.set(0, 0.92, 0);
    lowerHull.castShadow = shadowsEnabled;
    bodyGroup.add(lowerHull);

    const upperShell = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.38, 9.1), whiteMat);
    upperShell.position.set(0, 2.15, 0);
    upperShell.castShadow = shadowsEnabled;
    bodyGroup.add(upperShell);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.16, 9.15), trimMat);
    roof.position.set(0, 2.9, 0);
    bodyGroup.add(roof);

    // Rooftop AC pods
    for (const az of [-2.1, 1.8]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.26, 1.8), whiteMat);
      ac.position.set(0, 3.08, az);
      bodyGroup.add(ac);
    }

    // Windshield + Row of Passenger Windows
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.05, 0.08), glassMat);
    windshield.position.set(0, 2.05, -4.56);
    bodyGroup.add(windshield);

    const sideWinStripL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 7.8), glassMat);
    sideWinStripL.position.set(-1.23, 2.15, 0.2);
    const sideWinStripR = sideWinStripL.clone();
    sideWinStripR.position.x = 1.23;
    bodyGroup.add(sideWinStripL, sideWinStripR);

    // Glowing Amber Marquee ("04 DOWNTOWN")
    const marquee = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.24, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    marquee.position.set(0, 2.72, -4.55);
    bodyGroup.add(marquee);

    // Bumpers & Headlights
    const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.28, 0.24), trimMat);
    fBump.position.set(0, 0.52, -4.64);
    bodyGroup.add(fBump);

    for (const sx of [-0.9, 0.9]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headMat);
      hl.position.set(sx, 0.8, -4.62);
      bodyGroup.add(hl);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.08), tailMat);
      tl.position.set(sx, 0.9, 4.62);
      bodyGroup.add(tl);
    }

    const wheelCoords = [
      { x: -1.18, z: -2.85, front: true },
      { x: 1.18, z: -2.85, front: true },
      { x: -1.18, z: 2.75, front: false },
      { x: 1.18, z: 2.75, front: false },
    ];
    addWheels(wheelCoords, spec.wheelRadius, 0.36);
  } else {
    // === CARS: SEDAN, SPORTS, TAXI, SUV, POLICE ===
    const isSuv = kind === 'suv';
    const isSports = kind === 'sports';
    const bodyW = isSuv ? 2.12 : isSports ? 2.06 : 1.96;
    const bodyL = isSuv ? 4.45 : isSports ? 4.3 : 4.25;
    const bodyH = isSuv ? 0.72 : isSports ? 0.5 : 0.58;
    const cabH = isSuv ? 0.68 : isSports ? 0.44 : 0.56;
    const cabL = isSuv ? 2.65 : isSports ? 1.75 : 2.05;

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), paintMat);
    lowerBody.position.set(0, spec.wheelRadius + bodyH * 0.42, 0);
    lowerBody.castShadow = shadowsEnabled;
    lowerBody.receiveShadow = shadowsEnabled;
    bodyGroup.add(lowerBody);

    // Police white doors contrast
    if (kind === 'police') {
      const doorBand = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW + 0.03, bodyH * 0.9, 1.9),
        whiteMat,
      );
      doorBand.position.set(0, lowerBody.position.y, 0.05);
      bodyGroup.add(doorBand);

      const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.22), trimMat);
      pushBar.position.set(0, spec.wheelRadius + 0.35, -bodyL * 0.5 - 0.12);
      bodyGroup.add(pushBar);
    }

    // Cabin / Greenhouse
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.84, cabH, cabL),
      kind === 'police' ? whiteMat : paintMat,
    );
    cabin.position.set(0, lowerBody.position.y + bodyH * 0.5 + cabH * 0.42, isSuv ? 0.32 : 0.18);
    cabin.castShadow = shadowsEnabled;
    bodyGroup.add(cabin);

    // Windshield + Rear glass + Side windows
    const frontGlass = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.78, cabH * 0.82, 0.08),
      glassMat,
    );
    frontGlass.position.set(
      0,
      cabin.position.y,
      cabin.position.z - cabL * 0.5 - 0.02,
    );
    frontGlass.rotation.x = isSports ? -0.52 : -0.34;
    bodyGroup.add(frontGlass);

    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.86, cabH * 0.68, cabL * 0.82),
      glassMat,
    );
    sideGlass.position.copy(cabin.position);
    bodyGroup.add(sideGlass);

    // Sports Spoiler Wing
    if (isSports) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.36), trimMat);
      wing.position.set(0, lowerBody.position.y + bodyH * 0.5 + 0.28, bodyL * 0.44);
      bodyGroup.add(wing);
      for (const sx of [-0.65, 0.65]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.14), trimMat);
        strut.position.set(sx, lowerBody.position.y + bodyH * 0.5 + 0.14, bodyL * 0.44);
        bodyGroup.add(strut);
      }
    }

    // Taxi Roof Light Sign
    if (kind === 'taxi') {
      const taxiBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.22, 0.32),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      taxiBox.position.set(0, cabin.position.y + cabH * 0.5 + 0.11, cabin.position.z - 0.15);
      bodyGroup.add(taxiBox);
    }

    // Police Red/Blue Flashing Lightbar
    if (kind === 'police') {
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 0.28), trimMat);
      barBase.position.set(0, cabin.position.y + cabH * 0.5 + 0.05, cabin.position.z - 0.1);
      bodyGroup.add(barBase);

      sirenRedMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
      sirenBlueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
      const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.24), sirenRedMat);
      redPod.position.set(-0.32, barBase.position.y + 0.08, barBase.position.z);
      const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.24), sirenBlueMat);
      bluePod.position.set(0.32, barBase.position.y + 0.08, barBase.position.z);
      bodyGroup.add(redPod, bluePod);
    }

    // Bumpers, Headlights & Taillights
    const fBump = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.06, 0.22, 0.18), trimMat);
    fBump.position.set(0, spec.wheelRadius + 0.05, -bodyL * 0.5 - 0.05);
    const rBump = fBump.clone();
    rBump.position.z = bodyL * 0.5 + 0.05;
    bodyGroup.add(fBump, rBump);

    for (const sx of [-bodyW * 0.34, bodyW * 0.34]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), headMat);
      hl.position.set(sx, lowerBody.position.y + 0.06, -bodyL * 0.5 - 0.02);
      bodyGroup.add(hl);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.06), tailMat);
      tl.position.set(sx, lowerBody.position.y + 0.08, bodyL * 0.5 + 0.02);
      bodyGroup.add(tl);
    }

    const wx = bodyW * 0.5 + 0.05;
    const wz = bodyL * 0.33;
    addWheels(
      [
        { x: -wx, z: -wz, front: true },
        { x: wx, z: -wz, front: true },
        { x: -wx, z: wz, front: false },
        { x: wx, z: wz, front: false },
      ],
      spec.wheelRadius,
      isSports ? 0.32 : 0.28,
    );
  }

  function addWheels(
    offsets: { x: number; z: number; front: boolean }[],
    radius: number,
    width: number,
  ) {
    const wheelGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.03, 10);
    rimGeo.rotateZ(Math.PI / 2);

    for (const wo of offsets) {
      const pivot = new THREE.Group();
      pivot.position.set(wo.x, radius, wo.z);
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      tire.add(rim);
      tire.castShadow = shadowsEnabled;
      pivot.add(tire);
      root.add(pivot);
      wheels.push(tire);
      if (wo.front) frontSteerPivots.push(pivot);
    }
  }

  return {
    id,
    label,
    kind,
    root,
    bodyGroup,
    wheels,
    frontSteerPivots,
    headlights,
    sirenRedMat,
    sirenBlueMat,
    position: root.position,
    yaw,
    speed: 0,
    boostMeter: 1,
    boostCooldown: 0,
    fuel: 1,
    hp: 100,
    occupied: false,
    sirenOn: false,
    isTraffic: false,
    isPoliceUnit: kind === 'police',
    hasDriver: false,
    trafficAxis: 'z',
    trafficDir: 1,
    laneCoord: x,
  };
}

export function updateVehicleSirenVisuals(veh: ActiveVehicle, elapsed: number): void {
  if (!veh.sirenRedMat || !veh.sirenBlueMat) return;
  if (!veh.sirenOn) {
    veh.sirenRedMat.color.setHex(0x661122);
    veh.sirenBlueMat.color.setHex(0x112266);
    return;
  }
  const phase = Math.floor(elapsed * 8) % 2 === 0;
  veh.sirenRedMat.color.setHex(phase ? 0xff2244 : 0x330811);
  veh.sirenBlueMat.color.setHex(phase ? 0x0b1633 : 0x38bdf8);
}

export function updateVehiclePhysics(
  veh: ActiveVehicle,
  dt: number,
  throttleInput: number,
  steerInput: number,
  boosting: boolean,
  collision: CollisionSystem,
): boolean {
  const spec = VEHICLE_SPECS[veh.kind];
  let boostTriggered = false;

  if (boosting && veh.boostMeter > 0.15 && Math.abs(throttleInput) > 0.1 && veh.fuel > 0.02) {
    if (veh.boostCooldown <= 0) {
      boostTriggered = true;
      veh.boostCooldown = 0.6;
    }
    veh.boostMeter = Math.max(0, veh.boostMeter - dt * 0.45);
  } else {
    veh.boostMeter = Math.min(1, veh.boostMeter + dt * 0.2);
  }
  if (veh.boostCooldown > 0) veh.boostCooldown -= dt;

  // Gentle realistic fuel burn while driving
  if (veh.occupied && Math.abs(veh.speed) > 1.0) {
    veh.fuel = Math.max(0.05, veh.fuel - dt * 0.0028);
  }

  const isBoostActive = boosting && veh.boostMeter > 0.04;
  const maxSpeed = (isBoostActive ? spec.boostMaxSpeed : spec.maxSpeed) * (veh.fuel <= 0.08 ? 0.55 : 1);
  const accel = isBoostActive ? spec.accel * 1.45 : spec.accel;

  if (throttleInput > 0.05) {
    veh.speed = Math.min(maxSpeed, veh.speed + accel * throttleInput * dt);
  } else if (throttleInput < -0.05) {
    veh.speed = Math.max(-maxSpeed * 0.45, veh.speed + accel * 1.15 * throttleInput * dt);
  } else {
    veh.speed *= Math.exp(-3.4 * dt);
    if (Math.abs(veh.speed) < 0.15) veh.speed = 0;
  }

  const speedRatio = Math.min(1, Math.abs(veh.speed) / 6.0);
  const reverseSign = veh.speed >= -0.2 ? 1 : -1;
  veh.yaw += steerInput * spec.turnRate * speedRatio * reverseSign * dt;
  if (!Number.isFinite(veh.yaw)) veh.yaw = 0;

  const fwdX = -Math.sin(veh.yaw);
  const fwdZ = -Math.cos(veh.yaw);

  veh.position.x += fwdX * veh.speed * dt;
  veh.position.z += fwdZ * veh.speed * dt;

  const prevX = veh.position.x;
  const prevZ = veh.position.z;
  collision.resolveHorizontalMovement(veh.position, spec.colliderRadius, spec.height, 0.45);
  const pushed = Math.hypot(veh.position.x - prevX, veh.position.z - prevZ);
  if (pushed > 0.08) {
    veh.speed *= 0.6;
  }

  const hCenter = getOpenWorldTerrainHeight(veh.position.x, veh.position.z);
  const hFront = getOpenWorldTerrainHeight(veh.position.x + fwdX * 1.6, veh.position.z + fwdZ * 1.6);
  const hBack = getOpenWorldTerrainHeight(veh.position.x - fwdX * 1.6, veh.position.z - fwdZ * 1.6);
  const rightX = Math.cos(veh.yaw);
  const rightZ = -Math.sin(veh.yaw);
  const hRight = getOpenWorldTerrainHeight(veh.position.x + rightX * 1.1, veh.position.z + rightZ * 1.1);
  const hLeft = getOpenWorldTerrainHeight(veh.position.x - rightX * 1.1, veh.position.z - rightZ * 1.1);

  veh.position.y = THREE.MathUtils.damp(veh.position.y, Math.max(0, hCenter), 16, dt);
  veh.root.rotation.y = veh.yaw;

  const slopePitch = Math.atan2(hFront - hBack, 3.2);
  const slopeRoll = Math.atan2(hLeft - hRight, 2.2);
  veh.bodyGroup.rotation.x = THREE.MathUtils.damp(
    veh.bodyGroup.rotation.x,
    slopePitch - throttleInput * 0.03,
    10,
    dt,
  );
  veh.bodyGroup.rotation.z = THREE.MathUtils.damp(
    veh.bodyGroup.rotation.z,
    slopeRoll + steerInput * speedRatio * 0.055,
    10,
    dt,
  );

  const spinDelta = (veh.speed / Math.max(0.25, spec.wheelRadius)) * dt;
  for (let i = 0; i < veh.wheels.length; i++) {
    veh.wheels[i].rotation.x -= spinDelta;
  }
  const targetSteerAngle = steerInput * 0.36;
  for (let i = 0; i < veh.frontSteerPivots.length; i++) {
    veh.frontSteerPivots[i].rotation.y = THREE.MathUtils.damp(
      veh.frontSteerPivots[i].rotation.y,
      targetSteerAngle,
      14,
      dt,
    );
  }

  return boostTriggered;
}
