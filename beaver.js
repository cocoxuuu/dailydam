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
    hat: { none: 'None', bow: 'Bow', clip: 'Star clip', flower: 'Flower', flowercrown: 'Flower crown', tiara: 'Tiara', beanie: 'Beanie', cap: 'Cap', beret: 'Beret', partyhat: 'Party hat', cowboy: 'Cowboy hat', tophat: 'Top hat', headphones: 'Headphones', halo: 'Halo', crown: 'Crown' },
    outfit: { none: 'None', hoodie: 'Hoodie', overalls: 'Overalls', hawaiian: 'Hawaiian shirt', dress: 'Party dress', puffer: 'Puffer jacket', varsity: 'Varsity jacket', leather: 'Leather jacket', tuxedo: 'Tuxedo' },
    hold: { controller: 'Controller', mug: 'Mug', trophy: 'Trophy', none: 'Nothing' },
    face: { cute: 'Cute', happy: 'Happy', sparkly: 'Sparkly', sleepy: 'Sleepy', wink: 'Wink' },
    glasses: { none: 'None', round: 'Round', shades: 'Shades', aviator: 'Aviators', heart: 'Hearts', star: 'Stars', three: '3D glasses' },
    backdrop: { sunset: 'Sunset', cozy: 'Cozy room', beach: 'Beach', snow: 'Snow day', sakura: 'Cherry blossoms', night: 'Starry night', aurora: 'Northern lights', neon: 'Neon arcade' },
    decor: { none: 'Nothing', plant: 'Plant', lamp: 'Floor lamp', guitar: 'Guitar', armchair: 'Armchair', bookshelf: 'Bookshelf', fishtank: 'Fish tank', tree: 'Holiday tree', arcade: 'Arcade cabinet' },
  };
  // Older saved beavers used these names; map them to the new ones.
  const LEGACY = { sweater: { navy: 'blue', white: 'cream', brown: 'butter' }, face: { round: 'sparkly', focused: 'cute' } };
  const PATTERN_INK = { blue: CREAM, cream: '#9fc3ec', butter: CREAM, red: CREAM, none: CREAM };
  const DEFAULT = { type: 'boy', fur: 'caramel', sweater: 'none', pattern: 'plain', hat: 'none', hold: 'controller', face: 'cute', glasses: 'none', outfit: 'none', backdrop: 'sunset', decor: 'none' };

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
      if (c.sweater === 'none' || c.outfit !== 'none') fillEl(15.5, 27.5, 6.2, 5.6, light);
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
      if (c.outfit !== 'none') drawOutfit(c.outfit);
    }

    // Outfits cover the body (they replace a sweater). Each returns the colour for a body pixel.
    function drawOutfit(o) {
      const body = (x, y) => y >= 22 && inEl(x, y, 15.5, 26, 10.6, 8.6);
      const mid = (x) => Math.abs(x + 0.5 - 16);
      const paint = (f) => { for (let y = 21; y < 37; y++) for (let x = 0; x < W; x++) { const col = f(x, y, body(x, y)); if (col) set(x, y, col); } };
      if (o === 'dress') {
        paint((x, y, b) => {
          const half = 8.5 + (y - 28) * 0.9;
          if (y >= 29 && y <= 34 && mid(x) < half) return y === 34 ? (x % 2 ? '#fff4e0' : '#f6a5c0') : y % 2 ? '#f6a5c0' : '#f39bb8';
          if (!b || y > 28) return null;
          return y === 22 ? '#e47fa3' : y === 28 ? '#fff4e0' : '#f6a5c0';
        });
        for (const [x, y] of [[14, 28], [15, 27], [16, 27], [17, 28], [15, 28], [16, 28]]) set(x, y, '#e47fa3');
      }
      if (o === 'leather') paint((x, y, b) => !b ? null : mid(x) < 2 ? '#f4f4f4' : (y <= 25 && mid(x) < 4) || y === 22 ? '#4a4a58' : mid(x) < 2.6 && y % 2 ? '#b8bcc8' : '#2b2b33');
      if (o === 'tuxedo') {
        paint((x, y, b) => !b ? null : mid(x) < 2 ? (mid(x) < 0.6 && y % 3 === 0 ? '#1f1d26' : '#ffffff') : mid(x) < 3 ? '#3a3746' : '#1f1d26');
        for (let x = 13; x <= 18; x++) for (const y of [22, 23]) set(x, y, mid(x) < 1 ? '#a8352f' : (y === 22 ? x === 13 || x === 18 : true) ? '#d8504a' : '#d8504a');
      }
      if (o === 'hoodie') paint((x, y, b) => !b ? null : y === 22 ? '#6fb482' : (mid(x) > 1.5 && mid(x) < 2.6 && y <= 26) ? '#ffffff' : (y >= 29 && y <= 31 && mid(x) < 6) ? (y === 29 ? '#6fb482' : '#7cc28e') : '#8fd1a0');
      if (o === 'varsity') paint((x, y, b) => !b ? null : y === 22 || y === 33 ? (x % 2 ? '#f3ead7' : '#1f1d26') : x <= 8 || x >= 23 ? '#f3ead7' : mid(x) < 0.6 && y % 2 === 0 ? '#f3ead7' : (x >= 9 && x <= 11 && y >= 24 && y <= 26) ? (x === 10 && y === 25 ? '#d8504a' : '#f3ead7') : '#d8504a');
      if (o === 'overalls') {
        paint((x, y, b) => !b ? null : y >= 29 ? '#5f86c9' : (y >= 25 && mid(x) < 6) ? ((y >= 26 && y <= 28 && mid(x) < 3) ? '#4a6fae' : '#5f86c9') : (y <= 24 && (mid(x) > 4 && mid(x) < 6)) ? '#4a6fae' : null);
        set(10, 25, GOLD); set(21, 25, GOLD);
      }
      if (o === 'hawaiian') paint((x, y, b) => !b ? null : (y <= 24 && mid(x) < 25 - y) ? null : (x * 3 + y * 5) % 11 === 0 ? '#fff4e0' : (x * 3 + y * 5) % 11 === 5 ? '#e85d75' : (x * 7 + y * 3) % 13 === 2 ? '#6dbb6a' : '#f7a65b');
      if (o === 'puffer') paint((x, y, b) => !b ? null : y === 22 ? '#9c87d0' : mid(x) < 0.6 ? '#9c87d0' : y % 3 === 1 ? '#a693d8' : '#b9a6e6');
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

    if (c.hat === 'clip') {
      shape([[22, 4], [21, 5], [22, 5], [23, 5], [20, 6], [21, 6], [22, 6], [23, 6], [24, 6], [21, 7], [22, 7], [23, 7], [21, 8], [23, 8]], GOLD);
      set(22, 6, '#fff4c2');
    }
    if (c.hat === 'flowercrown') {
      const cols = ['#f6a5c0', '#fff4e0', '#f6c94a', '#9fc3ec'];
      els(15.5, 12.5, 9.6, 8.4, (x, y) => y >= 4 && y <= 6 && !inEl(x, y, 15.5, 12.5, 8.6, 7.4)).forEach(([x, y]) => set(x, y, '#5f9c6a'));
      [8, 11, 14, 17, 20, 23].forEach((x, i) => { const y = x < 12 || x > 20 ? 6 : 4; shape([[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]], cols[i % 4]); set(x, y, '#ffffff'); });
    }
    if (c.hat === 'tiara') {
      const cells = rect(11, 5, 20, 6);
      for (const [x, h] of [[11, 1], [13, 2], [15, 3], [16, 3], [18, 2], [20, 1]]) for (let y = 5 - h; y < 5; y++) cells.push([x, y]);
      shape(cells, '#dfe6ee');
      set(15, 3, '#f06c9b'); set(16, 3, '#f06c9b'); set(13, 4, '#9fc3ec'); set(18, 4, '#9fc3ec'); set(12, 5, '#ffffff');
    }
    if (c.hat === 'beret') {
      shape([...els(13, 4.6, 7.6, 2.8), [13, 1], [13, 2]], (x, y) => (y >= 6 ? '#b8423d' : '#d8504a'));
    }
    if (c.hat === 'partyhat') {
      const cells = [];
      for (let y = 0; y <= 6; y++) { const hw = Math.floor(y * 0.75); for (let x = 20 - hw; x <= 20 + hw; x++) cells.push([x, y + 1]); }
      shape(cells, (x, y) => ((x + y) % 4 < 2 ? '#7cc4e0' : '#f6c94a'));
      shape([[19, 0], [20, 0], [21, 0]], '#f6a5c0');
    }
    if (c.hat === 'cowboy') {
      shape([...rect(4, 7, 27, 8), ...rect(10, 2, 21, 6).filter(([x, y]) => !(y === 2 && (x === 15 || x === 16)))], (x, y) => (y >= 7 ? (y === 8 ? '#7d4f24' : '#a0662f') : y === 6 ? '#5c3a1e' : '#b9773a'));
    }
    if (c.hat === 'tophat') {
      shape([...rect(7, 6, 24, 7), ...rect(10, 0, 21, 5)], (x, y) => (y === 5 ? '#d8504a' : y >= 6 ? '#2e2b38' : x === 11 ? '#3d3a4a' : '#23202b'));
    }
    if (c.hat === 'halo') {
      els(15.5, 1.6, 6.5, 1.6, (x, y) => !inEl(x, y, 15.5, 1.6, 4.6, 0.8)).forEach(([x, y]) => set(x, y, GOLD, false));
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
    // sunglasses, over the eyes: big lenses that cover both eyes
    if (c.glasses !== 'none') {
      const G = {
        shades: { pal: { L: '#1d1b2e', g: '#8a86b0' }, lens: ['LLLLLL', 'LggLLL', 'LgLLLL', '.LLLL.'], frame: '#1d1b2e' },
        round: { pal: { F: '#2b1a10', L: '#7cc4e0', g: '#e8f7ff' }, lens: ['.FFFF.', 'FggLLF', 'FgLLLF', '.FFFF.'], frame: '#2b1a10' },
        aviator: { pal: { F: '#c8902a', L: '#6b4a2e', l: '#9a6c44', g: '#e8c890' }, lens: ['FFFFFF', 'FgLLLF', 'FlLLLF', '.FllF.'], frame: '#c8902a' },
        heart: { pal: { L: '#f06c9b', g: '#ffd6e6' }, lens: ['LL..LL', 'LgLLLL', '.LLLL.', '..LL..'], frame: '#c2457a' },
        star: { pal: { L: '#f6c94a', g: '#fff4c2' }, lens: ['..LL..', 'LgLLLL', '.LLLL.', 'LL..LL'], frame: '#c8902a' },
        three: { pal: { F: '#ffffff', R: '#e2604b', B: '#4fa6e0', g: '#ffd9d2' }, lens: ['FFFFFF', 'FgRRRF', 'FRRRRF', 'FFFFFF'], lens2: ['FFFFFF', 'FBBBBF', 'FBBBBF', 'FFFFFF'], frame: '#ffffff' },
      }[c.glasses];
      [[8, G.lens], [18, G.lens2 || G.lens]].forEach(([x0, lens]) => lens.forEach((row, j) => [...row].forEach((ch, i) => { if (G.pal[ch]) set(x0 + i, 9 + j, G.pal[ch]); })));
      for (let x = 14; x <= 17; x++) set(x, 10, G.frame);
      set(6, 10, G.frame); set(7, 10, G.frame); set(24, 10, G.frame); set(25, 10, G.frame);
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
    return { type: r('type'), fur: r('fur'), sweater: r('sweater'), pattern: 'plain', outfit: Math.random() < 0.4 ? r('outfit') : 'none', backdrop: r('backdrop'), decor: r('decor'), hat: r('hat'), hold: r('hold'), face: r('face'), glasses: Math.random() < 0.3 ? r('glasses') : 'none' };
  }

  /* ---------- rooms: a background, a piece of furniture, and the beaver ---------- */
  // Beaver.room(look) returns an SVG of the beaver standing in its room (64 x 44 pixels).
  const RW = 64, RH = 44, FLOOR = 38;
  const noise = (x, y) => ((x * 374761393 + y * 668265263) ^ (x * y * 2654435761)) >>> 0;
  const BACKDROPS = {
    sunset: { sky: ['#a9c8f0', '#c8c6ef', '#ecc3e0', '#fcd0c2', '#ffe8bd'], floor: ['#c08a52', '#a0703f'] },
    cozy: { wall: (x, y) => (x % 6 < 3 ? '#f3d9b1' : '#efcfa3'), floor: ['#b9773a', '#9a6232'], extra: 'window' },
    beach: { sky: ['#8fd0f5', '#a9dcf7', '#c3e8f8'], floor: ['#f1dca0', '#e6cc88'], extra: 'sea' },
    snow: { sky: ['#cfe3f2', '#dcebf6', '#e8f2f9'], floor: ['#ffffff', '#e8f0f7'], extra: 'flakes' },
    sakura: { sky: ['#ffd9e6', '#ffe3ec', '#fff0f4'], floor: ['#a9d18e', '#8fbd74'], extra: 'petals' },
    night: { sky: ['#141a3a', '#1c2350', '#283066'], floor: ['#3a4a6a', '#2c3a58'], extra: 'stars' },
    aurora: { sky: ['#0e2230', '#123040', '#173a4c'], floor: ['#dfeaf2', '#c8d8e4'], extra: 'aurora' },
    neon: { sky: ['#1a0f2e', '#22133d', '#2a174a'], floor: ['#2a174a', '#120a22'], extra: 'grid' },
  };
  // Furniture sprites: rows of letters, each letter a colour.
  const DECOR = {
    plant: { pal: { g: '#3f7a3a', G: '#6dbb6a', t: '#6b3d1e', T: '#c87b4a' }, rows: ['...gg.....', '..gGGg.g..', '.gGg.gGGg.', 'gGGgGgGg..', '.gGGGGgGg.', '..gGgGGg..', '.gGGgGGGg.', '..ggGGgg..', '....gG....', '..tttttt..', '..tTTTTt..', '...tTTt...', '...tTTt...', '...tTTt...', '...tttt...'] },
    lamp: { pal: { y: '#c8902a', Y: '#fff1b0', p: '#3a3746', w: '#fffbe0' }, rows: ['...yyyy...', '..yYYYYy..', '.yYYYYYYy.', 'yYYYYYYYYy', 'yyyyyyyyyy', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '....pp....', '...pppp...', '..pppppp..'], glow: [5, 3] },
    guitar: { pal: { k: '#3a2410', n: '#5c3a1e', o: '#e0883a', O: '#f0a95c', h: '#2b1a10', s: '#dfe6ee' }, rows: ['..kk...', '..nn...', '..nn...', '..ns...', '..ns...', '..ns...', '..ns...', '..ns...', '..ns...', '.kook..', 'kOoook.', 'kOoook.', '.kook..', '.kohk..', 'kOohok.', 'kOooook', 'kOoooOk', '.kooook', '..kkkk.'] },
    armchair: { pal: { c: '#5a2f3a', C: '#c95b6e', A: '#d9707f', S: '#e9a0aa', l: '#5c3a1e' }, rows: ['..cccccccccc..', '.cCCCCCCCCCCc.', '.cCCCCCCCCCCc.', '.cCCCCCCCCCCc.', '.cCCCCCCCCCCc.', 'cccCCCCCCCCccc', 'cAAcSSSSSScAAc', 'cAAcSSSSSScAAc', 'cAAccccccccAAc', 'cAAAAAAAAAAAAc', 'cccccccccccccc', '.l..........l.', '.l..........l.'] },
    bookshelf: { draw: (put) => {
      for (let y = 0; y < 24; y++) for (let x = 0; x < 12; x++) {
        const edge = x === 0 || x === 11 || y === 0 || y === 23 || y % 6 === 0;
        if (edge) { put(x, y, '#5c3a1e'); continue; }
        const book = ['#d8504a', '#5f86c9', '#f6c94a', '#6dbb6a', '#b9a6e6', '#f7a65b'][(x * 7 + Math.floor(y / 6) * 3) % 6];
        const h = 3 + ((x * 5 + Math.floor(y / 6)) % 3);
        put(x, y, 6 - (y % 6) <= h && x % 5 !== 0 ? book : '#7a4f2a');
      }
    }, w: 12, h: 24 },
    fishtank: { draw: (put) => {
      for (let y = 0; y < 20; y++) for (let x = 0; x < 14; x++) {
        if (y >= 12) { put(x, y, x === 0 || x === 13 || y === 12 || y === 19 ? '#5c3a1e' : (x === 2 || x === 11) && y > 13 ? '#5c3a1e' : '#8b5328'); continue; }
        if (x === 0 || x === 13 || y === 0 || y === 11) { put(x, y, '#3a4a55'); continue; }
        put(x, y, y >= 9 ? '#e6d29a' : y === 1 ? '#a8e1e6' : '#5fb9c8');
      }
      for (const [x, y, c] of [[3, 4, '#f7a65b'], [4, 4, '#f7a65b'], [5, 4, '#e0883a'], [8, 6, '#f6c94a'], [9, 6, '#f6c94a'], [10, 6, '#e0b030'], [11, 3, '#ffffff'], [10, 2, '#ffffff'], [2, 8, '#3f7a3a'], [2, 7, '#3f7a3a'], [3, 6, '#3f7a3a'], [12, 8, '#3f7a3a'], [11, 7, '#3f7a3a']]) put(x, y, c);
    }, w: 14, h: 20 },
    tree: { draw: (put) => {
      for (let y = 0; y < 26; y++) for (let x = 0; x < 15; x++) {
        if (y >= 22) { if (x >= 6 && x <= 8) put(x, y, '#6b3d1e'); continue; }
        const layer = y < 8 ? y : y < 15 ? y - 4 : y - 8;
        if (Math.abs(x - 7) <= layer * 0.55 + 0.5 && y > 1) put(x, y, (x + y) % 7 === 0 ? ['#d8504a', '#f6c94a', '#9fc3ec'][(x + y) % 3] : (x + y) % 2 ? '#3f7a3a' : '#2f6a33');
      }
      for (const [x, y] of [[7, 0], [6, 1], [7, 1], [8, 1], [7, 2]]) put(x, y, '#f6c94a');
    }, w: 15, h: 26 },
    arcade: { draw: (put) => {
      for (let y = 0; y < 26; y++) for (let x = 0; x < 12; x++) {
        let c = x === 0 || x === 11 || y === 0 || y === 25 ? '#2a174a' : '#6a4ab0';
        if (y >= 1 && y <= 3 && x >= 1 && x <= 10) c = y === 2 && x % 2 ? '#fff1b0' : '#f6c94a';
        if (y >= 5 && y <= 12 && x >= 2 && x <= 9) c = x === 2 || x === 9 || y === 5 || y === 12 ? '#13202a' : ((x * 3 + y) % 5 === 0 ? '#3fbf7f' : (x + y * 2) % 7 === 0 ? '#e85d75' : '#1d3d48');
        if (y >= 14 && y <= 15) c = '#4a3290';
        if (y === 14 && (x === 3 || x === 4)) c = '#2b1a10';
        if (y === 13 && x === 3) c = '#d8504a';
        if (y === 14 && (x === 7 || x === 9)) c = x === 7 ? '#d8504a' : '#5f86c9';
        if (y === 19 && x >= 5 && x <= 6) c = '#f6c94a';
        put(x, y, c);
      }
    }, w: 12, h: 26 },
  };
  function room(look, opts = {}) {
    const c = normalize(look);
    const bd = BACKDROPS[c.backdrop] || BACKDROPS.sunset;
    const px = Array.from({ length: RH }, () => Array(RW).fill(null));
    const put = (x, y, col) => { if (x >= 0 && y >= 0 && x < RW && y < RH && col) px[y][x] = col; };
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      if (y >= FLOOR) { put(x, y, y === FLOOR ? shade(bd.floor[0], 0.25) : (bd.floor[(Math.floor(x / 8) + y) % 2])); continue; }
      put(x, y, bd.wall ? bd.wall(x, y) : bd.sky[Math.min(bd.sky.length - 1, Math.floor((y / FLOOR) * bd.sky.length))]);
    }
    const n = (x, y) => noise(x + 3, y + 7) % 97;
    if (bd.extra === 'stars') { for (let y = 1; y < 30; y++) for (let x = 0; x < RW; x++) if (n(x, y) === 3) put(x, y, n(x + 1, y) % 3 ? '#ffffff' : '#fff1b0'); for (const [x, y] of [[54, 4], [55, 4], [56, 5], [53, 5], [53, 6], [54, 7], [55, 7], [56, 6]]) put(x, y, '#fff6d6'); for (const [x, y] of [[54, 5], [55, 5], [54, 6], [55, 6]]) put(x, y, '#fff6d6'); }
    if (bd.extra === 'flakes') for (let y = 0; y < FLOOR; y++) for (let x = 0; x < RW; x++) if (n(x, y) < 2) put(x, y, '#ffffff');
    if (bd.extra === 'petals') { for (let y = 0; y < FLOOR; y++) for (let x = 0; x < RW; x++) if (n(x, y) < 2) put(x, y, '#f39bb8'); for (let x = 30; x < RW; x++) { const y = 4 + Math.round((x - 30) * 0.15); put(x, y, '#6b3d1e'); if (x % 3 === 0) { put(x, y - 1, '#f6a5c0'); put(x + 1, y + 1, '#f6a5c0'); put(x, y + 1, '#ffd9e6'); } } }
    if (bd.extra === 'sea') { for (let y = 26; y < FLOOR; y++) for (let x = 0; x < RW; x++) put(x, y, y === 26 ? '#dff6f7' : (x + y) % 9 === 0 ? '#8fd3dc' : '#4fb3c8'); for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 10) put(54 + dx, 8 + dy, '#fff1b0'); }
    if (bd.extra === 'aurora') { for (let x = 0; x < RW; x++) { const y0 = 8 + Math.round(4 * Math.sin(x / 7)); for (let k = 0; k < 6; k++) put(x, y0 + k, k < 3 ? '#5fe0a0' : '#c07ee0'); } for (let y = 0; y < 20; y++) for (let x = 0; x < RW; x++) if (n(x, y) === 5) put(x, y, '#ffffff'); }
    if (bd.extra === 'grid') { for (let y = FLOOR; y < RH; y++) for (let x = 0; x < RW; x++) if (y === FLOOR || (x - 32) % (4 + (y - FLOOR) * 3) === 0) put(x, y, '#e85dd0'); for (let x = 0; x < RW; x++) put(x, 20, x % 2 ? '#5fe0e0' : '#2a174a'); for (const [x, y] of [[52, 8], [53, 8], [54, 8], [52, 9], [52, 10], [53, 10], [54, 10], [54, 11], [52, 12], [53, 12], [54, 12]]) put(x, y, '#5fe0e0'); }
    if (bd.extra === 'window') { for (let y = 6; y <= 20; y++) for (let x = 46; x <= 60; x++) put(x, y, x === 46 || x === 60 || y === 6 || y === 20 || x === 53 || y === 13 ? '#8b5328' : y < 13 ? '#a9d4f2' : '#c3e2f6'); }
    // furniture on the left
    if (c.decor !== 'none' && DECOR[c.decor]) {
      const d = DECOR[c.decor], w = d.w || d.rows[0].length, h = d.h || d.rows.length, x0 = 9 - Math.floor(w / 2), y0 = FLOOR + 2 - h;
      if (d.glow) for (let y = 0; y < 14; y++) for (let x = -2; x < w + 2; x++) { const dx = x - d.glow[0], dy = y - d.glow[1]; if (dx * dx + dy * dy < 30 && px[y0 + y]?.[x0 + x]) put(x0 + x, y0 + y, tint(px[y0 + y][x0 + x], 0.35)); }
      if (d.draw) d.draw((x, y, col) => put(x0 + x, y0 + y, col));
      else d.rows.forEach((row, y) => [...row].forEach((ch, x) => put(x0 + x, y0 + y, d.pal[ch])));
    }
    // the beaver, standing on the floor
    const g = grid(c, { view: 'full', noLog: true });
    const bx = 22, by = FLOOR + 2 - g.h;
    g.px.forEach((row, y) => row.forEach((col, x) => put(bx + x, by + y, col)));
    let out = '';
    px.forEach((row, y) => { for (let x = 0; x < RW;) { const col = row[x]; let k = 1; while (x + k < RW && row[x + k] === col) k++; if (col) out += `<rect x="${x}" y="${y}" width="${k}" height="1" fill="${col}"/>`; x += k; } });
    return `<svg viewBox="0 0 ${RW} ${RH}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
  }

  // A saved look with old names updated and anything missing filled in.
  function normalize(look) { const c = {}; for (const k in DEFAULT) c[k] = pick(k, look && look[k]); return c; }
  window.Beaver = { svg: beaverSVG, grid, draw, room, OPTIONS, DEFAULT, random: randomLook, normalize };
})();
