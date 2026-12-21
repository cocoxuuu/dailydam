// Rankings: today's podium per game, monthly and all-time wins, for friends or everyone.
// Shared data, sign-in and friends live in dam.js (window.Dam).
const D = window.Dam, api = D.api, B = D.B, S = D.S;
const { $, esc, dkey, parseKey, todayKey, isTens, KINDS, ARCADE, isHttps, fmt, gById, sortedGames, gIcon, playUrl, kindWord, playLink } = D;

let period = 'day', day = todayKey(), month = todayKey().slice(0, 7), sel = null, busy = false, forcedGame = null;
const initial = location.hash.slice(1);
if (initial === 'month' || initial === 'all') period = initial;
else if (initial && initial !== 'post') sel = initial;

const me = () => S.me;
const nm = (id) => (id === S.me ? 'You' : D.profile(id)?.name || 'Former player');
const head = (id) => D.head(id);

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
  const hits = S.games.map((g) => ({ g, len: Math.max(0, ...aliases(g).filter((x) => f.includes(x)).map((x) => x.length)) })).filter((h) => h.len);
  return hits.sort((a, b) => b.len - a.len)[0]?.g || null;
}
const GOOD = /🏆|✅|🟩|✔️|✔|☑️|💚/gu;
const MARK = /🏆|✅|❌|❎|✖|🟩|🟥|🟨|🟧|🟦|🟪|🟫|⬛|⬜|✔️|✔|☑️|✖️|💚|🔴|🟢|🟡/gu;
function readScore(g, text) {
  let t = ' ' + text.replace(/https?:\/\/\S+/g, ' ').replace(/\b[\w-]+\.(?:com|io|movie|org|net|app|games?)\b\S*/gi, ' ')
    .replace(/(?:#|no\.?|puzzle|day)\s*\d[\d,]*/gi, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ') + ' ';
  for (const x of S.games) t = t.split(new RegExp(x.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')).join(' ');
  t = t.replace(/daily\s*(?:10s|tens)/gi, ' ').replace(/(\d)[,\u202f](\d{3})(?!\d)/g, '$1$2');
  const hi = KINDS[g.kind]?.hi !== false;
  // Daily Tens: every 🏆 is one right answer, every ❌ a miss.
  if (isTens(g) && /🏆/u.test(t)) return (t.match(/🏆/gu) || []).length;
  // Connect the Logs: "2 mistakes", or X when you ran out.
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
function renderControls() {
  document.querySelectorAll('#period [data-period]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.period === period));
  const mode = D.scopeName(), signedUp = S.me && D.myProfile();
  document.querySelectorAll('#scope [data-scope]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scope === mode));
  const w = D.circle();
  const note = $('scopeNote');
  if (!signedUp) { note.hidden = false; note.innerHTML = 'Showing everyone. <button type="button" class="link" data-act="join">Join</button> to see just you and your friends.'; }
  else if (w && w.size <= 1) { note.hidden = false; note.innerHTML = 'Just you so far. <button type="button" class="solid sm" data-act="friends">Add friends</button>'; }
  else note.hidden = true;
  $('scope').hidden = !signedUp;
  $('vDay').hidden = period !== 'day'; $('vMonth').hidden = period === 'day';
}

const LOGS = { 1: 4, 2: 3, 3: 2 };
const EMPTY_BEAVER = { hold: 'none', face: 'sleepy', hat: 'none' };
function renderDay() {
  const t = todayKey(), who = D.circle();
  $('dayLabel').textContent = day === t ? 'Today' : parseKey(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  $('next').disabled = day >= t;
  const list = sortedGames();
  if (sel && !gById(sel)) sel = null;
  if (!sel && list.length) sel = list[0].id;
  $('gtabs').innerHTML = list.map((g) => {
    const n = D.ranked(g.id, day, who).length;
    return `<button type="button" role="tab" data-g="${esc(g.id)}" aria-selected="${g.id === sel}">${gIcon(g)}<span>${esc(g.name)}</span><small>${n}</small></button>`;
  }).join('');
  const g = gById(sel);
  if (!g) { $('gTitle').textContent = S.loaded ? 'No games yet' : 'Loading…'; $('gPlay').hidden = true; $('gMeta').textContent = ''; $('podium').innerHTML = ''; $('rank').innerHTML = ''; $('rankNote').textContent = ''; }
  else {
    const rows = D.ranked(g.id, day, who);
    $('gTitle').textContent = g.name;
    const pu = playUrl(g); $('gPlay').hidden = !pu; if (pu) $('gPlay').href = pu;
    $('gPlay').textContent = 'Play' + (ARCADE[g.id] ? ' →' : ' ↗'); $('gPlay').target = ARCADE[g.id] ? '_self' : '_blank'; $('gPlay').rel = ARCADE[g.id] ? '' : 'noopener';
    $('gMeta').textContent = (rows.length ? rows.length + ' played · ' : '') + kindWord(g);
    const logs = (n) => `<div class="logs">${'<i></i>'.repeat(n)}</div>`;
    const slot = (r, place) => r
      ? `<div class="pslot p${place}"><div class="ptag"><span class="medal">${r.rank}</span><b>${esc(fmt(g, r.score))}</b><span>${esc(nm(r.uid))}</span></div><div class="bv">${B.svg(D.profile(r.uid)?.beaver || {}, { view: 'full', noLog: true })}</div>${logs(LOGS[place])}</div>`
      : `<div class="pslot p${place} empty"><div class="ptag"><span class="medal">${place}</span><b>open</b><span>&nbsp;</span></div><div class="bv">${B.svg(EMPTY_BEAVER, { view: 'full', noLog: true, ghost: true })}</div>${logs(LOGS[place])}</div>`;
    $('podium').innerHTML = slot(rows[1], 2) + slot(rows[0], 1) + slot(rows[2], 3);
    $('rank').innerHTML = rows.map((r) => {
      const mine = r.uid === S.me, canDel = D.isAdmin() || (mine && day === todayKey() && Date.now() - r.at < 10 * 60e3);
      return `<li class="${mine ? 'me' : ''}"><span class="n">${r.rank}</span><span class="hd">${head(r.uid)}</span><span class="nm">${esc(nm(r.uid))}</span><span class="s">${esc(fmt(g, r.score))}</span>${r.raw || canDel ? `<details><summary>Details</summary>${r.raw ? `<pre>${esc(r.raw)}</pre>` : ''}${canDel ? `<button type="button" class="link" data-del="${esc(r.id)}">${mine && !D.isAdmin() ? 'Undo (first 10 minutes)' : 'Remove entry'}</button>` : ''}</details>` : ''}</li>`;
    }).join('');
    $('rankNote').textContent = rows.length ? '' : day === t ? (who ? 'None of your friends have posted this yet today.' : 'Nobody has posted yet today. First one sets the bar.') : 'Nobody played this one that day.';
  }
  $('winTitle').textContent = day === t ? "Today's winners" : 'Winners on ' + parseKey(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  $('wins').innerHTML = list.map((x) => {
    const top = D.ranked(x.id, day, who).filter((r) => r.rank === 1);
    return top.length
      ? `<button type="button" class="win" data-g="${esc(x.id)}"><span class="hd">${head(top[0].uid)}</span><span><small>${esc(x.name)}</small><b>${esc(top.map((r) => nm(r.uid)).join(' & '))}</b><span>${esc(fmt(x, top[0].score))}</span></span></button>`
      : `<button type="button" class="win none" data-g="${esc(x.id)}"><span><small>${esc(x.name)}</small><span>No scores yet</span></span></button>`;
  }).join('') || '<p class="note">No games yet.</p>';
}

function renderMonth() {
  const all = period === 'all', cur = todayKey().slice(0, 7), who = D.circle();
  $('mTitle').textContent = all ? 'All time' : parseKey(month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  $('mPrev').hidden = all; $('mNext').hidden = all; $('mNext').disabled = month >= cur;
  const inM = S.scores.filter((x) => (all || x.date.startsWith(month)) && (!who || who.has(x.uid)));
  const w = {}, pl = {};
  for (const x of inM) pl[x.uid] = (pl[x.uid] || 0) + 1;
  const days = [...new Set(inM.map((x) => x.date))];
  for (const g of S.games) for (const d of days) for (const r of D.ranked(g.id, d, who)) if (r.rank === 1) w[r.uid] = (w[r.uid] || 0) + 1;
  const rows = Object.keys(pl).map((id) => [id, w[id] || 0]).sort((a, b) => b[1] - a[1] || pl[b[0]] - pl[a[0]]);
  const PL = ['Top beaver', 'Second', 'Third'];
  $('champs').innerHTML = rows.slice(0, 3).map(([id, n], i) => `<div class="champ c${i + 1}${id === S.me ? ' me' : ''}"><small>${PL[i]}</small><div class="bv">${B.svg(D.profile(id)?.beaver || {}, { view: 'full' })}</div><b>${esc(nm(id))}</b><span class="w">${n} ${n == 1 ? 'win' : 'wins'}</span><span class="p">${pl[id]} played</span></div>`).join('')
    || `<p class="note">${all || month === cur ? 'Wins show up here once people start posting.' : 'Nobody played that month.'}</p>`;
  $('mrest').innerHTML = rows.slice(3).map(([id, n], i) => `<li class="${id === S.me ? 'me' : ''}"><span class="n">${i + 4}</span><span class="hd">${head(id)}</span><span class="nm">${esc(nm(id))}</span><span class="s">${n} ${n == 1 ? 'win' : 'wins'} · ${pl[id]} played</span></li>`).join('');
}

function renderPanel() {
  const signedOut = !S.me, noProfile = S.me && !D.myProfile();
  $('pSignin').hidden = !signedOut; $('pBuild').hidden = !noProfile; $('pMine').hidden = signedOut || noProfile;
  if (signedOut || noProfile) return;
  const t = todayKey();
  $('todayList').innerHTML = sortedGames().map((g) => {
    const s = S.scores.find((x) => x.game === g.id && x.date === t && x.uid === S.me);
    const r = s && D.ranked(g.id, t, D.circle()).find((x) => x.uid === S.me);
    return `<li class="${s ? 'done' : ''}">${gIcon(g)}<b>${esc(g.name)}</b>${s ? `<span>${esc(fmt(g, s.score))} · #${r?.rank ?? '–'}</span>` : playLink(g) || '<span>Not yet</span>'}</li>`;
  }).join('');
  renderReading();
}

function renderReading() {
  const { text, g, v } = reading();
  const out = $('fRead'), pickRow = $('fPick'), typeRow = $('fTypeRow');
  pickRow.hidden = true; typeRow.hidden = true;
  if (!text.trim()) { out.textContent = ''; $('fGo').disabled = true; return; }
  if (!g) {
    out.textContent = 'Which game is this? Tap one:';
    pickRow.hidden = false;
    pickRow.innerHTML = sortedGames().filter((x) => !ARCADE[x.id]).map((x) => `<button type="button" class="ghost sm" data-pick="${esc(x.id)}">${esc(x.name)}</button>`).join('');
    $('fGo').disabled = true; return;
  }
  if (ARCADE[g.id] && !forcedGame) { out.innerHTML = `That looks like ${esc(g.name)}. Arcade games post by themselves when you finish them <a href="${esc(playUrl(g))}">on the home page</a>.`; $('fGo').disabled = true; return; }
  const already = S.scores.some((x) => x.game === g.id && x.date === todayKey() && x.uid === S.me);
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

function renderGames() {
  const admin = D.isAdmin(), signedUp = S.me && D.myProfile();
  $('glist').innerHTML = sortedGames().map((g) => `<div class="gcard" data-row="${esc(g.id)}">${gIcon(g)}<div class="gtx"><b>${esc(g.name)}</b><span>${ARCADE[g.id] ? 'Daily Dam arcade' : esc(kindWord(g))}</span></div><div class="row">${playLink(g)}${admin ? `<button type="button" class="ghost sm" data-edit="${esc(g.id)}">Edit</button><button type="button" class="ghost sm" data-rm="${esc(g.id)}">Delete</button>` : ''}</div></div>`).join('') || '<p class="note">No games yet.</p>';
  $('addg').hidden = !signedUp;
  $('players').hidden = !admin;
  if (admin) $('plist').innerHTML = S.profiles.filter((p) => p.id !== S.me).map((p) => `<div class="gcard"><span class="hd">${head(p.id)}</span><div class="gtx"><b>${esc(p.name)}</b></div><button type="button" class="ghost sm" data-kick="${esc(p.id)}">Remove player</button></div>`).join('') || '<p class="note">No other players yet.</p>';
}

function render() {
  renderControls();
  if (period === 'day') renderDay(); else renderMonth();
  renderPanel(); renderGames();
  scene.setBeaver(D.myProfile()?.beaver || null);
}

/* ---------- events ---------- */
const alertMsg = (id, t) => { $(id).textContent = t; };
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.period) { period = b.dataset.period; if (period === 'month') month = todayKey().slice(0, 7); history.replaceState(null, '', period === 'day' ? location.pathname : '#' + period); render(); }
  if (b.dataset.scope && b.closest('#scope')) D.setScope(b.dataset.scope);
  if (b.dataset.g) { sel = b.dataset.g; history.replaceState(null, '', '#' + sel); render(); if (b.classList.contains('win')) $('vDay').scrollIntoView({ behavior: 'smooth' }); }
  if (b.dataset.act === 'wrong') { forcedGame = null; $('fPick').hidden = false; $('fPick').innerHTML = sortedGames().filter((x) => !ARCADE[x.id]).map((x) => `<button type="button" class="ghost sm" data-pick="${esc(x.id)}">${esc(x.name)}</button>`).join(''); $('fTypeRow').hidden = false; $('fRead').textContent = 'Pick the game, and type the score if it read it wrong:'; }
  if (b.dataset.pick) { forcedGame = b.dataset.pick; renderReading(); }
  if (b.dataset.del) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to remove'; return; }
    try { await api.deleteScore(b.dataset.del); await D.refresh({ scores: true }); } catch (err) { D.toast("Couldn't remove that entry."); }
  }
  if (b.dataset.rm) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again: deletes its scores too'; return; }
    try { await api.deleteGame(b.dataset.rm); await D.refresh({ games: true, scores: true }); } catch (err) { alertMsg('gMsg', "Couldn't delete."); }
  }
  if (b.dataset.kick) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again: removes their scores'; return; }
    try { await api.deletePlayer(b.dataset.kick); await D.refresh({ profiles: true, scores: true }); } catch (err) { D.toast("Couldn't remove that player."); }
  }
  if (b.dataset.edit) {
    const g = gById(b.dataset.edit), row = b.closest('.gcard');
    row.innerHTML = `<input id="en" value="${esc(g.name)}" aria-label="Game name"><select id="ek" aria-label="Ranking">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${g.kind === k ? ' selected' : ''}>${v.word}</option>`).join('')}</select><input id="eu" value="${esc(g.url || '')}" placeholder="https://" aria-label="Link"><button type="button" class="solid sm" data-save="${esc(g.id)}">Save</button>`;
    $('en').focus();
  }
  if (b.dataset.save) {
    const name = $('en').value.trim().slice(0, 40), url = $('eu').value.trim();
    if (name) try { await api.updateGame({ id: b.dataset.save, name, kind: $('ek').value, url: isHttps(url) ? url.slice(0, 200) : '' }); } catch (err) { alertMsg('gMsg', "Couldn't save."); }
    await D.refresh({ games: true });
  }
});
$('prev').addEventListener('click', () => { const d = parseKey(day); d.setDate(d.getDate() - 1); day = dkey(d); render(); });
$('next').addEventListener('click', () => { const d = parseKey(day); d.setDate(d.getDate() + 1); day = dkey(d); if (day > todayKey()) day = todayKey(); render(); });
const shiftM = (n) => { const d = parseKey(month + '-01'); d.setMonth(d.getMonth() + n); month = dkey(d).slice(0, 7); render(); };
$('mPrev').addEventListener('click', () => shiftM(-1));
$('mNext').addEventListener('click', () => shiftM(1));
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
    day = todayKey(); sel = g.id; period = 'day';
    await D.refresh({ scores: true });
  } catch (err) {
    $('fMsg').textContent = err.message === 'already' ? `You've already posted ${g.name} today.` : "Couldn't save. Check your connection and try again.";
  }
  busy = false; render();
});

$('addg').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('gName').value.trim().slice(0, 40), url = $('gUrl').value.trim();
  if (!name) { $('gMsg').textContent = 'Give the game a name.'; return; }
  if (S.games.some((g) => g.name.toLowerCase() === name.toLowerCase())) { $('gMsg').textContent = 'That game is already on the list.'; return; }
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'g' + Date.now();
  try {
    await api.addGame({ id, name, kind: 'points', url: isHttps(url) ? url.slice(0, 200) : '', sort: S.games.length });
    $('gName').value = ''; $('gUrl').value = ''; $('gMsg').textContent = name + ' added.'; sel = id;
    await D.refresh({ games: true });
  } catch (err) { $('gMsg').textContent = "Couldn't add the game."; }
});

let lastToday = todayKey();
setInterval(() => { const t = todayKey(); if (t !== lastToday) { if (day === lastToday) day = t; lastToday = t; render(); } }, 30000);

const scene = window.Scene.start($('scene'));
D.on((what) => {
  if (what.status) { $('liveTx').textContent = S.live === 'SUBSCRIBED' ? '● Live: scores update as friends post' : 'Reconnecting…'; return; }
  render();
});
render();
D.ready.then(() => { render(); if (initial === 'post') $('post').scrollIntoView(); });
