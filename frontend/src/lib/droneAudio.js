// Synthesizes authentic brushless ESC, LiPo battery, RC bind, and spotlight audio via Web Audio API.

class DroneAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureContext() {
    if (this.muted || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  _tone(freq, startOffset, duration, { type = "triangle", gain = 0.09, endFreq = null } = {}) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    // Motor windings produce a crisp upper harmonic alongside the fundamental
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(freq * 2, now);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(Math.min(freq * 1.4, 4800), now);
    filter.Q.setValueAtTime(2.2, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.006);
    env.gain.setValueAtTime(gain * 0.85, now + Math.max(0.01, duration - 0.018));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.25, now);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + duration + 0.02);
    subOsc.stop(now + duration + 0.02);
  }

  // Tactile mechanical header pin snap
  playWireSnap() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    this._tone(1120, 0, 0.028, { type: "square", gain: 0.045, endFreq: 1680 });
  }

  // Wrong port / polarity mismatch warning buzz
  playPinMismatch() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    this._tone(210, 0, 0.09, { type: "sawtooth", gain: 0.06, endFreq: 145 });
    this._tone(165, 0.1, 0.12, { type: "sawtooth", gain: 0.055, endFreq: 115 });
  }

  // Subtle ascending tick as user drags the arming throttle lever
  playThrottleStep(ratio = 0.5) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const freq = 420 + Math.max(0, Math.min(1, ratio)) * 900;
    this._tone(freq, 0, 0.032, { type: "triangle", gain: 0.03 });
  }

  // Iconic BLHeli / SimonK LiPo battery connection chime: 3 rising notes + 2 cell-check beeps
  playBatteryConnect() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    // Classic 3-tone ESC boot melody (E6 -> G6 -> C7)
    this._tone(1318.5, 0.02, 0.09, { type: "square", gain: 0.075 });
    this._tone(1568.0, 0.125, 0.09, { type: "square", gain: 0.075 });
    this._tone(2093.0, 0.23, 0.13, { type: "square", gain: 0.08 });

    // Brief pause, then 4S/FC initialization confirmation (low -> high)
    this._tone(1174.7, 0.44, 0.08, { type: "triangle", gain: 0.07 });
    this._tone(1975.5, 0.56, 0.16, { type: "triangle", gain: 0.085 });
  }

  // ELRS / 2.4GHz RC telemetry handshake lock
  playRcBind() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    this._tone(1661.2, 0.02, 0.055, { type: "triangle", gain: 0.065 });
    this._tone(2217.5, 0.09, 0.055, { type: "triangle", gain: 0.065 });
    this._tone(2793.8, 0.16, 0.12, { type: "sine", gain: 0.08 });
  }

  // High-intensity spotlight relay click + boost charge
  playLightSwitch(on = true) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    if (on) {
      this._tone(880, 0, 0.025, { type: "square", gain: 0.045 });
      this._tone(620, 0.03, 0.14, { type: "sine", gain: 0.055, endFreq: 1480 });
    } else {
      this._tone(1240, 0, 0.09, { type: "sine", gain: 0.045, endFreq: 420 });
    }
  }

  // FC Arming beep + smooth brushless rotor spool-up
  playArmAndTakeoff() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    // Arming confirmation (short + long high tone)
    this._tone(1760, 0.02, 0.07, { type: "square", gain: 0.075 });
    this._tone(2637, 0.12, 0.2, { type: "square", gain: 0.085 });

    // Gentle filtered air/prop spool-up sweep
    const now = ctx.currentTime + 0.25;
    const duration = 1.15;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.85);
    filter.frequency.exponentialRampToValueAtTime(340, now + duration);
    filter.Q.setValueAtTime(2.6, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.045, now + 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  // Subtle waypoint lock tone during autonomous tour
  playWaypointPing() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    this._tone(1975.5, 0, 0.06, { type: "sine", gain: 0.04 });
    this._tone(2637.0, 0.07, 0.09, { type: "sine", gain: 0.045 });
  }
}

export const droneAudio = new DroneAudioEngine();
