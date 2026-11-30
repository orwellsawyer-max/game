import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural Hard-Surface CAD Geometry Kit & Critically-Damped Kinematics.
 * Provides beveled extrusions, lathe-turned barrels/thrusters/grenades,
 * braided hydraulic cables, architectural trusses, and zero-allocation springs.
 */

export class Spring1D {
  public value: number;
  public velocity: number;
  public target: number;

  constructor(initial = 0) {
    this.value = initial;
    this.velocity = 0;
    this.target = initial;
  }

  public impulse(deltaVel: number): void {
    this.velocity += deltaVel;
  }

  public reset(val = 0): void {
    this.value = val;
    this.target = val;
    this.velocity = 0;
  }

  public step(dt: number, stiffness = 260, dampingRatio = 0.85): number {
    if (!Number.isFinite(dt) || dt <= 0) return this.value;
    const clampedDt = Math.min(0.05, dt);
    const subSteps = Math.max(1, Math.min(8, Math.ceil(clampedDt * 180)));
    const h = clampedDt / subSteps;
    const omega = Math.sqrt(Math.max(1, stiffness));
    const c = 2 * dampingRatio * omega;
    for (let i = 0; i < subSteps; i++) {
      const force = -stiffness * (this.value - this.target) - c * this.velocity;
      this.velocity += force * h;
      this.value += this.velocity * h;
    }
    if (!Number.isFinite(this.value) || !Number.isFinite(this.velocity)) {
      this.reset(this.target);
    }
    return this.value;
  }
}

export function smoothStep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Safely merges multiple geometries into a single draw-call BufferGeometry,
 * normalizing indices, normals, and UVs so mergeGeometries never returns null.
 */
export function mergeGeos(
  geos: THREE.BufferGeometry[],
  disposeInputs = true,
): THREE.BufferGeometry {
  if (geos.length === 0) {
    return new THREE.BoxGeometry(0.01, 0.01, 0.01);
  }
  if (geos.length === 1) {
    const single = geos[0];
    if (!single.getAttribute('normal')) single.computeVertexNormals();
    return single;
  }

  const normalized: THREE.BufferGeometry[] = [];
  for (let i = 0; i < geos.length; i++) {
    const src = geos[i];
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    if (!g.getAttribute('uv') && pos) {
      const uvs = new Float32Array(pos.count * 2);
      for (let v = 0; v < pos.count; v++) {
        uvs[v * 2] = pos.getX(v) * 0.5 + 0.5;
        uvs[v * 2 + 1] = pos.getY(v) * 0.5 + 0.5;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    // Strip non-standard attributes such as tangent/color if mismatched
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }
    normalized.push(g);
    if (disposeInputs) {
      src.dispose();
    }
  }

  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < normalized.length; i++) {
    normalized[i].dispose();
  }
  if (!merged) {
    return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds an octagonal or chamfered rectangular profile Shape centered at (0,0).
 */
export function createChamferRectShape(
  width: number,
  height: number,
  chamfer = 0.04,
): THREE.Shape {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const c = Math.min(chamfer, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  if (c <= 0.0001) {
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();
    return shape;
  }
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();
  return shape;
}

/**
 * Creates a chamfered/beveled box centered at origin with crisp hard-surface edges
 * that catch rim lights and environment reflections.
 */
export function createBeveledBoxGeo(
  width: number,
  height: number,
  depth: number,
  bevel = 0.015,
  chamfer = 0.02,
  bevelSegments = 1,
): THREE.BufferGeometry {
  const b = Math.min(bevel, width * 0.2, height * 0.2, depth * 0.2);
  const innerW = Math.max(0.002, width - b * 2);
  const innerH = Math.max(0.002, height - b * 2);
  const innerD = Math.max(0.002, depth - b * 2);

  const shape = createChamferRectShape(innerW, innerH, chamfer);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: b > 0.0005,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments: 4,
  });
  geo.translate(0, 0, -innerD * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes an arbitrary 2D polygon profile (in XY plane, centered along Z) with optional bevels.
 */
export function createExtrudedProfileGeo(
  points: Array<[number, number]>,
  thickness: number,
  bevelSize = 0.005,
  bevelThickness = 0.005,
  bevelSegments = 1,
  holes?: Array<Array<[number, number]>>,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (points.length > 0) {
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
  }
  if (holes) {
    for (const holePts of holes) {
      if (holePts.length < 3) continue;
      const path = new THREE.Path();
      path.moveTo(holePts[0][0], holePts[0][1]);
      for (let i = 1; i < holePts.length; i++) {
        path.lineTo(holePts[i][0], holePts[i][1]);
      }
      path.closePath();
      shape.holes.push(path);
    }
  }

  const innerD = Math.max(0.002, thickness - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: bevelSize > 0.0003 && bevelThickness > 0.0003,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 6,
  });
  geo.translate(0, 0, -innerD * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D side-view silhouette (defined in (z, y) coords) symmetrically along X!
 * Super clean for gun receivers, grips, drone cowlings, mecha torsos, blades, and fins.
 * Input point [z, y] maps directly onto local Z and Y axes; thickness runs along X.
 */
export function createSideSilhouetteGeo(
  zyPoints: Array<[number, number]>,
  widthX: number,
  bevelSize = 0.004,
  bevelThickness = 0.004,
  bevelSegments = 1,
  holes?: Array<Array<[number, number]>>,
): THREE.BufferGeometry {
  const geo = createExtrudedProfileGeo(
    zyPoints,
    widthX,
    bevelSize,
    bevelThickness,
    bevelSegments,
    holes,
  );
  // ExtrudeGeometry extrudes XY along +Z. Rotating -PI/2 around Y sends:
  // local X -> -Z? Let's make [u, v] map cleanly:
  // rotateY(-Math.PI / 2): x' = -z, y' = y, z' = x.
  // So rotateY(+Math.PI / 2): x' = z, y' = y, z' = -x.
  // Even simpler: negate X of input or rotateY(-Math.PI / 2) and flip?
  // With rotateY(+Math.PI / 2): input [u, v] -> (0, v, -u). If we pass [z, y] and want z to stay +z:
  // rotateY(-Math.PI / 2) sends (u, v, w) -> (-w, v, u). That means input u becomes +Z directly!
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a precision turned LatheGeometry aligned along a chosen axis ('y' | 'z' | 'x').
 * Profile points are [radius, axialPosition].
 */
export function createLatheGeo(
  profile: Array<[number, number]>,
  segments = 16,
  axis: 'y' | 'z' | 'x' = 'z',
): THREE.BufferGeometry {
  const pts = profile.map(([r, pos]) => new THREE.Vector2(Math.max(0, r), pos));
  const geo = new THREE.LatheGeometry(pts, segments);
  if (axis === 'z') {
    geo.rotateX(Math.PI / 2);
  } else if (axis === 'x') {
    geo.rotateZ(-Math.PI / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth curved hydraulic cable, hose, gas tube, or safety rail via TubeGeometry.
 */
export function createCableGeo(
  points: Array<[number, number, number]>,
  radius = 0.012,
  tubularSegments = 14,
  radialSegments = 6,
  closed = false,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'catmullrom',
    0.35,
  );
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a Picatinny/Weaver tactical rail strip merged into a single fast BufferGeometry.
 */
export function createPicatinnyRailGeo(
  lengthZ: number,
  widthX = 0.022,
  heightY = 0.01,
  slotPitch = 0.018,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const baseSpine = new THREE.BoxGeometry(widthX * 0.72, heightY * 0.55, lengthZ);
  baseSpine.translate(0, heightY * 0.275, 0);
  parts.push(baseSpine);

  const teethCount = Math.max(2, Math.floor(lengthZ / slotPitch));
  const startZ = -lengthZ * 0.5 + slotPitch * 0.5;
  for (let i = 0; i < teethCount; i++) {
    const tooth = new THREE.BoxGeometry(widthX, heightY * 0.5, slotPitch * 0.52);
    tooth.translate(0, heightY * 0.75, startZ + i * slotPitch);
    parts.push(tooth);
  }
  return mergeGeos(parts, true);
}

/**
 * Creates a slotted M-LOK style tactical handguard shroud along the Z axis.
 */
export function createVentShroudGeo(
  width: number,
  height: number,
  length: number,
  ventCount = 5,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const wallT = Math.min(width, height) * 0.16;

  // Top & Bottom armored rails
  const topBar = createBeveledBoxGeo(width * 0.86, wallT, length, 0.002, 0.004);
  topBar.translate(0, height * 0.5 - wallT * 0.5, 0);
  parts.push(topBar);

  const botBar = createBeveledBoxGeo(width * 0.86, wallT, length, 0.002, 0.004);
  botBar.translate(0, -height * 0.5 + wallT * 0.5, 0);
  parts.push(botBar);

  // Angled side cooling ribs
  const ribPitch = length / (ventCount + 1);
  const startZ = -length * 0.5 + ribPitch;
  for (let i = 0; i < ventCount; i++) {
    const z = startZ + i * ribPitch;
    const ribL = new THREE.BoxGeometry(wallT, height * 0.78, ribPitch * 0.45);
    ribL.translate(-width * 0.5 + wallT * 0.5, 0, z);
    parts.push(ribL);

    const ribR = new THREE.BoxGeometry(wallT, height * 0.78, ribPitch * 0.45);
    ribR.translate(width * 0.5 - wallT * 0.5, 0, z);
    parts.push(ribR);
  }

  // Front & rear collar caps
  const capF = createBeveledBoxGeo(width, height, wallT * 1.4, 0.002, 0.006);
  capF.translate(0, 0, length * 0.5 - wallT * 0.7);
  parts.push(capF);

  const capB = createBeveledBoxGeo(width, height, wallT * 1.4, 0.002, 0.006);
  capB.translate(0, 0, -length * 0.5 + wallT * 0.7);
  parts.push(capB);

  return mergeGeos(parts, true);
}

/**
 * Creates a fluted, stepped high-detail precision gun barrel + muzzle compensator
 * extending from Z = 0 toward -Z (forward in viewmodel space) or +Z if specified.
 */
export function createDetailedBarrelGeo(
  length: number,
  outerRadius: number,
  forwardSign: -1 | 1 = -1,
  withCompensator = true,
  segments = 14,
): THREE.BufferGeometry {
  const f = forwardSign;
  const r = outerRadius;
  const profile: Array<[number, number]> = [
    [r * 1.35, 0],
    [r * 1.35, length * 0.16 * f],
    [r * 1.05, length * 0.2 * f],
    [r * 1.05, length * 0.76 * f],
  ];
  if (withCompensator) {
    profile.push(
      [r * 1.32, length * 0.78 * f],
      [r * 1.32, length * 0.85 * f],
      [r * 1.08, length * 0.87 * f],
      [r * 1.38, length * 0.91 * f],
      [r * 1.38, length * 0.99 * f],
      [r * 0.62, length * 1.0 * f],
      [r * 0.55, length * 0.88 * f],
    );
  } else {
    profile.push(
      [r * 1.15, length * 0.95 * f],
      [r * 1.15, length * 1.0 * f],
      [r * 0.58, length * 1.0 * f],
      [r * 0.55, length * 0.9 * f],
    );
  }
  if (f < 0) {
    profile.reverse();
  }
  return createLatheGeo(profile, segments, 'z');
}

/**
 * Creates an industrial overhead steel gantry truss spanning along X, merged into 1 BufferGeometry.
 */
export function createGantryTrussGeo(
  spanX: number,
  heightY: number,
  depthZ: number,
  bays: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const chordT = 0.22;
  const strutT = 0.13;
  const halfD = (depthZ - chordT) * 0.5;
  const halfH = (heightY - chordT) * 0.5;

  // 4 Longitudinal flange chords
  const chordOffsets: Array<[number, number]> = [
    [-halfH, -halfD],
    [-halfH, halfD],
    [halfH, -halfD],
    [halfH, halfD],
  ];
  for (const [cy, cz] of chordOffsets) {
    const chord = new THREE.BoxGeometry(spanX, chordT, chordT);
    chord.translate(0, cy, cz);
    parts.push(chord);
  }

  const bayW = spanX / bays;
  const diagLen = Math.hypot(bayW, heightY - chordT);
  const diagAngle = Math.atan2(heightY - chordT, bayW);

  for (let i = 0; i <= bays; i++) {
    const x = -spanX * 0.5 + i * bayW;
    // Vertical posts on front & back faces
    const postF = new THREE.BoxGeometry(strutT, heightY, strutT);
    postF.translate(x, 0, halfD);
    parts.push(postF);

    const postB = new THREE.BoxGeometry(strutT, heightY, strutT);
    postB.translate(x, 0, -halfD);
    parts.push(postB);

    // Cross tie beam top & bottom
    const tieT = new THREE.BoxGeometry(strutT, strutT, depthZ);
    tieT.translate(x, halfH, 0);
    parts.push(tieT);

    const tieB = new THREE.BoxGeometry(strutT, strutT, depthZ);
    tieB.translate(x, -halfH, 0);
    parts.push(tieB);

    if (i < bays) {
      const midX = x + bayW * 0.5;
      const sign = i % 2 === 0 ? 1 : -1;
      const diagF = new THREE.BoxGeometry(diagLen, strutT * 0.9, strutT * 0.9);
      diagF.rotateZ(sign * diagAngle);
      diagF.translate(midX, 0, halfD);
      parts.push(diagF);

      const diagB = new THREE.BoxGeometry(diagLen, strutT * 0.9, strutT * 0.9);
      diagB.rotateZ(-sign * diagAngle);
      diagB.translate(midX, 0, -halfD);
      parts.push(diagB);
    }
  }

  return mergeGeos(parts, true);
}

/**
 * Creates a hexagonal containment frame (ring with beveled outer rim) for riot shields or portals.
 */
export function createHexFrameGeo(
  width: number,
  height: number,
  frameWidth: number,
  depth: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const cutX = hw * 0.72;
  const cutY = hh * 0.82;

  const outer: Array<[number, number]> = [
    [-cutX, -hh],
    [cutX, -hh],
    [hw, -cutY],
    [hw, cutY],
    [cutX, hh],
    [-cutX, hh],
    [-hw, cutY],
    [-hw, -cutY],
  ];

  const ihw = Math.max(0.05, hw - frameWidth);
  const ihh = Math.max(0.05, hh - frameWidth);
  const icutX = ihw * 0.72;
  const icutY = ihh * 0.82;

  const inner: Array<[number, number]> = [
    [-icutX, -ihh],
    [-ihw, -icutY],
    [-ihw, icutY],
    [-icutX, ihh],
    [icutX, ihh],
    [ihw, icutY],
    [ihw, -icutY],
    [icutX, -ihh],
  ];

  return createExtrudedProfileGeo(outer, depth, 0.012, 0.012, 1, [inner]);
}

/**
 * Creates a sculpted shoulder pauldron armor shell (curved layered plates).
 */
export function createShoulderPauldronGeo(scale = 1): THREE.BufferGeometry {
  const pts: Array<[number, number]> = [
    [-0.22 * scale, -0.14 * scale],
    [0.22 * scale, -0.14 * scale],
    [0.26 * scale, 0.06 * scale],
    [0.14 * scale, 0.18 * scale],
    [-0.14 * scale, 0.18 * scale],
    [-0.26 * scale, 0.06 * scale],
  ];
  const plateA = createSideSilhouetteGeo(pts, 0.34 * scale, 0.025 * scale, 0.025 * scale, 2);
  const ridge = createBeveledBoxGeo(0.14 * scale, 0.08 * scale, 0.32 * scale, 0.015 * scale, 0.02 * scale);
  ridge.translate(0, 0.17 * scale, 0);
  return mergeGeos([plateA, ridge], true);
}

/**
 * Creates an articulated mechanical armored torso chestplate for humanoid/mech bots.
 */
export function createMechTorsoGeo(
  width: number,
  height: number,
  depth: number,
): THREE.BufferGeometry {
  const chestPts: Array<[number, number]> = [
    [-depth * 0.42, -height * 0.48],
    [depth * 0.46, -height * 0.42],
    [depth * 0.56, height * 0.1],
    [depth * 0.4, height * 0.48],
    [-depth * 0.38, height * 0.48],
    [-depth * 0.5, 0],
  ];
  const core = createSideSilhouetteGeo(chestPts, width * 0.88, 0.03, 0.03, 1);

  const sternum = createBeveledBoxGeo(width * 0.46, height * 0.54, depth * 0.28, 0.025, 0.04);
  sternum.translate(0, height * 0.08, depth * 0.44);

  const collar = createBeveledBoxGeo(width * 0.72, height * 0.18, depth * 0.74, 0.02, 0.03);
  collar.translate(0, height * 0.46, -depth * 0.04);

  const backPack = createBeveledBoxGeo(width * 0.64, height * 0.66, depth * 0.32, 0.025, 0.04);
  backPack.translate(0, height * 0.06, -depth * 0.46);

  return mergeGeos([core, sternum, collar, backPack], true);
}
