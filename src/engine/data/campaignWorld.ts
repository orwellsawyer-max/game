import {
  BarrelDef,
  BoxColliderDef,
  CityInteriorDef,
  CityVehicleKind,
  DoorDef,
  FuelPumpDef,
  OpenWorldIntelDef,
  OpenWorldRegionDef,
  OpenWorldRegionId,
  PickupSpawnDef,
  RampDef,
  Vec3Tuple,
} from '../types';

export const OPEN_WORLD_SIZE = 1040; // -520 .. +520
export const OPEN_WORLD_HALF = OPEN_WORLD_SIZE / 2;

export interface RoadSegmentDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  axis: 'x' | 'z';
}

export interface VehicleSpawnDef {
  id: string;
  label: string;
  kind: CityVehicleKind;
  x: number;
  z: number;
  yaw: number;
}

export interface TrafficLightDef {
  id: string;
  x: number;
  z: number;
}

export interface TreePropDef {
  x: number;
  z: number;
  scale: number;
}

export interface StreetLampDef {
  x: number;
  z: number;
  yaw: number;
}

export interface NeonSignDef {
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  text: string;
  bgHex: string;
  fgHex: string;
}

export interface CityAtmDef {
  id: string;
  kind: 'atm' | 'vending';
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface BusStopDef {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
}

export interface FireHydrantDef {
  x: number;
  z: number;
}

export interface ParkBenchDef {
  x: number;
  z: number;
  yaw: number;
}

export const SIDEWALK_HEIGHT = 0.24;

export const OPEN_WORLD_REGIONS: Record<OpenWorldRegionId, OpenWorldRegionDef> = {
  harbor_docks: {
    id: 'harbor_docks',
    name: 'Harbor Docks',
    subtitle: 'Safehouse & Smuggler Pier',
    description:
      'Western waterfront docks, cargo berths, Pier 4 warehouse, and your Harbor Safehouse apartment.',
    center: { x: -210, y: SIDEWALK_HEIGHT, z: 205 },
    radius: 115,
    mapX: 29,
    mapY: 70,
    fastTravelPos: { x: -182, y: SIDEWALK_HEIGHT, z: 215 },
    accentHex: '#00D2FF',
    startsFriendly: true,
  },
  midtown_strip: {
    id: 'midtown_strip',
    name: 'Midtown Strip',
    subtitle: 'Apex Petrol, Ironworks, Pawn & Diner',
    description:
      'Bustling neon avenue packed with shops, diners, pawn dealers, petrol station, and the Pulse Nightclub.',
    center: { x: 0, y: SIDEWALK_HEIGHT, z: 120 },
    radius: 120,
    mapX: 50,
    mapY: 62,
    fastTravelPos: { x: -12, y: SIDEWALK_HEIGHT, z: 118 },
    accentHex: '#F59E0B',
  },
  downtown_core: {
    id: 'downtown_core',
    name: 'Downtown Financial',
    subtitle: 'Skyscrapers, Bank Vault & Reserve Tower',
    description:
      'Dense glass high-rises, Veridia First Bank, Meridian Tower lobby, Central Park, and Marcus Bell’s Reserve Tower.',
    center: { x: 0, y: SIDEWALK_HEIGHT, z: -120 },
    radius: 135,
    mapX: 50,
    mapY: 38,
    fastTravelPos: { x: -12, y: SIDEWALK_HEIGHT, z: -118 },
    accentHex: '#FF3B5C',
  },
  eastside_precinct: {
    id: 'eastside_precinct',
    name: 'Eastside Precinct',
    subtitle: 'NVPD Headquarters & Dispatch Garage',
    description:
      'Headquarters of New Veridia Police Department—cruisers dispatch directly from here when Wanted stars trigger.',
    center: { x: 185, y: SIDEWALK_HEIGHT, z: 60 },
    radius: 110,
    mapX: 68,
    mapY: 56,
    fastTravelPos: { x: 145, y: SIDEWALK_HEIGHT, z: 60 },
    accentHex: '#38BDF8',
  },
  hillcrest_heights: {
    id: 'hillcrest_heights',
    name: 'Hillcrest Suburbs',
    subtitle: 'Affluent Estates & Villas',
    description:
      'Tree-lined suburban lawns, luxury SUVs, and enterable estates hiding bedroom wall safes.',
    center: { x: 185, y: SIDEWALK_HEIGHT, z: -185 },
    radius: 115,
    mapX: 68,
    mapY: 32,
    fastTravelPos: { x: 155, y: SIDEWALK_HEIGHT, z: -145 },
    accentHex: '#10B981',
  },
  industrial_yards: {
    id: 'industrial_yards',
    name: 'Southbank Industrial',
    subtitle: 'Redline Chop Shop & Freight Yards',
    description:
      'Northwestern brick factories, shipping yards, and Redline’s enterable chop shop garage.',
    center: { x: -205, y: SIDEWALK_HEIGHT, z: -185 },
    radius: 120,
    mapX: 30,
    mapY: 32,
    fastTravelPos: { x: -165, y: SIDEWALK_HEIGHT, z: -145 },
    accentHex: '#A855F7',
  },
};

export const OPEN_WORLD_REGION_ORDER: OpenWorldRegionId[] = [
  'harbor_docks',
  'midtown_strip',
  'hillcrest_heights',
  'eastside_precinct',
  'industrial_yards',
  'downtown_core',
];

// Clean orthogonal city road grid (width 14m)
export const CITY_AVENUES_X = [-240, -120, 0, 120, 240];
export const CITY_STREETS_Z = [-240, -120, 0, 120, 240];

// Eastside Police Station Cruiser Dispatch Bay (intersection exit on East Ave & Midtown St)
export const POLICE_STATION_DISPATCH_POS: Vec3Tuple = { x: 162, y: 0, z: 120 };

export const OPEN_WORLD_ROADS: RoadSegmentDef[] = [
  // North-South Avenues
  { id: 'ave_harbor', x1: -240, z1: -308, x2: -240, z2: 308, width: 14, axis: 'z' },
  { id: 'ave_west', x1: -120, z1: -308, x2: -120, z2: 308, width: 14, axis: 'z' },
  { id: 'ave_central', x1: 0, z1: -308, x2: 0, z2: 308, width: 14, axis: 'z' },
  { id: 'ave_east', x1: 120, z1: -308, x2: 120, z2: 308, width: 14, axis: 'z' },
  { id: 'ave_hillcrest', x1: 240, z1: -308, x2: 240, z2: 308, width: 14, axis: 'z' },
  // East-West Streets
  { id: 'st_north', x1: -298, z1: -240, x2: 298, z2: -240, width: 14, axis: 'x' },
  { id: 'st_downtown', x1: -298, z1: -120, x2: 298, z2: -120, width: 14, axis: 'x' },
  { id: 'st_central', x1: -298, z1: 0, x2: 298, z2: 0, width: 14, axis: 'x' },
  { id: 'st_midtown', x1: -298, z1: 120, x2: 298, z2: 120, width: 14, axis: 'x' },
  { id: 'st_south', x1: -298, z1: 240, x2: 298, z2: 240, width: 14, axis: 'x' },
];

export function isPointOnRoad(x: number, z: number): boolean {
  if (x < -298 || x > 298 || z < -308 || z > 308) return false;
  for (let i = 0; i < CITY_AVENUES_X.length; i++) {
    if (Math.abs(x - CITY_AVENUES_X[i]) <= 7.1) return true;
  }
  for (let i = 0; i < CITY_STREETS_Z.length; i++) {
    if (Math.abs(z - CITY_STREETS_Z[i]) <= 7.1) return true;
  }
  return false;
}

/**
 * Crisp raised sidewalk curb height vs asphalt road:
 * - Asphalt roads = 0.0
 * - Raised Footpaths / Sidewalks & City Blocks = 0.24m
 * - Coastal ocean drop west of x = -318
 */
export function getOpenWorldTerrainHeight(x: number, z: number): number {
  if (x < -318) {
    const t = Math.min(1, (-318 - x) / 14);
    return -2.2 * t;
  }
  const radial = Math.max(Math.abs(x), Math.abs(z));
  if (radial > 345) {
    const rim = Math.min(1, (radial - 345) / 110);
    return SIDEWALK_HEIGHT + rim * rim * (28 + Math.sin(x * 0.04) * 5 + Math.cos(z * 0.04) * 5);
  }
  if (isPointOnRoad(x, z)) {
    return 0;
  }
  return SIDEWALK_HEIGHT;
}

export function getRegionAtPosition(x: number, z: number): OpenWorldRegionDef | null {
  let best: OpenWorldRegionDef | null = null;
  let bestDist = Infinity;
  for (const id of OPEN_WORLD_REGION_ORDER) {
    const reg = OPEN_WORLD_REGIONS[id];
    const d = Math.hypot(x - reg.center.x, z - reg.center.z);
    if (d <= reg.radius + 45 && d < bestDist) {
      bestDist = d;
      best = reg;
    }
  }
  return best ?? OPEN_WORLD_REGIONS.downtown_core;
}

// ============================================================================
// 14 ENTERABLE FURNISHED BUILDINGS ACROSS EVERY DISTRICT
// ============================================================================
export const CITY_INTERIORS: CityInteriorDef[] = [
  // 1. Harbor Safehouse
  {
    id: 'int_safehouse',
    name: 'Harbor Safehouse Apartment',
    subtitle: 'Rest, Save, Lower Heat & Nadia’s Ops Desk',
    kind: 'safehouse',
    regionId: 'harbor_docks',
    center: { x: -182, y: SIDEWALK_HEIGHT, z: 196 },
    width: 14,
    depth: 12,
    height: 4.4,
    door: {
      id: 'door_safehouse',
      hingeX: -183.4,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 202,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: -Math.PI * 0.56,
      color: 0x1e3a5f,
      hasWindow: true,
      interiorId: 'int_safehouse',
    },
    keeperName: 'Nadia Kovacs',
    keeperPos: { x: -184, y: SIDEWALK_HEIGHT, z: 193 },
    mapX: 32,
    mapY: 69,
    accentHex: '#00D2FF',
  },
  // 2. Pier 4 Smuggler Warehouse
  {
    id: 'int_harbor_warehouse',
    name: 'Pier 4 Smuggler Warehouse',
    subtitle: 'Shipping Crates & Contraband Cash Safe',
    kind: 'warehouse',
    regionId: 'harbor_docks',
    center: { x: -286, y: SIDEWALK_HEIGHT, z: 206 },
    width: 16,
    depth: 14,
    height: 5.0,
    door: {
      id: 'door_harbor_ware',
      hingeX: -278,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 204.6,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: Math.PI / 2,
      openYawDelta: Math.PI * 0.56,
      color: 0x0f766e,
      hasWindow: false,
      interiorId: 'int_harbor_warehouse',
    },
    keeperName: 'Dock Foreman Lou',
    keeperPos: { x: -288, y: SIDEWALK_HEIGHT, z: 203 },
    safePos: { x: -292, y: SIDEWALK_HEIGHT, z: 210 },
    safeLootCash: 650,
    mapX: 22,
    mapY: 70,
    accentHex: '#14b8a6',
  },
  // 3. Apex 24/7 Petrol & Mart
  {
    id: 'int_petrol_mart',
    name: 'Apex 24/7 Petrol & Mart',
    subtitle: 'Snacks, Medkits, Armor & Cash Register',
    kind: 'petrol_mart',
    regionId: 'midtown_strip',
    center: { x: -50, y: SIDEWALK_HEIGHT, z: 162 },
    width: 14,
    depth: 10,
    height: 4.3,
    door: {
      id: 'door_petrol_mart',
      hingeX: -51.4,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 157,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: Math.PI * 0.56,
      color: 0x059669,
      hasWindow: true,
      interiorId: 'int_petrol_mart',
    },
    keeperName: 'Ravi Patel',
    keeperPos: { x: -53, y: SIDEWALK_HEIGHT, z: 164 },
    registerPos: { x: -52, y: SIDEWALK_HEIGHT, z: 163.5 },
    mapX: 45,
    mapY: 66,
    accentHex: '#10B981',
  },
  // 4. Veridia Pawn & Loan
  {
    id: 'int_pawn_shop',
    name: 'Veridia Pawn & Loan',
    subtitle: 'Discount Kevlar, Ammo, Safes & Quick Cash',
    kind: 'pawn_shop',
    regionId: 'midtown_strip',
    center: { x: -84, y: SIDEWALK_HEIGHT, z: 162 },
    width: 14,
    depth: 10,
    height: 4.4,
    door: {
      id: 'door_pawn_shop',
      hingeX: -85.4,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 157,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: Math.PI * 0.56,
      color: 0xa16207,
      hasWindow: true,
      interiorId: 'int_pawn_shop',
    },
    keeperName: 'Marcus Chen',
    keeperPos: { x: -84, y: SIDEWALK_HEIGHT, z: 164.5 },
    registerPos: { x: -85.5, y: SIDEWALK_HEIGHT, z: 164 },
    safePos: { x: -79, y: SIDEWALK_HEIGHT, z: 165.5 },
    safeLootCash: 520,
    mapX: 42,
    mapY: 66,
    accentHex: '#EAB308',
  },
  // 5. Ironworks Gun & Gear
  {
    id: 'int_gun_shop',
    name: 'Ironworks Gun & Gear',
    subtitle: 'Weapons, Ammo, Grenades & Kevlar Armor',
    kind: 'gun_shop',
    regionId: 'midtown_strip',
    center: { x: 56, y: SIDEWALK_HEIGHT, z: 156 },
    width: 14,
    depth: 12,
    height: 4.5,
    door: {
      id: 'door_gun_shop',
      hingeX: 54.6,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 150,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: Math.PI * 0.56,
      color: 0x7c2d12,
      hasWindow: true,
      interiorId: 'int_gun_shop',
    },
    keeperName: 'Viktor Kozlov',
    keeperPos: { x: 56, y: SIDEWALK_HEIGHT, z: 159.5 },
    registerPos: { x: 56, y: SIDEWALK_HEIGHT, z: 158.8 },
    mapX: 55,
    mapY: 65,
    accentHex: '#FF3B5C',
  },
  // 6. Pulse Nightclub & Lounge
  {
    id: 'int_club',
    name: 'Pulse Nightclub & Lounge',
    subtitle: 'Neon Bar, Drinks, Syndicate Rumors & Register',
    kind: 'club',
    regionId: 'midtown_strip',
    center: { x: 30, y: SIDEWALK_HEIGHT, z: 158 },
    width: 14,
    depth: 12,
    height: 4.6,
    door: {
      id: 'door_club',
      hingeX: 28.6,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 152,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: Math.PI * 0.56,
      color: 0x6b21a8,
      hasWindow: true,
      interiorId: 'int_club',
    },
    keeperName: 'Roxie Vance',
    keeperPos: { x: 30, y: SIDEWALK_HEIGHT, z: 161.5 },
    registerPos: { x: 28.5, y: SIDEWALK_HEIGHT, z: 161 },
    mapX: 53,
    mapY: 65,
    accentHex: '#C084FC',
  },
  // 7. Neon Crown Diner & Fence
  {
    id: 'int_diner_fence',
    name: 'Neon Crown Diner & Fence',
    subtitle: 'Sal Marchetti’s Booth, Fencing & Street Jobs',
    kind: 'diner_fence',
    regionId: 'midtown_strip',
    center: { x: -46, y: SIDEWALK_HEIGHT, z: 86 },
    width: 16,
    depth: 12,
    height: 4.5,
    door: {
      id: 'door_diner',
      hingeX: -47.4,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 92,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: -Math.PI * 0.56,
      color: 0xb91c1c,
      hasWindow: true,
      interiorId: 'int_diner_fence',
    },
    keeperName: 'Sal Marchetti',
    keeperPos: { x: -42, y: SIDEWALK_HEIGHT, z: 84 },
    registerPos: { x: -49, y: SIDEWALK_HEIGHT, z: 83.5 },
    mapX: 46,
    mapY: 58,
    accentHex: '#F59E0B',
  },
  // 8. Parkview Espresso & Deli
  {
    id: 'int_espresso_cafe',
    name: 'Parkview Espresso & Deli',
    subtitle: 'Fresh Coffee, Pastries (+HP) & Street Chatter',
    kind: 'cafe',
    regionId: 'midtown_strip',
    center: { x: -74, y: SIDEWALK_HEIGHT, z: 32 },
    width: 14,
    depth: 10,
    height: 4.4,
    door: {
      id: 'door_cafe',
      hingeX: -75.4,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 27,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: Math.PI * 0.56,
      color: 0x0f766e,
      hasWindow: true,
      interiorId: 'int_espresso_cafe',
    },
    keeperName: 'Elena Costa',
    keeperPos: { x: -74, y: SIDEWALK_HEIGHT, z: 34.5 },
    registerPos: { x: -75.5, y: SIDEWALK_HEIGHT, z: 34 },
    mapX: 43,
    mapY: 53,
    accentHex: '#2DD4BF',
  },
  // 9. Veridia First Commercial Bank (With $2,500 Vault Safe!)
  {
    id: 'int_downtown_bank',
    name: 'Veridia First Commercial Bank',
    subtitle: 'Marble Teller Hall & High-Value Vault Safe ($2,500)',
    kind: 'bank',
    regionId: 'downtown_core',
    center: { x: 42, y: SIDEWALK_HEIGHT, z: 38 },
    width: 18,
    depth: 14,
    height: 5.0,
    door: {
      id: 'door_bank',
      hingeX: 40.6,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 31,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: Math.PI * 0.56,
      color: 0x1e293b,
      hasWindow: true,
      interiorId: 'int_downtown_bank',
    },
    keeperName: 'Teller Grant',
    keeperPos: { x: 40, y: SIDEWALK_HEIGHT, z: 41.5 },
    safePos: { x: 48, y: SIDEWALK_HEIGHT, z: 43 },
    safeLootCash: 2500,
    mapX: 54,
    mapY: 54,
    accentHex: '#FBBF24',
  },
  // 10. Meridian Financial Skyscraper Walk-In Lobby
  {
    id: 'int_lobby_sky1',
    name: 'Meridian Skyscraper Lobby',
    subtitle: 'Walk-In 58m High-Rise Ground Lobby & Security Desk',
    kind: 'tower_lobby',
    regionId: 'downtown_core',
    center: { x: 56, y: SIDEWALK_HEIGHT, z: -56 },
    width: 18,
    depth: 16,
    height: 5.2,
    door: {
      id: 'door_sky_lobby',
      hingeX: 47,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: -57.4,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: Math.PI / 2,
      openYawDelta: -Math.PI * 0.56,
      color: 0x0284c7,
      hasWindow: true,
      interiorId: 'int_lobby_sky1',
    },
    keeperName: 'Lobby Concierge',
    keeperPos: { x: 60, y: SIDEWALK_HEIGHT, z: -56 },
    mapX: 55,
    mapY: 45,
    accentHex: '#38BDF8',
  },
  // 11. NVPD Eastside Precinct Lobby
  {
    id: 'int_precinct_lobby',
    name: 'NVPD Eastside Precinct Lobby',
    subtitle: 'Police Front Desk — Pay Fines or Bribe Desk Sgt.',
    kind: 'precinct',
    regionId: 'eastside_precinct',
    center: { x: 160, y: SIDEWALK_HEIGHT, z: 62 },
    width: 16,
    depth: 14,
    height: 4.8,
    door: {
      id: 'door_precinct',
      hingeX: 158.6,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: 69,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: -Math.PI * 0.56,
      color: 0x1d4ed8,
      hasWindow: true,
      interiorId: 'int_precinct_lobby',
    },
    keeperName: 'Desk Sgt. Miller',
    keeperPos: { x: 160, y: SIDEWALK_HEIGHT, z: 58 },
    mapX: 65,
    mapY: 56,
    accentHex: '#60A5FA',
  },
  // 12. Donovan Hillcrest Villa
  {
    id: 'int_hillcrest_villa',
    name: 'Donovan Hillcrest Villa',
    subtitle: 'Wealthy Estate · Living Room & Bedroom Wall Safe',
    kind: 'suburban_house',
    regionId: 'hillcrest_heights',
    center: { x: 210, y: SIDEWALK_HEIGHT, z: -208 },
    width: 16,
    depth: 14,
    height: 4.5,
    door: {
      id: 'door_villa',
      hingeX: 208.6,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: -201,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: -Math.PI * 0.56,
      color: 0x78350f,
      hasWindow: false,
      interiorId: 'int_hillcrest_villa',
    },
    keeperName: 'Arthur Donovan',
    keeperPos: { x: 206, y: SIDEWALK_HEIGHT, z: -208 },
    safePos: { x: 215, y: SIDEWALK_HEIGHT, z: -212 },
    safeLootCash: 1250,
    mapX: 70,
    mapY: 30,
    accentHex: '#38BDF8',
  },
  // 13. Sterling Residence (Second Enterable House)
  {
    id: 'int_hillcrest_manor',
    name: 'Sterling Residence',
    subtitle: 'Luxury Suburban House · Study & Wall Safe ($950)',
    kind: 'suburban_house',
    regionId: 'hillcrest_heights',
    center: { x: 158, y: SIDEWALK_HEIGHT, z: -208 },
    width: 16,
    depth: 14,
    height: 4.5,
    door: {
      id: 'door_manor',
      hingeX: 156.6,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: -201,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: -Math.PI * 0.56,
      color: 0x1e3a8a,
      hasWindow: true,
      interiorId: 'int_hillcrest_manor',
    },
    keeperName: 'Claire Sterling',
    keeperPos: { x: 155, y: SIDEWALK_HEIGHT, z: -208 },
    safePos: { x: 163, y: SIDEWALK_HEIGHT, z: -212 },
    safeLootCash: 950,
    mapX: 65,
    mapY: 30,
    accentHex: '#10B981',
  },
  // 14. Redline Chop Shop & Garage
  {
    id: 'int_industrial_garage',
    name: 'Southbank Chop Shop & Gear',
    subtitle: 'Underground Mechanic, Armor Vest & Heavy Ammo',
    kind: 'chop_shop',
    regionId: 'industrial_yards',
    center: { x: -162, y: SIDEWALK_HEIGHT, z: -162 },
    width: 16,
    depth: 14,
    height: 4.8,
    door: {
      id: 'door_chop_shop',
      hingeX: -163.4,
      hingeY: SIDEWALK_HEIGHT,
      hingeZ: -155,
      width: 2.8,
      height: 3.1,
      thickness: 0.14,
      closedYaw: 0,
      openYawDelta: -Math.PI * 0.56,
      color: 0x7e22ce,
      hasWindow: true,
      interiorId: 'int_industrial_garage',
    },
    keeperName: 'Tariq Nasser',
    keeperPos: { x: -162, y: SIDEWALK_HEIGHT, z: -164.5 },
    registerPos: { x: -165, y: SIDEWALK_HEIGHT, z: -164 },
    mapX: 34,
    mapY: 34,
    accentHex: '#A855F7',
  },
];

export const CITY_DOORS: DoorDef[] = CITY_INTERIORS.map((i) => i.door);

export const CITY_FUEL_PUMPS: FuelPumpDef[] = [
  { id: 'pump_midtown_1', x: -55, y: SIDEWALK_HEIGHT, z: 140 },
  { id: 'pump_midtown_2', x: -45, y: SIDEWALK_HEIGHT, z: 140 },
];

export const CITY_TRAFFIC_LIGHTS: TrafficLightDef[] = [
  { id: 'tl_00', x: 9, z: 9 },
  { id: 'tl_01', x: 9, z: 129 },
  { id: 'tl_02', x: 9, z: -111 },
  { id: 'tl_03', x: -111, z: 129 },
  { id: 'tl_04', x: -111, z: 9 },
  { id: 'tl_05', x: 129, z: 9 },
  { id: 'tl_06', x: 129, z: -111 },
  { id: 'tl_07', x: -231, z: 129 },
  { id: 'tl_08', x: -111, z: -111 },
  { id: 'tl_09', x: 129, z: 129 },
];

export const CITY_NEON_SIGNS: NeonSignDef[] = [
  { x: -50, y: 5.2, z: 138, yaw: 0, width: 9.5, height: 1.6, text: 'APEX 24/7 PETROL', bgHex: '#064e3b', fgHex: '#34d399' },
  { x: -84, y: 5.2, z: 156.4, yaw: 0, width: 8.5, height: 1.5, text: 'PAWN & LOAN', bgHex: '#422006', fgHex: '#facc15' },
  { x: 56, y: 5.2, z: 149.4, yaw: 0, width: 9.5, height: 1.6, text: 'IRONWORKS GUNS', bgHex: '#450a0a', fgHex: '#ff3b5c' },
  { x: 30, y: 5.2, z: 151.4, yaw: 0, width: 8.8, height: 1.6, text: 'PULSE NIGHTCLUB', bgHex: '#3b0764', fgHex: '#e879f9' },
  { x: -46, y: 5.2, z: 92.6, yaw: 0, width: 10.5, height: 1.7, text: 'NEON CROWN DINER', bgHex: '#451a03', fgHex: '#fbbf24' },
  { x: -74, y: 5.0, z: 26.4, yaw: 0, width: 8.8, height: 1.4, text: 'PARKVIEW CAFE', bgHex: '#042f2e', fgHex: '#2dd4bf' },
  { x: 42, y: 5.6, z: 30.4, yaw: 0, width: 11.5, height: 1.7, text: 'VERIDIA FIRST BANK', bgHex: '#0f172a', fgHex: '#fbbf24' },
  { x: -182, y: 5.0, z: 202.6, yaw: 0, width: 8.5, height: 1.4, text: 'HARBOR SAFEHOUSE', bgHex: '#082f49', fgHex: '#38bdf8' },
  { x: 160, y: 5.4, z: 69.6, yaw: 0, width: 10.5, height: 1.7, text: 'NVPD PRECINCT', bgHex: '#0f172a', fgHex: '#60a5fa' },
  { x: -162, y: 5.4, z: -154.4, yaw: 0, width: 9.5, height: 1.5, text: 'CHOP SHOP & GEAR', bgHex: '#2e1065', fgHex: '#c084fc' },
  { x: 0, y: 14.0, z: -263, yaw: 0, width: 18, height: 2.4, text: 'RESERVE TOWER', bgHex: '#2e1065', fgHex: '#f43f5e' },
];

export const CITY_ATMS: CityAtmDef[] = [
  { id: 'atm_bank', kind: 'atm', label: 'Bank Street ATM', x: 32, y: SIDEWALK_HEIGHT, z: 29, yaw: Math.PI },
  { id: 'atm_midtown', kind: 'atm', label: 'Midtown Corner ATM', x: 14, y: SIDEWALK_HEIGHT, z: 131, yaw: Math.PI / 2 },
  { id: 'atm_downtown', kind: 'atm', label: 'Financial Tower ATM', x: 45, y: SIDEWALK_HEIGHT, z: -48, yaw: -Math.PI / 2 },
  { id: 'vend_park', kind: 'vending', label: 'Sprunk Soda Machine', x: -34, y: SIDEWALK_HEIGHT, z: -38, yaw: 0 },
  { id: 'vend_harbor', kind: 'vending', label: 'Harbor Vending Machine', x: -172, y: SIDEWALK_HEIGHT, z: 202, yaw: 0 },
];

export const CITY_BUS_STOPS: BusStopDef[] = [
  { id: 'bus_stop_mid', name: 'Midtown Central Stop', x: 10, z: 85, yaw: -Math.PI / 2 },
  { id: 'bus_stop_dt', name: 'Downtown Park Stop', x: 10, z: -65, yaw: -Math.PI / 2 },
  { id: 'bus_stop_west', name: 'Westside Diner Stop', x: -108, z: 95, yaw: Math.PI / 2 },
];

export const CITY_HYDRANTS: FireHydrantDef[] = [
  { x: -109, z: 132 },
  { x: -11, z: 132 },
  { x: 11, z: 108 },
  { x: 11, z: -14 },
  { x: -11, z: -132 },
  { x: 109, z: 11 },
  { x: 132, z: -109 },
  { x: -229, z: 132 },
];

export const CITY_BENCHES: ParkBenchDef[] = [
  { x: -51, z: -60, yaw: -Math.PI / 2 },
  { x: -69, z: -60, yaw: Math.PI / 2 },
  { x: -60, z: -51, yaw: 0 },
  { x: -60, z: -69, yaw: Math.PI },
  { x: -38, z: 93.5, yaw: 0 },
  { x: 12, z: -55, yaw: -Math.PI / 2 },
];

export const CITY_TREES: TreePropDef[] = [
  // Central City Park (block at x=-60, z=-60)
  { x: -42, z: -42, scale: 1.1 },
  { x: -78, z: -42, scale: 1.25 },
  { x: -42, z: -78, scale: 1.0 },
  { x: -78, z: -78, scale: 1.3 },
  { x: -50, z: -32, scale: 0.95 },
  { x: -85, z: -60, scale: 1.15 },
  { x: -34, z: -60, scale: 1.05 },
  // Hillcrest Suburbs lawns
  { x: 146, z: -148, scale: 1.2 },
  { x: 192, z: -150, scale: 1.1 },
  { x: 214, z: -186, scale: 1.05 },
  { x: 146, z: -214, scale: 1.3 },
  { x: 224, z: -224, scale: 1.15 },
  { x: 148, z: -265, scale: 1.2 },
  { x: 205, z: -268, scale: 1.1 },
  // Midtown & Harbor boulevard trees
  { x: -102, z: 136, scale: 1.0 },
  { x: 102, z: 136, scale: 1.0 },
  { x: 16, z: 136, scale: 0.95 },
  { x: -144, z: 218, scale: 1.1 },
];

export const CITY_STREETLAMPS: StreetLampDef[] = [
  { x: -231, z: 185, yaw: Math.PI / 2 },
  { x: -231, z: 85, yaw: Math.PI / 2 },
  { x: -111, z: 165, yaw: Math.PI / 2 },
  { x: -111, z: 45, yaw: Math.PI / 2 },
  { x: -9, z: 165, yaw: Math.PI / 2 },
  { x: -9, z: 65, yaw: Math.PI / 2 },
  { x: -9, z: -55, yaw: Math.PI / 2 },
  { x: -9, z: -165, yaw: Math.PI / 2 },
  { x: 9, z: -165, yaw: -Math.PI / 2 },
  { x: 9, z: -65, yaw: -Math.PI / 2 },
  { x: 9, z: 65, yaw: -Math.PI / 2 },
  { x: 111, z: 65, yaw: Math.PI / 2 },
  { x: 111, z: -155, yaw: Math.PI / 2 },
  { x: -111, z: -155, yaw: Math.PI / 2 },
];

export const OPEN_WORLD_VEHICLES: VehicleSpawnDef[] = [
  { id: 'veh_safehouse_taxi', label: 'Veridia Yellow Cab', kind: 'taxi', x: -162, z: 226, yaw: Math.PI / 2 },
  { id: 'veh_pier_sports', label: 'Redline Viper GT', kind: 'sports', x: -272, z: 162, yaw: 0.15 },
  { id: 'veh_midtown_sedan', label: 'Apex Civic Sedan', kind: 'sedan', x: -34, z: 134, yaw: -Math.PI / 2 },
  { id: 'veh_midtown_bus', label: 'Metro Transit Bus 04', kind: 'bus', x: 16, z: 108, yaw: 0 },
  { id: 'veh_precinct_cop1', label: 'NVPD Police Cruiser', kind: 'police', x: 160, z: 96, yaw: -Math.PI / 2 },
  { id: 'veh_precinct_cop2', label: 'NVPD Police Cruiser', kind: 'police', x: 175, z: 96, yaw: -Math.PI / 2 },
  { id: 'veh_hillcrest_suv', label: 'Hillcrest Enforcer SUV', kind: 'suv', x: 192, z: -190, yaw: Math.PI },
  { id: 'veh_downtown_sports', label: 'Carbon Viper GT', kind: 'sports', x: -14, z: -148, yaw: Math.PI },
  { id: 'veh_industrial_suv', label: 'Southbank Utility SUV', kind: 'suv', x: -200, z: -135, yaw: 0.3 },
];

/**
 * Helper to generate 4 walls + roof for an enterable room with a 3.2m doorway facing any cardinal direction.
 */
function buildEnterableShell(
  id: string,
  cx: number,
  y: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  doorSide: 'north' | 'south' | 'east' | 'west',
  facadeStyle: BoxColliderDef['facadeStyle'],
  trimColor: number,
  walkableRoof = true,
): BoxColliderDef[] {
  const wallT = 0.45;
  const doorW = 3.2;
  const lintelH = Math.max(0.6, h - 3.1);

  if (doorSide === 'north' || doorSide === 'south') {
    const sideSegW = (w - doorW) / 2;
    const doorZ = doorSide === 'south' ? cz + d / 2 : cz - d / 2;
    const backZ = doorSide === 'south' ? cz - d / 2 : cz + d / 2;
    return [
      { id: `${id}_back`, x: cx, y, z: backZ, width: w, height: h, depth: wallT, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_left`, x: cx - w / 2, y, z: cz, width: wallT, height: h, depth: d, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_right`, x: cx + w / 2, y, z: cz, width: wallT, height: h, depth: d, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_front_l`, x: cx - doorW / 2 - sideSegW / 2, y, z: doorZ, width: sideSegW, height: h, depth: wallT, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_front_r`, x: cx + doorW / 2 + sideSegW / 2, y, z: doorZ, width: sideSegW, height: h, depth: wallT, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_lintel`, x: cx, y: y + 3.1, z: doorZ, width: doorW, height: lintelH, depth: wallT, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_roof`, x: cx, y: y + h, z: cz, width: w + 0.6, height: 0.4, depth: d + 0.6, materialType: 'steel', walkableTop: walkableRoof, castsShadow: true, trimColor },
    ];
  } else {
    const sideSegD = (d - doorW) / 2;
    const doorX = doorSide === 'east' ? cx + w / 2 : cx - w / 2;
    const backX = doorSide === 'east' ? cx - w / 2 : cx + w / 2;
    return [
      { id: `${id}_back`, x: backX, y, z: cz, width: wallT, height: h, depth: d, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_north`, x: cx, y, z: cz - d / 2, width: w, height: h, depth: wallT, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_south`, x: cx, y, z: cz + d / 2, width: w, height: h, depth: wallT, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_front_n`, x: doorX, y, z: cz - doorW / 2 - sideSegD / 2, width: wallT, height: h, depth: sideSegD, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_front_s`, x: doorX, y, z: cz + doorW / 2 + sideSegD / 2, width: wallT, height: h, depth: sideSegD, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_lintel`, x: doorX, y: y + 3.1, z: cz, width: wallT, height: lintelH, depth: doorW, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle, trimColor },
      { id: `${id}_roof`, x: cx, y: y + h, z: cz, width: w + 0.6, height: 0.4, depth: d + 0.6, materialType: 'steel', walkableTop: walkableRoof, castsShadow: true, trimColor },
    ];
  }
}

export const OPEN_WORLD_COLLIDERS: BoxColliderDef[] = [
  // =========================================================================
  // 14 ENTERABLE BUILDINGS + INTERIOR FURNISHINGS
  // =========================================================================
  // 1. Harbor Safehouse
  ...buildEnterableShell('safe', -182, SIDEWALK_HEIGHT, 196, 14, 4.4, 12, 'south', 'brick_shop', 0x00d2ff),
  { id: 'safe_desk', x: -184, y: SIDEWALK_HEIGHT, z: 192, width: 3.4, height: 0.9, depth: 1.2, materialType: 'crate', walkableTop: false, castsShadow: true, facadeStyle: 'wood_interior' },
  { id: 'safe_bed', x: -177.2, y: SIDEWALK_HEIGHT, z: 193, width: 2.2, height: 0.75, depth: 3.4, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0x0ea5e9 },

  // 2. Pier 4 Smuggler Warehouse
  ...buildEnterableShell('ware_ent', -286, SIDEWALK_HEIGHT, 206, 16, 5.0, 14, 'east', 'industrial', 0x14b8a6),
  { id: 'ware_ent_crate1', x: -290, y: SIDEWALK_HEIGHT, z: 202, width: 2.6, height: 1.8, depth: 2.6, materialType: 'crate', walkableTop: true, castsShadow: true },
  { id: 'ware_ent_safe', x: -292, y: SIDEWALK_HEIGHT, z: 210, width: 1.4, height: 1.6, depth: 1.4, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },

  // 3. Apex 24/7 Petrol & Mart
  ...buildEnterableShell('mart', -50, SIDEWALK_HEIGHT, 162, 14, 4.3, 10, 'north', 'brick_shop', 0x10b981),
  { id: 'mart_counter', x: -53, y: SIDEWALK_HEIGHT, z: 164.8, width: 4.5, height: 1.05, depth: 1.1, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0x10b981 },
  { id: 'mart_shelf_1', x: -45.5, y: SIDEWALK_HEIGHT, z: 162, width: 1.2, height: 1.85, depth: 5.2, materialType: 'crate', walkableTop: false, castsShadow: true },
  { id: 'gas_canopy', x: -50, y: 4.3, z: 140, width: 16, height: 0.55, depth: 8, materialType: 'steel', walkableTop: true, castsShadow: true, trimColor: 0x10b981 },
  { id: 'gas_pil_w', x: -57, y: SIDEWALK_HEIGHT, z: 140, width: 0.7, height: 4.1, depth: 0.7, materialType: 'pillar', walkableTop: false, castsShadow: true },
  { id: 'gas_pil_e', x: -43, y: SIDEWALK_HEIGHT, z: 140, width: 0.7, height: 4.1, depth: 0.7, materialType: 'pillar', walkableTop: false, castsShadow: true },

  // 4. Veridia Pawn & Loan
  ...buildEnterableShell('pawn', -84, SIDEWALK_HEIGHT, 162, 14, 4.4, 10, 'north', 'brick_shop', 0xeab308),
  { id: 'pawn_counter', x: -85, y: SIDEWALK_HEIGHT, z: 164.5, width: 5.0, height: 1.05, depth: 1.1, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xeab308 },
  { id: 'pawn_safe', x: -79, y: SIDEWALK_HEIGHT, z: 165.5, width: 1.3, height: 1.5, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },

  // 5. Ironworks Gun & Gear
  ...buildEnterableShell('gun', 56, SIDEWALK_HEIGHT, 156, 14, 4.5, 12, 'north', 'brick_shop', 0xff3b5c),
  { id: 'gun_counter', x: 56, y: SIDEWALK_HEIGHT, z: 158.2, width: 6.5, height: 1.05, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xff3b5c },
  { id: 'gun_rack_w', x: 50.2, y: SIDEWALK_HEIGHT, z: 156, width: 0.9, height: 2.2, depth: 6, materialType: 'steel', walkableTop: false, castsShadow: true },

  // 6. Pulse Nightclub & Lounge
  ...buildEnterableShell('club', 30, SIDEWALK_HEIGHT, 158, 14, 4.6, 12, 'north', 'brick_shop', 0xc084fc),
  { id: 'club_bar', x: 30, y: SIDEWALK_HEIGHT, z: 161.2, width: 7.2, height: 1.08, depth: 1.3, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xc084fc },
  { id: 'club_stage', x: 30, y: SIDEWALK_HEIGHT, z: 154, width: 5.5, height: 0.45, depth: 2.8, materialType: 'steel', walkableTop: true, castsShadow: true, trimColor: 0xe879f9 },

  // 7. Neon Crown Diner & Fence
  ...buildEnterableShell('diner', -46, SIDEWALK_HEIGHT, 86, 16, 4.5, 12, 'south', 'brick_shop', 0xf59e0b),
  { id: 'diner_bar', x: -49, y: SIDEWALK_HEIGHT, z: 82.5, width: 7.0, height: 1.05, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },
  { id: 'diner_booth_1', x: -40.5, y: SIDEWALK_HEIGHT, z: 84, width: 2.4, height: 0.85, depth: 2.4, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0xef4444 },
  { id: 'diner_booth_2', x: -40.5, y: SIDEWALK_HEIGHT, z: 88, width: 2.4, height: 0.85, depth: 2.4, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0xef4444 },

  // 8. Parkview Espresso & Deli
  ...buildEnterableShell('cafe', -74, SIDEWALK_HEIGHT, 32, 14, 4.4, 10, 'north', 'brick_shop', 0x2dd4bf),
  { id: 'cafe_counter', x: -74, y: SIDEWALK_HEIGHT, z: 34.5, width: 5.5, height: 1.05, depth: 1.1, materialType: 'crate', walkableTop: false, castsShadow: true, trimColor: 0x2dd4bf },

  // 9. Veridia First Commercial Bank + Penthouse Upper Floors
  ...buildEnterableShell('bank', 42, SIDEWALK_HEIGHT, 38, 18, 5.0, 14, 'north', 'concrete_civic', 0xfbbf24, false),
  { id: 'bank_upper', x: 42, y: SIDEWALK_HEIGHT + 5.2, z: 38, width: 18.2, height: 14, depth: 14.2, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'concrete_civic', trimColor: 0xfbbf24 },
  { id: 'bank_teller', x: 40, y: SIDEWALK_HEIGHT, z: 41.2, width: 8.0, height: 1.15, depth: 1.1, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xfbbf24 },
  { id: 'bank_vault', x: 48, y: SIDEWALK_HEIGHT, z: 43, width: 1.9, height: 2.2, depth: 1.6, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },

  // 10. Meridian Financial Skyscraper Walk-In Lobby + 52m Tower Crown Above!
  ...buildEnterableShell('sky_lobby', 56, SIDEWALK_HEIGHT, -56, 18, 5.2, 16, 'west', 'glass_tower', 0x38bdf8, false),
  { id: 'sky_lobby_tower', x: 56, y: SIDEWALK_HEIGHT + 5.4, z: -56, width: 18.4, height: 52, depth: 16.4, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'sky_lobby_desk', x: 60.5, y: SIDEWALK_HEIGHT, z: -56, width: 1.4, height: 1.05, depth: 5.5, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0x00d2ff },

  // 11. NVPD Eastside Precinct Lobby
  ...buildEnterableShell('nvpd_lob', 160, SIDEWALK_HEIGHT, 62, 16, 4.8, 14, 'south', 'concrete_civic', 0x3b82f6, false),
  { id: 'nvpd_lob_upper', x: 160, y: SIDEWALK_HEIGHT + 5.0, z: 62, width: 16.2, height: 10, depth: 14.2, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'concrete_civic', trimColor: 0x3b82f6 },
  { id: 'nvpd_lob_desk', x: 160, y: SIDEWALK_HEIGHT, z: 58.2, width: 6.5, height: 1.08, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0x60a5fa },

  // 12. Donovan Hillcrest Villa
  ...buildEnterableShell('villa', 210, SIDEWALK_HEIGHT, -208, 16, 4.5, 14, 'south', 'house_stucco', 0x38bdf8),
  { id: 'villa_sofa', x: 205, y: SIDEWALK_HEIGHT, z: -207, width: 3.4, height: 0.85, depth: 1.3, materialType: 'crate', walkableTop: true, castsShadow: true },
  { id: 'villa_tv_stand', x: 205, y: SIDEWALK_HEIGHT, z: -212.5, width: 3.0, height: 1.2, depth: 0.8, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0x38bdf8 },
  { id: 'villa_safe_box', x: 215.5, y: SIDEWALK_HEIGHT, z: -212.8, width: 1.4, height: 1.6, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },

  // 13. Sterling Residence (2nd Enterable House)
  ...buildEnterableShell('manor', 158, SIDEWALK_HEIGHT, -208, 16, 4.5, 14, 'south', 'house_stucco', 0x10b981),
  { id: 'manor_table', x: 155, y: SIDEWALK_HEIGHT, z: -206, width: 2.8, height: 0.8, depth: 1.8, materialType: 'crate', walkableTop: true, castsShadow: true },
  { id: 'manor_safe_box', x: 163.5, y: SIDEWALK_HEIGHT, z: -212.8, width: 1.4, height: 1.6, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0x10b981 },

  // 14. Southbank Chop Shop & Garage
  ...buildEnterableShell('chop', -162, SIDEWALK_HEIGHT, -162, 16, 4.8, 14, 'south', 'industrial', 0xa855f7),
  { id: 'chop_bench', x: -165, y: SIDEWALK_HEIGHT, z: -165.5, width: 5.5, height: 1.05, depth: 1.2, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xa855f7 },

  // =========================================================================
  // DENSE SKYSCRAPERS & BUILDINGS FILLING EVERY CITY BLOCK (NO EMPTY LOTS!)
  // =========================================================================

  // --- Block (-180, 180): Harbor South ---
  { id: 'blk_hs_1', x: -156, y: SIDEWALK_HEIGHT, z: 156, width: 26, height: 30, depth: 24, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_hs_2', x: -202, y: SIDEWALK_HEIGHT, z: 156, width: 28, height: 16, depth: 24, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },
  { id: 'blk_hs_3', x: -156, y: SIDEWALK_HEIGHT, z: 198, width: 24, height: 22, depth: 26, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },

  // --- Block (-60, 180): Midtown West South ---
  { id: 'blk_mws_1', x: -28, y: SIDEWALK_HEIGHT, z: 202, width: 28, height: 34, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x10b981 },
  { id: 'blk_mws_2', x: -86, y: SIDEWALK_HEIGHT, z: 202, width: 32, height: 44, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xa855f7 },
  { id: 'blk_mws_3', x: -56, y: SIDEWALK_HEIGHT, z: 204, width: 20, height: 18, depth: 22, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },

  // --- Block (60, 180): Midtown East South ---
  { id: 'blk_mes_1', x: 86, y: SIDEWALK_HEIGHT, z: 196, width: 32, height: 52, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_mes_2', x: 38, y: SIDEWALK_HEIGHT, z: 200, width: 32, height: 38, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xff3b5c },
  { id: 'blk_mes_3', x: 86, y: SIDEWALK_HEIGHT, z: 154, width: 26, height: 22, depth: 22, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xeab308 },

  // --- Block (180, 180): Southeast High-Rise Apartments ---
  { id: 'blk_se_1', x: 156, y: SIDEWALK_HEIGHT, z: 158, width: 30, height: 44, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'blk_se_2', x: 204, y: SIDEWALK_HEIGHT, z: 158, width: 30, height: 56, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'blk_se_3', x: 156, y: SIDEWALK_HEIGHT, z: 204, width: 30, height: 26, depth: 28, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },
  { id: 'blk_se_4', x: 204, y: SIDEWALK_HEIGHT, z: 204, width: 30, height: 40, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x10b981 },

  // --- Block (-180, 60): Harbor North ---
  { id: 'blk_hn_1', x: -156, y: SIDEWALK_HEIGHT, z: 38, width: 30, height: 42, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'blk_hn_2', x: -202, y: SIDEWALK_HEIGHT, z: 38, width: 28, height: 20, depth: 28, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },
  { id: 'blk_hn_3', x: -156, y: SIDEWALK_HEIGHT, z: 82, width: 28, height: 50, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_hn_4', x: -202, y: SIDEWALK_HEIGHT, z: 82, width: 28, height: 28, depth: 28, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },

  // --- Block (-60, 60): Midtown North (Keeps (-85, 55), (-95, 55), (-46, 98) clear!) ---
  { id: 'blk_mn_1', x: -32, y: SIDEWALK_HEIGHT, z: 42, width: 32, height: 48, depth: 30, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_mn_2', x: -80, y: SIDEWALK_HEIGHT, z: 84, width: 28, height: 26, depth: 26, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },

  // --- Block (60, 60): Downtown South Financial ---
  { id: 'blk_ds_1', x: 84, y: SIDEWALK_HEIGHT, z: 80, width: 34, height: 64, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xa855f7 },
  { id: 'blk_ds_2', x: 40, y: SIDEWALK_HEIGHT, z: 82, width: 30, height: 50, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'blk_ds_3', x: 86, y: SIDEWALK_HEIGHT, z: 38, width: 30, height: 56, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xfbbf24 },

  // --- Block (180, 60): Eastside NVPD Precinct (Keeps dispatch exit & beacons clear!) ---
  { id: 'nvpd_hq', x: 194, y: SIDEWALK_HEIGHT, z: 58, width: 28, height: 22, depth: 26, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'concrete_civic', trimColor: 0x3b82f6 },
  { id: 'nvpd_garage', x: 184, y: SIDEWALK_HEIGHT, z: 102, width: 20, height: 6, depth: 10, materialType: 'steel', walkableTop: true, castsShadow: true, facadeStyle: 'industrial', trimColor: 0x3b82f6 },
  { id: 'blk_ep_1', x: 158, y: SIDEWALK_HEIGHT, z: 28, width: 26, height: 32, depth: 22, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x3b82f6 },
  { id: 'blk_ep_2', x: 202, y: SIDEWALK_HEIGHT, z: 28, width: 28, height: 24, depth: 20, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },

  // --- Block (-180, -60): Financial West Towers ---
  { id: 'blk_fw_1', x: -156, y: SIDEWALK_HEIGHT, z: -82, width: 32, height: 66, depth: 30, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'blk_fw_2', x: -202, y: SIDEWALK_HEIGHT, z: -82, width: 30, height: 52, depth: 30, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'blk_fw_3', x: -156, y: SIDEWALK_HEIGHT, z: -38, width: 30, height: 54, depth: 30, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_fw_4', x: -202, y: SIDEWALK_HEIGHT, z: -38, width: 32, height: 40, depth: 30, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xa855f7 },

  // --- Block (-60, -60): Central Park Pavilion (Rest of block is lush trees/fountain/paths) ---
  { id: 'park_kiosk', x: -82, y: SIDEWALK_HEIGHT, z: -36, width: 8, height: 3.8, depth: 6, materialType: 'concrete', walkableTop: true, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0x10b981 },

  // --- Block (60, -60): Downtown Financial Center (Skyscraper Lobby + 3 Massive Towers) ---
  { id: 'blk_dt_1', x: 88, y: SIDEWALK_HEIGHT, z: -86, width: 26, height: 74, depth: 26, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_dt_2', x: 34, y: SIDEWALK_HEIGHT, z: -86, width: 26, height: 54, depth: 24, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'blk_dt_3', x: 88, y: SIDEWALK_HEIGHT, z: -34, width: 28, height: 48, depth: 26, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },

  // --- Block (180, -60): Eastside Midtown North (Keeps (215, 0) mission target clear!) ---
  { id: 'blk_em_1', x: 158, y: SIDEWALK_HEIGHT, z: -38, width: 28, height: 42, depth: 26, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'blk_em_2', x: 158, y: SIDEWALK_HEIGHT, z: -84, width: 30, height: 52, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x10b981 },
  { id: 'impound_office', x: 202, y: SIDEWALK_HEIGHT, z: -40, width: 20, height: 10, depth: 18, materialType: 'concrete', walkableTop: true, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },
  { id: 'blk_em_3', x: 202, y: SIDEWALK_HEIGHT, z: -84, width: 28, height: 34, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },

  // --- Block (-180, -180): Southbank Industrial ---
  { id: 'ind_factory_1', x: -164, y: SIDEWALK_HEIGHT, z: -204, width: 30, height: 18, depth: 24, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'industrial', trimColor: 0xa855f7 },
  { id: 'blk_ind_2', x: -204, y: SIDEWALK_HEIGHT, z: -164, width: 24, height: 16, depth: 24, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },
  { id: 'blk_ind_3', x: -204, y: SIDEWALK_HEIGHT, z: -204, width: 24, height: 26, depth: 24, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'industrial', trimColor: 0xa855f7 },

  // --- Block (-60, -180): Downtown North Skyscrapers ---
  { id: 'dt_tower_1', x: -44, y: SIDEWALK_HEIGHT, z: -160, width: 30, height: 74, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'blk_dn_2', x: -88, y: SIDEWALK_HEIGHT, z: -160, width: 26, height: 58, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'blk_dn_3', x: -44, y: SIDEWALK_HEIGHT, z: -204, width: 30, height: 68, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'blk_dn_4', x: -88, y: SIDEWALK_HEIGHT, z: -204, width: 26, height: 48, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xa855f7 },

  // --- Block (60, -180): Downtown Corporate Core (Keeps (40,-165)..(40,-185) plaza open!) ---
  { id: 'dt_tower_2', x: 86, y: SIDEWALK_HEIGHT, z: -160, width: 30, height: 78, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'blk_dc_2', x: 86, y: SIDEWALK_HEIGHT, z: -204, width: 30, height: 68, depth: 28, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xff3b5c },
  { id: 'blk_dc_3', x: 42, y: SIDEWALK_HEIGHT, z: -208, width: 26, height: 56, depth: 20, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },

  // --- Block (180, -180): Hillcrest Suburban Estates (Keeps (180, -155) beacon clear!) ---
  { id: 'hill_house_1', x: 156, y: SIDEWALK_HEIGHT, z: -168, width: 16, height: 6.2, depth: 14, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'house_stucco', trimColor: 0x10b981 },
  { id: 'hill_house_4', x: 208, y: SIDEWALK_HEIGHT, z: -168, width: 16, height: 6.5, depth: 14, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'house_stucco', trimColor: 0xf59e0b },

  // =========================================================================
  // OUTER CITY SKYLINE RING (ZERO EMPTY HORIZON VOID ON ALL SIDES!)
  // =========================================================================
  // North Skyline Strip (z = -282)
  { id: 'dt_reserve_tower', x: 0, y: SIDEWALK_HEIGHT, z: -282, width: 44, height: 96, depth: 34, materialType: 'obsidian', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xff3b5c },
  { id: 'dt_reserve_plaza_w', x: -24, y: SIDEWALK_HEIGHT, z: -222, width: 8, height: 2.2, depth: 18, materialType: 'concrete', walkableTop: true, castsShadow: true },
  { id: 'dt_reserve_plaza_e', x: 24, y: SIDEWALK_HEIGHT, z: -222, width: 8, height: 2.2, depth: 18, materialType: 'concrete', walkableTop: true, castsShadow: true },
  { id: 'sky_n_w1', x: -62, y: SIDEWALK_HEIGHT, z: -282, width: 34, height: 64, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'sky_n_w2', x: -164, y: SIDEWALK_HEIGHT, z: -282, width: 36, height: 52, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xa855f7 },
  { id: 'sky_n_w3', x: -210, y: SIDEWALK_HEIGHT, z: -282, width: 32, height: 34, depth: 30, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },
  { id: 'sky_n_e1', x: 62, y: SIDEWALK_HEIGHT, z: -282, width: 34, height: 74, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'sky_n_e2', x: 162, y: SIDEWALK_HEIGHT, z: -282, width: 22, height: 8, depth: 16, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'house_stucco', trimColor: 0x38bdf8 },
  { id: 'sky_n_e3', x: 204, y: SIDEWALK_HEIGHT, z: -282, width: 22, height: 8.5, depth: 16, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'house_stucco', trimColor: 0x10b981 },

  // East Skyline Strip (x = +284)
  { id: 'sky_e_1', x: 284, y: SIDEWALK_HEIGHT, z: -195, width: 32, height: 36, depth: 34, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x10b981 },
  { id: 'sky_e_2', x: 284, y: SIDEWALK_HEIGHT, z: -148, width: 32, height: 48, depth: 34, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'sky_e_3', x: 284, y: SIDEWALK_HEIGHT, z: -78, width: 34, height: 58, depth: 34, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'sky_e_4', x: 284, y: SIDEWALK_HEIGHT, z: -34, width: 34, height: 44, depth: 34, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },
  { id: 'sky_e_5', x: 284, y: SIDEWALK_HEIGHT, z: 42, width: 34, height: 52, depth: 34, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x3b82f6 },
  { id: 'sky_e_6', x: 284, y: SIDEWALK_HEIGHT, z: 86, width: 34, height: 38, depth: 32, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },
  { id: 'sky_e_7', x: 284, y: SIDEWALK_HEIGHT, z: 160, width: 34, height: 46, depth: 34, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x00d2ff },
  { id: 'sky_e_8', x: 284, y: SIDEWALK_HEIGHT, z: 204, width: 34, height: 36, depth: 34, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xa855f7 },

  // South Skyline Strip (z = +282)
  { id: 'sky_s_1', x: -182, y: SIDEWALK_HEIGHT, z: 282, width: 36, height: 28, depth: 30, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0x00d2ff },
  { id: 'sky_s_2', x: -82, y: SIDEWALK_HEIGHT, z: 282, width: 36, height: 46, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x10b981 },
  { id: 'sky_s_3', x: -34, y: SIDEWALK_HEIGHT, z: 282, width: 34, height: 54, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xf59e0b },
  { id: 'sky_s_4', x: 42, y: SIDEWALK_HEIGHT, z: 282, width: 36, height: 60, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0xff3b5c },
  { id: 'sky_s_5', x: 92, y: SIDEWALK_HEIGHT, z: 282, width: 34, height: 44, depth: 32, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'sky_s_6', x: 182, y: SIDEWALK_HEIGHT, z: 282, width: 38, height: 38, depth: 32, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop' },

  // West Harbor & Industrial Perimeter (x = -284)
  { id: 'ind_silo_1', x: -272, y: SIDEWALK_HEIGHT, z: -200, width: 10, height: 14, depth: 10, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },
  { id: 'ind_silo_2', x: -272, y: SIDEWALK_HEIGHT, z: -222, width: 10, height: 14, depth: 10, materialType: 'steel', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },
  { id: 'ind_cont_1', x: -228, y: SIDEWALK_HEIGHT, z: -185, width: 6, height: 3.4, depth: 14, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0xa855f7 },
  { id: 'sky_w_1', x: -284, y: SIDEWALK_HEIGHT, z: -158, width: 30, height: 28, depth: 30, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'industrial', trimColor: 0xa855f7 },
  { id: 'sky_w_2', x: -284, y: SIDEWALK_HEIGHT, z: -60, width: 32, height: 44, depth: 36, materialType: 'steel', walkableTop: false, castsShadow: true, facadeStyle: 'glass_tower', trimColor: 0x38bdf8 },
  { id: 'sky_w_3', x: -284, y: SIDEWALK_HEIGHT, z: 58, width: 30, height: 32, depth: 34, materialType: 'concrete', walkableTop: false, castsShadow: true, facadeStyle: 'brick_shop', trimColor: 0xf59e0b },
  { id: 'harbor_ware_2', x: -286, y: SIDEWALK_HEIGHT, z: 142, width: 16, height: 8, depth: 16, materialType: 'steel', walkableTop: true, castsShadow: true, facadeStyle: 'industrial', trimColor: 0xf59e0b },
  { id: 'harbor_pier', x: -332, y: 0, z: 180, width: 32, height: 1.0, depth: 56, materialType: 'concrete', walkableTop: true, castsShadow: false },
  { id: 'harbor_cont_1', x: -292, y: SIDEWALK_HEIGHT, z: 175, width: 5, height: 3.2, depth: 14, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0xef4444 },
  { id: 'harbor_cont_2', x: -260, y: SIDEWALK_HEIGHT, z: 175, width: 5, height: 3.2, depth: 12, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0x0ea5e9 },
];

export const OPEN_WORLD_RAMPS: RampDef[] = [
  { id: 'city_ramp_harbor', x: -312, yBottom: SIDEWALK_HEIGHT, yTop: 1.0, z: 180, width: 8, length: 6, axis: 'x', direction: -1, materialType: 'concrete' },
];

export const OPEN_WORLD_PICKUPS: PickupSpawnDef[] = [
  { id: 'city_pk_safe_hp', kind: 'health', x: -177, y: 0.99, z: 193, respawnTime: 18, amount: 65 },
  { id: 'city_pk_safe_am', kind: 'ammo', x: -186, y: SIDEWALK_HEIGHT, z: 196, respawnTime: 14, amount: 1 },
  { id: 'city_pk_mart_hp', kind: 'health', x: -47, y: SIDEWALK_HEIGHT, z: 164, respawnTime: 20, amount: 45 },
  { id: 'city_pk_gun_sh', kind: 'shield', x: 52, y: SIDEWALK_HEIGHT, z: 159, respawnTime: 22, amount: 60 },
  { id: 'city_pk_gun_am', kind: 'ammo', x: 59, y: SIDEWALK_HEIGHT, z: 159, respawnTime: 14, amount: 1 },
  { id: 'city_pk_park_hp', kind: 'health', x: -60, y: SIDEWALK_HEIGHT, z: -60, respawnTime: 22, amount: 50 },
  { id: 'city_pk_plaza_od', kind: 'overdrive', x: 0, y: SIDEWALK_HEIGHT, z: -212, respawnTime: 30, amount: 15 },
];

export const OPEN_WORLD_BARRELS: BarrelDef[] = [
  { id: 'city_brl_1', x: -265, y: SIDEWALK_HEIGHT, z: 168 },
  { id: 'city_brl_2', x: -238, y: SIDEWALK_HEIGHT, z: -195 },
  { id: 'city_brl_3', x: -212, y: SIDEWALK_HEIGHT, z: -205 },
  { id: 'city_brl_4', x: 18, y: SIDEWALK_HEIGHT, z: -210 },
  { id: 'city_brl_5', x: -18, y: SIDEWALK_HEIGHT, z: -210 },
];

/**
 * Hidden Cash Stashes & Syndicate Evidence around New Veridia City
 */
export const OPEN_WORLD_INTEL: OpenWorldIntelDef[] = [
  {
    id: 'stash_harbor_01',
    title: 'Pier Smuggler Drop',
    regionId: 'harbor_docks',
    loreText: 'Envelope of unmarked twenties stashed behind the harbor container stack.',
    pos: { x: -338, y: 1.0, z: 180 },
    creditReward: 300,
  },
  {
    id: 'stash_midtown_01',
    title: 'Neon Crown Backroom Bag',
    regionId: 'midtown_strip',
    loreText: 'Skimmed bookie receipts hidden beside Sal’s alley dumpster.',
    pos: { x: -58, y: SIDEWALK_HEIGHT, z: 86 },
    creditReward: 350,
  },
  {
    id: 'stash_park_01',
    title: 'Central Park Dead Drop',
    regionId: 'downtown_core',
    loreText: 'Encrypted burner phone and cash roll tucked beneath the park bench.',
    pos: { x: -60, y: SIDEWALK_HEIGHT, z: -48 },
    creditReward: 400,
  },
  {
    id: 'stash_east_01',
    title: 'Precinct Evidence Locker Key',
    regionId: 'eastside_precinct',
    loreText: 'Impound slip and confiscated street roll dropped near the NVPD garage.',
    pos: { x: 184, y: 6.24, z: 102 },
    creditReward: 450,
  },
  {
    id: 'stash_hill_01',
    title: 'Hillcrest Poolside Safe',
    regionId: 'hillcrest_heights',
    loreText: 'Luxury watch and cash envelope left on the backyard patio.',
    pos: { x: 182, y: SIDEWALK_HEIGHT, z: -188 },
    creditReward: 500,
  },
  {
    id: 'stash_ind_01',
    title: 'Redline Payroll Case',
    regionId: 'industrial_yards',
    loreText: 'Dante’s backup emergency briefcase stashed atop the yard container.',
    pos: { x: -228, y: 3.64, z: -185 },
    creditReward: 550,
  },
];

export function snapPointToOpenWorldGround(pt: Vec3Tuple, extraY = 0): Vec3Tuple {
  return { x: pt.x, y: getOpenWorldTerrainHeight(pt.x, pt.z) + extraY, z: pt.z };
}
