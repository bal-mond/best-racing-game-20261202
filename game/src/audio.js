// Synthesised sound for Ember Coast Grand Prix: WebAudio only, no audio
// files. Engine hum follows speed, the skid is filtered noise, and the
// countdown beeps. Nothing plays until the player presses a key or clicks.
export function createAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidSource: null,
    skidGain: null,
    muted: false,
  };
}

// Create the audio graph on the first user gesture; safe to call twice.
export function ensureAudio(audio) {
  if (audio.ctx || typeof AudioContext === 'undefined') return;
  try {
    const ctx = new AudioContext();
    audio.ctx = ctx;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineGain.connect(ctx.destination);
    audio.engineOsc = ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    audio.engineOsc.connect(audio.engineGain);
    audio.engineOsc.start();
    audio.engineOsc2 = ctx.createOscillator();
    audio.engineOsc2.type = 'square';
    audio.engineOsc2.frequency.value = 90;
    const gain2 = ctx.createGain();
    gain2.gain.value = 0.4;
    audio.engineOsc2.connect(gain2);
    gain2.connect(audio.engineGain);
    audio.engineOsc2.start();
    // Skid: a looped noise buffer through a band-pass filter.
    const len = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.skidSource = ctx.createBufferSource();
    audio.skidSource.buffer = buffer;
    audio.skidSource.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    audio.skidGain = ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSource.connect(filter);
    filter.connect(audio.skidGain);
    audio.skidGain.connect(ctx.destination);
    audio.skidSource.start();
  } catch {
    audio.ctx = null;
  }
}

// One short beep at a frequency, for countdown lights and lap chimes.
export function beep(audio, frequency, duration, volume) {
  if (!audio.ctx || audio.muted) return;
  try {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audio.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start();
    osc.stop(audio.ctx.currentTime + duration);
  } catch {
    // Sound is decoration; a failure never stops the race.
  }
}

// Per-frame audio: engine pitch from speed, skid noise while drifting.
export function updateRaceAudio(audio, race) {
  if (!audio.ctx || audio.muted) return;
  try {
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    const speed = race.player.speed;
    const racing = race.phase === 'racing' || race.phase === 'countdown';
    const target = racing ? 0.05 + Math.min(0.12, speed * 0.00035) : 0;
    audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
    const freq = 55 + speed * 0.35;
    audio.engineOsc.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.08);
    audio.engineOsc2.frequency.setTargetAtTime(freq * 1.5, audio.ctx.currentTime, 0.08);
    const skid = race.player.drifting || race.player.scraping ? 0.12 : 0;
    audio.skidGain.gain.setTargetAtTime(skid, audio.ctx.currentTime, 0.05);
  } catch {
    // Sound is decoration; a failure never stops the race.
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.engineGain) audio.engineGain.gain.value = 0;
  if (audio.skidGain) audio.skidGain.gain.value = 0;
  return audio.muted;
}
