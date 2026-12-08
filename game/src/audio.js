// All sound is synthesised with WebAudio: a kick thump, a referee's
// whistle and a crowd swell. No audio files are shipped, and the game
// plays silently until the first key press unlocks the context.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContext === undefined) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (!ensure() || muted || context.state === 'suspended') return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function noise(duration, volume, lowpass) {
    if (!ensure() || muted || context.state === 'suspended') return;
    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    kick() {
      tone(150, 0.12, 'sine', 0.5, 55);
      noise(0.06, 0.25, 900);
    },
    pass() {
      tone(320, 0.07, 'triangle', 0.25, 210);
    },
    bounce() {
      tone(110, 0.08, 'sine', 0.3, 70);
    },
    whistle(long) {
      const blows = long === true ? [0, 0.35, 0.7] : [0];
      for (const at of blows) {
        window.setTimeout(() => tone(2350, 0.3, 'square', 0.12), at * 1000);
      }
    },
    cheer() {
      noise(1.4, 0.5, 1400);
      tone(523, 0.5, 'triangle', 0.12, 784);
      tone(659, 0.5, 'triangle', 0.12, 988);
    },
    groan() {
      noise(0.7, 0.25, 500);
    },
  };
}
