// 外部音源不要の Web Audio API レトロアクション効果音＆BGMエンジン（iOS Safari対応）
const FIELD_MELODY = [
  523.25, 0, 659.25, 587.33, 523.25, 0, 783.99, 0,
  659.25, 587.33, 523.25, 440.0, 392.0, 0, 440.0, 493.88,
  523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
  587.33, 659.25, 523.25, 0, 392.0, 0, 0, 0,
];
const FIELD_BASS = [
  130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
  164.81, 0, 130.81, 0, 196.0, 0, 146.83, 0,
  130.81, 0, 196.0, 0, 174.61, 0, 130.81, 0,
  146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0,
];

const DUNGEON_MELODY = [
  293.66, 0, 349.23, 0, 329.63, 293.66, 261.63, 0,
  220.0, 0, 261.63, 293.66, 329.63, 0, 0, 0,
  349.23, 0, 440.0, 0, 392.0, 349.23, 329.63, 0,
  293.66, 0, 261.63, 220.0, 246.94, 0, 220.0, 0,
];
const DUNGEON_BASS = [
  110.0, 0, 0, 110.0, 116.54, 0, 0, 110.0,
  98.0, 0, 0, 98.0, 110.0, 0, 82.41, 0,
  116.54, 0, 0, 116.54, 130.81, 0, 0, 130.81,
  98.0, 0, 87.31, 0, 82.41, 0, 110.0, 0,
];

const BOSS_MELODY = [
  329.63, 0, 349.23, 329.63, 293.66, 0, 329.63, 0,
  440.0, 0, 415.30, 392.0, 349.23, 329.63, 293.66, 0,
  329.63, 392.0, 440.0, 0, 493.88, 440.0, 392.0, 349.23,
  329.63, 293.66, 261.63, 293.66, 329.63, 0, 246.94, 0,
];
const BOSS_BASS = [
  110.0, 110.0, 0, 110.0, 98.0, 98.0, 0, 98.0,
  87.31, 87.31, 0, 87.31, 98.0, 0, 82.41, 0,
  110.0, 110.0, 0, 110.0, 123.47, 0, 110.0, 98.0,
  87.31, 0, 98.0, 0, 82.41, 82.41, 0, 82.41,
];

const WORLD2_FIELD_MELODY = [
  587.33, 0, 783.99, 880.0, 783.99, 659.25, 587.33, 0,
  523.25, 587.33, 659.25, 0, 783.99, 0, 880.0, 0,
  1046.5, 0, 880.0, 783.99, 659.25, 0, 783.99, 587.33,
  523.25, 0, 440.0, 523.25, 587.33, 0, 0, 0,
];
const WORLD2_FIELD_BASS = [
  146.83, 0, 220.0, 0, 164.81, 0, 220.0, 0,
  130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
  174.61, 0, 220.0, 0, 164.81, 0, 196.0, 0,
  130.81, 0, 146.83, 0, 146.83, 0, 220.0, 0,
];

const WORLD3_FIELD_MELODY = [
  440.0, 0, 523.25, 0, 659.25, 587.33, 523.25, 0,
  493.88, 0, 392.0, 440.0, 523.25, 0, 0, 0,
  659.25, 0, 783.99, 0, 659.25, 587.33, 523.25, 493.88,
  440.0, 0, 392.0, 329.63, 440.0, 0, 0, 0,
];
const WORLD3_FIELD_BASS = [
  110.0, 0, 164.81, 0, 110.0, 0, 164.81, 0,
  98.0, 0, 146.83, 0, 130.81, 0, 196.0, 0,
  110.0, 0, 164.81, 0, 123.47, 0, 164.81, 0,
  98.0, 0, 82.41, 0, 110.0, 0, 164.81, 0,
];

// ワールド4: マリンバ／ウクレレ＆スチールパン風（明るい長調・跳ねるリズム）
const WORLD4_FIELD_MELODY = [
  659.25, 783.99, 0, 880.0, 783.99, 659.25, 0, 587.33,
  659.25, 0, 783.99, 1046.5, 880.0, 783.99, 659.25, 0,
  587.33, 659.25, 0, 783.99, 880.0, 0, 783.99, 659.25,
  587.33, 523.25, 587.33, 659.25, 0, 0, 783.99, 0,
];
const WORLD4_FIELD_BASS = [
  130.81, 0, 196.0, 0, 174.61, 0, 261.63, 0,
  130.81, 0, 196.0, 0, 174.61, 0, 220.0, 0,
  146.83, 0, 220.0, 0, 130.81, 0, 196.0, 0,
  98.0, 0, 146.83, 0, 130.81, 0, 196.0, 0,
];

// ワールド4ダンジョン: 潮騒マリンバ（地上より少し落ち着いた短調寄り）
const WORLD4_DUNGEON_MELODY = [
  523.25, 0, 659.25, 587.33, 523.25, 0, 440.0, 0,
  493.88, 0, 587.33, 659.25, 783.99, 0, 659.25, 0,
  523.25, 0, 659.25, 587.33, 493.88, 0, 440.0, 493.88,
  523.25, 0, 0, 392.0, 440.0, 0, 0, 0,
];
const WORLD4_DUNGEON_BASS = [
  110.0, 0, 164.81, 0, 130.81, 0, 196.0, 0,
  98.0, 0, 146.83, 0, 110.0, 0, 164.81, 0,
  110.0, 0, 164.81, 0, 98.0, 0, 146.83, 0,
  130.81, 0, 98.0, 0, 110.0, 0, 164.81, 0,
];

class SoundEffectEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmEnabled = true;
    this.bgmMode = 'none'; // 'none' | 'field' | 'world2Field' | 'world3Field' | 'world4Field' | 'world4Dungeon' | 'dungeon' | 'boss'
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setBgmMode(mode) {
    if (this.bgmMode === mode && this.bgmTimer) return;
    this.bgmMode = mode;
    this.stopBgmLoop();
    if (mode !== 'none' && this.enabled && this.bgmEnabled) {
      this.startBgmLoop();
    }
  }

  setBgmEnabled(on) {
    this.bgmEnabled = on;
    if (!on || !this.enabled) {
      this.stopBgmLoop();
    } else if (this.bgmMode !== 'none') {
      this.unlock();
      this.startBgmLoop();
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) {
      this.stopBgmLoop();
    } else if (this.bgmEnabled && this.bgmMode !== 'none') {
      this.unlock();
      this.startBgmLoop();
    }
  }

  startBgmLoop() {
    if (this.bgmTimer || this.bgmMode === 'none') return;
    const stepMs = this.bgmMode === 'boss'
      ? 145
      : (this.bgmMode === 'world2Field' ? 172 : (this.bgmMode === 'world3Field' ? 205 : (this.bgmMode === 'world4Field' ? 158 : (this.bgmMode === 'world4Dungeon' ? 175 : (this.bgmMode === 'dungeon' ? 185 : 195)))));
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.bgmEnabled || this.bgmMode === 'none') return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const mode = this.bgmMode;
      const melody = mode === 'boss'
        ? BOSS_MELODY
        : (mode === 'world4Dungeon'
          ? WORLD4_DUNGEON_MELODY
          : (mode === 'dungeon'
          ? DUNGEON_MELODY
          : (mode === 'world4Field'
            ? WORLD4_FIELD_MELODY
            : (mode === 'world3Field'
              ? WORLD3_FIELD_MELODY
              : (mode === 'world2Field' ? WORLD2_FIELD_MELODY : FIELD_MELODY)))));
      const bass = mode === 'boss'
        ? BOSS_BASS
        : (mode === 'world4Dungeon'
          ? WORLD4_DUNGEON_BASS
          : (mode === 'dungeon'
          ? DUNGEON_BASS
          : (mode === 'world4Field'
            ? WORLD4_FIELD_BASS
            : (mode === 'world3Field'
              ? WORLD3_FIELD_BASS
              : (mode === 'world2Field' ? WORLD2_FIELD_BASS : FIELD_BASS)))));
      const idx = this.bgmStep % melody.length;
      const mFreq = melody[idx];
      const bFreq = bass[idx];
      if (mFreq > 0) {
        const wave = mode === 'boss' ? 'square' : ((mode === 'dungeon' || mode === 'world3Field') ? 'sine' : (mode === 'world2Field' ? 'sawtooth' : 'triangle'));
        const vol = mode === 'boss' ? 0.032 : (mode === 'world2Field' ? 0.022 : (mode === 'world3Field' ? 0.036 : (mode === 'dungeon' ? 0.034 : 0.038)));
        this.tone(mode === 'boss' ? 0.12 : (mode === 'world3Field' ? 0.18 : 0.15), mFreq, mFreq, wave, vol);
      }
      if (bFreq > 0) {
        const bVol = mode === 'boss' ? 0.042 : (mode === 'dungeon' ? 0.036 : 0.035);
        this.tone(mode === 'boss' ? 0.11 : 0.16, bFreq, bFreq, 'triangle', bVol);
      }
      this.bgmStep++;
    }, stepMs);
  }

  stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  play(kind) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    switch (kind) {
      case 'bite':
        this.tone(0.08, 420, 180, 'square', 0.12);
        break;
      case 'tailWhip':
        this.tone(0.18, 660, 150, 'sawtooth', 0.16);
        break;
      case 'hitEnemy':
        this.tone(0.10, 220, 95, 'triangle', 0.20);
        break;
      case 'critHit':
        this.tone(0.12, 740, 260, 'square', 0.16);
        this.arpeggio([660, 990], 0.045, 'triangle', 0.15);
        break;
      case 'backstab':
        this.tone(0.10, 980, 320, 'square', 0.18);
        this.arpeggio([784, 1175, 1568], 0.04, 'triangle', 0.16);
        break;
      case 'eatBug':
        this.arpeggio([523, 659, 784], 0.055, 'sine', 0.14);
        break;
      case 'potion':
        this.arpeggio([440, 587, 784, 987], 0.05, 'sine', 0.15);
        break;
      case 'pickupXP':
        this.tone(0.07, 880, 1320, 'sine', 0.085);
        break;
      case 'dodge':
        this.tone(0.13, 300, 620, 'triangle', 0.12);
        break;
      case 'splash':
        this.tone(0.11, 520, 920, 'sine', 0.09);
        break;
      case 'sunBask':
        this.arpeggio([440, 554, 659, 880], 0.075, 'triangle', 0.15);
        break;
      case 'scalePowerup':
        this.arpeggio([587, 740, 880, 1175], 0.07, 'triangle', 0.17);
        break;
      case 'tailDrop':
        this.tone(0.15, 560, 220, 'square', 0.14);
        break;
      case 'hurt':
        this.tone(0.16, 185, 72, 'sawtooth', 0.18);
        break;
      case 'levelUp':
        this.arpeggio([523, 659, 784, 1046], 0.085, 'triangle', 0.18);
        break;
      case 'victory':
        this.arpeggio([523, 659, 784, 1046, 1318, 1568], 0.095, 'triangle', 0.20);
        break;
      case 'bossWarning':
        this.arpeggio([220, 185, 220, 165], 0.12, 'sawtooth', 0.16);
        break;
      case 'bossEnrage':
        this.tone(0.32, 260, 95, 'sawtooth', 0.22);
        this.arpeggio([196, 185, 174, 146], 0.08, 'square', 0.14);
        break;
      case 'alert':
        this.tone(0.14, 580, 1180, 'square', 0.14);
        break;
      case 'suspicious':
        this.arpeggio([420, 520], 0.07, 'triangle', 0.10);
        break;
      case 'tackle':
        this.tone(0.22, 190, 80, 'sawtooth', 0.22);
        this.tone(0.16, 360, 140, 'square', 0.10);
        break;
      case 'shatter':
        this.tone(0.24, 180, 52, 'sawtooth', 0.22);
        this.arpeggio([260, 180, 120], 0.055, 'square', 0.12);
        break;
      case 'tongueHook':
        this.tone(0.12, 340, 960, 'triangle', 0.15);
        this.tone(0.10, 820, 420, 'sine', 0.12);
        break;
      case 'sunBeam':
        this.arpeggio([880, 1175, 1568, 1976], 0.045, 'triangle', 0.14);
        this.tone(0.32, 720, 1240, 'sine', 0.11);
        break;
      case 'moltStealth':
        this.tone(0.28, 780, 260, 'sine', 0.13);
        this.arpeggio([520, 392, 311], 0.06, 'sine', 0.09);
        break;
      case 'shrine':
        this.arpeggio([392, 494, 587, 784], 0.09, 'sine', 0.15);
        break;
      case 'puzzleSolve':
        this.arpeggio([523, 587, 659, 784, 1046], 0.085, 'triangle', 0.17);
        break;
      case 'switchPress':
        this.tone(0.08, 660, 880, 'triangle', 0.13);
        break;
      case 'switchFail':
        this.arpeggio([240, 180], 0.09, 'sawtooth', 0.14);
        break;
      case 'doorOpen':
        this.tone(0.28, 140, 240, 'triangle', 0.18);
        this.arpeggio([392, 523], 0.09, 'triangle', 0.12);
        break;
      case 'crestGet':
        this.arpeggio([523, 659, 784, 988, 1046, 1318], 0.09, 'triangle', 0.20);
        break;
      case 'thunder':
        this.tone(0.32, 220, 48, 'sawtooth', 0.22);
        this.tone(0.18, 880, 140, 'square', 0.10);
        break;
      case 'windGust':
        this.tone(0.38, 180, 420, 'triangle', 0.12);
        break;
      case 'worldWarp':
        this.arpeggio([392, 523, 659, 784, 1046, 1318, 1568], 0.075, 'triangle', 0.18);
        break;
      case 'skillUpgrade':
        this.arpeggio([587, 784, 988, 1175, 1568], 0.075, 'triangle', 0.20);
        break;
      case 'uiClick':
        this.tone(0.05, 620, 840, 'sine', 0.08);
        break;
      default:
        break;
    }
  }

  tone(duration, startFreq, endFreq, type, volume) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  arpeggio(notes, stepDur, type, volume) {
    const base = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const t = base + idx * stepDur;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + stepDur * 1.2);
    });
  }
}

export const soundEngine = new SoundEffectEngine();
