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

class SoundEffectEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmEnabled = true;
    this.bgmMode = 'none'; // 'none' | 'field' | 'boss'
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
    const stepMs = this.bgmMode === 'boss' ? 145 : 195;
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.bgmEnabled || this.bgmMode === 'none') return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const isBoss = this.bgmMode === 'boss';
      const melody = isBoss ? BOSS_MELODY : FIELD_MELODY;
      const bass = isBoss ? BOSS_BASS : FIELD_BASS;
      const idx = this.bgmStep % melody.length;
      const mFreq = melody[idx];
      const bFreq = bass[idx];
      if (mFreq > 0) {
        this.tone(isBoss ? 0.12 : 0.16, mFreq, mFreq, isBoss ? 'square' : 'triangle', isBoss ? 0.032 : 0.038);
      }
      if (bFreq > 0) {
        this.tone(isBoss ? 0.11 : 0.15, bFreq, bFreq, 'triangle', isBoss ? 0.042 : 0.035);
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
