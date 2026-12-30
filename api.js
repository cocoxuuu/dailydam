// Data layer. Uses Supabase when config.js has keys, otherwise a demo store in this browser.
// Every backend returns rows in the same shape:
//   profile {id, name, beaver, admin}   game {id, name, kind, url, sort}
//   score   {id, uid, game, date, score, raw, at}   friend {from, to, status}   wardrobe item {item, price}
(function () {
  const cfg = window.DAILY_DAM_CONFIG || {};
  const live = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);

  const normScore = (r) => ({ id: String(r.id), uid: r.user_id, game: r.game_id, date: r.day, score: Number(r.score), raw: r.raw || '', at: Date.parse(r.created_at) || 0 });
  const normProfile = (r) => ({ id: r.id, name: r.name, beaver: r.beaver || {}, admin: !!r.is_admin });

  function supabaseApi() {
    // A password-reset link lands here with type=recovery in the address; note it before the client tidies the URL.
    let recovering = /type=recovery/.test(location.hash + location.search);
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      // Keeps people signed in on this device: the session is stored in the browser and refreshed automatically.
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'daily-dam-auth' },
    });
    let user = null;

    async function fetchAll(table, cols, order) {
      const out = [];
      for (let from = 0; ; from += 1000) {
        let q = sb.from(table).select(cols).range(from, from + 999);
        if (order) q = q.order(order);
        const { data, error } = await q;
        if (error) throw error;
        out.push(...data);
        if (data.length < 1000) return out;
      }
    }
    const check = ({ error }) => { if (error) throw error; };

    return {
      mode: 'live',
      async init(onChange) {
        const { data } = await sb.auth.getSession();
        user = data.session?.user || null;
        if (recovering && user) setTimeout(() => onChange('recovery'), 300);
        sb.auth.onAuthStateChange((ev, session) => {
          if (ev === 'PASSWORD_RECOVERY' && !recovering) { recovering = true; setTimeout(() => onChange('recovery'), 300); }
          const next = session?.user || null;
          if ((next && next.id) !== (user && user.id)) { user = next; onChange('auth'); }
        });
        sb.channel('daily-dam')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'scores' }, () => onChange('scores'))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, () => onChange('games'))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => onChange('profiles'))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'friends' }, () => onChange('friends'))
          .subscribe((status) => onChange('status:' + status));
      },
      userId: () => (user ? user.id : null),
      email: () => (user ? user.email : ''),
      async signUp(email, password) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        return { needsConfirm: !data.session };
      },
      async signIn(email, password) { check(await sb.auth.signInWithPassword({ email, password })); },
      async resetPassword(email) { check(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async setPassword(password) { check(await sb.auth.updateUser({ password })); },
      async signOut() { await sb.auth.signOut(); user = null; },
      async load(what) {
        const r = {};
        if (what.profiles) r.profiles = (await fetchAll('profiles', 'id,name,beaver,is_admin')).map(normProfile);
        if (what.games) r.games = await fetchAll('games', 'id,name,kind,url,sort', 'sort');
        if (what.scores) r.scores = (await fetchAll('scores', 'id,user_id,game_id,day,score,raw,created_at', 'id')).map(normScore);
        if (what.friends) {
          // Before the friends table exists (schema not re-run yet) this just comes back empty.
          if (!user) r.friends = [];
          else { const { data, error } = await sb.from('friends').select('user_id,friend_id,status'); r.friends = error ? [] : data.map((f) => ({ from: f.user_id, to: f.friend_id, status: f.status })); }
        }
        if (what.wardrobe) {
          // Your own bought outfits. null means the wardrobe table isn't there yet (schema not re-run).
          if (!user) r.wardrobe = [];
          else { const { data, error } = await sb.from('wardrobe').select('item,price').eq('user_id', user.id); r.wardrobe = error ? null : data; }
        }
        return r;
      },
      async saveProfile(p) {
        // Players may only update name and beaver, so edit first and insert only when new.
        const { data, error } = await sb.from('profiles').update({ name: p.name, beaver: p.beaver }).eq('id', user.id).select('id');
        if (error) throw error;
        if (!data.length) check(await sb.from('profiles').insert({ id: user.id, name: p.name, beaver: p.beaver }));
      },
      async addScore(s) {
        const { error } = await sb.from('scores').insert({ user_id: user.id, game_id: s.game, day: s.date, score: s.score, raw: s.raw || null });
        if (error && error.code === '23505') throw new Error('already');
        if (error) throw error;
      },
      async deleteScore(id) { check(await sb.from('scores').delete().eq('id', id)); },
      async addFriend(id) { const { error } = await sb.from('friends').insert({ user_id: user.id, friend_id: id }); if (error && error.code !== '23505') throw error; },
      async acceptFriend(id) { check(await sb.from('friends').update({ status: 'accepted' }).eq('user_id', id).eq('friend_id', user.id)); },
      async removeFriend(id) {
        check(await sb.from('friends').delete().eq('user_id', user.id).eq('friend_id', id));
        check(await sb.from('friends').delete().eq('user_id', id).eq('friend_id', user.id));
      },
      async acceptInvite(id) { check(await sb.rpc('accept_invite', { inviter: id })); },
      async buyItem(item, price) { const { error } = await sb.from('wardrobe').insert({ user_id: user.id, item, price }); if (error && error.code !== '23505') throw error; },
      async addGame(g) { check(await sb.from('games').insert(g)); },
      async updateGame(g) { check(await sb.from('games').update({ name: g.name, kind: g.kind, url: g.url }).eq('id', g.id)); },
      async deleteGame(id) { check(await sb.from('games').delete().eq('id', id)); },
      async deletePlayer(id) { check(await sb.from('profiles').delete().eq('id', id)); },
    };
  }

  function demoApi() {
    const KEY = 'daily-dam-demo-v5';
    const pad = (n) => String(n).padStart(2, '0');
    const dk = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dk(d); };
    let onChange = () => {};
    let db;
    function seed() {
      const players = [
        { id: 'p1', name: 'Maple', beaver: { type: 'girl', fur: 'sand', sweater: 'none', pattern: 'plain', hat: 'bow', hold: 'none', face: 'happy' } },
        { id: 'p2', name: 'Biscuit', beaver: { type: 'boy', fur: 'cocoa', sweater: 'navy', pattern: 'dots', hat: 'headphones', hold: 'controller', face: 'focused' } },
        { id: 'p3', name: 'Pebble', beaver: { type: 'girl', fur: 'caramel', sweater: 'brown', pattern: 'zigzag', hat: 'flower', hold: 'trophy', face: 'wink' } },
      ];
      const games = [
        { id: 'dam-word', name: 'Dam Word', kind: 'tries', url: '', sort: 0 },
        { id: 'branch-out', name: 'Connect the Logs', kind: 'tries', url: '', sort: 1 },
        { id: 'reel', name: 'Movie Night', kind: 'tries', url: '', sort: 2 },
        { id: 'top-5', name: 'Top 5', kind: 'points', url: '', sort: 3 },
        { id: 'rare-wood', name: 'Rare Wood', kind: 'points', url: '', sort: 4 },
      ];
      // Sample results: Dam Word 1-7 (7 = missed), Connect the Logs 0-4 mistakes, Movie Night 1-9, Top 5 0-5, Rare Wood 0-500 in fives.
      const RANGE = { 'dam-word': [2, 7], 'branch-out': [0, 4], reel: [1, 9], 'top-5': [1, 5], 'rare-wood': [36, 71] };
      const scores = [];
      let n = 1;
      for (let d = 0; d < 20; d++) for (const p of players) for (const g of games) {
        if (d === 0 && (p.id === 'p3' || g.sort > 1)) continue;
        const [lo, hi] = RANGE[g.id], v = lo + ((d * 7 + p.id.charCodeAt(1) * 3 + g.sort * 5) % (hi - lo + 1));
        scores.push({ id: String(n++), uid: p.id, game: g.id, date: ago(d), score: g.id === 'rare-wood' ? v * 5 : v, raw: '', at: Date.now() - d * 864e5 - n * 6e4 });
      }
      return { me: null, email: '', profiles: players.map((p) => ({ ...p, admin: false })), games, scores, friends: [], next: n };
    }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
    try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
    const changed = (what) => { save(); setTimeout(() => onChange(what), 30); };
    return {
      mode: 'demo',
      async init(cb) { onChange = cb; setTimeout(() => cb('status:SUBSCRIBED'), 50); },
      userId: () => db.me,
      email: () => db.email,
      async signUp(email) { db.me = 'me-' + email.toLowerCase(); db.email = email; changed('auth'); return { needsConfirm: false }; },
      async signIn(email) { db.me = 'me-' + email.toLowerCase(); db.email = email; changed('auth'); },
      async resetPassword() {},
      async setPassword() {},
      async signOut() { db.me = null; db.email = ''; changed('auth'); },
      async load() { db.friends = db.friends || []; db.wardrobe = db.wardrobe || {}; return JSON.parse(JSON.stringify({ profiles: db.profiles, games: db.games, scores: db.scores, friends: db.friends.filter((f) => db.me && (f.from === db.me || f.to === db.me)), wardrobe: db.me ? db.wardrobe[db.me] || [] : [] })); },
      async buyItem(item, price) { db.wardrobe = db.wardrobe || {}; const w = (db.wardrobe[db.me] = db.wardrobe[db.me] || []); if (!w.some((x) => x.item === item)) w.push({ item, price }); changed('wardrobe'); },
      async saveProfile(p) {
        if (db.profiles.some((x) => x.id !== db.me && x.name.toLowerCase() === p.name.toLowerCase())) throw new Error('name taken');
        const ex = db.profiles.find((x) => x.id === db.me);
        if (ex) Object.assign(ex, { name: p.name, beaver: p.beaver });
        else db.profiles.push({ id: db.me, name: p.name, beaver: p.beaver, admin: db.profiles.every((x) => !x.admin) });
        changed('profiles');
      },
      async addScore(s) {
        if (db.scores.some((x) => x.uid === db.me && x.game === s.game && x.date === s.date)) throw new Error('already');
        db.scores.push({ id: String(db.next++), uid: db.me, game: s.game, date: s.date, score: s.score, raw: s.raw || '', at: Date.now() });
        changed('scores');
      },
      async deleteScore(id) { db.scores = db.scores.filter((x) => x.id !== id); changed('scores'); },
      // In the demo the other beavers are sample players, so they accept right away.
      async addFriend(id) { db.friends = db.friends || []; if (!db.friends.some((f) => (f.from === db.me && f.to === id) || (f.to === db.me && f.from === id))) db.friends.push({ from: db.me, to: id, status: 'accepted' }); changed('friends'); },
      async acceptFriend(id) { const f = db.friends.find((x) => x.from === id && x.to === db.me); if (f) f.status = 'accepted'; changed('friends'); },
      async removeFriend(id) { db.friends = db.friends.filter((f) => !((f.from === db.me && f.to === id) || (f.to === db.me && f.from === id))); changed('friends'); },
      async acceptInvite(id) { if (id === db.me || !db.profiles.some((p) => p.id === id)) return; db.friends = (db.friends || []).filter((f) => !((f.from === db.me && f.to === id) || (f.to === db.me && f.from === id))); db.friends.push({ from: id, to: db.me, status: 'accepted' }); changed('friends'); },
      async addGame(g) { db.games.push(g); changed('games'); },
      async updateGame(g) { Object.assign(db.games.find((x) => x.id === g.id), g); changed('games'); },
      async deleteGame(id) { db.games = db.games.filter((x) => x.id !== id); db.scores = db.scores.filter((x) => x.game !== id); changed('games'); },
      async deletePlayer(id) { db.profiles = db.profiles.filter((x) => x.id !== id); db.scores = db.scores.filter((x) => x.uid !== id); changed('profiles'); },
      resetDemo() { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); },
    };
  }

  window.DamApi = live ? supabaseApi() : demoApi();
})();
