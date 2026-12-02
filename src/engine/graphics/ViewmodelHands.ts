import * as THREE from 'three';
import { getWeaponArchetype } from '../data/weapons';
import { GrenadeId, WeaponArchetype, WeaponId } from '../types';
import {
  createBeveledBoxGeo,
  createLatheGeo,
  createSideSilhouetteGeo,
  mergeGeos,
} from './GeometryKit';

export type HandPosePreset = 'grip' | 'mag' | 'rack' | 'shell' | 'grenade' | 'open';

export interface WeaponHandTargets {
  rightGrip: THREE.Object3D;
  leftGrip: THREE.Object3D;
  magGrip: THREE.Object3D;
  boltRack: THREE.Object3D;
}

export interface HandUpdateState {
  reloadProgress: number;
  isReloading: boolean;
  isEmptyReload?: boolean;
  isInspecting: boolean;
  inspectProgress: number;
  isAimingGrenade: boolean;
  grenadeThrowRatio: number;
  activeGrenadeId: GrenadeId;
  triggerPull: number;
  adsBlend?: number;
  sprintBlend?: number;
  slideBlend?: number;
  movePhase?: number;
  moveSpeedRatio?: number;
  instant?: boolean;
}

interface BlockFingerGroup {
  root: THREE.Group;
  tip: THREE.Group;
  basePitch: number;
  baseYaw: number;
  baseRoll: number;
  currentPitch: number;
  currentTipPitch: number;
}

interface ArmRig {
  side: 1 | -1; // 1 = right, -1 = left
  shoulderPos: THREE.Vector3;
  shoulderRestPos: THREE.Vector3;
  upperArm: THREE.Group;
  forearm: THREE.Group;
  hand: THREE.Group;
  indexBlock: BlockFingerGroup;
  gripSlabBlock: BlockFingerGroup;
  thumbBlock: BlockFingerGroup;
  wristPitchCurrent: number;
  wristYawCurrent: number;
  wristRollCurrent: number;
}

interface HandTargetPose {
  posOffsetX: number;
  posOffsetY: number;
  posOffsetZ: number;
  eulerX: number;
  eulerY: number;
  eulerZ: number;
  indexCurl: number;
  gripCurl: number;
  thumbCurl: number;
  wristPitch: number;
  wristRoll: number;
  blendRate: number;
}

interface WeaponGripProfile {
  rightPosOffset: [number, number, number];
  rightEuler: [number, number, number];
  rightAdsEuler: [number, number, number];
  rightAdsOffset: [number, number, number];
  leftPosOffset: [number, number, number];
  leftEuler: [number, number, number];
  leftAdsEuler: [number, number, number];
  leftAdsOffset: [number, number, number];
  leftSprintOffset: [number, number, number];
  leftSprintEuler: [number, number, number];
  rightSprintOffset: [number, number, number];
  rightSprintEuler: [number, number, number];
  rightIndexRestCurl: number;
  rightIndexFireCurl: number;
  rightGripCurl: number;
  rightThumbCurl: number;
  leftIndexCurl: number;
  leftGripCurl: number;
  leftThumbCurl: number;
  magHoldEuler: [number, number, number];
  rackHoldEuler: [number, number, number];
  elbowPoleBias: [number, number, number];
}

const UPPER_ARM_LEN = 0.285;
const FOREARM_LEN = 0.245;
const MC_PIXEL = 0.0052; // 1 Minecraft arm pixel (~4x12x4 => ~0.083m cross-section)
const MC_BLOCK_W = MC_PIXEL * 16; // 0.0832m crisp rectangular arm width

/**
 * Per-weapon Minecraft TaCZ grip calibration tables.
 * Carefully tuned so rectangular MC block hands wrap snugly around pistol grips,
 * angled foregrips, shotgun pump ribs, and revolver wood grips without clipping
 * into holographic optics or sniper sightlines during ADS.
 */
const CARBINE_GRIP_PROFILE: WeaponGripProfile = {
  rightPosOffset: [0.002, -0.004, 0.004],
  rightEuler: [0.24, 0.08, -Math.PI * 0.46],
  rightAdsEuler: [0.22, 0.05, -Math.PI * 0.47],
  rightAdsOffset: [0.004, -0.006, 0.008],
  leftPosOffset: [0.0, -0.004, 0.002],
  leftEuler: [0.09, -0.28, Math.PI * 0.68],
  leftAdsEuler: [0.08, -0.26, Math.PI * 0.7],
  leftAdsOffset: [-0.004, -0.005, 0.0],
  leftSprintOffset: [0.01, -0.012, 0.018],
  leftSprintEuler: [0.16, -0.34, Math.PI * 0.62],
  rightSprintOffset: [0.0, -0.006, 0.008],
  rightSprintEuler: [0.28, 0.14, -Math.PI * 0.42],
  rightIndexRestCurl: 0.22,
  rightIndexFireCurl: 0.92,
  rightGripCurl: 1.12,
  rightThumbCurl: 0.64,
  leftIndexCurl: 0.92,
  leftGripCurl: 1.05,
  leftThumbCurl: 0.56,
  magHoldEuler: [0.18, -0.25, Math.PI * 0.56],
  rackHoldEuler: [0.04, -0.22, Math.PI * 0.62],
  elbowPoleBias: [0.62, -0.78, 0.12],
};

const SHOTGUN_GRIP_PROFILE: WeaponGripProfile = {
  rightPosOffset: [0.002, -0.005, 0.005],
  rightEuler: [0.26, 0.07, -Math.PI * 0.46],
  rightAdsEuler: [0.24, 0.05, -Math.PI * 0.47],
  rightAdsOffset: [0.004, -0.006, 0.006],
  leftPosOffset: [-0.002, -0.006, 0.0],
  leftEuler: [0.06, -0.22, Math.PI * 0.73],
  leftAdsEuler: [0.05, -0.2, Math.PI * 0.75],
  leftAdsOffset: [-0.002, -0.008, 0.0],
  leftSprintOffset: [0.008, -0.01, 0.015],
  leftSprintEuler: [0.12, -0.28, Math.PI * 0.68],
  rightSprintOffset: [0.0, -0.006, 0.006],
  rightSprintEuler: [0.28, 0.12, -Math.PI * 0.43],
  rightIndexRestCurl: 0.24,
  rightIndexFireCurl: 0.95,
  rightGripCurl: 1.15,
  rightThumbCurl: 0.66,
  leftIndexCurl: 0.88,
  leftGripCurl: 1.02,
  leftThumbCurl: 0.54,
  magHoldEuler: [0.22, -0.15, Math.PI * 0.88],
  rackHoldEuler: [0.08, -0.22, Math.PI * 0.72],
  elbowPoleBias: [0.64, -0.76, 0.14],
};

const PRECISION_RIFLE_GRIP_PROFILE: WeaponGripProfile = {
  rightPosOffset: [0.003, -0.004, 0.004],
  rightEuler: [0.24, 0.08, -Math.PI * 0.46],
  rightAdsEuler: [0.22, 0.06, -Math.PI * 0.47],
  rightAdsOffset: [0.005, -0.006, 0.008],
  leftPosOffset: [-0.002, -0.005, 0.002],
  leftEuler: [0.08, -0.27, Math.PI * 0.69],
  leftAdsEuler: [0.07, -0.24, Math.PI * 0.71],
  leftAdsOffset: [-0.004, -0.007, 0.0],
  leftSprintOffset: [0.012, -0.012, 0.02],
  leftSprintEuler: [0.15, -0.32, Math.PI * 0.63],
  rightSprintOffset: [0.0, -0.006, 0.008],
  rightSprintEuler: [0.27, 0.14, -Math.PI * 0.42],
  rightIndexRestCurl: 0.2,
  rightIndexFireCurl: 0.94,
  rightGripCurl: 1.12,
  rightThumbCurl: 0.62,
  leftIndexCurl: 0.9,
  leftGripCurl: 1.04,
  leftThumbCurl: 0.56,
  magHoldEuler: [0.2, -0.24, Math.PI * 0.55],
  rackHoldEuler: [0.05, -0.24, Math.PI * 0.61],
  elbowPoleBias: [0.65, -0.75, 0.1],
};

const SMG_GRIP_PROFILE: WeaponGripProfile = {
  rightPosOffset: [0.001, -0.004, 0.003],
  rightEuler: [0.25, 0.08, -Math.PI * 0.46],
  rightAdsEuler: [0.23, 0.06, -Math.PI * 0.47],
  rightAdsOffset: [0.003, -0.006, 0.006],
  leftPosOffset: [0.0, -0.004, 0.0],
  leftEuler: [0.09, -0.29, Math.PI * 0.66],
  leftAdsEuler: [0.08, -0.26, Math.PI * 0.69],
  leftAdsOffset: [-0.003, -0.006, 0.0],
  leftSprintOffset: [0.008, -0.01, 0.014],
  leftSprintEuler: [0.14, -0.34, Math.PI * 0.6],
  rightSprintOffset: [0.0, -0.005, 0.006],
  rightSprintEuler: [0.28, 0.14, -Math.PI * 0.42],
  rightIndexRestCurl: 0.22,
  rightIndexFireCurl: 0.9,
  rightGripCurl: 1.1,
  rightThumbCurl: 0.62,
  leftIndexCurl: 0.96,
  leftGripCurl: 1.08,
  leftThumbCurl: 0.58,
  magHoldEuler: [0.24, -0.22, Math.PI * 0.54],
  rackHoldEuler: [0.04, -0.26, Math.PI * 0.64],
  elbowPoleBias: [0.58, -0.8, 0.14],
};

const SIDEARM_GRIP_PROFILE: WeaponGripProfile = {
  rightPosOffset: [0.002, -0.005, 0.003],
  rightEuler: [0.26, 0.08, -Math.PI * 0.45],
  rightAdsEuler: [0.24, 0.06, -Math.PI * 0.46],
  rightAdsOffset: [0.004, -0.007, 0.005],
  leftPosOffset: [0.002, -0.006, 0.002],
  leftEuler: [0.28, -0.34, Math.PI * 0.45],
  leftAdsEuler: [0.27, -0.32, Math.PI * 0.47],
  leftAdsOffset: [0.0, -0.008, 0.002],
  leftSprintOffset: [0.006, -0.012, 0.014],
  leftSprintEuler: [0.3, -0.38, Math.PI * 0.42],
  rightSprintOffset: [0.0, -0.006, 0.006],
  rightSprintEuler: [0.3, 0.14, -Math.PI * 0.41],
  rightIndexRestCurl: 0.25,
  rightIndexFireCurl: 0.96,
  rightGripCurl: 1.14,
  rightThumbCurl: 0.68,
  leftIndexCurl: 0.84,
  leftGripCurl: 1.06,
  leftThumbCurl: 0.72,
  magHoldEuler: [0.16, -0.34, Math.PI * 0.56],
  rackHoldEuler: [0.12, -0.28, Math.PI * 0.52],
  elbowPoleBias: [0.56, -0.82, 0.15],
};

const ARCHETYPE_GRIP_PROFILES: Record<WeaponArchetype, WeaponGripProfile> = {
  carbine: CARBINE_GRIP_PROFILE,
  ak: CARBINE_GRIP_PROFILE,
  bullpup: CARBINE_GRIP_PROFILE,
  smg: SMG_GRIP_PROFILE,
  p90: SMG_GRIP_PROFILE,
  pump_shotgun: SHOTGUN_GRIP_PROFILE,
  mag_shotgun: CARBINE_GRIP_PROFILE,
  double_barrel: SHOTGUN_GRIP_PROFILE,
  dmr: PRECISION_RIFLE_GRIP_PROFILE,
  sniper: PRECISION_RIFLE_GRIP_PROFILE,
  lmg: PRECISION_RIFLE_GRIP_PROFILE,
  minigun: PRECISION_RIFLE_GRIP_PROFILE,
  railgun: PRECISION_RIFLE_GRIP_PROFILE,
  pistol: SIDEARM_GRIP_PROFILE,
  revolver: SIDEARM_GRIP_PROFILE,
  launcher: PRECISION_RIFLE_GRIP_PROFILE,
};

function getGripProfile(weaponId: WeaponId): WeaponGripProfile {
  return ARCHETYPE_GRIP_PROFILES[getWeaponArchetype(weaponId)] ?? CARBINE_GRIP_PROFILE;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function smoother01(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp01(t);
  return 1 - inv * inv * inv;
}

function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function pulseWindow(t: number, start: number, end: number): number {
  if (t <= start || t >= end) return 0;
  const u = (t - start) / Math.max(0.0001, end - start);
  return Math.sin(u * Math.PI);
}

function windowRamp(t: number, start: number, end: number): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  return smooth01((t - start) / Math.max(0.0001, end - start));
}

function trapezoidWindow(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t <= inStart || t >= outEnd) return 0;
  if (t < inEnd) return smooth01((t - inStart) / Math.max(0.0001, inEnd - inStart));
  if (t > outStart) return 1 - smooth01((t - outStart) / Math.max(0.0001, outEnd - outStart));
  return 1;
}

function resetPoseTarget(out: HandTargetPose): void {
  out.posOffsetX = 0;
  out.posOffsetY = 0;
  out.posOffsetZ = 0;
  out.eulerX = 0;
  out.eulerY = 0;
  out.eulerZ = 0;
  out.indexCurl = 0.85;
  out.gripCurl = 1.05;
  out.thumbCurl = 0.55;
  out.wristPitch = 0;
  out.wristRoll = 0;
  out.blendRate = 26;
}

/**
 * Deterministic Pixel-Art Synthesizer for authentic Minecraft TaCZ block arms.
 * Generates crisp NearestFilter diffuse, roughness, and emissive pixel maps for
 * tactical jacket sleeves, stitched seams, unit insignia, exposed wrist skin,
 * carbon-kevlar glove armor, micro-hex palm grip, and the left-wrist OLED chrono.
 */
class TacticalPixelTextures {
  private textures: THREE.CanvasTexture[] = [];

  public readonly sleeveMap: THREE.CanvasTexture;
  public readonly sleeveRoughness: THREE.CanvasTexture;
  public readonly cuffMap: THREE.CanvasTexture;
  public readonly skinMap: THREE.CanvasTexture;
  public readonly gloveBackMap: THREE.CanvasTexture;
  public readonly glovePalmMap: THREE.CanvasTexture;
  public readonly armorPlateMap: THREE.CanvasTexture;
  public readonly chronoScreenMap: THREE.CanvasTexture;
  public readonly chronoEmissiveMap: THREE.CanvasTexture;
  public readonly patchEmblemMap: THREE.CanvasTexture;

  constructor() {
    this.sleeveMap = this.createSleeveDiffuse();
    this.sleeveRoughness = this.createSleeveRoughness();
    this.cuffMap = this.createCuffDiffuse();
    this.skinMap = this.createWristSkinDiffuse();
    this.gloveBackMap = this.createGloveBackDiffuse();
    this.glovePalmMap = this.createGlovePalmDiffuse();
    this.armorPlateMap = this.createCarbonArmorDiffuse();
    const chrono = this.createChronoHudMaps();
    this.chronoScreenMap = chrono.diffuse;
    this.chronoEmissiveMap = chrono.emissive;
    this.patchEmblemMap = this.createUnitPatchDiffuse();
  }

  private hash2d(x: number, y: number, seed: number): number {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    n = n ^ (n >> 16);
    return (n >>> 0) / 4294967295;
  }

  private makeCrispCanvas(size: number): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  } {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    return { canvas, ctx };
  }

  private finalizeTexture(
    canvas: HTMLCanvasElement,
    isColor = true,
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private putPixel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    a = 255,
  ): void {
    ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${(a / 255).toFixed(3)})`;
    ctx.fillRect(x, y, 1, 1);
  }

  private createSleeveDiffuse(): THREE.CanvasTexture {
    const size = 32;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    const palette: Array<[number, number, number]> = [
      [36, 45, 59], // deep slate
      [44, 54, 70], // mid tactical charcoal
      [52, 63, 80], // light ripstop thread
      [29, 36, 48], // shadow pocket
      [58, 70, 88], // multicam highlight
    ];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Ripstop crosshatch grid every 4 pixels + camo cluster modulation
        const camoVal =
          this.hash2d(Math.floor(x / 3), Math.floor(y / 3), 17) * 0.65 +
          this.hash2d(x, y, 91) * 0.35;
        let idx = 1;
        if (camoVal < 0.24) idx = 3;
        else if (camoVal < 0.48) idx = 0;
        else if (camoVal < 0.76) idx = 1;
        else if (camoVal < 0.9) idx = 2;
        else idx = 4;

        let [r, g, b] = palette[idx];

        // Ripstop micro-grid highlight
        if (x % 4 === 0 || y % 4 === 0) {
          r += 5;
          g += 6;
          b += 7;
        }

        // Stitched double tactical seam along center axis (x = 15..16)
        if (x === 14 || x === 17) {
          r -= 10;
          g -= 11;
          b -= 13;
        }
        if ((x === 15 || x === 16) && y % 2 === 0) {
          r = 76;
          g = 90;
          b = 112;
        }

        // Subtle horizontal fold shadow bands
        if (y === 7 || y === 15 || y === 23) {
          r -= 6;
          g -= 7;
          b -= 8;
        }

        this.putPixel(
          ctx,
          x,
          y,
          Math.max(10, Math.min(255, r)),
          Math.max(10, Math.min(255, g)),
          Math.max(10, Math.min(255, b)),
        );
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  private createSleeveRoughness(): THREE.CanvasTexture {
    const size = 32;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const rip = x % 4 === 0 || y % 4 === 0 ? 195 : 225;
        const seam = x === 15 || x === 16 ? 165 : rip;
        const noise = Math.floor((this.hash2d(x, y, 404) - 0.5) * 18);
        const v = Math.max(110, Math.min(250, seam + noise));
        this.putPixel(ctx, x, y, v, v, v);
      }
    }
    return this.finalizeTexture(canvas, false);
  }

  private createCuffDiffuse(): THREE.CanvasTexture {
    const size = 16;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let r = 27;
        let g = 34;
        let b = 45;
        const n = this.hash2d(x, y, 223);
        if (n > 0.65) {
          r += 7;
          g += 8;
          b += 10;
        } else if (n < 0.25) {
          r -= 5;
          g -= 6;
          b -= 7;
        }
        // Top/bottom hem stitch pixels
        if (y === 1 || y === 14) {
          if (x % 2 === 0) {
            r = 68;
            g = 82;
            b = 104;
          } else {
            r = 18;
            g = 23;
            b = 31;
          }
        }
        // Tactical cuff edge trim
        if (y === 0 || y === 15) {
          r = 19;
          g = 24;
          b = 33;
        }
        this.putPixel(ctx, x, y, r, g, b);
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  private createWristSkinDiffuse(): THREE.CanvasTexture {
    const size = 16;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const edgeDarken = y === 0 || y === 15 ? -18 : y === 1 || y === 14 ? -8 : 0;
        const noise = Math.floor((this.hash2d(x, y, 777) - 0.5) * 14);
        const r = Math.max(120, Math.min(235, 203 + edgeDarken + noise));
        const g = Math.max(90, Math.min(200, 152 + edgeDarken + Math.floor(noise * 0.85)));
        const b = Math.max(70, Math.min(180, 121 + edgeDarken + Math.floor(noise * 0.7)));
        this.putPixel(ctx, x, y, r, g, b);
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  private createGloveBackDiffuse(): THREE.CanvasTexture {
    const size = 24;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let r = 37;
        let g = 46;
        let b = 60;
        // Breathable tactical mesh diamond pattern in center
        const inMesh = x >= 4 && x <= 19 && y >= 5 && y <= 17;
        if (inMesh) {
          if ((x + y) % 2 === 0) {
            r = 28;
            g = 35;
            b = 47;
          } else {
            r = 46;
            g = 56;
            b = 73;
          }
        } else {
          const n = this.hash2d(x, y, 509);
          if (n > 0.72) {
            r += 6;
            g += 7;
            b += 8;
          } else if (n < 0.25) {
            r -= 5;
            g -= 6;
            b -= 7;
          }
        }
        // Border reinforced leather piping
        if (x === 2 || x === 21 || y === 3 || y === 20) {
          r = 21;
          g = 27;
          b = 36;
        }
        // Subtle cyan/slate accent stitch on dorsal glove ridge
        if ((x === 3 || x === 20) && y % 3 === 0) {
          r = 62;
          g = 82;
          b = 108;
        }
        this.putPixel(ctx, x, y, r, g, b);
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  private createGlovePalmDiffuse(): THREE.CanvasTexture {
    const size = 24;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // High-friction stippled grip dots
        let r = 20;
        let g = 25;
        let b = 33;
        const dot = (x % 3 === 1 && y % 3 === 1) || (x % 3 === 2 && y % 3 === 2);
        if (dot) {
          r = 32;
          g = 40;
          b = 52;
        }
        // Palm crease divider lines
        if (y === 8 || y === 15) {
          r = 13;
          g = 17;
          b = 24;
        }
        this.putPixel(ctx, x, y, r, g, b);
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  private createCarbonArmorDiffuse(): THREE.CanvasTexture {
    const size = 16;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const twill = (x + y * 2) % 4;
        let r = 18;
        let g = 23;
        let b = 32;
        if (twill === 0 || twill === 1) {
          r = 28;
          g = 35;
          b = 47;
        }
        if (x === 0 || x === 15 || y === 0 || y === 15) {
          r = 12;
          g = 16;
          b = 22;
        }
        this.putPixel(ctx, x, y, r, g, b);
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  private createChronoHudMaps(): {
    diffuse: THREE.CanvasTexture;
    emissive: THREE.CanvasTexture;
  } {
    const size = 16;
    const diff = this.makeCrispCanvas(size);
    const emis = this.makeCrispCanvas(size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Dark OLED glass background
        this.putPixel(diff.ctx, x, y, 7, 14, 24);
        this.putPixel(emis.ctx, x, y, 2, 10, 18);
      }
    }

    // Crisp pixel tactical frame border
    for (let i = 1; i < 15; i++) {
      this.putPixel(emis.ctx, i, 1, 14, 165, 233);
      this.putPixel(emis.ctx, i, 14, 14, 165, 233);
      this.putPixel(emis.ctx, 1, i, 14, 165, 233);
      this.putPixel(emis.ctx, 14, i, 14, 165, 233);
    }

    // Vital bars (Top cyan health bar, mid amber armor bar, bottom reticle dot)
    for (let x = 3; x <= 12; x++) {
      const col: [number, number, number] = x <= 10 ? [34, 211, 238] : [18, 52, 74];
      this.putPixel(emis.ctx, x, 4, col[0], col[1], col[2]);
      this.putPixel(emis.ctx, x, 5, col[0], col[1], col[2]);
      this.putPixel(diff.ctx, x, 4, col[0], col[1], col[2]);
      this.putPixel(diff.ctx, x, 5, col[0], col[1], col[2]);
    }
    for (let x = 3; x <= 11; x++) {
      this.putPixel(emis.ctx, x, 8, 250, 204, 21);
      this.putPixel(diff.ctx, x, 8, 250, 204, 21);
    }
    // Telemetry waveform ticks
    const ticks = [3, 5, 6, 8, 10, 12];
    for (const tx of ticks) {
      this.putPixel(emis.ctx, tx, 11, 56, 189, 248);
      this.putPixel(diff.ctx, tx, 11, 56, 189, 248);
    }
    this.putPixel(emis.ctx, 6, 10, 244, 63, 94);
    this.putPixel(diff.ctx, 6, 10, 244, 63, 94);

    return {
      diffuse: this.finalizeTexture(diff.canvas, true),
      emissive: this.finalizeTexture(emis.canvas, true),
    };
  }

  private createUnitPatchDiffuse(): THREE.CanvasTexture {
    const size = 16;
    const { canvas, ctx } = this.makeCrispCanvas(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let r = 23;
        let g = 29;
        let b = 39;
        if (x === 0 || x === 15 || y === 0 || y === 15) {
          r = 55;
          g = 68;
          b = 88;
        }
        // Crisp tactical chevron emblem inside patch
        const distFromCenter = Math.abs(x - 7.5);
        if (
          (y === Math.round(4 + distFromCenter) || y === Math.round(8 + distFromCenter)) &&
          x >= 3 &&
          x <= 12
        ) {
          r = 255;
          g = 59;
          b = 92;
        }
        this.putPixel(ctx, x, y, r, g, b);
      }
    }
    return this.finalizeTexture(canvas, true);
  }

  public dispose(): void {
    for (let i = 0; i < this.textures.length; i++) {
      this.textures[i].dispose();
    }
    this.textures = [];
  }
}

/**
 * Accumulates dozens of crisp voxel/CAD sub-parts by material slot and merges them
 * into single draw-call BufferGeometries per rigid bone so high-detail MC TaCZ block
 * hands maintain 120 FPS performance.
 */
class VoxelBatchBuilder {
  private buckets: Map<THREE.Material, THREE.BufferGeometry[]> = new Map();
  private tempMat4 = new THREE.Matrix4();
  private tempEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private tempQuat = new THREE.Quaternion();
  private tempPos = new THREE.Vector3();
  private tempScale = new THREE.Vector3(1, 1, 1);

  public addGeo(
    mat: THREE.Material,
    geo: THREE.BufferGeometry,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    let list = this.buckets.get(mat);
    if (!list) {
      list = [];
      this.buckets.set(mat, list);
    }
    if (
      px !== 0 ||
      py !== 0 ||
      pz !== 0 ||
      rx !== 0 ||
      ry !== 0 ||
      rz !== 0 ||
      sx !== 1 ||
      sy !== 1 ||
      sz !== 1
    ) {
      this.tempPos.set(px, py, pz);
      this.tempEuler.set(rx, ry, rz, 'YXZ');
      this.tempQuat.setFromEuler(this.tempEuler);
      this.tempScale.set(sx, sy, sz);
      this.tempMat4.compose(this.tempPos, this.tempQuat, this.tempScale);
      geo.applyMatrix4(this.tempMat4);
    }
    list.push(geo);
  }

  public addBox(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void {
    this.addGeo(mat, new THREE.BoxGeometry(w, h, d), px, py, pz, rx, ry, rz);
  }

  public addBevelBox(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    bevel: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void {
    const safeBevel = Math.min(bevel, Math.min(w, h, d) * 0.28);
    this.addGeo(
      mat,
      createBeveledBoxGeo(w, h, d, safeBevel, safeBevel),
      px,
      py,
      pz,
      rx,
      ry,
      rz,
    );
  }

  public addStudRow(
    mat: THREE.Material,
    count: number,
    w: number,
    h: number,
    d: number,
    startX: number,
    startY: number,
    startZ: number,
    stepX: number,
    stepY: number,
    stepZ: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      this.addBox(
        mat,
        w,
        h,
        d,
        startX + stepX * i,
        startY + stepY * i,
        startZ + stepZ * i,
        rx,
        ry,
        rz,
      );
    }
  }

  public flushInto(
    target: THREE.Group,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ): void {
    this.buckets.forEach((geos, mat) => {
      if (geos.length === 0) return;
      const merged = trackGeo(mergeGeos(geos, true));
      for (let i = 0; i < geos.length; i++) {
        geos[i].dispose();
      }
      const mesh = new THREE.Mesh(merged, mat);
      target.add(mesh);
    });
    this.buckets.clear();
  }
}

interface HandMaterialPalette {
  sleeveMat: THREE.MeshStandardMaterial;
  cuffMat: THREE.MeshStandardMaterial;
  bracerMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  gloveBackMat: THREE.MeshStandardMaterial;
  glovePalmMat: THREE.MeshStandardMaterial;
  knuckleArmorMat: THREE.MeshStandardMaterial;
  strapMat: THREE.MeshStandardMaterial;
  hardwareMetalMat: THREE.MeshStandardMaterial;
  paracordMat: THREE.MeshStandardMaterial;
  patchMat: THREE.MeshStandardMaterial;
  accentChronoMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  shellRedMat: THREE.MeshStandardMaterial;
  thermiteGlowMat: THREE.MeshStandardMaterial;
  fragOliveMat: THREE.MeshStandardMaterial;
  plasmaCellGlowMat: THREE.MeshStandardMaterial;
}

/**
 * Builds hyper-detailed Minecraft TaCZ block arms, rolled combat sleeves,
 * layered second-layer jacket cuffs, exposed pixel-art skin wrists,
 * carbon forearm bracers, anodized straps & buckles, OLED tactical wrist watch,
 * paracord survival weave, and rectangular TaCZ block hands with articulated
 * trigger-discipline index blocks, unified 3-finger grip slabs, and opposable block thumbs.
 */
class BlockArmComposer {
  private pal: HandMaterialPalette;
  private trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;

  constructor(
    pal: HandMaterialPalette,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ) {
    this.pal = pal;
    this.trackGeo = trackGeo;
  }

  public composeArm(side: 1 | -1, shoulderPos: THREE.Vector3): ArmRig {
    const upperArm = this.buildUpperArm(side);
    const forearm = this.buildForearm(side);
    const { hand, indexBlock, gripSlabBlock, thumbBlock } = this.buildBlockHand(side);

    return {
      side,
      shoulderPos: shoulderPos.clone(),
      shoulderRestPos: shoulderPos.clone(),
      upperArm,
      forearm,
      hand,
      indexBlock,
      gripSlabBlock,
      thumbBlock,
      wristPitchCurrent: 0,
      wristYawCurrent: 0,
      wristRollCurrent: 0,
    };
  }

  private buildUpperArm(side: 1 | -1): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();
    const w = MC_BLOCK_W; // 0.0832m classic MC arm cross-section
    const h = MC_BLOCK_W;

    // 1. Primary 4x4 rectangular upper arm combat sleeve extending along -Z
    b.addBevelBox(
      this.pal.sleeveMat,
      w,
      h,
      UPPER_ARM_LEN,
      0.0018,
      0,
      0,
      -UPPER_ARM_LEN * 0.5,
    );

    // 2. Classic Minecraft 2nd-layer outer shoulder jacket armor cap (+MC_PIXEL proud overhang)
    const capW = w + MC_PIXEL * 1.9;
    const capH = h + MC_PIXEL * 1.9;
    b.addBevelBox(this.pal.cuffMat, capW, capH, 0.115, 0.002, 0, 0, -0.058);

    // Upper deltoid chamfered armor slab + ventilation slots
    b.addBevelBox(
      this.pal.bracerMat,
      w * 0.88,
      0.012,
      0.095,
      0.002,
      side * 0.004,
      capH * 0.5 + 0.004,
      -0.062,
    );
    b.addStudRow(
      this.pal.hardwareMetalMat,
      4,
      0.006,
      0.004,
      0.008,
      side * 0.022,
      capH * 0.5 + 0.011,
      -0.032,
      0,
      0,
      -0.018,
    );

    // 3. Outer shoulder Velcro unit patch & anodized mounting frame
    const patchX = side * (capW * 0.5 + 0.0025);
    b.addBox(this.pal.knuckleArmorMat, 0.005, 0.044, 0.052, patchX, 0.004, -0.065);
    b.addBox(
      this.pal.patchMat,
      0.003,
      0.036,
      0.044,
      patchX + side * 0.0022,
      0.004,
      -0.065,
    );

    // 4. Bicep retention webbing strap + metal D-ring loop + tourniquet holder
    b.addBox(
      this.pal.strapMat,
      w + 0.012,
      h + 0.012,
      0.016,
      0,
      0,
      -0.165,
    );
    b.addBox(
      this.pal.hardwareMetalMat,
      0.012,
      0.024,
      0.02,
      side * (w * 0.5 + 0.007),
      -0.004,
      -0.165,
    );
    // Compact sleeve utility pen/chem-light pocket on outer bicep
    b.addBevelBox(
      this.pal.cuffMat,
      0.014,
      0.042,
      0.062,
      0.0015,
      side * (w * 0.5 + 0.005),
      -0.006,
      -0.215,
    );
    b.addStudRow(
      this.pal.hardwareMetalMat,
      2,
      0.006,
      0.008,
      0.048,
      side * (w * 0.5 + 0.012),
      0.004,
      -0.215,
      0,
      -0.016,
      0,
    );

    // 5. Sleeve elbow fold step & tactical elbow pad block
    b.addBevelBox(
      this.pal.cuffMat,
      w + 0.008,
      h + 0.008,
      0.046,
      0.002,
      0,
      0,
      -UPPER_ARM_LEN + 0.024,
    );
    b.addBevelBox(
      this.pal.knuckleArmorMat,
      w * 0.85,
      0.022,
      0.056,
      0.003,
      0,
      -h * 0.5 - 0.008,
      -UPPER_ARM_LEN + 0.022,
    );
    b.addStudRow(
      this.pal.hardwareMetalMat,
      4,
      0.008,
      0.005,
      0.008,
      -0.022,
      -h * 0.5 - 0.019,
      -UPPER_ARM_LEN + 0.008,
      0.0145,
      0,
      0,
    );

    b.flushInto(group, this.trackGeo);
    return group;
  }

  private buildForearm(side: 1 | -1): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();
    const w = MC_BLOCK_W;
    const h = MC_BLOCK_W;

    const sleeveLen = FOREARM_LEN * 0.72;

    // 1. Elbow articulated knuckle-shield cap at forearm origin (Z = 0)
    b.addBevelBox(this.pal.knuckleArmorMat, w + 0.01, h * 0.72, 0.044, 0.003, 0, -0.012, -0.016);
    b.addBox(this.pal.strapMat, w + 0.012, 0.014, 0.018, 0, 0.016, -0.022);

    // 2. Main rolled combat jacket forearm block
    b.addBevelBox(
      this.pal.sleeveMat,
      w,
      h,
      sleeveLen,
      0.0018,
      0,
      0,
      -sleeveLen * 0.5,
    );

    // 3. Stepped Minecraft 2nd-layer rolled sleeve cuff collar
    const cuffLen = 0.048;
    const cuffCenterZ = -sleeveLen + cuffLen * 0.5 - 0.004;
    b.addBevelBox(
      this.pal.cuffMat,
      w + MC_PIXEL * 2.0,
      h + MC_PIXEL * 2.0,
      cuffLen,
      0.002,
      0,
      0,
      cuffCenterZ,
    );
    // Double stitched hem band along leading cuff edge
    b.addBox(
      this.pal.strapMat,
      w + MC_PIXEL * 2.3,
      h + MC_PIXEL * 2.3,
      0.008,
      0,
      0,
      -sleeveLen + 0.004,
    );
    // Cuff button tab on outer side
    b.addBox(
      this.pal.cuffMat,
      0.008,
      0.024,
      0.032,
      side * (w * 0.5 + MC_PIXEL + 0.003),
      0.008,
      cuffCenterZ,
    );
    b.addBox(
      this.pal.hardwareMetalMat,
      0.005,
      0.01,
      0.01,
      side * (w * 0.5 + MC_PIXEL + 0.006),
      0.008,
      cuffCenterZ - 0.008,
    );

    // 4. Dorsal Carbon-Kevlar Armored Forearm Bracer + Twin Retention Straps
    const bracerZ = -0.095;
    b.addBevelBox(
      this.pal.bracerMat,
      w * 0.86,
      0.014,
      0.118,
      0.002,
      side * 0.004,
      h * 0.5 + 0.005,
      bracerZ,
    );
    // Stepped carbon rib louver plates along bracer
    b.addStudRow(
      this.pal.knuckleArmorMat,
      5,
      w * 0.72,
      0.006,
      0.013,
      side * 0.004,
      h * 0.5 + 0.012,
      bracerZ + 0.042,
      0,
      0,
      -0.02,
    );
    // Brushed titanium hex fasteners at bracer corners
    for (const fx of [-1, 1]) {
      for (const fz of [-0.048, 0.046]) {
        b.addBox(
          this.pal.hardwareMetalMat,
          0.007,
          0.005,
          0.007,
          side * 0.004 + fx * (w * 0.34),
          h * 0.5 + 0.013,
          bracerZ + fz,
        );
      }
    }

    // Dual forearm webbing straps + anodized cam buckles
    for (const sz of [-0.056, -0.128]) {
      b.addBox(
        this.pal.strapMat,
        w + 0.012,
        h + 0.012,
        0.014,
        0,
        0,
        sz,
      );
      b.addBox(
        this.pal.hardwareMetalMat,
        0.009,
        0.026,
        0.02,
        side * (w * 0.5 + 0.007),
        0,
        sz,
      );
      b.addBox(
        this.pal.knuckleArmorMat,
        0.006,
        0.016,
        0.012,
        -side * (w * 0.5 + 0.006),
        0,
        sz,
      );
    }

    // 5. Exposed Pixel-Art Operator Skin Wrist Band (authentic MC gap between sleeve & glove)
    const wristStartZ = -sleeveLen;
    const wristEndZ = -FOREARM_LEN + 0.006;
    const wristLen = Math.abs(wristEndZ - wristStartZ);
    const wristMidZ = (wristStartZ + wristEndZ) * 0.5;
    b.addBox(
      this.pal.skinMat,
      w * 0.88,
      h * 0.88,
      wristLen + 0.01,
      0,
      0,
      wristMidZ,
    );

    // 6. Left-Wrist Tactical OLED Chrono Computer vs. Right-Wrist Paracord Band
    if (side === -1) {
      const watchZ = wristMidZ + 0.004;
      // Wraparound nylon watch band
      b.addBox(
        this.pal.strapMat,
        w * 0.91,
        h * 0.91,
        0.028,
        0,
        0,
        watchZ,
      );
      // Stepped matte-black titanium watch chassis + protective bezel bumpers
      b.addBevelBox(
        this.pal.knuckleArmorMat,
        0.044,
        0.016,
        0.046,
        0.002,
        -0.004,
        h * 0.44 + 0.005,
        watchZ,
      );
      b.addBox(
        this.pal.bracerMat,
        0.048,
        0.008,
        0.01,
        -0.004,
        h * 0.44 + 0.011,
        watchZ + 0.018,
      );
      b.addBox(
        this.pal.bracerMat,
        0.048,
        0.008,
        0.01,
        -0.004,
        h * 0.44 + 0.011,
        watchZ - 0.018,
      );
      // Glowing pixel-art OLED tactical watch face
      b.addBox(
        this.pal.accentChronoMat,
        0.032,
        0.004,
        0.032,
        -0.004,
        h * 0.44 + 0.014,
        watchZ,
      );
      // Side rotary crown & dual tactical push-buttons
      b.addBox(
        this.pal.hardwareMetalMat,
        0.008,
        0.008,
        0.01,
        -0.028,
        h * 0.44 + 0.006,
        watchZ,
      );
      b.addBox(
        this.pal.hardwareMetalMat,
        0.006,
        0.006,
        0.007,
        -0.027,
        h * 0.44 + 0.006,
        watchZ + 0.014,
      );
      b.addBox(
        this.pal.hardwareMetalMat,
        0.006,
        0.006,
        0.007,
        -0.027,
        h * 0.44 + 0.006,
        watchZ - 0.014,
      );
    } else {
      // Right wrist: braided survival paracord bracelet + brass shackle clasp
      const bandZ = wristMidZ + 0.004;
      b.addBox(
        this.pal.paracordMat,
        w * 0.92,
        h * 0.92,
        0.024,
        0,
        0,
        bandZ,
      );
      // Crossed weave bumps around paracord loop
      for (let i = 0; i < 5; i++) {
        const xPos = -0.028 + i * 0.014;
        b.addBox(
          this.pal.strapMat,
          0.009,
          0.008,
          0.026,
          xPos,
          h * 0.46 + 0.003,
          bandZ,
          0,
          (i % 2 === 0 ? 1 : -1) * 0.25,
          0,
        );
      }
      // Brass survival shackle clasp on outer edge
      b.addBox(
        this.pal.brassMat,
        0.012,
        0.018,
        0.026,
        w * 0.46 + 0.004,
        0,
        bandZ,
      );
    }

    b.flushInto(group, this.trackGeo);
    return group;
  }

  private buildBlockHand(side: 1 | -1): {
    hand: THREE.Group;
    indexBlock: BlockFingerGroup;
    gripSlabBlock: BlockFingerGroup;
    thumbBlock: BlockFingerGroup;
  } {
    const hand = new THREE.Group();
    const b = new VoxelBatchBuilder();

    // Classic Minecraft rectangular glove cross-section (`handW x handH`)
    const handW = 0.078;
    const handH = 0.074;
    const metacarpalLen = 0.068;

    // 1. Armored Neoprene Glove Cuff Collar + Velcro Tab + Brass Snap Stud
    b.addBevelBox(
      this.pal.knuckleArmorMat,
      handW + 0.009,
      handH + 0.009,
      0.026,
      0.002,
      0,
      0,
      -0.011,
    );
    b.addBox(
      this.pal.strapMat,
      handW + 0.013,
      0.017,
      0.016,
      0,
      handH * 0.36,
      -0.011,
    );
    b.addBox(
      this.pal.hardwareMetalMat,
      0.011,
      0.006,
      0.011,
      side * 0.024,
      handH * 0.46 + 0.004,
      -0.011,
    );
    // Nylon carabiner pull-loop sticking slightly below wrist base
    b.addBox(
      this.pal.strapMat,
      0.022,
      0.008,
      0.016,
      0,
      -handH * 0.5 - 0.004,
      -0.006,
    );

    // 2. Main Rectangular MC Block Palm / Metacarpal Chassis
    const palmCenterZ = -0.02 - metacarpalLen * 0.5;
    b.addBevelBox(
      this.pal.gloveBackMat,
      handW,
      handH,
      metacarpalLen,
      0.002,
      0,
      0,
      palmCenterZ,
    );

    // 3. Textured Rubberized Grip Palm Slabs on Underside (-Y)
    b.addBox(
      this.pal.glovePalmMat,
      handW - 0.004,
      0.013,
      metacarpalLen - 0.006,
      0,
      -handH * 0.5 + 0.003,
      palmCenterZ,
    );
    // Raised heel & thenar palm friction pads
    b.addBevelBox(
      this.pal.glovePalmMat,
      0.032,
      0.01,
      0.032,
      0.002,
      side * 0.018,
      -handH * 0.5 - 0.003,
      -0.044,
    );
    b.addBevelBox(
      this.pal.glovePalmMat,
      0.03,
      0.01,
      0.028,
      0.002,
      -side * 0.018,
      -handH * 0.5 - 0.003,
      -0.04,
    );
    // Micro-grip rib strips across upper palm bar
    b.addStudRow(
      this.pal.knuckleArmorMat,
      4,
      handW - 0.012,
      0.004,
      0.006,
      0,
      -handH * 0.5 - 0.003,
      -0.068,
      0,
      0,
      -0.009,
    );

    // 4. Stepped Dorsal Carbon-Kevlar Knuckle Armor Bridge + 4 Voxel Knuckle Shield Plates
    b.addBevelBox(
      this.pal.cuffMat,
      handW + 0.005,
      0.012,
      0.044,
      0.002,
      0,
      handH * 0.5 + 0.002,
      -0.046,
    );
    b.addBevelBox(
      this.pal.knuckleArmorMat,
      handW + 0.008,
      0.015,
      0.024,
      0.0025,
      0,
      handH * 0.5 + 0.005,
      -0.074,
    );
    // Four individual stepped knuckle armor blocks along the front knuckle ridge (x across hand width)
    for (let k = 0; k < 4; k++) {
      const kx = (-0.027 + k * 0.018) * side;
      b.addBevelBox(
        this.pal.bracerMat,
        0.015,
        0.009,
        0.016,
        0.0015,
        kx,
        handH * 0.5 + 0.011,
        -0.074,
      );
    }
    // Outer side protective metacarpal slider pad (`+side`)
    b.addBevelBox(
      this.pal.knuckleArmorMat,
      0.01,
      handH * 0.62,
      metacarpalLen * 0.72,
      0.002,
      side * (handW * 0.5 + 0.002),
      -0.004,
      palmCenterZ,
    );

    b.flushInto(hand, this.trackGeo);

    // 5. Articulated TaCZ Block Finger Architecture:
    //    Notice how index + 3-finger slab + thumb align edge-to-edge cleanly so
    //    when curled together they preserve the unmistakable crisp rectangular MC TaCZ block fist!

    // 5a. Dedicated Trigger-Discipline Index Block (`-side * 0.0285` on thumb side of hand!)
    const indexRoot = new THREE.Group();
    const indexX = -side * 0.0285;
    indexRoot.position.set(indexX, 0.012, -0.086);
    const idxProxBuilder = new VoxelBatchBuilder();
    idxProxBuilder.addBevelBox(this.pal.gloveBackMat, 0.020, 0.028, 0.028, 0.0018, 0, -0.006, -0.013);
    idxProxBuilder.addBox(this.pal.knuckleArmorMat, 0.018, 0.006, 0.016, 0, 0.009, -0.012);
    idxProxBuilder.addBox(this.pal.glovePalmMat, 0.018, 0.006, 0.024, 0, -0.019, -0.013);
    idxProxBuilder.flushInto(indexRoot, this.trackGeo);

    const indexTip = new THREE.Group();
    indexTip.position.set(0, -0.004, -0.025);
    const idxDistBuilder = new VoxelBatchBuilder();
    idxDistBuilder.addBevelBox(this.pal.glovePalmMat, 0.019, 0.025, 0.026, 0.0018, 0, -0.002, -0.012);
    idxDistBuilder.addBox(this.pal.gloveBackMat, 0.017, 0.007, 0.02, 0, 0.01, -0.011);
    idxDistBuilder.flushInto(indexTip, this.trackGeo);
    indexRoot.add(indexTip);
    hand.add(indexRoot);

    const indexBlock: BlockFingerGroup = {
      root: indexRoot,
      tip: indexTip,
      basePitch: 0,
      baseYaw: 0,
      baseRoll: 0,
      currentPitch: -0.5,
      currentTipPitch: -0.5,
    };

    // 5b. Unified 3-Finger Rectangular MC Block Slab (`middle + ring + pinky` as one crisp voxel slab!)
    const gripRoot = new THREE.Group();
    gripRoot.position.set(side * 0.01, 0.012, -0.086);
    const gripProxBuilder = new VoxelBatchBuilder();
    gripProxBuilder.addBevelBox(
      this.pal.gloveBackMat,
      0.056,
      0.028,
      0.028,
      0.002,
      0,
      -0.006,
      -0.013,
    );
    // Crisp dark knuckle-vent divider strips for subtle voxel finger segmentation without breaking the MC block silhouette
    for (const gx of [-0.018, 0, 0.018]) {
      gripProxBuilder.addBox(
        this.pal.knuckleArmorMat,
        0.015,
        0.007,
        0.016,
        gx,
        0.009,
        -0.012,
      );
    }
    gripProxBuilder.addBox(this.pal.glovePalmMat, 0.054, 0.006, 0.024, 0, -0.019, -0.013);
    gripProxBuilder.flushInto(gripRoot, this.trackGeo);

    const gripTip = new THREE.Group();
    gripTip.position.set(0, -0.004, -0.025);
    const gripDistBuilder = new VoxelBatchBuilder();
    gripDistBuilder.addBevelBox(
      this.pal.glovePalmMat,
      0.054,
      0.024,
      0.025,
      0.002,
      0,
      -0.002,
      -0.012,
    );
    gripDistBuilder.addBox(this.pal.gloveBackMat, 0.052, 0.007, 0.02, 0, 0.01, -0.011);
    gripDistBuilder.flushInto(gripTip, this.trackGeo);
    gripRoot.add(gripTip);
    hand.add(gripRoot);

    const gripSlabBlock: BlockFingerGroup = {
      root: gripRoot,
      tip: gripTip,
      basePitch: 0,
      baseYaw: 0,
      baseRoll: 0,
      currentPitch: -0.95,
      currentTipPitch: -1.0,
    };

    // 5c. 2-Joint Rectangular MC Block Thumb on Inner Palm Side (`-side`)
    const thumbRoot = new THREE.Group();
    thumbRoot.position.set(-side * (handW * 0.5 + 0.002), -0.006, -0.036);
    const thumbBasePitch = -0.18;
    const thumbBaseYaw = -0.48 * side;
    const thumbBaseRoll = -0.32 * side;
    thumbRoot.rotation.set(thumbBasePitch, thumbBaseYaw, thumbBaseRoll, 'YXZ');

    const thumbProxBuilder = new VoxelBatchBuilder();
    thumbProxBuilder.addBevelBox(
      this.pal.glovePalmMat,
      0.022,
      0.022,
      0.034,
      0.0018,
      0,
      0,
      -0.016,
    );
    thumbProxBuilder.addBox(this.pal.gloveBackMat, 0.018, 0.007, 0.026, 0, 0.01, -0.015);
    thumbProxBuilder.flushInto(thumbRoot, this.trackGeo);

    const thumbTip = new THREE.Group();
    thumbTip.position.set(0, 0, -0.032);
    const thumbDistBuilder = new VoxelBatchBuilder();
    thumbDistBuilder.addBevelBox(
      this.pal.gloveBackMat,
      0.02,
      0.02,
      0.028,
      0.0018,
      0,
      0,
      -0.013,
    );
    thumbDistBuilder.addBox(this.pal.glovePalmMat, 0.018, 0.007, 0.024, 0, -0.009, -0.013);
    thumbDistBuilder.flushInto(thumbTip, this.trackGeo);
    thumbRoot.add(thumbTip);
    hand.add(thumbRoot);

    const thumbBlock: BlockFingerGroup = {
      root: thumbRoot,
      tip: thumbTip,
      basePitch: thumbBasePitch,
      baseYaw: thumbBaseYaw,
      baseRoll: thumbBaseRoll,
      currentPitch: -0.45,
      currentTipPitch: -0.5,
    };

    return { hand, indexBlock, gripSlabBlock, thumbBlock };
  }
}

interface HandPropCollection {
  propAnchor: THREE.Group;
  carbineMagProp: THREE.Group;
  smgMagProp: THREE.Group;
  railgunCellProp: THREE.Group;
  shotgunShellProp: THREE.Group;
  speedloaderProp: THREE.Group;
  grenadeFragGroup: THREE.Group;
  grenadeFragPin: THREE.Group;
  grenadeEmpGroup: THREE.Group;
  grenadeEmpPin: THREE.Group;
  grenadeThermiteGroup: THREE.Group;
  grenadeThermitePin: THREE.Group;
}

class HandPropsBuilder {
  private pal: HandMaterialPalette;
  private trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;

  constructor(
    pal: HandMaterialPalette,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ) {
    this.pal = pal;
    this.trackGeo = trackGeo;
  }

  public buildAllProps(): HandPropCollection {
    const propAnchor = new THREE.Group();
    propAnchor.position.set(0.014, -0.024, -0.056);

    const carbineMagProp = this.buildCarbineMagProp();
    const smgMagProp = this.buildSmgMagProp();
    const railgunCellProp = this.buildRailgunCellProp();
    const shotgunShellProp = this.buildShotgunShellProp();
    const speedloaderProp = this.buildSpeedloaderProp();
    const frag = this.buildFragGrenadeProp();
    const emp = this.buildEmpGrenadeProp();
    const thermite = this.buildThermiteGrenadeProp();

    propAnchor.add(
      carbineMagProp,
      smgMagProp,
      railgunCellProp,
      shotgunShellProp,
      speedloaderProp,
      frag.group,
      emp.group,
      thermite.group,
    );

    return {
      propAnchor,
      carbineMagProp,
      smgMagProp,
      railgunCellProp,
      shotgunShellProp,
      speedloaderProp,
      grenadeFragGroup: frag.group,
      grenadeFragPin: frag.pinGroup,
      grenadeEmpGroup: emp.group,
      grenadeEmpPin: emp.pinGroup,
      grenadeThermiteGroup: thermite.group,
      grenadeThermitePin: thermite.pinGroup,
    };
  }

  private buildCarbineMagProp(): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    const magBody = createSideSilhouetteGeo(
      [
        [-0.025, 0],
        [0.025, 0],
        [0.017, -0.128],
        [-0.038, -0.122],
      ],
      0.025,
      0.002,
      0.002,
    );
    b.addGeo(this.pal.knuckleArmorMat, magBody);

    // Polymer grip ribs along spine
    for (let i = 0; i < 5; i++) {
      b.addBox(
        this.pal.bracerMat,
        0.028,
        0.007,
        0.044,
        0,
        -0.028 - i * 0.018,
        -0.002 * i,
      );
    }

    // Witness slot + brass rounds inside
    b.addBox(this.pal.brassMat, 0.027, 0.052, 0.012, 0, -0.056, -0.004);
    b.addBox(this.pal.brassMat, 0.015, 0.009, 0.038, 0, 0.003, 0);

    // Floorplate bumper + Magpul pull loop
    b.addBevelBox(
      this.pal.strapMat,
      0.03,
      0.016,
      0.056,
      0.002,
      0,
      -0.128,
      -0.01,
    );

    b.flushInto(group, this.trackGeo);
    group.rotation.set(0.18, 0, Math.PI / 2);
    group.visible = false;
    return group;
  }

  private buildSmgMagProp(): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    b.addBevelBox(this.pal.knuckleArmorMat, 0.024, 0.165, 0.036, 0.002, 0, -0.072, 0);
    // Brass witness strip visible down side window
    b.addBox(this.pal.brassMat, 0.026, 0.095, 0.01, 0, -0.075, 0);
    // Top feed cartridge
    b.addBox(this.pal.brassMat, 0.014, 0.009, 0.028, 0, 0.012, 0);
    // Flared basepad
    b.addBevelBox(this.pal.strapMat, 0.029, 0.018, 0.042, 0.002, 0, -0.158, 0);

    b.flushInto(group, this.trackGeo);
    group.rotation.set(0.24, 0, Math.PI / 2);
    group.visible = false;
    return group;
  }

  private buildRailgunCellProp(): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    b.addBevelBox(this.pal.bracerMat, 0.034, 0.102, 0.062, 0.002, 0, -0.042, 0);
    // Twin copper induction bus rails along front & back edges
    b.addBox(this.pal.copperMat, 0.02, 0.088, 0.008, 0, -0.042, 0.032);
    b.addBox(this.pal.copperMat, 0.02, 0.088, 0.008, 0, -0.042, -0.032);
    // Glowing plasma capacitor core window
    b.addBox(this.pal.plasmaCellGlowMat, 0.037, 0.058, 0.024, 0, -0.042, 0);
    // Locking latch cap
    b.addBevelBox(this.pal.hardwareMetalMat, 0.038, 0.016, 0.066, 0.002, 0, -0.092, 0);

    b.flushInto(group, this.trackGeo);
    group.rotation.set(0.16, 0, Math.PI / 2);
    group.visible = false;
    return group;
  }

  private buildShotgunShellProp(): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    // Ribbed red 12G polymer hull
    b.addGeo(
      this.pal.shellRedMat,
      new THREE.CylinderGeometry(0.0096, 0.0096, 0.044, 10),
      0,
      0.008,
      0,
    );
    // High-brass base cup + primer dot
    b.addGeo(
      this.pal.brassMat,
      new THREE.CylinderGeometry(0.0104, 0.0104, 0.016, 10),
      0,
      -0.02,
      0,
    );
    b.addGeo(
      this.pal.hardwareMetalMat,
      new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8),
      0,
      -0.028,
      0,
    );

    b.flushInto(group, this.trackGeo);
    group.rotation.x = Math.PI / 2;
    group.visible = false;
    return group;
  }

  private buildSpeedloaderProp(): THREE.Group {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    // Knurled speedloader aluminum cylinder + plunger button
    const knobGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.03, 10);
    knobGeo.rotateX(Math.PI / 2);
    b.addGeo(this.pal.bracerMat, knobGeo, 0, 0, 0.005);

    const plungerGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8);
    plungerGeo.rotateX(Math.PI / 2);
    b.addGeo(this.pal.hardwareMetalMat, plungerGeo, 0, 0, 0.022);

    // 6 Individual .50 brass+copper cartridges arranged radially
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const rx = Math.cos(ang) * 0.015;
      const ry = Math.sin(ang) * 0.015;
      const casing = new THREE.CylinderGeometry(0.0055, 0.0055, 0.03, 6);
      casing.rotateX(Math.PI / 2);
      b.addGeo(this.pal.brassMat, casing, rx, ry, -0.022);

      const tip = new THREE.CylinderGeometry(0.0032, 0.0052, 0.014, 6);
      tip.rotateX(Math.PI / 2);
      b.addGeo(this.pal.copperMat, tip, rx, ry, -0.043);
    }

    b.flushInto(group, this.trackGeo);
    group.visible = false;
    return group;
  }

  private buildFragGrenadeProp(): { group: THREE.Group; pinGroup: THREE.Group } {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    // Segmented voxel-ribbed olive frag body + safety spoon lever
    const body = createLatheGeo(
      [
        [0, -0.044],
        [0.022, -0.042],
        [0.034, -0.026],
        [0.037, 0.0],
        [0.034, 0.024],
        [0.018, 0.04],
        [0.018, 0.052],
        [0, 0.052],
      ],
      10,
      'y',
    );
    b.addGeo(this.pal.fragOliveMat, body);
    // Horizontal & vertical fragmentation bands
    b.addBox(this.pal.knuckleArmorMat, 0.076, 0.008, 0.076, 0, 0.016, 0);
    b.addBox(this.pal.knuckleArmorMat, 0.076, 0.008, 0.076, 0, -0.016, 0);
    // Safety spoon lever
    b.addBevelBox(this.pal.hardwareMetalMat, 0.016, 0.056, 0.014, 0.002, 0, 0.026, -0.034, 0.16, 0, 0);
    b.addBevelBox(this.pal.hardwareMetalMat, 0.024, 0.014, 0.028, 0.002, 0, 0.054, -0.008);

    b.flushInto(group, this.trackGeo);

    // Animated pull-pin + ring
    const pinGroup = new THREE.Group();
    pinGroup.position.set(0.018, 0.048, 0.01);
    const pb = new VoxelBatchBuilder();
    pb.addGeo(this.pal.brassMat, new THREE.TorusGeometry(0.014, 0.003, 6, 12), 0.012, 0, 0, 0, Math.PI / 3, 0);
    pb.addBox(this.pal.brassMat, 0.022, 0.004, 0.004, 0, 0, 0);
    pb.flushInto(pinGroup, this.trackGeo);
    group.add(pinGroup);

    group.visible = false;
    return { group, pinGroup };
  }

  private buildEmpGrenadeProp(): { group: THREE.Group; pinGroup: THREE.Group } {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    b.addGeo(this.pal.bracerMat, new THREE.CylinderGeometry(0.027, 0.027, 0.082, 10));
    b.addGeo(this.pal.accentChronoMat, new THREE.CylinderGeometry(0.03, 0.03, 0.016, 10), 0, 0.018, 0);
    b.addGeo(this.pal.accentChronoMat, new THREE.CylinderGeometry(0.03, 0.03, 0.016, 10), 0, -0.018, 0);
    b.addBox(this.pal.copperMat, 0.062, 0.054, 0.01, 0, 0, 0);

    b.flushInto(group, this.trackGeo);

    const pinGroup = new THREE.Group();
    pinGroup.position.set(0.016, 0.044, 0.008);
    const pb = new VoxelBatchBuilder();
    pb.addGeo(this.pal.hardwareMetalMat, new THREE.TorusGeometry(0.013, 0.003, 6, 12), 0.01, 0, 0, 0, Math.PI / 3, 0);
    pb.flushInto(pinGroup, this.trackGeo);
    group.add(pinGroup);

    group.visible = false;
    return { group, pinGroup };
  }

  private buildThermiteGrenadeProp(): { group: THREE.Group; pinGroup: THREE.Group } {
    const group = new THREE.Group();
    const b = new VoxelBatchBuilder();

    b.addGeo(this.pal.bracerMat, new THREE.CylinderGeometry(0.029, 0.031, 0.084, 6));
    b.addBox(this.pal.thermiteGlowMat, 0.064, 0.018, 0.064, 0, 0, 0);
    b.addBevelBox(this.pal.hardwareMetalMat, 0.036, 0.018, 0.036, 0.002, 0, 0.048, 0);

    b.flushInto(group, this.trackGeo);

    const pinGroup = new THREE.Group();
    pinGroup.position.set(0.018, 0.048, 0.01);
    const pb = new VoxelBatchBuilder();
    pb.addGeo(this.pal.brassMat, new THREE.TorusGeometry(0.013, 0.003, 6, 12), 0.01, 0, 0, 0, Math.PI / 3, 0);
    pb.flushInto(pinGroup, this.trackGeo);
    group.add(pinGroup);

    group.visible = false;
    return { group, pinGroup };
  }
}

/**
 * Multi-beat TaCZ Animation Keyframe Track System.
 * Evaluates smooth piecewise-cubic hand position offsets, wrist Euler angles,
 * trigger-discipline index curl, grip-slab curl, thumb clamp, and prop visibility
 * across every weapon, reload type (tactical vs empty), inspect beat, and grenade throw.
 */
interface HandPoseKeyframe {
  t: number; // normalized [0..1]
  // Target anchor: 'leftGrip' | 'magGrip' | 'boltRack' | 'cameraSpace'
  anchor: 'leftGrip' | 'magGrip' | 'boltRack' | 'cameraSpace';
  offX: number;
  offY: number;
  offZ: number;
  eulerX: number;
  eulerY: number;
  eulerZ: number;
  indexCurl: number;
  gripCurl: number;
  thumbCurl: number;
  wristPitch: number;
  wristRoll: number;
  showProp: boolean;
}

const CARBINE_EMPTY_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.28, eulerZ: Math.PI * 0.68, indexCurl: 0.92, gripCurl: 1.05, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.09, anchor: 'magGrip', offX: 0.0, offY: 0.004, offZ: 0.0, eulerX: 0.18, eulerY: -0.25, eulerZ: Math.PI * 0.56, indexCurl: 0.72, gripCurl: 0.88, thumbCurl: 0.68, wristPitch: -0.14, wristRoll: -0.08, showProp: false },
  { t: 0.24, anchor: 'magGrip', offX: -0.014, offY: -0.095, offZ: 0.012, eulerX: 0.24, eulerY: -0.28, eulerZ: Math.PI * 0.52, indexCurl: 0.68, gripCurl: 0.82, thumbCurl: 0.62, wristPitch: -0.18, wristRoll: -0.12, showProp: false },
  { t: 0.34, anchor: 'magGrip', offX: -0.045, offY: -0.22, offZ: 0.025, eulerX: 0.26, eulerY: -0.24, eulerZ: Math.PI * 0.50, indexCurl: 0.45, gripCurl: 0.52, thumbCurl: 0.35, wristPitch: -0.12, wristRoll: -0.06, showProp: false },
  { t: 0.43, anchor: 'magGrip', offX: -0.038, offY: -0.21, offZ: 0.022, eulerX: 0.20, eulerY: -0.26, eulerZ: Math.PI * 0.56, indexCurl: 0.74, gripCurl: 0.90, thumbCurl: 0.72, wristPitch: -0.16, wristRoll: -0.08, showProp: true },
  { t: 0.56, anchor: 'magGrip', offX: -0.004, offY: -0.038, offZ: 0.004, eulerX: 0.18, eulerY: -0.25, eulerZ: Math.PI * 0.56, indexCurl: 0.76, gripCurl: 0.92, thumbCurl: 0.74, wristPitch: -0.14, wristRoll: -0.08, showProp: true },
  { t: 0.62, anchor: 'magGrip', offX: 0.0, offY: 0.008, offZ: 0.0, eulerX: 0.16, eulerY: -0.24, eulerZ: Math.PI * 0.57, indexCurl: 0.78, gripCurl: 0.95, thumbCurl: 0.72, wristPitch: -0.10, wristRoll: -0.06, showProp: false },
  { t: 0.70, anchor: 'boltRack', offX: 0.004, offY: 0.006, offZ: -0.008, eulerX: 0.05, eulerY: -0.22, eulerZ: Math.PI * 0.62, indexCurl: 1.05, gripCurl: 0.78, thumbCurl: 0.34, wristPitch: -0.22, wristRoll: 0.14, showProp: false },
  { t: 0.78, anchor: 'boltRack', offX: 0.002, offY: 0.002, offZ: 0.068, eulerX: 0.02, eulerY: -0.24, eulerZ: Math.PI * 0.64, indexCurl: 1.12, gripCurl: 0.85, thumbCurl: 0.32, wristPitch: -0.26, wristRoll: 0.16, showProp: false },
  { t: 0.85, anchor: 'boltRack', offX: -0.006, offY: -0.008, offZ: 0.022, eulerX: 0.06, eulerY: -0.24, eulerZ: Math.PI * 0.65, indexCurl: 0.62, gripCurl: 0.65, thumbCurl: 0.38, wristPitch: -0.12, wristRoll: 0.06, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.28, eulerZ: Math.PI * 0.68, indexCurl: 0.92, gripCurl: 1.05, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

const CARBINE_TACTICAL_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.28, eulerZ: Math.PI * 0.68, indexCurl: 0.92, gripCurl: 1.05, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.12, anchor: 'magGrip', offX: 0.0, offY: 0.002, offZ: 0.0, eulerX: 0.18, eulerY: -0.25, eulerZ: Math.PI * 0.56, indexCurl: 0.74, gripCurl: 0.90, thumbCurl: 0.70, wristPitch: -0.14, wristRoll: -0.08, showProp: false },
  { t: 0.34, anchor: 'magGrip', offX: -0.028, offY: -0.165, offZ: 0.016, eulerX: 0.22, eulerY: -0.27, eulerZ: Math.PI * 0.54, indexCurl: 0.68, gripCurl: 0.82, thumbCurl: 0.62, wristPitch: -0.16, wristRoll: -0.10, showProp: false },
  { t: 0.45, anchor: 'magGrip', offX: -0.044, offY: -0.225, offZ: 0.022, eulerX: 0.22, eulerY: -0.25, eulerZ: Math.PI * 0.55, indexCurl: 0.74, gripCurl: 0.88, thumbCurl: 0.72, wristPitch: -0.15, wristRoll: -0.08, showProp: true },
  { t: 0.66, anchor: 'magGrip', offX: -0.004, offY: -0.045, offZ: 0.004, eulerX: 0.18, eulerY: -0.25, eulerZ: Math.PI * 0.56, indexCurl: 0.76, gripCurl: 0.92, thumbCurl: 0.74, wristPitch: -0.14, wristRoll: -0.08, showProp: true },
  { t: 0.75, anchor: 'magGrip', offX: 0.0, offY: 0.012, offZ: 0.0, eulerX: 0.16, eulerY: -0.25, eulerZ: Math.PI * 0.57, indexCurl: 0.80, gripCurl: 0.96, thumbCurl: 0.74, wristPitch: -0.10, wristRoll: -0.06, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.28, eulerZ: Math.PI * 0.68, indexCurl: 0.92, gripCurl: 1.05, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

const SMG_EMPTY_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.29, eulerZ: Math.PI * 0.66, indexCurl: 0.96, gripCurl: 1.08, thumbCurl: 0.58, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.10, anchor: 'magGrip', offX: 0.0, offY: 0.0, offZ: 0.0, eulerX: 0.24, eulerY: -0.22, eulerZ: Math.PI * 0.54, indexCurl: 0.78, gripCurl: 0.90, thumbCurl: 0.70, wristPitch: -0.14, wristRoll: -0.08, showProp: false },
  { t: 0.30, anchor: 'magGrip', offX: -0.025, offY: -0.18, offZ: -0.015, eulerX: 0.32, eulerY: -0.24, eulerZ: Math.PI * 0.51, indexCurl: 0.54, gripCurl: 0.64, thumbCurl: 0.44, wristPitch: -0.16, wristRoll: -0.10, showProp: false },
  { t: 0.42, anchor: 'magGrip', offX: -0.042, offY: -0.22, offZ: 0.012, eulerX: 0.26, eulerY: -0.22, eulerZ: Math.PI * 0.54, indexCurl: 0.78, gripCurl: 0.92, thumbCurl: 0.74, wristPitch: -0.15, wristRoll: -0.08, showProp: true },
  { t: 0.58, anchor: 'magGrip', offX: -0.002, offY: -0.02, offZ: 0.004, eulerX: 0.24, eulerY: -0.22, eulerZ: Math.PI * 0.54, indexCurl: 0.80, gripCurl: 0.95, thumbCurl: 0.74, wristPitch: -0.12, wristRoll: -0.06, showProp: true },
  { t: 0.64, anchor: 'magGrip', offX: 0.0, offY: 0.012, offZ: 0.006, eulerX: 0.20, eulerY: -0.22, eulerZ: Math.PI * 0.56, indexCurl: 0.82, gripCurl: 0.98, thumbCurl: 0.72, wristPitch: -0.08, wristRoll: -0.05, showProp: false },
  { t: 0.71, anchor: 'boltRack', offX: -0.004, offY: 0.0, offZ: -0.006, eulerX: 0.04, eulerY: -0.26, eulerZ: Math.PI * 0.64, indexCurl: 1.08, gripCurl: 0.82, thumbCurl: 0.36, wristPitch: -0.22, wristRoll: 0.14, showProp: false },
  { t: 0.80, anchor: 'boltRack', offX: -0.006, offY: 0.002, offZ: 0.054, eulerX: 0.02, eulerY: -0.28, eulerZ: Math.PI * 0.66, indexCurl: 1.14, gripCurl: 0.88, thumbCurl: 0.34, wristPitch: -0.26, wristRoll: 0.16, showProp: false },
  { t: 0.87, anchor: 'boltRack', offX: -0.012, offY: -0.01, offZ: 0.012, eulerX: 0.06, eulerY: -0.28, eulerZ: Math.PI * 0.66, indexCurl: 0.68, gripCurl: 0.74, thumbCurl: 0.42, wristPitch: -0.10, wristRoll: 0.04, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.29, eulerZ: Math.PI * 0.66, indexCurl: 0.96, gripCurl: 1.08, thumbCurl: 0.58, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

const SMG_TACTICAL_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.29, eulerZ: Math.PI * 0.66, indexCurl: 0.96, gripCurl: 1.08, thumbCurl: 0.58, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.12, anchor: 'magGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.24, eulerY: -0.22, eulerZ: Math.PI * 0.54, indexCurl: 0.78, gripCurl: 0.90, thumbCurl: 0.70, wristPitch: -0.14, wristRoll: -0.08, showProp: false },
  { t: 0.36, anchor: 'magGrip', offX: -0.032, offY: -0.185, offZ: -0.01, eulerX: 0.30, eulerY: -0.24, eulerZ: Math.PI * 0.52, indexCurl: 0.65, gripCurl: 0.78, thumbCurl: 0.56, wristPitch: -0.15, wristRoll: -0.09, showProp: false },
  { t: 0.48, anchor: 'magGrip', offX: -0.04, offY: -0.22, offZ: 0.012, eulerX: 0.25, eulerY: -0.22, eulerZ: Math.PI * 0.54, indexCurl: 0.78, gripCurl: 0.92, thumbCurl: 0.74, wristPitch: -0.15, wristRoll: -0.08, showProp: true },
  { t: 0.68, anchor: 'magGrip', offX: -0.002, offY: -0.024, offZ: 0.004, eulerX: 0.24, eulerY: -0.22, eulerZ: Math.PI * 0.54, indexCurl: 0.80, gripCurl: 0.96, thumbCurl: 0.74, wristPitch: -0.12, wristRoll: -0.06, showProp: true },
  { t: 0.76, anchor: 'magGrip', offX: 0, offY: 0.014, offZ: 0.005, eulerX: 0.20, eulerY: -0.22, eulerZ: Math.PI * 0.56, indexCurl: 0.82, gripCurl: 0.98, thumbCurl: 0.72, wristPitch: -0.08, wristRoll: -0.04, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.09, eulerY: -0.29, eulerZ: Math.PI * 0.66, indexCurl: 0.96, gripCurl: 1.08, thumbCurl: 0.58, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

const RAILGUN_EMPTY_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.08, eulerY: -0.27, eulerZ: Math.PI * 0.69, indexCurl: 0.90, gripCurl: 1.04, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.12, anchor: 'magGrip', offX: 0, offY: -0.004, offZ: 0, eulerX: 0.20, eulerY: -0.24, eulerZ: Math.PI * 0.55, indexCurl: 0.74, gripCurl: 0.92, thumbCurl: 0.68, wristPitch: -0.14, wristRoll: -0.08, showProp: false },
  { t: 0.34, anchor: 'magGrip', offX: -0.036, offY: -0.19, offZ: 0.02, eulerX: 0.28, eulerY: -0.26, eulerZ: Math.PI * 0.52, indexCurl: 0.55, gripCurl: 0.68, thumbCurl: 0.45, wristPitch: -0.16, wristRoll: -0.10, showProp: false },
  { t: 0.44, anchor: 'magGrip', offX: -0.045, offY: -0.23, offZ: 0.025, eulerX: 0.22, eulerY: -0.24, eulerZ: Math.PI * 0.55, indexCurl: 0.76, gripCurl: 0.94, thumbCurl: 0.74, wristPitch: -0.15, wristRoll: -0.08, showProp: true },
  { t: 0.58, anchor: 'magGrip', offX: -0.004, offY: -0.028, offZ: 0.004, eulerX: 0.20, eulerY: -0.24, eulerZ: Math.PI * 0.55, indexCurl: 0.78, gripCurl: 0.96, thumbCurl: 0.74, wristPitch: -0.12, wristRoll: -0.06, showProp: true },
  { t: 0.64, anchor: 'magGrip', offX: 0, offY: 0.01, offZ: 0, eulerX: 0.18, eulerY: -0.24, eulerZ: Math.PI * 0.56, indexCurl: 0.80, gripCurl: 0.98, thumbCurl: 0.72, wristPitch: -0.08, wristRoll: -0.04, showProp: false },
  { t: 0.72, anchor: 'boltRack', offX: 0, offY: 0.002, offZ: -0.005, eulerX: 0.05, eulerY: -0.24, eulerZ: Math.PI * 0.61, indexCurl: 1.05, gripCurl: 0.80, thumbCurl: 0.34, wristPitch: -0.22, wristRoll: 0.14, showProp: false },
  { t: 0.81, anchor: 'boltRack', offX: -0.004, offY: 0.004, offZ: 0.065, eulerX: 0.03, eulerY: -0.25, eulerZ: Math.PI * 0.63, indexCurl: 1.12, gripCurl: 0.86, thumbCurl: 0.32, wristPitch: -0.25, wristRoll: 0.16, showProp: false },
  { t: 0.88, anchor: 'boltRack', offX: -0.01, offY: -0.01, offZ: 0.015, eulerX: 0.06, eulerY: -0.26, eulerZ: Math.PI * 0.65, indexCurl: 0.68, gripCurl: 0.72, thumbCurl: 0.40, wristPitch: -0.10, wristRoll: 0.04, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.08, eulerY: -0.27, eulerZ: Math.PI * 0.69, indexCurl: 0.90, gripCurl: 1.04, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

const RAILGUN_TACTICAL_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.08, eulerY: -0.27, eulerZ: Math.PI * 0.69, indexCurl: 0.90, gripCurl: 1.04, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.14, anchor: 'magGrip', offX: 0, offY: -0.004, offZ: 0, eulerX: 0.20, eulerY: -0.24, eulerZ: Math.PI * 0.55, indexCurl: 0.74, gripCurl: 0.92, thumbCurl: 0.68, wristPitch: -0.14, wristRoll: -0.08, showProp: false },
  { t: 0.38, anchor: 'magGrip', offX: -0.035, offY: -0.18, offZ: 0.018, eulerX: 0.26, eulerY: -0.25, eulerZ: Math.PI * 0.53, indexCurl: 0.64, gripCurl: 0.78, thumbCurl: 0.56, wristPitch: -0.16, wristRoll: -0.09, showProp: false },
  { t: 0.50, anchor: 'magGrip', offX: -0.044, offY: -0.225, offZ: 0.022, eulerX: 0.22, eulerY: -0.24, eulerZ: Math.PI * 0.55, indexCurl: 0.76, gripCurl: 0.94, thumbCurl: 0.74, wristPitch: -0.15, wristRoll: -0.08, showProp: true },
  { t: 0.68, anchor: 'magGrip', offX: -0.002, offY: -0.025, offZ: 0.004, eulerX: 0.20, eulerY: -0.24, eulerZ: Math.PI * 0.55, indexCurl: 0.78, gripCurl: 0.96, thumbCurl: 0.74, wristPitch: -0.12, wristRoll: -0.06, showProp: true },
  { t: 0.77, anchor: 'magGrip', offX: 0, offY: 0.012, offZ: 0, eulerX: 0.18, eulerY: -0.24, eulerZ: Math.PI * 0.56, indexCurl: 0.80, gripCurl: 0.98, thumbCurl: 0.72, wristPitch: -0.08, wristRoll: -0.04, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.08, eulerY: -0.27, eulerZ: Math.PI * 0.69, indexCurl: 0.90, gripCurl: 1.04, thumbCurl: 0.56, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

const REVOLVER_RELOAD_KEYS: HandPoseKeyframe[] = [
  { t: 0.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.28, eulerY: -0.34, eulerZ: Math.PI * 0.45, indexCurl: 0.84, gripCurl: 1.06, thumbCurl: 0.72, wristPitch: -0.05, wristRoll: 0, showProp: false },
  { t: 0.14, anchor: 'boltRack', offX: 0.002, offY: 0.004, offZ: 0.004, eulerX: 0.16, eulerY: -0.26, eulerZ: Math.PI * 0.52, indexCurl: 0.42, gripCurl: 0.54, thumbCurl: 0.88, wristPitch: 0.04, wristRoll: -0.08, showProp: false },
  { t: 0.22, anchor: 'boltRack', offX: -0.014, offY: 0.004, offZ: -0.025, eulerX: 0.12, eulerY: -0.28, eulerZ: Math.PI * 0.54, indexCurl: 0.55, gripCurl: 0.65, thumbCurl: 0.85, wristPitch: -0.10, wristRoll: 0.08, showProp: false },
  { t: 0.30, anchor: 'boltRack', offX: -0.016, offY: 0.002, offZ: 0.012, eulerX: 0.12, eulerY: -0.28, eulerZ: Math.PI * 0.54, indexCurl: 0.62, gripCurl: 0.72, thumbCurl: 0.88, wristPitch: -0.18, wristRoll: 0.10, showProp: false },
  { t: 0.44, anchor: 'boltRack', offX: -0.058, offY: -0.215, offZ: 0.02, eulerX: 0.18, eulerY: -0.34, eulerZ: Math.PI * 0.56, indexCurl: 0.72, gripCurl: 0.86, thumbCurl: 0.74, wristPitch: -0.14, wristRoll: -0.10, showProp: true },
  { t: 0.58, anchor: 'boltRack', offX: -0.026, offY: -0.012, offZ: 0.044, eulerX: 0.16, eulerY: -0.34, eulerZ: Math.PI * 0.56, indexCurl: 0.76, gripCurl: 0.90, thumbCurl: 0.78, wristPitch: -0.16, wristRoll: -0.12, showProp: true },
  { t: 0.68, anchor: 'boltRack', offX: -0.024, offY: -0.006, offZ: 0.018, eulerX: 0.16, eulerY: -0.34, eulerZ: Math.PI * 0.64, indexCurl: 0.78, gripCurl: 0.92, thumbCurl: 0.80, wristPitch: -0.18, wristRoll: -0.18, showProp: false },
  { t: 0.78, anchor: 'boltRack', offX: -0.032, offY: 0.002, offZ: 0.008, eulerX: 0.12, eulerY: -0.28, eulerZ: Math.PI * 0.50, indexCurl: 0.62, gripCurl: 0.84, thumbCurl: 0.64, wristPitch: -0.14, wristRoll: 0.14, showProp: false },
  { t: 0.86, anchor: 'boltRack', offX: -0.01, offY: -0.025, offZ: 0.035, eulerX: 0.22, eulerY: -0.32, eulerZ: Math.PI * 0.48, indexCurl: 0.76, gripCurl: 0.96, thumbCurl: 0.68, wristPitch: -0.08, wristRoll: 0.06, showProp: false },
  { t: 1.0, anchor: 'leftGrip', offX: 0, offY: 0, offZ: 0, eulerX: 0.28, eulerY: -0.34, eulerZ: Math.PI * 0.45, indexCurl: 0.84, gripCurl: 1.06, thumbCurl: 0.72, wristPitch: -0.05, wristRoll: 0, showProp: false },
];

class TaCZChoreographyEngine {
  private _vA = new THREE.Vector3();
  private _vB = new THREE.Vector3();
  private _vC = new THREE.Vector3();

  private sampleKeyframeTrack(
    keys: HandPoseKeyframe[],
    t: number,
    leftGripPos: THREE.Vector3,
    magGripPos: THREE.Vector3,
    boltRackPos: THREE.Vector3,
    outAnchorPos: THREE.Vector3,
    outPose: HandTargetPose,
  ): boolean {
    const clampedT = clamp01(t);
    let idxA = 0;
    let idxB = keys.length - 1;
    for (let i = 0; i < keys.length - 1; i++) {
      if (clampedT >= keys[i].t && clampedT <= keys[i + 1].t) {
        idxA = i;
        idxB = i + 1;
        break;
      }
    }

    const kA = keys[idxA];
    const kB = keys[idxB];
    const span = Math.max(0.0001, kB.t - kA.t);
    const localU = smooth01((clampedT - kA.t) / span);

    const resolveAnchor = (
      anchor: HandPoseKeyframe['anchor'],
      out: THREE.Vector3,
    ): void => {
      if (anchor === 'magGrip') out.copy(magGripPos);
      else if (anchor === 'boltRack') out.copy(boltRackPos);
      else out.copy(leftGripPos);
    };

    resolveAnchor(kA.anchor, this._vA);
    resolveAnchor(kB.anchor, this._vB);

    this._vA.x += kA.offX;
    this._vA.y += kA.offY;
    this._vA.z += kA.offZ;
    this._vB.x += kB.offX;
    this._vB.y += kB.offY;
    this._vB.z += kB.offZ;

    outAnchorPos.lerpVectors(this._vA, this._vB, localU);

    outPose.posOffsetX = 0;
    outPose.posOffsetY = 0;
    outPose.posOffsetZ = 0;
    outPose.eulerX = THREE.MathUtils.lerp(kA.eulerX, kB.eulerX, localU);
    outPose.eulerY = THREE.MathUtils.lerp(kA.eulerY, kB.eulerY, localU);
    outPose.eulerZ = THREE.MathUtils.lerp(kA.eulerZ, kB.eulerZ, localU);
    outPose.indexCurl = THREE.MathUtils.lerp(kA.indexCurl, kB.indexCurl, localU);
    outPose.gripCurl = THREE.MathUtils.lerp(kA.gripCurl, kB.gripCurl, localU);
    outPose.thumbCurl = THREE.MathUtils.lerp(kA.thumbCurl, kB.thumbCurl, localU);
    outPose.wristPitch = THREE.MathUtils.lerp(kA.wristPitch, kB.wristPitch, localU);
    outPose.wristRoll = THREE.MathUtils.lerp(kA.wristRoll, kB.wristRoll, localU);
    outPose.blendRate = 30;

    return localU < 0.5 ? kA.showProp : kB.showProp;
  }

  public evaluateReloadLeftHand(
    weaponId: WeaponId,
    t: number,
    isEmpty: boolean,
    leftGripPos: THREE.Vector3,
    magGripPos: THREE.Vector3,
    boltRackPos: THREE.Vector3,
    outAnchorPos: THREE.Vector3,
    outPose: HandTargetPose,
  ): {
    propKind: 'carbineMag' | 'smgMag' | 'railgunCell' | 'shell' | 'speedloader' | 'none';
  } {
    const arch = getWeaponArchetype(weaponId);
    if (arch === 'pump_shotgun' || arch === 'double_barrel') {
      const showShell = this.evaluateShotgunReload(
        t,
        isEmpty,
        leftGripPos,
        magGripPos,
        outAnchorPos,
        outPose,
      );
      return { propKind: showShell ? 'shell' : 'none' };
    }

    if (arch === 'revolver') {
      const showLoader = this.sampleKeyframeTrack(
        REVOLVER_RELOAD_KEYS,
        t,
        leftGripPos,
        magGripPos,
        boltRackPos,
        outAnchorPos,
        outPose,
      );
      return { propKind: showLoader ? 'speedloader' : 'none' };
    }

    if (arch === 'smg' || arch === 'p90' || arch === 'pistol') {
      const keys = isEmpty ? SMG_EMPTY_RELOAD_KEYS : SMG_TACTICAL_RELOAD_KEYS;
      const showMag = this.sampleKeyframeTrack(
        keys,
        t,
        leftGripPos,
        magGripPos,
        boltRackPos,
        outAnchorPos,
        outPose,
      );
      return { propKind: showMag ? 'smgMag' : 'none' };
    }

    if (arch === 'railgun') {
      const keys = isEmpty ? RAILGUN_EMPTY_RELOAD_KEYS : RAILGUN_TACTICAL_RELOAD_KEYS;
      const showCell = this.sampleKeyframeTrack(
        keys,
        t,
        leftGripPos,
        magGripPos,
        boltRackPos,
        outAnchorPos,
        outPose,
      );
      return { propKind: showCell ? 'railgunCell' : 'none' };
    }

    const keys = isEmpty ? CARBINE_EMPTY_RELOAD_KEYS : CARBINE_TACTICAL_RELOAD_KEYS;
    const showMag = this.sampleKeyframeTrack(
      keys,
      t,
      leftGripPos,
      magGripPos,
      boltRackPos,
      outAnchorPos,
      outPose,
    );
    return { propKind: showMag ? 'carbineMag' : 'none' };
  }

  private evaluateShotgunReload(
    t: number,
    isEmpty: boolean,
    leftGripPos: THREE.Vector3,
    magGripPos: THREE.Vector3,
    outAnchorPos: THREE.Vector3,
    outPose: HandTargetPose,
  ): boolean {
    const loopEnd = isEmpty ? 0.70 : 0.86;
    outPose.blendRate = 28;

    if (t < 0.14) {
      // Drop from pump down to side-saddle shell carrier
      const u = smooth01(t / 0.14);
      this._vA.copy(magGripPos).add(this._vC.set(-0.042, -0.14, 0.036));
      outAnchorPos.lerpVectors(leftGripPos, this._vA, u);
      outPose.eulerX = THREE.MathUtils.lerp(0.06, 0.22, u);
      outPose.eulerY = THREE.MathUtils.lerp(-0.22, -0.15, u);
      outPose.eulerZ = THREE.MathUtils.lerp(Math.PI * 0.73, Math.PI * 0.88, u);
      outPose.indexCurl = THREE.MathUtils.lerp(0.88, 0.82, u);
      outPose.gripCurl = THREE.MathUtils.lerp(1.02, 0.62, u);
      outPose.thumbCurl = THREE.MathUtils.lerp(0.54, 0.82, u);
      outPose.wristPitch = THREE.MathUtils.lerp(-0.05, -0.18, u);
      outPose.wristRoll = THREE.MathUtils.lerp(0, -0.12, u);
      return false;
    }

    if (t < loopEnd) {
      // Rhythmic 3-shell tube-fed insertion cycle
      const cycle = ((t - 0.14) / (loopEnd - 0.14)) * 3.0;
      const localT = cycle % 1.0;
      const stuffCurve = Math.sin(localT * Math.PI);
      const thumbPush = pulseWindow(localT, 0.35, 0.85);

      outAnchorPos.copy(magGripPos);
      outAnchorPos.x += -0.034 + stuffCurve * 0.028;
      outAnchorPos.y += -0.118 + stuffCurve * 0.106;
      outAnchorPos.z += 0.012 - stuffCurve * 0.01;

      outPose.eulerX = 0.22 - thumbPush * 0.08;
      outPose.eulerY = -0.15;
      outPose.eulerZ = Math.PI * 0.88;
      outPose.indexCurl = 0.85 - thumbPush * 0.25;
      outPose.gripCurl = 0.62;
      outPose.thumbCurl = 0.78 + thumbPush * 0.32;
      outPose.wristPitch = -0.18 - thumbPush * 0.08;
      outPose.wristRoll = -0.12;
      return localT < 0.78;
    }

    if (isEmpty && t < 0.90) {
      // Empty reload: snap onto forend pump and rack back & forth cleanly
      const rackU = (t - loopEnd) / (0.90 - loopEnd);
      const grabBlend = windowRamp(rackU, 0.0, 0.28);
      outAnchorPos.lerpVectors(magGripPos, leftGripPos, grabBlend);
      outPose.eulerX = THREE.MathUtils.lerp(0.18, 0.08, grabBlend);
      outPose.eulerY = THREE.MathUtils.lerp(-0.16, -0.22, grabBlend);
      outPose.eulerZ = THREE.MathUtils.lerp(Math.PI * 0.84, Math.PI * 0.72, grabBlend);
      outPose.indexCurl = 1.05;
      outPose.gripCurl = 1.16;
      outPose.thumbCurl = 0.72;
      outPose.wristPitch = -0.14 - pulseWindow(rackU, 0.25, 0.85) * 0.14;
      outPose.wristRoll = 0.08;
      return false;
    }

    // Smooth recovery to idle support grip
    const endStart = isEmpty ? 0.90 : 0.86;
    const recU = smooth01((t - endStart) / Math.max(0.01, 1.0 - endStart));
    this._vA.copy(magGripPos).add(this._vC.set(-0.02, -0.06, 0.01));
    outAnchorPos.lerpVectors(isEmpty ? leftGripPos : this._vA, leftGripPos, recU);
    outPose.eulerX = 0.06;
    outPose.eulerY = -0.22;
    outPose.eulerZ = Math.PI * 0.73;
    outPose.indexCurl = 0.88;
    outPose.gripCurl = 1.02;
    outPose.thumbCurl = 0.54;
    outPose.wristPitch = -0.05;
    outPose.wristRoll = 0;
    return false;
  }

  public evaluateInspectLeftHand(
    weaponId: WeaponId,
    t: number,
    leftGripPos: THREE.Vector3,
    boltRackPos: THREE.Vector3,
    outAnchorPos: THREE.Vector3,
    outPose: HandTargetPose,
  ): void {
    const profile = getGripProfile(weaponId);
    const arch = getWeaponArchetype(weaponId);
    outPose.blendRate = 20;

    if (
      arch !== 'revolver' &&
      arch !== 'pump_shotgun' &&
      arch !== 'double_barrel' &&
      arch !== 'launcher' &&
      t > 0.44 &&
      t < 0.72
    ) {
      // Mid-inspect brass-check bolt peek: left hand slides up and nudges charging handle
      const peek = pulseWindow(t, 0.44, 0.72);
      outAnchorPos.lerpVectors(leftGripPos, boltRackPos, Math.min(1, peek * 1.25));
      outAnchorPos.z += peek * 0.024;
      outPose.eulerX = THREE.MathUtils.lerp(profile.leftEuler[0], profile.rackHoldEuler[0], peek);
      outPose.eulerY = THREE.MathUtils.lerp(profile.leftEuler[1], profile.rackHoldEuler[1], peek);
      outPose.eulerZ = THREE.MathUtils.lerp(profile.leftEuler[2], profile.rackHoldEuler[2], peek);
      outPose.indexCurl = THREE.MathUtils.lerp(0.32, 1.04, peek);
      outPose.gripCurl = THREE.MathUtils.lerp(0.45, 0.78, peek);
      outPose.thumbCurl = 0.32;
      outPose.wristPitch = -0.20 * peek;
      outPose.wristRoll = 0.12 * peek;
      return;
    }

    // Relaxed open palm drop during weapon profile inspection
    const dropEnv = trapezoidWindow(t, 0.06, 0.22, 0.78, 0.94);
    outAnchorPos.copy(leftGripPos);
    outAnchorPos.x -= 0.052 * dropEnv;
    outAnchorPos.y -= 0.064 * dropEnv;
    outAnchorPos.z += 0.024 * dropEnv;

    outPose.eulerX = profile.leftEuler[0] + 0.14 * dropEnv;
    outPose.eulerY = profile.leftEuler[1] - 0.08 * dropEnv;
    outPose.eulerZ = profile.leftEuler[2] - 0.12 * dropEnv;
    outPose.indexCurl = THREE.MathUtils.lerp(profile.leftIndexCurl, 0.28, dropEnv);
    outPose.gripCurl = THREE.MathUtils.lerp(profile.leftGripCurl, 0.36, dropEnv);
    outPose.thumbCurl = THREE.MathUtils.lerp(profile.leftThumbCurl, 0.18, dropEnv);
    outPose.wristPitch = 0.06 * dropEnv;
    outPose.wristRoll = -0.06 * dropEnv;
  }

  public evaluateGrenadeLeftHand(
    isAiming: boolean,
    throwRatio: number,
    cookElapsed: number,
    outAnchorPos: THREE.Vector3,
    outPose: HandTargetPose,
  ): { showGrenade: boolean; pinPullOffset: number } {
    outPose.blendRate = 24;

    if (throwRatio > 0.02) {
      // Snappy forward TaCZ throw whip + open-palm release follow-through
      const swing = Math.sin(throwRatio * Math.PI);
      const follow = easeOutCubic(clamp01((throwRatio - 0.42) / 0.58));

      outAnchorPos.set(
        -0.19 + swing * 0.16,
        -0.16 + swing * 0.18 - follow * 0.06,
        -0.37 - swing * 0.30,
      );
      outPose.eulerX = -0.34 + swing * 0.96;
      outPose.eulerY = -0.14 + follow * 0.18;
      outPose.eulerZ = 0.44 - follow * 0.22;

      const released = throwRatio > 0.44;
      outPose.indexCurl = released ? 0.18 : 0.82;
      outPose.gripCurl = released ? 0.22 : 0.88;
      outPose.thumbCurl = released ? 0.14 : 0.62;
      outPose.wristPitch = released ? 0.28 : -0.12;
      outPose.wristRoll = 0.04;
      return { showGrenade: !released, pinPullOffset: 1.0 };
    }

    if (isAiming) {
      // 0..0.22s quick pin-pull jerk, then tense cocked throw-ready stance with breathing sway
      const pinPull = smooth01(clamp01(cookElapsed / 0.22));
      const tensionSway = Math.sin(cookElapsed * 5.2) * 0.004;
      const tensionJitter = Math.cos(cookElapsed * 9.0) * 0.002;

      outAnchorPos.set(
        -0.215 + tensionJitter,
        -0.168 + tensionSway + (1 - pinPull) * 0.018,
        -0.355 - pinPull * 0.02,
      );
      outPose.eulerX = 0.28 + (1 - pinPull) * 0.14;
      outPose.eulerY = -0.30;
      outPose.eulerZ = Math.PI * 0.52;
      outPose.indexCurl = 0.84;
      outPose.gripCurl = 0.92;
      outPose.thumbCurl = 0.68;
      outPose.wristPitch = 0.08;
      outPose.wristRoll = 0.04;
      return { showGrenade: true, pinPullOffset: pinPull };
    }

    return { showGrenade: false, pinPullOffset: 0 };
  }
}

/**
 * 16x16 Voxel Surface Relief Synthesizer & Pixel-Height Emitter.
 * Generates layered 3D Minecraft skin pixel reliefs (tactical honeycomb grip tiles,
 * forearm ballistic stripes, chem-light beacon bar, knuckle vent slots, and stitched
 * glove seam ridges) batched directly into `VoxelBatchBuilder` so every millimeter of
 * the MC TaCZ block arm pops with physical depth at zero extra draw calls.
 */
class VoxelSurfaceReliefEmitter {
  public static emitKnuckleVentGrid(
    b: VoxelBatchBuilder,
    armorMat: THREE.Material,
    trimMat: THREE.Material,
    side: 1 | -1,
    centerY: number,
    centerZ: number,
  ): void {
    // 4 stepped voxel knuckle louver ribs + micro vent pins across dorsal ridge
    for (let col = 0; col < 4; col++) {
      const x = (-0.025 + col * 0.0168) * side;
      b.addBevelBox(armorMat, 0.013, 0.005, 0.011, 0.001, x, centerY + 0.004, centerZ - 0.006);
      b.addBox(trimMat, 0.007, 0.004, 0.005, x, centerY + 0.006, centerZ + 0.005);
    }
  }

  public static emitPalmHexGripPads(
    b: VoxelBatchBuilder,
    palmMat: THREE.Material,
    ridgeMat: THREE.Material,
    side: 1 | -1,
    palmY: number,
  ): void {
    // 3x3 tactile stepped voxel rubber traction grid on palm face
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const px = (-0.018 + col * 0.018) * side;
        const pz = -0.032 - row * 0.017;
        const raised = (row + col) % 2 === 0;
        b.addBox(
          raised ? ridgeMat : palmMat,
          0.012,
          raised ? 0.005 : 0.0035,
          0.012,
          px,
          palmY - 0.0035,
          pz,
        );
      }
    }
  }

  public static emitForearmTacticalTelemetry(
    b: VoxelBatchBuilder,
    housingMat: THREE.Material,
    metalMat: THREE.Material,
    accentMat: THREE.Material,
    side: 1 | -1,
    armW: number,
    armH: number,
  ): void {
    // Outer forearm tactical rail/cable guide clip + micro status node
    const railX = side * (armW * 0.5 + 0.004);
    b.addBevelBox(housingMat, 0.009, 0.022, 0.088, 0.0015, railX, 0.006, -0.102);
    for (let slot = 0; slot < 4; slot++) {
      b.addBox(
        metalMat,
        0.006,
        0.01,
        0.01,
        railX + side * 0.004,
        0.006,
        -0.072 - slot * 0.02,
      );
    }
    // Micro recessed indicator dot on bracer side
    b.addBox(accentMat, 0.003, 0.007, 0.014, railX + side * 0.005, 0.014, -0.095);
    // Underside padded forearm cuff cushion blocks
    b.addBevelBox(housingMat, armW * 0.72, 0.008, 0.082, 0.0015, 0, -armH * 0.5 - 0.002, -0.098);
  }

  public static emitBicepChemLightAndPouch(
    b: VoxelBatchBuilder,
    pouchMat: THREE.Material,
    metalMat: THREE.Material,
    glowMat: THREE.Material,
    side: 1 | -1,
    armW: number,
  ): void {
    const outerX = side * (armW * 0.5 + 0.006);
    // Compact sleeve utility flap + buckle
    b.addBevelBox(pouchMat, 0.012, 0.036, 0.052, 0.0015, outerX, -0.004, -0.128);
    b.addBox(metalMat, 0.006, 0.012, 0.012, outerX + side * 0.006, 0.006, -0.128);
    // Clip-on tactical cyan/amber marker tube along sleeve pocket
    b.addBox(glowMat, 0.006, 0.007, 0.038, outerX + side * 0.005, -0.016, -0.128);
  }
}

/**
 * Critically-damped micro-spring specialized for hand recoil/slap/draw impulses.
 * Sub-steps internally so fast frame spikes never blow up spring velocity.
 */
class HandMicroSpring {
  public value = 0;
  public velocity = 0;
  public target = 0;

  public reset(val = 0): void {
    this.value = val;
    this.velocity = 0;
    this.target = val;
  }

  public impulse(dv: number): void {
    this.velocity += dv;
  }

  public step(dt: number, stiffness: number, dampingRatio: number): number {
    const clampedDt = Math.min(dt, 0.05);
    const subSteps = Math.max(1, Math.min(6, Math.ceil(clampedDt * 180)));
    const subDt = clampedDt / subSteps;
    const omega = Math.sqrt(Math.max(1, stiffness));
    const c = 2 * dampingRatio * omega;

    for (let i = 0; i < subSteps; i++) {
      const accel = stiffness * (this.target - this.value) - c * this.velocity;
      this.velocity += accel * subDt;
      this.value += this.velocity * subDt;
    }

    if (!Number.isFinite(this.value) || !Number.isFinite(this.velocity)) {
      this.value = this.target;
      this.velocity = 0;
    }
    return this.value;
  }
}

/**
 * Right-Hand TaCZ Choreography & Trigger-Discipline Solver.
 * Ensures the trigger hand feels alive and physical: lifting the index finger block
 * off the trigger during sprint/reload/inspect/grenade, pressing the mag release thumb
 * button during reload drops, stabilizing weapon twist during bolt racks and revolver
 * cylinder flicks, and bracing cleanly at low-ready while throwing grenades.
 */
class RightHandChoreographyEvaluator {
  public evaluate(
    weaponId: WeaponId,
    state: HandUpdateState,
    recoilImpulse: number,
    outPose: HandTargetPose,
  ): void {
    const profile = getGripProfile(weaponId);
    const ads = clamp01(state.adsBlend ?? 0);
    const sprint = clamp01(state.sprintBlend ?? 0);
    const slide = clamp01(state.slideBlend ?? 0);
    const movePhase = state.movePhase ?? 0;
    const moveRatio = clamp01(state.moveSpeedRatio ?? 0);

    // Base blended position/rotation between hip and ADS
    outPose.posOffsetX = THREE.MathUtils.lerp(
      profile.rightPosOffset[0],
      profile.rightAdsOffset[0],
      ads,
    );
    outPose.posOffsetY = THREE.MathUtils.lerp(
      profile.rightPosOffset[1],
      profile.rightAdsOffset[1],
      ads,
    );
    outPose.posOffsetZ = THREE.MathUtils.lerp(
      profile.rightPosOffset[2],
      profile.rightAdsOffset[2],
      ads,
    );

    outPose.eulerX = THREE.MathUtils.lerp(profile.rightEuler[0], profile.rightAdsEuler[0], ads);
    outPose.eulerY = THREE.MathUtils.lerp(profile.rightEuler[1], profile.rightAdsEuler[1], ads);
    outPose.eulerZ = THREE.MathUtils.lerp(profile.rightEuler[2], profile.rightAdsEuler[2], ads);

    // Sprint & slide bracing adjustments
    if (sprint > 0.01) {
      outPose.posOffsetX = THREE.MathUtils.lerp(
        outPose.posOffsetX,
        profile.rightSprintOffset[0],
        sprint,
      );
      outPose.posOffsetY = THREE.MathUtils.lerp(
        outPose.posOffsetY,
        profile.rightSprintOffset[1],
        sprint,
      );
      outPose.posOffsetZ = THREE.MathUtils.lerp(
        outPose.posOffsetZ,
        profile.rightSprintOffset[2],
        sprint,
      );
      outPose.eulerX = THREE.MathUtils.lerp(outPose.eulerX, profile.rightSprintEuler[0], sprint);
      outPose.eulerY = THREE.MathUtils.lerp(outPose.eulerY, profile.rightSprintEuler[1], sprint);
      outPose.eulerZ = THREE.MathUtils.lerp(outPose.eulerZ, profile.rightSprintEuler[2], sprint);
    }

    if (slide > 0.01) {
      outPose.eulerZ += 0.08 * slide;
      outPose.posOffsetY -= 0.004 * slide;
    }

    // Subtle hand breathing / locomotion cadence
    const swayAmt = (1 - ads * 0.78) * (0.0014 + moveRatio * 0.0022);
    outPose.posOffsetY += Math.sin(movePhase * 1.0) * swayAmt;
    outPose.posOffsetX += Math.cos(movePhase * 0.5) * swayAmt * 0.6;

    // Trigger discipline: lift right index finger slightly straight during sprint/reload/inspect/grenade
    const combatReady =
      !state.isReloading &&
      !state.isInspecting &&
      !state.isAimingGrenade &&
      state.grenadeThrowRatio <= 0.02 &&
      sprint < 0.35;

    const triggerPull = clamp01(state.triggerPull);
    if (combatReady) {
      outPose.indexCurl = THREE.MathUtils.lerp(
        profile.rightIndexRestCurl,
        profile.rightIndexFireCurl,
        triggerPull,
      );
    } else {
      // Straightened outside trigger guard (TaCZ tactical trigger discipline!)
      outPose.indexCurl = 0.08;
    }

    outPose.gripCurl = profile.rightGripCurl + triggerPull * 0.06;
    outPose.thumbCurl = profile.rightThumbCurl;
    outPose.wristPitch = -0.04 - triggerPull * 0.07 - recoilImpulse * 0.35;
    outPose.wristRoll = recoilImpulse * 0.14;
    outPose.blendRate = 32;

    // Reload choreography reactions on the right grip hand
    if (state.isReloading) {
      const t = clamp01(state.reloadProgress);
      const isEmpty = state.isEmptyReload ?? true;

      const arch = getWeaponArchetype(weaponId);
      if (arch === 'revolver') {
        // Thumb presses cylinder release latch -> wrist rotates smoothly -> snaps to flick shut
        const latchPress = pulseWindow(t, 0.04, 0.20);
        const ejectTip = pulseWindow(t, 0.18, 0.36);
        const flickSnap = pulseWindow(t, 0.72, 0.88);
        outPose.thumbCurl += latchPress * 0.42;
        outPose.wristPitch += ejectTip * 0.14 - flickSnap * 0.12;
        outPose.wristRoll += latchPress * 0.08 - flickSnap * 0.22;
      } else if (arch === 'pump_shotgun' || arch === 'double_barrel') {
        // Right hand braces stock firmly during sideways loading & dips on pump rack
        const gateRoll = trapezoidWindow(t, 0.04, 0.16, isEmpty ? 0.68 : 0.82, 0.94);
        const rackDip = isEmpty ? pulseWindow(t, 0.70, 0.90) : 0;
        outPose.wristRoll -= gateRoll * 0.08;
        outPose.wristPitch -= rackDip * 0.14;
        outPose.posOffsetZ += rackDip * 0.01;
      } else {
        // Carbine / SMG / Railgun: index/thumb mag-release tap -> mag slap upward nudge -> bolt rack brace
        const magReleaseTap = pulseWindow(t, 0.02, 0.16);
        const slapT = isEmpty ? 0.58 : 0.70;
        const insertNudge = pulseWindow(t, slapT - 0.06, slapT + 0.08);
        const rackBrace = isEmpty ? pulseWindow(t, 0.68, 0.86) : 0;

        outPose.thumbCurl += magReleaseTap * 0.32;
        outPose.indexCurl = magReleaseTap > 0.1 ? 0.16 : outPose.indexCurl;
        outPose.wristPitch += insertNudge * 0.10 - rackBrace * 0.11;
        outPose.wristRoll -= insertNudge * 0.06 - rackBrace * 0.10;
        outPose.posOffsetY += insertNudge * 0.008;
        outPose.posOffsetZ += rackBrace * 0.008;
      }
    } else if (state.isInspecting) {
      const t = clamp01(state.inspectProgress);
      const env = Math.sin(t * Math.PI);
      const turn = Math.sin(t * Math.PI * 2);
      outPose.wristRoll += -0.09 * env + 0.07 * turn;
      outPose.wristPitch += 0.06 * env;
      outPose.gripCurl = THREE.MathUtils.lerp(profile.rightGripCurl, 0.96, env);
    } else if (state.isAimingGrenade || state.grenadeThrowRatio > 0.02) {
      // Brace weapon comfortably one-handed while left block hand handles explosive
      outPose.wristPitch -= 0.08;
      outPose.wristRoll += 0.06;
      outPose.gripCurl = profile.rightGripCurl + 0.08;
    }

    // Apply recoil shockwave micro-bounce
    outPose.posOffsetZ += recoilImpulse * 0.012;
  }
}

/**
 * Left-Hand Idle, Movement, Sprint, Slide & Draw Brace Evaluator.
 * Handles all non-reload/non-inspect/non-grenade support hand behaviors so transitions
 * between sprinting, ADS, firing, and reloading feel seamless and weighty.
 */
class LeftHandLocomotionEvaluator {
  public evaluateSupportGrip(
    weaponId: WeaponId,
    state: HandUpdateState,
    recoilImpulse: number,
    outAnchorPos: THREE.Vector3,
    leftGripBase: THREE.Vector3,
    outPose: HandTargetPose,
  ): void {
    const profile = getGripProfile(weaponId);
    const ads = clamp01(state.adsBlend ?? 0);
    const sprint = clamp01(state.sprintBlend ?? 0);
    const slide = clamp01(state.slideBlend ?? 0);
    const movePhase = state.movePhase ?? 0;
    const moveRatio = clamp01(state.moveSpeedRatio ?? 0);

    outAnchorPos.copy(leftGripBase);

    outPose.posOffsetX = THREE.MathUtils.lerp(
      profile.leftPosOffset[0],
      profile.leftAdsOffset[0],
      ads,
    );
    outPose.posOffsetY = THREE.MathUtils.lerp(
      profile.leftPosOffset[1],
      profile.leftAdsOffset[1],
      ads,
    );
    outPose.posOffsetZ = THREE.MathUtils.lerp(
      profile.leftPosOffset[2],
      profile.leftAdsOffset[2],
      ads,
    );

    outPose.eulerX = THREE.MathUtils.lerp(profile.leftEuler[0], profile.leftAdsEuler[0], ads);
    outPose.eulerY = THREE.MathUtils.lerp(profile.leftEuler[1], profile.leftAdsEuler[1], ads);
    outPose.eulerZ = THREE.MathUtils.lerp(profile.leftEuler[2], profile.leftAdsEuler[2], ads);

    if (sprint > 0.01) {
      outPose.posOffsetX = THREE.MathUtils.lerp(
        outPose.posOffsetX,
        profile.leftSprintOffset[0],
        sprint,
      );
      outPose.posOffsetY = THREE.MathUtils.lerp(
        outPose.posOffsetY,
        profile.leftSprintOffset[1],
        sprint,
      );
      outPose.posOffsetZ = THREE.MathUtils.lerp(
        outPose.posOffsetZ,
        profile.leftSprintOffset[2],
        sprint,
      );
      outPose.eulerX = THREE.MathUtils.lerp(outPose.eulerX, profile.leftSprintEuler[0], sprint);
      outPose.eulerY = THREE.MathUtils.lerp(outPose.eulerY, profile.leftSprintEuler[1], sprint);
      outPose.eulerZ = THREE.MathUtils.lerp(outPose.eulerZ, profile.leftSprintEuler[2], sprint);
    }

    if (slide > 0.01) {
      outPose.posOffsetY -= 0.005 * slide;
      outPose.eulerZ += 0.06 * slide;
    }

    // Subtle sprint shoulder/hand figure-8 cadence synced to weapon bob
    const sprintPump = sprint * 0.0045;
    outPose.posOffsetX += Math.cos(movePhase) * (0.0012 * moveRatio + sprintPump);
    outPose.posOffsetY += Math.abs(Math.sin(movePhase)) * (0.0014 * moveRatio + sprintPump);

    // Recoil stabilization press on support hand
    outPose.posOffsetZ += recoilImpulse * 0.009;
    outPose.wristPitch = -0.05 - recoilImpulse * 0.24 - sprint * 0.04;
    outPose.wristRoll = recoilImpulse * 0.1;

    outPose.indexCurl = profile.leftIndexCurl + recoilImpulse * 0.18;
    outPose.gripCurl = profile.leftGripCurl + recoilImpulse * 0.16;
    outPose.thumbCurl = profile.leftThumbCurl + sprint * 0.08;
    outPose.blendRate = 30;
  }
}

/**
 * Analytical Shoulder Clavicle & Elbow Pole Rig Calculator.
 * Keeps shoulders subtly responsive during recoil, sprint pumping, grenade windups,
 * and reloads while guaranteeing zero joint detachment or hyperextension.
 */
class ArmClavicleSolver {
  public updateShoulders(
    rightShoulderOut: THREE.Vector3,
    leftShoulderOut: THREE.Vector3,
    rightRest: THREE.Vector3,
    leftRest: THREE.Vector3,
    state: HandUpdateState,
    recoilImpulse: number,
  ): void {
    const ads = clamp01(state.adsBlend ?? 0);
    const sprint = clamp01(state.sprintBlend ?? 0);
    const movePhase = state.movePhase ?? 0;

    rightShoulderOut.copy(rightRest);
    leftShoulderOut.copy(leftRest);

    // Pull shoulders slightly inward & forward when aiming down sights (cheek weld posture)
    rightShoulderOut.x -= ads * 0.018;
    rightShoulderOut.z -= ads * 0.024;
    leftShoulderOut.x += ads * 0.022;
    leftShoulderOut.z -= ads * 0.02;

    // Sprint clavicle counter-swing
    if (sprint > 0.01) {
      const swing = Math.sin(movePhase) * 0.014 * sprint;
      rightShoulderOut.y -= 0.012 * sprint - swing * 0.5;
      rightShoulderOut.z += swing;
      leftShoulderOut.y -= 0.014 * sprint + swing * 0.5;
      leftShoulderOut.z -= swing;
    }

    // Grenade windup pulls left shoulder back slightly for realistic throw reach
    if (state.isAimingGrenade && state.grenadeThrowRatio <= 0.02) {
      leftShoulderOut.x -= 0.024;
      leftShoulderOut.y += 0.018;
      leftShoulderOut.z += 0.032;
    } else if (state.grenadeThrowRatio > 0.02) {
      const surge = Math.sin(state.grenadeThrowRatio * Math.PI);
      leftShoulderOut.z -= surge * 0.065;
      leftShoulderOut.x += surge * 0.025;
    }

    // Recoil kick transfers subtly into shoulder sockets
    rightShoulderOut.z += recoilImpulse * 0.018;
    leftShoulderOut.z += recoilImpulse * 0.012;
  }
}

/**
 * Attaches layered Minecraft tactical surface reliefs onto constructed arm rigs
 * using `VoxelSurfaceReliefEmitter` and tracks dynamic telemetry materials for
 * live wrist OLED screen pulses during combat, reload, sprint, and grenade cook.
 */
class HandSurfaceReliefAttacher {
  public static attachUpperArmRelief(
    upperArm: THREE.Group,
    pal: HandMaterialPalette,
    side: 1 | -1,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ): void {
    const b = new VoxelBatchBuilder();
    VoxelSurfaceReliefEmitter.emitBicepChemLightAndPouch(
      b,
      pal.cuffMat,
      pal.hardwareMetalMat,
      pal.accentChronoMat,
      side,
      MC_BLOCK_W,
    );
    // Additional shoulder sling keeper strap & buckle loop
    b.addBevelBox(
      pal.strapMat,
      MC_BLOCK_W + 0.014,
      0.014,
      0.022,
      0.0015,
      0,
      0,
      -0.026,
    );
    b.addBox(
      pal.hardwareMetalMat,
      0.012,
      0.018,
      0.026,
      side * (MC_BLOCK_W * 0.5 + 0.008),
      0.004,
      -0.026,
    );
    b.flushInto(upperArm, trackGeo);
  }

  public static attachForearmRelief(
    forearm: THREE.Group,
    pal: HandMaterialPalette,
    side: 1 | -1,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ): void {
    const b = new VoxelBatchBuilder();
    VoxelSurfaceReliefEmitter.emitForearmTacticalTelemetry(
      b,
      pal.knuckleArmorMat,
      pal.hardwareMetalMat,
      pal.accentChronoMat,
      side,
      MC_BLOCK_W,
      MC_BLOCK_W,
    );
    // Tactile ribbed forearm cuff trim
    b.addStudRow(
      pal.cuffMat,
      3,
      MC_BLOCK_W * 0.78,
      0.005,
      0.008,
      0,
      MC_BLOCK_W * 0.5 + 0.002,
      -0.145,
      0,
      0,
      -0.012,
    );
    b.flushInto(forearm, trackGeo);
  }

  public static attachBlockHandRelief(
    hand: THREE.Group,
    pal: HandMaterialPalette,
    side: 1 | -1,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ): void {
    const b = new VoxelBatchBuilder();
    const handH = 0.074;
    VoxelSurfaceReliefEmitter.emitKnuckleVentGrid(
      b,
      pal.knuckleArmorMat,
      pal.hardwareMetalMat,
      side,
      handH * 0.5 + 0.012,
      -0.074,
    );
    VoxelSurfaceReliefEmitter.emitPalmHexGripPads(
      b,
      pal.glovePalmMat,
      pal.knuckleArmorMat,
      side,
      -handH * 0.5,
    );
    b.flushInto(hand, trackGeo);
  }
}

/**
 * TaCZ Mechanical Beat Impulse Generator.
 * Triggers crisp wrist & support-hand physical shockwaves at exact reload,
 * mag-slap, charging-handle release, shotgun pump, and revolver cylinder flick beats.
 */
class ReloadBeatEventEngine {
  private lastReloadProgress = 0;
  private wasReloading = false;
  private wasInspecting = false;
  private lastInspectProgress = 0;
  private wasAimingGrenade = false;
  private lastThrowRatio = 0;

  public step(
    state: HandUpdateState,
    rightRecoilSpring: HandMicroSpring,
    leftSlapSpring: HandMicroSpring,
    weaponId: WeaponId,
  ): void {
    if (state.triggerPull > 0.85) {
      rightRecoilSpring.impulse(0.45);
      leftSlapSpring.impulse(0.24);
    }

    if (state.isReloading) {
      const prev = this.wasReloading ? this.lastReloadProgress : 0;
      const curr = clamp01(state.reloadProgress);
      const isEmpty = state.isEmptyReload ?? true;

      const arch = getWeaponArchetype(weaponId);
      if (arch === 'pump_shotgun' || arch === 'double_barrel') {
        // Trigger crisp punch impulse on each of the 3 shell insertions
        const loopEnd = isEmpty ? 0.70 : 0.86;
        const hits = [
          0.14 + (loopEnd - 0.14) * 0.25,
          0.14 + (loopEnd - 0.14) * 0.58,
          0.14 + (loopEnd - 0.14) * 0.91,
        ];
        for (const h of hits) {
          if (prev < h && curr >= h) {
            leftSlapSpring.impulse(0.95);
            rightRecoilSpring.impulse(0.45);
          }
        }
        if (isEmpty && prev < 0.79 && curr >= 0.79) {
          leftSlapSpring.impulse(1.45);
          rightRecoilSpring.impulse(0.85);
        }
      } else if (arch === 'revolver') {
        // Latch pop, ejector tap, speedloader seat, cylinder wrist flick
        if (prev < 0.14 && curr >= 0.14) {
          rightRecoilSpring.impulse(0.55);
          leftSlapSpring.impulse(0.65);
        }
        if (prev < 0.28 && curr >= 0.28) {
          leftSlapSpring.impulse(0.8);
        }
        if (prev < 0.62 && curr >= 0.62) {
          leftSlapSpring.impulse(1.1);
          rightRecoilSpring.impulse(0.55);
        }
        if (prev < 0.78 && curr >= 0.78) {
          rightRecoilSpring.impulse(1.4);
          leftSlapSpring.impulse(1.2);
        }
      } else {
        // Rifle / SMG / Railgun: mag release, mag slap-in, charging bolt slam
        const magOutBeat = isEmpty ? 0.10 : 0.12;
        const magInBeat = isEmpty ? 0.60 : 0.72;
        if (prev < magOutBeat && curr >= magOutBeat) {
          leftSlapSpring.impulse(-0.45);
          rightRecoilSpring.impulse(0.3);
        }
        if (prev < magInBeat && curr >= magInBeat) {
          leftSlapSpring.impulse(1.35);
          rightRecoilSpring.impulse(0.75);
        }
        if (isEmpty && prev < 0.78 && curr >= 0.78) {
          leftSlapSpring.impulse(1.25);
          rightRecoilSpring.impulse(0.95);
        }
      }

      this.lastReloadProgress = curr;
      this.wasReloading = true;
    } else {
      this.wasReloading = false;
      this.lastReloadProgress = 0;
    }

    if (state.isInspecting) {
      const prev = this.wasInspecting ? this.lastInspectProgress : 0;
      const curr = clamp01(state.inspectProgress);
      if (prev < 0.52 && curr >= 0.52) {
        leftSlapSpring.impulse(0.5);
      }
      this.wasInspecting = true;
      this.lastInspectProgress = curr;
    } else {
      this.wasInspecting = false;
      this.lastInspectProgress = 0;
    }

    if (state.isAimingGrenade && !this.wasAimingGrenade) {
      // Pin pull snap impulse
      leftSlapSpring.impulse(0.85);
    }
    this.wasAimingGrenade = state.isAimingGrenade;

    if (this.lastThrowRatio <= 0.42 && state.grenadeThrowRatio > 0.42) {
      // Explosive release whip impulse
      leftSlapSpring.impulse(1.6);
      rightRecoilSpring.impulse(0.55);
    }
    this.lastThrowRatio = state.grenadeThrowRatio;
  }
}

/**
 * Dynamic OLED Wrist Chrono Pulse & Status Color Controller.
 * Shifts left-wrist pixel watch glow smoothly between tactical cyan (combat ready),
 * amber pulse (reloading / sprinting), and crimson alert (cooking explosive!).
 */
class ChronoTelemetryController {
  private pulsePhase = 0;
  private idleColor = new THREE.Color(0x00d2ff);
  private reloadColor = new THREE.Color(0xf59e0b);
  private grenadeColor = new THREE.Color(0xff3b5c);
  private targetColor = new THREE.Color(0x00d2ff);

  public update(
    dt: number,
    mat: THREE.MeshStandardMaterial,
    state: HandUpdateState,
  ): void {
    this.pulsePhase += dt * (state.isAimingGrenade ? 12.0 : state.isReloading ? 7.5 : 2.6);
    if (state.isAimingGrenade) {
      this.targetColor.copy(this.grenadeColor);
    } else if (state.isReloading) {
      this.targetColor.copy(this.reloadColor);
    } else {
      this.targetColor.copy(this.idleColor);
    }
    mat.emissive.lerp(this.targetColor, 1 - Math.exp(-12 * dt));
    const wave = 0.5 + 0.5 * Math.sin(this.pulsePhase);
    mat.emissiveIntensity = state.isAimingGrenade
      ? 1.2 + wave * 1.4
      : state.isReloading
        ? 1.0 + wave * 0.9
        : 1.15 + wave * 0.35;
  }
}

/**
 * Articulated Block-Finger Kinematics Solver.
 * Smoothly drives the TaCZ rectangular trigger-index block, unified 3-finger grip slab,
 * and 2-segment opposable block thumb using curved easing & fast damping.
 */
class BlockFingerKinematics {
  public apply(
    arm: ArmRig,
    indexTarget: number,
    gripTarget: number,
    thumbTarget: number,
    dt: number,
    instant: boolean,
  ): void {
    const stepFinger = (
      finger: BlockFingerGroup,
      targetProx: number,
      tipScale: number,
      rate: number,
    ): void => {
      const targetP = -clamp01(targetProx * 0.8) * 1.35;
      const targetTip = targetP * tipScale;
      if (instant) {
        finger.currentPitch = targetP;
        finger.currentTipPitch = targetTip;
      } else {
        finger.currentPitch = THREE.MathUtils.damp(finger.currentPitch, targetP, rate, dt);
        finger.currentTipPitch = THREE.MathUtils.damp(
          finger.currentTipPitch,
          targetTip,
          rate * 1.15,
          dt,
        );
      }
      finger.root.rotation.set(
        finger.basePitch + finger.currentPitch,
        finger.baseYaw,
        finger.baseRoll,
        'YXZ',
      );
      finger.tip.rotation.x = finger.currentTipPitch;
    };

    stepFinger(arm.indexBlock, indexTarget, 1.08, 34);
    stepFinger(arm.gripSlabBlock, gripTarget, 1.12, 28);

    // Thumb curls inward along -X & wraps slightly around palm axis
    const thumbProxTarget = -clamp01(thumbTarget) * 0.55;
    const thumbDistTarget = -clamp01(thumbTarget) * 0.85;
    if (instant) {
      arm.thumbBlock.currentPitch = thumbProxTarget;
      arm.thumbBlock.currentTipPitch = thumbDistTarget;
    } else {
      arm.thumbBlock.currentPitch = THREE.MathUtils.damp(
        arm.thumbBlock.currentPitch,
        thumbProxTarget,
        28,
        dt,
      );
      arm.thumbBlock.currentTipPitch = THREE.MathUtils.damp(
        arm.thumbBlock.currentTipPitch,
        thumbDistTarget,
        30,
        dt,
      );
    }
    arm.thumbBlock.root.rotation.set(
      arm.thumbBlock.basePitch + arm.thumbBlock.currentPitch * 0.5,
      arm.thumbBlock.baseYaw - arm.side * arm.thumbBlock.currentPitch * 0.45,
      arm.thumbBlock.baseRoll,
      'YXZ',
    );
    arm.thumbBlock.tip.rotation.x = arm.thumbBlock.currentTipPitch;
  }
}

/**
 * Draw & Weapon-Switch Transition Envelope Helper.
 * Produces crisp TaCZ initial wrist settle curves right after equipping a firearm
 * so newly drawn arms sweep cleanly from waist height into grip lock.
 */
class DrawTransitionTracker {
  private activeWeapon: WeaponId | null = null;
  private switchTimer = 0;
  private readonly switchDuration = 0.28;

  public tick(weaponId: WeaponId, dt: number, instant: boolean): number {
    if (instant) {
      this.activeWeapon = weaponId;
      this.switchTimer = 0;
      return 0;
    }
    if (this.activeWeapon !== weaponId) {
      this.activeWeapon = weaponId;
      this.switchTimer = this.switchDuration;
    }
    if (this.switchTimer > 0) {
      this.switchTimer = Math.max(0, this.switchTimer - dt);
      const u = 1 - this.switchTimer / this.switchDuration;
      return 1 - smoother01(u);
    }
    return 0;
  }
}

/**
 * Guardrail & Alignment Clamp for Left/Right Wrist Anchors.
 * Prevents rectangular block fists from penetrating optics or hyper-extending
 * shoulder sockets during extreme recoil, FOV transitions, or fast ADS snaps.
 */
class HandAlignmentGuard {
  public clampOffset(pose: HandTargetPose): void {
    pose.posOffsetX = THREE.MathUtils.clamp(pose.posOffsetX, -0.25, 0.25);
    pose.posOffsetY = THREE.MathUtils.clamp(pose.posOffsetY, -0.35, 0.25);
    pose.posOffsetZ = THREE.MathUtils.clamp(pose.posOffsetZ, -0.35, 0.25);
    pose.wristPitch = THREE.MathUtils.clamp(pose.wristPitch, -0.65, 0.55);
    pose.wristRoll = THREE.MathUtils.clamp(pose.wristRoll, -0.65, 0.65);
    pose.indexCurl = THREE.MathUtils.clamp(pose.indexCurl, 0, 1.3);
    pose.gripCurl = THREE.MathUtils.clamp(pose.gripCurl, 0, 1.35);
    pose.thumbCurl = THREE.MathUtils.clamp(pose.thumbCurl, 0, 1.25);
  }
}

/**
 * Animated Pin-Pull & Safety-Spoon Release Sequencer for Held Explosives.
 * Pulls the cotter ring cleanly out along the side of the Frag, EMP, or Thermite
 * explosive while the player holds the throw ready.
 */
class GrenadePinSequencer {
  private pinPullRatio = 0;

  public apply(
    dt: number,
    activeId: GrenadeId,
    props: HandPropCollection,
    targetPullRatio: number,
    isThrowMidFlight: boolean,
  ): void {
    const rate = targetPullRatio > this.pinPullRatio ? 18 : 26;
    this.pinPullRatio = THREE.MathUtils.damp(this.pinPullRatio, targetPullRatio, rate, dt);

    const ease = easeInCubic(clamp01(this.pinPullRatio));
    const slideX = 0.018 + ease * 0.032;
    const slideY = 0.048 + ease * 0.022;
    const rotZ = -ease * 0.85;

    const updatePin = (pinGroup: THREE.Group, baseY: number): void => {
      pinGroup.visible = !isThrowMidFlight && this.pinPullRatio < 0.94;
      pinGroup.position.set(slideX, baseY + (slideY - 0.048), 0.01);
      pinGroup.rotation.z = rotZ;
    };

    if (activeId === 'emp') {
      updatePin(props.grenadeEmpPin, 0.044);
    } else if (activeId === 'thermite') {
      updatePin(props.grenadeThermitePin, 0.048);
    } else {
      updatePin(props.grenadeFragPin, 0.048);
    }
  }
}

/**
 * Animates prop-local rotations inside the left block hand (speedloader twist
 * when seating rounds into revolver cylinder, shotgun shell tilt into loading gate,
 * tactical mag alignment roll, and subtle held grenade wrist spin).
 */
class HandPropOrientationSequencer {
  private speedloaderTwist = 0;
  private grenadeBob = 0;

  public update(
    dt: number,
    weaponId: WeaponId,
    props: HandPropCollection,
    state: HandUpdateState,
  ): void {
    const t = clamp01(state.reloadProgress);
    const isEmpty = state.isEmptyReload ?? true;

    const arch = getWeaponArchetype(weaponId);

    if (state.isReloading && arch === 'revolver') {
      // Twist speedloader 60 degrees cleanly as cartridges drop into chambers
      const twistPhase = t >= 0.56 && t <= 0.72 ? smooth01((t - 0.56) / 0.16) : 0;
      this.speedloaderTwist = THREE.MathUtils.damp(
        this.speedloaderTwist,
        twistPhase * (Math.PI / 3),
        24,
        dt,
      );
      props.speedloaderProp.rotation.set(0, 0, this.speedloaderTwist);
    } else {
      this.speedloaderTwist = 0;
      props.speedloaderProp.rotation.set(0, 0, 0);
    }

    if (state.isReloading && (arch === 'pump_shotgun' || arch === 'double_barrel')) {
      const loopEnd = isEmpty ? 0.70 : 0.86;
      const cycle = t >= 0.14 && t < loopEnd ? ((t - 0.14) / (loopEnd - 0.14)) * 3.0 : 0;
      const localT = cycle % 1.0;
      const tilt = Math.sin(localT * Math.PI) * 0.24;
      props.shotgunShellProp.rotation.set(Math.PI / 2 - tilt, 0, 0);
    } else {
      props.shotgunShellProp.rotation.set(Math.PI / 2, 0, 0);
    }

    if (
      state.isReloading &&
      arch !== 'pump_shotgun' &&
      arch !== 'revolver' &&
      arch !== 'double_barrel'
    ) {
      const cant = pulseWindow(t, 0.36, 0.72) * 0.18;
      props.carbineMagProp.rotation.set(0.18 + cant, 0, Math.PI / 2);
      props.smgMagProp.rotation.set(0.24 + cant, 0, Math.PI / 2);
      props.railgunCellProp.rotation.set(0.16 + cant, 0, Math.PI / 2);
    }

    if (state.isAimingGrenade) {
      this.grenadeBob += dt * 4.5;
      const rock = Math.sin(this.grenadeBob) * 0.06;
      props.grenadeFragGroup.rotation.set(rock, this.grenadeBob * 0.12, rock * 0.5);
      props.grenadeEmpGroup.rotation.set(rock, this.grenadeBob * 0.12, rock * 0.5);
      props.grenadeThermiteGroup.rotation.set(rock, this.grenadeBob * 0.12, rock * 0.5);
    } else {
      this.grenadeBob = 0;
      props.grenadeFragGroup.rotation.set(0, 0, 0);
      props.grenadeEmpGroup.rotation.set(0, 0, 0);
      props.grenadeThermiteGroup.rotation.set(0, 0, 0);
    }
  }
}

/**
 * Prevents the support block wrist from rising above the weapon's sightline axis
 * during ADS transitions so holographic reticles stay 100% unobstructed.
 */
class WristGuardClipAvoidance {
  public suppressSightOcclusion(
    leftAnchorPos: THREE.Vector3,
    adsBlend: number,
    isReloading: boolean,
    isAimingGrenade: boolean,
  ): void {
    if (isReloading || isAimingGrenade || adsBlend <= 0.05) return;
    // Slightly drop & tuck support wrist downward proportional to ADS blend
    leftAnchorPos.y -= 0.008 * adsBlend;
    leftAnchorPos.x -= 0.004 * adsBlend;
  }
}

/**
 * Primary Minecraft TaCZ First-Person Block Arms & Hands Controller.
 * Orchestrates procedural pixel textures, merged voxel gear & armor geometry,
 * multi-beat reload/inspect/grenade keyframe choreography, trigger discipline,
 * wrist chrono telemetry, and 2-bone analytical IK in weapon-container space.
 */
export class ViewmodelHandsRig {
  public readonly root = new THREE.Group();

  private textures: TacticalPixelTextures;
  private palette: HandMaterialPalette;
  private rightArm: ArmRig;
  private leftArm: ArmRig;
  private props: HandPropCollection;

  private choreography = new TaCZChoreographyEngine();
  private rightChoreo = new RightHandChoreographyEvaluator();
  private leftLoco = new LeftHandLocomotionEvaluator();
  private clavicleSolver = new ArmClavicleSolver();
  private beatEngine = new ReloadBeatEventEngine();
  private chronoCtrl = new ChronoTelemetryController();
  private fingerIK = new BlockFingerKinematics();
  private drawTracker = new DrawTransitionTracker();
  private alignmentGuard = new HandAlignmentGuard();
  private pinSequencer = new GrenadePinSequencer();
  private propSequencer = new HandPropOrientationSequencer();
  private clipAvoidance = new WristGuardClipAvoidance();

  private rightRecoilSpring = new HandMicroSpring();
  private leftSlapSpring = new HandMicroSpring();

  private trackedGeos: THREE.BufferGeometry[] = [];
  private trackedMats: THREE.Material[] = [];

  // Current smoothed wrist container positions & quaternions
  private rightWristPos = new THREE.Vector3(0.24, -0.26, -0.34);
  private leftWristPos = new THREE.Vector3(-0.14, -0.24, -0.52);
  private rightWristQuat = new THREE.Quaternion();
  private leftWristQuat = new THREE.Quaternion();

  private rightPose: HandTargetPose = {
    posOffsetX: 0,
    posOffsetY: 0,
    posOffsetZ: 0,
    eulerX: 0,
    eulerY: 0,
    eulerZ: 0,
    indexCurl: 0.3,
    gripCurl: 1.1,
    thumbCurl: 0.65,
    wristPitch: 0,
    wristRoll: 0,
    blendRate: 30,
  };
  private leftPose: HandTargetPose = {
    posOffsetX: 0,
    posOffsetY: 0,
    posOffsetZ: 0,
    eulerX: 0,
    eulerY: 0,
    eulerZ: 0,
    indexCurl: 0.9,
    gripCurl: 1.05,
    thumbCurl: 0.55,
    wristPitch: 0,
    wristRoll: 0,
    blendRate: 30,
  };

  private triggerPullCurrent = 0;
  private grenadeCookElapsed = 0;
  private localMovePhase = 0;

  // Zero-GC scratch math buffers
  private _vRightTarget = new THREE.Vector3();
  private _vLeftTarget = new THREE.Vector3();
  private _vLeftAnchor = new THREE.Vector3();
  private _vMagTarget = new THREE.Vector3();
  private _vRackTarget = new THREE.Vector3();
  private _vElbow = new THREE.Vector3();
  private _vPole = new THREE.Vector3();
  private _vDir = new THREE.Vector3();
  private _vSide = new THREE.Vector3();
  private _vUp = new THREE.Vector3();
  private _qWeapon = new THREE.Quaternion();
  private _qOffset = new THREE.Quaternion();
  private _qLeftTarget = new THREE.Quaternion();
  private _qRightTarget = new THREE.Quaternion();
  private _qWristTwist = new THREE.Quaternion();
  private _eul = new THREE.Euler(0, 0, 0, 'YXZ');
  private _mat4 = new THREE.Matrix4();
  private _invContainerMat = new THREE.Matrix4();
  private _worldToLocal = new THREE.Matrix4();

  constructor() {
    resetPoseTarget(this.rightPose);
    resetPoseTarget(this.leftPose);

    this.textures = new TacticalPixelTextures();
    this.palette = this.createMaterials();

    const composer = new BlockArmComposer(this.palette, (g) => this.trackGeo(g));
    this.rightArm = composer.composeArm(1, new THREE.Vector3(0.36, -0.37, 0.2));
    this.leftArm = composer.composeArm(-1, new THREE.Vector3(-0.36, -0.39, 0.2));

    // Attach voxel surface reliefs onto shoulders, forearms, and block hands
    HandSurfaceReliefAttacher.attachUpperArmRelief(
      this.rightArm.upperArm,
      this.palette,
      1,
      (g) => this.trackGeo(g),
    );
    HandSurfaceReliefAttacher.attachUpperArmRelief(
      this.leftArm.upperArm,
      this.palette,
      -1,
      (g) => this.trackGeo(g),
    );
    HandSurfaceReliefAttacher.attachForearmRelief(
      this.rightArm.forearm,
      this.palette,
      1,
      (g) => this.trackGeo(g),
    );
    HandSurfaceReliefAttacher.attachForearmRelief(
      this.leftArm.forearm,
      this.palette,
      -1,
      (g) => this.trackGeo(g),
    );
    HandSurfaceReliefAttacher.attachBlockHandRelief(
      this.rightArm.hand,
      this.palette,
      1,
      (g) => this.trackGeo(g),
    );
    HandSurfaceReliefAttacher.attachBlockHandRelief(
      this.leftArm.hand,
      this.palette,
      -1,
      (g) => this.trackGeo(g),
    );

    this.root.add(
      this.rightArm.upperArm,
      this.rightArm.forearm,
      this.rightArm.hand,
      this.leftArm.upperArm,
      this.leftArm.forearm,
      this.leftArm.hand,
    );

    // Build and attach all weapon reload & throwable explosive props inside Left Hand grip
    const propsBuilder = new HandPropsBuilder(this.palette, (g) => this.trackGeo(g));
    this.props = propsBuilder.buildAllProps();
    this.leftArm.hand.add(this.props.propAnchor);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.trackedGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.trackedMats.push(mat);
    return mat;
  }

  private createMaterials(): HandMaterialPalette {
    const t = this.textures;
    return {
      sleeveMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.sleeveMap,
          roughnessMap: t.sleeveRoughness,
          roughness: 0.88,
          metalness: 0.06,
        }),
      ),
      cuffMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.cuffMap,
          roughness: 0.82,
          metalness: 0.1,
        }),
      ),
      bracerMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.armorPlateMap,
          roughness: 0.36,
          metalness: 0.72,
        }),
      ),
      skinMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.skinMap,
          roughness: 0.64,
          metalness: 0.02,
        }),
      ),
      gloveBackMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.gloveBackMap,
          roughness: 0.74,
          metalness: 0.14,
        }),
      ),
      glovePalmMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.glovePalmMap,
          roughness: 0.68,
          metalness: 0.12,
        }),
      ),
      knuckleArmorMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.armorPlateMap,
          color: 0x9aa6b8,
          roughness: 0.28,
          metalness: 0.8,
        }),
      ),
      strapMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x415168,
          roughness: 0.48,
          metalness: 0.48,
        }),
      ),
      hardwareMetalMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          roughness: 0.22,
          metalness: 0.92,
        }),
      ),
      paracordMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x2f3b4a,
          roughness: 0.82,
          metalness: 0.08,
        }),
      ),
      patchMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.patchEmblemMap,
          roughness: 0.72,
          metalness: 0.1,
        }),
      ),
      accentChronoMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: t.chronoScreenMap,
          emissiveMap: t.chronoEmissiveMap,
          emissive: 0x00d2ff,
          emissiveIntensity: 1.35,
          roughness: 0.18,
          metalness: 0.25,
        }),
      ),
      brassMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd4a437,
          roughness: 0.25,
          metalness: 0.9,
        }),
      ),
      copperMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.24,
          metalness: 0.88,
        }),
      ),
      shellRedMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          roughness: 0.42,
          metalness: 0.16,
        }),
      ),
      thermiteGlowMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          emissive: 0xf97316,
          emissiveIntensity: 0.95,
          roughness: 0.35,
          metalness: 0.6,
        }),
      ),
      fragOliveMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3f4e36,
          roughness: 0.48,
          metalness: 0.32,
        }),
      ),
      plasmaCellGlowMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 1.5,
          roughness: 0.2,
          metalness: 0.35,
        }),
      ),
    };
  }

  private hideAllProps(): void {
    this.props.carbineMagProp.visible = false;
    this.props.smgMagProp.visible = false;
    this.props.railgunCellProp.visible = false;
    this.props.shotgunShellProp.visible = false;
    this.props.speedloaderProp.visible = false;
    this.props.grenadeFragGroup.visible = false;
    this.props.grenadeEmpGroup.visible = false;
    this.props.grenadeThermiteGroup.visible = false;
  }

  private solveArmIK(
    arm: ArmRig,
    wristPos: THREE.Vector3,
    wristQuat: THREE.Quaternion,
    poleBias: [number, number, number],
  ): void {
    const s = arm.shoulderPos;
    const w = wristPos;

    arm.hand.position.copy(w);
    arm.hand.quaternion.copy(wristQuat);

    this._vDir.subVectors(w, s);
    let dist = this._vDir.length();
    const maxReach = (UPPER_ARM_LEN + FOREARM_LEN) * 0.992;
    const minReach = Math.abs(UPPER_ARM_LEN - FOREARM_LEN) + 0.04;
    dist = THREE.MathUtils.clamp(dist, minReach, maxReach);
    this._vDir.normalize();

    const cosAngle = THREE.MathUtils.clamp(
      (UPPER_ARM_LEN * UPPER_ARM_LEN + dist * dist - FOREARM_LEN * FOREARM_LEN) /
        (2 * UPPER_ARM_LEN * dist),
      -0.999,
      0.999,
    );
    const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

    // Elbow pole vector keeps MC block arms hugging naturally outside FOV
    this._vPole.set(arm.side * poleBias[0], poleBias[1], poleBias[2]).normalize();
    const dot = this._vPole.dot(this._vDir);
    this._vPole.addScaledVector(this._vDir, -dot);
    if (this._vPole.lengthSq() < 0.0001) {
      this._vPole.set(arm.side, -1, 0).normalize();
    } else {
      this._vPole.normalize();
    }

    this._vElbow
      .copy(s)
      .addScaledVector(this._vDir, UPPER_ARM_LEN * cosAngle)
      .addScaledVector(this._vPole, UPPER_ARM_LEN * sinAngle);

    // Orient Upper Block Arm (-Z from shoulder -> elbow)
    this._vUp.set(0, 1, 0);
    arm.upperArm.position.copy(s);
    this._mat4.lookAt(s, this._vElbow, this._vUp);
    arm.upperArm.quaternion.setFromRotationMatrix(this._mat4);

    // Orient Block Forearm (-Z from elbow -> wrist, keeping wrist dorsal +Y aligned)
    this._vUp.set(0, 1, 0).applyQuaternion(wristQuat).normalize();
    this._vSide.subVectors(w, this._vElbow).normalize();
    if (Math.abs(this._vUp.dot(this._vSide)) > 0.94) {
      this._vUp.set(0, 1, 0);
    }
    arm.forearm.position.copy(this._vElbow);
    this._mat4.lookAt(this._vElbow, w, this._vUp);
    arm.forearm.quaternion.setFromRotationMatrix(this._mat4);
  }

  public update(
    dt: number,
    weaponId: WeaponId,
    targets: WeaponHandTargets,
    state: HandUpdateState,
  ): void {
    const parent = this.root.parent;
    if (!parent) return;
    parent.updateMatrixWorld(true);
    this._invContainerMat.copy(parent.matrixWorld).invert();

    const worldToContainer = (obj: THREE.Object3D, out: THREE.Vector3): void => {
      out.setFromMatrixPosition(obj.matrixWorld).applyMatrix4(this._invContainerMat);
    };

    worldToContainer(targets.rightGrip, this._vRightTarget);
    worldToContainer(targets.leftGrip, this._vLeftTarget);
    worldToContainer(targets.magGrip, this._vMagTarget);
    worldToContainer(targets.boltRack, this._vRackTarget);

    this._worldToLocal.multiplyMatrices(this._invContainerMat, targets.rightGrip.matrixWorld);
    this._qWeapon.setFromRotationMatrix(this._worldToLocal);

    // Update continuous cook & locomotion timers
    if (state.isAimingGrenade) {
      this.grenadeCookElapsed += dt;
    } else {
      this.grenadeCookElapsed = 0;
    }

    const moveRatio = clamp01(state.moveSpeedRatio ?? 0);
    const sprintRatio = clamp01(state.sprintBlend ?? 0);
    this.localMovePhase += dt * (2.2 + moveRatio * 6.5 + sprintRatio * 5.0);

    // Smooth trigger pull & step beat springs
    this.triggerPullCurrent = THREE.MathUtils.damp(
      this.triggerPullCurrent,
      state.triggerPull,
      32,
      dt,
    );
    const syncedState: HandUpdateState = {
      ...state,
      triggerPull: this.triggerPullCurrent,
      movePhase: state.movePhase ?? this.localMovePhase,
    };

    this.beatEngine.step(
      syncedState,
      this.rightRecoilSpring,
      this.leftSlapSpring,
      weaponId,
    );
    const rightImpulse = THREE.MathUtils.clamp(
      this.rightRecoilSpring.step(dt, 340, 0.72),
      -0.12,
      0.16,
    );
    const leftImpulse = THREE.MathUtils.clamp(
      this.leftSlapSpring.step(dt, 320, 0.74),
      -0.16,
      0.2,
    );

    // Draw settle envelope
    const drawEnv = this.drawTracker.tick(weaponId, dt, Boolean(state.instant));
    const drawSettle = drawEnv > 0 ? easeOutBack(1 - drawEnv) - 1 : 0;

    // Update Chrono OLED screen glow
    this.chronoCtrl.update(dt, this.palette.accentChronoMat, syncedState);

    // 1. Evaluate Right Trigger Hand Pose
    this.rightChoreo.evaluate(weaponId, syncedState, rightImpulse, this.rightPose);
    this.rightPose.posOffsetY -= drawEnv * 0.045;
    this.rightPose.wristPitch += drawSettle * 0.12;
    this.alignmentGuard.clampOffset(this.rightPose);

    this._vRightTarget.x += this.rightPose.posOffsetX;
    this._vRightTarget.y += this.rightPose.posOffsetY;
    this._vRightTarget.z += this.rightPose.posOffsetZ;

    this._eul.set(
      this.rightPose.eulerX,
      this.rightPose.eulerY,
      this.rightPose.eulerZ,
      'YXZ',
    );
    this._qOffset.setFromEuler(this._eul);
    this._qRightTarget.copy(this._qWeapon).multiply(this._qOffset);

    // 2. Evaluate Left Support / Reload / Inspect / Grenade Hand Pose
    this.hideAllProps();
    let pinPullRatio = 0;
    const isCameraSpaceLeft =
      state.isAimingGrenade || state.grenadeThrowRatio > 0.02;

    if (isCameraSpaceLeft) {
      const gr = this.choreography.evaluateGrenadeLeftHand(
        state.isAimingGrenade,
        state.grenadeThrowRatio,
        this.grenadeCookElapsed,
        this._vLeftAnchor,
        this.leftPose,
      );
      pinPullRatio = gr.pinPullOffset;

      if (gr.showGrenade) {
        if (state.activeGrenadeId === 'emp') this.props.grenadeEmpGroup.visible = true;
        else if (state.activeGrenadeId === 'thermite')
          this.props.grenadeThermiteGroup.visible = true;
        else this.props.grenadeFragGroup.visible = true;
      }

      this._eul.set(
        this.leftPose.eulerX,
        this.leftPose.eulerY,
        this.leftPose.eulerZ,
        'YXZ',
      );
      this._qLeftTarget.setFromEuler(this._eul);
    } else if (state.isReloading) {
      const rel = this.choreography.evaluateReloadLeftHand(
        weaponId,
        clamp01(state.reloadProgress),
        state.isEmptyReload ?? true,
        this._vLeftTarget,
        this._vMagTarget,
        this._vRackTarget,
        this._vLeftAnchor,
        this.leftPose,
      );

      if (rel.propKind === 'carbineMag') this.props.carbineMagProp.visible = true;
      else if (rel.propKind === 'smgMag') this.props.smgMagProp.visible = true;
      else if (rel.propKind === 'railgunCell') this.props.railgunCellProp.visible = true;
      else if (rel.propKind === 'shell') this.props.shotgunShellProp.visible = true;
      else if (rel.propKind === 'speedloader') this.props.speedloaderProp.visible = true;

      this._eul.set(
        this.leftPose.eulerX,
        this.leftPose.eulerY,
        this.leftPose.eulerZ,
        'YXZ',
      );
      this._qOffset.setFromEuler(this._eul);
      this._qLeftTarget.copy(this._qWeapon).multiply(this._qOffset);
    } else if (state.isInspecting) {
      this.choreography.evaluateInspectLeftHand(
        weaponId,
        clamp01(state.inspectProgress),
        this._vLeftTarget,
        this._vRackTarget,
        this._vLeftAnchor,
        this.leftPose,
      );
      this._eul.set(
        this.leftPose.eulerX,
        this.leftPose.eulerY,
        this.leftPose.eulerZ,
        'YXZ',
      );
      this._qOffset.setFromEuler(this._eul);
      this._qLeftTarget.copy(this._qWeapon).multiply(this._qOffset);
    } else {
      this.leftLoco.evaluateSupportGrip(
        weaponId,
        syncedState,
        leftImpulse,
        this._vLeftAnchor,
        this._vLeftTarget,
        this.leftPose,
      );
      this.leftPose.posOffsetY -= drawEnv * 0.065;
      this.leftPose.wristPitch += drawSettle * 0.14;
      this._vLeftAnchor.x += this.leftPose.posOffsetX;
      this._vLeftAnchor.y += this.leftPose.posOffsetY;
      this._vLeftAnchor.z += this.leftPose.posOffsetZ;

      this._eul.set(
        this.leftPose.eulerX,
        this.leftPose.eulerY,
        this.leftPose.eulerZ,
        'YXZ',
      );
      this._qOffset.setFromEuler(this._eul);
      this._qLeftTarget.copy(this._qWeapon).multiply(this._qOffset);
    }

    // Apply beat-spring slap punch onto left hand
    if (!isCameraSpaceLeft) {
      this._vLeftAnchor.y += leftImpulse * 0.014;
      this.leftPose.wristPitch -= leftImpulse * 0.16;
    }
    this.clipAvoidance.suppressSightOcclusion(
      this._vLeftAnchor,
      clamp01(state.adsBlend ?? 0),
      state.isReloading,
      isCameraSpaceLeft,
    );
    this.alignmentGuard.clampOffset(this.leftPose);

    this.propSequencer.update(dt, weaponId, this.props, syncedState);
    this.pinSequencer.apply(
      dt,
      state.activeGrenadeId,
      this.props,
      pinPullRatio,
      state.grenadeThrowRatio > 0.44,
    );

    // 3. Apply Smooth Wrist Position/Quaternion Blending
    if (state.instant) {
      this.rightWristPos.copy(this._vRightTarget);
      this.leftWristPos.copy(this._vLeftAnchor);
      this.rightWristQuat.copy(this._qRightTarget);
      this.leftWristQuat.copy(this._qLeftTarget);
    } else {
      const rAlpha = 1 - Math.exp(-this.rightPose.blendRate * dt);
      const lAlpha = 1 - Math.exp(-this.leftPose.blendRate * dt);
      this.rightWristPos.lerp(this._vRightTarget, rAlpha);
      this.leftWristPos.lerp(this._vLeftAnchor, lAlpha);
      this.rightWristQuat.slerp(this._qRightTarget, rAlpha);
      this.leftWristQuat.slerp(this._qLeftTarget, lAlpha);
    }

    // Smooth dorsal wrist twist offset
    if (state.instant) {
      this.rightArm.wristPitchCurrent = this.rightPose.wristPitch;
      this.rightArm.wristRollCurrent = this.rightPose.wristRoll;
      this.leftArm.wristPitchCurrent = this.leftPose.wristPitch;
      this.leftArm.wristRollCurrent = this.leftPose.wristRoll;
    } else {
      this.rightArm.wristPitchCurrent = THREE.MathUtils.damp(
        this.rightArm.wristPitchCurrent,
        this.rightPose.wristPitch,
        28,
        dt,
      );
      this.rightArm.wristRollCurrent = THREE.MathUtils.damp(
        this.rightArm.wristRollCurrent,
        this.rightPose.wristRoll,
        28,
        dt,
      );
      this.leftArm.wristPitchCurrent = THREE.MathUtils.damp(
        this.leftArm.wristPitchCurrent,
        this.leftPose.wristPitch,
        28,
        dt,
      );
      this.leftArm.wristRollCurrent = THREE.MathUtils.damp(
        this.leftArm.wristRollCurrent,
        this.leftPose.wristRoll,
        28,
        dt,
      );
    }

    // Update dynamic clavicle shoulder sockets
    this.clavicleSolver.updateShoulders(
      this.rightArm.shoulderPos,
      this.leftArm.shoulderPos,
      this.rightArm.shoulderRestPos,
      this.leftArm.shoulderRestPos,
      syncedState,
      rightImpulse,
    );

    const poleBias = getGripProfile(weaponId).elbowPoleBias;

    // Solve 2-bone analytical IK for both block arms
    this._eul.set(
      this.rightArm.wristPitchCurrent,
      0,
      this.rightArm.wristRollCurrent,
      'YXZ',
    );
    this._qWristTwist.setFromEuler(this._eul);
    this._qRightTarget.copy(this.rightWristQuat).multiply(this._qWristTwist);
    this.solveArmIK(this.rightArm, this.rightWristPos, this._qRightTarget, poleBias);

    this._eul.set(
      this.leftArm.wristPitchCurrent,
      0,
      this.leftArm.wristRollCurrent,
      'YXZ',
    );
    this._qWristTwist.setFromEuler(this._eul);
    this._qLeftTarget.copy(this.leftWristQuat).multiply(this._qWristTwist);
    this.solveArmIK(this.leftArm, this.leftWristPos, this._qLeftTarget, poleBias);

    // Drive articulated block index/grip-slab/thumb segments
    this.fingerIK.apply(
      this.rightArm,
      this.rightPose.indexCurl,
      this.rightPose.gripCurl,
      this.rightPose.thumbCurl,
      dt,
      Boolean(state.instant),
    );
    this.fingerIK.apply(
      this.leftArm,
      this.leftPose.indexCurl,
      this.leftPose.gripCurl,
      this.leftPose.thumbCurl,
      dt,
      Boolean(state.instant),
    );
  }

  public dispose(): void {
    for (let i = 0; i < this.trackedGeos.length; i++) {
      this.trackedGeos[i].dispose();
    }
    for (let i = 0; i < this.trackedMats.length; i++) {
      this.trackedMats[i].dispose();
    }
    this.textures.dispose();
    this.trackedGeos = [];
    this.trackedMats = [];
  }
}
