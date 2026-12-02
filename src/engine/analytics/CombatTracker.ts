import { ALL_WEAPON_ORDER, GRENADE_ORDER, WEAPON_ORDER } from '../data/weapons';
import {
  GrenadeId,
  GrenadeMatchTelemetry,
  MatchBreakdown,
  WeaponId,
  WeaponMatchTelemetry,
} from '../types';

export interface KillContext {
  sourceWeaponId: WeaponId;
  grenadeKind: GrenadeId | null;
  isHeadshot: boolean;
  isBarrel: boolean;
  isSliding: boolean;
  isAirborne: boolean;
}

export class CombatTracker {
  private weaponMap: Map<WeaponId, WeaponMatchTelemetry> = new Map();
  private grenadeMap: Map<GrenadeId, GrenadeMatchTelemetry> = new Map();

  private slideKills = 0;
  private airborneKills = 0;
  private grenadeKills = 0;
  private barrelKills = 0;
  private peakSpeedMps = 0;
  private slidesPerformed = 0;
  private dashesPerformed = 0;
  private waveSplitTimes: number[] = [];
  private lastWaveStartTime = 0;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.weaponMap.clear();
    for (const id of ALL_WEAPON_ORDER) {
      this.weaponMap.set(id, {
        weaponId: id,
        shotsFired: 0,
        shotsHit: 0,
        kills: 0,
        headshots: 0,
        damageDealt: 0,
      });
    }

    this.grenadeMap.clear();
    for (const gid of GRENADE_ORDER) {
      this.grenadeMap.set(gid, {
        grenadeId: gid,
        thrown: 0,
        hits: 0,
        kills: 0,
        damageDealt: 0,
      });
    }

    this.slideKills = 0;
    this.airborneKills = 0;
    this.grenadeKills = 0;
    this.barrelKills = 0;
    this.peakSpeedMps = 0;
    this.slidesPerformed = 0;
    this.dashesPerformed = 0;
    this.waveSplitTimes = [];
    this.lastWaveStartTime = 0;
  }

  public recordShotFired(weaponId: WeaponId, pelletCount = 1): void {
    const entry = this.weaponMap.get(weaponId);
    if (entry) {
      entry.shotsFired += pelletCount;
    }
  }

  public recordWeaponHit(
    weaponId: WeaponId,
    damage: number,
    isHeadshot: boolean,
    countShotHit = true,
  ): void {
    const entry = this.weaponMap.get(weaponId);
    if (!entry) return;
    if (countShotHit) entry.shotsHit += 1;
    entry.damageDealt += Math.max(0, Math.round(damage));
    if (isHeadshot) entry.headshots += 0; // headshots counted on kill or explicit hit
  }

  public recordGrenadeThrown(grenadeId: GrenadeId): void {
    const entry = this.grenadeMap.get(grenadeId);
    if (entry) {
      entry.thrown += 1;
    }
  }

  public recordGrenadeHit(grenadeId: GrenadeId, damage: number): void {
    const entry = this.grenadeMap.get(grenadeId);
    if (!entry) return;
    entry.hits += 1;
    entry.damageDealt += Math.max(0, Math.round(damage));
  }

  public recordKill(ctx: KillContext): void {
    if (ctx.grenadeKind) {
      this.grenadeKills += 1;
      const gEntry = this.grenadeMap.get(ctx.grenadeKind);
      if (gEntry) gEntry.kills += 1;
    } else if (ctx.isBarrel) {
      this.barrelKills += 1;
    } else {
      const wEntry = this.weaponMap.get(ctx.sourceWeaponId);
      if (wEntry) {
        wEntry.kills += 1;
        if (ctx.isHeadshot) wEntry.headshots += 1;
      }
    }

    if (ctx.isSliding) {
      this.slideKills += 1;
    }
    if (ctx.isAirborne) {
      this.airborneKills += 1;
    }
  }

  public recordSlide(): void {
    this.slidesPerformed += 1;
  }

  public recordDash(): void {
    this.dashesPerformed += 1;
  }

  public sampleSpeed(speedMps: number): void {
    if (speedMps > this.peakSpeedMps) {
      this.peakSpeedMps = Number(speedMps.toFixed(1));
    }
  }

  public markWaveStarted(elapsedSeconds: number): void {
    this.lastWaveStartTime = elapsedSeconds;
  }

  public markWaveCleared(elapsedSeconds: number): void {
    const split = Math.max(0.1, Number((elapsedSeconds - this.lastWaveStartTime).toFixed(1)));
    this.waveSplitTimes.push(split);
  }

  public getSlideKills(): number {
    return this.slideKills;
  }

  public getPeakSpeed(): number {
    return this.peakSpeedMps;
  }

  public buildBreakdown(): MatchBreakdown {
    return {
      weaponTelemetry: ALL_WEAPON_ORDER.filter((id) => {
        const entry = this.weaponMap.get(id);
        return (
          WEAPON_ORDER.includes(id) ||
          (entry?.shotsFired ?? 0) > 0 ||
          (entry?.kills ?? 0) > 0
        );
      }).map((id) => ({ ...this.weaponMap.get(id)! })),
      grenadeTelemetry: GRENADE_ORDER.map((id) => ({ ...this.grenadeMap.get(id)! })),
      slideKills: this.slideKills,
      airborneKills: this.airborneKills,
      grenadeKills: this.grenadeKills,
      barrelKills: this.barrelKills,
      peakSpeedMps: this.peakSpeedMps,
      slidesPerformed: this.slidesPerformed,
      dashesPerformed: this.dashesPerformed,
      waveSplitTimes: [...this.waveSplitTimes],
    };
  }
}
