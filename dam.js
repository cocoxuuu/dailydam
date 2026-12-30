// Shared by every page: the data (Supabase or the demo), the top bar, signing in,
// the beaver builder, friends and invite links. Pages read Dam.S and listen with Dam.on().
(function () {
  const api = window.DamApi, B = window.Beaver;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dkey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayKey = () => dkey(new Date());
  const page = document.body.dataset.page || '';

  /* ---------- games and scores ---------- */
  const KINDS = { points: { hi: true, word: 'Highest score wins' }, tries: { hi: false, word: 'Fewest guesses wins' }, time: { hi: false, word: 'Fastest time wins' } };
  const isHttps = (u) => /^https:\/\//.test(u || '');
  // Daily Dam's five games, played right on the home page. Any other game still in the database is ignored.
  const ARCADE = { 'dam-word': { max: 6, word: 'Fewest guesses wins' }, 'branch-out': { word: 'Fewest mistakes wins' }, reel: { max: 8, word: 'Fewest guesses wins' }, 'top-5': { word: 'Most answers wins' }, 'rare-wood': { word: 'Most points wins' } };
  const playUrl = (g) => 'index.html#' + g.id;
  const kindWord = (g) => ARCADE[g.id]?.word || KINDS[g.kind]?.word || '';
  const playLink = (g, text) => `<a href="${esc(playUrl(g))}">${text || 'Play →'}</a>`;
  const LOGOS = { 'dam-word': ['logos/dam-word.png', '#10252d'], 'branch-out': ['logos/branch-out.png', '#10252d'], reel: ['logos/reel.png', '#10252d'], 'top-5': ['logos/top-5.png', '#10252d'], 'rare-wood': ['logos/rare-wood.png', '#10252d'] };
  const gIcon = (g) => LOGOS[g.id] ? `<img class="logo-img" src="${LOGOS[g.id][0]}" style="background:${LOGOS[g.id][1]}" alt="">` : `<span class="ic" aria-hidden="true">${esc(g.name.charAt(0))}</span>`;
  const fmt = (g, v) => {
    if (!g) return String(v);
    if (g.id === 'branch-out') return v >= 4 ? 'out of mistakes' : v + (v == 1 ? ' mistake' : ' mistakes');
    if (g.id === 'top-5') return v + ' of 5';
    if (g.id === 'rare-wood') return v + ' pts';
    if (ARCADE[g.id]?.max) return v > ARCADE[g.id].max ? 'X/' + ARCADE[g.id].max : v + '/' + ARCADE[g.id].max;
    if (g.kind === 'time') return Math.floor(v / 60) + ':' + pad(Math.round(v % 60));
    if (g.kind === 'tries') return v + (v == 1 ? ' guess' : ' guesses');
    return Number(v).toLocaleString();
  };
  const gById = (id) => S.games.find((g) => g.id === id);
  const sortedGames = () => [...S.games].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name));
  // Scores for one game on one day, best first, with ties sharing a rank. `who` limits it to some players.
  function ranked(gid, dk, who) {
    const g = gById(gid); if (!g) return [];
    const hi = KINDS[g.kind]?.hi !== false;
    const rows = S.scores.filter((s) => s.game === gid && s.date === dk && (!who || who.has(s.uid))).map((s) => ({ ...s }))
      .sort((a, b) => (hi ? b.score - a.score : a.score - b.score) || a.at - b.at);
    let r = 0, prev = null;
    rows.forEach((s, i) => { if (s.score !== prev) { r = i + 1; prev = s.score; } s.rank = r; });
    return rows;
  }
  // "Friends" means you plus everyone you're friends with. null means everyone.
  let scope = null;
  try { scope = localStorage.getItem('dd-scope'); } catch (e) {}
  function circle() {
    const f = friendIds();
    if (!S.me || !myProfile() || scope === 'all' || (scope !== 'friends' && !f.size)) return null;
    f.add(S.me); return f;
  }
  const scopeName = () => (circle() ? 'friends' : 'all');
  function setScope(v) { scope = v; try { localStorage.setItem('dd-scope', v); } catch (e) {} emit({ scope: true }); }

  const S = { me: null, profiles: [], games: [], scores: [], friends: [], wardrobe: [], loaded: false, live: '' };

  /* ---------- logs: earned by playing, spent in the Dressing Room ---------- */
  // Each finished game: 1 log, +1 for a solid result, +1 more for a great one (3 at most).
  // Best score of the day in a game, once the day is over and 2+ beavers played it: +3 more.
  // Every new beaver also starts with a welcome gift.
  const WELCOME = 5, CROWN = 3;
  function logsFor(game, v) {
    if (game === 'dam-word') return v > 6 ? 1 : v <= 3 ? 3 : 2;
    if (game === 'branch-out') return v >= 4 ? 1 : v === 0 ? 3 : 2;
    if (game === 'reel') return v > 8 ? 1 : v <= 3 ? 3 : 2;
    if (game === 'top-5') return v >= 5 ? 3 : v >= 3 ? 2 : 1;
    if (game === 'rare-wood') return v >= 300 ? 3 : v >= 150 ? 2 : 1;
    return 1;
  }
  const logWhy = (game, v) => {
    const n = logsFor(game, v);
    return n === 3 ? 'great result' : n === 2 ? (game === 'top-5' ? '3 or more found' : game === 'rare-wood' ? '150 points or more' : 'solved') : 'played';
  };
  // Who had the best score, per game per finished day, among everyone.
  function crowns() {
    const out = []; const t = todayKey();
    const days = [...new Set(S.scores.map((x) => x.date))].filter((d) => d < t);
    for (const g of S.games) for (const d of days) {
      const r = ranked(g.id, d); if (r.length < 2) continue;
      r.filter((x) => x.rank === 1).forEach((x) => out.push({ uid: x.uid, game: g.id, date: d }));
    }
    return out;
  }
  // Everything a player has earned, newest first: [{date, game, logs, why}].
  function earnings(uid = S.me) {
    if (!uid || !profile(uid)) return [];
    const list = S.scores.filter((x) => x.uid === uid).map((x) => ({ date: x.date, game: x.game, logs: logsFor(x.game, x.score), why: logWhy(x.game, x.score) }));
    crowns().filter((c) => c.uid === uid).forEach((c) => list.push({ date: c.date, game: c.game, logs: CROWN, why: 'best of the day ♛' }));
    return list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  const earned = (uid = S.me) => (uid && profile(uid) ? WELCOME + earnings(uid).reduce((n, e) => n + e.logs, 0) : 0);
  const spent = () => S.wardrobe.reduce((n, w) => n + (w.price || 0), 0);
  const logs = () => Math.max(0, earned() - spent());

  // The shop. Fur, face and girl/boy are always free; everything else is bought with logs.
  const SHOP = {
    sweater: { blue: 3, cream: 3, butter: 3, red: 3 },
    outfit: { hoodie: 6, overalls: 6, hawaiian: 8, dress: 10, puffer: 10, varsity: 12, leather: 14, tuxedo: 18 },
    hat: { bow: 4, clip: 4, flower: 5, beanie: 6, cap: 6, partyhat: 6, beret: 7, flowercrown: 8, headphones: 8, cowboy: 10, tophat: 14, tiara: 15, halo: 20, crown: 25 },
    glasses: { round: 5, shades: 6, aviator: 8, heart: 8, three: 8, star: 10 },
    hold: { mug: 4, controller: 5, trophy: 15 },
    backdrop: { cozy: 8, beach: 10, sakura: 12, snow: 12, night: 15, aurora: 20, neon: 20 },
    decor: { plant: 5, lamp: 6, guitar: 8, armchair: 10, bookshelf: 10, tree: 12, fishtank: 14, arcade: 20 },
  };
  // Old patterns are no longer sold; beavers who have one keep it.
  const NAKED = { sweater: 'none', outfit: 'none', hat: 'none', glasses: 'none', hold: 'none', backdrop: 'sunset', decor: 'none' };
  const price = (k, v) => SHOP[k]?.[v] || 0;
  const owns = (k, v) => !price(k, v) || S.wardrobe.some((w) => w.item === k + ':' + v);
  // Strip anything not owned, e.g. before saving a beaver.
  const wearable = (look) => { const out = { ...look }; for (const k in NAKED) if (!owns(k, out[k])) out[k] = NAKED[k]; return out; };
  const subs = [];
  const emit = (what) => subs.forEach((f) => { try { f(what); } catch (e) { console.error(e); } });

  const profile = (id) => S.profiles.find((p) => p.id === id);
  const myProfile = () => (S.me ? profile(S.me) : null);
  const name = (id) => profile(id)?.name || 'A beaver';
  const head = (id) => B.svg(profile(id)?.beaver || {}, { view: 'head' });
  const isAdmin = () => !!myProfile()?.admin;
  const other = (f) => (f.from === S.me ? f.to : f.from);
  const friendIds = () => new Set(S.friends.filter((f) => f.status === 'accepted').map(other));
  const incoming = () => S.friends.filter((f) => f.status === 'pending' && f.to === S.me).map((f) => f.from);
  const sentTo = () => S.friends.filter((f) => f.status === 'pending' && f.from === S.me).map((f) => f.to);
  function friendState(id) {
    const f = S.friends.find((x) => other(x) === id && (x.from === S.me || x.to === S.me));
    if (!f) return null;
    return f.status === 'accepted' ? 'friend' : f.from === S.me ? 'sent' : 'incoming';
  }

  async function refresh(what = { profiles: true, games: true, scores: true, friends: true, wardrobe: true }) {
    try {
      const r = await api.load(what);
      S.me = api.userId();
      if (r.profiles) S.profiles = r.profiles;
      if (r.games) S.games = r.games.filter((g) => ARCADE[g.id]);
      if (r.scores) S.scores = r.scores.filter((x) => ARCADE[x.game]);
      if (r.friends) S.friends = r.friends;
      if (r.wardrobe !== undefined) { S.wardrobeReady = r.wardrobe !== null; S.wardrobe = r.wardrobe || []; }
      S.loaded = true; S.error = false;
    } catch (e) {
      console.warn('Daily Dam is not reachable', e);
      S.error = true; setTimeout(() => refresh(what), 5000);
    }
    renderBar(); renderDrawer();
    await keepOutfits();
    await useInvite();
    emit(what);
  }

  /* ---------- top bar ---------- */
  // The logo is the house beaver's face; the speaker turns sound effects on and off.
  const LOGO = B.svg(B.DEFAULT, { view: 'head' });
  const LOGICON = '<svg class="logic" viewBox="0 0 12 7" shape-rendering="crispEdges" aria-hidden="true"><path fill="#4a2a12" d="M1 0h8v1H1zM0 1h1v5H0zM1 6h8v1H1zM9 1h1v1H9zM9 5h1v1H9z"/><path fill="#a86a35" d="M1 1h8v1H1z"/><path fill="#8b5328" d="M1 2h8v4H1z"/><path fill="#5c3a1e" d="M3 4h3v1H3z"/><path fill="#4a2a12" d="M10 1h1v1h-1zM11 2h1v3h-1zM10 5h1v1h-1z"/><path fill="#d9a066" d="M9 2h2v3H9z"/><path fill="#b98245" d="M10 3h1v1h-1z"/></svg>';
  const SPK = (x) => `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 6h3l4-3v10l-4-3H2z"/>${x}</svg>`;
  const SPK_ON = SPK('<path fill="currentColor" d="M11 6h1v4h-1zM13 4h1v8h-1z"/>');
  const SPK_OFF = SPK('<path fill="currentColor" d="M11 6h1v1h-1zM12 7h1v1h-1zM13 8h1v1h-1zM13 6h1v1h-1zM11 8h1v1h-1z"/>');
  function renderBar() {
    const bar = $('topbar'); if (!bar) return;
    const p = myProfile(), req = S.me ? incoming().length : 0;
    const link = (href, id, text) => `<a href="${href}" class="${page === id ? 'on' : ''}"${page === id ? ' aria-current="page"' : ''}>${text}</a>`;
    bar.innerHTML = `<a class="tlogo" href="index.html" aria-label="Daily Dam home">${LOGO}</a><div class="tl">${link('index.html', 'arcade', 'Arcade')}${link('rankings.html', 'rankings', 'Rankings')}${link('dressing.html', 'me', `Me${req ? `<span class="badge" aria-label="${req} friend ${req === 1 ? 'request' : 'requests'}">${req}</span>` : ''}`)}</div>
      <div class="tr">${window.Sfx ? `<button type="button" class="mute" data-act="mute" aria-pressed="${!Sfx.isMuted()}" aria-label="Sound effects" title="Sound ${Sfx.isMuted() ? 'off' : 'on'}">${Sfx.isMuted() ? SPK_OFF : SPK_ON}</button>` : ''}${!S.me ? `<button type="button" data-act="signin">Sign in</button><button type="button" class="solid" data-act="join">Join</button>`
        : p ? `<a class="logchip" href="dressing.html" title="Your logs: spend them in the Dressing Room">${LOGICON}<b>${logs()}</b><span class="sr"> logs</span></a><a class="mechip" href="dressing.html" aria-label="Me: ${esc(p.name)}"><span class="hd">${head(S.me)}</span><span class="nm">${esc(p.name)}</span></a>`
        : `<button type="button" class="solid" data-act="build">Finish my beaver</button>`}</div>`;
  }

  /* ---------- dialogs ---------- */
  document.body.insertAdjacentHTML('beforeend', `
<p class="demo" id="demoBar" hidden>Demo mode: saved only in this browser, with sample beavers. <button type="button" data-act="demo-reset">Reset demo</button></p>
<div class="invitebar" id="inviteBar" hidden></div>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<dialog id="onb" class="dlg" aria-labelledby="oTitle">
 <div class="onb">
  <div class="otop">
   <ol class="steps" id="steps"><li>Sign in</li><li>Girl or boy</li><li>Fur &amp; face</li><li>Name</li></ol>
   <button type="button" class="oclose" id="oClose" aria-label="Close">×</button>
  </div>
  <section data-step="1">
   <div class="ohero"><div class="obeav" id="o1Beaver"></div>
    <div><h2 id="oTitle">Join the dam</h2><p class="lede" id="oLede"></p>
     <form id="authForm">
      <div id="emailRow"><label for="email">Email</label>
      <input id="email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com"></div>
      <label for="pw" id="pwLabel">Password</label>
      <input id="pw" type="password" autocomplete="current-password" minlength="6" placeholder="At least 6 characters">
      <button class="solid wide" type="submit" id="authGo">Sign in</button>
      <div class="authlinks"><button class="link" type="button" id="swapMode">New here? Join the dam</button><button class="link" type="button" id="forgot">Forgot password?</button></div>
     </form>
     <p class="msg" id="sMsg" role="status"></p>
    </div>
   </div>
  </section>
  <section data-step="2" hidden>
   <h2>Is your beaver a girl or a boy?</h2>
   <p class="lede">You can dress them up next.</p>
   <div class="types" id="types"></div>
  </section>
  <section data-step="3" hidden>
   <div class="bgrid">
    <div><h2>Fur &amp; face</h2><div class="bprev" id="bPreview"></div>
     <button type="button" class="ghost" id="bRandom">Surprise me</button></div>
    <div id="bOpts"></div>
   </div>
   <p class="hint shopnote">Outfits come next: every game you play earns logs, and logs buy sweaters, hats, sunglasses and more in the Dressing Room.</p>
   <div class="bbar"><button type="button" class="ghost" data-go="2">Back</button><span></span><button type="button" class="solid" data-go="4">Next</button></div>
  </section>
  <section data-step="4" hidden>
   <form id="bForm" class="oname">
    <div class="bprev big" id="bFinal"></div>
    <div>
     <h2>Name your beaver</h2>
     <p class="lede">This is how your friends see you on the board.</p>
     <label for="bName">Beaver name</label>
     <input id="bName" maxlength="24" autocomplete="nickname" placeholder="e.g. Maple">
     <p class="msg" id="bMsg" role="status"></p>
     <div class="bbar"><button type="button" class="ghost" data-go="3">Back</button><span></span><button type="submit" class="solid" id="bSave">Enter the dam</button></div>
    </div>
   </form>
  </section>
 </div>
</dialog>
<dialog id="drawer" class="drawer" aria-labelledby="dName">
 <div class="dhead"><div class="dbv" id="dBeaver"></div><div class="dwho"><b id="dName"></b><small id="dEmail"></small></div><button type="button" class="oclose" data-act="close-drawer" aria-label="Close">×</button></div>
 <div class="dtabs" role="tablist"><button type="button" role="tab" data-dtab="friends">Friends</button><button type="button" role="tab" data-dtab="me">My account</button></div>
 <section id="dFriends">
  <div class="dbox"><h3>Invite friends</h3><p>Send your link. When a friend opens it and joins, you're friends right away.</p>
   <div class="row"><label class="sr" for="invLink">Your invite link</label><input id="invLink" readonly><button type="button" class="solid" id="invCopy">Copy</button></div>
   <button type="button" class="ghost" id="invShare" hidden>Share…</button></div>
  <div id="fReqBox"><h3>Friend requests</h3><ul class="plist" id="fReq"></ul></div>
  <h3>Your friends</h3><ul class="plist" id="fList"></ul>
  <h3>Find a beaver</h3><label class="sr" for="fSearch">Search beaver names</label><input id="fSearch" placeholder="Type a beaver name" autocomplete="off"><ul class="plist" id="fResults"></ul>
 </section>
 <section id="dMe" hidden>
  <div class="dbox"><p>Signed in as <b id="dMail"></b></p>
   <div class="col"><a class="solid btn" href="dressing.html">Dressing room</a><button type="button" class="ghost" data-act="edit">Change fur, face or name</button><button type="button" class="ghost" data-act="password">Change my password</button><button type="button" class="ghost" data-act="signout">Sign out</button></div></div>
 </section>
</dialog>`);

  function toast(text) {
    const t = $('toast'); t.textContent = text; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200);
  }

  /* ---------- friends drawer ---------- */
  let dtab = 'friends';
  const todayCount = (id) => S.scores.filter((x) => x.uid === id && x.date === todayKey()).length;
  function personRow(id, actions) {
    return `<li><span class="hd">${head(id)}</span><span class="pn"><b>${esc(name(id))}</b><small>${todayCount(id)} played today</small></span><span class="pa">${actions}</span></li>`;
  }
  function inviteUrl() { const u = new URL('index.html', location.href); u.search = '?friend=' + encodeURIComponent(S.me || ''); u.hash = ''; return u.href; }
  function renderDrawer() {
    if (!$('drawer') || !$('drawer').open) return;
    const p = myProfile(); if (!p) return;
    $('dBeaver').innerHTML = B.svg(p.beaver, { view: 'head' });
    $('dName').textContent = p.name; $('dEmail').textContent = api.email() || ''; $('dMail').textContent = api.email() || 'your account';
    document.querySelectorAll('[data-dtab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.dtab === dtab));
    $('dFriends').hidden = dtab !== 'friends'; $('dMe').hidden = dtab !== 'me';
    $('invLink').value = inviteUrl(); $('invShare').hidden = !navigator.share;
    const req = incoming();
    $('fReqBox').hidden = !req.length;
    $('fReq').innerHTML = req.map((id) => personRow(id, `<button type="button" class="solid sm" data-accept="${esc(id)}">Accept</button><button type="button" class="ghost sm" data-unfriend="${esc(id)}">Decline</button>`)).join('');
    const fr = [...friendIds()].sort((a, b) => name(a).localeCompare(name(b)));
    const sent = sentTo();
    $('fList').innerHTML = fr.map((id) => personRow(id, `<button type="button" class="ghost sm" data-unfriend="${esc(id)}" data-confirm="1">Remove</button>`)).join('')
      + sent.map((id) => personRow(id, `<span class="wait">Request sent</span><button type="button" class="ghost sm" data-unfriend="${esc(id)}">Cancel</button>`)).join('')
      || '<li class="empty">No friends yet. Send your invite link, or find a beaver below.</li>';
    renderSearch();
  }
  function renderSearch() {
    const q = $('fSearch').value.trim().toLowerCase();
    const pool = S.profiles.filter((p) => p.id !== S.me && !friendState(p.id) && (!q || p.name.toLowerCase().includes(q)));
    $('fResults').innerHTML = pool.slice(0, q ? 12 : 6).map((p) => personRow(p.id, `<button type="button" class="solid sm" data-addfriend="${esc(p.id)}">Add</button>`)).join('')
      || `<li class="empty">${q ? 'No beaver by that name. Send them your invite link instead.' : 'Everyone here is already your friend.'}</li>`;
  }
  function openDrawer(tab = 'friends') {
    dtab = tab;
    if (!$('drawer').open) $('drawer').showModal();
    $('fSearch').value = '';
    renderDrawer();
  }
  function openFriends() {
    if (!S.me) { setAuthMode('join'); openOnb(1); $('oLede').textContent = 'Join to add friends and see their scores. Pick an email and password.'; return; }
    if (!myProfile()) { openOnb(2); return; }
    openDrawer('friends');
  }

  /* ---------- beavers made before the shop keep what they wear ---------- */
  let keeping = false;
  async function keepOutfits() {
    const p = myProfile();
    if (!p || !S.wardrobeReady || keeping) return;
    const look = B.normalize(p.beaver);
    const missing = Object.keys(NAKED).filter((k) => !owns(k, look[k]));
    if (!missing.length) return;
    keeping = true;
    try { for (const k of missing) await api.buyItem(k + ':' + look[k], 0); await refresh({ wardrobe: true }); } catch (e) { console.warn(e); }
    keeping = false;
  }

  /* ---------- invite links: index.html?friend=<id> ---------- */
  const inv = new URLSearchParams(location.search).get('friend');
  if (inv && /^[\w@.-]{1,80}$/.test(inv)) {
    try { sessionStorage.setItem('dd-invite', inv); } catch (e) {}
    const u = new URL(location.href); u.searchParams.delete('friend'); history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  let inviting = false;
  async function useInvite() {
    let id; try { id = sessionStorage.getItem('dd-invite'); } catch (e) {}
    const bar = $('inviteBar');
    if (!id || !S.loaded) { bar.hidden = true; return; }
    if (!S.me || !myProfile()) {
      const who = profile(id)?.name;
      bar.innerHTML = `<span>${who ? `<b>${esc(who)}</b> invited you to Daily Dam.` : "You've been invited to Daily Dam."} ${S.me ? 'Finish your beaver' : 'Join'} to become friends.</span><button type="button" class="solid sm" data-act="${S.me ? 'build' : 'join'}">${S.me ? 'Finish my beaver' : 'Join'}</button>`;
      bar.hidden = false; return;
    }
    bar.hidden = true;
    if (inviting) return;
    const clear = () => { try { sessionStorage.removeItem('dd-invite'); } catch (e) {} };
    if (id === S.me || friendState(id) === 'friend' || !profile(id)) { clear(); return; }
    inviting = true;
    try { await api.acceptInvite(id); clear(); toast(`You and ${name(id)} are now friends!`); await refresh({ friends: true }); }
    catch (e) { console.warn(e); clear(); }
    inviting = false;
  }

  /* ---------- sign in, then girl or boy → dress up → name ---------- */
  let draft = null, step = 1, editing = false;
  // New beavers start with nothing on; outfits are bought with logs in the Dressing Room.
  const TYPE_START = {
    girl: { type: 'girl', face: 'happy', fur: 'sand', ...NAKED },
    boy: { type: 'boy', face: 'cute', fur: 'caramel', ...NAKED },
  };
  const LABELS = { fur: 'Fur', face: 'Face' };
  // Join makes a new account; Sign in uses email + password; 'newpw' sets a new password.
  let authMode = 'join';
  function setAuthMode(m) {
    authMode = m;
    const T = {
      join: ['Join the dam', "Pick an email and password. Next you'll make your beaver.", 'Create my account', 'Already have a beaver? Sign in'],
      signin: ['Welcome back', "Sign in with your email and password. You'll stay signed in on this device.", 'Sign in', 'New here? Join the dam'],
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
  function authError(err) {
    const m = (err && err.message) || '';
    if (/already (been )?registered|already exists/i.test(m)) return 'That email already has a beaver. Tap "Already have a beaver? Sign in".';
    if (/invalid login|invalid credentials/i.test(m)) return 'Wrong email or password.';
    if (/not confirmed/i.test(m)) return 'This email still needs confirming. Check your inbox for the confirm link.';
    if (/password/i.test(m) && /(least|short|weak|characters)/i.test(m)) return 'Password needs at least 6 characters.';
    if (/sending (confirmation|recovery|magic link)? ?email|smtp/i.test(m)) return "Sign-up emails aren't working right now, so the account couldn't be made. Try again in a few minutes, or tell the person who runs Daily Dam.";
    if (/rate|seconds|too many/i.test(m)) return 'Too many tries just now. Wait a minute and try again.';
    return 'Something went wrong. ' + (m ? '(' + m + ')' : 'Try again.');
  }
  function openOnb(start) {
    const p = myProfile();
    editing = !!p;
    if (!draft) draft = { name: p?.name || '', custom: !!p, beaver: { ...B.DEFAULT, ...NAKED, ...(p?.beaver || {}) } };
    $('bName').value = draft.name; $('bMsg').textContent = '';
    $('bSave').textContent = editing ? 'Save my beaver' : 'Enter the dam';
    if ($('drawer').open) $('drawer').close();
    if (!$('onb').open) $('onb').showModal();
    goStep(start);
  }
  function goStep(n) {
    if (n > 1 && !S.me) n = 1;
    step = n;
    document.querySelectorAll('#onb [data-step]').forEach((sec) => { sec.hidden = +sec.dataset.step !== n; });
    [...$('steps').children].forEach((li, i) => { li.className = (i + 1 <= n ? 'on' : '') + (editing && i === 0 ? ' off' : ''); });
    if (n === 1) $('o1Beaver').innerHTML = B.svg({ ...B.DEFAULT, hat: 'none', hold: 'none', face: 'happy' }, { view: 'full' });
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
      return `<fieldset><legend>${LABELS[k]}</legend><div class="bopts">${Object.entries(opts).map(([v, label]) =>
        `<button type="button" class="${swatch ? 'sw' : 'opt'}" data-k="${k}" data-v="${v}" aria-pressed="${draft.beaver[k] === v}" ${swatch ? `style="--c:${label}" aria-label="${v}" title="${v}"` : ''}>${swatch ? '' : esc(label)}</button>`).join('')}</div></fieldset>`;
    }).join('');
  }
  async function afterSignIn() {
    S.me = api.userId();
    await refresh();
    if (!S.me) return;
    if (myProfile()) { if ($('onb').open && step === 1) $('onb').close(); }
    else openOnb(Math.max(step, 2));
  }

  /* ---------- events ---------- */
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button,[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'signin' || act === 'join') { setAuthMode(act); openOnb(1); setTimeout(() => $('email').focus(), 50); }
    if (act === 'signout') { await api.signOut(); if ($('drawer').open) $('drawer').close(); S.me = null; S.friends = []; await refresh(); }
    if (act === 'edit') openOnb(3);
    if (act === 'build') openOnb(2);
    if (act === 'password') { setAuthMode('newpw'); openOnb(1); setTimeout(() => $('pw').focus(), 50); }
    if (act === 'drawer') openDrawer('friends');
    if (act === 'friends') openFriends();
    if (act === 'close-drawer') $('drawer').close();
    if (act === 'demo-reset') api.resetDemo?.();
    if (act === 'mute') { Sfx.setMuted(!Sfx.isMuted()); renderBar(); }
    if (b.dataset.dtab) { dtab = b.dataset.dtab; renderDrawer(); }
    if (b.closest('#onb')) {
      if (b.dataset.go) goStep(+b.dataset.go);
      if (b.dataset.type) {
        const t = b.dataset.type;
        if (!(draft.custom && draft.beaver.type === t)) Object.assign(draft.beaver, TYPE_START[t]);
        goStep(3);
      }
      if (b.dataset.k) { draft.beaver[b.dataset.k] = b.dataset.v; draft.custom = true; drawBuilder(); }
    }
    if (b.dataset.addfriend) {
      b.disabled = true;
      try { await api.addFriend(b.dataset.addfriend); toast(api.mode === 'demo' ? `You and ${name(b.dataset.addfriend)} are now friends!` : `Friend request sent to ${name(b.dataset.addfriend)}.`); await refresh({ friends: true }); }
      catch (err) { toast(/friends/.test(err.message || '') ? 'Friends need a quick database update first (see the README).' : "Couldn't send that request."); b.disabled = false; }
    }
    if (b.dataset.accept) {
      try { await api.acceptFriend(b.dataset.accept); toast(`You and ${name(b.dataset.accept)} are now friends!`); await refresh({ friends: true }); } catch (err) { toast("Couldn't accept just now."); }
    }
    if (b.dataset.unfriend) {
      if (b.dataset.confirm && b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again'; return; }
      try { await api.removeFriend(b.dataset.unfriend); await refresh({ friends: true }); } catch (err) { toast("Couldn't change that just now."); }
    }
  });
  $('fSearch').addEventListener('input', renderSearch);
  $('invCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(inviteUrl()); $('invCopy').textContent = 'Copied'; } catch (e) { $('invLink').select(); $('invCopy').textContent = 'Press Ctrl+C'; }
    setTimeout(() => ($('invCopy').textContent = 'Copy'), 1800);
  });
  $('invShare').addEventListener('click', () => navigator.share?.({ title: 'Daily Dam', text: `Play the Daily Dam games with me! I'm ${myProfile()?.name || 'on there'}.`, url: inviteUrl() }).catch(() => {}));
  $('drawer').addEventListener('click', (e) => { if (e.target === $('drawer')) $('drawer').close(); });
  $('swapMode').addEventListener('click', () => setAuthMode(authMode === 'join' ? 'signin' : 'join'));
  $('forgot').addEventListener('click', async () => {
    const email = $('email').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { $('sMsg').textContent = 'Type your email above first.'; return; }
    $('sMsg').textContent = 'Sending…';
    try { await api.resetPassword(email); $('sMsg').textContent = 'Check your email for a link to choose a new password.'; }
    catch (err) { $('sMsg').textContent = "Couldn't send the email. " + (err.message ? '(' + err.message + ')' : ''); }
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
      $('pw').value = ''; $('sMsg').textContent = '';
      await afterSignIn();
    } catch (err) { $('sMsg').textContent = authError(err); }
  });
  $('onb').addEventListener('close', () => { draft = null; renderBar(); emit({}); });
  $('oClose').addEventListener('click', () => $('onb').close());
  $('bRandom').addEventListener('click', () => { const r = B.random(); draft.beaver = { ...draft.beaver, fur: r.fur, face: r.face }; draft.custom = true; drawBuilder(); });
  $('bName').addEventListener('input', () => { if (draft) draft.name = $('bName').value; });
  $('bForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nm = $('bName').value.trim().slice(0, 24);
    if (!nm) { $('bMsg').textContent = 'Give your beaver a name.'; return; }
    $('bMsg').textContent = 'Saving…';
    const isNew = !myProfile();
    try { await api.saveProfile({ name: nm, beaver: wearable(draft.beaver) }); await refresh({ profiles: true }); $('onb').close(); if (isNew) toast(`Welcome! Here are ${WELCOME} logs to start your wardrobe.`); }
    catch (err) { $('bMsg').textContent = (err.code === '23505' || /profiles_name_unique|duplicate key|name taken/i.test(err.message || '')) ? 'Another beaver already has that name.' : "Couldn't save your beaver. " + (err.message ? '(' + err.message + ')' : 'Try again.'); }
  });

  if (api.mode === 'demo') $('demoBar').hidden = false;
  renderBar();

  let readyResolve; const ready = new Promise((r) => (readyResolve = r));
  (async () => {
    try {
      await api.init(async (what) => {
        if (what === 'recovery') { setAuthMode('newpw'); openOnb(1); return; }
        if (what.startsWith('status:')) { S.live = what.slice(7); emit({ status: true }); return; }
        if (what === 'auth') { await refresh(); if (S.me && !myProfile() && !$('onb').open) openOnb(2); return; }
        await refresh({ [what]: true });
      });
    } catch (e) { console.warn(e); }
    await refresh();
    readyResolve();
  })();

  window.Dam = {
    api, B, S, $, esc, pad, dkey, parseKey, todayKey, page, ready,
    on: (f) => subs.push(f), refresh, toast,
    profile, myProfile, name, head, isAdmin, friendIds, friendState, openFriends, openOnb, setAuthMode,
    WELCOME, CROWN, logsFor, earnings, earned, logs, crowns, SHOP, NAKED, price, owns, wearable, LOGICON,
    KINDS, ARCADE, isHttps, playUrl, kindWord, playLink, gIcon, fmt, gById, sortedGames, ranked, circle, scopeName, setScope,
  };
})();
