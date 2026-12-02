// Balap Becak Turbo — tiny WebAudio synth: engine hum, jamu whoosh,
// pothole thud, chicken cluck, lap chime. No audio files, no network.
export function makeSound() {
  let ac = null, engineOsc = null, engineGain = null, muted = false;
  const ensure = () => {
    if (ac) return true;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ac.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ac.createGain();
      engineGain.gain.value = 0;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ac.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  };
  const blip = (freq, dur, type, vol, when = 0) => {
    if (!ac || muted) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  };
  return {
    unlock() { ensure(); if (ac && ac.state === 'suspended') ac.resume(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; },
    engine(speed01) {
      if (!ac || muted || !engineOsc) return;
      engineOsc.frequency.value = 55 + speed01 * 130;
      engineGain.gain.value = 0.028 + speed01 * 0.03;
    },
    engineOff() { if (engineGain) engineGain.gain.value = 0; },
    jamu() { blip(520, 0.16, 'sine', 0.16); blip(780, 0.2, 'sine', 0.14, 0.09); blip(1040, 0.24, 'sine', 0.12, 0.18); },
    pothole() { blip(90, 0.18, 'triangle', 0.22); },
    chicken() { blip(700, 0.07, 'square', 0.1); blip(880, 0.07, 'square', 0.1, 0.09); blip(660, 0.09, 'square', 0.1, 0.18); },
    lap() { blip(660, 0.14, 'sine', 0.16); blip(880, 0.2, 'sine', 0.16, 0.12); },
    finish() { [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'sine', 0.16, i * 0.14)); },
    count(go) { blip(go ? 880 : 440, go ? 0.4 : 0.16, 'sine', 0.18); },
  };
}
