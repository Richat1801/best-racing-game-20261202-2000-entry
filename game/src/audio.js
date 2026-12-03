// Synthesised WebAudio: engine hum pitched by speed, skid noise, UI beeps
// and a short finish jingle. Everything is generated — no audio files.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      // Engine: two detuned saws through a lowpass.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 91;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      osc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      osc2.start();
      // Skid: looped filtered noise.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buf;
      skidSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 0.8;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(bp);
      bp.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
    } catch {
      ctx = null;
    }
  }

  function resume() {
    ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function setEngine(speedFrac, racing) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const target = racing ? 0.045 + speedFrac * 0.05 : 0;
    engineGain.gain.setTargetAtTime(target, t, 0.08);
    if (engineOsc) engineOsc.frequency.setTargetAtTime(55 + speedFrac * 165, t, 0.08);
  }

  function setSkid(amount) {
    if (!ctx || muted) return;
    skidGain.gain.setTargetAtTime(Math.min(0.12, amount * 0.12), ctx.currentTime, 0.05);
  }

  function beep(freq, dur = 0.12, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    resume();
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function countdown(final) {
    beep(final ? 880 : 440, final ? 0.35 : 0.14, 'square', 0.12);
  }

  function checkpoint() {
    beep(660, 0.09, 'sine', 0.12);
    setTimeout(() => beep(990, 0.12, 'sine', 0.12), 90);
  }

  function jingle() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.18), i * 140));
  }

  function toggleMute() {
    muted = !muted;
    if (ctx) {
      const t = ctx.currentTime;
      if (engineGain) engineGain.gain.setTargetAtTime(0, t, 0.03);
      if (skidGain) skidGain.gain.setTargetAtTime(0, t, 0.03);
    }
    return muted;
  }

  return { resume, setEngine, setSkid, beep, countdown, checkpoint, jingle, toggleMute, get muted() { return muted; } };
}
