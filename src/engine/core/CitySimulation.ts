import * as THREE from 'three';
import {
  CITY_AVENUES_X,
  CITY_BENCHES,
  CITY_BUS_STOPS,
  CITY_INTERIORS,
  CITY_STREETS_Z,
  getOpenWorldTerrainHeight,
  getRegionAtPosition,
  POLICE_STATION_DISPATCH_POS,
} from '../data/campaignWorld';
import {
  animateCitizenRig,
  CitizenRig,
  createCitizenRig,
  disposeCitizenRig,
} from '../graphics/CitizenModels';
import { ActiveDoor, ActiveFuelPump, BuiltOpenWorld } from '../graphics/OpenWorldBuilder';
import { ActiveVehicle, createCityVehicleRig, updateVehicleSirenVisuals } from '../graphics/VehicleRig';
import { CollisionSystem } from '../physics/CollisionSystem';
import {
  CityNpcRole,
  CityVehicleKind,
  DialogueLine,
  OpenWorldRegionId,
  StorySpeakerId,
  Vec3Tuple,
  WantedHudState,
} from '../types';

export type PedestrianBehavior = 'stroll' | 'commute' | 'window_shop' | 'phone_talk' | 'bench_sit';

export interface CityNpc {
  id: string;
  name: string;
  role: CityNpcRole;
  speakerId: StorySpeakerId;
  interiorId?: string;
  rig: CitizenRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  alive: boolean;
  state: 'idle' | 'walk' | 'work' | 'hands_up' | 'aiming' | 'talking' | 'sit' | 'dead';
  speed: number;
  waypoints: { x: number; z: number }[];
  waypointIdx: number;
  behavior: PedestrianBehavior;
  currentNodeIdx: number;
  targetNodeIdx: number;
  ambientCooldown: number;
  waitTimer: number;
  panicTimer: number;
  fireCooldown: number;
  voicePitch: number;
  voiceRate: number;
  dialoguePool: string[];
  dialogueIndex: number;
}

interface SidewalkNode {
  x: number;
  z: number;
  neighbors: number[];
}

interface DispatchedCruiserMeta {
  officersInside: number;
  turnCooldown: number;
  targetYaw: number;
}

export interface CityCrimeCallbacks {
  onDialogue: (lines: DialogueLine[], interrupt?: boolean) => void;
  onAmbientChatter: (line: DialogueLine) => void;
  onPoliceShoot: (origin: Vec3Tuple, target: Vec3Tuple, damage: number, isSwat: boolean) => void;
  onPlayerBusted: (fineCash: number) => void;
  onWantedChanged: (stars: number, mode: WantedHudState['policeMode']) => void;
  onDoorSound: (opening: boolean) => void;
  onHonkSound: (isBus: boolean) => void;
  onSirenBlip: () => void;
  onBustTickSound: () => void;
  onFuelPumpExplode: (pos: THREE.Vector3) => void;
  onNpcKilled: (npc: CityNpc) => void;
}

const PED_NAMES = [
  'Maya Lin',
  'Carlos Vega',
  'Elena Petrova',
  'Marcus Cole',
  'Tessa Brooks',
  'Devon Ross',
  'Priya Sharma',
  'Gabe Morales',
  'Chloe Bennett',
  'Owen Harper',
  'Niko Kovac',
  'Sasha Kim',
  'Leo Vance',
  'Amber Hayes',
  'Jules Sterling',
  'Darius Grant',
  'Sofia Navarro',
  'Trevor Flynn',
  'Nora Vance',
  'Caleb Park',
];

const GENERAL_AMBIENT_LINES = [
  'Crazy prices at the pump lately. Almost makes walking worth it.',
  'Did you hear those sirens over on East Avenue ten minutes ago?',
  'Man, my shift at the tower ran late again. Just trying to catch the Metro 04 bus.',
  'New Veridia never really sleeps—always somebody hustling on Midtown Strip.',
  'Watch the crosswalks, those yellow cabs run yellow lights like they own the lane.',
  'Grabbed an espresso at Parkview earlier, best cup in downtown.',
  'Word is Veridia First Bank just moved extra cash into the main floor vault.',
  'Don’t mess with Ironworks after dark—Viktor sleeps behind the counter with a shotgun.',
];

const WANTED_AMBIENT_LINES = [
  'Whoa, NVPD is tearing up the avenue—get away from me!',
  'I didn’t see anything! Don’t pull me into your shootout!',
  'Look out, cops are rolling in from the Eastside Precinct!',
];

const DISTRICT_AMBIENT_LINES: Record<OpenWorldRegionId, string[]> = {
  harbor_docks: [
    'Containers keep rolling onto Pier 4 with no manifests. Foreman Lou looks nervous.',
    'Harbor breeze beats the smog downtown, even with Redline thugs sniffing around.',
  ],
  midtown_strip: [
    'Pulse Nightclub is bumping already. Roxie knows half the Syndicate by first name.',
    'Pawn shop down the block pays good cash if you’ve got unmarked goods.',
  ],
  downtown_core: [
    'Meridian Tower security is tight today—VIPs upstairs are sweating.',
    'Central Park’s the only quiet grass left between all these skyscrapers.',
  ],
  eastside_precinct: [
    'Stay sharp around here, NVPD cruisers roll right out of the precinct bay.',
    'People say Desk Sergeant Miller takes quiet cash if you need minor heat scrubbed.',
  ],
  hillcrest_heights: [
    'Don’t linger on Hillcrest lawns too long—homeowners dial 911 over a footprint.',
    'Arthur Donovan bragged about keeping a wall safe behind his living room TV.',
  ],
  industrial_yards: [
    'Tariq’s chop shop strips stolen rides in under twenty minutes.',
    'Redline Freight owns half these warehouses, watch your back.',
  ],
};

export class CitySimulation {
  private world: BuiltOpenWorld;
  private collision: CollisionSystem;
  private shadowsEnabled: boolean;
  private cb: CityCrimeCallbacks;

  public npcs: CityNpc[] = [];
  public policeUnits: CityNpc[] = [];
  public policeCruisers: ActiveVehicle[] = [];
  public trafficVehicles: ActiveVehicle[] = [];

  private sidewalkNodes: SidewalkNode[] = [];
  private cruiserMeta = new Map<ActiveVehicle, DispatchedCruiserMeta>();
  private busStopPauseTimers = new Map<ActiveVehicle, number>();

  // Wanted & Crowd timers
  public wantedStars = 0;
  public policeMode: WantedHudState['policeMode'] = 'none';
  public arrestProgress = 0;
  private searchTimer = 0;
  private searchDuration = 16;
  private sirenTimer = 0;
  private bustBeepTimer = 0;
  private panicCooldown = 0;
  private respawnCheckTimer = 0;
  private ambientChatterCooldown = 4.5;

  constructor(
    world: BuiltOpenWorld,
    collision: CollisionSystem,
    shadowsEnabled: boolean,
    callbacks: CityCrimeCallbacks,
  ) {
    this.world = world;
    this.collision = collision;
    this.shadowsEnabled = shadowsEnabled;
    this.cb = callbacks;

    this.buildSidewalkGraph();
    this.spawnInitialNpcs();
    this.spawnAutonomousTraffic();
    this.syncDoorColliders();
  }

  private buildSidewalkGraph(): void {
    // 4 outer corners around each street intersection (ax ± 10.2, sz ± 10.2)
    const nodes: SidewalkNode[] = [];
    for (const ax of CITY_AVENUES_X) {
      for (const sz of CITY_STREETS_Z) {
        for (const ox of [-10.2, 10.2]) {
          for (const oz of [-10.2, 10.2]) {
            const nx = ax + ox;
            const nz = sz + oz;
            if (nx < -265) continue;
            nodes.push({ x: nx, z: nz, neighbors: [] });
          }
        }
      }
    }
    // Central Park & Promenade walkway nodes
    const parkPts = [
      { x: -60, z: -32 },
      { x: -60, z: -88 },
      { x: -32, z: -60 },
      { x: -88, z: -60 },
    ];
    for (const p of parkPts) {
      nodes.push({ x: p.x, z: p.z, neighbors: [] });
    }

    // Connect sidewalk corner neighbors (along blocks ~99.6m or across crosswalks ~20.4m)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = Math.abs(nodes[i].x - nodes[j].x);
        const dz = Math.abs(nodes[i].z - nodes[j].z);
        const isAlignedX = dx < 1.0 && (Math.abs(dz - 20.4) < 1.5 || Math.abs(dz - 99.6) < 2.0);
        const isAlignedZ = dz < 1.0 && (Math.abs(dx - 20.4) < 1.5 || Math.abs(dx - 99.6) < 2.0);
        const isParkLink =
          (nodes[i].x > -115 && nodes[i].x < -5 && nodes[i].z > -115 && nodes[i].z < -5) &&
          (nodes[j].x > -115 && nodes[j].x < -5 && nodes[j].z > -115 && nodes[j].z < -5) &&
          Math.hypot(dx, dz) < 42;
        if (isAlignedX || isAlignedZ || isParkLink) {
          nodes[i].neighbors.push(j);
          nodes[j].neighbors.push(i);
        }
      }
    }
    this.sidewalkNodes = nodes;
  }

  private pickNextSidewalkNode(currentIdx: number, prevIdx: number): number {
    const node = this.sidewalkNodes[currentIdx];
    if (!node || node.neighbors.length === 0) return currentIdx;
    const candidates = node.neighbors.filter((n) => n !== prevIdx);
    const pool = candidates.length > 0 ? candidates : node.neighbors;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private getKeeperLines(kind: string): string[] {
    switch (kind) {
      case 'safehouse':
        return [
          'Hey, welcome back to the Harbor loft. Catch your breath, grab ammo, or rest up to scrub NVPD heat.',
          'If cops are tearing up the block, lay low here and I’ll wipe your plates clean.',
        ];
      case 'warehouse':
        return [
          'Keep your voice down—Pier 4 is packed with unmarked Syndicate crates. Check the back safe if you want trouble.',
          'Port authority skips this berth after midnight. That’s how we keep our cut.',
        ];
      case 'petrol_mart':
        return [
          'Welcome to Apex 24/7! Snacks, armor plates, or pay at the pump. Please don’t shoot near the gas tanks.',
          'Long shift tonight. Need bandages or energy drinks for a getaway?',
        ];
      case 'pawn_shop':
        return [
          'Veridia Pawn & Loan. Discount vests, loose ammo, zero questions asked.',
          'Watch your elbows by the display glass—this merchandise moves fast.',
        ];
      case 'gun_shop':
        return [
          'Ironworks Gun & Gear. Cash on the counter, no paperwork. Need a shotgun or heavy railgun?',
          'Every barrel in here is scrubbed clean. Stock up before you hit Downtown.',
        ];
      case 'club':
        return [
          'Welcome to Pulse Lounge. Grab a drink, soak up the bass, or buy some street info.',
          'Keep iron holstered inside the club—unless you plan on testing our bouncers.',
        ];
      case 'diner_fence':
        return [
          'Sit down, grab a coffee. You bring me heat or cash, we do business. Need supplies?',
          'Midtown’s hot tonight. Watch your back around Marcus Bell’s boys.',
        ];
      case 'cafe':
        return [
          'Fresh espresso and pastries at Parkview! Best pickup before a cross-town sprint.',
          'Half the Financial towers stop here every morning—people gossip loud.',
        ];
      case 'bank':
        return [
          'Welcome to Veridia First Commercial Bank. Vault access is strictly restricted—step back from the heavy door.',
          'Security cameras are wired straight to Eastside Precinct, so behave yourself.',
        ];
      case 'tower_lobby':
        return [
          'Welcome to Meridian Financial Tower. Executive floors require keycard clearance.',
          'ATM is right outside the glass doors if you need quick cash.',
        ];
      case 'precinct':
        return [
          'Eastside Precinct front desk. Keep hands visible—unless you’re here to pay a quiet bail fee.',
          'Units dispatch straight out of our side garage the moment a call comes over radio.',
        ];
      case 'chop_shop':
        return [
          'Redline Chop Shop! Heavy armor vests, frags, and hot car plates while the paint dries.',
          'Bring a beat-up ride near a petrol pump or grab gear right here.',
        ];
      default:
        return [
          'Who let you in here?! This is private property in Hillcrest—get out before I call NVPD!',
          'Stay away from my study wall safe! Police are two blocks over!',
        ];
    }
  }

  private spawnInitialNpcs(): void {
    // 1. Named Indoor NPCs inside all 14 Enterable Buildings
    for (let i = 0; i < CITY_INTERIORS.length; i++) {
      const inter = CITY_INTERIORS[i];
      if (!inter.keeperName || !inter.keeperPos) continue;
      const isContact = inter.kind === 'safehouse' || inter.kind === 'diner_fence' || inter.kind === 'chop_shop';
      const role: CityNpcRole =
        inter.kind === 'precinct'
          ? 'cop'
          : isContact
            ? 'contact'
            : inter.kind === 'suburban_house'
              ? 'homeowner'
              : 'clerk';
      const speakerId: StorySpeakerId =
        inter.kind === 'safehouse'
          ? 'nadia'
          : inter.kind === 'diner_fence'
            ? 'sal'
            : inter.kind === 'chop_shop'
              ? 'tariq'
              : inter.kind === 'precinct'
                ? 'police'
                : 'clerk';

      const rig = createCitizenRig(
        role,
        i + 7,
        this.shadowsEnabled,
        inter.kind === 'safehouse'
          ? 0x0284c7
          : inter.kind === 'diner_fence'
            ? 0xb45309
            : inter.kind === 'club'
              ? 0x7e22ce
              : undefined,
      );
      const pos = new THREE.Vector3(inter.keeperPos.x, inter.keeperPos.y, inter.keeperPos.z);
      rig.root.position.copy(pos);
      const faceYaw =
        inter.kind === 'petrol_mart' ||
        inter.kind === 'gun_shop' ||
        inter.kind === 'pawn_shop' ||
        inter.kind === 'club' ||
        inter.kind === 'cafe' ||
        inter.kind === 'bank'
          ? Math.PI
          : inter.kind === 'tower_lobby'
            ? -Math.PI / 2
            : 0;
      rig.root.rotation.y = faceYaw;
      this.world.root.add(rig.root);

      this.npcs.push({
        id: `npc_${inter.id}`,
        name: inter.keeperName,
        role,
        speakerId,
        interiorId: inter.id,
        rig,
        pos,
        yaw: faceYaw,
        hp: 110,
        alive: true,
        state:
          inter.kind === 'safehouse' || inter.kind === 'petrol_mart' || inter.kind === 'chop_shop'
            ? 'work'
            : 'idle',
        speed: 0,
        waypoints: [{ x: pos.x, z: pos.z }],
        waypointIdx: 0,
        behavior: 'window_shop',
        currentNodeIdx: 0,
        targetNodeIdx: 0,
        ambientCooldown: 12,
        waitTimer: 0,
        panicTimer: 0,
        fireCooldown: 0,
        voicePitch: speakerId === 'nadia' ? 1.05 : speakerId === 'sal' ? 0.92 : 1.0,
        voiceRate: 0.99,
        dialoguePool: this.getKeeperLines(inter.kind),
        dialogueIndex: 0,
      });
    }

    // 2. Procedural Crowd System: 38 Diverse Pedestrians Across Sidewalks & Park Benches
    const behaviors: PedestrianBehavior[] = ['stroll', 'commute', 'window_shop', 'phone_talk', 'bench_sit'];
    const totalPeds = 38;

    for (let i = 0; i < totalPeds; i++) {
      const behavior = i < CITY_BENCHES.length ? 'bench_sit' : behaviors[i % 4];
      const rig = createCitizenRig('civilian', i + 20, this.shadowsEnabled);
      let startX = 0;
      let startZ = 0;
      let startYaw = 0;
      let curNodeIdx = 0;
      let targetNodeIdx = 0;
      let state: CityNpc['state'] = 'walk';
      let speed = 1.9 + (i % 4) * 0.35;

      if (behavior === 'bench_sit') {
        const bn = CITY_BENCHES[i % CITY_BENCHES.length];
        startX = bn.x;
        startZ = bn.z;
        startYaw = bn.yaw;
        state = 'sit';
        speed = 0;
      } else if (this.sidewalkNodes.length > 0) {
        curNodeIdx = (i * 5 + 3) % this.sidewalkNodes.length;
        targetNodeIdx = this.pickNextSidewalkNode(curNodeIdx, curNodeIdx);
        const startNode = this.sidewalkNodes[curNodeIdx];
        const nextNode = this.sidewalkNodes[targetNodeIdx] ?? startNode;
        const frac = ((i * 37) % 100) / 100;
        startX = THREE.MathUtils.lerp(startNode.x, nextNode.x, frac);
        startZ = THREE.MathUtils.lerp(startNode.z, nextNode.z, frac);
        startYaw = Math.atan2(nextNode.x - startX, nextNode.z - startZ);
        if (behavior === 'commute') speed = 3.1 + (i % 3) * 0.28;
        if (behavior === 'phone_talk' && i % 3 === 0) {
          state = 'talking';
        }
      }

      const y = getOpenWorldTerrainHeight(startX, startZ);
      const pos = new THREE.Vector3(startX, y, startZ);
      rig.root.position.copy(pos);
      rig.root.rotation.y = startYaw;
      this.world.root.add(rig.root);

      const line1 = GENERAL_AMBIENT_LINES[i % GENERAL_AMBIENT_LINES.length];
      const line2 = GENERAL_AMBIENT_LINES[(i + 3) % GENERAL_AMBIENT_LINES.length];

      this.npcs.push({
        id: `ped_${i}`,
        name: PED_NAMES[i % PED_NAMES.length],
        role: 'civilian',
        speakerId: 'civilian',
        rig,
        pos,
        yaw: startYaw,
        hp: 65,
        alive: true,
        state,
        speed,
        waypoints: [],
        waypointIdx: 0,
        behavior,
        currentNodeIdx: curNodeIdx,
        targetNodeIdx,
        ambientCooldown: 4 + (i % 7) * 2,
        waitTimer: behavior === 'phone_talk' ? 3.5 : 0,
        panicTimer: 0,
        fireCooldown: 0,
        voicePitch: i % 2 === 0 ? 1.06 : 0.93,
        voiceRate: 0.97 + (i % 3) * 0.02,
        dialoguePool: [line1, line2],
        dialogueIndex: 0,
      });
    }
  }

  private spawnAutonomousTraffic(): void {
    const trafficDefs: {
      id: string;
      label: string;
      kind: CityVehicleKind;
      axis: 'x' | 'z';
      laneCoord: number;
      startPos: number;
      dir: 1 | -1;
      colorVariant?: number;
    }[] = [
      { id: 'traf_bus_04', label: 'Metro Transit Bus 04', kind: 'bus', axis: 'z', laneCoord: 3.5, startPos: -90, dir: 1 },
      { id: 'traf_bus_09', label: 'Metro Transit Bus 09', kind: 'bus', axis: 'z', laneCoord: -116.5, startPos: 140, dir: -1 },
      { id: 'traf_taxi_1', label: 'Veridia Yellow Cab', kind: 'taxi', axis: 'x', laneCoord: 123.5, startPos: -190, dir: 1 },
      { id: 'traf_taxi_2', label: 'Midtown Express Cab', kind: 'taxi', axis: 'x', laneCoord: -116.5, startPos: 120, dir: -1 },
      { id: 'traf_sedan_1', label: 'Civic Cruiser', kind: 'sedan', axis: 'x', laneCoord: 116.5, startPos: 150, dir: -1 },
      { id: 'traf_sedan_2', label: 'Harbor Commuter', kind: 'sedan', axis: 'z', laneCoord: -3.5, startPos: 75, dir: -1, colorVariant: 0x0f766e },
      { id: 'traf_sports_1', label: 'Cobalt Viper GT', kind: 'sports', axis: 'z', laneCoord: -123.5, startPos: 190, dir: -1, colorVariant: 0x2563eb },
      { id: 'traf_suv_1', label: 'Midtown SUV', kind: 'suv', axis: 'x', laneCoord: -3.5, startPos: 95, dir: -1 },
      { id: 'traf_cop_patrol1', label: 'NVPD Patrol Cruiser', kind: 'police', axis: 'z', laneCoord: 123.5, startPos: -150, dir: 1 },
      { id: 'traf_cop_patrol2', label: 'NVPD East Patrol', kind: 'police', axis: 'x', laneCoord: 3.5, startPos: 180, dir: -1 },
    ];

    for (const td of trafficDefs) {
      const x = td.axis === 'z' ? td.laneCoord : td.startPos;
      const z = td.axis === 'x' ? td.laneCoord : td.startPos;
      const yaw =
        td.axis === 'z'
          ? td.dir === 1
            ? Math.PI
            : 0
          : td.dir === 1
            ? -Math.PI / 2
            : Math.PI / 2;

      const veh = createCityVehicleRig(
        td.id,
        td.label,
        td.kind,
        x,
        z,
        yaw,
        this.shadowsEnabled,
        td.colorVariant,
      );
      veh.isTraffic = true;
      veh.hasDriver = true;
      veh.trafficAxis = td.axis;
      veh.trafficDir = td.dir;
      veh.laneCoord = td.laneCoord;
      veh.speed = td.kind === 'bus' ? 9.5 : 12.5;
      this.world.root.add(veh.root);
      this.world.vehicles.push(veh);
      this.trafficVehicles.push(veh);
    }
  }

  public syncDoorColliders(): void {
    const closed = this.world.doors.filter((d) => !d.isOpen).map((d) => d.closedCollider);
    this.collision.setDynamicBoxes(closed);
  }

  public toggleDoor(door: ActiveDoor): void {
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen
      ? door.def.closedYaw + door.def.openYawDelta
      : door.def.closedYaw;
    this.cb.onDoorSound(door.isOpen);
    this.syncDoorColliders();
  }

  public hijackVehicle(veh: ActiveVehicle): boolean {
    const wasOccupiedByAi = veh.hasDriver && !veh.occupied;
    veh.hasDriver = false;
    veh.isTraffic = false;
    if (veh.kind === 'police') {
      veh.sirenOn = false;
    }
    this.cruiserMeta.delete(veh);
    if (wasOccupiedByAi) {
      this.reportCrime(veh.kind === 'police' ? 'gunfire_cop' : 'carjack', veh.position);
      return true;
    }
    return false;
  }

  public talkToNpc(npc: CityNpc, playerPos: THREE.Vector3): void {
    if (!npc.alive) return;
    npc.yaw = Math.atan2(playerPos.x - npc.pos.x, playerPos.z - npc.pos.z);
    if (npc.state !== 'sit') {
      npc.state = 'talking';
    }
    npc.waitTimer = 5.5;

    const lineText = npc.dialoguePool[npc.dialogueIndex % npc.dialoguePool.length];
    npc.dialogueIndex++;

    this.cb.onDialogue(
      [
        {
          id: `talk_${npc.id}_${Date.now()}`,
          speakerId: npc.speakerId,
          speakerDisplayName: npc.name,
          text: lineText,
          durationSec: 4.5,
          speakerWorldPos: { x: npc.pos.x, y: npc.pos.y, z: npc.pos.z },
          voicePitchOverride: npc.voicePitch,
          voiceRateOverride: npc.voiceRate,
        },
      ],
      true,
    );
  }

  public alertGunfire(origin: THREE.Vector3): void {
    if (this.panicCooldown > 0) return;
    this.panicCooldown = 0.6;
    for (const npc of this.npcs) {
      if (!npc.alive || npc.role === 'cop' || npc.role === 'swat') continue;
      const dist = npc.pos.distanceTo(origin);
      if (dist < 30) {
        npc.panicTimer = 8.5;
        npc.waitTimer = 0;
        npc.state = npc.interiorId ? 'hands_up' : 'walk';
        npc.speed = npc.interiorId ? 0 : 4.9;
      }
    }
  }

  public damageFuelPump(pump: ActiveFuelPump, damage: number): boolean {
    if (pump.destroyed) return false;
    pump.hp -= damage;
    if (pump.hp <= 0) {
      pump.destroyed = true;
      pump.respawnTimer = 45;
      pump.group.visible = false;
      this.cb.onFuelPumpExplode(new THREE.Vector3(pump.def.x, pump.def.y + 1.0, pump.def.z));
      this.reportCrime('gunfire_cop', new THREE.Vector3(pump.def.x, pump.def.y, pump.def.z));
      return true;
    }
    return false;
  }

  public refuelVehicle(veh: ActiveVehicle): boolean {
    if (veh.fuel >= 0.98 && veh.hp >= 98) return false;
    veh.fuel = 1;
    veh.hp = 100;
    return true;
  }

  public damageNpc(npc: CityNpc, damage: number, attackerPos: THREE.Vector3): boolean {
    if (!npc.alive) return false;
    npc.hp -= damage;
    if (npc.role === 'cop' || npc.role === 'swat') {
      this.reportCrime('gunfire_cop', attackerPos);
    } else {
      this.reportCrime(npc.hp <= 0 ? 'murder' : 'assault', attackerPos);
    }

    if (npc.hp <= 0) {
      npc.alive = false;
      npc.state = 'dead';
      npc.speed = 0;
      this.cb.onNpcKilled(npc);
      return true;
    } else if (npc.role === 'civilian' || npc.role === 'clerk' || npc.role === 'homeowner') {
      npc.panicTimer = 10;
      npc.waitTimer = 0;
      npc.state = npc.interiorId ? 'hands_up' : 'walk';
      npc.speed = npc.interiorId ? 0 : 5.2;
    }
    return false;
  }

  public reportCrime(
    kind: 'carjack' | 'robbery' | 'trespass' | 'assault' | 'gunfire_cop' | 'murder',
    playerPos: THREE.Vector3,
  ): void {
    const prevStars = this.wantedStars;
    const prevMode = this.policeMode;

    if (kind === 'carjack' || kind === 'robbery' || kind === 'trespass') {
      if (this.wantedStars === 0) {
        this.wantedStars = 1;
        this.policeMode = 'arresting';
      } else if (kind === 'robbery') {
        this.wantedStars = Math.min(5, Math.max(this.wantedStars, 2));
        this.policeMode = 'lethal';
      }
    } else if (kind === 'assault' || kind === 'gunfire_cop' || kind === 'murder') {
      this.wantedStars = Math.min(5, Math.max(this.wantedStars + 1, 2));
      this.policeMode = 'lethal';
    }

    this.searchTimer = 14 + this.wantedStars * 2.5;
    this.searchDuration = this.searchTimer;

    if (this.wantedStars > prevStars || this.policeMode !== prevMode) {
      this.cb.onWantedChanged(this.wantedStars, this.policeMode);
      if (this.policeMode === 'arresting' && prevStars === 0) {
        this.cb.onDialogue(
          [
            {
              id: `nvpd_arrest_${Date.now()}`,
              speakerId: 'police',
              speakerDisplayName: 'NVPD DISPATCH',
              text: 'All units, suspect spotted! Eastside Precinct rolling a patrol cruiser—pull over and surrender!',
              durationSec: 4.5,
            },
          ],
          false,
        );
      } else if (this.policeMode === 'lethal' && prevMode !== 'lethal') {
        this.cb.onDialogue(
          [
            {
              id: `nvpd_lethal_${Date.now()}`,
              speakerId: 'police',
              speakerDisplayName: 'NVPD DISPATCH',
              text: 'Shots fired! Dispatching interceptor cruisers and tactical units from Eastside Precinct—lethal force authorized!',
              durationSec: 4.5,
              urgent: true,
            },
          ],
          false,
        );
      }
    }

    this.ensurePolicePresence(playerPos);
  }

  public clearWanted(): void {
    this.wantedStars = 0;
    this.policeMode = 'none';
    this.arrestProgress = 0;
    this.searchTimer = 0;

    for (const cop of this.policeUnits) {
      this.world.root.remove(cop.rig.root);
      disposeCitizenRig(cop.rig);
    }
    this.policeUnits = [];

    for (const pc of this.policeCruisers) {
      this.cruiserMeta.delete(pc);
      if (!pc.occupied) {
        pc.sirenOn = false;
        this.world.root.remove(pc.root);
        const idx = this.world.vehicles.indexOf(pc);
        if (idx >= 0) this.world.vehicles.splice(idx, 1);
      }
    }
    this.policeCruisers = [];
    this.cb.onWantedChanged(0, 'none');
  }

  private deployOfficersFromCruiser(cruiser: ActiveVehicle, count: number): void {
    const rightX = Math.cos(cruiser.yaw);
    const rightZ = -Math.sin(cruiser.yaw);
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const sx = cruiser.position.x + rightX * (2.25 * side);
      const sz = cruiser.position.z + rightZ * (2.25 * side);
      const isSwat = this.wantedStars >= 4 && i % 2 === 1;
      const role: CityNpcRole = isSwat ? 'swat' : 'cop';
      const rig = createCitizenRig(role, i + 50 + Math.floor(Math.random() * 10), this.shadowsEnabled);
      const spawnPos = new THREE.Vector3(sx, getOpenWorldTerrainHeight(sx, sz), sz);
      this.collision.resolveHorizontalMovement(spawnPos, 0.45, 1.8);
      rig.root.position.copy(spawnPos);
      this.world.root.add(rig.root);

      this.policeUnits.push({
        id: `cop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: isSwat ? 'NVPD Tactical SWAT' : 'NVPD Officer',
        role,
        speakerId: 'police',
        rig,
        pos: spawnPos,
        yaw: cruiser.yaw,
        hp: isSwat ? 150 : 95,
        alive: true,
        state: this.policeMode === 'lethal' ? 'aiming' : 'walk',
        speed: this.policeMode === 'arresting' ? 4.4 : 4.8,
        waypoints: [{ x: sx, z: sz }],
        waypointIdx: 0,
        behavior: 'commute',
        currentNodeIdx: 0,
        targetNodeIdx: 0,
        ambientCooldown: 99,
        waitTimer: 0,
        panicTimer: 0,
        fireCooldown: 0.7 + Math.random() * 0.6,
        voicePitch: 0.95,
        voiceRate: 1.02,
        dialoguePool: ['Stop resisting!', 'NVPD! Hands where I can see them!'],
        dialogueIndex: 0,
      });
    }
  }

  private pickRoadGridYawToward(pos: THREE.Vector3, curYaw: number, playerPos: THREE.Vector3): number {
    // Orthogonal headings along roads: 0 (-Z North), PI (+Z South), -PI/2 (+X East), PI/2 (-X West)
    const dx = playerPos.x - pos.x;
    const dz = playerPos.z - pos.z;

    // Snap yaw cleanly if at an intersection, otherwise stick to current road axis toward player
    const nearAx = CITY_AVENUES_X.some((ax) => Math.abs(pos.x - ax) < 4.5);
    const nearSz = CITY_STREETS_Z.some((sz) => Math.abs(pos.z - sz) < 4.5);

    if (nearAx && nearSz) {
      if (Math.abs(dx) > Math.abs(dz)) {
        return dx > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      return dz > 0 ? Math.PI : 0;
    }
    if (nearAx) {
      return dz > 0 ? Math.PI : 0;
    }
    if (nearSz) {
      return dx > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    return curYaw;
  }

  private ensurePolicePresence(playerPos: THREE.Vector3): void {
    // Zero instant pop-in cops! Always dispatch cruisers from Eastside Precinct or distant road intersections
    const desiredCruisers = Math.min(3, Math.max(1, Math.ceil(this.wantedStars / 1.5)));

    // 1. Divert nearby ambient patrol cruisers first (they are already physically on the road)
    for (let i = this.trafficVehicles.length - 1; i >= 0; i--) {
      if (this.policeCruisers.length >= desiredCruisers) break;
      const tv = this.trafficVehicles[i];
      if (tv.kind === 'police' && !tv.occupied && tv.hasDriver) {
        this.trafficVehicles.splice(i, 1);
        tv.isTraffic = false;
        tv.isPoliceUnit = true;
        tv.sirenOn = true;
        this.policeCruisers.push(tv);
        this.cruiserMeta.set(tv, {
          officersInside: 2,
          turnCooldown: 0.4,
          targetYaw: this.pickRoadGridYawToward(tv.position, tv.yaw, playerPos),
        });
      }
    }

    // 2. Dispatch additional cruisers directly from Eastside Police Precinct (or distant >140m road)
    while (this.policeCruisers.length < desiredCruisers) {
      const distFromPrecinct = Math.hypot(
        playerPos.x - POLICE_STATION_DISPATCH_POS.x,
        playerPos.z - POLICE_STATION_DISPATCH_POS.z,
      );

      let spawnX = POLICE_STATION_DISPATCH_POS.x;
      let spawnZ = POLICE_STATION_DISPATCH_POS.z;
      let spawnYaw = Math.PI / 2; // Driving west out onto Midtown St toward Ave East

      if (distFromPrecinct < 55) {
        // Player is right next to Eastside Precinct — dispatch reinforcement cruiser from distant road (>135m)
        const farCandidates: { x: number; z: number }[] = [
          { x: -120, z: -240 },
          { x: -240, z: 120 },
          { x: 0, z: -240 },
          { x: 240, z: -120 },
          { x: -120, z: 240 },
        ];
        farCandidates.sort(
          (a, b) =>
            Math.hypot(b.x - playerPos.x, b.z - playerPos.z) -
            Math.hypot(a.x - playerPos.x, a.z - playerPos.z),
        );
        const chosen = farCandidates[0];
        spawnX = chosen.x;
        spawnZ = chosen.z;
        spawnYaw = this.pickRoadGridYawToward(new THREE.Vector3(spawnX, 0, spawnZ), 0, playerPos);
      } else {
        // Stagger slightly along the precinct dispatch lane so multiple cruisers don't stack
        const stagger = this.policeCruisers.length * 8.5;
        spawnX += stagger;
      }

      const cruiser = createCityVehicleRig(
        `pursuit_cop_${Date.now()}_${this.policeCruisers.length}`,
        this.wantedStars >= 4 ? 'NVPD SWAT Interceptor' : 'NVPD Precinct Cruiser',
        'police',
        spawnX,
        spawnZ,
        spawnYaw,
        this.shadowsEnabled,
      );
      cruiser.sirenOn = true;
      cruiser.hasDriver = true;
      cruiser.isPoliceUnit = true;
      cruiser.speed = 18;
      this.world.root.add(cruiser.root);
      this.world.vehicles.push(cruiser);
      this.policeCruisers.push(cruiser);
      this.cruiserMeta.set(cruiser, {
        officersInside: 2,
        turnCooldown: 0.4,
        targetYaw: spawnYaw,
      });
    }
  }

  private pickContextualAmbientLine(playerPos: THREE.Vector3, playerWeaponArmed: boolean): string {
    if (this.wantedStars > 0) {
      return WANTED_AMBIENT_LINES[Math.floor(Math.random() * WANTED_AMBIENT_LINES.length)];
    }
    if (playerWeaponArmed && Math.random() < 0.48) {
      const armedPool = [
        'Whoa—easy with that firearm on the sidewalk!',
        'Hey, keep that barrel pointed down, I’m just heading home!',
      ];
      return armedPool[Math.floor(Math.random() * armedPool.length)];
    }
    const region = getRegionAtPosition(playerPos.x, playerPos.z);
    if (region && Math.random() < 0.58) {
      const pool = DISTRICT_AMBIENT_LINES[region.id];
      return pool[Math.floor(Math.random() * pool.length)];
    }
    return GENERAL_AMBIENT_LINES[Math.floor(Math.random() * GENERAL_AMBIENT_LINES.length)];
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerInVehicle: boolean,
    playerSpeedMps: number,
    activeSpeakerPos: Vec3Tuple | null,
    isVoiceSpeaking: boolean,
    playerWeaponArmed = false,
  ): void {
    if (this.panicCooldown > 0) this.panicCooldown -= dt;
    if (this.ambientChatterCooldown > 0) this.ambientChatterCooldown -= dt;

    // 1. Update Autonomous Traffic Vehicles (including Bus Stops)
    const nsGreen = Math.floor(elapsed / 8) % 2 === 0;
    for (const veh of this.trafficVehicles) {
      if (veh.occupied || !veh.isTraffic || !veh.hasDriver) continue;

      if (veh.kind === 'bus') {
        const curPause = this.busStopPauseTimers.get(veh) ?? 0;
        if (curPause > 0) {
          this.busStopPauseTimers.set(veh, curPause - dt);
          veh.speed = THREE.MathUtils.damp(veh.speed, 0, 6, dt);
          updateVehicleSirenVisuals(veh, elapsed);
          continue;
        }
        for (const bs of CITY_BUS_STOPS) {
          const dBus = Math.hypot(veh.position.x - bs.x, veh.position.z - bs.z);
          if (dBus < 6.2 && Math.abs(veh.speed) > 2.5 && !this.busStopPauseTimers.has(veh)) {
            this.busStopPauseTimers.set(veh, 2.4);
          } else if (dBus > 18 && this.busStopPauseTimers.has(veh)) {
            this.busStopPauseTimers.delete(veh);
          }
        }
      }

      const fwdX = -Math.sin(veh.yaw);
      const fwdZ = -Math.cos(veh.yaw);
      const distPlayer = Math.hypot(playerPos.x - veh.position.x, playerPos.z - veh.position.z);

      let redLightStop = false;
      if (veh.trafficAxis === 'z' && !nsGreen) {
        for (const sz of CITY_STREETS_Z) {
          const dAhead = (sz - veh.position.z) * veh.trafficDir;
          if (dAhead > 8.5 && dAhead < 19) redLightStop = true;
        }
      } else if (veh.trafficAxis === 'x' && nsGreen) {
        for (const ax of CITY_AVENUES_X) {
          const dAhead = (ax - veh.position.x) * veh.trafficDir;
          if (dAhead > 8.5 && dAhead < 19) redLightStop = true;
        }
      }

      let blockedAhead = false;
      if (distPlayer < 13) {
        const dot = (playerPos.x - veh.position.x) * fwdX + (playerPos.z - veh.position.z) * fwdZ;
        if (dot > 1.5) {
          blockedAhead = true;
          if (Math.random() < dt * 0.4) {
            this.cb.onHonkSound(veh.kind === 'bus');
          }
        }
      }
      if (!blockedAhead) {
        for (const other of this.world.vehicles) {
          if (other === veh) continue;
          const od = Math.hypot(other.position.x - veh.position.x, other.position.z - veh.position.z);
          if (od < 12) {
            const dot = (other.position.x - veh.position.x) * fwdX + (other.position.z - veh.position.z) * fwdZ;
            if (dot > 2.0) {
              blockedAhead = true;
              break;
            }
          }
        }
      }

      const targetSpd = redLightStop || blockedAhead ? 0 : veh.kind === 'bus' ? 10.5 : 13.5;
      veh.speed = THREE.MathUtils.damp(veh.speed, targetSpd, 4.5, dt);
      veh.position.x += fwdX * veh.speed * dt;
      veh.position.z += fwdZ * veh.speed * dt;
      veh.position.y = getOpenWorldTerrainHeight(veh.position.x, veh.position.z);

      if (veh.trafficAxis === 'z') {
        if (veh.position.z > 278 && veh.trafficDir === 1) veh.position.z = -278;
        if (veh.position.z < -278 && veh.trafficDir === -1) veh.position.z = 278;
      } else {
        if (veh.position.x > 268 && veh.trafficDir === 1) veh.position.x = -268;
        if (veh.position.x < -268 && veh.trafficDir === -1) veh.position.x = 268;
      }

      const spinDelta = (veh.speed / 0.42) * dt;
      for (let w = 0; w < veh.wheels.length; w++) {
        veh.wheels[w].rotation.x -= spinDelta;
      }
      updateVehicleSirenVisuals(veh, elapsed);
    }

    for (const v of this.world.vehicles) {
      if (v.kind === 'police' && !v.isTraffic) {
        updateVehicleSirenVisuals(v, elapsed);
      }
    }

    // 2. Procedural Crowd Pedestrians + Proximity Ambient Chatter + Named Indoor NPCs
    for (const npc of this.npcs) {
      if (!npc.alive) {
        animateCitizenRig(npc.rig, dt, elapsed, 0, 'dead', false);
        continue;
      }
      if (npc.ambientCooldown > 0) npc.ambientCooldown -= dt;

      let isNpcSpeaking = false;
      if (isVoiceSpeaking && activeSpeakerPos) {
        const sd = Math.hypot(npc.pos.x - activeSpeakerPos.x, npc.pos.z - activeSpeakerPos.z);
        if (sd < 3.5) {
          isNpcSpeaking = true;
          npc.yaw = Math.atan2(playerPos.x - npc.pos.x, playerPos.z - npc.pos.z);
        }
      }

      // Proximity-Triggered Ambient Pedestrian Dialogue (natural street chatter, no cutoffs)
      if (
        !npc.interiorId &&
        !playerInVehicle &&
        !isVoiceSpeaking &&
        !activeSpeakerPos &&
        this.ambientChatterCooldown <= 0 &&
        npc.ambientCooldown <= 0 &&
        npc.panicTimer <= 0 &&
        npc.state !== 'hands_up'
      ) {
        const dPlayer = Math.hypot(npc.pos.x - playerPos.x, npc.pos.z - playerPos.z);
        if (dPlayer < 5.0) {
          this.ambientChatterCooldown = 8.5;
          npc.ambientCooldown = 28;
          if (npc.state !== 'sit') {
            npc.state = 'talking';
            npc.waitTimer = 3.2;
          }
          npc.yaw = Math.atan2(playerPos.x - npc.pos.x, playerPos.z - npc.pos.z);
          const chatter = this.pickContextualAmbientLine(playerPos, playerWeaponArmed);
          this.cb.onAmbientChatter({
            id: `amb_${npc.id}_${Date.now()}`,
            speakerId: 'civilian',
            speakerDisplayName: npc.name,
            text: chatter,
            durationSec: 4.0,
            speakerWorldPos: { x: npc.pos.x, y: npc.pos.y, z: npc.pos.z },
            voicePitchOverride: npc.voicePitch,
            voiceRateOverride: npc.voiceRate,
          });
        }
      }

      if (npc.waitTimer > 0) {
        npc.waitTimer -= dt;
        if (npc.waitTimer <= 0 && !npc.interiorId && npc.behavior !== 'bench_sit') {
          npc.state = 'walk';
        }
      } else if (npc.panicTimer > 0) {
        npc.panicTimer -= dt;
        if (!npc.interiorId) {
          const awayX = npc.pos.x - playerPos.x;
          const awayZ = npc.pos.z - playerPos.z;
          const len = Math.max(0.01, Math.hypot(awayX, awayZ));
          npc.yaw = Math.atan2(awayX, awayZ);
          npc.pos.x += (awayX / len) * 5.1 * dt;
          npc.pos.z += (awayZ / len) * 5.1 * dt;
          this.collision.resolveHorizontalMovement(npc.pos, 0.4, 1.75, 0.5);
          npc.pos.y = getOpenWorldTerrainHeight(npc.pos.x, npc.pos.z);
        }
        if (npc.panicTimer <= 0) {
          npc.state = npc.interiorId ? 'idle' : npc.behavior === 'bench_sit' ? 'sit' : 'walk';
          npc.speed = npc.interiorId || npc.behavior === 'bench_sit' ? 0 : npc.behavior === 'commute' ? 3.1 : 2.1;
        }
      } else if (!npc.interiorId && npc.behavior !== 'bench_sit' && this.sidewalkNodes.length > 0) {
        const targetNode = this.sidewalkNodes[npc.targetNodeIdx];
        if (targetNode) {
          const dx = targetNode.x - npc.pos.x;
          const dz = targetNode.z - npc.pos.z;
          const d = Math.hypot(dx, dz);

          if (d < 1.2) {
            const prevIdx = npc.currentNodeIdx;
            npc.currentNodeIdx = npc.targetNodeIdx;
            npc.targetNodeIdx = this.pickNextSidewalkNode(npc.currentNodeIdx, prevIdx);

            // Pause randomly for window-shopping / checking phone / waiting at crosswalk
            const nextNode = this.sidewalkNodes[npc.targetNodeIdx];
            const crossingX = nextNode && Math.abs(nextNode.x - targetNode.x) > 16 && Math.abs(nextNode.x - targetNode.x) < 26;
            const crossingZ = nextNode && Math.abs(nextNode.z - targetNode.z) > 16 && Math.abs(nextNode.z - targetNode.z) < 26;

            if ((crossingX && nsGreen) || (crossingZ && !nsGreen)) {
              npc.state = 'idle';
              npc.waitTimer = 1.8;
            } else if (npc.behavior === 'window_shop' && Math.random() < 0.45) {
              npc.state = 'work';
              npc.waitTimer = 2.5 + Math.random() * 2.5;
            } else if (npc.behavior === 'phone_talk' && Math.random() < 0.45) {
              npc.state = 'talking';
              npc.waitTimer = 2.2 + Math.random() * 2.8;
            } else if (Math.random() < 0.16) {
              npc.state = 'idle';
              npc.waitTimer = 1.6 + Math.random() * 2.0;
            }
          } else {
            npc.yaw = Math.atan2(dx, dz);
            npc.pos.x += (dx / d) * npc.speed * dt;
            npc.pos.z += (dz / d) * npc.speed * dt;
            this.collision.resolveHorizontalMovement(npc.pos, 0.38, 1.75, 0.5);
            npc.pos.y = getOpenWorldTerrainHeight(npc.pos.x, npc.pos.z);
          }
        }
      }

      npc.rig.root.position.copy(npc.pos);
      npc.rig.root.rotation.y = npc.yaw;
      animateCitizenRig(
        npc.rig,
        dt,
        elapsed,
        npc.waitTimer > 0 || npc.interiorId || npc.state === 'sit' ? 0 : npc.speed,
        npc.state,
        isNpcSpeaking,
      );
    }

    // 3. Road-Navigating Police Cruisers & Dismounting Officers
    if (this.wantedStars > 0) {
      let nearestCopDist = Infinity;

      for (const pc of this.policeCruisers) {
        if (pc.occupied || !pc.hasDriver) continue;
        const meta = this.cruiserMeta.get(pc) ?? { officersInside: 0, turnCooldown: 0, targetYaw: pc.yaw };
        if (meta.turnCooldown > 0) meta.turnCooldown -= dt;

        const dx = playerPos.x - pc.position.x;
        const dz = playerPos.z - pc.position.z;
        const d = Math.hypot(dx, dz);
        if (d < nearestCopDist) nearestCopDist = d;

        // Navigate orthogonal street grid toward player until close, then turn onto player approach & dismount!
        if (d > 28) {
          if (meta.turnCooldown <= 0) {
            const desiredRoadYaw = this.pickRoadGridYawToward(pc.position, meta.targetYaw, playerPos);
            const diff = Math.abs(Math.atan2(Math.sin(desiredRoadYaw - meta.targetYaw), Math.cos(desiredRoadYaw - meta.targetYaw)));
            if (diff > 0.3) {
              meta.targetYaw = desiredRoadYaw;
              meta.turnCooldown = 2.6;
            }
          }
        } else {
          meta.targetYaw = Math.atan2(-dx, -dz);
        }
        this.cruiserMeta.set(pc, meta);

        const yawDiff = Math.atan2(Math.sin(meta.targetYaw - pc.yaw), Math.cos(meta.targetYaw - pc.yaw));
        pc.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, yawDiff));

        const stopDist = meta.officersInside > 0 ? 19 : 16;
        const targetSpd = d > stopDist ? (this.wantedStars >= 3 ? 23 : 20) : 0;
        pc.speed = THREE.MathUtils.damp(pc.speed, targetSpd, 4.5, dt);
        const fwdX = -Math.sin(pc.yaw);
        const fwdZ = -Math.cos(pc.yaw);
        const prevX = pc.position.x;
        const prevZ = pc.position.z;
        pc.position.x += fwdX * pc.speed * dt;
        pc.position.z += fwdZ * pc.speed * dt;
        this.collision.resolveHorizontalMovement(pc.position, 1.55, 1.85, 0.45);
        pc.position.y = getOpenWorldTerrainHeight(pc.position.x, pc.position.z);
        pc.root.rotation.y = pc.yaw;

        // Physically dismount NVPD officers out of cruiser doors when close to suspect!
        const moved = Math.hypot(pc.position.x - prevX, pc.position.z - prevZ);
        if (meta.officersInside > 0 && (d <= 22 || (d < 34 && moved < 0.03 && pc.speed < 2))) {
          const toDeploy = meta.officersInside;
          meta.officersInside = 0;
          this.cruiserMeta.set(pc, meta);
          this.deployOfficersFromCruiser(pc, toDeploy);
        }

        for (let w = 0; w < pc.wheels.length; w++) {
          pc.wheels[w].rotation.x -= (pc.speed / 0.4) * dt;
        }
        updateVehicleSirenVisuals(pc, elapsed);
      }

      // On-foot Police Officers (deployed from cruisers)
      let closeArrestCop = false;
      for (const cop of this.policeUnits) {
        if (!cop.alive) {
          animateCitizenRig(cop.rig, dt, elapsed, 0, 'dead', false);
          continue;
        }
        const dx = playerPos.x - cop.pos.x;
        const dz = playerPos.z - cop.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < nearestCopDist) nearestCopDist = dist;
        cop.yaw = Math.atan2(dx, dz);

        const desiredDist = this.policeMode === 'arresting' ? 2.2 : 16;
        if (dist > desiredDist) {
          const moveSpd = this.policeMode === 'arresting' ? 4.6 : 4.8;
          cop.pos.x += (dx / dist) * moveSpd * dt;
          cop.pos.z += (dz / dist) * moveSpd * dt;
          this.collision.resolveHorizontalMovement(cop.pos, 0.42, 1.8, 0.5);
          cop.pos.y = getOpenWorldTerrainHeight(cop.pos.x, cop.pos.z);
          cop.state = this.policeMode === 'lethal' && dist < 34 ? 'aiming' : 'walk';
          cop.speed = moveSpd;
        } else {
          cop.speed = 0;
          cop.state = this.policeMode === 'lethal' ? 'aiming' : 'idle';
        }

        if (this.policeMode === 'arresting' && dist < 3.6 && (!playerInVehicle || playerSpeedMps < 3.5)) {
          closeArrestCop = true;
        }

        if (this.policeMode === 'lethal' && dist < 44) {
          cop.fireCooldown -= dt;
          if (cop.fireCooldown <= 0) {
            cop.fireCooldown = cop.role === 'swat' ? 0.55 : 0.95;
            const origin: Vec3Tuple = { x: cop.pos.x, y: cop.pos.y + 1.45, z: cop.pos.z };
            const target: Vec3Tuple = {
              x: playerPos.x + (Math.random() - 0.5) * 1.1,
              y: playerPos.y + 1.25 + (Math.random() - 0.5) * 0.4,
              z: playerPos.z + (Math.random() - 0.5) * 1.1,
            };
            if (
              this.collision.hasLineOfSight(
                new THREE.Vector3(origin.x, origin.y, origin.z),
                new THREE.Vector3(target.x, target.y, target.z),
              )
            ) {
              this.cb.onPoliceShoot(origin, target, cop.role === 'swat' ? 11 : 7, cop.role === 'swat');
            }
          }
        }

        cop.rig.root.position.copy(cop.pos);
        cop.rig.root.rotation.y = cop.yaw;
        animateCitizenRig(cop.rig, dt, elapsed, cop.speed, cop.state, false);
      }

      if (this.policeMode === 'arresting') {
        if (closeArrestCop) {
          this.arrestProgress = Math.min(1, this.arrestProgress + dt / 3.4);
          this.bustBeepTimer -= dt;
          if (this.bustBeepTimer <= 0) {
            this.bustBeepTimer = 0.6;
            this.cb.onBustTickSound();
          }
          if (this.arrestProgress >= 1) {
            const fine = 250;
            this.clearWanted();
            this.cb.onPlayerBusted(fine);
            return;
          }
        } else {
          this.arrestProgress = Math.max(0, this.arrestProgress - dt * 0.45);
        }
      } else {
        this.arrestProgress = 0;
      }

      this.sirenTimer -= dt;
      if (this.sirenTimer <= 0 && nearestCopDist < 85) {
        this.sirenTimer = this.policeMode === 'lethal' ? 1.5 : 2.8;
        this.cb.onSirenBlip();
      }

      if (nearestCopDist > 72) {
        this.searchTimer -= dt;
        if (this.policeMode !== 'searching') {
          this.policeMode = 'searching';
          this.cb.onWantedChanged(this.wantedStars, 'searching');
        }
        if (this.searchTimer <= 0) {
          this.clearWanted();
          this.cb.onDialogue(
            [
              {
                id: `escaped_${Date.now()}`,
                speakerId: 'nadia',
                text: 'Scanners went quiet—cops lost your tail. Keep your head down for a minute.',
                durationSec: 3.5,
              },
            ],
            false,
          );
        }
      } else {
        const expectedMode = this.wantedStars >= 2 ? 'lethal' : 'arresting';
        if (this.policeMode === 'searching') {
          this.policeMode = expectedMode;
          this.cb.onWantedChanged(this.wantedStars, expectedMode);
        }
        this.searchTimer = this.searchDuration;
      }

      this.respawnCheckTimer -= dt;
      if (this.respawnCheckTimer <= 0) {
        this.respawnCheckTimer = 5.5;
        const aliveOfficers = this.policeUnits.filter((c) => c.alive).length;
        const cruisersWithOfficers = this.policeCruisers.filter(
          (pc) => (this.cruiserMeta.get(pc)?.officersInside ?? 0) > 0,
        ).length;
        if (aliveOfficers < 2 && cruisersWithOfficers === 0) {
          this.ensurePolicePresence(playerPos);
        }
      }
    }
  }

  public getWantedHudState(): WantedHudState {
    return {
      stars: this.wantedStars,
      policeMode: this.policeMode,
      arrestProgress: this.arrestProgress,
      searchTimerRatio:
        this.searchDuration > 0 ? Math.max(0, Math.min(1, this.searchTimer / this.searchDuration)) : 0,
    };
  }

  public dispose(): void {
    for (const n of this.npcs) {
      disposeCitizenRig(n.rig);
    }
    for (const c of this.policeUnits) {
      disposeCitizenRig(c.rig);
    }
    this.npcs = [];
    this.policeUnits = [];
    this.cruiserMeta.clear();
    this.busStopPauseTimers.clear();
  }
}
