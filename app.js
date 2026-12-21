{
const api = window.DamApi, B = window.Beaver;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const todayKey = () => dkey(new Date());
const KINDS = { points: { hi: true, word: 'Highest score wins' }, tries: { hi: false, word: 'Fewest guesses wins' }, time: { hi: false, word: 'Fastest time wins' } };
const isHttps = (u) => /^https:\/\//.test(u || '');
// Games from the Daily Dam Arcade (arcade.html) live on this site, so they link there and get their own score words.
const ARCADE = { 'dam-word': { max: 6, word: 'Fewest guesses wins' }, 'branch-out': { word: 'Fewest mistakes wins' }, reel: { max: 8, word: 'Fewest guesses wins' }, 'top-5': { word: 'Most answers wins' } };
const playUrl = (g) => (ARCADE[g.id] ? 'arcade.html#' + g.id : isHttps(g.url) ? g.url : '');
const kindWord = (g) => ARCADE[g.id]?.word || KINDS[g.kind]?.word || '';
const playLink = (g, text) => { const u = playUrl(g); return u ? `<a href="${esc(u)}"${ARCADE[g.id] ? '' : ' target="_blank" rel="noopener"'}>${text}</a>` : ''; };

let games = [], scores = [], profiles = [];
let day = todayKey(), month = todayKey().slice(0, 7), sel = null;
let me = null, busy = false;
let forcedGame = null;

const profile = (id) => profiles.find((p) => p.id === id);
const myProfile = () => (me ? profile(me) : null);
const isAdmin = () => !!myProfile()?.admin;
const gById = (id) => games.find((g) => g.id === id);
const sortedGames = () => [...games].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name));
const nm = (id) => (id === me ? 'You' : profile(id)?.name || 'Former player');
const head = (id) => B.svg(profile(id)?.beaver || {}, { view: 'head' });
// Logos for the games we know; other games show their first letter.
const LOGOS = { krillion: ['logos/krillion.png', '#060e22'], spotle: ['logos/spotle.png', '#0f1521'], 'daily-tens': ['logos/daily-tens.png', '#bacce0'],
  'dam-word': ['logos/dam-word.png', '#10252d'], 'branch-out': ['logos/branch-out.png', '#10252d'], reel: ['logos/reel.png', '#10252d'], 'top-5': ['logos/top-5.png', '#10252d'] };
const gIcon = (g) => LOGOS[g.id] ? `<img class="logo-img" src="${LOGOS[g.id][0]}" style="background:${LOGOS[g.id][1]}" alt="${esc(g.name)} logo">` : `<span class="ic">${esc(g.name.charAt(0))}</span>`;
const isTens = (g) => g && (g.id === 'daily-tens' || /daily\s*(tens|10s)/i.test(g.name));
const fmt = (g, v) => {
  if (!g) return String(v);
  if (isTens(g)) return v + ' correct';
  if (g.id === 'branch-out') return v >= 4 ? 'out of mistakes' : v + (v == 1 ? ' mistake' : ' mistakes');
  if (g.id === 'top-5') return v + ' of 5';
  if (ARCADE[g.id]?.max && v > ARCADE[g.id].max) return 'missed (X/' + ARCADE[g.id].max + ')';
  if (g.kind === 'time') return Math.floor(v / 60) + ':' + pad(Math.round(v % 60));
  if (g.kind === 'tries') return v + (v == 1 ? ' guess' : ' guesses');
  return Number(v).toLocaleString();
};

function ranked(gid, dk) {
  const g = gById(gid); if (!g) return [];
  const hi = KINDS[g.kind]?.hi !== false;
  const rows = scores.filter((s) => s.game === gid && s.date === dk).map((s) => ({ ...s }))
    .sort((a, b) => (hi ? b.score - a.score : a.score - b.score) || a.at - b.at);
  let r = 0, prev = null;
  rows.forEach((s, i) => { if (s.score !== prev) { r = i + 1; prev = s.score; } s.rank = r; });
  return rows;
}

/* ---------- reading a pasted result ---------- */
const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
// Names a game might go by in a pasted result: its name, its site, and "10s" for "tens".
function aliases(g) {
  const n = flat(g.name), out = new Set([n, n.replace(/tens/g, '10s'), n.replace(/10s/g, 'tens')]);
  try { if (isHttps(g.url)) out.add(flat(new URL(g.url).hostname.replace(/^www\./, '').split('.')[0])); } catch (e) {}
  return [...out].filter((x) => x.length > 3);
}
function detectGame(text) {
  const f = flat(text);
  const hits = games.map((g) => ({ g, len: Math.max(0, ...aliases(g).filter((x) => f.includes(x)).map((x) => x.length)) })).filter((h) => h.len);
  return hits.sort((a, b) => b.len - a.len)[0]?.g || null;
}
const GOOD = /🏆|✅|🟩|✔️|✔|☑️|💚/gu;
const MARK = /🏆|✅|❌|❎|✖|🟩|🟥|🟨|🟧|🟦|🟪|🟫|⬛|⬜|✔️|✔|☑️|✖️|💚|🔴|🟢|🟡/gu;
function readScore(g, text) {
  let t = ' ' + text.replace(/https?:\/\/\S+/g, ' ').replace(/\b[\w-]+\.(?:com|io|movie|org|net|app|games?)\b\S*/gi, ' ')
    .replace(/(?:#|no\.?|puzzle|day)\s*\d[\d,]*/gi, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ') + ' ';
  for (const x of games) t = t.split(new RegExp(x.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')).join(' ');
  t = t.replace(/daily\s*(?:10s|tens)/gi, ' ').replace(/(\d)[,\u202f](\d{3})(?!\d)/g, '$1$2');
  const hi = KINDS[g.kind]?.hi !== false;
  // Daily Tens: every 🏆 is one right answer, every ❌ a miss.
  if (isTens(g) && /🏆/u.test(t)) return (t.match(/🏆/gu) || []).length;
  // Branch Out: "2 mistakes", or X when you ran out.
  if (g.id === 'branch-out') { const m = t.match(/(\d+)\s*mistakes?/i); if (m) return +m[1]; if (/\bX\b/.test(t)) return 4; }
  if (g.kind === 'time') { const m = t.match(/(\d+):(\d{2})(?::(\d{2}))?/); if (m) return m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]; }
  // "3/10" or "X/10"
  const fr = t.match(/(?:^|[^\d])(\d+|X)\s*\/\s*(\d+)(?!\d)/i);
  if (fr) return /x/i.test(fr[1]) ? (hi ? 0 : +fr[2] + 1) : +fr[1];
  // "3 guesses", "7 correct", "got 7", "score: 7"
  const w = hi ? t.match(/(\d+)\s*(?:correct|right|points?|pts)\b|(?:got|score[d:]?|scored)\s*:?\s*(\d+)/i)
               : t.match(/(\d+)\s*(?:guess(?:es)?|tries|try|attempts?)\b|(?:in|took)\s*(\d+)\b/i);
  if (w) return +(w[1] || w[2]);
  // Emoji grid
  const marks = t.match(MARK) || [];
  if (marks.length) {
    if (hi) return (t.match(GOOD) || []).length;
    const rows = t.split('\n').filter((l) => (l.match(MARK) || []).length);
    return rows.length > 1 ? rows.length : marks.length;
  }
  const n = (t.replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((v) => !(v >= 2020 && v <= 2035));
  if (!n.length) return null;
  return hi ? Math.max(...n) : n[0];
}
function parseTyped(g, t) {
  t = String(t).trim(); if (!t) return NaN;
  if (g.kind === 'time' && t.includes(':')) return t.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
  return Number(t.replace(/,/g, ''));
}
function reading() {
  const text = $('fRaw').value;
  const g = forcedGame ? gById(forcedGame) : detectGame(text);
  const v = g && text.trim() ? readScore(g, text) : null;
  return { text, g, v };
}

/* ---------- rendering ---------- */
function renderHeader() {
  const t = todayKey();
  $('dayLabel').textContent = day === t ? 'Today' : parseKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  $('next').disabled = day >= t;
  const p = myProfile();
  $('mascot').innerHTML = B.svg(p?.beaver || B.DEFAULT, { view: 'head' });
  $('acct').innerHTML = !me ? `<button class="ghost" data-act="signin">Sign in</button><button class="pill" data-act="join">Join</button>`
    : p ? `<button class="mebtn" data-act="edit" title="Edit your beaver"><span class="hd">${head(me)}</span>${esc(p.name)}</button><button class="ghost" data-act="signout">Sign out</button>`
    : `<button class="ghost" data-act="build">Finish my beaver</button><button class="ghost" data-act="signout">Sign out</button>`;
  const list = sortedGames();
  if (sel && !gById(sel)) sel = null;
  if (!sel && list.length) sel = list[0].id;
  $('tabs').innerHTML = list.map((g) => {
    const n = scores.filter((s) => s.game === g.id && s.date === day).length;
    return `<button role="tab" data-g="${esc(g.id)}" aria-selected="${g.id === sel}">${esc(g.name)}<small>${n}</small></button>`;
  }).join('');
  const words = [...list.map((g) => g.name), 'one shot a day', 'who runs the dam?'];
  const run = words.map((w) => `<span>${esc(w)}</span><i>✱</i>`).join('');
  $('ribbon').innerHTML = run + run + run + run;
}

const LOGS = { 1: 4, 2: 3, 3: 2 };
const EMPTY_BEAVER = { hold: 'none', face: 'sleepy', hat: 'none' };
function renderBoard() {
  const g = gById(sel);
  if (!g) {
    $('gTitle').textContent = games.length ? '' : 'No games yet';
    $('gPlay').hidden = true; $('gMeta').textContent = ''; $('podium').innerHTML = ''; $('rank').innerHTML = ''; $('rankNote').textContent = ''; return;
  }
  const rows = ranked(g.id, day);
  $('gTitle').textContent = g.name;
  const pu = playUrl(g); $('gPlay').hidden = !pu; if (pu) $('gPlay').href = pu;
  $('gPlay').textContent = 'Play ' + g.name + (ARCADE[g.id] ? ' →' : ' ↗'); $('gPlay').target = ARCADE[g.id] ? '_self' : '_blank';
  $('gMeta').textContent = (rows.length ? rows.length + ' played · ' : '') + kindWord(g).toLowerCase();
  const logs = (n) => `<div class="logs">${'<div class="log"></div>'.repeat(n)}</div>`;
  const slot = (r, place) => r
    ? `<div class="slot"><div class="tagn"><span class="medal">${r.rank}</span><b>${esc(fmt(g, r.score))}</b><span>${esc(nm(r.uid))}</span></div><div class="bv">${B.svg(profile(r.uid)?.beaver || {}, { view: 'full', noLog: true })}</div>${logs(LOGS[place])}</div>`
    : `<div class="slot empty"><div class="tagn"><span class="medal">${place}</span><b>open</b><span>&nbsp;</span></div><div class="bv">${B.svg(EMPTY_BEAVER, { view: 'full', noLog: true, ghost: true })}</div>${logs(LOGS[place])}</div>`;
  $('podium').innerHTML = slot(rows[1], 2) + slot(rows[0], 1) + slot(rows[2], 3);
  $('rank').innerHTML = rows.map((r) => {
    const mine = r.uid === me, canDel = isAdmin() || (mine && day === todayKey() && Date.now() - r.at < 10 * 60e3);
    return `<li class="${mine ? 'me' : ''}"><span class="n">${r.rank}</span><span class="nm"><span class="mini">${head(r.uid)}</span><span class="nmx">${esc(nm(r.uid))}</span></span><span class="dots"></span><span class="s">${esc(fmt(g, r.score))}</span>${r.raw ? `<pre>${esc(r.raw)}</pre>` : ''}${canDel ? `<button class="x" data-del="${esc(r.id)}">${mine && !isAdmin() ? 'Undo (first 10 minutes)' : 'Remove entry'}</button>` : ''}</li>`;
  }).join('');
  $('rankNote').textContent = rows.length ? '' : day === todayKey() ? 'Nobody has posted yet today. First one sets the bar.' : 'Nobody played this one that day.';
}

function renderPanel() {
  const signedOut = !me, noProfile = me && !myProfile();
  $('pSignin').hidden = !signedOut; $('pBuild').hidden = !noProfile; $('pPost').hidden = signedOut || noProfile;
  if (signedOut || noProfile) return;
  // today checklist
  const t = todayKey();
  $('todayList').innerHTML = sortedGames().map((g) => {
    const s = scores.find((x) => x.game === g.id && x.date === t && x.uid === me);
    const r = s && ranked(g.id, t).find((x) => x.uid === me);
    return `<li class="${s ? 'done' : ''}"><b>${esc(g.name)}</b>${s ? `<span>${esc(fmt(g, s.score))} · #${r?.rank ?? '–'}</span>` : playLink(g, ARCADE[g.id] ? 'Play →' : 'Play ↗') || '<span>Not yet</span>'}</li>`;
  }).join('');
  renderReading();
}

function renderReading() {
  const { text, g, v } = reading();
  const out = $('fRead'), pickRow = $('fPick'), typeRow = $('fTypeRow');
  pickRow.hidden = true; typeRow.hidden = true;
  if (!text.trim()) { out.textContent = ''; $('fGo').disabled = true; return; }
  if (!g) {
    out.textContent = "Which game is this? Tap one:";
    pickRow.hidden = false;
    pickRow.innerHTML = sortedGames().map((x) => `<button type="button" data-pick="${esc(x.id)}">${esc(x.name)}</button>`).join('');
    $('fGo').disabled = true; return;
  }
  const already = scores.some((x) => x.game === g.id && x.date === todayKey() && x.uid === me);
  if (already) { out.textContent = `You've already posted ${g.name} today. Back tomorrow!`; $('fGo').disabled = true; return; }
  const typed = $('fType').value.trim();
  if (v == null && !typed) {
    out.textContent = `Looks like ${g.name}, but I can't spot the score. Type it here:`;
    typeRow.hidden = false; $('fGo').disabled = true; return;
  }
  if (typed) typeRow.hidden = false;
  const val = typed ? parseTyped(g, typed) : v;
  out.innerHTML = `<b>${esc(g.name)}</b> · ${esc(Number.isFinite(val) ? fmt(g, val) : '?')}${forcedGame ? '' : ' <button type="button" class="link" data-act="wrong">Not right?</button>'}`;
  $('fGo').disabled = busy || !Number.isFinite(val) || val < 0;
}

function renderWinners() {
  const t = todayKey();
  $('winTitle').textContent = day === t ? "Today's winners" : 'Winners on ' + parseKey(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const list = sortedGames();
  $('wins').innerHTML = list.length ? list.map((g) => {
    const rows = ranked(g.id, day).filter((r) => r.rank === 1);
    return rows.length
      ? `<div class="win"><span class="hd">${head(rows[0].uid)}</span><div><small>${esc(g.name)}</small><b>${esc(rows.map((r) => nm(r.uid)).join(' & '))}</b><span>${esc(fmt(g, rows[0].score))}</span></div></div>`
      : `<div class="win none"><div><small>${esc(g.name)}</small><span>No scores yet</span></div></div>`;
  }).join('') : '<p class="note">No games yet.</p>';
}

function renderMonth() {
  const all = month === 'all', cur = todayKey().slice(0, 7);
  $('mTitle').textContent = all ? 'All-time leaderboard' : (month === cur ? 'This month: ' : '') + parseKey(month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  $('mAll').setAttribute('aria-pressed', all); $('mAll').textContent = all ? 'Back to months' : 'All time';
  $('mPrev').disabled = all; $('mNext').disabled = all || month >= cur;
  const inM = scores.filter((x) => all || x.date.startsWith(month));
  const w = {}, pl = {};
  for (const x of inM) pl[x.uid] = (pl[x.uid] || 0) + 1;
  const days = [...new Set(inM.map((x) => x.date))];
  for (const g of games) for (const d of days) for (const r of ranked(g.id, d)) if (r.rank === 1) w[r.uid] = (w[r.uid] || 0) + 1;
  const rows = Object.keys(pl).map((id) => [id, w[id] || 0]).sort((a, b) => b[1] - a[1] || pl[b[0]] - pl[a[0]]);
  const PL = ['Top beaver', 'Second', 'Third'];
  const card = ([id, n], i) => `<div class="mcard"><small>${PL[i]}</small><div class="bvm">${B.svg(profile(id)?.beaver || {}, { view: 'full' })}</div><b>${esc(nm(id))}</b><span class="w">${n} ${n == 1 ? 'win' : 'wins'}</span><span class="p">${pl[id]} played</span></div>`;
  $('bars').innerHTML = rows.length
    ? rows.slice(0, 3).map(card).join('') + (rows.length > 3 ? `<div class="mrest">${rows.slice(3).map(([id, n], i) => `<div><span class="n">${i + 4}</span><span class="mini">${head(id)}</span><span class="nm">${esc(nm(id))}</span><span>${n} ${n == 1 ? 'win' : 'wins'} · ${pl[id]} played</span></div>`).join('')}</div>` : '')
    : `<p class="note">${all || month === cur ? 'Wins show up here once people start posting.' : 'Nobody played that month.'}</p>`;
}

function renderGames() {
  const admin = isAdmin();
  $('glist').innerHTML = sortedGames().map((g) => `<div class="gcard" data-row="${esc(g.id)}">${gIcon(g)}<b>${esc(g.name)}</b><span>${esc(kindWord(g))}</span><div class="row">${playLink(g, ARCADE[g.id] ? 'Play →' : 'Play ↗')}${admin ? `<button data-edit="${esc(g.id)}">Edit</button><button data-rm="${esc(g.id)}">Delete</button>` : ''}</div></div>`).join('') || '<p class="note">No games yet.</p>';
  $('addg').hidden = !me || !myProfile();
  $('gSignin').hidden = !!(me && myProfile());
  $('glist').hidden = !admin;
  $('players').hidden = !admin;
  if (admin) $('plist').innerHTML = profiles.filter((p) => p.id !== me).map((p) => `<div class="gcard"><span class="mini">${head(p.id)}</span><b>${esc(p.name)}</b><button data-kick="${esc(p.id)}">Remove player</button></div>`).join('') || '<p class="note">No other players yet.</p>';
}

function renderTopGames() {
  const done = new Set(me ? scores.filter((x) => x.uid === me && x.date === todayKey()).map((x) => x.game) : []);
  $('gtop').innerHTML = sortedGames().map((g) => {
    const inner = `${gIcon(g)}<span><b>${esc(g.name)}</b><br><small>${done.has(g.id) ? '<span class="ok">Posted ✓</span>' : esc(kindWord(g))}</small></span>`;
    const u = playUrl(g);
    if (ARCADE[g.id]) return `<a class="gt" href="${esc(u)}">${inner}<span aria-hidden="true">→</span></a>`;
    return u ? `<a class="gt" href="${esc(u)}" target="_blank" rel="noopener">${inner}<span aria-hidden="true">↗</span></a>` : `<span class="gt">${inner}</span>`;
  }).join('') || '<p class="note">No games yet.</p>';
}

function render() { renderHeader(); renderTopGames(); renderBoard(); renderPanel(); renderWinners(); renderMonth(); renderGames(); }

/* ---------- sign-up: sign in → girl or boy → dress up → name ---------- */
let draft = null, step = 1, editing = false;
const TYPE_START = {
  girl: { type: 'girl', hat: 'bow', face: 'happy', sweater: 'none', pattern: 'plain', fur: 'sand' },
  boy: { type: 'boy', hat: 'none', face: 'cute', sweater: 'blue', pattern: 'stripes', fur: 'caramel' },
};
const LABELS = { fur: 'Fur', sweater: 'Sweater', pattern: 'Sweater pattern', hat: 'Extras', hold: 'Holding', face: 'Face' };
// Join makes a new account; Sign in uses email + password; 'newpw' sets a new password.
let authMode = 'join';
function setAuthMode(m) {
  authMode = m;
  const T = {
    join: ['Join the dam', 'Pick an email and password. Next you\'ll make your beaver.', 'Create my account', 'Already have a beaver? Sign in'],
    signin: ['Welcome back', 'Sign in with your email and password. You\'ll stay signed in on this device.', 'Sign in', 'New here? Join the dam'],
    newpw: ['Choose a new password', 'Type a new password for your account.', 'Save password', ''],
  }[m];
  $('oTitle').textContent = T[0]; $('oLede').textContent = T[1]; $('authGo').textContent = T[2];
  $('swapMode').textContent = T[3]; $('swapMode').hidden = m === 'newpw';
  $('forgot').hidden = m !== 'signin';
  $('emailRow').hidden = m === 'newpw';
  $('pwLabel').textContent = m === 'signin' ? 'Password' : 'New password';
  $('pw').autocomplete = m === 'signin' ? 'current-password' : 'new-password';
  $('steps').hidden = m !== 'join';
  $('sMsg').textContent = '';
}
$('chgPw').addEventListener('click', () => { setAuthMode('newpw'); goStep(1); $('pw').focus(); });
$('swapMode').addEventListener('click', () => setAuthMode(authMode === 'join' ? 'signin' : 'join'));
$('forgot').addEventListener('click', async () => {
  const email = $('email').value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) { $('sMsg').textContent = 'Type your email above first.'; return; }
  $('sMsg').textContent = 'Sending…';
  try { await api.resetPassword(email); $('sMsg').textContent = 'Check your email for a link to choose a new password.'; }
  catch (err) { $('sMsg').textContent = "Couldn't send the email. " + (err.message ? '(' + err.message + ')' : ''); }
});
function authError(err) {
  const m = (err && err.message) || '';
  if (/already (been )?registered|already exists/i.test(m)) return 'That email already has a beaver. Tap "Already have a beaver? Sign in".';
  if (/invalid login|invalid credentials/i.test(m)) return 'Wrong email or password.';
  if (/not confirmed/i.test(m)) return 'This email still needs confirming. Check your inbox for the confirm link.';
  if (/password/i.test(m) && /(least|short|weak|characters)/i.test(m)) return 'Password needs at least 6 characters.';
  if (/rate|seconds|too many/i.test(m)) return 'Too many tries just now. Wait a minute and try again.';
  return 'Something went wrong. ' + (m ? '(' + m + ')' : 'Try again.');
}

function openOnb(start) {
  const p = myProfile();
  editing = !!p;
  if (!draft) draft = { name: p?.name || '', custom: !!p, beaver: { ...B.DEFAULT, ...(p?.beaver || {}) } };
  $('bName').value = draft.name; $('bMsg').textContent = '';
  $('bSave').textContent = editing ? 'Save my beaver' : 'Enter the dam';
  $('acctBox').hidden = !editing; $('acctEmail').textContent = api.email() || 'your account';
  if (!$('onb').open) $('onb').showModal();
  goStep(start);
}
function goStep(n) {
  if (n > 1 && !me) n = 1;
  step = n;
  document.querySelectorAll('#onb [data-step]').forEach((sec) => { sec.hidden = +sec.dataset.step !== n; });
  [...$('steps').children].forEach((li, i) => { li.className = (i + 1 <= n ? 'on' : '') + (editing && i === 0 ? ' off' : ''); });
  if (n === 1) {
    $('o1Beaver').innerHTML = B.svg({ ...B.DEFAULT, hat: 'none', hold: 'none', face: 'happy' }, { view: 'full' });
  }
  if (n === 2) {
    $('types').innerHTML = ['girl', 'boy'].map((t) => {
      const look = draft.custom && draft.beaver.type === t ? draft.beaver : { ...draft.beaver, ...TYPE_START[t] };
      return `<button type="button" data-type="${t}" aria-pressed="${draft.beaver.type === t}">${B.svg(look, { view: 'full' })}${t === 'girl' ? 'Girl' : 'Boy'}</button>`;
    }).join('');
  }
  if (n === 3) drawBuilder();
  if (n === 4) { $('bFinal').innerHTML = B.svg(draft.beaver, { view: 'full' }); setTimeout(() => $('bName').focus(), 50); }
}
function drawBuilder() {
  $('bPreview').innerHTML = B.svg(draft.beaver, { view: 'full' });
  $('bOpts').innerHTML = Object.keys(LABELS).map((k) => {
    const opts = B.OPTIONS[k];
    const swatch = k === 'fur' || k === 'sweater';
    return `<fieldset><legend>${LABELS[k]}</legend><div class="opts">${Object.entries(opts).map(([v, label]) =>
      `<button type="button" class="${swatch ? 'sw' : 'chip'}" data-k="${k}" data-v="${v}" aria-pressed="${draft.beaver[k] === v}" ${swatch ? `style="--c:${label}" aria-label="${v}" title="${v}"` : ''}>${swatch ? '' : esc(label)}</button>`).join('')}</div></fieldset>`;
  }).join('');
}
async function afterSignIn() {
  me = api.userId();
  await refresh({ profiles: 1 });
  if (!me) return;
  if (myProfile()) { if ($('onb').open && step === 1) $('onb').close(); }
  else openOnb(Math.max(step, 2));
}

/* ---------- events ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button,[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'signin' || act === 'join') { setAuthMode(act); openOnb(1); setTimeout(() => $('email').focus(), 50); }
  if (act === 'signout') { await api.signOut(); me = null; render(); }
  if (act === 'edit') openOnb(3);
  if (act === 'build') openOnb(2);
  if (b.dataset.go) goStep(+b.dataset.go);
  if (b.dataset.type) {
    const t = b.dataset.type;
    if (!(draft.custom && draft.beaver.type === t)) Object.assign(draft.beaver, TYPE_START[t]);
    goStep(3);
  }
  if (act === 'wrong') { forcedGame = null; $('fPick').hidden = false; $('fPick').innerHTML = sortedGames().map((x) => `<button type="button" data-pick="${esc(x.id)}">${esc(x.name)}</button>`).join(''); $('fTypeRow').hidden = false; $('fRead').textContent = 'Pick the game, and type the score if it read it wrong:'; }
  if (act === 'demo-reset') api.resetDemo?.();
  if (b.dataset.pick) { forcedGame = b.dataset.pick; renderReading(); }
  if (b.dataset.g) { sel = b.dataset.g; render(); }
  if (b.dataset.k) { draft.beaver[b.dataset.k] = b.dataset.v; draft.custom = true; drawBuilder(); }
  if (b.dataset.del) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to remove'; return; }
    try { await api.deleteScore(b.dataset.del); await refresh({ scores: 1 }); } catch (err) { alertMsg('fMsg', "Couldn't remove that entry."); }
  }
  if (b.dataset.rm) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again: deletes its scores too'; return; }
    try { await api.deleteGame(b.dataset.rm); await refresh({ games: 1, scores: 1 }); } catch (err) { alertMsg('gMsg', "Couldn't delete."); }
  }
  if (b.dataset.kick) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again: removes their scores'; return; }
    try { await api.deletePlayer(b.dataset.kick); await refresh({ profiles: 1, scores: 1 }); } catch (err) { alertMsg('gMsg', "Couldn't remove that player."); }
  }
  if (b.dataset.edit) {
    const g = gById(b.dataset.edit), row = b.closest('.gcard');
    row.innerHTML = `<input id="en" value="${esc(g.name)}" aria-label="Game name"><select id="ek" aria-label="Ranking">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${g.kind === k ? ' selected' : ''}>${v.word}</option>`).join('')}</select><input id="eu" value="${esc(g.url || '')}" placeholder="https://" aria-label="Link"><button data-save="${esc(g.id)}">Save</button>`;
    $('en').focus();
  }
  if (b.dataset.save) {
    const name = $('en').value.trim().slice(0, 40), url = $('eu').value.trim();
    if (name) try { await api.updateGame({ id: b.dataset.save, name, kind: $('ek').value, url: isHttps(url) ? url.slice(0, 200) : '' }); } catch (err) { alertMsg('gMsg', "Couldn't save."); }
    await refresh({ games: 1 });
  }
});
const alertMsg = (id, t) => { $(id).textContent = t; };

$('prev').addEventListener('click', () => { const d = parseKey(day); d.setDate(d.getDate() - 1); day = dkey(d); render(); });
$('next').addEventListener('click', () => { const d = parseKey(day); d.setDate(d.getDate() + 1); day = dkey(d); if (day > todayKey()) day = todayKey(); render(); });
const shiftM = (n) => { const d = parseKey(month + '-01'); d.setMonth(d.getMonth() + n); month = dkey(d).slice(0, 7); render(); };
$('mPrev').addEventListener('click', () => shiftM(-1));
$('mNext').addEventListener('click', () => shiftM(1));
$('mAll').addEventListener('click', () => { month = month === 'all' ? todayKey().slice(0, 7) : 'all'; render(); });

$('fRaw').addEventListener('input', () => { forcedGame = null; $('fType').value = ''; $('fMsg').textContent = ''; renderReading(); });
$('fType').addEventListener('input', renderReading);

$('pPost').addEventListener('submit', async (e) => {
  e.preventDefault(); if (busy) return;
  const { text, g, v } = reading(); if (!g) return;
  const typed = $('fType').value.trim();
  const val = typed ? parseTyped(g, typed) : v;
  if (!Number.isFinite(val) || val < 0) return;
  busy = true; $('fGo').disabled = true; $('fMsg').textContent = 'Saving…';
  try {
    await api.addScore({ game: g.id, date: todayKey(), score: val, raw: text.trim().slice(0, 600) });
    $('fRaw').value = ''; $('fType').value = ''; forcedGame = null;
    $('fMsg').textContent = `Locked in: ${g.name}, ${fmt(g, val)}.`;
    day = todayKey(); sel = g.id;
    await refresh({ scores: 1 });
  } catch (err) {
    $('fMsg').textContent = err.message === 'already' ? `You've already posted ${g.name} today.` : "Couldn't save. Check your connection and try again.";
  }
  busy = false; render();
});

$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('email').value.trim(), pw = $('pw').value;
  if (authMode !== 'newpw' && !/^\S+@\S+\.\S+$/.test(email)) { $('sMsg').textContent = 'Enter your email address.'; return; }
  if (pw.length < 6) { $('sMsg').textContent = 'Password needs at least 6 characters.'; return; }
  $('sMsg').textContent = authMode === 'join' ? 'Creating your account…' : 'One sec…';
  try {
    if (authMode === 'join') {
      const r = await api.signUp(email, pw);
      if (r.needsConfirm) { $('sMsg').textContent = 'Almost there: check your email and tap the confirm link, then sign in.'; return; }
    } else if (authMode === 'signin') await api.signIn(email, pw);
    else { await api.setPassword(pw); $('pw').value = ''; $('sMsg').textContent = 'Password saved.'; setTimeout(() => $('onb').open && $('onb').close(), 900); return; }
    $('pw').value = '';
    if (authMode !== 'newpw') $('sMsg').textContent = '';
    await afterSignIn();
  } catch (err) { $('sMsg').textContent = authError(err); }
});

$('onb').addEventListener('close', () => { draft = null; render(); });
$('oClose').addEventListener('click', () => $('onb').close());
$('bRandom').addEventListener('click', () => { draft.beaver = { ...B.random(), type: draft.beaver.type }; draft.custom = true; drawBuilder(); });
$('bName').addEventListener('input', () => { if (draft) draft.name = $('bName').value; });
$('bForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('bName').value.trim().slice(0, 24);
  if (!name) { $('bMsg').textContent = 'Give your beaver a name.'; return; }
  $('bMsg').textContent = 'Saving…';
  try { await api.saveProfile({ name, beaver: draft.beaver }); await refresh({ profiles: 1 }); $('onb').close(); }
  catch (err) { $('bMsg').textContent = (err.code === '23505' || /profiles_name_unique|duplicate key/i.test(err.message || '')) ? 'Another beaver already has that name.' : "Couldn't save your beaver. " + (err.message ? '(' + err.message + ')' : 'Try again.'); }
});

$('addg').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('gName').value.trim().slice(0, 40), url = $('gUrl').value.trim();
  if (!name) { $('gMsg').textContent = 'Give the game a name.'; return; }
  if (games.some((g) => g.name.toLowerCase() === name.toLowerCase())) { $('gMsg').textContent = 'That game is already on the list.'; return; }
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'g' + Date.now();
  try {
    await api.addGame({ id, name, kind: 'points', url: isHttps(url) ? url.slice(0, 200) : '', sort: games.length });
    $('gName').value = ''; $('gUrl').value = ''; $('gMsg').textContent = name + ' added.'; sel = id;
    await refresh({ games: 1 });
  } catch (err) { $('gMsg').textContent = "Couldn't add the game."; }
});

/* ---------- data ---------- */
async function refresh(what) {
  try {
    const r = await api.load(what);
    if (r.profiles) profiles = r.profiles;
    // Daily Tens is always "most right wins", even if the database still says otherwise.
    if (r.games) games = r.games.map((g) => (isTens(g) ? { ...g, kind: 'points' } : g));
    if (r.scores) scores = r.scores;
    render();
  } catch (err) { $('liveTx').textContent = "Couldn't load. Retrying…"; setTimeout(() => refresh(what), 5000); }
}
let lastToday = todayKey();
setInterval(() => { const t = todayKey(); if (t !== lastToday) { if (day === lastToday) day = t; lastToday = t; render(); } }, 30000);

if (api.mode === 'demo') $('demo').hidden = false;
render();
api.init(async (what) => {
  if (what === 'recovery') { setAuthMode('newpw'); openOnb(1); return; }
  if (what.startsWith('status:')) {
    const ok = what === 'status:SUBSCRIBED';
    $('live').classList.toggle('on', ok); $('liveTx').textContent = ok ? 'Live' : 'Reconnecting…';
    return;
  }
  if (what === 'auth') { await afterSignIn(); return; }
  await refresh({ [what]: 1 });
}).then(async () => {
  me = api.userId();
  await refresh({ profiles: 1, games: 1, scores: 1 });
  if (me && !myProfile()) openOnb(2);
});
}
