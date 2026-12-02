import {
  BoxColliderDef,
  JumpPadDef,
  PickupSpawnDef,
  RampDef,
  SectorDefinition,
  War20ClassId,
} from '../types';

export const WAR20_SIZE = 1000;
export const WAR20_HALF = WAR20_SIZE / 2;
export const WAR20_GRID_N = 200;
export const WAR20_PLAYABLE_HALF = 370;

export const WAR20_BLUE_FOB = { x: 0, z: 350 };
export const WAR20_RED_FOB = { x: 0, z: -350 };

export interface War20SectorDef {
  id: 'alpha' | 'bravo' | 'charlie';
  code: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export const WAR20_SECTORS: War20SectorDef[] = [
  { id: 'alpha', code: 'A', name: 'West Sniper Ridge', x: -200, z: -25, radius: 18 },
  { id: 'bravo', code: 'B', name: 'Central Outpost', x: 0, z: 0, radius: 22 },
  { id: 'charlie', code: 'C', name: 'East Pine Pass', x: 200, z: 25, radius: 18 },
];

export interface War20TreeDef {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
}

export interface War20BoulderDef {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
}

export interface War20BunkerDef {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  team: 'blue' | 'red' | 'neutral';
}

export interface War20ClassSpec {
  id: War20ClassId;
  label: string;
  weaponId: 'sniper' | 'shotgun' | 'carbine' | 'smg';
  maxHp: number;
  moveSpeed: number;
  preferredMin: number;
  preferredMax: number;
  fireCooldown: number;
  burstCount: number;
  burstInterval: number;
  damage: number;
  accuracy: number;
  range: number;
  accentHex: number;
}

export const WAR20_CLASS_SPECS: Record<War20ClassId, War20ClassSpec> = {
  sniper: {
    id: 'sniper',
    label: 'Sniper',
    weaponId: 'sniper',
    maxHp: 95,
    moveSpeed: 5.8,
    preferredMin: 95,
    preferredMax: 245,
    fireCooldown: 2.3,
    burstCount: 1,
    burstInterval: 0.4,
    damage: 28,
    accuracy: 0.78,
    range: 280,
    accentHex: 0x38bdf8,
  },
  shotgunner: {
    id: 'shotgunner',
    label: 'Shotgunner',
    weaponId: 'shotgun',
    maxHp: 135,
    moveSpeed: 7.4,
    preferredMin: 6,
    preferredMax: 28,
    fireCooldown: 1.25,
    burstCount: 1,
    burstInterval: 0.2,
    damage: 22,
    accuracy: 0.58,
    range: 42,
    accentHex: 0xf97316,
  },
  rifleman: {
    id: 'rifleman',
    label: 'Rifleman',
    weaponId: 'carbine',
    maxHp: 115,
    moveSpeed: 6.9,
    preferredMin: 28,
    preferredMax: 85,
    fireCooldown: 1.05,
    burstCount: 3,
    burstInterval: 0.11,
    damage: 9,
    accuracy: 0.64,
    range: 145,
    accentHex: 0x22c55e,
  },
  smg: {
    id: 'smg',
    label: 'SMG Flanker',
    weaponId: 'smg',
    maxHp: 100,
    moveSpeed: 8.6,
    preferredMin: 12,
    preferredMax: 44,
    fireCooldown: 0.85,
    burstCount: 4,
    burstInterval: 0.08,
    damage: 6.5,
    accuracy: 0.6,
    range: 85,
    accentHex: 0xfacc15,
  },
  heavy: {
    id: 'heavy',
    label: 'Heavy Gunner',
    weaponId: 'carbine',
    maxHp: 195,
    moveSpeed: 5.3,
    preferredMin: 22,
    preferredMax: 74,
    fireCooldown: 1.25,
    burstCount: 5,
    burstInterval: 0.1,
    damage: 8.5,
    accuracy: 0.54,
    range: 130,
    accentHex: 0xa855f7,
  },
};

export const WAR20_BOT_ROSTER: War20ClassId[] = [
  'sniper',
  'sniper',
  'sniper',
  'sniper',
  'shotgunner',
  'shotgunner',
  'shotgunner',
  'rifleman',
  'rifleman',
  'rifleman',
  'rifleman',
  'rifleman',
  'rifleman',
  'smg',
  'smg',
  'smg',
  'smg',
  'heavy',
  'heavy',
  'heavy',
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getWar20RoadCenterX(z: number): number {
  return Math.sin(z * 0.011) * 42 + Math.cos(z * 0.0045) * 18;
}

export function getWar20RoadFactor(x: number, z: number): number {
  if (Math.abs(z) > 375) return 0;
  const cx = getWar20RoadCenterX(z);
  const dMain = Math.abs(x - cx);
  const mainMask = 1 - smoothstep(6.5, 11.5, dMain);

  const crossZ = Math.sin(x * 0.014) * 26;
  const dCross = Math.abs(z - crossZ);
  const crossMask = Math.abs(x) < 280 ? 1 - smoothstep(5.0, 9.5, dCross) : 0;

  return Math.max(mainMask, crossMask * 0.85);
}

function computeAnalyticalTerrainHeight(x: number, z: number): number {
  const n1 = Math.sin(x * 0.012) * Math.cos(z * 0.011) * 4.2;
  const n2 = Math.sin((x + z) * 0.027) * 1.45;
  const n3 = Math.cos(x * 0.048 - z * 0.036) * 0.65;
  let h = 2.4 + n1 + n2 + n3;

  const dWest = Math.hypot((x + 215) * 0.72, (z + 25) * 0.42);
  const westRidge = Math.max(0, 1 - smoothstep(26, 125, dWest)) * 17.5;
  const dEast = Math.hypot((x - 215) * 0.72, (z - 25) * 0.42);
  const eastRidge = Math.max(0, 1 - smoothstep(26, 125, dEast)) * 17.5;
  const dHillNW = Math.hypot(x + 110, z + 150);
  const dHillSE = Math.hypot(x - 110, z - 150);
  const subHills =
    Math.max(0, 1 - smoothstep(18, 86, dHillNW)) * 9.5 +
    Math.max(0, 1 - smoothstep(18, 86, dHillSE)) * 9.5;
  h += westRidge + eastRidge + subHills;

  const road = getWar20RoadFactor(x, z);
  if (road > 0.01) {
    const highwayTarget = 2.0 + Math.sin(z * 0.008) * 1.1;
    h = h * (1 - road * 0.85) + highwayTarget * (road * 0.85);
  }

  const dBlueFob = Math.hypot(x - WAR20_BLUE_FOB.x, z - WAR20_BLUE_FOB.z);
  const blueFlat = 1 - smoothstep(32, 74, dBlueFob);
  h = h * (1 - blueFlat) + 2.0 * blueFlat;

  const dRedFob = Math.hypot(x - WAR20_RED_FOB.x, z - WAR20_RED_FOB.z);
  const redFlat = 1 - smoothstep(32, 74, dRedFob);
  h = h * (1 - redFlat) + 2.0 * redFlat;

  const dCenter = Math.hypot(x, z);
  const centerFlat = 1 - smoothstep(28, 62, dCenter);
  h = h * (1 - centerFlat) + 2.4 * centerFlat;

  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 372) {
    const t = smoothstep(372, 484, edgeDist);
    const crag =
      Math.sin(x * 0.055) * Math.cos(z * 0.052) * 5.2 +
      Math.sin(x * 0.11 + z * 0.09) * 2.4;
    h += t * 60 + t * crag;
  }

  return Math.max(0.2, h);
}

const GRID_STRIDE = WAR20_GRID_N + 1;
const CELL_STEP = WAR20_SIZE / WAR20_GRID_N;
export const WAR20_TERRAIN_GRID = new Float32Array(GRID_STRIDE * GRID_STRIDE);

for (let iz = 0; iz <= WAR20_GRID_N; iz++) {
  const z = -WAR20_HALF + iz * CELL_STEP;
  for (let ix = 0; ix <= WAR20_GRID_N; ix++) {
    const x = -WAR20_HALF + ix * CELL_STEP;
    WAR20_TERRAIN_GRID[iz * GRID_STRIDE + ix] = computeAnalyticalTerrainHeight(x, z);
  }
}

export function getWar20TerrainHeight(x: number, z: number): number {
  const gx = Math.max(0, Math.min(WAR20_GRID_N - 0.0001, (x + WAR20_HALF) / CELL_STEP));
  const gz = Math.max(0, Math.min(WAR20_GRID_N - 0.0001, (z + WAR20_HALF) / CELL_STEP));
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;

  const idx00 = iz * GRID_STRIDE + ix;
  const h00 = WAR20_TERRAIN_GRID[idx00];
  const h10 = WAR20_TERRAIN_GRID[idx00 + 1];
  const h01 = WAR20_TERRAIN_GRID[idx00 + GRID_STRIDE];
  const h11 = WAR20_TERRAIN_GRID[idx00 + GRID_STRIDE + 1];

  if (fx + fz <= 1) {
    return h00 + fx * (h10 - h00) + fz * (h01 - h00);
  }
  return h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
}

function createPrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const WAR20_TREES: War20TreeDef[] = [];
export const WAR20_BOULDERS: War20BoulderDef[] = [];
export const WAR20_BUNKERS: War20BunkerDef[] = [];

const rng = createPrng(20201130);
const colliders: BoxColliderDef[] = [];
const ramps: RampDef[] = [];
const jumpPads: JumpPadDef[] = [];
const pickups: PickupSpawnDef[] = [];

const addSolidBox = (
  id: string,
  x: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  materialType: BoxColliderDef['materialType'],
  walkableTop = true,
  yOverride?: number,
) => {
  const baseY = yOverride ?? getWar20TerrainHeight(x, z);
  colliders.push({
    id,
    x,
    y: baseY,
    z,
    width,
    height,
    depth,
    materialType,
    walkableTop,
    castsShadow: true,
  });
};

const bunkerDefs: Array<{
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  team: 'blue' | 'red' | 'neutral';
}> = [
  { x: -24, z: 340, w: 12, h: 3.6, d: 8, team: 'blue' },
  { x: 24, z: 340, w: 12, h: 3.6, d: 8, team: 'blue' },
  { x: 0, z: 318, w: 14, h: 1.6, d: 2.4, team: 'blue' },
  { x: -16, z: 372, w: 10, h: 3.2, d: 6, team: 'blue' },
  { x: 16, z: 372, w: 10, h: 3.2, d: 6, team: 'blue' },
  { x: -24, z: -340, w: 12, h: 3.6, d: 8, team: 'red' },
  { x: 24, z: -340, w: 12, h: 3.6, d: 8, team: 'red' },
  { x: 0, z: -318, w: 14, h: 1.6, d: 2.4, team: 'red' },
  { x: -16, z: -372, w: 10, h: 3.2, d: 6, team: 'red' },
  { x: 16, z: -372, w: 10, h: 3.2, d: 6, team: 'red' },
  { x: -18, z: 0, w: 10, h: 3.8, d: 14, team: 'neutral' },
  { x: 18, z: 0, w: 10, h: 3.8, d: 14, team: 'neutral' },
  { x: 0, z: -22, w: 16, h: 1.7, d: 2.4, team: 'neutral' },
  { x: 0, z: 22, w: 16, h: 1.7, d: 2.4, team: 'neutral' },
  { x: getWar20RoadCenterX(175) - 16, z: 175, w: 7, h: 3.2, d: 7, team: 'blue' },
  { x: getWar20RoadCenterX(175) + 16, z: 175, w: 7, h: 1.6, d: 3, team: 'blue' },
  { x: getWar20RoadCenterX(-175) + 16, z: -175, w: 7, h: 3.2, d: 7, team: 'red' },
  { x: getWar20RoadCenterX(-175) - 16, z: -175, w: 7, h: 1.6, d: 3, team: 'red' },
  { x: -214, z: -25, w: 8, h: 4.0, d: 8, team: 'neutral' },
  { x: 214, z: 25, w: 8, h: 4.0, d: 8, team: 'neutral' },
];

bunkerDefs.forEach((b, idx) => {
  const baseY = getWar20TerrainHeight(b.x, b.z) - 0.5;
  const realH = b.h + 0.5;
  WAR20_BUNKERS.push({
    x: b.x,
    y: baseY,
    z: b.z,
    width: b.w,
    height: realH,
    depth: b.d,
    team: b.team,
  });
  addSolidBox(
    `war20_bunker_${idx}`,
    b.x,
    b.z,
    b.w,
    realH,
    b.d,
    'concrete',
    true,
    baseY,
  );
});

ramps.push(
  {
    id: 'war20_ramp_blue_l',
    x: -24,
    yBottom: getWar20TerrainHeight(-24, 349),
    yTop: getWar20TerrainHeight(-24, 340) + 3.6,
    z: 348.5,
    width: 4.2,
    length: 9,
    axis: 'z',
    direction: -1,
    materialType: 'concrete',
  },
  {
    id: 'war20_ramp_blue_r',
    x: 24,
    yBottom: getWar20TerrainHeight(24, 349),
    yTop: getWar20TerrainHeight(24, 340) + 3.6,
    z: 348.5,
    width: 4.2,
    length: 9,
    axis: 'z',
    direction: -1,
    materialType: 'concrete',
  },
  {
    id: 'war20_ramp_red_l',
    x: -24,
    yBottom: getWar20TerrainHeight(-24, -349),
    yTop: getWar20TerrainHeight(-24, -340) + 3.6,
    z: -348.5,
    width: 4.2,
    length: 9,
    axis: 'z',
    direction: 1,
    materialType: 'concrete',
  },
  {
    id: 'war20_ramp_mid_w',
    x: -18,
    yBottom: getWar20TerrainHeight(-18, 11.5),
    yTop: getWar20TerrainHeight(-18, 0) + 3.8,
    z: 11.5,
    width: 4.2,
    length: 9,
    axis: 'z',
    direction: -1,
    materialType: 'steel',
  },
  {
    id: 'war20_ramp_mid_e',
    x: 18,
    yBottom: getWar20TerrainHeight(18, -11.5),
    yTop: getWar20TerrainHeight(18, 0) + 3.8,
    z: -11.5,
    width: 4.2,
    length: 9,
    axis: 'z',
    direction: 1,
    materialType: 'steel',
  },
);

jumpPads.push(
  {
    id: 'war20_jp_west',
    x: -165,
    y: getWar20TerrainHeight(-165, 45),
    z: 45,
    radius: 2.3,
    boostY: 16,
    boostForward: 11,
    color: 0x38bdf8,
  },
  {
    id: 'war20_jp_east',
    x: 165,
    y: getWar20TerrainHeight(165, -45),
    z: -45,
    radius: 2.3,
    boostY: 16,
    boostForward: 11,
    color: 0xf59e0b,
  },
);

const pickupCoords: Array<{ kind: PickupSpawnDef['kind']; x: number; z: number; amount: number }> = [
  { kind: 'ammo', x: -12, z: 332, amount: 80 },
  { kind: 'shield', x: 12, z: 332, amount: 50 },
  { kind: 'health', x: 0, z: 0, amount: 45 },
  { kind: 'ammo', x: -11, z: 6, amount: 60 },
  { kind: 'overdrive', x: 11, z: -6, amount: 1 },
  { kind: 'health', x: -204, z: -25, amount: 40 },
  { kind: 'ammo', x: 204, z: 25, amount: 60 },
  { kind: 'shield', x: getWar20RoadCenterX(170) - 4, z: 170, amount: 45 },
  { kind: 'shield', x: getWar20RoadCenterX(-170) + 4, z: -170, amount: 45 },
];
pickupCoords.forEach((p, idx) => {
  pickups.push({
    id: `war20_pk_${idx}`,
    kind: p.kind,
    x: p.x,
    y: getWar20TerrainHeight(p.x, p.z) + 0.1,
    z: p.z,
    respawnTime: 18,
    amount: p.amount,
  });
});

const isClearSpot = (x: number, z: number, minPad = 6): boolean => {
  if (Math.abs(x) > WAR20_PLAYABLE_HALF - 4 || Math.abs(z) > WAR20_PLAYABLE_HALF - 4) return false;
  if (getWar20RoadFactor(x, z) > 0.15) return false;
  if (Math.hypot(x - WAR20_BLUE_FOB.x, z - WAR20_BLUE_FOB.z) < 46) return false;
  if (Math.hypot(x - WAR20_RED_FOB.x, z - WAR20_RED_FOB.z) < 46) return false;
  if (Math.hypot(x, z) < 36) return false;
  for (let i = 0; i < WAR20_BUNKERS.length; i++) {
    const b = WAR20_BUNKERS[i];
    if (Math.abs(x - b.x) < b.width * 0.5 + minPad && Math.abs(z - b.z) < b.depth * 0.5 + minPad) {
      return false;
    }
  }
  return true;
};

let attempts = 0;
while (WAR20_TREES.length < 350 && attempts < 2400) {
  attempts++;
  const x = (rng() - 0.5) * 735;
  const z = (rng() - 0.5) * 735;
  if (!isClearSpot(x, z, 5)) continue;
  const y = getWar20TerrainHeight(x, z);
  if (y > 26) continue;
  const scale = 0.85 + rng() * 0.65;
  WAR20_TREES.push({ x, y, z, scale, rotY: rng() * Math.PI * 2 });
  addSolidBox(
    `war20_tree_${WAR20_TREES.length}`,
    x,
    z,
    0.95 * scale,
    4.5 * scale,
    0.95 * scale,
    'concrete',
    false,
    y - 0.4,
  );
}

attempts = 0;
while (WAR20_BOULDERS.length < 76 && attempts < 900) {
  attempts++;
  const x = (rng() - 0.5) * 720;
  const z = (rng() - 0.5) * 720;
  if (!isClearSpot(x, z, 6.5)) continue;
  const y = getWar20TerrainHeight(x, z);
  const sx = 2.1 + rng() * 2.8;
  const sy = 1.6 + rng() * 2.1;
  const sz = 2.0 + rng() * 2.6;
  WAR20_BOULDERS.push({ x, y, z, scaleX: sx, scaleY: sy, scaleZ: sz, rotY: rng() * Math.PI * 2 });
  addSolidBox(
    `war20_rock_${WAR20_BOULDERS.length}`,
    x,
    z,
    sx * 1.45,
    sy * 1.35,
    sz * 1.45,
    'obsidian',
    true,
    y - 0.6,
  );
}

export const WAR20_SECTOR: SectorDefinition = {
  id: 'foundry',
  name: 'Alpine Valley (1000×1000m)',
  location: 'Alpine Frontier · 20v20 Combined Arms',
  environmentType: 'outdoor',
  description: '1000×1000m pine forest valley with flanking mountain ridges and three contested sectors.',
  tacticalSummary: 'Capture A, B, and C with your 19 allied bots while holding mountain ridges.',
  arenaWidth: WAR20_SIZE,
  arenaDepth: WAR20_SIZE,
  skyColor: 0x87b8e6,
  fogColor: 0xa4c8e8,
  fogDensity: 0.0011,
  ambientSkyColor: 0xdbeafe,
  ambientGroundColor: 0x3b4a33,
  sunColor: 0xfff5dc,
  sunIntensity: 2.6,
  sunPosition: { x: 160, y: 240, z: 120 },
  accentColorHex: '#38BDF8',
  playerSpawn: {
    x: WAR20_BLUE_FOB.x,
    y: getWar20TerrainHeight(WAR20_BLUE_FOB.x, WAR20_BLUE_FOB.z),
    z: WAR20_BLUE_FOB.z,
  },
  playerYaw: 0,
  colliders,
  ramps,
  jumpPads,
  barrels: [],
  pickups,
  enemySpawns: [],
  accentLights: [],
  waves: [],
};
