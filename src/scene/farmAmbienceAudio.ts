/**
 * Lightweight procedural Web Audio ambience engine for Krushi Gurukul.
 * Zero external files — synthesizes breeze, rain-on-polyfilm, pump hum, water trickle,
 * and exhaust fan airflow dynamically from live simulation telemetry.
 * Starts muted by default; AudioContext is created only on explicit user toggle.
 */

export interface AmbienceParams {
  windMs: number;
  rainMmHr: number;
  irrigationActive: boolean;
  fansActive: boolean;
  flowLph: number;
  isPlaying: boolean;
}

export class FarmAmbienceAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private pumpGain: GainNode | null = null;
  private pumpOsc: OscillatorNode | null = null;
  private trickleGain: GainNode | null = null;
  private fanGain: GainNode | null = null;
  private enabled = false;
  private disposed = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    if (this.disposed) return false;
    this.enabled = next;

    if (next) {
      if (!this.ctx) {
        this.initGraph();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Browser may still block resume until next gesture
        });
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.18);
      }
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.12);
    }

    return this.enabled;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number, pink: boolean): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (pink) {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
    } else {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return buffer;
  }

  private initGraph() {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0;
      master.connect(ctx.destination);
      this.masterGain = master;

      const pinkBuf = this.createNoiseBuffer(ctx, 4, true);
      const whiteBuf = this.createNoiseBuffer(ctx, 3, false);

      // 1. Outdoor wind / breeze bed
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = pinkBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 320;
      windFilter.Q.value = 0.7;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.08;
      windSrc.connect(windFilter).connect(windGain).connect(master);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // 2. Rain pattering on taut polyfilm roof
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = whiteBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1850;
      rainFilter.Q.value = 0.55;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0;
      rainSrc.connect(rainFilter).connect(rainGain).connect(master);
      rainSrc.start();
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      // 3. Soft booster pump mechanical hum (low dual-harmonic feel)
      const pumpOsc = ctx.createOscillator();
      pumpOsc.type = 'triangle';
      pumpOsc.frequency.value = 62;
      const pumpFilter = ctx.createBiquadFilter();
      pumpFilter.type = 'lowpass';
      pumpFilter.frequency.value = 140;
      const pumpGain = ctx.createGain();
      pumpGain.gain.value = 0.0;
      pumpOsc.connect(pumpFilter).connect(pumpGain).connect(master);
      pumpOsc.start();
      this.pumpOsc = pumpOsc;
      this.pumpGain = pumpGain;

      // 4. Water trickle / drip-line hiss
      const trickleSrc = ctx.createBufferSource();
      trickleSrc.buffer = pinkBuf;
      trickleSrc.loop = true;
      const trickleFilter = ctx.createBiquadFilter();
      trickleFilter.type = 'highpass';
      trickleFilter.frequency.value = 1100;
      const trickleGain = ctx.createGain();
      trickleGain.gain.value = 0.0;
      trickleSrc.connect(trickleFilter).connect(trickleGain).connect(master);
      trickleSrc.start();
      this.trickleGain = trickleGain;

      // 5. Exhaust fan low airflow drone
      const fanSrc = ctx.createBufferSource();
      fanSrc.buffer = pinkBuf;
      fanSrc.loop = true;
      const fanFilter = ctx.createBiquadFilter();
      fanFilter.type = 'lowpass';
      fanFilter.frequency.value = 280;
      const fanGain = ctx.createGain();
      fanGain.gain.value = 0.0;
      fanSrc.connect(fanFilter).connect(fanGain).connect(master);
      fanSrc.start();
      this.fanGain = fanGain;
    } catch {
      this.enabled = false;
    }
  }

  public update(params: AmbienceParams, elapsed: number) {
    if (!this.enabled || !this.ctx || !this.masterGain || this.disposed) return;

    const now = this.ctx.currentTime;
    const playScale = params.isPlaying ? 1.0 : 0.25;

    // Gentle breeze gust modulation
    const gust = 0.72 + Math.sin(elapsed * 0.43) * 0.28;
    const windLevel = Math.min(0.28, (0.04 + params.windMs * 0.032) * gust) * playScale;
    this.windGain?.gain.setTargetAtTime(windLevel, now, 0.25);
    this.windFilter?.frequency.setTargetAtTime(240 + params.windMs * 42 + gust * 90, now, 0.25);

    // Rain intensity on plastic film
    const rainFrac = Math.min(1, params.rainMmHr / 14);
    this.rainGain?.gain.setTargetAtTime(rainFrac * 0.34 * playScale, now, 0.25);
    this.rainFilter?.frequency.setTargetAtTime(1400 + rainFrac * 950, now, 0.3);

    // Pump hum & trickle water scaled by emitter flow
    const flowFrac = Math.min(1, Math.max(0.2, params.flowLph / 5));
    const pumpTarget = params.irrigationActive && params.isPlaying ? 0.065 + flowFrac * 0.035 : 0.0;
    const trickleTarget = params.irrigationActive && params.isPlaying ? 0.04 + flowFrac * 0.055 : 0.0;
    this.pumpGain?.gain.setTargetAtTime(pumpTarget, now, 0.2);
    this.pumpOsc?.frequency.setTargetAtTime(58 + flowFrac * 10, now, 0.2);
    this.trickleGain?.gain.setTargetAtTime(trickleTarget, now, 0.2);

    // Exhaust fan airflow
    const fanTarget = params.fansActive && params.isPlaying ? 0.14 : 0.0;
    this.fanGain?.gain.setTargetAtTime(fanTarget, now, 0.3);
  }

  public dispose() {
    this.disposed = true;
    this.enabled = false;
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors
      });
      this.ctx = null;
    }
    this.masterGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.pumpGain = null;
    this.pumpOsc = null;
    this.trickleGain = null;
    this.fanGain = null;
  }
}
