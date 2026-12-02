import * as THREE from 'three';
import {
  getWar20RoadCenterX,
  getWar20TerrainHeight,
  WAR20_BLUE_FOB,
  WAR20_BOT_ROSTER,
  WAR20_CLASS_SPECS,
  WAR20_PLAYABLE_HALF,
  WAR20_RED_FOB,
  WAR20_SECTORS,
} from '../data/war20Map';
import { CollisionSystem } from '../physics/CollisionSystem';
import {
  DifficultyConfig,
  War20ClassId,
  War20SectorId,
  War20SectorStatus,
  War20SquadOrder,
  WeaponId,
} from '../types';

export type War20Team = 'blue' | 'red';

export interface War20Bot {
  id: number;
  team: War20Team;
  callsign: string;
  classId: War20ClassId;
  weaponId: WeaponId;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  burstRemaining: number;
  burstTimer: number;
  strafeDir: number;
  strafeTimer: number;
  laneX: number;
  targetPos: THREE.Vector3;
  repathTimer: number;
  losClear: boolean;
  targetBotId: number | null; // -1 means player target
  hitFlash: number;
  walkPhase: number;
}

export interface War20ShotEvent {
  origin: THREE.Vector3;
  targetPoint: THREE.Vector3;
  weaponId: WeaponId;
  team: War20Team;
}

export interface War20KillEvent {
  killerName: string;
  killerTeam: War20Team;
  victimName: string;
  victimTeam: War20Team;
  weaponId: WeaponId;
  isHeadshot: boolean;
}

export interface War20SectorCaptureEvent {
  sectorId: War20SectorId;
  sectorName: string;
  newOwner: 'blue' | 'red';
  playerContributed: boolean;
}

export interface War20UpdateResult {
  shots: War20ShotEvent[];
  kills: War20KillEvent[];
  sectorCaptures: War20SectorCaptureEvent[];
  playerDamage: number;
  playerDamageFromPos: THREE.Vector3 | null;
  blueAliveCount: number;
  redAliveCount: number;
}

const BLUE_NAMES = [
  'SPECTRE-01', 'HAWKEYE-02', 'LONGBOW-03', 'NOMAD-04',
  'BREACHER-05', 'HAMMER-06', 'IRON-07', 'ANVIL-08',
  'RANGER-09', 'FALCON-10', 'BRAVO-11', 'DELTA-12',
  'WARDEN-13', 'SHIELD-14', 'DART-15', 'BLADE-16',
  'RAZOR-17', 'VIPER-18', 'TITAN-19',
];

const RED_NAMES = [
  'KESTREL-R1', 'SHADE-R2', 'ORION-R3', 'GHOST-R4',
  'MAULER-R5', 'CRUSHER-R6', 'SPIKE-R7', 'FANG-R8',
  'VANDAL-R9', 'SCORCH-R10', 'JACKAL-R11', 'APEX-R12',
  'BANSHEE-R13', 'TALON-R14', 'STRIKER-R15', 'WRAITH-R16',
  'HYDRA-R17', 'COBALT-R18', 'JUGGER-R19', 'WARD-R20',
];

export class War20Controller {
  private scene: THREE.Scene;
  private collision: CollisionSystem;
  private difficulty: DifficultyConfig;

  public bots: War20Bot[] = [];
  public blueTickets = 60;
  public redTickets = 60;
  public blueKills = 0;
  public redKills = 0;
  public squadOrder: War20SquadOrder = 'advance';
  public sectors: War20SectorStatus[] = WAR20_SECTORS.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    owner: 'neutral',
    progress: 0,
    x: s.x,
    z: s.z,
  }));
  private ticketBleedAccumulator = 0;

  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];
  private blueBodyMat!: THREE.MeshStandardMaterial;
  private redBodyMat!: THREE.MeshStandardMaterial;
  private darkGearMat!: THREE.MeshStandardMaterial;
  private visorBlueMat!: THREE.MeshStandardMaterial;
  private visorRedMat!: THREE.MeshStandardMaterial;
  private gunMat!: THREE.MeshStandardMaterial;
  private flashMat!: THREE.MeshStandardMaterial;

  private torsoGeo!: THREE.BoxGeometry;
  private headGeo!: THREE.BoxGeometry;
  private visorGeo!: THREE.BoxGeometry;
  private legGeo!: THREE.BoxGeometry;
  private pauldronGeo!: THREE.BoxGeometry;
  private rifleGeo!: THREE.BoxGeometry;
  private sniperBarrelGeo!: THREE.BoxGeometry;
  private scopeGeo!: THREE.CylinderGeometry;

  private frameTick = 0;
  private _rayOrigin = new THREE.Vector3();
  private _rayDir = new THREE.Vector3();

  constructor(scene: THREE.Scene, collision: CollisionSystem, difficulty: DifficultyConfig) {
    this.scene = scene;
    this.collision = collision;
    this.difficulty = difficulty;
    this.initSharedAssets();
    this.spawnArmies();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.sharedMats.push(m);
    return m;
  }

  private initSharedAssets(): void {
    this.blueBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.25 }),
    );
    this.redBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.25 }),
    );
    this.darkGearMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.3 }),
    );
    this.visorBlueMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.1,
      }),
    );
    this.visorRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf87171,
        emissive: 0xef4444,
        emissiveIntensity: 1.1,
      }),
    );
    this.gunMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 }),
    );
    this.flashMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 2.0,
      }),
    );

    this.torsoGeo = this.trackGeo(new THREE.BoxGeometry(0.64, 0.82, 0.36));
    this.headGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.42, 0.4));
    this.visorGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.08));
    this.legGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.68, 0.26));
    this.pauldronGeo = this.trackGeo(new THREE.BoxGeometry(0.92, 0.24, 0.44));
    this.rifleGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.82));
    this.sniperBarrelGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.1, 1.38));
    this.scopeGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8));
  }

  private buildBotMesh(team: War20Team, classId: War20ClassId): THREE.Group {
    const g = new THREE.Group();
    const bodyMat = team === 'blue' ? this.blueBodyMat : this.redBodyMat;
    const visorMat = team === 'blue' ? this.visorBlueMat : this.visorRedMat;

    const legL = new THREE.Mesh(this.legGeo, this.darkGearMat);
    legL.position.set(-0.16, 0.34, 0);
    legL.name = 'legL';
    const legR = new THREE.Mesh(this.legGeo, this.darkGearMat);
    legR.position.set(0.16, 0.34, 0);
    legR.name = 'legR';

    const torso = new THREE.Mesh(this.torsoGeo, bodyMat);
    torso.position.set(0, 1.08, 0);
    torso.name = 'torso';

    const head = new THREE.Mesh(this.headGeo, this.darkGearMat);
    head.position.set(0, 1.72, 0);
    const visor = new THREE.Mesh(this.visorGeo, visorMat);
    visor.position.set(0, 1.73, 0.21);

    g.add(legL, legR, torso, head, visor);

    if (classId === 'heavy' || classId === 'shotgunner') {
      const armor = new THREE.Mesh(this.pauldronGeo, bodyMat);
      armor.position.set(0, 1.38, 0);
      if (classId === 'heavy') {
        armor.scale.set(1.18, 1.2, 1.15);
      }
      g.add(armor);
    }

    if (classId === 'sniper') {
      const gun = new THREE.Mesh(this.sniperBarrelGeo, this.gunMat);
      gun.position.set(0.28, 1.18, 0.48);
      const scope = new THREE.Mesh(this.scopeGeo, this.darkGearMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0.28, 1.3, 0.32);
      g.add(gun, scope);
    } else {
      const gun = new THREE.Mesh(this.rifleGeo, this.gunMat);
      gun.position.set(0.28, 1.16, 0.32);
      if (classId === 'smg') gun.scale.set(0.85, 0.85, 0.65);
      g.add(gun);
    }

    return g;
  }

  private getSpawnPoint(team: War20Team, index: number, classId: War20ClassId): THREE.Vector3 {
    const fob = team === 'blue' ? WAR20_BLUE_FOB : WAR20_RED_FOB;
    const spreadX = ((index % 7) - 3) * 7.5;
    const spreadZ = (Math.floor(index / 7) - 1) * 7.0;
    let x = fob.x + spreadX;
    let z = fob.z + (team === 'blue' ? -10 + spreadZ : 10 + spreadZ);
    // Start snipers slightly closer to flank ridges on match start
    if (classId === 'sniper' && index < 4) {
      x = (index % 2 === 0 ? -1 : 1) * (42 + index * 12);
      z = team === 'blue' ? fob.z - 22 : fob.z + 22;
    }
    const y = getWar20TerrainHeight(x, z);
    return new THREE.Vector3(x, y, z);
  }

  private computeTacticalDestination(
    team: War20Team,
    classId: War20ClassId,
    laneIndex: number,
  ): THREE.Vector3 {
    const dir = team === 'blue' ? -1 : 1; // Blue advances -Z, Red advances +Z
    let x = 0;
    let z = 0;
    const maxCoord = WAR20_PLAYABLE_HALF - 22;

    // 45% chance non-snipers rally toward contested or hostile Tactical Sectors (A/B/C)
    if (classId !== 'sniper' && Math.random() < 0.45) {
      const targetSectors = this.sectors.filter((s) => s.owner !== team);
      const chosen =
        targetSectors.length > 0
          ? targetSectors[laneIndex % targetSectors.length]
          : this.sectors[laneIndex % this.sectors.length];
      x = chosen.x + (Math.random() - 0.5) * 26;
      z = chosen.z + (Math.random() - 0.5) * 26;
    } else if (classId === 'sniper') {
      const onWest = laneIndex % 2 === 0;
      x = (onWest ? -198 : 198) + (Math.random() - 0.5) * 28;
      z = (onWest ? -25 : 25) + dir * (35 + Math.random() * 52);
    } else if (classId === 'smg') {
      const side = laneIndex % 2 === 0 ? -1 : 1;
      x = side * (90 + Math.random() * 75);
      z = (Math.random() - 0.5) * 180;
    } else if (classId === 'shotgunner') {
      x = (Math.random() - 0.5) * 44;
      z = (Math.random() - 0.5) * 70;
    } else {
      z = (Math.random() - 0.5) * 140;
      x = getWar20RoadCenterX(z) + (Math.random() - 0.5) * 54;
    }
    x = THREE.MathUtils.clamp(x, -maxCoord, maxCoord);
    z = THREE.MathUtils.clamp(z, -maxCoord, maxCoord);
    return new THREE.Vector3(x, getWar20TerrainHeight(x, z), z);
  }

  private spawnArmies(): void {
    // 19 Blue Allies (skipping index 0 sniper? No, spawn slots 1..19 of 20-roster; Player = #20)
    for (let i = 0; i < 19; i++) {
      const classId = WAR20_BOT_ROSTER[i];
      const spec = WAR20_CLASS_SPECS[classId];
      const pos = this.getSpawnPoint('blue', i, classId);
      const mesh = this.buildBotMesh('blue', classId);
      mesh.position.copy(pos);
      this.scene.add(mesh);

      this.bots.push({
        id: i + 1,
        team: 'blue',
        callsign: BLUE_NAMES[i] ?? `ALLY-${i + 1}`,
        classId,
        weaponId: spec.weaponId,
        mesh,
        pos,
        vel: new THREE.Vector3(),
        yaw: Math.PI,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        alive: true,
        respawnTimer: 0,
        fireCooldown: 0.4 + Math.random() * 0.9,
        burstRemaining: 0,
        burstTimer: 0,
        strafeDir: i % 2 === 0 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 2,
        laneX: ((i % 5) - 2) * 35,
        targetPos: this.computeTacticalDestination('blue', classId, i),
        repathTimer: 2 + Math.random() * 4,
        losClear: false,
        targetBotId: null,
        hitFlash: 0,
        walkPhase: Math.random() * 6,
      });
    }

    // 20 Red Enemies
    for (let i = 0; i < 20; i++) {
      const classId = WAR20_BOT_ROSTER[i];
      const spec = WAR20_CLASS_SPECS[classId];
      const maxHp = Math.round(spec.maxHp * this.difficulty.enemyHpMultiplier);
      const pos = this.getSpawnPoint('red', i, classId);
      const mesh = this.buildBotMesh('red', classId);
      mesh.position.copy(pos);
      this.scene.add(mesh);

      this.bots.push({
        id: 100 + i + 1,
        team: 'red',
        callsign: RED_NAMES[i] ?? `RED-${i + 1}`,
        classId,
        weaponId: spec.weaponId,
        mesh,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnTimer: 0,
        fireCooldown: 0.4 + Math.random() * 0.9,
        burstRemaining: 0,
        burstTimer: 0,
        strafeDir: i % 2 === 0 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 2,
        laneX: ((i % 5) - 2) * 35,
        targetPos: this.computeTacticalDestination('red', classId, i),
        repathTimer: 2 + Math.random() * 4,
        losClear: false,
        targetBotId: null,
        hitFlash: 0,
        walkPhase: Math.random() * 6,
      });
    }
  }

  public isMatchOver(): { over: boolean; winner: War20Team | null } {
    if (this.redTickets <= 0) {
      const anyRedAlive = this.bots.some((b) => b.team === 'red' && b.alive);
      if (!anyRedAlive) return { over: true, winner: 'blue' };
    }
    if (this.blueTickets <= 0) {
      return { over: true, winner: 'red' };
    }
    return { over: false, winner: null };
  }

  public damageBot(
    bot: War20Bot,
    amount: number,
    isHeadshot: boolean,
    killerName: string,
    killerTeam: War20Team,
    weaponId: WeaponId,
  ): War20KillEvent | null {
    if (!bot.alive) return null;
    bot.hp -= amount;
    bot.hitFlash = 0.1;

    if (bot.hp <= 0) {
      bot.hp = 0;
      bot.alive = false;
      bot.mesh.visible = false;
      bot.respawnTimer = 4.5;

      if (bot.team === 'red') {
        this.redTickets = Math.max(0, this.redTickets - 1);
        this.blueKills++;
      } else {
        this.blueTickets = Math.max(0, this.blueTickets - 1);
        this.redKills++;
      }

      return {
        killerName,
        killerTeam,
        victimName: bot.callsign,
        victimTeam: bot.team,
        weaponId,
        isHeadshot,
      };
    }
    return null;
  }

  public damageBotsInRadius(
    center: THREE.Vector3,
    radius: number,
    baseDamage: number,
    targetTeam: War20Team,
    killerName: string,
    killerTeam: War20Team,
  ): War20KillEvent[] {
    const kills: War20KillEvent[] = [];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.team !== targetTeam) continue;
      const dist = b.pos.distanceTo(center);
      if (dist <= radius) {
        const dmg = baseDamage * Math.max(0.25, 1 - dist / radius);
        const k = this.damageBot(b, dmg, false, killerName, killerTeam, 'carbine');
        if (k) kills.push(k);
      }
    }
    return kills;
  }

  private hasLineOfSight(fromX: number, fromY: number, fromZ: number, toX: number, toY: number, toZ: number): boolean {
    this._rayOrigin.set(fromX, fromY, fromZ);
    this._rayDir.set(toX - fromX, toY - fromY, toZ - fromZ);
    const dist = this._rayDir.length();
    if (dist < 0.8) return true;
    this._rayDir.divideScalar(dist);
    const hit = this.collision.raycastWorld(this._rayOrigin, this._rayDir, dist - 0.65);
    return hit === null;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    playerCallsign: string,
    playerSuppressed = false,
  ): War20UpdateResult {
    this.frameTick++;
    const shots: War20ShotEvent[] = [];
    const kills: War20KillEvent[] = [];
    const sectorCaptures: War20SectorCaptureEvent[] = [];
    let playerDamage = 0;
    let playerDamageFromPos: THREE.Vector3 | null = null;
    let blueAliveCount = playerAlive ? 1 : 0;
    let redAliveCount = 0;

    // 1. Update 3 Capturable Tactical Sectors (Alpha / Bravo / Charlie)
    let blueOwnedSectors = 0;
    let redOwnedSectors = 0;
    for (let sIdx = 0; sIdx < WAR20_SECTORS.length; sIdx++) {
      const sDef = WAR20_SECTORS[sIdx];
      const sState = this.sectors[sIdx];
      let blueInside = 0;
      let redInside = 0;
      let playerInside = false;

      if (playerAlive) {
        const pd = Math.hypot(playerPos.x - sDef.x, playerPos.z - sDef.z);
        if (pd <= sDef.radius) {
          blueInside += 2; // Player counts double for crisp capture responsiveness
          playerInside = true;
        }
      }

      for (let bIdx = 0; bIdx < this.bots.length; bIdx++) {
        const b = this.bots[bIdx];
        if (!b.alive) continue;
        if (Math.hypot(b.pos.x - sDef.x, b.pos.z - sDef.z) <= sDef.radius) {
          if (b.team === 'blue') blueInside++;
          else redInside++;
        }
      }

      const diff = blueInside - redInside;
      if (diff !== 0) {
        const prevOwner = sState.owner;
        const rate = Math.min(3.5, Math.abs(diff)) * 12.5;
        sState.progress = THREE.MathUtils.clamp(
          sState.progress + Math.sign(diff) * rate * dt,
          -100,
          100,
        );
        if (sState.progress >= 99.5) sState.owner = 'blue';
        else if (sState.progress <= -99.5) sState.owner = 'red';
        else if (Math.abs(sState.progress) < 25) sState.owner = 'neutral';

        if (sState.owner !== prevOwner && (sState.owner === 'blue' || sState.owner === 'red')) {
          sectorCaptures.push({
            sectorId: sState.id,
            sectorName: sState.name,
            newOwner: sState.owner,
            playerContributed: playerInside && sState.owner === 'blue',
          });
        }
      }

      if (sState.owner === 'blue') blueOwnedSectors++;
      else if (sState.owner === 'red') redOwnedSectors++;
    }

    // Majority sector control bleeds enemy tickets steadily
    if (blueOwnedSectors > redOwnedSectors) {
      this.ticketBleedAccumulator += dt * (blueOwnedSectors - redOwnedSectors) * 0.28;
      if (this.ticketBleedAccumulator >= 1) {
        const drop = Math.floor(this.ticketBleedAccumulator);
        this.ticketBleedAccumulator -= drop;
        this.redTickets = Math.max(0, this.redTickets - drop);
      }
    } else if (redOwnedSectors > blueOwnedSectors) {
      this.ticketBleedAccumulator += dt * (redOwnedSectors - blueOwnedSectors) * 0.24;
      if (this.ticketBleedAccumulator >= 1) {
        const drop = Math.floor(this.ticketBleedAccumulator);
        this.ticketBleedAccumulator -= drop;
        this.blueTickets = Math.max(0, this.blueTickets - drop);
      }
    }

    // 2. Update All 39 AI Soldiers
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const spec = WAR20_CLASS_SPECS[bot.classId];

      if (!bot.alive) {
        const teamTickets = bot.team === 'blue' ? this.blueTickets : this.redTickets;
        if (teamTickets > 0) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.alive = true;
            bot.hp = bot.maxHp;
            bot.pos.copy(this.getSpawnPoint(bot.team, i % 20, bot.classId));
            bot.targetPos.copy(this.computeTacticalDestination(bot.team, bot.classId, i));
            bot.mesh.position.copy(bot.pos);
            bot.mesh.visible = true;
          }
        }
        continue;
      }

      if (bot.team === 'blue') blueAliveCount++;
      else redAliveCount++;

      if (bot.hitFlash > 0) {
        bot.hitFlash = Math.max(0, bot.hitFlash - dt);
      }

      // Find nearest enemy target (suppressed player reduces Red AI detection radius)
      let bestDistSq = spec.range * spec.range * 1.35;
      let bestTargetPos: THREE.Vector3 | null = null;
      let bestTargetBot: War20Bot | null = null;
      let targetingPlayer = false;

      if (bot.team === 'red' && playerAlive) {
        const dSq = bot.pos.distanceToSquared(playerPos);
        const stealthMaxDist = playerSuppressed ? Math.min(spec.range, 62) : spec.range * 1.15;
        if (dSq < bestDistSq && dSq <= stealthMaxDist * stealthMaxDist) {
          bestDistSq = dSq;
          bestTargetPos = playerPos;
          targetingPlayer = true;
        }
      }

      for (let j = 0; j < this.bots.length; j++) {
        const other = this.bots[j];
        if (!other.alive || other.team === bot.team) continue;
        const dSq = bot.pos.distanceToSquared(other.pos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestTargetPos = other.pos;
          bestTargetBot = other;
          targetingPlayer = false;
        }
      }

      const distToEnemy = bestTargetPos ? Math.sqrt(bestDistSq) : 999;

      // Staggered raycast LOS check every 4 ticks per bot
      if ((i + this.frameTick) % 4 === 0) {
        if (bestTargetPos && distToEnemy <= spec.range) {
          const aimY = bestTargetPos.y + 1.25;
          bot.losClear = this.hasLineOfSight(
            bot.pos.x,
            bot.pos.y + 1.45,
            bot.pos.z,
            bestTargetPos.x,
            aimY,
            bestTargetPos.z,
          );
        } else {
          bot.losClear = false;
        }
      }

      // Steering & Movement + Squad Command behavior
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeDir *= -1;
        bot.strafeTimer = 1.2 + Math.random() * 1.8;
      }

      bot.repathTimer -= dt;
      if (bot.repathTimer <= 0 || bot.pos.distanceTo(bot.targetPos) < 8) {
        if (bot.team === 'blue' && this.squadOrder === 'follow' && playerAlive && i % 3 !== 0) {
          const ang = (i * 1.25) % (Math.PI * 2);
          const rx = THREE.MathUtils.clamp(playerPos.x + Math.cos(ang) * 16, -345, 345);
          const rz = THREE.MathUtils.clamp(playerPos.z + Math.sin(ang) * 16, -345, 345);
          bot.targetPos.set(rx, getWar20TerrainHeight(rx, rz), rz);
        } else if (bot.team === 'blue' && this.squadOrder === 'hold') {
          const sec = this.sectors[i % this.sectors.length];
          const rx = THREE.MathUtils.clamp(sec.x + ((i % 5) - 2) * 5, -345, 345);
          const rz = THREE.MathUtils.clamp(sec.z + (((i >> 1) % 3) - 1) * 5, -345, 345);
          bot.targetPos.set(rx, getWar20TerrainHeight(rx, rz), rz);
        } else {
          bot.targetPos.copy(this.computeTacticalDestination(bot.team, bot.classId, i));
        }
        bot.repathTimer = 3.5 + Math.random() * 3.5;
      }

      let moveDirX = 0;
      let moveDirZ = 0;

      if (bestTargetPos && bot.losClear) {
        const dx = bestTargetPos.x - bot.pos.x;
        const dz = bestTargetPos.z - bot.pos.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const nx = dx / len;
        const nz = dz / len;
        bot.yaw = Math.atan2(nx, nz);

        if (distToEnemy > spec.preferredMax) {
          moveDirX += nx;
          moveDirZ += nz;
        } else if (distToEnemy < spec.preferredMin) {
          moveDirX -= nx * 0.85;
          moveDirZ -= nz * 0.85;
        }
        // Tactical combat strafe
        moveDirX += -nz * bot.strafeDir * 0.65;
        moveDirZ += nx * bot.strafeDir * 0.65;
      } else {
        const goal = bestTargetPos && distToEnemy < 120 ? bestTargetPos : bot.targetPos;
        const dx = goal.x - bot.pos.x;
        const dz = goal.z - bot.pos.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        moveDirX = dx / len;
        moveDirZ = dz / len;
        bot.yaw = Math.atan2(moveDirX, moveDirZ);
      }

      const mLen = Math.hypot(moveDirX, moveDirZ);
      if (mLen > 0.05) {
        const speed = spec.moveSpeed * (bot.team === 'red' ? this.difficulty.enemySpeedMultiplier : 1);
        bot.pos.x += (moveDirX / mLen) * speed * dt;
        bot.pos.z += (moveDirZ / mLen) * speed * dt;
        bot.walkPhase += dt * speed * 1.9;
      }

      // Hard zero-clip enforcement: mountain slope repulsion + bunkers/trees/boulders + terrain floor clamp
      this.collision.resolveHorizontalMovement(bot.pos, 0.5, 1.85, 0.65);
      const terrainY = getWar20TerrainHeight(bot.pos.x, bot.pos.z);
      const walkableY = this.collision.getGroundHeightAt(bot.pos.x, bot.pos.z, bot.pos.y, 0.72);
      bot.pos.y = Math.max(terrainY, walkableY);

      bot.mesh.position.copy(bot.pos);
      bot.mesh.rotation.y = bot.yaw;

      // Simple leg walk cycle
      const swing = mLen > 0.05 ? Math.sin(bot.walkPhase) * 0.35 : 0;
      const legL = bot.mesh.getObjectByName('legL');
      const legR = bot.mesh.getObjectByName('legR');
      const torso = bot.mesh.getObjectByName('torso') as THREE.Mesh | undefined;
      if (legL) legL.rotation.x = swing;
      if (legR) legR.rotation.x = -swing;
      if (torso) {
        torso.material =
          bot.hitFlash > 0
            ? this.flashMat
            : bot.team === 'blue'
              ? this.blueBodyMat
              : this.redBodyMat;
      }

      // Combat Firing
      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;
      if (bot.burstTimer > 0) bot.burstTimer -= dt;

      if (bestTargetPos && bot.losClear && distToEnemy <= spec.range) {
        if (bot.fireCooldown <= 0 && bot.burstRemaining <= 0) {
          bot.burstRemaining = spec.burstCount;
          bot.burstTimer = 0;
          bot.fireCooldown = spec.fireCooldown * (0.85 + Math.random() * 0.35);
        }
      } else {
        bot.burstRemaining = 0;
      }

      if (bot.burstRemaining > 0 && bot.burstTimer <= 0 && bestTargetPos) {
        bot.burstRemaining--;
        bot.burstTimer = spec.burstInterval;

        const origin = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.38, bot.pos.z);
        const aimEnd = new THREE.Vector3(
          bestTargetPos.x + (Math.random() - 0.5) * 1.1,
          bestTargetPos.y + 1.15 + (Math.random() - 0.5) * 0.45,
          bestTargetPos.z + (Math.random() - 0.5) * 1.1,
        );
        shots.push({
          origin,
          targetPoint: aimEnd,
          weaponId: bot.weaponId,
          team: bot.team,
        });

        const distFactor = 1 - Math.min(0.65, distToEnemy / (spec.range * 1.25));
        const accMult = bot.team === 'red' ? this.difficulty.enemyAccuracyMultiplier : 0.72;
        const hitChance = Math.max(0.14, spec.accuracy * distFactor * accMult);

        if (Math.random() < hitChance) {
          const dmgMult = bot.team === 'red' ? this.difficulty.enemyDamageMultiplier : 1;
          const dmg = spec.damage * dmgMult;
          if (targetingPlayer) {
            playerDamage += dmg * 0.65;
            playerDamageFromPos = bot.pos.clone();
          } else if (bestTargetBot && bestTargetBot.alive) {
            const isHead = Math.random() < (bot.classId === 'sniper' ? 0.32 : 0.12);
            const finalDmg = isHead ? dmg * 1.75 : dmg;
            const k = this.damageBot(
              bestTargetBot,
              finalDmg,
              isHead,
              bot.callsign,
              bot.team,
              bot.weaponId,
            );
            if (k) kills.push(k);
          }
        }
      }
    }

    // 3. Soft Soldier-to-Soldier Separation + Re-clamp Terrain (prevents crowding & pushing into mountains)
    for (let i = 0; i < this.bots.length; i++) {
      const a = this.bots[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.bots.length; j++) {
        const b = this.bots[j];
        if (!b.alive) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < 1.15 * 1.15) {
          const d = Math.sqrt(dSq);
          const push = (1.15 - d) * 0.35;
          const nx = dx / d;
          const nz = dz / d;
          a.pos.x -= nx * push;
          a.pos.z -= nz * push;
          b.pos.x += nx * push;
          b.pos.z += nz * push;
        }
      }
      this.collision.resolveHorizontalMovement(a.pos, 0.5, 1.85, 0.65);
      a.pos.y = Math.max(a.pos.y, getWar20TerrainHeight(a.pos.x, a.pos.z));
      a.mesh.position.copy(a.pos);
    }

    void playerCallsign;

    return {
      shots,
      kills,
      sectorCaptures,
      playerDamage,
      playerDamageFromPos,
      blueAliveCount,
      redAliveCount,
    };
  }

  public dispose(): void {
    for (const bot of this.bots) {
      this.scene.remove(bot.mesh);
    }
    this.bots = [];
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
    this.sharedGeos = [];
    this.sharedMats = [];
  }
}
