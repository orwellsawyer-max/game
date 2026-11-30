import * as THREE from 'three';
import { WEAPONS } from '../data/weapons';
import { CollisionSystem } from '../physics/CollisionSystem';
import { DifficultyConfig, JumpPadDef, RivalPersonaDef, WeaponId } from '../types';

export interface RivalShotRequest {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  colorHex: number;
  weaponId: WeaponId;
}

export class RivalDuelController {
  public persona: RivalPersonaDef;
  public root = new THREE.Group();
  public headMesh!: THREE.Mesh;
  public torsoMesh!: THREE.Mesh;
  public weaponGroup = new THREE.Group();
  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public yaw = 0;

  public hp = 150;
  public maxHp = 150;
  public shield = 100;
  public maxShield = 100;
  public activeWeaponId: WeaponId;
  public alive = true;

  private collision: CollisionSystem;
  private jumpPads: JumpPadDef[];
  private difficulty: DifficultyConfig;

  private fireCooldown = 0.6;
  private burstRemaining = 0;
  private burstInterval = 0;
  private strafeSign = 1;
  private strafeTimer = 1.6;
  private dashTimer = 1.2;
  private hitFlashTimer = 0;
  private weaponSwapTimer = 4.0;
  private isGrounded = true;
  private timeSinceDamage = 8;

  private armorMat!: THREE.MeshStandardMaterial;
  private visorMat!: THREE.MeshStandardMaterial;
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();

  private _toPlayer = new THREE.Vector3();
  private _eyePos = new THREE.Vector3();
  private _targetEyePos = new THREE.Vector3();
  private _shotDir = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    persona: RivalPersonaDef,
    collision: CollisionSystem,
    jumpPads: JumpPadDef[],
    difficulty: DifficultyConfig,
  ) {
    this.persona = persona;
    this.collision = collision;
    this.jumpPads = jumpPads;
    this.difficulty = difficulty;
    this.activeWeaponId = persona.preferredWeapons[0] ?? 'carbine';

    this.maxHp = Math.round(140 * difficulty.enemyHpMultiplier);
    this.maxShield = Math.round(100 * difficulty.enemyHpMultiplier);
    this.hp = this.maxHp;
    this.shield = this.maxShield;

    this.buildCompositeRig();
    scene.add(this.root);
  }

  private buildCompositeRig(): void {
    this.armorMat = new THREE.MeshStandardMaterial({
      color: this.persona.armorColor,
      roughness: 0.32,
      metalness: 0.72,
    });
    const underSuitMat = new THREE.MeshStandardMaterial({
      color: 0x161d2b,
      roughness: 0.72,
      metalness: 0.2,
    });
    this.visorMat = new THREE.MeshStandardMaterial({
      color: this.persona.visorColor,
      emissive: this.persona.visorColor,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.4,
    });

    // Legs (pivoted at hip)
    const legGeo = new THREE.BoxGeometry(0.24, 0.85, 0.26);
    this.leftLegPivot.position.set(-0.18, 0.85, 0);
    const lLeg = new THREE.Mesh(legGeo, underSuitMat);
    lLeg.position.y = -0.425;
    this.leftLegPivot.add(lLeg);
    this.root.add(this.leftLegPivot);

    this.rightLegPivot.position.set(0.18, 0.85, 0);
    const rLeg = new THREE.Mesh(legGeo, underSuitMat);
    rLeg.position.y = -0.425;
    this.rightLegPivot.add(rLeg);
    this.root.add(this.rightLegPivot);

    // Armored Torso + Chest Plate + Jet Thrusters
    this.torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.42), this.armorMat);
    this.torsoMesh.position.set(0, 1.24, 0);
    this.torsoMesh.castShadow = true;
    this.root.add(this.torsoMesh);

    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.46), underSuitMat);
    chestTrim.position.set(0, 1.32, 0);
    this.root.add(chestTrim);

    const thrusterPack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.22), underSuitMat);
    thrusterPack.position.set(0, 1.28, -0.26);
    this.root.add(thrusterPack);

    // Pauldrons
    const pauldronGeo = new THREE.BoxGeometry(0.24, 0.24, 0.36);
    const lPad = new THREE.Mesh(pauldronGeo, this.armorMat);
    lPad.position.set(-0.46, 1.5, 0);
    const rPad = new THREE.Mesh(pauldronGeo, this.armorMat);
    rPad.position.set(0.46, 1.5, 0);
    this.root.add(lPad, rPad);

    // Tactical Helmet + Glowing Visor
    this.headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.38), this.armorMat);
    this.headMesh.position.set(0, 1.82, 0);
    this.headMesh.castShadow = true;
    this.root.add(this.headMesh);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.06), this.visorMat);
    visor.position.set(0, 1.83, 0.19);
    this.root.add(visor);

    // Right Arm & Active Weapon Model
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), underSuitMat);
    arm.position.set(0.44, 1.25, 0.2);
    arm.rotation.x = Math.PI * 0.42;
    this.root.add(arm);

    const gunBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.18, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.8 }),
    );
    gunBody.position.set(0.44, 1.24, 0.55);
    const gunAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.06, 0.4),
      this.visorMat,
    );
    gunAccent.position.set(0.44, 1.29, 0.62);
    this.weaponGroup.add(gunBody, gunAccent);
    this.root.add(this.weaponGroup);
  }

  public resetForRound(spawnX: number, spawnY: number, spawnZ: number, facingYaw: number): void {
    const gy = this.collision.getGroundHeightAt(spawnX, spawnZ, spawnY + 1.0, 1.5);
    this.position.set(spawnX, gy, spawnZ);
    this.velocity.set(0, 0, 0);
    this.yaw = facingYaw;
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.alive = true;
    this.fireCooldown = 0.65;
    this.burstRemaining = 0;
    this.hitFlashTimer = 0;
    this.timeSinceDamage = 8;
    this.activeWeaponId = this.persona.preferredWeapons[0] ?? 'carbine';
    this.root.visible = true;
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.yaw, 0);
  }

  public applyDamage(amount: number, isHeadshot: boolean): { shieldHit: boolean; killed: boolean } {
    if (!this.alive) return { shieldHit: false, killed: false };
    this.timeSinceDamage = 0;
    this.hitFlashTimer = 0.1;

    const dmg = Math.round(amount * (isHeadshot ? 1.5 : 1.0));
    let rem = dmg;
    let shieldHit = false;
    if (this.shield > 0) {
      shieldHit = true;
      const abs = Math.min(this.shield, rem);
      this.shield -= abs;
      rem -= abs;
    }
    if (rem > 0) {
      this.hp = Math.max(0, this.hp - rem);
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.root.visible = false;
      return { shieldHit, killed: true };
    }

    // Reactive evade dash when hit!
    if (this.dashTimer <= 0 && Math.random() < 0.45) {
      this.strafeSign = -this.strafeSign;
      const rightX = Math.cos(this.yaw) * this.strafeSign;
      const rightZ = -Math.sin(this.yaw) * this.strafeSign;
      this.velocity.x += rightX * 14;
      this.velocity.z += rightZ * 14;
      this.dashTimer = this.persona.dashCooldown;
    }

    return { shieldHit, killed: false };
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    fighting: boolean,
  ): RivalShotRequest | null {
    if (!this.alive) return null;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.armorMat.emissive.setHex(0xffffff);
      this.armorMat.emissiveIntensity = 0.5;
    } else {
      this.armorMat.emissive.setHex(0x000000);
      this.armorMat.emissiveIntensity = 0;
    }

    this._toPlayer.subVectors(playerPos, this.position);
    const flatDist = Math.hypot(this._toPlayer.x, this._toPlayer.z);
    const targetYaw = Math.atan2(this._toPlayer.x, this._toPlayer.z);
    this.yaw = targetYaw;
    this.root.rotation.y = this.yaw;

    if (!fighting) {
      this.root.position.copy(this.position);
      return null;
    }

    // Shield regen if untouched
    this.timeSinceDamage += dt;
    if (this.timeSinceDamage > 4.8 && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + 14 * dt);
    }

    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeSign = Math.random() < 0.5 ? -1 : 1;
      this.strafeTimer = 1.1 + Math.random() * 1.4;
    }

    // Adaptive weapon switching by distance
    this.weaponSwapTimer -= dt;
    if (this.weaponSwapTimer <= 0) {
      const prefs = this.persona.preferredWeapons;
      if (flatDist < 12 && prefs.includes('shotgun')) this.activeWeaponId = 'shotgun';
      else if (flatDist > 26 && prefs.includes('railgun')) this.activeWeaponId = 'railgun';
      else this.activeWeaponId = prefs[0] ?? 'carbine';
      this.weaponSwapTimer = 2.4;
    }

    this._eyePos.set(this.position.x, this.position.y + 1.68, this.position.z);
    this._targetEyePos.set(playerPos.x, playerPos.y + 1.5, playerPos.z);
    const hasLos = this.collision.hasLineOfSight(this._eyePos, this._targetEyePos);

    // Tactical movement: approach ideal range + strafe + jump-pad or dash
    const idealDist =
      this.activeWeaponId === 'shotgun' || this.activeWeaponId === 'smg'
        ? 9
        : this.activeWeaponId === 'railgun'
          ? 28
          : 17;

    let fwdSign = 0;
    if (!hasLos || flatDist > idealDist + 4) fwdSign = 1;
    else if (flatDist < idealDist - 4) fwdSign = -0.65;

    const dirX = Math.sin(this.yaw);
    const dirZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const baseSpeed = 7.4 * this.persona.agilityMult * this.difficulty.enemySpeedMultiplier;
    const wishX = dirX * fwdSign + rightX * this.strafeSign * 0.95;
    const wishZ = dirZ * fwdSign + rightZ * this.strafeSign * 0.95;
    const wishLen = Math.hypot(wishX, wishZ) || 1;

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, (wishX / wishLen) * baseSpeed, 8, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, (wishZ / wishLen) * baseSpeed, 8, dt);

    // Jump-pad check
    for (let i = 0; i < this.jumpPads.length; i++) {
      const jp = this.jumpPads[i];
      if (
        Math.hypot(this.position.x - jp.x, this.position.z - jp.z) <= jp.radius + 0.5 &&
        Math.abs(this.position.y - jp.y) < 1.2 &&
        this.isGrounded
      ) {
        this.velocity.y = jp.boostY;
        this.velocity.x += dirX * jp.boostForward;
        this.velocity.z += dirZ * jp.boostForward;
        this.isGrounded = false;
      }
    }

    // Gravity & collision
    this.velocity.y -= 24 * dt;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.collision.resolveHorizontalMovement(this.position, 0.48, 1.9, 0.7);
    this.position.y += this.velocity.y * dt;

    const gy = this.collision.getGroundHeightAt(this.position.x, this.position.z, this.position.y + 0.4, 0.8);
    if (this.position.y <= gy) {
      this.position.y = gy;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Leg animation
    const moveMag = Math.hypot(this.velocity.x, this.velocity.z);
    const swing = moveMag > 0.6 && this.isGrounded ? Math.sin(elapsed * 11) * 0.55 : 0;
    this.leftLegPivot.rotation.x = swing;
    this.rightLegPivot.rotation.x = -swing;
    this.root.position.copy(this.position);

    // Combat firing
    let shotOut: RivalShotRequest | null = null;
    if (hasLos) {
      if (this.burstRemaining > 0) {
        this.burstInterval -= dt;
        if (this.burstInterval <= 0) {
          this.burstRemaining--;
          this.burstInterval = this.activeWeaponId === 'smg' ? 0.08 : 0.14;
          shotOut = this.buildShot();
        }
      } else {
        this.fireCooldown -= dt;
        if (this.fireCooldown <= 0) {
          this.burstRemaining =
            this.activeWeaponId === 'smg'
              ? 5
              : this.activeWeaponId === 'carbine'
                ? 3
                : 1;
          this.burstInterval = 0;
          this.fireCooldown =
            this.activeWeaponId === 'railgun'
              ? 1.55
              : this.activeWeaponId === 'shotgun'
                ? 1.1
                : 0.78;
        }
      }
    } else {
      this.burstRemaining = 0;
    }

    return shotOut;
  }

  private buildShot(): RivalShotRequest {
    const wDef = WEAPONS[this.activeWeaponId];
    this._shotDir.subVectors(this._targetEyePos, this._eyePos).normalize();
    const spread = (0.045 / Math.max(0.5, this.persona.accuracyMult * this.difficulty.enemyAccuracyMultiplier));
    this._shotDir.x += (Math.random() - 0.5) * spread;
    this._shotDir.y += (Math.random() - 0.5) * spread * 0.7;
    this._shotDir.z += (Math.random() - 0.5) * spread;
    this._shotDir.normalize();

    const dmg =
      this.activeWeaponId === 'railgun'
        ? 36
        : this.activeWeaponId === 'revolver'
          ? 24
          : this.activeWeaponId === 'shotgun'
            ? 22
            : this.activeWeaponId === 'carbine'
              ? 11
              : 8;

    return {
      origin: new THREE.Vector3(
        this.position.x + Math.sin(this.yaw) * 0.65,
        this.position.y + 1.35,
        this.position.z + Math.cos(this.yaw) * 0.65,
      ),
      direction: this._shotDir.clone(),
      speed: this.activeWeaponId === 'railgun' ? 85 : 54,
      damage: Math.round(dmg * this.difficulty.enemyDamageMultiplier),
      colorHex: wDef.visual.tracerColor,
      weaponId: this.activeWeaponId,
    };
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
  }
}
