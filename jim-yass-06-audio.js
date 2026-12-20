/**
 * Copyright (c) 2026 FJ. All Rights Reserved.
 * JimYass 06 — Original "Khan Khan Khan" Engine-Rev Synthesizer
 *
 * Pure Web Audio API synthesis (zero external samples, zero licensing risk).
 * Never autoplays: audio context is only created/resumed on explicit user action.
 */

const MUTE_STORAGE_KEY = "fj-jimyass-muted";

function makeExhaustSaturationCurve(amount = 28) {
  const samples = 256;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    // Asymmetric soft-clipping produces realistic even + odd engine harmonics
    curve[i] = Math.tanh(x * (amount * 0.14) + (x > 0 ? 0.12 * x * x : -0.05 * x * x));
  }
  return curve;
}

function createNoiseBuffer(ctx, durationSec = 1.0) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic-seed-free noise only for audio texture, never security
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export class KhanEngineAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeTimers = [];
    this.activeNodes = [];
    this.muted = this.readStoredMute();
    this.playing = false;
  }

  readStoredMute() {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? "1" : "0");
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.015);
    }
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  stop() {
    for (const timer of this.activeTimers) clearTimeout(timer);
    this.activeTimers = [];
    for (const node of this.activeNodes) {
      try {
        if (typeof node.stop === "function") node.stop();
        if (typeof node.disconnect === "function") node.disconnect();
      } catch (_) {
        // Ignore already-stopped nodes
      }
    }
    this.activeNodes = [];
    this.playing = false;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 0.72;
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.compressor = compressor;
    this.masterGain = masterGain;
    this.noiseBuffer = createNoiseBuffer(ctx, 1.2);
    this.satCurve = makeExhaustSaturationCurve(28);
    return ctx;
  }

  scheduleKhanPulse(ctx, startAt, opts) {
    const { baseHz, peakHz, sustainSec, intakeGain } = opts;

    // 1. Combustion fundamental + detuned harmonic oscillators ("-an" growl)
    const oscMain = ctx.createOscillator();
    const oscDetune = ctx.createOscillator();
    const oscSub = ctx.createOscillator();

    oscMain.type = "sawtooth";
    oscDetune.type = "sawtooth";
    oscSub.type = "triangle";

    oscMain.frequency.setValueAtTime(baseHz, startAt);
    oscMain.frequency.exponentialRampToValueAtTime(peakHz, startAt + 0.095);
    oscMain.frequency.exponentialRampToValueAtTime(baseHz * 0.92, startAt + sustainSec);

    oscDetune.frequency.setValueAtTime(baseHz * 1.014, startAt);
    oscDetune.frequency.exponentialRampToValueAtTime(peakHz * 1.018, startAt + 0.095);
    oscDetune.frequency.exponentialRampToValueAtTime(baseHz * 0.93, startAt + sustainSec);

    oscSub.frequency.setValueAtTime(baseHz * 0.5, startAt);
    oscSub.frequency.exponentialRampToValueAtTime(peakHz * 0.5, startAt + 0.095);
    oscSub.frequency.exponentialRampToValueAtTime(baseHz * 0.46, startAt + sustainSec);

    // Exhaust throat formant + soft saturation
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.satCurve;
    shaper.oversample = "2x";

    const throatFilter = ctx.createBiquadFilter();
    throatFilter.type = "bandpass";
    throatFilter.Q.value = 2.6;
    throatFilter.frequency.setValueAtTime(340, startAt);
    throatFilter.frequency.exponentialRampToValueAtTime(1180, startAt + 0.085);
    throatFilter.frequency.exponentialRampToValueAtTime(390, startAt + sustainSec);

    const lowBodyFilter = ctx.createBiquadFilter();
    lowBodyFilter.type = "lowpass";
    lowBodyFilter.frequency.setValueAtTime(420, startAt);
    lowBodyFilter.frequency.exponentialRampToValueAtTime(1450, startAt + 0.09);
    lowBodyFilter.frequency.exponentialRampToValueAtTime(320, startAt + sustainSec);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, startAt);
    voiceGain.gain.linearRampToValueAtTime(0.56, startAt + 0.028);
    voiceGain.gain.setValueAtTime(0.5, startAt + 0.11);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, startAt + sustainSec);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;

    oscMain.connect(shaper);
    oscDetune.connect(shaper);
    oscSub.connect(subGain);
    subGain.connect(lowBodyFilter);

    shaper.connect(throatFilter);
    throatFilter.connect(voiceGain);
    shaper.connect(lowBodyFilter);
    lowBodyFilter.connect(voiceGain);
    voiceGain.connect(this.compressor);

    // 2. Sharp "kh-" air-intake transient burst
    const intake = ctx.createBufferSource();
    intake.buffer = this.noiseBuffer;
    const intakeBand = ctx.createBiquadFilter();
    intakeBand.type = "bandpass";
    intakeBand.frequency.setValueAtTime(1850, startAt);
    intakeBand.Q.value = 1.9;
    const intakeEnv = ctx.createGain();
    intakeEnv.gain.setValueAtTime(0.0001, startAt);
    intakeEnv.gain.linearRampToValueAtTime(intakeGain, startAt + 0.012);
    intakeEnv.gain.exponentialRampToValueAtTime(0.0008, startAt + 0.095);

    intake.connect(intakeBand);
    intakeBand.connect(intakeEnv);
    intakeEnv.connect(this.compressor);

    const stopAt = startAt + sustainSec + 0.04;
    oscMain.start(startAt);
    oscDetune.start(startAt);
    oscSub.start(startAt);
    intake.start(startAt);

    oscMain.stop(stopAt);
    oscDetune.stop(stopAt);
    oscSub.stop(stopAt);
    intake.stop(startAt + 0.11);

    this.activeNodes.push(oscMain, oscDetune, oscSub, intake);
  }

  scheduleOverrunPops(ctx, startAt) {
    const pops = [0, 0.13, 0.29];
    pops.forEach((offset, idx) => {
      const t = startAt + offset;
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 260 - idx * 35;
      filter.Q.value = 3.2;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.24 - idx * 0.05, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
      noise.connect(filter);
      filter.connect(env);
      env.connect(this.compressor);
      noise.start(t);
      noise.stop(t + 0.085);
      this.activeNodes.push(noise);
    });
  }

  /**
   * User-initiated "khan khan khan" triple rev sequence.
   * Returns a metadata descriptor of the sequence for testing and UI sync.
   */
  playKhanSequence(callbacks = {}) {
    this.stop();
    this.playing = true;

    const pulses = [
      { index: 1, delayMs: 0, label: "KHAN!", rpm: 5600, boost: 0.68, baseHz: 74, peakHz: 186, sustainSec: 0.34, intakeGain: 0.42 },
      { index: 2, delayMs: 410, label: "KHAN!", rpm: 6900, boost: 0.84, baseHz: 80, peakHz: 218, sustainSec: 0.36, intakeGain: 0.48 },
      { index: 3, delayMs: 840, label: "KHAN!!", rpm: 8400, boost: 1.0, baseHz: 86, peakHz: 262, sustainSec: 0.56, intakeGain: 0.55 }
    ];

    const ctx = this.muted ? null : this.ensureContext();
    if (ctx) {
      const t0 = ctx.currentTime + 0.02;
      for (const pulse of pulses) {
        this.scheduleKhanPulse(ctx, t0 + pulse.delayMs / 1000, pulse);
      }
      this.scheduleOverrunPops(ctx, t0 + 1.38);
    }

    for (const pulse of pulses) {
      const timer = setTimeout(() => {
        callbacks.onPulse?.(pulse);
      }, pulse.delayMs);
      this.activeTimers.push(timer);
    }

    const endTimer = setTimeout(() => {
      this.playing = false;
      callbacks.onFinish?.();
    }, 1850);
    this.activeTimers.push(endTimer);

    return {
      pattern: "khan-khan-khan",
      pulses: pulses.length,
      muted: this.muted,
      audioActive: Boolean(ctx) && !this.muted
    };
  }
}
