// 外部音源不要の Web Audio API レトロアクション効果音エンジン（iOS Safari対応）
class SoundEffectEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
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
      case 'eatBug':
        this.arpeggio([523, 659, 784], 0.055, 'sine', 0.14);
        break;
      case 'pickupXP':
        this.tone(0.07, 880, 1320, 'sine', 0.09);
        break;
      case 'dodge':
        this.tone(0.13, 300, 620, 'triangle', 0.12);
        break;
      case 'sunBask':
        this.arpeggio([440, 554, 659, 880], 0.075, 'triangle', 0.15);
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
        this.arpeggio([523, 659, 784, 1046, 1318], 0.10, 'triangle', 0.20);
        break;
      case 'bossWarning':
        this.arpeggio([220, 185, 220, 165], 0.12, 'sawtooth', 0.16);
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
