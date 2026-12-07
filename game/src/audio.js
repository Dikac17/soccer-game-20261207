// Original sounds, synthesised live with WebAudio: no audio files, no
// licensed music. A whistle, a boot on the ball, a bounce, a UI click and a
// crowd swell made from filtered noise. The context is created on the first
// user gesture; everything here is a no-op until then (and in a headless
// browser, where audio never starts).

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context !== null;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context !== null;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone({ frequency, endFrequency, duration, type, volume, when = 0 }) {
    if (!ensure() || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noise({ duration, volume, filterFrequency, when = 0 }) {
    if (!ensure() || muted) return;
    const start = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + duration + 0.05);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A short referee whistle: two sharp blasts. */
    whistle(long = false) {
      tone({ frequency: 2350, duration: 0.16, type: 'square', volume: 0.16 });
      tone({ frequency: 2350, duration: long ? 0.5 : 0.16, type: 'square', volume: 0.16, when: 0.22 });
      if (long) tone({ frequency: 2350, duration: 0.5, type: 'square', volume: 0.16, when: 0.8 });
    },
    /** A boot striking the ball: a low thump that falls away fast. */
    kick(power = 1) {
      tone({ frequency: 150, endFrequency: 55, duration: 0.12, type: 'sine', volume: 0.35 * power });
      noise({ duration: 0.05, volume: 0.12 * power, filterFrequency: 900 });
    },
    /** A soft bounce off the turf or the woodwork. */
    bounce() {
      tone({ frequency: 220, endFrequency: 140, duration: 0.07, type: 'sine', volume: 0.12 });
    },
    /** A UI click for menus and the kick-off. */
    click() {
      tone({ frequency: 660, duration: 0.06, type: 'triangle', volume: 0.18 });
    },
    /** The crowd rising: filtered noise that swells, then settles. */
    cheer(big = false) {
      noise({ duration: big ? 2.4 : 1.2, volume: big ? 0.5 : 0.28, filterFrequency: 1100 });
      noise({ duration: big ? 1.8 : 0.9, volume: big ? 0.3 : 0.16, filterFrequency: 2400, when: 0.1 });
    },
  };
}
