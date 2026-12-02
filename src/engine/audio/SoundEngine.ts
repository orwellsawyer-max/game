import { getWeaponArchetype } from '../data/weapons';
import { GrenadeId, PickupKind, War20SupportId, WeaponId } from '../types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientRunning = false;

  private masterVolume = 0.75;
  private sfxVolume = 0.85;
  private ambientVolume = 0.35;
  private muted = false;
  private lastSpinSoundTime = 0;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.sfxGain.connect(this.compressor);
      this.ambientGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.noiseBuffer = this.buildNoiseBuffer(2.0);
    } catch {
      this.ctx = null;
    }
  }

  public setVolumes(master: number, sfx: number, ambient: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.ambientVolume = Math.max(0, Math.min(1, ambient));
    this.applyVolumes();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
    this.ambientGain.gain.setTargetAtTime(this.ambientVolume * 0.25, now, 0.05);
  }

  private buildNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public startAmbient(): void {
    this.init();
    if (!this.ctx || !this.ambientGain || this.ambientRunning) return;

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(48, this.ctx.currentTime);
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(72.15, this.ctx.currentTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, this.ctx.currentTime);
    filter.Q.setValueAtTime(2.5, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.32, this.ctx.currentTime);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);

    oscA.start();
    oscB.start();

    this.ambientOscA = oscA;
    this.ambientOscB = oscB;
    this.ambientRunning = true;
  }

  public stopAmbient(): void {
    if (!this.ambientRunning) return;
    try {
      this.ambientOscA?.stop();
      this.ambientOscB?.stop();
      this.ambientOscA?.disconnect();
      this.ambientOscB?.disconnect();
    } catch {
      // ignore already stopped
    }
    this.ambientOscA = null;
    this.ambientOscB = null;
    this.ambientRunning = false;
  }

  public playWeaponFire(weaponId: WeaponId, isSuppressed = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const arch = getWeaponArchetype(weaponId);

    if (
      isSuppressed ||
      weaponId === 'ar_asval' ||
      weaponId === 'smg_mp5' ||
      weaponId === 'pistol_usp'
    ) {
      // Crisply damped subsonic suppressor thump + mechanical bolt cycle
      const isHeavySup = arch === 'sniper' || arch === 'dmr';
      this.triggerNoiseBurst(now, isHeavySup ? 0.11 : 0.065, isHeavySup ? 2600 : 3200, 1.4, 0.24, 'bandpass');
      this.triggerToneSweep(now, isHeavySup ? 220 : 280, 62, 0.07, 'triangle', isHeavySup ? 0.26 : 0.18);
      this.triggerToneSweep(now + 0.018, 1900, 1150, 0.025, 'square', 0.06);
      return;
    }

    switch (arch) {
      case 'pump_shotgun':
      case 'mag_shotgun':
      case 'double_barrel': {
        this.triggerNoiseBurst(now, 0.26, 950, 0.6, 0.65, 'lowpass');
        this.triggerNoiseBurst(now, 0.18, 2200, 0.8, 0.32, 'bandpass');
        this.triggerToneSweep(now, 155, 34, 0.22, 'sine', 0.55);
        if (arch === 'pump_shotgun') {
          this.triggerToneSweep(now + 0.22, 680, 420, 0.04, 'square', 0.09);
          this.triggerToneSweep(now + 0.31, 520, 820, 0.04, 'square', 0.09);
        }
        break;
      }
      case 'railgun': {
        this.triggerToneSweep(now, 1650, 120, 0.28, 'sawtooth', 0.42);
        this.triggerToneSweep(now, 320, 45, 0.32, 'sine', 0.48);
        this.triggerNoiseBurst(now, 0.22, 3400, 1.2, 0.45, 'highpass');
        this.triggerToneSweep(now + 0.12, 920, 1800, 0.18, 'sine', 0.12);
        break;
      }
      case 'smg':
      case 'p90': {
        this.triggerNoiseBurst(now, 0.068, 1900, 1.1, 0.28, 'bandpass');
        this.triggerToneSweep(now, 260, 82, 0.055, 'triangle', 0.22);
        break;
      }
      case 'pistol': {
        this.triggerNoiseBurst(now, 0.075, 2250, 1.0, 0.3, 'bandpass');
        this.triggerToneSweep(now, 290, 74, 0.068, 'sawtooth', 0.25);
        this.triggerToneSweep(now + 0.015, 2400, 1300, 0.025, 'triangle', 0.08);
        break;
      }
      case 'revolver': {
        this.triggerNoiseBurst(now, 0.22, 1150, 0.75, 0.56, 'lowpass');
        this.triggerNoiseBurst(now, 0.14, 2400, 1.0, 0.32, 'bandpass');
        this.triggerToneSweep(now, 240, 42, 0.19, 'sine', 0.48);
        this.triggerToneSweep(now + 0.09, 1450, 1120, 0.04, 'triangle', 0.1);
        break;
      }
      case 'sniper':
      case 'dmr': {
        this.triggerNoiseBurst(now, 0.24, 1550, 0.7, 0.62, 'lowpass');
        this.triggerNoiseBurst(now, 0.14, 3400, 1.1, 0.42, 'highpass');
        this.triggerToneSweep(now, 290, 38, 0.24, 'sine', 0.56);
        if (arch === 'sniper') {
          this.triggerToneSweep(now + 0.32, 920, 620, 0.045, 'square', 0.08);
          this.triggerToneSweep(now + 0.46, 660, 1080, 0.045, 'square', 0.08);
        }
        break;
      }
      case 'lmg':
      case 'minigun': {
        this.triggerNoiseBurst(now, 0.095, 1320, 0.85, 0.38, 'bandpass');
        this.triggerToneSweep(now, 175, 52, 0.09, 'sawtooth', 0.31);
        this.triggerToneSweep(now + 0.01, 1800, 820, 0.028, 'square', 0.08);
        break;
      }
      case 'launcher': {
        this.triggerNoiseBurst(now, 0.42, 480, 0.6, 0.68, 'lowpass');
        this.triggerToneSweep(now, 160, 36, 0.36, 'sawtooth', 0.54);
        this.triggerNoiseBurst(now + 0.05, 0.28, 1600, 1.1, 0.3, 'bandpass');
        break;
      }
      case 'ak': {
        this.triggerNoiseBurst(now, 0.125, 1280, 0.8, 0.4, 'bandpass');
        this.triggerToneSweep(now, 180, 50, 0.11, 'sawtooth', 0.32);
        this.triggerToneSweep(now + 0.016, 2000, 840, 0.036, 'triangle', 0.11);
        break;
      }
      default: {
        // carbine / bullpup
        this.triggerNoiseBurst(now, 0.11, 1450, 0.9, 0.36, 'bandpass');
        this.triggerToneSweep(now, 195, 58, 0.095, 'sawtooth', 0.28);
        this.triggerToneSweep(now + 0.015, 2200, 900, 0.035, 'triangle', 0.12);
        break;
      }
    }
  }

  public playMinigunSpin(spinRatio: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSpinSoundTime < 0.08) return;
    this.lastSpinSoundTime = now;
    const freq = 140 + spinRatio * 240;
    this.triggerToneSweep(now, freq, freq * 1.08, 0.075, 'triangle', 0.06 + spinRatio * 0.05);
  }

  public playDryFire(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 1100, 620, 0.025, 'square', 0.1);
  }

  public playReloadStart(weaponId: WeaponId, durationSec = 1.6, isEmpty = true): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const arch = getWeaponArchetype(weaponId);
    const d = Math.max(0.5, durationSec);

    if (arch === 'pump_shotgun') {
      const loopEnd = isEmpty ? 0.7 : 0.86;
      const shellTimes = [0.22, 0.44, 0.65].map((r) => now + d * (0.14 + (loopEnd - 0.14) * r));
      for (const st of shellTimes) {
        this.triggerToneSweep(st, 640, 940, 0.04, 'triangle', 0.13);
        this.triggerNoiseBurst(st + 0.015, 0.045, 2200, 1.8, 0.09, 'bandpass');
      }
      if (isEmpty) {
        this.triggerNoiseBurst(now + d * 0.74, 0.08, 1700, 1.4, 0.14, 'bandpass');
        this.triggerToneSweep(now + d * 0.76, 480, 320, 0.06, 'square', 0.14);
        this.triggerToneSweep(now + d * 0.85, 360, 680, 0.055, 'square', 0.15);
      }
      return;
    }

    if (arch === 'double_barrel') {
      // Thumb lever click -> break hinge pop -> twin hull eject clatter -> crisp snap shut
      this.triggerToneSweep(now + d * 0.06, 1300, 880, 0.04, 'square', 0.13);
      this.triggerNoiseBurst(now + d * 0.14, 0.07, 1500, 1.4, 0.12, 'bandpass');
      this.triggerToneSweep(now + d * 0.25, 520, 740, 0.05, 'triangle', 0.11);
      this.triggerToneSweep(now + d * 0.56, 480, 780, 0.05, 'triangle', 0.14);
      this.triggerToneSweep(now + d * 0.68, 520, 860, 0.05, 'triangle', 0.15);
      this.triggerNoiseBurst(now + d * 0.84, 0.07, 1100, 1.2, 0.18, 'bandpass');
      this.triggerToneSweep(now + d * 0.85, 280, 140, 0.065, 'triangle', 0.19);
      return;
    }

    if (arch === 'revolver') {
      // Release latch -> ejector rod brass dump -> speedloader click -> cylinder flick shut
      this.triggerToneSweep(now + d * 0.08, 1320, 920, 0.04, 'triangle', 0.14);
      this.triggerNoiseBurst(now + d * 0.22, 0.07, 2600, 1.6, 0.1, 'bandpass');
      this.triggerToneSweep(now + d * 0.58, 720, 1180, 0.05, 'triangle', 0.16);
      this.triggerToneSweep(now + d * 0.78, 980, 1540, 0.055, 'square', 0.16);
      return;
    }

    if (arch === 'lmg') {
      // Top feed cover unlatch -> belt link click -> drum lock -> feed tray slam
      this.triggerToneSweep(now + d * 0.08, 920, 620, 0.05, 'square', 0.14);
      this.triggerNoiseBurst(now + d * 0.22, 0.08, 1800, 1.4, 0.12, 'bandpass');
      this.triggerToneSweep(now + d * 0.52, 260, 540, 0.08, 'triangle', 0.18);
      this.triggerNoiseBurst(now + d * 0.68, 0.09, 1300, 1.2, 0.16, 'bandpass');
      this.triggerToneSweep(now + d * 0.78, 420, 210, 0.07, 'square', 0.17);
      return;
    }

    if (arch === 'launcher') {
      // Rear vent cap unlock -> heavy tube slide -> lock clunk
      this.triggerNoiseBurst(now + d * 0.1, 0.09, 1200, 1.2, 0.14, 'bandpass');
      this.triggerToneSweep(now + d * 0.46, 220, 440, 0.12, 'triangle', 0.17);
      this.triggerToneSweep(now + d * 0.76, 360, 180, 0.08, 'square', 0.17);
      return;
    }

    // Standard magazine-fed (AR / AK / SMG / P90 / Sniper / DMR / Pistol / Mag Shotgun / Railgun):
    // 1. Mag catch click & smooth mag pull out
    this.triggerToneSweep(now + d * 0.05, 860, 520, 0.04, 'triangle', 0.14);
    this.triggerNoiseBurst(now + d * 0.08, 0.06, 2300, 1.8, 0.09, 'bandpass');
    // 2. Empty mag clatter
    this.triggerToneSweep(now + d * 0.25, 380, 240, 0.045, 'triangle', 0.08);
    // 3. Fresh magazine upward seat thud + latch lock
    const insertBeat = isEmpty ? 0.56 : 0.66;
    this.triggerNoiseBurst(now + d * insertBeat, 0.065, 1450, 1.4, 0.16, 'bandpass');
    this.triggerToneSweep(now + d * insertBeat, 320, 680, 0.055, 'triangle', 0.17);

    // 4. If empty: charging handle / slide / rotating bolt pull + forward slam!
    if (isEmpty) {
      const rackStart = arch === 'sniper' ? 0.70 : 0.75;
      this.triggerNoiseBurst(now + d * rackStart, 0.05, 2700, 1.6, 0.13, 'bandpass');
      this.triggerToneSweep(now + d * rackStart, 980, 680, 0.045, 'square', 0.12);
      this.triggerToneSweep(now + d * (rackStart + 0.08), 640, 1180, 0.045, 'square', 0.14);
    }
  }

  public playReloadFinish(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 620, 1080, 0.045, 'triangle', 0.14);
    this.triggerToneSweep(now + 0.06, 1240, 1580, 0.035, 'square', 0.09);
  }

  public playSupportCallIn(kind: War20SupportId): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.08, 2200, 1.6, 0.14, 'bandpass');
    if (kind === 'airstrike') {
      this.triggerToneSweep(now + 0.03, 920, 440, 0.18, 'sawtooth', 0.2);
      this.triggerToneSweep(now + 0.22, 660, 220, 0.25, 'triangle', 0.18);
    } else if (kind === 'uav') {
      this.triggerToneSweep(now + 0.02, 740, 1480, 0.14, 'sine', 0.18);
      this.triggerToneSweep(now + 0.15, 1480, 1960, 0.16, 'sine', 0.15);
    } else {
      this.triggerToneSweep(now + 0.02, 520, 1040, 0.14, 'triangle', 0.18);
    }
  }

  public playWeaponSwitch(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.05, 1600, 1.4, 0.09, 'bandpass');
    this.triggerToneSweep(now + 0.02, 420, 620, 0.04, 'triangle', 0.08);
  }

  public playWeaponInspect(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 640, 920, 0.045, 'triangle', 0.09);
    this.triggerNoiseBurst(now + 0.06, 0.07, 2100, 1.6, 0.06, 'bandpass');
    this.triggerToneSweep(now + 0.42, 920, 740, 0.05, 'triangle', 0.08);
  }

  public playHitMarker(isHeadshot: boolean, isKill: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (isHeadshot) {
      this.triggerToneSweep(now, 1950, 2650, 0.055, 'sine', 0.24);
      this.triggerToneSweep(now + 0.03, 2800, 2200, 0.06, 'triangle', 0.16);
    } else {
      this.triggerToneSweep(now, 1280, 860, 0.032, 'triangle', 0.16);
    }
    if (isKill) {
      this.triggerToneSweep(now + 0.04, 660, 1320, 0.09, 'sine', 0.18);
    }
  }

  public playShieldBreak(): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 1850, 420, 0.18, 'sawtooth', 0.22);
    this.triggerNoiseBurst(now, 0.14, 3400, 1.5, 0.24, 'highpass');
  }

  public playExplosion(distance: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.12, Math.min(1, 24 / Math.max(4, distance)));

    this.triggerToneSweep(now, 120, 26, 0.55, 'sine', 0.72 * atten);
    this.triggerNoiseBurst(now, 0.65, 520, 0.55, 0.68 * atten, 'lowpass');
    this.triggerNoiseBurst(now + 0.04, 0.4, 1450, 0.9, 0.35 * atten, 'bandpass');
  }

  public playGrenadePin(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 1520, 1880, 0.035, 'triangle', 0.13);
    this.triggerToneSweep(now + 0.04, 1200, 820, 0.03, 'square', 0.09);
  }

  public playGrenadeThrow(): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.14, 1100, 0.85, 0.22, 'bandpass');
    this.triggerToneSweep(now, 320, 160, 0.11, 'sine', 0.14);
  }

  public playGrenadeBounce(impactSpeed: number, distance: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.08, Math.min(1, 20 / Math.max(3, distance)));
    const spdScale = Math.min(1, Math.max(0.25, impactSpeed / 14));
    const freq = 980 + Math.random() * 260;
    this.triggerToneSweep(now, freq, freq * 0.62, 0.045, 'triangle', 0.2 * atten * spdScale);
    this.triggerToneSweep(now + 0.01, freq * 1.45, freq * 0.95, 0.03, 'sine', 0.12 * atten * spdScale);
  }

  public playEmpBlast(distance: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.14, Math.min(1, 24 / Math.max(4, distance)));
    this.triggerToneSweep(now, 1850, 90, 0.48, 'sawtooth', 0.42 * atten);
    this.triggerToneSweep(now, 240, 42, 0.45, 'sine', 0.55 * atten);
    this.triggerNoiseBurst(now, 0.35, 3800, 1.4, 0.36 * atten, 'highpass');
  }

  public playThermiteIgnite(distance: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.14, Math.min(1, 24 / Math.max(4, distance)));
    this.triggerNoiseBurst(now, 0.65, 2200, 0.85, 0.45 * atten, 'bandpass');
    this.triggerToneSweep(now, 420, 120, 0.36, 'sawtooth', 0.3 * atten);
  }

  public playGrenadeDetonate(kind: GrenadeId, distance: number): void {
    if (kind === 'emp') {
      this.playEmpBlast(distance);
    } else if (kind === 'thermite') {
      this.playThermiteIgnite(distance);
    } else {
      this.playExplosion(distance);
    }
  }

  public playEnemyFire(distance: number, isHeavy = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const atten = Math.max(0.06, Math.min(0.45, 16 / Math.max(5, distance)));
    const now = this.ctx.currentTime;
    if (isHeavy) {
      this.triggerToneSweep(now, 380, 110, 0.11, 'sawtooth', atten);
    } else {
      this.triggerToneSweep(now, 880, 240, 0.08, 'sawtooth', atten * 0.75);
    }
  }

  public playSniperCharge(distance: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const atten = Math.max(0.08, Math.min(0.4, 22 / Math.max(6, distance)));
    this.triggerToneSweep(this.ctx.currentTime, 480, 1920, 0.45, 'sine', atten);
  }

  public playPlayerHurt(shieldHit: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (shieldHit) {
      this.triggerToneSweep(now, 720, 280, 0.11, 'sawtooth', 0.24);
      this.triggerNoiseBurst(now, 0.08, 2800, 1.4, 0.14, 'highpass');
    } else {
      this.triggerToneSweep(now, 140, 48, 0.16, 'sine', 0.38);
      this.triggerNoiseBurst(now, 0.11, 550, 0.8, 0.25, 'lowpass');
    }
  }

  public playFootstep(onMetal: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (onMetal) {
      this.triggerNoiseBurst(now, 0.045, 1950, 2.2, 0.08, 'bandpass');
      this.triggerToneSweep(now, 310, 150, 0.045, 'triangle', 0.06);
    } else {
      this.triggerNoiseBurst(now, 0.05, 580, 1.0, 0.09, 'lowpass');
      this.triggerToneSweep(now, 110, 52, 0.05, 'sine', 0.07);
    }
  }

  public playJump(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 160, 380, 0.11, 'sine', 0.13);
    this.triggerNoiseBurst(now, 0.09, 1200, 1.0, 0.08, 'bandpass');
  }

  public playSlideBoost(): void {
    this.init();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Kinetic thruster pop + metallic floor hiss
    this.triggerToneSweep(now, 480, 125, 0.24, 'sawtooth', 0.2);
    this.triggerNoiseBurst(now, 0.36, 1750, 0.85, 0.28, 'bandpass');
    this.triggerNoiseBurst(now + 0.05, 0.28, 3200, 1.2, 0.12, 'highpass');
  }

  public playSlideHop(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 240, 620, 0.14, 'triangle', 0.18);
    this.triggerNoiseBurst(now, 0.1, 1800, 1.1, 0.1, 'bandpass');
  }

  public playDash(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.18, 1600, 0.9, 0.26, 'bandpass');
    this.triggerToneSweep(now, 420, 140, 0.16, 'triangle', 0.18);
  }

  public playJumpPad(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 190, 880, 0.25, 'sawtooth', 0.22);
    this.triggerNoiseBurst(now, 0.16, 1800, 1.2, 0.14, 'bandpass');
  }

  public playPickup(kind: PickupKind): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (kind === 'overdrive') {
      this.triggerToneSweep(now, 440, 880, 0.12, 'triangle', 0.2);
      this.triggerToneSweep(now + 0.08, 880, 1320, 0.18, 'sine', 0.22);
    } else if (kind === 'shield') {
      this.triggerToneSweep(now, 520, 1040, 0.14, 'sine', 0.18);
    } else if (kind === 'health') {
      this.triggerToneSweep(now, 420, 680, 0.11, 'sine', 0.18);
      this.triggerToneSweep(now + 0.07, 680, 920, 0.11, 'sine', 0.16);
    } else {
      this.triggerToneSweep(now, 640, 920, 0.07, 'square', 0.1);
    }
  }

  public playWaveStart(isBoss: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (isBoss) {
      this.triggerToneSweep(now, 140, 95, 0.5, 'sawtooth', 0.34);
      this.triggerToneSweep(now + 0.15, 220, 145, 0.55, 'sawtooth', 0.28);
    } else {
      this.triggerToneSweep(now, 330, 440, 0.15, 'triangle', 0.18);
      this.triggerToneSweep(now + 0.14, 440, 660, 0.2, 'triangle', 0.2);
    }
  }

  public playUpgradePurchase(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 520, 780, 0.07, 'triangle', 0.16);
    this.triggerToneSweep(now + 0.06, 780, 1180, 0.11, 'sine', 0.18);
  }

  public playUpgradeError(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 240, 160, 0.09, 'sawtooth', 0.12);
  }

  public playUiClick(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 880, 560, 0.03, 'triangle', 0.09);
  }

  public playRadioSquelch(urgent = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.065, 2100, 1.5, 0.14, 'bandpass');
    if (urgent) {
      this.triggerToneSweep(now + 0.02, 1320, 1320, 0.06, 'sine', 0.12);
      this.triggerToneSweep(now + 0.09, 1760, 1760, 0.06, 'sine', 0.12);
    } else {
      this.triggerToneSweep(now + 0.02, 1180, 1480, 0.045, 'triangle', 0.09);
    }
  }

  public playMissionChime(completed = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (completed) {
      this.triggerToneSweep(now, 523.25, 523.25, 0.12, 'triangle', 0.16);
      this.triggerToneSweep(now + 0.1, 659.25, 659.25, 0.12, 'triangle', 0.16);
      this.triggerToneSweep(now + 0.2, 783.99, 1046.5, 0.28, 'sine', 0.2);
    } else {
      this.triggerToneSweep(now, 440, 660, 0.14, 'triangle', 0.14);
      this.triggerToneSweep(now + 0.11, 660, 880, 0.18, 'sine', 0.15);
    }
  }


  public playDoorLatch(opening: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.05, 1100, 1.4, 0.12, 'bandpass');
    this.triggerToneSweep(now + 0.02, opening ? 240 : 320, opening ? 340 : 180, 0.14, 'triangle', 0.12);
  }

  public playCashRegister(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.04, 2400, 1.5, 0.14, 'highpass');
    this.triggerToneSweep(now + 0.04, 1560, 1580, 0.16, 'sine', 0.2);
    this.triggerToneSweep(now + 0.11, 2090, 2120, 0.25, 'sine', 0.22);
  }

  public playCarHorn(isBus = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (isBus) {
      this.triggerToneSweep(now, 175, 170, 0.28, 'sawtooth', 0.16);
      this.triggerToneSweep(now, 220, 215, 0.28, 'sawtooth', 0.12);
    } else {
      this.triggerToneSweep(now, 370, 365, 0.18, 'sawtooth', 0.14);
      this.triggerToneSweep(now, 465, 460, 0.18, 'sawtooth', 0.11);
    }
  }

  public playPoliceSirenBlip(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 640, 1180, 0.34, 'triangle', 0.09);
    this.triggerToneSweep(now + 0.34, 1180, 620, 0.34, 'triangle', 0.09);
  }

  public playBustAlarm(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerToneSweep(now, 420, 260, 0.18, 'sawtooth', 0.18);
    this.triggerToneSweep(now + 0.2, 360, 210, 0.24, 'sawtooth', 0.18);
  }

  public playRefuelWrench(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.07, 1600, 1.2, 0.14, 'bandpass');
    this.triggerToneSweep(now + 0.06, 380, 760, 0.16, 'triangle', 0.16);
  }

  public playKnifeSlash(isThrow = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, isThrow ? 0.11 : 0.14, isThrow ? 2600 : 1950, 1.4, 0.2, 'bandpass');
    this.triggerToneSweep(now, isThrow ? 780 : 520, 210, 0.11, 'triangle', 0.1);
  }

  public playKnifeHit(isKill = false): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(now, 0.08, 1200, 1.1, 0.26, 'lowpass');
    this.triggerToneSweep(now, isKill ? 320 : 210, 85, 0.12, 'sawtooth', 0.18);
  }


  private triggerToneSweep(
    startTime: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.008, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private triggerNoiseBurst(
    startTime: number,
    duration: number,
    filterFreq: number,
    q: number,
    peakGain: number,
    filterType: BiquadFilterType,
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    src.start(startTime, Math.random() * 0.5, duration + 0.02);
  }

  public dispose(): void {
    this.stopAmbient();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
