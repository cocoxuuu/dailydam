// Draws a customizable beaver as an SVG string.
// beaverSVG(look, {view:'full'|'head', line:'#2342a8'})
(function () {
  const LINE = '#0b1a8c';
  const CREAM = '#f8f2e7';
  const GOLD = '#ffffff';
  const BLUSH = '#d9b08c';

  const OPTIONS = {
    type: { girl: 'Girl', boy: 'Boy' },
    fur: { chestnut: '#8a5a3c', cocoa: '#5e3b26', caramel: '#b07a4f', sand: '#cfa57c' },
    sweater: { navy: LINE, white: CREAM, brown: '#8a5a3c' },
    pattern: { plain: 'Plain', stripes: 'Stripes', dots: 'Dots', zigzag: 'Zigzag' },
    hat: { none: 'None', bow: 'Bow', beanie: 'Beanie', cap: 'Cap', crown: 'Crown', headphones: 'Headphones', flower: 'Flower' },
    hold: { controller: 'Controller', mug: 'Mug', trophy: 'Trophy', none: 'Nothing' },
    face: { focused: 'Focused', happy: 'Happy', sleepy: 'Sleepy', wink: 'Wink', round: 'Wide-eyed' },
  };
  const DEFAULT = { type: 'boy', fur: 'chestnut', sweater: 'navy', pattern: 'stripes', hat: 'none', hold: 'controller', face: 'focused' };

  let uid = 0;
  const pick = (group, v) => (v in OPTIONS[group] ? v : DEFAULT[group]);

  function beaverSVG(look, opts = {}) {
    const c = {};
    for (const k in DEFAULT) c[k] = pick(k, look && look[k]);
    const L = opts.line || LINE;
    const fur = OPTIONS.fur[c.fur];
    const sw = OPTIONS.sweater[c.sweater];
    const swInk = c.sweater === 'white' ? L : CREAM;
    const id = 'bv' + ++uid;
    const o = `fill="none" stroke="${L}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"`;
    const of = (fill) => `fill="${fill}" stroke="${L}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"`;
    const thin = (w) => `fill="none" stroke="${L}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
    const full = opts.view !== 'head';
    const body = 'M68 102 C50 140 54 186 74 204 L136 204 C156 186 160 140 142 102 Z';
    let s = '';

    // tail
    s += `<path d="M148 196 C170 160 214 160 214 184 C214 206 176 212 148 204 Z" fill="${L}"/>`;
    s += `<path d="M168 176 l30 22 M184 170 l22 18 M160 188 l20 14 M200 174 l-30 28 M186 170 l-24 22 M208 190 l-14 12" stroke="${CREAM}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    // ears
    s += `<circle cx="78" cy="40" r="10" ${of(fur)}/><circle cx="132" cy="40" r="10" ${of(fur)}/>`;
    // sweater body + pattern
    s += `<clipPath id="${id}"><path d="${body}"/></clipPath>`;
    s += `<path d="${body}" fill="${sw}"/>`;
    s += `<g clip-path="url(#${id})">`;
    if (c.pattern === 'stripes') s += `<path d="M40 140 H170 M40 156 H170 M40 172 H170" stroke="${swInk}" stroke-width="6" fill="none"/>`;
    if (c.pattern === 'dots') for (const [x, y] of [[78, 132], [100, 144], [124, 134], [138, 160], [86, 162], [112, 170], [70, 150], [146, 140]]) s += `<circle cx="${x}" cy="${y}" r="3.6" fill="${swInk}"/>`;
    if (c.pattern === 'zigzag') s += `<path d="M50 148 l10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8" stroke="${swInk}" stroke-width="5" fill="none" stroke-linejoin="round"/>`;
    s += `</g><path d="${body}" ${o}/>`;
    s += `<path d="M62 182 C88 188 124 188 150 182 M70 204 l-1 -18 M80 204 l-1 -17 M90 204 v-17 M100 204 v-17 M110 204 v-17 M120 204 v-17 M130 204 l1 -17 M140 204 l2 -18" ${o}/>`;
    s += `<path d="M66 100 C84 112 126 112 144 100 L143 120 C124 130 86 130 67 120 Z" ${of(sw)}/>`;
    s += `<path d="M77 106 l-1 18 M87 109 v18 M97 110 v19 M107 110 v19 M117 110 v19 M127 109 v18 M136 106 l1 18" ${thin(3.5)}/>`;
    // arms that hang down when holding nothing / one side for mug
    if (c.hold === 'none') s += `<path d="M72 118 C62 136 60 152 62 166 M138 118 C148 136 150 152 148 166" ${o}/>`;
    if (c.hold === 'mug') s += `<path d="M138 118 C148 136 150 152 148 166" ${o}/>`;
    // head
    s += `<path d="M105 30 C134 30 150 50 150 72 C150 94 131 108 105 108 C79 108 60 94 60 72 C60 50 76 30 105 30 Z" ${of(fur)}/>`;
    // face
    const roundEye = (x) => `<ellipse cx="${x}" cy="65" rx="4.5" ry="5.5" fill="${L}"/><circle cx="${x + 1.6}" cy="63" r="1.6" fill="${CREAM}"/>`;
    const arcEye = (x) => `<path d="M${x - 6} 67 q6 -8 12 0" ${thin(3.5)}/>`;
    const lidEye = (x) => `<path d="M${x - 6} 66 q6 4 12 0" ${thin(3.5)}/>`;
    if (c.face === 'focused') s += `<path d="M82 54 l11 2 M128 54 l-11 2" ${thin(3.5)}/>` + roundEye(89) + roundEye(121);
    if (c.face === 'round') s += roundEye(89) + roundEye(121);
    if (c.face === 'happy') s += arcEye(89) + arcEye(121);
    if (c.face === 'sleepy') s += lidEye(89) + lidEye(121) + `<path d="M140 40 h8 l-8 8 h8" ${thin(2.5)}/>`;
    if (c.face === 'wink') s += roundEye(89) + arcEye(121);
    if (c.type === 'girl') s += `<path d="M83 62 l-6 -3 M84.5 58.5 l-4 -4.5 M127 62 l6 -3 M125.5 58.5 l4 -4.5" ${thin(2.6)}/>`;
    s += `<ellipse cx="74" cy="80" rx="6" ry="3.5" fill="${BLUSH}" opacity=".75"/><ellipse cx="136" cy="80" rx="6" ry="3.5" fill="${BLUSH}" opacity=".75"/>`;
    s += `<ellipse cx="105" cy="86" rx="17" ry="11" ${of(CREAM)}/>`;
    s += `<path d="M99 78 h12 c2 0 3 2 1 4 l-5 4 c-1 1 -3 1 -4 0 l-5 -4 c-2 -2 -1 -4 1 -4z" fill="${L}"/>`;
    s += `<path d="M97 90 q8 5 16 0" ${thin(3)}/>`;
    s += `<path d="M101 93 h8 v7 h-8 z M105 93 v7" fill="${CREAM}" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>`;
    // held item
    if (c.hold === 'controller') {
      s += `<path d="M74 116 C66 126 62 134 62 142 M136 116 C144 126 148 134 148 142" ${o}/>`;
      s += `<path d="M70 134 h70 c14 0 21 22 11 32 c-8 8 -18 2 -23 -6 h-46 c-5 8 -15 14 -23 6 c-10 -10 -3 -32 11 -32 z" ${of(CREAM)}/>`;
      s += `<path d="M74 147 h12 M80 141 v12" ${thin(3.5)}/><circle cx="128" cy="143" r="3.4" fill="${L}"/><circle cx="137" cy="150" r="3.4" fill="${L}"/><path d="M99 146 h4 M107 146 h4" ${thin(3)}/>`;
      s += `<ellipse cx="63" cy="150" rx="9" ry="11" ${of(fur)}/><ellipse cx="147" cy="150" rx="9" ry="11" ${of(fur)}/>`;
    }
    if (c.hold === 'mug') {
      s += `<path d="M30 124 h-8 a9 9 0 0 0 0 18 h8" ${o}/><rect x="30" y="116" width="34" height="38" rx="5" ${of(CREAM)}/>`;
      s += `<path d="M40 106 q-6 -7 0 -13 q6 -6 0 -13 M54 106 q-6 -7 0 -13 q6 -6 0 -13" ${thin(3)}/>`;
      s += `<path d="M74 124 C68 132 62 134 56 132 C50 136 52 146 60 146 C68 146 78 140 82 132" ${of(fur)}/>`;
    }
    if (c.hold === 'trophy') {
      s += `<path d="M74 116 C70 126 72 136 80 142 M136 116 C140 126 138 136 130 142" ${o}/>`;
      s += `<path d="M84 126 h-8 a8 8 0 0 0 4 16 M126 126 h8 a8 8 0 0 1 -4 16" ${thin(3.5)}/>`;
      s += `<path d="M84 122 h42 v14 a21 21 0 0 1 -42 0 z" ${of(GOLD)}/><path d="M105 157 v8 M94 168 h22 l2 8 h-26 z" ${of(GOLD)}/>`;
      s += `<path d="M105 132 l2.5 5 5.5 .8 -4 3.9 1 5.5 -5 -2.6 -5 2.6 1 -5.5 -4 -3.9 5.5 -.8z" fill="${L}"/>`;
      s += `<ellipse cx="80" cy="146" rx="8" ry="9" ${of(fur)}/><ellipse cx="130" cy="146" rx="8" ry="9" ${of(fur)}/>`;
    }
    if (c.hold === 'none' || c.hold === 'mug') {
      if (c.hold === 'none') s += `<ellipse cx="62" cy="170" rx="8" ry="9" ${of(fur)}/>`;
      s += `<ellipse cx="148" cy="170" rx="8" ry="9" ${of(fur)}/>`;
    }
    // hats
    if (c.hat === 'bow') {
      s += `<path d="M130 34 L112 22 C108 30 108 40 112 46 Z M130 34 L148 22 C152 30 152 40 148 46 Z" ${of(c.sweater === 'navy' ? CREAM : L)}/><circle cx="130" cy="34" r="6" ${of(c.sweater === 'navy' ? L : CREAM)}/>`;
    }
    if (c.hat === 'beanie') {
      s += `<path d="M64 60 C62 20 148 20 146 60 Z" ${of(sw)}/><path d="M62 52 C90 60 120 60 148 52 L148 64 C120 72 90 72 62 64 Z" ${of(sw)}/>`;
      s += `<path d="M74 58 v9 M86 60 v10 M98 61 v10 M110 61 v10 M122 60 v10 M134 58 v9" ${thin(3)}/><circle cx="105" cy="20" r="9" ${of(CREAM)}/>`;
    }
    if (c.hat === 'cap') {
      s += `<path d="M66 54 C66 18 144 18 144 54 Z" ${of(sw)}/><path d="M124 50 C146 46 168 52 170 60 C150 62 132 60 120 56 Z" ${of(sw)}/><circle cx="105" cy="22" r="4" fill="${L}"/><path d="M105 26 v26" ${thin(3)}/>`;
    }
    if (c.hat === 'crown') {
      s += `<path d="M76 46 L78 16 L92 30 L105 10 L118 30 L132 16 L134 46 Z" ${of(GOLD)}/><circle cx="105" cy="36" r="4" fill="${L}"/>`;
    }
    if (c.hat === 'headphones') {
      s += `<path d="M62 68 C58 14 152 14 148 68" fill="none" stroke="${L}" stroke-width="8" stroke-linecap="round"/>`;
      s += `<rect x="50" y="56" width="16" height="28" rx="7" ${of(sw)}/><rect x="144" y="56" width="16" height="28" rx="7" ${of(sw)}/>`;
    }
    if (c.hat === 'flower') {
      for (const [x, y] of [[132, 26], [142, 32], [139, 44], [126, 44], [123, 32]]) s += `<circle cx="${x}" cy="${y}" r="7" ${of(BLUSH)}/>`;
      s += `<circle cx="132" cy="36" r="5.5" ${of('#8a5a3c')}/>`;
    }
    if (full) {
      s += `<path d="M74 208 c-14 0 -18 -12 -2 -12 h14 c6 0 6 12 -12 12 z M132 208 c14 0 18 -12 2 -12 h-14 c-6 0 -6 12 12 12 z" ${of(fur)}/>`;
      if (!opts.noLog) s += `<path d="M14 210 H196 a12 12 0 0 1 0 24 H14 a12 12 0 0 1 0 -24 z" ${of('#cfa57c')}/><circle cx="196" cy="222" r="5" ${o}/><path d="M40 216 h40 M120 228 h44" ${o}/>`;
    }
    const vb = !full ? '46 4 118 112' : opts.noLog ? '20 0 200 212' : '0 0 220 240';
    return `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
  }

  function randomLook() {
    const r = (g) => { const k = Object.keys(OPTIONS[g]); return k[Math.floor(Math.random() * k.length)]; };
    return { type: r('type'), fur: r('fur'), sweater: r('sweater'), pattern: r('pattern'), hat: r('hat'), hold: r('hold'), face: r('face') };
  }

  window.Beaver = { svg: beaverSVG, OPTIONS, DEFAULT, random: randomLook };
})();
