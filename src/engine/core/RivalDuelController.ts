import * as THREE from 'three';
import { WEAPONS } from '../data/weapons';
import { CollisionSystem } from '../physics/CollisionSystem';
import {
  DuelDifficultyConfig,
  GrenadeId,
  JumpPadDef,
  RivalPersonaDef,
  WeaponId,
} from '../types';

export interface RivalShotRequest {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  colorHex: number;
  weaponId: WeaponId;
}

export interface RivalGrenadeRequest {
  kind: GrenadeId;
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  carrierVelocity: THREE.Vector3;
}

export interface RivalUpdateOutput {
  shot: RivalShotRequest | null;
  grenade: RivalGrenadeRequest | null;
  slideSparkPos: THREE.Vector3 | null;
  slideDirX: number;
  slideDirZ: number;
  startedSlide: boolean;
  startedDash: boolean;
}

export class RivalDuelController {
  public persona: RivalPersonaDef;
  public root = new THREE.Group();
  public bodyPivot = new THREE.Group();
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
  public isSliding = false;
  public isReloading = false;

  private collision: CollisionSystem;
  private jumpPads: JumpPadDef[];
  private duelDifficulty: DuelDifficultyConfig;

  private fireCooldown = 0.6;
  private burstRemaining = 0;
  private burstInterval = 0;
  private magAmmo = 32;
  private reloadTimer = 0;
  private losReactTimer = 0;

  private strafeSign = 1;
  private strafeTimer = 1.4;
  private dashCharges = 2;
  private maxDashCharges = 2;
  private dashRechargeTimer = 0;
  private dashDecisionCooldown = 0;
  private dashImpulseTimer = 0;
  private dashDir = new THREE.Vector3();

  private slideTimer = 0;
  private slideCooldown = 0;
  private slideSparkTimer = 0;
  private slideDir = new THREE.Vector3();

  private boostTimer = 0;
  private boostCooldown = 2.5;
  private jumpCooldown = 1.8;

  private grenadeCount = 2;
  private grenadeCooldown = 6.0;

  private hitFlashTimer = 0;
  private empSlowTimer = 0;
  private weaponSwapTimer = 2.5;
  private isGrounded = true;
  private timeSinceDamage = 8;

  private armorMat!: THREE.MeshStandardMaterial;
  private visorMat!: THREE.MeshStandardMaterial;
  private gunAccentMat!: THREE.MeshStandardMaterial;
  private gunBodyMesh!: THREE.Mesh;
  private gunBarrelMesh!: THREE.Mesh;
  private thrusterGlowMat!: THREE.MeshBasicMaterial;
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();

  private _toPlayer = new THREE.Vector3();
  private _eyePos = new THREE.Vector3();
  private _targetEyePos = new THREE.Vector3();
  private _shotDir = new THREE.Vector3();
  private _grenadeDir = new THREE.Vector3();
  private _sparkPos = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    persona: RivalPersonaDef,
    collision: CollisionSystem,
    jumpPads: JumpPadDef[],
    duelDifficulty: DuelDifficultyConfig,
  ) {
    this.persona = persona;
    this.collision = collision;
    this.jumpPads = jumpPads;
    this.duelDifficulty = duelDifficulty;
    this.activeWeaponId = persona.preferredWeapons[0] ?? 'carbine';

    this.maxHp = Math.round(145 * duelDifficulty.hpMultiplier);
    this.maxShield = Math.round(105 * duelDifficulty.hpMultiplier);
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.magAmmo = WEAPONS[this.activeWeaponId].handling.magazineSize;

    this.buildCompositeRig();
    this.syncWeaponAppearance();
    scene.add(this.root);
  }

  private buildCompositeRig(): void {
    this.armorMat = new THREE.MeshStandardMaterial({
      color: this.persona.armorColor,
      roughness: 0.3,
      metalness: 0.74,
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
    this.gunAccentMat = new THREE.MeshStandardMaterial({
      color: WEAPONS[this.activeWeaponId].visual.accentColor,
      emissive: WEAPONS[this.activeWeaponId].visual.accentColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.5,
    });
    this.thrusterGlowMat = new THREE.MeshBasicMaterial({
      color: this.persona.visorColor,
    });

    this.root.add(this.bodyPivot);

    // Legs (pivoted at hip)
    const legGeo = new THREE.BoxGeometry(0.24, 0.85, 0.26);
    this.leftLegPivot.position.set(-0.18, 0.85, 0);
    const lLeg = new THREE.Mesh(legGeo, underSuitMat);
    lLeg.position.y = -0.425;
    this.leftLegPivot.add(lLeg);
    this.bodyPivot.add(this.leftLegPivot);

    this.rightLegPivot.position.set(0.18, 0.85, 0);
    const rLeg = new THREE.Mesh(legGeo, underSuitMat);
    rLeg.position.y = -0.425;
    this.rightLegPivot.add(rLeg);
    this.bodyPivot.add(this.rightLegPivot);

    // Armored Torso + Chest Plate + Jet Thrusters
    this.torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.42), this.armorMat);
    this.torsoMesh.position.set(0, 1.24, 0);
    this.torsoMesh.castShadow = true;
    this.bodyPivot.add(this.torsoMesh);

    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.46), underSuitMat);
    chestTrim.position.set(0, 1.32, 0);
    this.bodyPivot.add(chestTrim);

    const thrusterPack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.22), underSuitMat);
    thrusterPack.position.set(0, 1.28, -0.26);
    this.bodyPivot.add(thrusterPack);

    const jetLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 8), this.thrusterGlowMat);
    jetLeft.position.set(-0.12, 1.05, -0.3);
    jetLeft.rotation.x = 0.25;
    const jetRight = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 8), this.thrusterGlowMat);
    jetRight.position.set(0.12, 1.05, -0.3);
    jetRight.rotation.x = 0.25;
    this.bodyPivot.add(jetLeft, jetRight);

    // Pauldrons
    const pauldronGeo = new THREE.BoxGeometry(0.24, 0.24, 0.36);
    const lPad = new THREE.Mesh(pauldronGeo, this.armorMat);
    lPad.position.set(-0.46, 1.5, 0);
    const rPad = new THREE.Mesh(pauldronGeo, this.armorMat);
    rPad.position.set(0.46, 1.5, 0);
    this.bodyPivot.add(lPad, rPad);

    // Tactical Helmet + Glowing Visor
    this.headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.38), this.armorMat);
    this.headMesh.position.set(0, 1.82, 0);
    this.headMesh.castShadow = true;
    this.bodyPivot.add(this.headMesh);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.06), this.visorMat);
    visor.position.set(0, 1.83, 0.19);
    this.bodyPivot.add(visor);

    // Right Arm & Active Weapon Model
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), underSuitMat);
    arm.position.set(0.44, 1.25, 0.2);
    arm.rotation.x = Math.PI * 0.42;
    this.bodyPivot.add(arm);

    this.gunBodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.18, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.8 }),
    );
    this.gunBodyMesh.position.set(0.44, 1.24, 0.46);

    this.gunBarrelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.09, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 }),
    );
    this.gunBarrelMesh.position.set(0.44, 1.26, 0.82);

    const gunAccent = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.38), this.gunAccentMat);
    gunAccent.position.set(0.44, 1.3, 0.54);
    this.weaponGroup.add(this.gunBodyMesh, this.gunBarrelMesh, gunAccent);
    this.bodyPivot.add(this.weaponGroup);
  }

  private syncWeaponAppearance(): void {
    const def = WEAPONS[this.activeWeaponId];
    this.gunAccentMat.color.setHex(def.visual.accentColor);
    this.gunAccentMat.emissive.setHex(def.visual.accentColor);
    if (this.activeWeaponId === 'railgun' || this.activeWeaponId === 'sniper') {
      this.gunBarrelMesh.scale.set(0.9, 0.9, 1.55);
      this.gunBarrelMesh.position.z = 0.96;
    } else if (this.activeWeaponId === 'shotgun') {
      this.gunBarrelMesh.scale.set(1.35, 1.3, 1.0);
      this.gunBarrelMesh.position.z = 0.8;
    } else if (this.activeWeaponId === 'revolver' || this.activeWeaponId === 'smg') {
      this.gunBarrelMesh.scale.set(0.85, 0.85, 0.55);
      this.gunBarrelMesh.position.z = 0.68;
    } else {
      this.gunBarrelMesh.scale.set(1, 1, 1);
      this.gunBarrelMesh.position.z = 0.82;
    }
  }

  public getHitHeights(): { headOffset: number; bodyOffset: number } {
    if (this.isSliding) {
      return { headOffset: 1.08, bodyOffset: 0.58 };
    }
    return { headOffset: 1.82, bodyOffset: 1.08 };
  }

  public resetForRound(spawnX: number, spawnY: number, spawnZ: number, facingYaw: number): void {
    const gy = this.collision.getGroundHeightAt(spawnX, spawnZ, spawnY + 1.0, 1.5);
    this.position.set(spawnX, gy, spawnZ);
    this.velocity.set(0, 0, 0);
    this.yaw = facingYaw;
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.alive = true;
    this.fireCooldown = 0.55;
    this.burstRemaining = 0;
    this.hitFlashTimer = 0;
    this.empSlowTimer = 0;
    this.timeSinceDamage = 8;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0.8;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.dashCharges = this.maxDashCharges;
    this.dashRechargeTimer = 0;
    this.dashImpulseTimer = 0;
    this.dashDecisionCooldown = 0.8;
    this.boostTimer = 0;
    this.boostCooldown = 1.5;
    this.grenadeCount = this.duelDifficulty.id === 'apex' ? 3 : 2;
    this.grenadeCooldown = this.duelDifficulty.grenadeCooldownSec * 0.45;
    this.losReactTimer = this.duelDifficulty.reactionSec;

    this.activeWeaponId = this.persona.preferredWeapons[0] ?? 'carbine';
    this.magAmmo = WEAPONS[this.activeWeaponId].handling.magazineSize;
    this.syncWeaponAppearance();

    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.root.visible = true;
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.yaw, 0);
  }

  public applyEmpSlow(duration: number): void {
    this.empSlowTimer = Math.max(this.empSlowTimer, duration * 0.65);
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
    const dashChance = 0.35 + 0.45 * this.duelDifficulty.dashFrequency;
    if (
      this.dashCharges > 0 &&
      this.dashDecisionCooldown <= 0 &&
      this.dashImpulseTimer <= 0 &&
      Math.random() < dashChance
    ) {
      this.triggerDash(this.strafeSign === 1 ? -1 : 1, Math.random() < 0.35 ? 0.5 : 0);
    }

    return { shieldHit, killed: false };
  }

  private triggerDash(strafeDir: number, forwardDir: number): void {
    if (this.dashCharges <= 0 || this.dashImpulseTimer > 0) return;
    this.dashCharges--;
    this.dashImpulseTimer = 0.17;
    this.dashDecisionCooldown = 0.75;
    this.strafeSign = strafeDir >= 0 ? 1 : -1;

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    this.dashDir
      .set(fwdX * forwardDir + rightX * strafeDir, 0, fwdZ * forwardDir + rightZ * strafeDir)
      .normalize();
  }

  private triggerSlide(wishX: number, wishZ: number): boolean {
    if (!this.isGrounded || this.isSliding || this.slideCooldown > 0) return false;
    const len = Math.hypot(wishX, wishZ);
    if (len < 0.01) return false;

    this.isSliding = true;
    this.slideTimer = 0.62;
    this.slideCooldown = Math.max(0.85, 1.9 / Math.max(0.4, this.duelDifficulty.slideFrequency));
    this.slideSparkTimer = 0.04;
    this.slideDir.set(wishX / len, 0, wishZ / len);

    const burst = 16.8 * this.persona.agilityMult * this.duelDifficulty.speedMultiplier;
    this.velocity.x = this.slideDir.x * burst;
    this.velocity.z = this.slideDir.z * burst;
    return true;
  }

  private chooseTacticalWeapon(flatDist: number, playerLowHp: boolean): WeaponId {
    const prefs = this.persona.preferredWeapons;
    const skill = this.duelDifficulty.weaponSwitchSkill;

    // On lower difficulties, rival switches slower/mostly uses primary
    if (Math.random() > 0.35 + skill * 0.65) {
      return prefs[0] ?? 'carbine';
    }

    if (playerLowHp && prefs.includes('revolver') && flatDist < 28) {
      return 'revolver';
    }
    if (flatDist < 11) {
      if (prefs.includes('shotgun')) return 'shotgun';
      if (prefs.includes('smg')) return 'smg';
      if (prefs.includes('revolver')) return 'revolver';
    } else if (flatDist > 24) {
      if (prefs.includes('railgun')) return 'railgun';
      if (prefs.includes('carbine')) return 'carbine';
      if (prefs.includes('revolver')) return 'revolver';
    } else {
      if (prefs.includes('carbine')) return 'carbine';
      if (prefs.includes('smg')) return 'smg';
    }
    return prefs[0] ?? 'carbine';
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    fighting: boolean,
    playerShield = 0,
    playerHp = 100,
  ): RivalUpdateOutput {
    const out: RivalUpdateOutput = {
      shot: null,
      grenade: null,
      slideSparkPos: null,
      slideDirX: 0,
      slideDirZ: 0,
      startedSlide: false,
      startedDash: false,
    };

    if (!this.alive) return out;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.armorMat.emissive.setHex(0xffffff);
      this.armorMat.emissiveIntensity = 0.5;
    } else if (this.empSlowTimer > 0) {
      this.armorMat.emissive.setHex(0x06b6d4);
      this.armorMat.emissiveIntensity = 0.4;
    } else {
      this.armorMat.emissive.setHex(0x000000);
      this.armorMat.emissiveIntensity = 0;
    }

    this._toPlayer.subVectors(playerPos, this.position);
    const flatDist = Math.hypot(this._toPlayer.x, this._toPlayer.z);
    this.yaw = Math.atan2(this._toPlayer.x, this._toPlayer.z);
    this.root.rotation.y = this.yaw;

    if (!fighting) {
      this.root.position.copy(this.position);
      return out;
    }

    this.empSlowTimer = Math.max(0, this.empSlowTimer - dt);
    this.timeSinceDamage += dt;
    if (this.timeSinceDamage > 4.8 && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + 14 * dt);
    }

    // Recharge dash charges like the player
    if (this.dashCharges < this.maxDashCharges) {
      this.dashRechargeTimer += dt;
      const cd = Math.max(1.8, this.persona.dashCooldown / Math.max(0.7, this.duelDifficulty.dashFrequency));
      if (this.dashRechargeTimer >= cd) {
        this.dashCharges++;
        this.dashRechargeTimer = 0;
      }
    }
    this.dashDecisionCooldown = Math.max(0, this.dashDecisionCooldown - dt);
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);
    this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
    this.grenadeCooldown = Math.max(0, this.grenadeCooldown - dt);

    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeSign = Math.random() < 0.5 ? -1 : 1;
      this.strafeTimer = 0.85 + Math.random() * 1.1;
    }

    // Tactical weapon switching (also swaps faster if empty mag)
    this.weaponSwapTimer -= dt;
    if (this.weaponSwapTimer <= 0 || (this.magAmmo <= 0 && !this.isReloading)) {
      const nextWeapon = this.chooseTacticalWeapon(flatDist, playerHp <= 45);
      if (nextWeapon !== this.activeWeaponId) {
        this.activeWeaponId = nextWeapon;
        this.magAmmo = WEAPONS[nextWeapon].handling.magazineSize;
        this.isReloading = false;
        this.burstRemaining = 0;
        this.fireCooldown = Math.max(this.fireCooldown, 0.26);
        this.syncWeaponAppearance();
      }
      this.weaponSwapTimer = 1.6 + Math.random() * 1.2;
    }

    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        this.magAmmo = WEAPONS[this.activeWeaponId].handling.magazineSize;
      }
    }

    const eyeH = this.isSliding ? 1.02 : 1.68;
    this._eyePos.set(this.position.x, this.position.y + eyeH, this.position.z);
    this._targetEyePos.set(playerPos.x, playerPos.y + 1.5, playerPos.z);
    const hasLos = this.collision.hasLineOfSight(this._eyePos, this._targetEyePos);

    if (hasLos) {
      this.losReactTimer = Math.max(0, this.losReactTimer - dt);
    } else {
      this.losReactTimer = this.duelDifficulty.reactionSec;
    }

    // Ideal range per active gun
    const idealDist =
      this.activeWeaponId === 'shotgun' || this.activeWeaponId === 'smg'
        ? 8.5
        : this.activeWeaponId === 'railgun'
          ? 27
          : 16;

    let fwdSign = 0;
    if (!hasLos || flatDist > idealDist + 3.5) fwdSign = 1;
    else if (flatDist < idealDist - 3.5) fwdSign = -0.65;

    const dirX = Math.sin(this.yaw);
    const dirZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const wishX = dirX * fwdSign + rightX * this.strafeSign * 0.95;
    const wishZ = dirZ * fwdSign + rightZ * this.strafeSign * 0.95;
    const wishLen = Math.hypot(wishX, wishZ) || 1;

    // Sprint / Boost activation
    if (this.boostTimer > 0) {
      this.boostTimer -= dt;
    } else if (
      this.boostCooldown <= 0 &&
      (!hasLos || flatDist > idealDist + 5 || Math.random() < 0.04)
    ) {
      this.boostTimer = 1.4;
      this.boostCooldown = 3.2;
    }

    // Proactive Slide initiation (closing distance, flanking, or evading)
    if (
      this.isGrounded &&
      !this.isSliding &&
      this.slideCooldown <= 0 &&
      Math.random() < dt * 0.85 * this.duelDifficulty.slideFrequency &&
      (flatDist > 7 || !hasLos || this.timeSinceDamage < 1.2)
    ) {
      if (this.triggerSlide(wishX, wishZ)) {
        out.startedSlide = true;
      }
    }

    // Proactive Offensive / Flank Dash
    if (
      this.dashCharges > 0 &&
      this.dashDecisionCooldown <= 0 &&
      this.dashImpulseTimer <= 0 &&
      hasLos &&
      Math.random() < dt * 0.45 * this.duelDifficulty.dashFrequency
    ) {
      this.triggerDash(this.strafeSign, fwdSign > 0 ? 0.65 : 0);
      out.startedDash = true;
    }

    // Tactical Evasive Jump / Slide-Hop
    if (
      this.isGrounded &&
      this.jumpCooldown <= 0 &&
      this.duelDifficulty.slideFrequency >= 0.45 &&
      Math.random() < dt * 0.45
    ) {
      this.velocity.y = this.isSliding ? 9.1 : 8.5;
      if (this.isSliding) {
        this.velocity.x *= 1.08;
        this.velocity.z *= 1.08;
        this.isSliding = false;
      }
      this.isGrounded = false;
      this.jumpCooldown = 2.6 + Math.random() * 1.4;
    }

    // Grenade Throw Decision (Frag / EMP / Thermite)
    if (
      this.grenadeCount > 0 &&
      this.grenadeCooldown <= 0 &&
      flatDist > 7 &&
      flatDist < 36 &&
      !this.isReloading
    ) {
      this.grenadeCount--;
      this.grenadeCooldown = this.duelDifficulty.grenadeCooldownSec * (0.85 + Math.random() * 0.35);

      const kind: GrenadeId =
        playerShield >= 40
          ? 'emp'
          : !hasLos || Math.random() < 0.45
            ? 'thermite'
            : 'frag';

      this._grenadeDir
        .set(
          playerPos.x - this.position.x,
          playerPos.y + 0.9 - (this.position.y + 1.55) + flatDist * 0.045,
          playerPos.z - this.position.z,
        )
        .normalize();

      out.grenade = {
        kind,
        origin: new THREE.Vector3(this.position.x, this.position.y + 1.55, this.position.z),
        direction: this._grenadeDir.clone(),
        carrierVelocity: this.velocity.clone(),
      };
    }

    const empMult = this.empSlowTimer > 0 ? 0.55 : 1.0;
    const boostMult = this.boostTimer > 0 ? 1.32 : 1.0;
    const baseSpeed =
      7.9 * this.persona.agilityMult * this.duelDifficulty.speedMultiplier * boostMult * empMult;

    if (this.dashImpulseTimer > 0) {
      this.dashImpulseTimer -= dt;
      this.velocity.x = this.dashDir.x * 22.5 * empMult;
      this.velocity.z = this.dashDir.z * 22.5 * empMult;
    } else if (this.isSliding) {
      this.slideTimer -= dt;
      this.slideSparkTimer -= dt;
      if (this.slideSparkTimer <= 0) {
        this.slideSparkTimer = 0.05;
        this._sparkPos.copy(this.position);
        out.slideSparkPos = this._sparkPos;
        out.slideDirX = this.slideDir.x;
        out.slideDirZ = this.slideDir.z;
      }
      const slideSpd = 16.5 * this.persona.agilityMult * this.duelDifficulty.speedMultiplier * empMult;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, this.slideDir.x * slideSpd, 7.5, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, this.slideDir.z * slideSpd, 7.5, dt);
      if (this.slideTimer <= 0 || !this.isGrounded) {
        this.isSliding = false;
      }
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, (wishX / wishLen) * baseSpeed, 9, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, (wishZ / wishLen) * baseSpeed, 9, dt);
    }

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
        this.isSliding = false;
      }
    }

    // Gravity & collision
    this.velocity.y -= 24 * dt;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.collision.resolveHorizontalMovement(this.position, 0.48, this.isSliding ? 1.15 : 1.9, 0.7);
    this.position.y += this.velocity.y * dt;

    const gy = this.collision.getGroundHeightAt(this.position.x, this.position.z, this.position.y + 0.4, 0.8);
    if (this.position.y <= gy) {
      this.position.y = gy;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Visual stance animation (Slide crouch + leg split vs sprint swing + reload cant)
    const targetPivotY = this.isSliding ? -0.58 : 0;
    const targetPivotPitch = this.isSliding ? -0.45 : this.isReloading ? 0.25 : 0;
    const targetPivotRoll = this.isSliding ? 0.18 * this.strafeSign : 0;
    this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, targetPivotY, 16, dt);
    this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, targetPivotPitch, 14, dt);
    this.bodyPivot.rotation.z = THREE.MathUtils.damp(this.bodyPivot.rotation.z, targetPivotRoll, 14, dt);

    const moveMag = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isSliding) {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, -0.95, 16, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0.75, 16, dt);
    } else {
      const swing = moveMag > 0.6 && this.isGrounded ? Math.sin(elapsed * (this.boostTimer > 0 ? 15 : 11)) * 0.6 : 0;
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, swing, 16, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -swing, 16, dt);
    }

    this.thrusterGlowMat.color.setHex(
      this.boostTimer > 0 || this.dashImpulseTimer > 0 || this.isSliding ? 0xf59e0b : this.persona.visorColor,
    );
    this.root.position.copy(this.position);

    // Combat firing
    if (hasLos && this.losReactTimer <= 0 && !this.isReloading) {
      if (this.burstRemaining > 0) {
        this.burstInterval -= dt;
        if (this.burstInterval <= 0) {
          this.burstRemaining--;
          this.burstInterval = this.activeWeaponId === 'smg' ? 0.08 : 0.14;
          out.shot = this.consumeAndBuildShot();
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
              ? 1.5
              : this.activeWeaponId === 'shotgun'
                ? 1.05
                : this.activeWeaponId === 'revolver'
                  ? 0.85
                  : 0.74;
        }
      }
    } else {
      this.burstRemaining = 0;
    }

    return out;
  }

  private consumeAndBuildShot(): RivalShotRequest | null {
    if (this.magAmmo <= 0) {
      this.isReloading = true;
      this.reloadTimer = WEAPONS[this.activeWeaponId].handling.reloadTime * 0.9;
      this.burstRemaining = 0;
      return null;
    }
    this.magAmmo--;
    if (this.magAmmo <= 0) {
      this.isReloading = true;
      this.reloadTimer = WEAPONS[this.activeWeaponId].handling.reloadTime * 0.9;
      this.burstRemaining = 0;
    }

    const wDef = WEAPONS[this.activeWeaponId];
    this._shotDir.subVectors(this._targetEyePos, this._eyePos).normalize();
    const spread =
      0.044 / Math.max(0.45, this.persona.accuracyMult * this.duelDifficulty.accuracyMultiplier);
    this._shotDir.x += (Math.random() - 0.5) * spread;
    this._shotDir.y += (Math.random() - 0.5) * spread * 0.65;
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
        this.position.y + (this.isSliding ? 0.86 : 1.35),
        this.position.z + Math.cos(this.yaw) * 0.65,
      ),
      direction: this._shotDir.clone(),
      speed: this.activeWeaponId === 'railgun' ? 88 : 56,
      damage: Math.round(dmg * this.duelDifficulty.damageMultiplier),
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
