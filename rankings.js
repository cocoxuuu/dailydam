// Rankings: today's podium per game, monthly and all-time wins, for friends or everyone.
// Shared data, sign-in and friends live in dam.js (window.Dam).
const D = window.Dam, api = D.api, B = D.B, S = D.S;
const { $, esc, dkey, parseKey, todayKey, fmt, gById, sortedGames, gIcon, playUrl, kindWord, playLink } = D;

let period = 'day', day = todayKey(), month = todayKey().slice(0, 7), sel = null;
const initial = location.hash.slice(1);
if (initial === 'month' || initial === 'all') period = initial;
else if (initial) sel = initial;

const me = () => S.me;
const nm = (id) => (id === S.me ? 'You' : D.profile(id)?.name || 'Former player');
const head = (id) => D.head(id);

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
    $('gPlay').hidden = false; $('gPlay').href = playUrl(g); $('gPlay').textContent = 'Play →';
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
    return `<li class="${s ? 'done' : ''}">${gIcon(g)}<b>${esc(g.name)}</b>${s ? `<span>${esc(fmt(g, s.score))} · #${r?.rank ?? '–'}</span>` : playLink(g)}</li>`;
  }).join('');
}

function renderPlayers() {
  const admin = D.isAdmin();
  $('players').hidden = !admin;
  if (admin) $('plist').innerHTML = S.profiles.filter((p) => p.id !== S.me).map((p) => `<div class="gcard"><span class="hd">${head(p.id)}</span><div class="gtx"><b>${esc(p.name)}</b></div><button type="button" class="ghost sm" data-kick="${esc(p.id)}">Remove player</button></div>`).join('') || '<p class="note">No other players yet.</p>';
}

function render() {
  renderControls();
  if (period === 'day') renderDay(); else renderMonth();
  renderPanel(); renderPlayers();
  scene.setBeaver(D.myProfile()?.beaver || null);
}

/* ---------- events ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.period) { period = b.dataset.period; if (period === 'month') month = todayKey().slice(0, 7); history.replaceState(null, '', period === 'day' ? location.pathname : '#' + period); render(); }
  if (b.dataset.scope && b.closest('#scope')) D.setScope(b.dataset.scope);
  if (b.dataset.g) { sel = b.dataset.g; history.replaceState(null, '', '#' + sel); render(); if (b.classList.contains('win')) $('vDay').scrollIntoView({ behavior: 'smooth' }); }
  if (b.dataset.del) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to remove'; return; }
    try { await api.deleteScore(b.dataset.del); await D.refresh({ scores: true }); } catch (err) { D.toast("Couldn't remove that entry."); }
  }
  if (b.dataset.kick) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again: removes their scores'; return; }
    try { await api.deletePlayer(b.dataset.kick); await D.refresh({ profiles: true, scores: true }); } catch (err) { D.toast("Couldn't remove that player."); }
  }
});
$('prev').addEventListener('click', () => { const d = parseKey(day); d.setDate(d.getDate() - 1); day = dkey(d); render(); });
$('next').addEventListener('click', () => { const d = parseKey(day); d.setDate(d.getDate() + 1); day = dkey(d); if (day > todayKey()) day = todayKey(); render(); });
const shiftM = (n) => { const d = parseKey(month + '-01'); d.setMonth(d.getMonth() + n); month = dkey(d).slice(0, 7); render(); };
$('mPrev').addEventListener('click', () => shiftM(-1));
$('mNext').addEventListener('click', () => shiftM(1));
let lastToday = todayKey();
setInterval(() => { const t = todayKey(); if (t !== lastToday) { if (day === lastToday) day = t; lastToday = t; render(); } }, 30000);

const scene = window.Scene.start($('scene'));
D.on((what) => {
  if (what.status) { $('liveTx').textContent = S.live === 'SUBSCRIBED' ? '● Live: scores update as friends post' : 'Reconnecting…'; return; }
  render();
});
render();
D.ready.then(render);
