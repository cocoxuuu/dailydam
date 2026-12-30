// The pastel pixel scene at the top of every page, and small pixel icons.
// Each page calls Scene.start(canvas, {beaver}) and can swap in the player's own beaver later.
(function () {
const rng = window.rng || function (seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function pxDraw(cv, rows, pal, s = 1) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  cv.width = w * s; cv.height = h * s;
  const c = cv.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x * s, y * s, s, s); } }));
}
const ICONS = {
  word: [['gggggggggggg', 'gGGGGGGGGGGg', 'gGwGGGGGGwGg', 'gGwGGGGGGwGg', 'gGwGGwwGGwGg', 'gGwGGwwGGwGg', 'gGwGwGGwGwGg', 'gGwwGGGGwwGg', 'gGwGGGGGGwGg', 'gGGGGGGGGGGg', 'gggggggggggg'], { g: '#1f7a4f', G: '#3fbf7f', w: '#fff' }],
  branch: [['.....dd.....', '....drRd....', '....dRrd....', '.....dd.....', '...dd..dd...', '..drRddrRd..', '..dRrddRrd..', '...dd..dd...', '.dd..dd..dd.', 'drRddrRddrRd', 'dRrddRrddRrd', '.dd..dd..dd.'], { d: '#5c3a1e', r: '#d9a066', R: '#b98245' }],
  reel: [['wkwkwkwkwkw.', 'kwkwkwkwkwk.', '.k........k.', 'wwwwwwwwwww.', 'wkkkkkkkkkw.', 'wkkrrrrkkkw.', 'wkkrrrrkkkw.', 'wkkkkkkkkkw.', 'wwwwwwwwwww.'], { w: '#eef5f2', k: '#1a2a30', r: '#e2604b' }],
  top5: [['.yyyyyyyyy..', 'yyYYYYYYYyy.', 'y.YYYYYYY.y.', 'y.YYYYYYY.y.', '.yyYYYYYyy..', '...YYYYY....', '....YYY.....', '.....Y......', '....yyy.....', '...yyyyy....'], { y: '#b9772a', Y: '#f0c34a' }],
  rare: [['....bbbb....', '..bbwwwwbb..', '.bwwwwwwwwb.', '.bwwrrrrwwb.', 'bwwrwwwwrwwb', 'bwwrwddwrwwb', 'bwwrwddwrwwb', 'bwwrwwwwrwwb', '.bwwrrrrwwb.', '.bwwwwwwwwb.', '..bbwwwwbb..', '....bbbb....'], { b: '#6b3f1f', w: '#e2b277', r: '#b9773a', d: '#7a4a24' }],
};
function startScene(cv, opts = {}) {
  let timer = null, look = opts.beaver || null;
  function build() {
    clearInterval(timer);
    const H = 150, O = 30, W = Math.max(150, Math.round(H * (cv.clientWidth || 1000) / (cv.clientHeight || 400)));
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), R = rng(7);
    const sky = ['#a9c8f0', '#b7c9f2', '#c8c6ef', '#d9c2ea', '#ecc3e0', '#f7c7d2', '#fcd0c2', '#fedbb8', '#ffe8bd'];
    const clouds = Array.from({ length: Math.ceil(W / 40) }, () => ({ x: R() * W, y: 3 + R() * 10, w: 14 + R() * 22 }));
    const trees = Array.from({ length: Math.ceil(W / 8) }, (_, i) => ({ x: i * 9 + R() * 6 - 4, h: 9 + R() * 13 }));
    const hills = (x) => O + 58 - 6 * Math.sin(x / 23) - 3 * Math.sin(x / 9 + 1);
    const logs = []; for (let row = 0; row < 3; row++) for (let x = -10 + row * 7; x < W; x += 22 + R() * 6) logs.push({ x, y: O + 74 + row * 5, w: 18 + R() * 8 });
    const beaver = document.createElement('canvas');
    if (window.Beaver) { const g = Beaver.grid(look || Beaver.DEFAULT, { view: 'full', noLog: true }); beaver.width = g.w; beaver.height = g.h; Beaver.draw(beaver.getContext('2d'), look || Beaver.DEFAULT, 0, 0, { view: 'full', noLog: true }); }
    const sx = Math.round(W * 0.76), bx = Math.round(W * 0.12);
    let t = 0;
    function frame() {
      const horizon = O + 66;
      for (let y = 0; y < horizon; y++) { c.fillStyle = sky[Math.min(sky.length - 1, Math.floor((y / horizon) * sky.length))]; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#fff6d6'; for (let dy = -9; dy <= 9; dy++) { const hw = Math.round(Math.sqrt(81 - dy * dy)); c.fillRect(sx - hw, O + 52 + dy, hw * 2, 1); }
      c.fillStyle = '#ffffff';
      clouds.forEach((k) => { const x = ((k.x + t * 0.05) % (W + 40)) - 30; c.fillRect(x, k.y, k.w, 3); c.fillRect(x + 4, k.y - 2, k.w - 10, 2); c.fillRect(x + 2, k.y + 3, k.w - 4, 1); });
      c.fillStyle = '#c3a9d9'; for (let x = 0; x < W; x++) c.fillRect(x, hills(x), 1, horizon + 4 - hills(x));
      c.fillStyle = '#5f9c8a';
      trees.forEach((tr) => { for (let i = 0; i < tr.h; i++) { const hw = Math.floor((i / tr.h) * 4) + 1; c.fillRect(tr.x - hw, O + 68 - tr.h + i, hw * 2 + 1, 1); } });
      for (let y = O + 66; y < O + 76; y++) { c.fillStyle = y % 3 ? '#8fd3dc' : '#a8e1e6'; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#ffffffaa'; c.fillRect(sx - 12 + Math.sin(t / 9) * 2, O + 68, 22, 1); c.fillRect(sx - 8, O + 71, 14, 1);
      logs.forEach((l) => { c.fillStyle = '#4a2a12'; c.fillRect(l.x, l.y, l.w, 5); c.fillStyle = '#8b5328'; c.fillRect(l.x, l.y + 1, l.w, 3); c.fillStyle = '#a86a35'; c.fillRect(l.x + 1, l.y + 1, l.w - 3, 1); c.fillStyle = '#d9a066'; c.fillRect(l.x + l.w - 2, l.y + 1, 2, 3); });
      c.fillStyle = '#6dbb6a'; for (let x = 3; x < W; x += 13) c.fillRect(x, O + 73, 2, 1);
      for (let y = O + 89; y < H; y++) { c.fillStyle = y < O + 92 ? '#5fb9c8' : y % 4 === 0 ? '#3f93a6' : '#3a8a9e'; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#dff6f7';
      for (let x = 0; x < W; x += 3) if ((x * 7 + Math.floor(t / 2)) % 5 < 2) c.fillRect(x, O + 89 + ((x + Math.floor(t / 3)) % 3), 2, 1);
      c.fillStyle = '#ffffff55';
      for (let i = 0; i < W / 14; i++) { const x = ((i * 37 + t * 0.6) % (W + 20)) - 10, y = O + 95 + ((i * 13) % 22); c.fillRect(x, y, 6, 1); }
      if (beaver.width) c.drawImage(beaver, bx, O + 76 - beaver.height);
      t++;
    }
    frame();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(frame, 110);
  }
  build();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 200); });
  // Show the signed-in player's own beaver on the dam.
  return { setBeaver(l) { const k = JSON.stringify(l || null); if (k !== JSON.stringify(look)) { look = l || null; build(); } } };
}

window.Scene = { start: startScene, pxDraw, ICONS };
})();
