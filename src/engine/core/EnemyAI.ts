import * as THREE from 'three';
import { ENEMY_ARCHETYPES } from '../data/enemies';
import { EnemyModelFactory, EnemyModelRig } from '../graphics/EnemyModels';
import { CollisionSystem } from '../physics/CollisionSystem';
import { DifficultyConfig, EnemyAIState, EnemyArchetype, EnemyTypeId } from '../types';

export interface EnemyEntity {
  id: number;
  typeId: EnemyTypeId;
  archetype: EnemyArchetype;
  rig: EnemyModelRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  state: EnemyAIState;
  stateTimer: number;
  fireCooldownTimer: number;
  burstRemaining: number;
  burstIntervalTimer: number;
  telegraphTimer: number;
  telegraphNotified: boolean;
  hitFlashTimer: number;
  empSlowTimer: number;
  fireRecoilTimer: number;
  deathTimer: number;
  deathTiltSign: number;
  strafeSign: number;
  flankTimer: number;
  cachedHasLos: boolean;
  sniperLaserLine?: THREE.Line;
}

export interface EnemyShotRequest {
  enemy: EnemyEntity;
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  colorHex: number;
  isHeavy: boolean;
  gravity?: number;
  splashRadius?: number;
}

export class EnemyManager {
  public enemies: EnemyEntity[] = [];
  private nextId = 1;
  private scene: THREE.Scene;
  private modelFactory: EnemyModelFactory;
  private collision: CollisionSystem;
  private difficulty: DifficultyConfig;

  private _toPlayer = new THREE.Vector3();
  private _losOrigin = new THREE.Vector3();
  private _losTarget = new THREE.Vector3();
  private _muzzleWorld = new THREE.Vector3();
  private _shootDir = new THREE.Vector3();
  private _sepVec = new THREE.Vector3();
  private frameCounter = 0;

  constructor(
    scene: THREE.Scene,
    modelFactory: EnemyModelFactory,
    collision: CollisionSystem,
    difficulty: DifficultyConfig,
  ) {
    this.scene = scene;
    this.modelFactory = modelFactory;
    this.collision = collision;
    this.difficulty = difficulty;
  }

  public spawnEnemy(typeId: EnemyTypeId, x: number, y: number, z: number): EnemyEntity {
    const archetype = ENEMY_ARCHETYPES[typeId];
    const rig = this.modelFactory.createEnemyRig(typeId);
    const groundY = archetype.isFlying ? 0 : this.collision.getGroundHeightAt(x, z, y + 0.5, 1.5);

    const pos = new THREE.Vector3(x, groundY, z);
    if (archetype.isFlying) {
      this.collision.resolveFlyingMovement(
        pos,
        archetype.hoverAltitude,
        archetype.colliderRadius,
        archetype.colliderHeight * 0.5,
      );
    } else {
      this.collision.resolveHorizontalMovement(
        pos,
        archetype.colliderRadius,
        archetype.colliderHeight,
        0.75,
      );
    }
    rig.root.position.copy(pos);
    this.scene.add(rig.root);

    const maxHp = Math.round(archetype.maxHp * this.difficulty.enemyHpMultiplier);
    const maxShield = Math.round(archetype.maxShield * this.difficulty.enemyHpMultiplier);

    let sniperLaserLine: THREE.Line | undefined;
    if (typeId === 'sniper') {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 1),
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.75,
      });
      sniperLaserLine = new THREE.Line(geo, mat);
      sniperLaserLine.visible = false;
      sniperLaserLine.frustumCulled = false;
      this.scene.add(sniperLaserLine);
    }

    const entity: EnemyEntity = {
      id: this.nextId++,
      typeId,
      archetype,
      rig,
      position: pos,
      velocity: new THREE.Vector3(),
      yaw: 0,
      hp: maxHp,
      maxHp,
      shield: maxShield,
      maxShield,
      state: 'alert',
      stateTimer: 0,
      fireCooldownTimer: 0.7 + Math.random() * 0.9,
      burstRemaining: 0,
      burstIntervalTimer: 0,
      telegraphTimer: 0,
      telegraphNotified: false,
      hitFlashTimer: 0,
      empSlowTimer: 0,
      fireRecoilTimer: 0,
      deathTimer: 0,
      deathTiltSign: Math.random() < 0.5 ? -1 : 1,
      strafeSign: Math.random() < 0.5 ? -1 : 1,
      flankTimer: 1.5 + Math.random() * 2.5,
      cachedHasLos: false,
      sniperLaserLine,
    };

    this.enemies.push(entity);
    return entity;
  }

  public getLivingCount(): number {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].state !== 'dead') count++;
    }
    return count;
  }

  public getActiveBoss(): EnemyEntity | null {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.archetype.isBoss && e.state !== 'dead') return e;
    }
    return null;
  }

  public applyEmpSlow(enemy: EnemyEntity, duration: number): void {
    if (enemy.state === 'dead') return;
    enemy.empSlowTimer = Math.max(enemy.empSlowTimer, duration);
    if (enemy.telegraphTimer > 0) {
      enemy.telegraphTimer = 0;
      enemy.telegraphNotified = false;
      if (enemy.sniperLaserLine) enemy.sniperLaserLine.visible = false;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerEyePos: THREE.Vector3,
    onShoot: (shot: EnemyShotRequest) => void,
    onTelegraph?: (distance: number) => void,
  ): void {
    this.frameCounter++;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      }
      if (e.empSlowTimer > 0) {
        e.empSlowTimer = Math.max(0, e.empSlowTimer - dt);
      }
      if (e.fireRecoilTimer > 0) {
        e.fireRecoilTimer = Math.max(0, e.fireRecoilTimer - dt);
      }

      if (e.state === 'dead') {
        e.deathTimer += dt;
        if (e.sniperLaserLine) {
          e.sniperLaserLine.visible = false;
        }
        this.modelFactory.animateRig(
          e.rig,
          e.typeId,
          dt,
          elapsed,
          0,
          e.hitFlashTimer,
          0,
          0,
          true,
          e.deathTimer,
          e.deathTiltSign,
        );
        if (e.deathTimer > 2.2) {
          this.removeEnemyAt(i);
        }
        continue;
      }

      const spec = e.archetype;
      // Smoothly ramp EMP slow factor back to 1.0 as timer expires
      const empBlend = Math.min(1, e.empSlowTimer / 0.35);
      const empSpeedMult = THREE.MathUtils.lerp(1.0, 0.45, empBlend);

      this._toPlayer.subVectors(playerPos, e.position);
      const horizDist = Math.hypot(this._toPlayer.x, this._toPlayer.z);
      const targetYaw = Math.atan2(this._toPlayer.x, this._toPlayer.z);

      const rawYawDiff = targetYaw - e.yaw;
      const yawDiff = Number.isFinite(rawYawDiff)
        ? Math.atan2(Math.sin(rawYawDiff), Math.cos(rawYawDiff))
        : 0;
      const turnRate = (spec.hasFrontalShield ? 4.5 : 8.0) * empSpeedMult;
      e.yaw += yawDiff * (1 - Math.exp(-turnRate * dt));
      if (!Number.isFinite(e.yaw)) e.yaw = 0;
      e.rig.root.rotation.y = e.yaw;

      if (horizDist > spec.detectionRange) {
        e.cachedHasLos = false;
      } else if ((e.id + this.frameCounter) % 3 === 0 || e.telegraphTimer > 0) {
        const eyeOffset = spec.isFlying ? spec.hoverAltitude : spec.headHeightOffset;
        this._losOrigin.set(e.position.x, e.position.y + eyeOffset, e.position.z);
        this._losTarget.copy(playerEyePos);
        e.cachedHasLos = this.collision.hasLineOfSight(this._losOrigin, this._losTarget);
      }
      const hasLos = e.cachedHasLos;

      e.flankTimer -= dt;
      if (e.flankTimer <= 0) {
        e.strafeSign *= -1;
        e.flankTimer =
          spec.id === 'interceptor' || spec.id === 'stalker'
            ? 0.85 + Math.random() * 1.15
            : 1.6 + Math.random() * 2.2;
      }

      if (hasLos) {
        if (spec.id === 'breacher' || spec.id === 'stalker') {
          e.state = 'charge';
        } else if (horizDist < spec.preferredRangeMin * 0.85 && (spec.id === 'sniper' || spec.id === 'artillery')) {
          e.state = 'retreat';
        } else {
          e.state = 'engage';
        }
      } else {
        e.state = 'flank';
      }

      const invDist = horizDist > 0.001 ? 1 / horizDist : 0;
      const fwdX = this._toPlayer.x * invDist;
      const fwdZ = this._toPlayer.z * invDist;
      const rightX = -fwdZ;
      const rightZ = fwdX;

      const speedMult = this.difficulty.enemySpeedMultiplier * empSpeedMult;
      let moveForward = 0;
      let moveStrafe = 0;

      if (e.state === 'charge') {
        moveForward = horizDist > spec.preferredRangeMin ? spec.moveSpeed * speedMult : 0;
        moveStrafe = e.strafeSign * spec.strafeSpeed * 0.45 * speedMult;
      } else if (e.state === 'retreat') {
        moveForward = -spec.moveSpeed * 0.85 * speedMult;
        moveStrafe = e.strafeSign * spec.strafeSpeed * speedMult;
      } else if (e.state === 'engage') {
        if (horizDist > spec.preferredRangeMax) {
          moveForward = spec.moveSpeed * 0.85 * speedMult;
        } else if (horizDist < spec.preferredRangeMin) {
          moveForward = -spec.moveSpeed * 0.5 * speedMult;
        }
        if (e.telegraphTimer > 0) {
          moveForward = 0;
          moveStrafe = 0;
        } else {
          moveStrafe = e.strafeSign * spec.strafeSpeed * speedMult;
        }
      } else {
        moveForward = spec.moveSpeed * 0.92 * speedMult;
        moveStrafe = e.strafeSign * spec.strafeSpeed * 0.75 * speedMult;
      }

      let vx = fwdX * moveForward + rightX * moveStrafe;
      let vz = fwdZ * moveForward + rightZ * moveStrafe;

      this._sepVec.set(0, 0, 0);
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        if (other.state === 'dead') continue;
        const dx = e.position.x - other.position.x;
        const dz = e.position.z - other.position.z;
        const minSep = spec.colliderRadius + other.archetype.colliderRadius + 0.5;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) / minSep) * 5.0;
          this._sepVec.x += (dx / d) * push;
          this._sepVec.z += (dz / d) * push;
        }
      }

      vx += this._sepVec.x;
      vz += this._sepVec.z;

      e.position.x += vx * dt;
      e.position.z += vz * dt;

      if (!spec.isFlying) {
        this.collision.resolveHorizontalMovement(
          e.position,
          spec.colliderRadius,
          spec.colliderHeight,
          0.75,
        );
        const targetGround = this.collision.getGroundHeightAt(
          e.position.x,
          e.position.z,
          e.position.y + 0.5,
          0.85,
        );
        e.position.y = THREE.MathUtils.damp(e.position.y, targetGround, 14, dt);
      } else {
        const hitObstacle = this.collision.resolveFlyingMovement(
          e.position,
          spec.hoverAltitude,
          spec.colliderRadius,
          spec.colliderHeight * 0.5,
        );
        if (hitObstacle && e.flankTimer > 0.45) {
          e.strafeSign *= -1;
          e.flankTimer = 0.65 + Math.random() * 0.8;
        }
      }

      e.rig.root.position.copy(e.position);

      const currentSpeed = Math.hypot(vx, vz);
      const telegraphRatio =
        e.telegraphTimer > 0 && spec.telegraphDuration > 0
          ? THREE.MathUtils.clamp(1 - e.telegraphTimer / spec.telegraphDuration, 0.05, 1)
          : 0;
      this.modelFactory.animateRig(
        e.rig,
        e.typeId,
        dt,
        elapsed + e.id * 0.7,
        currentSpeed,
        e.hitFlashTimer,
        e.empSlowTimer,
        e.fireRecoilTimer,
        false,
        0,
        e.deathTiltSign,
        {
          telegraphRatio,
          strafeVel: moveStrafe,
          isCharging: e.state === 'charge',
        },
      );

      this.updateCombat(
        e,
        dt * (e.empSlowTimer > 0 ? 0.52 : 1.0),
        hasLos,
        horizDist,
        playerEyePos,
        onShoot,
        onTelegraph,
      );
    }
  }

  private updateCombat(
    e: EnemyEntity,
    dt: number,
    hasLos: boolean,
    distToPlayer: number,
    playerEyePos: THREE.Vector3,
    onShoot: (shot: EnemyShotRequest) => void,
    onTelegraph?: (distance: number) => void,
  ): void {
    const spec = e.archetype;

    if (!hasLos) {
      e.telegraphTimer = 0;
      e.telegraphNotified = false;
      e.burstRemaining = 0;
      if (e.sniperLaserLine) e.sniperLaserLine.visible = false;
      e.fireCooldownTimer = Math.max(0.35, e.fireCooldownTimer - dt * 0.5);
      return;
    }

    if (e.burstRemaining > 0) {
      e.burstIntervalTimer -= dt;
      if (e.burstIntervalTimer <= 0) {
        e.burstRemaining--;
        e.burstIntervalTimer = spec.burstInterval;
        e.fireRecoilTimer = 0.16;
        this.emitShot(e, playerEyePos, onShoot);
      }
      if (e.sniperLaserLine) e.sniperLaserLine.visible = false;
      return;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.sniperLaserLine) {
        e.rig.muzzlePoint.getWorldPosition(this._muzzleWorld);
        const posAttr = e.sniperLaserLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, this._muzzleWorld.x, this._muzzleWorld.y, this._muzzleWorld.z);
        posAttr.setXYZ(1, playerEyePos.x, playerEyePos.y - 0.12, playerEyePos.z);
        posAttr.needsUpdate = true;
        e.sniperLaserLine.visible = true;
      }
      if (e.telegraphTimer <= 0) {
        if (e.sniperLaserLine) e.sniperLaserLine.visible = false;
        e.burstRemaining = spec.burstCount;
        e.burstIntervalTimer = 0;
        e.fireCooldownTimer = spec.fireCooldown * (0.85 + Math.random() * 0.3);
        e.telegraphNotified = false;
      }
      return;
    }

    e.fireCooldownTimer -= dt;
    if (e.fireCooldownTimer <= 0 && distToPlayer <= spec.detectionRange) {
      if (spec.telegraphDuration > 0) {
        e.telegraphTimer = spec.telegraphDuration;
        if (!e.telegraphNotified && spec.id === 'sniper') {
          e.telegraphNotified = true;
          onTelegraph?.(distToPlayer);
        }
      } else {
        e.burstRemaining = spec.burstCount;
        e.burstIntervalTimer = 0;
        e.fireCooldownTimer = spec.fireCooldown * (0.85 + Math.random() * 0.3);
      }
    }
  }

  private emitShot(
    e: EnemyEntity,
    playerEyePos: THREE.Vector3,
    onShoot: (shot: EnemyShotRequest) => void,
  ): void {
    const spec = e.archetype;
    e.rig.muzzlePoint.getWorldPosition(this._muzzleWorld);
    const spread = spec.spreadAngle / Math.max(0.6, this.difficulty.enemyAccuracyMultiplier);

    if (spec.lobbedProjectile) {
      const gravity = 18;
      const dx = playerEyePos.x - this._muzzleWorld.x;
      const dy = playerEyePos.y - 0.6 - this._muzzleWorld.y;
      const dz = playerEyePos.z - this._muzzleWorld.z;
      const horiz = Math.max(2, Math.hypot(dx, dz));
      const flightTime = Math.max(0.35, horiz / Math.max(12, spec.projectileSpeed));
      const vx = dx / flightTime + (Math.random() - 0.5) * spread * 18;
      const vz = dz / flightTime + (Math.random() - 0.5) * spread * 18;
      const vy = (dy + 0.5 * gravity * flightTime * flightTime) / flightTime;
      this._shootDir.set(vx, vy, vz);
      const launchSpeed = this._shootDir.length();
      this._shootDir.normalize();

      onShoot({
        enemy: e,
        origin: this._muzzleWorld.clone(),
        direction: this._shootDir.clone(),
        speed: launchSpeed,
        damage: Math.round(spec.projectileDamage * this.difficulty.enemyDamageMultiplier),
        colorHex: spec.visorColor,
        isHeavy: true,
        gravity,
        splashRadius: 3.6,
      });
      return;
    }

    this._shootDir.set(
      playerEyePos.x - this._muzzleWorld.x,
      playerEyePos.y - 0.25 - this._muzzleWorld.y,
      playerEyePos.z - this._muzzleWorld.z,
    );
    this._shootDir.normalize();

    this._shootDir.x += (Math.random() - 0.5) * spread;
    this._shootDir.y += (Math.random() - 0.5) * spread * 0.7;
    this._shootDir.z += (Math.random() - 0.5) * spread;
    this._shootDir.normalize();

    onShoot({
      enemy: e,
      origin: this._muzzleWorld.clone(),
      direction: this._shootDir.clone(),
      speed: spec.projectileSpeed,
      damage: Math.round(spec.projectileDamage * this.difficulty.enemyDamageMultiplier),
      colorHex: spec.visorColor,
      isHeavy:
        spec.id === 'heavy' ||
        spec.id === 'warden' ||
        spec.id === 'sniper' ||
        spec.id === 'gunship',
    });
  }

  public applyDamage(
    enemy: EnemyEntity,
    rawDamage: number,
    hitDir: THREE.Vector3,
    isSplash = false,
    shieldDamageMultiplier = 1.0,
  ): {
    appliedDamage: number;
    hitShield: boolean;
    shieldBroken: boolean;
    killed: boolean;
    blockedByRiotShield: boolean;
  } {
    if (enemy.state === 'dead') {
      return {
        appliedDamage: 0,
        hitShield: false,
        shieldBroken: false,
        killed: false,
        blockedByRiotShield: false,
      };
    }

    if (enemy.archetype.hasFrontalShield && !isSplash) {
      const forwardX = Math.sin(enemy.yaw);
      const forwardZ = Math.cos(enemy.yaw);
      const dot = -(hitDir.x * forwardX + hitDir.z * forwardZ);
      if (dot > 0.55) {
        const reduced = Math.max(2, Math.round(rawDamage * 0.18));
        enemy.hitFlashTimer = 0.06;
        let shieldBroken = false;
        if (enemy.shield > 0) {
          const prevShield = enemy.shield;
          const shieldDmg = Math.round(reduced * shieldDamageMultiplier);
          enemy.shield = Math.max(0, enemy.shield - shieldDmg);
          shieldBroken = prevShield > 0 && enemy.shield === 0;
        } else {
          enemy.hp = Math.max(0, enemy.hp - reduced);
        }
        const killed = enemy.hp <= 0;
        if (killed) {
          enemy.state = 'dead';
          enemy.deathTimer = 0;
        }
        return {
          appliedDamage: reduced,
          hitShield: true,
          shieldBroken,
          killed,
          blockedByRiotShield: true,
        };
      }
    }

    enemy.hitFlashTimer = 0.085;
    let remaining = rawDamage;
    let hitShield = false;
    let shieldBroken = false;
    let totalApplied = 0;

    if (enemy.shield > 0) {
      hitShield = true;
      const effectiveShieldDmg = Math.round(remaining * shieldDamageMultiplier);
      const absorbed = Math.min(enemy.shield, effectiveShieldDmg);
      enemy.shield -= absorbed;
      totalApplied += absorbed;
      if (enemy.shield === 0) {
        shieldBroken = true;
      }
      const consumedBase = absorbed / Math.max(0.1, shieldDamageMultiplier);
      remaining = Math.max(0, Math.round(remaining - consumedBase));
    }

    if (remaining > 0) {
      const hpApplied = Math.min(enemy.hp, remaining);
      enemy.hp = Math.max(0, enemy.hp - remaining);
      totalApplied += hpApplied;
    }

    const killed = enemy.hp <= 0;
    if (killed) {
      enemy.state = 'dead';
      enemy.deathTimer = 0;
      if (enemy.sniperLaserLine) {
        enemy.sniperLaserLine.visible = false;
      }
    }

    return {
      appliedDamage: Math.max(1, totalApplied),
      hitShield,
      shieldBroken,
      killed,
      blockedByRiotShield: false,
    };
  }

  private removeEnemyAt(index: number): void {
    const e = this.enemies[index];
    this.scene.remove(e.rig.root);
    this.modelFactory.disposeRig(e.rig);
    if (e.sniperLaserLine) {
      this.scene.remove(e.sniperLaserLine);
      e.sniperLaserLine.geometry.dispose();
      (e.sniperLaserLine.material as THREE.Material).dispose();
    }
    this.enemies.splice(index, 1);
  }

  public clear(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      this.removeEnemyAt(i);
    }
  }
}
