// 외부 파일 없이 Web Audio API로 간단한 과학 실험 효과음을 생성하는 유틸리티
window.LabSound = (function () {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.08, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + duration);
    }
    gain.gain.setValueAtTime(gainVal, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration);
  }

  function noise(duration, gainVal = 0.1, filterFreq = 400) {
    const c = ensureCtx();
    if (!c) return;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(gainVal, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  return {
    setEnabled(val) { enabled = val; },
    isEnabled() { return enabled; },
    click() { tone(520, 0.06, 'triangle', 0.05, 620); },
    pop() { tone(360, 0.09, 'sine', 0.07, 720); },
    success() {
      tone(523, 0.1, 'sine', 0.07);
      setTimeout(() => tone(659, 0.1, 'sine', 0.07), 90);
      setTimeout(() => tone(784, 0.18, 'sine', 0.08), 180);
    },
    thud() { tone(130, 0.15, 'triangle', 0.1, 55); },
    rumble(strong) {
      noise(strong ? 1.4 : 0.7, strong ? 0.16 : 0.07, strong ? 240 : 180);
      if (strong) tone(80, 0.9, 'sawtooth', 0.06, 38);
    },
    splash() { noise(0.35, 0.06, 950); },
    brush() { noise(0.09, 0.05, 1600); }
  };
})();
