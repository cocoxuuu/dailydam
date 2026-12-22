// The Me page: the Dressing Room (try outfits on, buy them with logs, wear what you own),
// then your friends and account.
const D = window.Dam, api = D.api, B = D.B, S = D.S;
const { $, esc } = D;
const sound = (x) => window.Sfx && Sfx.play(x);

const CATS = [
  ['clothes', 'Outfits', 'Jackets, a dress, a tux, or a cozy sweater.', ['outfit', 'sweater']],
  ['hat', 'Hats & hair', 'Hats, clips, crowns and more.', ['hat']],
  ['glasses', 'Sunglasses', 'Too cool for the dam.', ['glasses']],
  ['hold', 'Holding', 'Something for the paws.', ['hold']],
  ['room', 'My room', 'A background and a piece of furniture for your spot.', ['backdrop', 'decor']],
  ['free', 'Fur & face', 'Always free.', ['type', 'fur', 'face']],
];
// Wearing an outfit takes the sweater off, and the other way round.
const PARTNER = { outfit: 'sweater', sweater: 'outfit' };
const put = (o, k, v) => { o[k] = v; if (PARTNER[k] && v !== 'none') o[PARTNER[k]] = 'none'; return o; };
const restore = (k) => { const c = current(); look[k] = c[k]; if (PARTNER[k]) look[PARTNER[k]] = c[PARTNER[k]]; };
const NAMES = { none: 'Nothing', plain: 'Plain', heart: 'Hearts', star: 'Stars', round: 'Round', controller: 'Controller' };
const nameOf = (k, v) => (k === 'sweater' && v !== 'none' ? baseName(k, v) + ' sweater' : k === 'pattern' && v !== 'plain' ? baseName(k, v) + ' pattern' : baseName(k, v));
const baseName = (k, v) => NAMES[v] || (typeof B.OPTIONS[k][v] === 'string' && !B.OPTIONS[k][v].startsWith('#') && B.OPTIONS[k][v] !== 'transparent' ? B.OPTIONS[k][v] : v[0].toUpperCase() + v.slice(1));
let cat = 'clothes', look = null, savedKey = '', tryOn = null, saving = null;

const current = () => B.normalize(D.myProfile()?.beaver || { ...B.DEFAULT, ...D.NAKED });
function sync() {
  const k = JSON.stringify(current());
  if (k !== savedKey) { savedKey = k; look = { ...current() }; if (tryOn) put(look, tryOn.k, tryOn.v); }
}

function render() {
  sync();
  const me = S.me && D.myProfile();
  $('stage').innerHTML = B.room(look);
  $('purse').textContent = me ? D.logs() : '–';
  $('purseNote').textContent = me ? `${D.earned()} earned · ${D.earned() - D.logs()} spent` : '';
  $('drOut').hidden = !!S.me; $('drBuild').hidden = !S.me || !!me; $('welcome').textContent = D.WELCOME;
  $('meTitle').textContent = me ? D.myProfile().name.toUpperCase() : 'ME';
  renderMine(me);
  if (me && S.loaded && S.wardrobeReady === false) $('drMsg').textContent = 'The shop needs a quick database update first (run supabase/schema.sql).';
  // try-on bar
  const tb = $('tryBar');
  if (tryOn) {
    const p = D.price(tryOn.k, tryOn.v), can = me && D.logs() >= p;
    tb.hidden = false;
    tb.innerHTML = `<span>Trying on <b>${esc(nameOf(tryOn.k, tryOn.v))}</b></span><span class="row"><button type="button" class="ghost sm" data-act="takeoff">Take off</button>${me ? `<button type="button" class="solid sm" data-buy="${tryOn.k}:${tryOn.v}" ${can ? '' : 'disabled'}>${can ? `Buy for ${p}` : `Need ${p - D.logs()} more`} ${D.LOGICON}</button>` : ''}</span>`;
  } else tb.hidden = true;
  // categories
  $('cats').innerHTML = CATS.map(([k, label]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="${cat === k}">${label}</button>`).join('');
  const C = CATS.find((c) => c[0] === cat);
  $('catHint').textContent = C[2];
  // items
  const cards = C[3].flatMap((k) => Object.keys(B.OPTIONS[k]).filter((v) => !(k === 'sweater' && v === 'none')).map((v) => [k, v]));
  const heads = { outfit: 'Outfits', sweater: 'Sweaters', backdrop: 'Backgrounds', decor: 'Furniture' };
  $('items').innerHTML = cards.map(([k, v], i) => {
    const head = heads[k] && (i === 0 || cards[i - 1][0] !== k) ? `<h3 class="ihead">${heads[k]}</h3>` : '';
    const p = D.price(k, v), own = D.owns(k, v), on = look[k] === v, wearing = current()[k] === v;
    const preview = put({ ...look }, k, v);
    const view = ['hat', 'glasses', 'face', 'type'].includes(k) ? 'head' : ['backdrop', 'decor'].includes(k) ? 'room' : 'full';
    const state = wearing ? '<span class="st on">Wearing</span>' : own ? '<span class="st own">Owned</span>' : `<span class="st price">${D.LOGICON}${p}</span>`;
    const label = k === 'type' ? (v === 'girl' ? 'Girl' : 'Boy') : k === 'fur' ? v[0].toUpperCase() + v.slice(1) + ' fur' : nameOf(k, v);
    const art = view === 'room' ? B.room(k === 'decor' ? { ...preview, backdrop: 'cozy', ...(look.backdrop !== 'sunset' ? { backdrop: look.backdrop } : {}) } : preview) : B.svg(preview, { view, noLog: true });
    return `${head}<button type="button" class="item${on ? ' sel' : ''}${own ? '' : ' locked'}" data-k="${k}" data-v="${v}" aria-pressed="${on}"><span class="ipv ${view}">${art}</span><span class="inm">${esc(label)}</span>${state}</button>`;
  }).join('');
  // log book
  const list = me ? D.earnings() : [];
  const games = Object.fromEntries(S.games.map((g) => [g.id, g.name]));
  const day = (d) => (d === D.todayKey() ? 'Today' : D.parseKey(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
  $('ledger').innerHTML = !me ? '<li class="empty">Your earnings show up here.</li>'
    : list.slice(0, 12).map((e) => `<li><span class="ld">${day(e.date)}</span><span class="lw">${esc(games[e.game] || e.game)} · ${esc(e.why)}</span><b>+${e.logs}</b></li>`).join('')
      + `<li class="welcome"><span class="ld">Start</span><span class="lw">Welcome gift</span><b>+${D.WELCOME}</b></li>`
      + (list.length > 12 ? `<li class="empty">…and ${list.length - 12} more</li>` : '');
}

function renderMine(me) {
  $('mine').hidden = !me; if (!me) return;
  $('meMail').textContent = api.email() || 'your account';
  const row = (id, act) => `<li><span class="hd">${D.head(id)}</span><span class="pn"><b>${esc(D.name(id))}</b><small>${S.scores.filter((x) => x.uid === id && x.date === D.todayKey()).length} of 4 played today</small></span><span class="pa">${act}</span></li>`;
  const other = (f) => (f.from === S.me ? f.to : f.from);
  const req = S.friends.filter((f) => f.status === 'pending' && f.to === S.me).map((f) => f.from);
  $('meReq').innerHTML = req.map((id) => row(id, `<button type="button" class="solid sm" data-accept="${esc(id)}">Accept</button><button type="button" class="ghost sm" data-unfriend="${esc(id)}">Decline</button>`)).join('');
  const fr = [...D.friendIds()].sort((a, b) => D.name(a).localeCompare(D.name(b)));
  $('meFriends').innerHTML = fr.map((id) => row(id, '')).join('') || '<li class="empty">No friends yet. Add some, or send your invite link.</li>';
}
$('meInvite').addEventListener('click', async () => {
  const u = new URL('index.html', location.href); u.search = '?friend=' + encodeURIComponent(S.me || '');
  try { await navigator.clipboard.writeText(u.href); $('meInvTx').textContent = 'Copied! Send it to a friend.'; } catch (e) { $('meInvTx').textContent = u.href; }
});

async function save() {
  const p = D.myProfile(); if (!p) return;
  const keep = D.wearable(look);
  if (JSON.stringify(B.normalize(keep)) === JSON.stringify(current())) return;
  $('drMsg').textContent = 'Saving…';
  try { await api.saveProfile({ name: p.name, beaver: keep }); await D.refresh({ profiles: true }); $('drMsg').textContent = 'Saved ✓'; }
  catch (e) { $('drMsg').textContent = "Couldn't save. Try again."; }
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cat) { cat = b.dataset.cat; sound('tap'); render(); }
  if (b.dataset.k && b.closest('#items')) {
    const k = b.dataset.k, v = b.dataset.v;
    // Only one thing on trial at a time: anything else goes back to what you own.
    if (tryOn && tryOn.k !== k) restore(tryOn.k);
    put(look, k, v);
    if (D.owns(k, v)) { tryOn = null; sound('select'); render(); if (S.me && D.myProfile()) { clearTimeout(saving); saving = setTimeout(save, 250); } }
    else { tryOn = { k, v }; sound('pop'); render(); }
  }
  if (b.dataset.act === 'takeoff') { restore(tryOn.k); tryOn = null; sound('tap'); render(); }
  if (b.dataset.buy) {
    const [k, v] = b.dataset.buy.split(':'), p = D.price(k, v);
    if (D.logs() < p) return;
    b.disabled = true; $('drMsg').textContent = 'Buying…';
    try {
      await api.buyItem(k + ':' + v, p);
      await D.refresh({ wardrobe: true });
      tryOn = null; put(look, k, v); sound('win');
      await save();
      $('drMsg').textContent = `${nameOf(k, v)} is yours ✓`;
      D.toast(`Bought ${nameOf(k, v)} for ${p} logs!`);
    } catch (err) { $('drMsg').textContent = /wardrobe/.test(err.message || '') ? 'The shop needs a quick database update first (run supabase/schema.sql).' : "Couldn't buy that just now."; b.disabled = false; }
    render();
  }
});

const scene = window.Scene.start($('scene'));
D.on(() => { render(); scene.setBeaver(D.myProfile()?.beaver || null); });
render();
D.ready.then(render);
