// Draws a customizable, chubby beaver as an SVG string.
// Beaver.svg(look, {view:'full'|'head', noLog:true})
(function () {
  const CREAM = '#fffaf0';
  const BLUSH = '#f2a58c';
  const GOLD = '#f8de8e';

  const OPTIONS = {
    type: { girl: 'Girl', boy: 'Boy' },
    fur: { sand: '#ebcd9c', caramel: '#dcaa6c', chestnut: '#c88f5a', cocoa: '#a8764c' },
    sweater: { none: 'transparent', blue: '#bcd4f0', cream: '#fffaf0', butter: '#f7e09c', red: '#f1a493' },
    pattern: { plain: 'Plain', stripes: 'Stripes', dots: 'Dots', zigzag: 'Zigzag' },
    hat: { none: 'None', bow: 'Bow', beanie: 'Beanie', cap: 'Cap', crown: 'Crown', headphones: 'Headphones', flower: 'Flower' },
    hold: { controller: 'Controller', mug: 'Mug', trophy: 'Trophy', none: 'Nothing' },
    face: { cute: 'Cute', happy: 'Happy', sparkly: 'Sparkly', sleepy: 'Sleepy', wink: 'Wink' },
  };
  // Older saved beavers used these names; map them to the new ones.
  const LEGACY = { sweater: { navy: 'blue', white: 'cream', brown: 'butter' }, face: { round: 'sparkly', focused: 'cute' } };
  const PATTERN_INK = { blue: CREAM, cream: '#a9c6ea', butter: CREAM, red: CREAM, none: CREAM };
  const DEFAULT = { type: 'boy', fur: 'caramel', sweater: 'none', pattern: 'plain', hat: 'none', hold: 'controller', face: 'cute' };

  // mix a hex colour toward black by t (0..1)
  const shade = (hex, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');

  let uid = 0;
  const pick = (group, v) => {
    if (LEGACY[group] && LEGACY[group][v]) v = LEGACY[group][v];
    return v in OPTIONS[group] ? v : DEFAULT[group];
  };

  function beaverSVG(look, opts = {}) {
    const c = {};
    for (const k in DEFAULT) c[k] = pick(k, look && look[k]);
    const fur = OPTIONS.fur[c.fur];
    const dark = shade(fur, 0.3);   // paws, feet, tail, inner ears
    const L = shade(fur, 0.48);     // soft outline in the same family
    const sw = OPTIONS.sweater[c.sweater];
    const swInk = PATTERN_INK[c.sweater];
    const id = 'bv' + ++uid;
    const W = 3.2;
    const o = `fill="none" stroke="${L}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"`;
    const of = (fill) => `fill="${fill}" stroke="${L}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"`;
    const thin = (w) => `fill="none" stroke="${L}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
    const full = opts.view !== 'head';
    // one chubby blob for head + body
    const blob = 'M105 36 C146 36 164 62 162 96 C161 124 184 148 178 180 C172 206 142 212 105 212 C68 212 38 206 32 180 C26 148 49 124 48 96 C46 62 64 36 105 36 Z';
    let s = '';

    // tail (behind)
    if (full) {
      s += `<path d="M150 184 C150 150 168 116 192 116 C214 116 220 146 212 176 C204 204 176 214 156 206 Z" ${of(dark)}/>`;
      s += `<g clip-path="url(#t${id})"><clipPath id="t${id}"><path d="M150 184 C150 150 168 116 192 116 C214 116 220 146 212 176 C204 204 176 214 156 206 Z"/></clipPath>`;
      s += `<path d="M150 140 l70 60 M150 160 l60 50 M160 124 l60 54 M176 114 l50 44 M222 130 l-74 64 M222 154 l-60 52 M210 118 l-62 54 M190 116 l-44 40" stroke="${L}" stroke-width="1.8" opacity=".55" fill="none"/></g>`;
    }
    // ears
    s += `<circle cx="64" cy="52" r="15" ${of(fur)}/><circle cx="64" cy="53" r="8" fill="${dark}"/>`;
    s += `<circle cx="146" cy="52" r="15" ${of(fur)}/><circle cx="146" cy="53" r="8" fill="${dark}"/>`;
    // body blob
    s += `<path d="${blob}" fill="${fur}"/>`;
    // sweater: the lower part of the blob
    if (full && c.sweater !== 'none') {
      s += `<clipPath id="${id}"><path d="${blob}"/></clipPath><g clip-path="url(#${id})">`;
      s += `<path d="M20 140 C60 130 150 130 190 140 V230 H20 Z" fill="${sw}"/>`;
      if (c.pattern === 'stripes') s += `<path d="M20 162 H190 M20 180 H190 M20 198 H190" stroke="${swInk}" stroke-width="6" fill="none"/>`;
      if (c.pattern === 'dots') for (const [x, y] of [[64, 160], [92, 172], [122, 160], [150, 174], [76, 190], [108, 194], [138, 192], [52, 178]]) s += `<circle cx="${x}" cy="${y}" r="3.6" fill="${swInk}"/>`;
      if (c.pattern === 'zigzag') s += `<path d="M30 176 l10 -9 10 9 10 -9 10 9 10 -9 10 9 10 -9 10 9 10 -9 10 9 10 -9 10 9 10 -9 10 9 10 -9" stroke="${swInk}" stroke-width="5" fill="none" stroke-linejoin="round"/>`;
      s += `<path d="M20 140 C60 130 150 130 190 140 L190 150 C150 140 60 140 20 150 Z" fill="${sw}" stroke="${L}" stroke-width="2.4"/>`;
      s += `</g>`;
    }
    s += `<path d="${blob}" ${o}/>`;
    // tummy curve

    // face
    const dot = (x) => `<ellipse cx="${x}" cy="92" rx="5" ry="6" fill="#3e2a1e"/><circle cx="${x + 1.6}" cy="90" r="1.5" fill="#fff"/>`;
    const big = (x) => `<ellipse cx="${x}" cy="92" rx="7" ry="8" fill="#3e2a1e"/><circle cx="${x + 2.4}" cy="88.8" r="2.8" fill="#fff"/><circle cx="${x - 2.2}" cy="95.6" r="1.4" fill="#fff"/>`;
    const arc = (x) => `<path d="M${x - 6} 94 q6 -8 12 0" ${thin(3.2)} stroke="#3e2a1e"/>`;
    const lid = (x) => `<path d="M${x - 6} 93 q6 5 12 0" ${thin(3.2)} stroke="#3e2a1e"/>`;
    if (c.face === 'cute') s += dot(80) + dot(130);
    if (c.face === 'happy') s += arc(80) + arc(130);
    if (c.face === 'sparkly') s += big(80) + big(130) + `<path d="M160 60 v8 M156 64 h8" ${thin(2)}/>`;
    if (c.face === 'sleepy') s += lid(80) + lid(130) + `<path d="M154 48 h7 l-7 7 h7" ${thin(2)}/>`;
    if (c.face === 'wink') s += dot(80) + arc(130);
    if (c.type === 'girl') s += `<path d="M73.5 88 l-4.5 -2.5 M131.5 86 l3 -4 M136.5 88 l4.5 -2.5 M78.5 86 l-3 -4" stroke="#3e2a1e" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
    s += `<ellipse cx="66" cy="110" rx="11" ry="7" fill="${BLUSH}" opacity=".55"/><ellipse cx="144" cy="110" rx="11" ry="7" fill="${BLUSH}" opacity=".55"/>`;
    s += `<ellipse cx="105" cy="104" rx="10" ry="7.5" fill="#3e2a1e"/><ellipse cx="102" cy="101.5" rx="3" ry="1.8" fill="#fff" opacity=".35"/>`;
    s += `<path d="M105 111 v4 M92 115 q13 3 26 0" ${thin(2.4)}/>`;
    s += `<path d="M96 116 h18 v13 a2.5 2.5 0 0 1 -2.5 2.5 h-13 a2.5 2.5 0 0 1 -2.5 -2.5 z M105 116 v15.5" fill="#fffaf0" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/>`;

    if (full) {
      // feet
      s += `<path d="M48 204 c-10 -2 -10 -16 6 -16 h20 c12 0 14 16 -2 18 z M138 206 c-16 -2 -14 -18 -2 -18 h20 c16 0 16 14 6 16 z" ${of(dark)}/>`;
      s += `<path d="M56 196 l8 4 M64 192 l8 6 M146 198 l8 -4 M140 194 l8 -6" ${thin(1.8)}/>`;
      const paw = (x, y, r) => `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="13" ry="9" ${of(dark)}/><path d="M${x - 5} ${y + 1} l-4 5 M${x} ${y + 3} v6 M${x + 5} ${y + 1} l4 5" ${thin(1.6)}/></g>`;
      if (c.hold === 'none') s += paw(78, 160, -20) + paw(132, 160, 20);
      if (c.hold === 'controller') {
        s += `<path d="M68 150 h74 c14 0 20 22 10 30 c-8 7 -17 2 -22 -6 h-46 c-5 8 -14 13 -22 6 c-10 -8 -4 -30 10 -30 z" fill="${CREAM}" stroke="${L}" stroke-width="${W}" stroke-linejoin="round"/>`;
        s += `<path d="M72 162 h11 M77.5 156.5 v11" ${thin(3)}/><circle cx="132" cy="159" r="3.2" fill="${BLUSH}"/><circle cx="140" cy="165" r="3.2" fill="#a9c6ea"/>`;
        s += paw(62, 164, -60) + paw(148, 164, 60);
      }
      if (c.hold === 'mug') {
        s += `<path d="M62 152 h-8 a9 9 0 0 0 0 18 h8" ${o}/><rect x="62" y="140" width="36" height="40" rx="8" ${of(CREAM)}/>`;
        s += `<path d="M72 160 c0 -6 8 -6 8 0 c0 -6 8 -6 8 0 c0 5 -8 9 -8 9 c0 0 -8 -4 -8 -9z" fill="${BLUSH}"/>`;
        s += `<path d="M72 134 q-5 -6 0 -11 M86 134 q-5 -6 0 -11" ${thin(2.4)}/>`;
        s += paw(100, 164, 30) + paw(132, 160, 20);
      }
      if (c.hold === 'trophy') {
        s += `<path d="M86 146 h-8 a8 8 0 0 0 4 16 M124 146 h8 a8 8 0 0 1 -4 16" ${thin(3)}/>`;
        s += `<path d="M86 142 h38 v14 a19 19 0 0 1 -38 0 z" ${of(GOLD)}/><path d="M105 175 v6 M95 182 h20 l2 8 h-24 z" ${of(GOLD)}/>`;
        s += `<path d="M105 150 l2.5 5 5.5 .8 -4 3.9 1 5.5 -5 -2.6 -5 2.6 1 -5.5 -4 -3.9 5.5 -.8z" fill="#fffaf0"/>`;
        s += paw(80, 164, -30) + paw(130, 164, 30);
      }
    }

    // extras (head top is around y 34, centred at 105)
    if (c.hat === 'bow') {
      const bc = c.sweater === 'red' ? '#bcd4f0' : '#f1a493';
      s += `<path d="M132 42 L112 28 C107 37 107 48 112 55 Z M132 42 L152 28 C157 37 157 48 152 55 Z" ${of(bc)}/><circle cx="132" cy="42" r="6.5" ${of(bc)}/>`;
    }
    if (c.hat === 'beanie') {
      const bc = c.sweater === 'none' ? '#bcd4f0' : sw;
      s += `<path d="M50 72 C46 22 164 22 160 72 Z" ${of(bc)}/><path d="M48 64 C84 74 126 74 162 64 L162 78 C126 88 84 88 48 78 Z" ${of(bc)}/>`;
      s += `<path d="M62 72 v10 M78 75 v10 M94 76 v10 M110 76 v10 M126 75 v10 M142 72 v10" ${thin(2.4)}/><circle cx="105" cy="22" r="10" ${of(CREAM)}/>`;
    }
    if (c.hat === 'cap') {
      const bc = c.sweater === 'none' ? '#bcd4f0' : sw;
      s += `<path d="M54 64 C54 20 156 20 156 64 Z" ${of(bc)}/><path d="M130 60 C156 54 182 60 184 70 C162 72 142 70 126 66 Z" ${of(bc)}/><circle cx="105" cy="24" r="4.5" ${of(CREAM)}/>`;
    }
    if (c.hat === 'crown') {
      s += `<path d="M76 50 L78 18 L93 34 L105 12 L117 34 L132 18 L134 50 Z" ${of(GOLD)}/><circle cx="105" cy="39" r="4" fill="${BLUSH}"/><circle cx="86" cy="43" r="2.8" fill="#a9c6ea"/><circle cx="124" cy="43" r="2.8" fill="#a9c6ea"/>`;
    }
    if (c.hat === 'headphones') {
      const bc = c.sweater === 'none' ? '#bcd4f0' : sw;
      s += `<path d="M48 84 C42 18 168 18 162 84" fill="none" stroke="${L}" stroke-width="7" stroke-linecap="round"/>`;
      s += `<rect x="36" y="70" width="18" height="30" rx="9" ${of(bc)}/><rect x="156" y="70" width="18" height="30" rx="9" ${of(bc)}/>`;
    }
    if (c.hat === 'flower') {
      for (const [x, y] of [[136, 32], [147, 39], [143, 52], [129, 52], [125, 39]]) s += `<circle cx="${x}" cy="${y}" r="7.5" ${of(BLUSH)}/>`;
      s += `<circle cx="136" cy="43" r="5.5" ${of(GOLD)}/>`;
    }

    if (full && !opts.noLog) {
      s += `<path d="M14 214 H196 a11 11 0 0 1 0 22 H14 a11 11 0 0 1 0 -22 z" ${of('#e6c8a0')}/><circle cx="196" cy="225" r="5" ${o}/><path d="M40 220 h40 M120 231 h44" ${thin(2.4)}/>`;
    }
    const vb = !full ? '30 6 150 136' : opts.noLog ? '22 4 200 214' : '0 0 222 240';
    return `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
  }

  function randomLook() {
    const r = (g) => { const k = Object.keys(OPTIONS[g]); return k[Math.floor(Math.random() * k.length)]; };
    return { type: r('type'), fur: r('fur'), sweater: r('sweater'), pattern: r('pattern'), hat: r('hat'), hold: r('hold'), face: r('face') };
  }

  window.Beaver = { svg: beaverSVG, OPTIONS, DEFAULT, random: randomLook };
})();
