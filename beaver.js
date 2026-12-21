// Draws each player's beaver as pixel art, from the look they picked.
// Beaver.svg(look, {view:'full'|'head', noLog:true, ghost:true}) returns an SVG string.
// Beaver.grid(look, opts) returns {w, h, px} where px[y][x] is a colour or null (for canvas drawing).
(function () {
  const CREAM = '#fffaf0';
  const BLUSH = '#f4a3a0';
  const GOLD = '#f6c94a';
  const EYE = '#2b1a10';

  const OPTIONS = {
    type: { girl: 'Girl', boy: 'Boy' },
    fur: { sand: '#e8c58f', caramel: '#d9a25f', chestnut: '#c2844c', cocoa: '#9c6b42' },
    sweater: { none: 'transparent', blue: '#a9cdf2', cream: '#fff4e0', butter: '#f7dc8a', red: '#f19b8a' },
    pattern: { plain: 'Plain', stripes: 'Stripes', dots: 'Dots', zigzag: 'Zigzag' },
    hat: { none: 'None', bow: 'Bow', beanie: 'Beanie', cap: 'Cap', crown: 'Crown', headphones: 'Headphones', flower: 'Flower' },
    hold: { controller: 'Controller', mug: 'Mug', trophy: 'Trophy', none: 'Nothing' },
    face: { cute: 'Cute', happy: 'Happy', sparkly: 'Sparkly', sleepy: 'Sleepy', wink: 'Wink' },
    glasses: { none: 'None', shades: 'Shades', round: 'Round', heart: 'Hearts', star: 'Stars' },
  };
  // Older saved beavers used these names; map them to the new ones.
  const LEGACY = { sweater: { navy: 'blue', white: 'cream', brown: 'butter' }, face: { round: 'sparkly', focused: 'cute' } };
  const PATTERN_INK = { blue: CREAM, cream: '#9fc3ec', butter: CREAM, red: CREAM, none: CREAM };
  const DEFAULT = { type: 'boy', fur: 'caramel', sweater: 'none', pattern: 'plain', hat: 'none', hold: 'controller', face: 'cute', glasses: 'none' };

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (a) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, t) => toHex(hex(h).map((v) => v * (1 - t)));
  const tint = (h, t) => toHex(hex(h).map((v) => v + (255 - v) * t));
  const pick = (group, v) => {
    if (LEGACY[group] && LEGACY[group][v]) v = LEGACY[group][v];
    return v in OPTIONS[group] ? v : DEFAULT[group];
  };

  const W = 32, H = 40;
  function grid(look, opts = {}) {
    const c = {};
    for (const k in DEFAULT) c[k] = pick(k, look && look[k]);
    const fur = OPTIONS.fur[c.fur], dark = shade(fur, 0.32), L = shade(fur, 0.62), light = tint(fur, 0.45);
    const sw = OPTIONS.sweater[c.sweater], swInk = PATTERN_INK[c.sweater];
    const full = opts.view !== 'head';
    const px = Array.from({ length: H }, () => Array(W).fill(null));
    const solid = Array.from({ length: H }, () => Array(W).fill(false));
    const set = (x, y, col, isSolid = true) => { if (x >= 0 && y >= 0 && x < W && y < H) { px[y][x] = col; if (isSolid) solid[y][x] = true; } };
    const inEl = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
    const fillEl = (cx, cy, rx, ry, col, test = () => true) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inEl(x, y, cx, cy, rx, ry) && test(x, y)) set(x, y, col); };
    // A shape with its own outline drawn over whatever is under it.
    const shape = (cells, col, edge = L) => {
      const k = new Set(cells.map(([x, y]) => x + ',' + y));
      cells.forEach(([x, y]) => set(x, y, typeof col === 'function' ? col(x, y) : col));
      cells.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (!k.has(nx + ',' + ny) && solid[ny]?.[nx]) set(nx, ny, edge); }));
    };
    const rect = (x0, y0, x1, y1) => { const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]); return out; };
    const els = (cx, cy, rx, ry, test = () => true) => { const out = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inEl(x, y, cx, cy, rx, ry) && test(x, y)) out.push([x, y]); return out; };

    // tail, body, head, ears, feet
    if (full) { fillEl(27.2, 27, 4.2, 6.8, dark); fillEl(27.2, 27, 4.2, 6.8, shade(fur, 0.42), (x, y) => (x + y) % 3 === 0); }
    if (full) fillEl(15.5, 26, 10.6, 8.6, fur);
    fillEl(15.5, 12.5, 9.4, 8.2, fur);
    fillEl(8.2, 6.2, 2.8, 2.8, fur); fillEl(22.8, 6.2, 2.8, 2.8, fur);
    fillEl(8.2, 6.4, 1.3, 1.3, dark); fillEl(22.8, 6.4, 1.3, 1.3, dark);
    fillEl(15.5, 16, 4.8, 3.2, light);
    if (full) {
      if (c.sweater === 'none') fillEl(15.5, 27.5, 6.2, 5.6, light);
      else {
        for (let y = 22; y < H; y++) for (let x = 0; x < W; x++) if (inEl(x, y, 15.5, 26, 10.6, 8.6)) {
          let col = y === 22 ? shade(sw, 0.12) : sw;
          if (c.pattern === 'stripes' && (y === 25 || y === 28 || y === 31)) col = swInk;
          if (c.pattern === 'zigzag' && ((y === 27 && x % 4 === 1) || (y === 28 && x % 2 === 0) || (y === 29 && x % 4 === 3))) col = swInk;
          set(x, y, col);
        }
        if (c.pattern === 'dots') for (const [x, y] of [[9, 25], [13, 27], [18, 25], [22, 27], [11, 30], [16, 31], [20, 30], [7, 28], [24, 30]]) if (solid[y][x]) set(x, y, swInk);
      }
      fillEl(10.5, 34.2, 3.2, 1.5, dark); fillEl(20.5, 34.2, 3.2, 1.5, dark);
    }

    // hats and extras
    const bc = c.sweater === 'none' ? '#a9cdf2' : sw;
    if (c.hat === 'bow') {
      const col = c.sweater === 'red' ? '#a9cdf2' : '#f19b8a', cells = [];
      for (let d = 1; d <= 3; d++) for (let y = 4 - Math.min(d, 2); y <= 4 + Math.min(d, 2); y++) cells.push([21 - d, y], [21 + d, y]);
      cells.push([21, 3], [21, 4], [21, 5]);
      shape(cells, (x) => (x === 21 ? shade(col, 0.15) : col));
    }
    if (c.hat === 'beanie') {
      shape([...els(15.5, 10, 9.8, 7.5, (x, y) => y <= 9), ...rect(6, 8, 25, 9)], (x, y) => (y >= 8 && x % 2 === 0 ? shade(bc, 0.14) : bc));
      shape(els(15.5, 2, 1.8, 1.8), CREAM);
    }
    if (c.hat === 'cap') {
      shape([...els(15.5, 10, 9, 7.2, (x, y) => y <= 8), ...rect(20, 8, 29, 9)], (x, y) => (x >= 22 && y >= 8 ? shade(bc, 0.14) : bc));
      set(15, 3, CREAM); set(16, 3, CREAM);
    }
    if (c.hat === 'crown') {
      const cells = rect(10, 4, 21, 6);
      for (const sx of [10, 15, 20]) for (let y = 1; y <= 3; y++) cells.push([sx, y], [sx + 1, y]);
      cells.push([12, 3], [13, 3], [17, 3], [18, 3]);
      shape(cells, GOLD);
      set(15, 5, BLUSH); set(16, 5, BLUSH); set(12, 5, '#9fc3ec'); set(19, 5, '#9fc3ec');
    }
    if (c.hat === 'headphones') {
      els(15.5, 12, 11.2, 10.2, (x, y) => y <= 7 && !inEl(x, y, 15.5, 12, 9.9, 8.9)).forEach(([x, y]) => set(x, y, '#5a5f73'));
      shape([...rect(3, 9, 6, 15), ...rect(25, 9, 28, 15)], bc);
    }
    if (c.hat === 'flower') {
      shape([[22, 2], [23, 2], [20, 4], [20, 5], [25, 4], [25, 5], [22, 7], [23, 7], [21, 3], [24, 3], [21, 6], [24, 6], ...rect(21, 4, 24, 5), [22, 3], [23, 3], [22, 6], [23, 6]], BLUSH);
      for (const [x, y] of [[22, 4], [23, 4], [22, 5], [23, 5]]) set(x, y, GOLD);
    }

    // what they're holding
    if (full) {
      const paw = (x, y) => shape(rect(x, y, x + 1, y + 1), dark);
      if (c.hold === 'none') { paw(10, 24); paw(20, 24); }
      if (c.hold === 'controller') {
        const cells = rect(8, 24, 23, 27).filter(([x, y]) => !((x === 8 || x === 23) && y === 24));
        cells.push(...rect(8, 28, 10, 28), ...rect(21, 28, 23, 28));
        shape(cells, CREAM);
        for (const [x, y] of [[11, 25], [10, 26], [11, 26], [12, 26], [11, 27]]) set(x, y, '#5a5f73');
        set(20, 25, BLUSH); set(21, 26, '#9fc3ec');
        paw(6, 26); paw(24, 26);
      }
      if (c.hold === 'mug') {
        shape(rect(9, 22, 15, 28), CREAM);
        for (const [x, y] of [[7, 24], [7, 25], [7, 26], [8, 23], [8, 27]]) set(x, y, L);
        for (const [x, y] of [[11, 24], [13, 24], [11, 25], [12, 25], [13, 25], [12, 26]]) set(x, y, BLUSH);
        paw(16, 25); paw(16, 22);
      }
      if (c.hold === 'trophy') {
        shape([...rect(12, 22, 19, 24), ...rect(13, 25, 18, 25), ...rect(14, 26, 17, 26), [15, 27], [16, 27], ...rect(13, 28, 18, 29)], GOLD);
        for (const [x, y] of [[11, 23], [10, 23], [20, 23], [21, 23]]) set(x, y, L);
        set(15, 23, CREAM); set(16, 23, CREAM);
        paw(9, 25); paw(21, 25);
      }
    }

    // outer outline: every empty cell touching the beaver
    const snap = solid.map((r) => r.slice());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!snap[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => snap[y + dy]?.[x + dx])) set(x, y, L);

    // face
    const eye = (x, y) => { set(x, y, EYE); set(x + 1, y, EYE); set(x, y + 1, EYE); set(x + 1, y + 1, EYE); set(x + 1, y, '#ffffff'); };
    const arc = (x, y) => { set(x - 1, y + 1, EYE); set(x, y, EYE); set(x + 1, y, EYE); set(x + 2, y + 1, EYE); };
    const big = (x, y) => { for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) set(x + dx, y + dy, EYE); set(x + 2, y, '#ffffff'); set(x, y + 2, '#ffffff'); };
    const shut = (x, y) => { for (let i = -1; i <= 2; i++) set(x + i, y + 1, EYE); };
    if (c.face === 'cute') { eye(11, 11); eye(19, 11); }
    if (c.face === 'happy') { arc(11, 11); arc(19, 11); }
    if (c.face === 'sparkly') { big(10, 10); big(19, 10); for (const [x, y] of [[27, 2], [27, 4], [26, 3], [28, 3]]) set(x, y, GOLD); set(27, 3, '#ffffff'); }
    if (c.face === 'sleepy') { shut(11, 11); shut(19, 11); for (const [x, y] of [[26, 2], [27, 2], [28, 2], [27, 3], [26, 4], [27, 4], [28, 4]]) set(x, y, L); }
    if (c.face === 'wink') { eye(11, 11); arc(19, 11); }
    if (c.type === 'girl') { set(10, 10, EYE); set(21, 10, EYE); }
    set(9, 14, BLUSH); set(10, 14, BLUSH); set(21, 14, BLUSH); set(22, 14, BLUSH);
    // sunglasses, over the eyes
    if (c.glasses !== 'none') {
      const G = {
        shades: { pal: { L: '#1d1b2e', g: '#8a86b0' }, lens: ['LLLLL', 'LgLLL', '.LLL.'], frame: '#1d1b2e' },
        round: { pal: { F: '#2b1a10', L: '#7cc4e0', g: '#e8f7ff' }, lens: ['.FFF.', 'FgLLF', 'FLLLF', '.FFF.'], frame: '#2b1a10' },
        heart: { pal: { L: '#f06c9b', g: '#ffd6e6' }, lens: ['LL.LL', 'LgLLL', '.LLL.', '..L..'], frame: '#c2457a' },
        star: { pal: { L: '#f6c94a', g: '#fff4c2', d: '#c8902a' }, lens: ['..L..', 'LgLLL', '.LLL.', 'L.d.L'], frame: '#c8902a' },
      }[c.glasses];
      for (const x0 of [9, 18]) G.lens.forEach((row, j) => [...row].forEach((ch, i) => { if (G.pal[ch]) set(x0 + i, 10 + j, G.pal[ch]); }));
      for (let x = 14; x <= 17; x++) set(x, 11, G.frame);
      set(7, 11, G.frame); set(8, 11, G.frame); set(23, 11, G.frame); set(24, 11, G.frame);
    }
    // nose, mouth, buck teeth
    set(14, 14, EYE); set(15, 14, EYE); set(16, 14, EYE); set(17, 14, EYE); set(15, 13, EYE); set(16, 13, EYE);
    set(13, 15, L); set(18, 15, L);
    set(15, 15, '#ffffff'); set(16, 15, '#ffffff'); set(15, 16, '#ffffff'); set(16, 16, '#ffffff');
    set(14, 15, L); set(14, 16, L); set(17, 15, L); set(17, 16, L); set(15, 17, L); set(16, 17, L);

    // a log to stand on
    if (full && !opts.noLog) {
      for (let y = 36; y <= 39; y++) for (let x = 1; x <= 30; x++) set(x, y, y === 36 || y === 39 || x === 1 ? '#5c3a1e' : y === 37 ? '#c08a52' : '#a0703f');
      for (const [x, y] of [[28, 37], [29, 37], [28, 38], [29, 38]]) set(x, y, '#e2b98a');
      for (const x of [6, 7, 8, 16, 17, 18]) set(x, 38, '#7a5230');
    }
    const box = !full ? [3, 0, 26, 21] : opts.noLog ? [0, 0, 32, 36] : [0, 0, 32, 40];
    const out = [];
    for (let y = box[1]; y < box[1] + box[3]; y++) out.push(px[y].slice(box[0], box[0] + box[2]));
    return { w: box[2], h: box[3], px: out };
  }

  function beaverSVG(look, opts = {}) {
    const g = grid(look, opts);
    let s = '';
    g.px.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const col = row[x]; let n = 1;
        while (x + n < row.length && row[x + n] === col) n++;
        if (col) s += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${col}"/>`;
        x += n;
      }
    });
    return `<svg viewBox="0 0 ${g.w} ${g.h}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true"${opts.ghost ? ' opacity=".3"' : ''}>${s}</svg>`;
  }

  // Draw a beaver onto a canvas at (x, y), one canvas pixel per beaver pixel.
  function draw(ctx, look, x, y, opts = {}) {
    const g = grid(look, opts);
    g.px.forEach((row, j) => row.forEach((col, i) => { if (col) { ctx.fillStyle = col; ctx.fillRect(x + i, y + j, 1, 1); } }));
    return g;
  }

  function randomLook() {
    const r = (g) => { const k = Object.keys(OPTIONS[g]); return k[Math.floor(Math.random() * k.length)]; };
    return { type: r('type'), fur: r('fur'), sweater: r('sweater'), pattern: r('pattern'), hat: r('hat'), hold: r('hold'), face: r('face'), glasses: Math.random() < 0.3 ? r('glasses') : 'none' };
  }

  // A saved look with old names updated and anything missing filled in.
  const normalize = (look) => { const c = {}; for (const k in DEFAULT) c[k] = pick(k, look && look[k]); return c; };
  window.Beaver = { svg: beaverSVG, grid, draw, OPTIONS, DEFAULT, random: randomLook, normalize };
})();
