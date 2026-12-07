// Street Kickoff — synthesized sound effects.
// One job: every sound the game makes, built from raw WebAudio oscillators
// and noise, so the game ships no audio files and loads nothing.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
    return true;
  }

  /** Short burst of filtered noise, the body of kicks and whistles. */
  function noiseBurst(when, duration, filterFreq, volume) {
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(when);
    source.stop(when + duration);
  }

  /** A sine thump that falls in pitch: the sound of a boot on the ball. */
  function thump(when, volume, startFreq, endFreq, duration) {
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, when);
    osc.frequency.exponentialRampToValueAtTime(endFreq, when + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain).connect(master);
    osc.start(when);
    osc.stop(when + duration);
  }

  function tone(when, freq, duration, volume, type = 'square') {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain).connect(master);
    osc.start(when);
    osc.stop(when + duration);
  }

  return {
    /** Call from a user gesture so the browser unlocks audio. */
    unlock() {
      ensure();
    },

    get muted() {
      return muted;
    },

    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },

    /** A kick: harder kicks thump lower and louder. */
    kick(power = 0.5) {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      thump(now, 0.25 + power * 0.45, 170 + power * 60, 55, 0.1);
      noiseBurst(now, 0.06, 900 + power * 600, 0.12 + power * 0.15);
    },

    bounce() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      thump(now, 0.14, 130, 70, 0.07);
    },

    /** The referee's whistle: one blast, or two for full time. */
    whistle(blasts = 1) {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      for (let i = 0; i < blasts; i++) {
        const start = now + i * 0.32;
        tone(start, 2350, 0.24, 0.12);
        tone(start, 2480, 0.24, 0.06);
      }
    },

    /** The crowd roars: a swell of noise that rises and falls. */
    cheer() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      noiseBurst(now, 1.4, 1100, 0.5);
      noiseBurst(now + 0.08, 1.1, 1600, 0.3);
      tone(now, 523, 0.5, 0.05, 'triangle');
      tone(now + 0.1, 659, 0.5, 0.05, 'triangle');
      tone(now + 0.2, 784, 0.7, 0.06, 'triangle');
    },

    /** A soft click for menus. */
    click() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      tone(now, 880, 0.06, 0.1, 'triangle');
    },

    /** A short disappointed murmur when a shot is saved. */
    groan() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      noiseBurst(now, 0.7, 500, 0.22);
    },
  };
}
