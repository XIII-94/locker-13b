export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.currentTheme = null;
    this.ambientNodes = [];
    this.ambientTimer = null;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopAmbient();
    } else if (this.currentTheme) {
      const t = this.currentTheme;
      this.currentTheme = null;
      this.setAmbient(t);
    }
    return this.muted;
  }

  stopAmbient() {
    clearInterval(this.ambientTimer);
    this.ambientTimer = null;
    this.ambientNodes.forEach((n) => {
      try { n.stop?.(); n.disconnect?.(); } catch {}
    });
    this.ambientNodes = [];
  }

  setAmbient(theme) {
    if (!theme || theme === this.currentTheme) return;
    this.currentTheme = theme;
    this.stopAmbient();
    if (this.muted) return;

    try {
      this.init();
      const now = this.ctx.currentTime;

      if (theme === 'corridor') {
        // Fluorescent lamp hum (60Hz + 120Hz)
        [60, 120].forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(i === 0 ? 0.018 : 0.008, now);
          osc.connect(gain); gain.connect(this.ctx.destination);
          osc.start(now);
          this.ambientNodes.push(osc, gain);
        });
      } else if (theme === 'darkroom') {
        // Periodic water drip in developing tray
        this.ambientTimer = setInterval(() => {
          if (this.muted || !this.ctx) return;
          const t = this.ctx.currentTime;
          this.tone(720, 1350, 0.09, 'sine', 0.045, t);
        }, 3200);
      } else if (theme === 'office') {
        // Soft rain outside window (looping lowpass noise)
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 480;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.032, now);
        src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
        src.start(now);
        this.ambientNodes.push(src, filter, gain);
      } else {
        // Auditorium / Archive subtle low eerie drone
        [48, 51.5].forEach((freq) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.014, now);
          osc.connect(gain); gain.connect(this.ctx.destination);
          osc.start(now);
          this.ambientNodes.push(osc, gain);
        });
      }
    } catch {}
  }

  play(sfxName) {
    if (this.muted) return;
    this.init();
    const now = this.ctx.currentTime;

    switch (sfxName) {
      case 'click':
        this.tone(600, 200, 0.05, 'triangle', 0.12, now); break;
      case 'error':
        this.tone(150, 90, 0.25, 'sawtooth', 0.18, now); break;
      case 'unlock':
        this.tone(440, 880, 0.12, 'sine', 0.15, now);
        this.tone(660, 1320, 0.15, 'sine', 0.15, now + 0.1); break;
      case 'switch_heavy':
        this.tone(120, 60, 0.08, 'square', 0.2, now); break;
      case 'metal_clank':
        this.tone(320, 110, 0.35, 'sawtooth', 0.22, now); break;
      case 'door_bang':
      case 'heavy_door_slam':
      case 'rope_snap_thud':
        this.tone(95, 28, 0.45, 'triangle', 0.45, now);
        this.noise(0.25, 0.25, now); break;
      case 'creak':
      case 'chair_creak':
        this.tone(260, 190, 0.55, 'sawtooth', 0.08, now); break;
      case 'heartbeat_fast':
        this.tone(65, 35, 0.14, 'sine', 0.35, now);
        this.tone(60, 32, 0.16, 'sine', 0.28, now + 0.22); break;
      case 'tape_hiss':
        this.noise(0.9, 0.07, now); break;
      case 'phone_ring':
        this.tone(820, 820, 0.22, 'sine', 0.12, now);
        this.tone(820, 820, 0.22, 'sine', 0.12, now + 0.3); break;
      case 'knock':
        this.tone(180, 90, 0.08, 'triangle', 0.3, now);
        this.tone(180, 90, 0.08, 'triangle', 0.3, now + 0.22);
        this.tone(180, 90, 0.08, 'triangle', 0.3, now + 0.44); break;
      case 'flash_burst':
        this.tone(1200, 180, 0.4, 'sine', 0.2, now);
        this.noise(0.3, 0.15, now); break;
      default:
        this.tone(300, 250, 0.08, 'sine', 0.08, now);
    }
  }

  tone(startFreq, endFreq, duration, type, volume, startTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), startTime + duration);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(startTime); osc.stop(startTime + duration);
  }

  noise(duration, volume, startTime) {
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    src.connect(gain); gain.connect(this.ctx.destination);
    src.start(startTime);
  }
}
