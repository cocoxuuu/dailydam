// Little 8-bit sound effects, made on the fly with the Web Audio API (no sound files).
// Sfx.play('tap' | 'select' | 'good' | 'bad' | 'win' | 'lose' | 'flip' | 'pop'). Muting is remembered per device.
(function () {
  let ctx = null, muted = false;
  try { muted = localStorage.getItem('dd-mute') === '1'; } catch (e) {}

  function ac() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // One note: wave shape, start pitch (Hz), end pitch, when (s from now), length (s), loudness.
  function tone(type, f1, f2, at, len, vol = 0.12) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t);
    if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
  }
  const notes = (type, list, step, len, vol) => list.forEach((f, i) => tone(type, f, f, i * step, len, vol));

  const SOUNDS = {
    tap: () => tone('square', 660, 620, 0, 0.04, 0.05),
    select: () => tone('square', 520, 780, 0, 0.06, 0.07),
    pop: () => tone('triangle', 400, 900, 0, 0.08, 0.12),
    flip: () => notes('triangle', [440, 554], 0.06, 0.08, 0.1),
    good: () => notes('square', [659, 784, 1047], 0.07, 0.1, 0.08),
    bad: () => { tone('sawtooth', 220, 110, 0, 0.22, 0.07); tone('square', 233, 117, 0.02, 0.2, 0.04); },
    win: () => { notes('square', [523, 659, 784, 1047, 784, 1047, 1319], 0.09, 0.12, 0.08); notes('triangle', [262, 330, 392, 523], 0.18, 0.2, 0.1); },
    lose: () => notes('triangle', [392, 349, 311, 262], 0.16, 0.22, 0.12),
  };

  // Only play right after the player did something, so reopening a finished game stays quiet.
  const fresh = () => !navigator.userActivation || navigator.userActivation.isActive;
  function play(name) {
    if (muted || !SOUNDS[name] || !fresh()) return;
    try { SOUNDS[name](); } catch (e) {}
  }
  function setMuted(m) {
    muted = m; try { localStorage.setItem('dd-mute', m ? '1' : '0'); } catch (e) {}
    if (!m) { ac(); SOUNDS.select(); }
  }
  window.Sfx = { play, setMuted, isMuted: () => muted };
})();
