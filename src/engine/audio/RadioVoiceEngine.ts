import { SoundEngine } from '../audio/SoundEngine';
import { STORY_CHARACTERS } from '../data/campaignStory';
import { ActiveDialogueHud, DialogueLine, Vec3Tuple } from '../types';

const NATURAL_FEMALE_HINTS = [
  'aria',
  'jenny',
  'samantha',
  'libby',
  'sonia',
  'karen',
  'victoria',
  'serena',
  'google us english',
  'zira',
  'female',
];

const NATURAL_MALE_HINTS = [
  'guy',
  'ryan',
  'daniel',
  'arthur',
  'christopher',
  'eric',
  'davis',
  'george',
  'google uk english male',
  'alex',
  'david',
  'male',
];

export class RadioVoiceEngine {
  private sound: SoundEngine;
  private queue: DialogueLine[] = [];
  private activeLine: DialogueLine | null = null;
  private activeSafetyTimer = 0;
  private gapTimer = 0;
  private chromeResumeTimer = 0;
  private speechFinished = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private utteranceToken = 0;
  private playerCallsign = 'VEGA';
  private muted = false;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesBound = false;

  constructor(sound: SoundEngine) {
    this.sound = sound;
    this.bindVoiceList();
  }

  private bindVoiceList(): void {
    if (this.voicesBound || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    this.voicesBound = true;
    const refresh = () => {
      try {
        this.cachedVoices = window.speechSynthesis.getVoices() || [];
      } catch {
        this.cachedVoices = [];
      }
    };
    refresh();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
    } catch {
      // ignore older browser voice list events
    }
  }

  public setPlayerCallsign(callsign: string): void {
    this.playerCallsign = callsign.trim().toUpperCase() || 'VEGA';
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancelSpeechSynthesis();
    }
  }

  public isSpeaking(): boolean {
    return this.activeLine !== null;
  }

  public getActiveSpeakerWorldPos(): Vec3Tuple | null {
    return this.activeLine?.speakerWorldPos ?? null;
  }

  public enqueue(lines: DialogueLine[], interrupt = false): void {
    if (!lines || lines.length === 0) return;
    if (interrupt) {
      this.stopAll();
    }
    this.queue.push(...lines);
    if (!this.activeLine && this.gapTimer <= 0) {
      this.advanceQueue();
    }
  }

  public stopAll(): void {
    this.queue = [];
    this.activeLine = null;
    this.activeSafetyTimer = 0;
    this.gapTimer = 0;
    this.speechFinished = false;
    this.utteranceToken++;
    this.currentUtterance = null;
    this.cancelSpeechSynthesis();
  }

  public update(dt: number): void {
    if (this.gapTimer > 0) {
      this.gapTimer -= dt;
      if (this.gapTimer <= 0 && !this.activeLine) {
        this.advanceQueue();
      }
      return;
    }

    if (!this.activeLine) return;

    this.activeSafetyTimer -= dt;

    // Chrome speechSynthesis pauses utterances longer than ~14s unless nudged cleanly
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !this.muted) {
      const synth = window.speechSynthesis;
      if (synth.speaking) {
        this.chromeResumeTimer += dt;
        if (this.chromeResumeTimer >= 9.0) {
          this.chromeResumeTimer = 0;
          try {
            if (!synth.paused) {
              synth.pause();
              synth.resume();
            }
          } catch {
            // ignore
          }
        }
      }
    }

    if (this.speechFinished || this.activeSafetyTimer <= 0) {
      this.activeLine = null;
      this.currentUtterance = null;
      if (this.queue.length > 0) {
        this.gapTimer = 0.28;
      }
    }
  }

  public getActiveHud(): ActiveDialogueHud | null {
    if (!this.activeLine) return null;
    const speaker = STORY_CHARACTERS[this.activeLine.speakerId];
    const callsign =
      this.activeLine.speakerDisplayName ??
      (this.activeLine.speakerId === 'player' ? this.playerCallsign : speaker.callsign);
    return {
      speakerId: this.activeLine.speakerId,
      callsign,
      role: speaker.role,
      accentColor: speaker.accentColor,
      text: this.activeLine.text.replace(/\{PLAYER\}/g, this.playerCallsign),
    };
  }

  private advanceQueue(): void {
    const next = this.queue.shift() ?? null;
    if (!next) {
      this.activeLine = null;
      this.activeSafetyTimer = 0;
      this.speechFinished = false;
      return;
    }

    this.activeLine = next;
    this.speechFinished = false;
    this.chromeResumeTimer = 0;

    const cleanText = next.text.replace(/\{PLAYER\}/g, this.playerCallsign);
    const wordCount = Math.max(1, cleanText.trim().split(/\s+/).length);
    // Safety deadline is much longer than spoken time so speechSynthesis NEVER cuts off prematurely
    const hasSpeechApi =
      !this.muted &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';

    this.activeSafetyTimer = hasSpeechApi
      ? Math.max(12, wordCount * 0.72 + 4.0)
      : Math.max(3.2, wordCount * 0.36 + 1.4, next.durationSec);

    if (!next.speakerWorldPos) {
      this.sound.playRadioSquelch(Boolean(next.urgent));
    }
    this.speakLine(next, cleanText);
  }

  private scoreVoice(
    v: SpeechSynthesisVoice,
    genderHint: 'female' | 'male' | undefined,
  ): number {
    const name = v.name.toLowerCase();
    const lang = v.lang.toLowerCase();
    if (!lang.startsWith('en')) return -100;
    if (name.includes('espeak') || name.includes('festival') || name.includes('compact')) {
      return -50;
    }

    let score = 0;
    if (name.includes('natural') || name.includes('neural')) score += 45;
    if (name.includes('online')) score += 20;
    if (name.includes('google')) score += 28;
    if (name.includes('microsoft')) score += 16;
    if (lang === 'en-us' || lang === 'en-gb') score += 8;

    const hints = genderHint === 'female' ? NATURAL_FEMALE_HINTS : NATURAL_MALE_HINTS;
    const otherHints = genderHint === 'female' ? NATURAL_MALE_HINTS : NATURAL_FEMALE_HINTS;
    if (hints.some((h) => name.includes(h))) score += 24;
    if (otherHints.some((h) => name.includes(h))) score -= 12;

    return score;
  }

  private pickVoiceForSpeaker(
    speakerId: DialogueLine['speakerId'],
  ): SpeechSynthesisVoice | null {
    const synth = window.speechSynthesis;
    const rawVoices = this.cachedVoices.length > 0 ? this.cachedVoices : synth.getVoices();
    if (!rawVoices || rawVoices.length === 0) return null;
    this.cachedVoices = rawVoices;

    const profile = STORY_CHARACTERS[speakerId];
    const english = rawVoices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const pool = english.length > 0 ? english : rawVoices;

    const ranked = [...pool].sort(
      (a, b) =>
        this.scoreVoice(b, profile.voiceGenderHint) -
        this.scoreVoice(a, profile.voiceGenderHint),
    );
    const variant = profile.voiceVariant ?? 0;
    // Only step into top-scoring candidates so we never pick robotic fallback voices
    const topPool = ranked.slice(0, Math.min(4, ranked.length));
    return topPool[variant % topPool.length] ?? ranked[0] ?? null;
  }

  private speakLine(line: DialogueLine, spokenText: string): void {
    if (
      this.muted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return;
    }

    try {
      const synth = window.speechSynthesis;
      const token = ++this.utteranceToken;
      synth.cancel();

      const speaker = STORY_CHARACTERS[line.speakerId];
      // Add natural punctuation spacing so browser TTS pauses like human speech
      const naturalText = spokenText.replace(/\s*—\s*/g, ', ').replace(/\s*\.\.\.\s*/g, ', ');

      const utter = new SpeechSynthesisUtterance(naturalText);
      const basePitch = line.voicePitchOverride ?? speaker.voicePitch;
      const baseRate = line.voiceRateOverride ?? speaker.voiceRate;
      utter.pitch = Math.max(0.84, Math.min(1.12, basePitch));
      utter.rate = Math.max(0.88, Math.min(1.06, baseRate));
      utter.volume = 0.92;

      const voice = this.pickVoiceForSpeaker(line.speakerId);
      if (voice) {
        utter.voice = voice;
      }

      const markDone = () => {
        if (this.utteranceToken !== token) return;
        this.speechFinished = true;
      };
      utter.onend = markDone;
      utter.onerror = markDone;

      this.currentUtterance = utter;
      synth.speak(utter);
    } catch {
      // Fallback safely to timer if browser blocks speechSynthesis
    }
  }

  private cancelSpeechSynthesis(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}
