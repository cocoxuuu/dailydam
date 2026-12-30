// Daily Dam Arcade: five daily games. Finished games post straight to the Daily Dam board.
const WORDS = window.DD_WORDS;
const api = window.DamApi;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const realToday = new Date(); realToday.setHours(0, 0, 0, 0);
const TODAY_DAY = Math.round((realToday - new Date(2026, 11, 1)) / 864e5) + 1;
// The archive: index.html?day=N plays an earlier day's puzzles (unlocked with logs, just for fun).
const askDay = parseInt(new URLSearchParams(location.search).get('day'), 10);
const ARCHIVE = askDay >= 1 && askDay < TODAY_DAY;
const ARCH_COST = 2;
const today = ARCHIVE ? new Date(2026, 11, askDay) : realToday;
const DAY = ARCHIVE ? askDay : TODAY_DAY;
const pad2 = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const DATE = keyOf(today);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const store = {
  get: (g) => { try { return JSON.parse(localStorage.getItem(`dd-arc-${g}-${DATE}`)); } catch (e) { return null; } },
  set: (g, v) => { try { localStorage.setItem(`dd-arc-${g}-${DATE}`, JSON.stringify(v)); } catch (e) {} },
  clear: (g) => { try { localStorage.removeItem(`dd-arc-${g}-${DATE}`); } catch (e) {} },
};
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch (e) { btn.textContent = 'Select the text above to copy'; }
  setTimeout(() => (btn.textContent = 'Copy result'), 1800);
}
function showResult(el, title, line, share, game, score) {
  el.innerHTML = `<div class="result" role="status"><h3>${esc(title)}</h3><p>${line}</p><pre>${esc(share)}</pre>
    <div class="row"><button class="solid" id="copyBtn">Copy result</button>${api.mode === 'demo' ? '<button class="link" id="again">Play again (demo)</button>' : ''}</div>
    <p class="saved" id="saveTx"></p></div>`;
  $('copyBtn').onclick = () => copy(share, $('copyBtn'));
  if ($('again')) $('again').onclick = () => { store.clear(game); show(game); };
  submit(game, score, share);
  tabs();
}
let cleanup = () => {};
// true/false = the game's end (win/lose jingle); a string = that sound.
const sound = (x) => window.Sfx && Sfx.play(x === true ? 'win' : x === false ? 'lose' : x);

/* ---------- 1. Dam Word ---------- */
function damWord() {
  const answer = WORDS.a[(DAY - 1) % WORDS.a.length], valid = new Set(WORDS.v);
  const saved = store.get('word');
  let rows = saved ? saved.rows : [], cur = '', hint = saved ? saved.hint : null, done = !!(saved && saved.done);
  const maxRows = () => 6 - (hint != null ? 1 : 0);
  $('main').innerHTML = `<div class="ghead"><h2>Dam Word <small>#${DAY}</small></h2><p>Guess today's five-letter word in six tries. Every guess has to be a real word.</p></div>
   <div class="dw"><div><div class="wgrid" id="wg" aria-live="polite"></div><div class="kb" id="kb"></div></div>
   <div class="side card"><h3>Tiles</h3>
    <div class="legend"><span><i style="background:var(--hit)"></i>Right letter, right spot</span><span><i style="background:var(--near)"></i>In the word, wrong spot</span><span><i style="background:#33413a"></i>Not in the word</span></div>
    <h3>Hint</h3><p>Reveal one letter in its spot. It costs you a row.</p>
    <button class="ghost" id="hintBtn">Use hint</button><p class="msg" id="hintTx"></p><p class="msg" id="wMsg"></p></div></div><div id="wRes"></div>`;
  function score(g) {
    const res = Array(5).fill('m'), left = {};
    [...answer].forEach((c, i) => { if (g[i] === c) res[i] = 'h'; else left[c] = (left[c] || 0) + 1; });
    [...g].forEach((c, i) => { if (res[i] !== 'h' && left[c]) { res[i] = 'n'; left[c]--; } });
    return res;
  }
  function draw() {
    const all = rows.map((g) => ({ g, r: score(g) }));
    if (!done && rows.length < maxRows()) all.push({ g: cur, r: null });
    while (all.length < maxRows()) all.push({ g: '', r: null });
    $('wg').innerHTML = all.map(({ g, r }) => `<div class="wrow">${Array.from({ length: 5 }, (_, i) => `<div class="wt ${r ? r[i] : g[i] ? 'f' : ''}">${g[i] || ''}</div>`).join('')}</div>`).join('');
    const ks = {}, rank = { h: 3, n: 2, m: 1 };
    rows.forEach((g) => score(g).forEach((r, i) => { const c = g[i]; if (!ks[c] || rank[r] > rank[ks[c]]) ks[c] = r; }));
    if (hint != null) ks[answer[hint]] = 'h';
    const R = ['qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫'];
    $('kb').innerHTML = R.map((r) => `<div class="kr">${[...r].map((c) => c === '⏎' ? `<button class="k wide" data-k="enter">Enter</button>` : c === '⌫' ? `<button class="k wide" data-k="back" aria-label="Delete">⌫</button>` : `<button class="k ${ks[c] || ''}" data-k="${c}">${c}</button>`).join('')}</div>`).join('');
    $('hintBtn').disabled = done || hint != null || rows.length >= maxRows() - 1;
    $('hintTx').textContent = hint != null ? `Letter ${hint + 1} is ${answer[hint].toUpperCase()}.` : '';
  }
  function save() { store.set('word', { rows, hint, done, score: done && rows.includes(answer) ? rows.length + (hint != null ? 1 : 0) : null }); }
  function finish() {
    done = true; save(); draw();
    const won = rows.includes(answer), used = rows.length + (hint != null ? 1 : 0);
    sound(won);
    const em = { h: '🟩', n: '🟨', m: '⬛' };
    const share = `Dam Word #${DAY} ${won ? used : 'X'}/6${hint != null ? ' (hint)' : ''}\n${rows.map((g) => score(g).map((r) => em[r]).join('')).join('\n')}`;
    showResult($('wRes'), won ? `Solved in ${used}` : `The word was ${answer.toUpperCase()}`, won ? (used <= 3 ? 'Sharp.' : 'Got there.') : 'New word tomorrow.', share, 'word', won ? used : 7);
  }
  function key(k) {
    if (done) return;
    $('wMsg').textContent = '';
    const sfx = window.Sfx ? Sfx.play : () => {};
    if (k === 'back') { if (cur) sfx('tap'); cur = cur.slice(0, -1); }
    else if (k === 'enter') {
      if (cur.length < 5) { $('wMsg').textContent = 'Five letters, please.'; return; }
      if (!valid.has(cur) && cur !== answer) { $('wMsg').textContent = `${cur.toUpperCase()} isn't in the word list.`; sfx('bad'); const r = $('wg').children[rows.length]; r && r.classList.remove('shake'); void (r && r.offsetWidth); r && r.classList.add('shake'); return; }
      rows.push(cur); cur = '';
      if (rows[rows.length - 1] === answer || rows.length >= maxRows()) { finish(); return; }
      sfx(score(rows[rows.length - 1]).includes('h') ? 'flip' : 'tap');
      save();
    } else if (/^[a-z]$/.test(k) && cur.length < 5) { cur += k; sfx('tap'); }
    draw();
  }
  $('kb').addEventListener('click', (e) => { const b = e.target.closest('.k'); if (b) key(b.dataset.k); });
  const onKey = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.toLowerCase(); if (k === 'enter' || k === 'back' || /^[a-z]$/.test(k)) { e.preventDefault(); key(k); } };
  document.addEventListener('keydown', onKey); cleanup = () => document.removeEventListener('keydown', onKey);
  $('hintBtn').onclick = () => {
    const known = new Set(); rows.forEach((g) => score(g).forEach((r, i) => r === 'h' && known.add(i)));
    const order = shuffle([0, 1, 2, 3, 4], rng(DAY * 17));
    hint = order.find((i) => !known.has(i)) ?? order[0]; sound('pop'); save(); draw();
    if (rows.length >= maxRows()) finish();
  };
  draw(); if (done) finish();
}

/* ---------- 3. Connect the Logs ---------- */
const BRANCH = [
  [['Beaver builds', 'DAM LODGE CANAL BURROW'], ['Pond life', 'FROG DUCK LILY REED'], ['Card games', 'SNAP POKER RUMMY BRIDGE'], ['___board', 'KEY SKATE CLIP SURF']],
  [['Trees', 'OAK ASPEN BIRCH WILLOW'], ['Coffee orders', 'LATTE MOCHA CORTADO AMERICANO'], ['Shades of green', 'SAGE MINT OLIVE LIME'], ['___nut', 'PEA CHEST HAZEL COCO']],
  [['Fish', 'SALMON TROUT PIKE PERCH'], ['Units of time', 'SECOND MINUTE HOUR DECADE'], ['Things you roll', 'DICE EYES SUSHI CREDITS'], ['Daily game words', 'GUESS STREAK SHARE SCORE']],
  [['Kitchen tools', 'WHISK LADLE GRATER SPATULA'], ['Dances', 'SALSA TANGO WALTZ FOXTROT'], ['Have shells', 'EGG SNAIL TURTLE TACO'], ['___fly', 'BUTTER FIRE DRAGON HOUSE']],
  [['Weather', 'HAIL SLEET FOG DRIZZLE'], ['Bodies of water', 'POND LAKE CREEK BAY'], ['Board games', 'CHESS CLUE RISK SORRY'], ['___cake', 'PAN CUP CHEESE SPONGE']],
  [['Birds', 'ROBIN WREN FINCH CROW'], ['Fruit', 'APPLE MANGO PLUM KIWI'], ['Rainbow colours', 'RED ORANGE INDIGO VIOLET'], ['Hidden body part', 'SHINE CHARM CHIPS LEGEND']],
  [['Instruments', 'DRUM FLUTE HARP CELLO'], ['Have needles', 'PINE CACTUS COMPASS PORCUPINE'], ['___ball', 'FOOT BASKET SNOW MEAT'], ['___fish', 'GOLD SWORD CAT STAR']],
  [['Planets', 'VENUS EARTH SATURN NEPTUNE'], ['Greek letters', 'ALPHA BETA DELTA OMEGA'], ['Pasta', 'PENNE FUSILLI ORZO LINGUINE'], ['Famous ships', 'TITANIC MAYFLOWER ENDEAVOUR BEAGLE']],
  [['Breakfast foods', 'BACON TOAST WAFFLE CEREAL'], ['Chess pieces', 'KING QUEEN BISHOP KNIGHT'], ['Have wings', 'PLANE ANGEL BAT HOSPITAL'], ['Butter___', 'CUP MILK SCOTCH NUT']],
  [['Shades of blue', 'NAVY TEAL COBALT SKY'], ['In your wallet', 'CASH CARD RECEIPT PHOTO'], ['Fictional detectives', 'POIROT MARPLE HOLMES COLUMBO'], ['___light', 'MOON SPOT FLASH HEAD']],
];

function branchOut() {
  const groups = BRANCH[(DAY - 1) % BRANCH.length].map(([name, w], c) => ({ name, words: w.split(' '), c }));
  const saved = store.get('branch');
  let solved = saved ? saved.solved : [], guesses = saved ? saved.guesses : [], mistakes = saved ? saved.mistakes : 0;
  let sel = [], done = !!(saved && saved.done);
  let view = shuffle(groups.flatMap((g) => g.words), rng(DAY * 977 + 11));
  const groupOf = (w) => groups.find((g) => g.words.includes(w));
  $('main').innerHTML = `<div class="ghead"><h2>Connect the Logs <small>#${DAY}</small></h2><p>Find four groups of four. Some words look like they fit more than one group. You get 4 mistakes.</p></div>
    <div class="card"><div class="grid4" id="g4"></div>
    <div class="row" style="justify-content:space-between;margin-top:14px"><div class="dots" id="dots"></div>
    <div class="row"><button class="ghost" id="shuf">Shuffle</button><button class="ghost" id="desel">Clear</button><button class="solid" id="sub" disabled>Submit</button></div></div>
    <p class="msg" id="bMsg" aria-live="polite"></p>
    <div class="diff"><span class="c0">Easiest</span><span class="c1">Easy</span><span class="c2">Tricky</span><span class="c3">Hardest</span></div></div><div id="bRes"></div>`;
  function draw() {
    const left = view.filter((w) => !solved.includes(groupOf(w).c));
    $('g4').innerHTML = solved.map((c) => { const g = groups[c]; return `<div class="solved c${c}"><span>${esc(g.name)}</span><b>${g.words.join(', ')}</b></div>`; }).join('')
      + left.map((w) => `<button class="w" data-w="${w}" aria-pressed="${sel.includes(w)}" ${done ? 'disabled' : ''}>${w}</button>`).join('');
    $('dots').innerHTML = 'Mistakes left ' + Array.from({ length: 4 }, (_, i) => `<i class="${i < 4 - mistakes ? '' : 'off'}"></i>`).join('');
    $('sub').disabled = done || sel.length !== 4; $('shuf').disabled = $('desel').disabled = done;
  }
  const save = () => store.set('branch', { solved, guesses, mistakes, done, score: mistakes });
  function finish(won) {
    done = true; groups.forEach((g) => { if (!solved.includes(g.c)) solved.push(g.c); }); draw(); save(); sound(won);
    const sq = ['🟨', '🟩', '🟦', '🟪'];
    const share = `Connect the Logs #${DAY} ${won ? mistakes + (mistakes === 1 ? ' mistake' : ' mistakes') : 'X'}\n${guesses.map((g) => g.map((c) => sq[c]).join('')).join('\n')}`;
    showResult($('bRes'), won ? (mistakes ? `Solved with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}` : 'Perfect, no mistakes') : 'Out of mistakes', won ? 'All four groups found.' : 'Here are the groups.', share, 'branch', won ? mistakes : 4);
  }
  $('g4').addEventListener('click', (e) => {
    const b = e.target.closest('.w'); if (!b || done) return;
    const w = b.dataset.w;
    if (sel.includes(w)) { sel = sel.filter((x) => x !== w); sound('tap'); } else if (sel.length < 4) { sel.push(w); sound('select'); }
    $('bMsg').textContent = ''; draw();
  });
  $('shuf').onclick = () => { view = shuffle(view, Math.random); sound('pop'); draw(); };
  $('desel').onclick = () => { sel = []; draw(); };
  $('sub').onclick = () => {
    const key = [...sel].sort().join();
    if (guesses.some((g) => [...g.w].sort().join() === key)) { $('bMsg').textContent = 'You already tried that group.'; return; }
    const cs = sel.map((w) => groupOf(w).c); guesses.push(Object.assign([...cs], { w: [...sel] }));
    const counts = {}; cs.forEach((c) => (counts[c] = (counts[c] || 0) + 1));
    const top = Math.max(...Object.values(counts));
    if (top === 4) { solved.push(cs[0]); sel = []; $('bMsg').textContent = ''; save(); draw(); if (solved.length === 4) finish(true); else sound('good'); return; }
    mistakes++; $('bMsg').textContent = top === 3 ? 'One away…' : 'Not quite.'; if (mistakes < 4) sound('bad');
    $('g4').classList.remove('shake'); void $('g4').offsetWidth; $('g4').classList.add('shake');
    save(); draw(); if (mistakes >= 4) finish(false);
  };
  draw(); if (done) finish(mistakes < 4);
}

/* ---------- 4. Movie Night ---------- */
// [title, year, director, genres, top-billed cast]
const MOVIES = [
  ['The Shawshank Redemption', 1994, 'Frank Darabont', 'Drama', 'Tim Robbins|Morgan Freeman|Bob Gunton'],
  ['The Godfather', 1972, 'Francis Ford Coppola', 'Crime|Drama', 'Marlon Brando|Al Pacino|James Caan'],
  ['The Dark Knight', 2008, 'Christopher Nolan', 'Action|Crime', 'Christian Bale|Heath Ledger|Aaron Eckhart'],
  ['Pulp Fiction', 1994, 'Quentin Tarantino', 'Crime|Drama', 'John Travolta|Uma Thurman|Samuel L. Jackson'],
  ['Forrest Gump', 1994, 'Robert Zemeckis', 'Drama|Romance', 'Tom Hanks|Robin Wright|Gary Sinise'],
  ['Inception', 2010, 'Christopher Nolan', 'Sci-Fi|Action', 'Leonardo DiCaprio|Joseph Gordon-Levitt|Elliot Page'],
  ['Fight Club', 1999, 'David Fincher', 'Drama', 'Brad Pitt|Edward Norton|Helena Bonham Carter'],
  ['The Matrix', 1999, 'The Wachowskis', 'Sci-Fi|Action', 'Keanu Reeves|Laurence Fishburne|Carrie-Anne Moss'],
  ['Goodfellas', 1990, 'Martin Scorsese', 'Crime|Drama', 'Ray Liotta|Robert De Niro|Joe Pesci'],
  ['Interstellar', 2014, 'Christopher Nolan', 'Sci-Fi|Drama', 'Matthew McConaughey|Anne Hathaway|Jessica Chastain'],
  ['Titanic', 1997, 'James Cameron', 'Romance|Drama', 'Leonardo DiCaprio|Kate Winslet|Billy Zane'],
  ['Avatar', 2009, 'James Cameron', 'Sci-Fi|Adventure', 'Sam Worthington|Zoe Saldaña|Sigourney Weaver'],
  ['Jurassic Park', 1993, 'Steven Spielberg', 'Adventure|Sci-Fi', 'Sam Neill|Laura Dern|Jeff Goldblum'],
  ['E.T. the Extra-Terrestrial', 1982, 'Steven Spielberg', 'Sci-Fi|Family', 'Henry Thomas|Drew Barrymore|Dee Wallace'],
  ['Jaws', 1975, 'Steven Spielberg', 'Thriller|Adventure', 'Roy Scheider|Robert Shaw|Richard Dreyfuss'],
  ['Saving Private Ryan', 1998, 'Steven Spielberg', 'War|Drama', 'Tom Hanks|Matt Damon|Tom Sizemore'],
  ["Schindler's List", 1993, 'Steven Spielberg', 'Drama|War', 'Liam Neeson|Ralph Fiennes|Ben Kingsley'],
  ['Star Wars', 1977, 'George Lucas', 'Sci-Fi|Adventure', 'Mark Hamill|Harrison Ford|Carrie Fisher'],
  ['The Empire Strikes Back', 1980, 'Irvin Kershner', 'Sci-Fi|Adventure', 'Mark Hamill|Harrison Ford|Carrie Fisher'],
  ['Raiders of the Lost Ark', 1981, 'Steven Spielberg', 'Adventure|Action', 'Harrison Ford|Karen Allen|Paul Freeman'],
  ['Back to the Future', 1985, 'Robert Zemeckis', 'Sci-Fi|Comedy', 'Michael J. Fox|Christopher Lloyd|Lea Thompson'],
  ['The Lion King', 1994, 'Roger Allers', 'Animation|Family', 'Matthew Broderick|James Earl Jones|Jeremy Irons'],
  ['Toy Story', 1995, 'John Lasseter', 'Animation|Family', 'Tom Hanks|Tim Allen|Don Rickles'],
  ['Finding Nemo', 2003, 'Andrew Stanton', 'Animation|Family', 'Albert Brooks|Ellen DeGeneres|Alexander Gould'],
  ['Up', 2009, 'Pete Docter', 'Animation|Adventure', 'Ed Asner|Jordan Nagai|Christopher Plummer'],
  ['WALL-E', 2008, 'Andrew Stanton', 'Animation|Sci-Fi', 'Ben Burtt|Elissa Knight|Jeff Garlin'],
  ['Inside Out', 2015, 'Pete Docter', 'Animation|Family', 'Amy Poehler|Phyllis Smith|Bill Hader'],
  ['Frozen', 2013, 'Chris Buck', 'Animation|Musical', 'Kristen Bell|Idina Menzel|Josh Gad'],
  ['Shrek', 2001, 'Andrew Adamson', 'Animation|Comedy', 'Mike Myers|Eddie Murphy|Cameron Diaz'],
  ['Spirited Away', 2001, 'Hayao Miyazaki', 'Animation|Fantasy', 'Rumi Hiiragi|Miyu Irino|Mari Natsuki'],
  ['The Lord of the Rings: The Fellowship of the Ring', 2001, 'Peter Jackson', 'Fantasy|Adventure', 'Elijah Wood|Ian McKellen|Viggo Mortensen'],
  ['The Lord of the Rings: The Return of the King', 2003, 'Peter Jackson', 'Fantasy|Adventure', 'Elijah Wood|Viggo Mortensen|Ian McKellen'],
  ["Harry Potter and the Sorcerer's Stone", 2001, 'Chris Columbus', 'Fantasy|Family', 'Daniel Radcliffe|Rupert Grint|Emma Watson'],
  ['Gladiator', 2000, 'Ridley Scott', 'Action|Drama', 'Russell Crowe|Joaquin Phoenix|Connie Nielsen'],
  ['Alien', 1979, 'Ridley Scott', 'Horror|Sci-Fi', 'Sigourney Weaver|Tom Skerritt|John Hurt'],
  ['Blade Runner', 1982, 'Ridley Scott', 'Sci-Fi|Thriller', 'Harrison Ford|Rutger Hauer|Sean Young'],
  ['The Terminator', 1984, 'James Cameron', 'Sci-Fi|Action', 'Arnold Schwarzenegger|Linda Hamilton|Michael Biehn'],
  ['Terminator 2: Judgment Day', 1991, 'James Cameron', 'Sci-Fi|Action', 'Arnold Schwarzenegger|Linda Hamilton|Edward Furlong'],
  ['The Silence of the Lambs', 1991, 'Jonathan Demme', 'Thriller|Crime', 'Jodie Foster|Anthony Hopkins|Scott Glenn'],
  ['Se7en', 1995, 'David Fincher', 'Crime|Thriller', 'Brad Pitt|Morgan Freeman|Gwyneth Paltrow'],
  ['The Social Network', 2010, 'David Fincher', 'Drama', 'Jesse Eisenberg|Andrew Garfield|Justin Timberlake'],
  ['Gone Girl', 2014, 'David Fincher', 'Thriller|Mystery', 'Ben Affleck|Rosamund Pike|Neil Patrick Harris'],
  ['Parasite', 2019, 'Bong Joon Ho', 'Thriller|Drama', 'Song Kang-ho|Lee Sun-kyun|Cho Yeo-jeong'],
  ['Get Out', 2017, 'Jordan Peele', 'Horror|Thriller', 'Daniel Kaluuya|Allison Williams|Bradley Whitford'],
  ['The Shining', 1980, 'Stanley Kubrick', 'Horror', 'Jack Nicholson|Shelley Duvall|Danny Lloyd'],
  ['2001: A Space Odyssey', 1968, 'Stanley Kubrick', 'Sci-Fi', 'Keir Dullea|Gary Lockwood|William Sylvester'],
  ['Psycho', 1960, 'Alfred Hitchcock', 'Horror|Thriller', 'Anthony Perkins|Janet Leigh|Vera Miles'],
  ['Rear Window', 1954, 'Alfred Hitchcock', 'Mystery|Thriller', 'James Stewart|Grace Kelly|Wendell Corey'],
  ['Casablanca', 1942, 'Michael Curtiz', 'Romance|Drama', 'Humphrey Bogart|Ingrid Bergman|Paul Henreid'],
  ['The Wizard of Oz', 1939, 'Victor Fleming', 'Fantasy|Musical', 'Judy Garland|Frank Morgan|Ray Bolger'],
  ["Singin' in the Rain", 1952, 'Stanley Donen', 'Musical|Comedy', "Gene Kelly|Donald O'Connor|Debbie Reynolds"],
  ['The Sound of Music', 1965, 'Robert Wise', 'Musical|Family', 'Julie Andrews|Christopher Plummer|Eleanor Parker'],
  ['Mary Poppins', 1964, 'Robert Stevenson', 'Musical|Family', 'Julie Andrews|Dick Van Dyke|David Tomlinson'],
  ['La La Land', 2016, 'Damien Chazelle', 'Musical|Romance', 'Ryan Gosling|Emma Stone|John Legend'],
  ['Whiplash', 2014, 'Damien Chazelle', 'Drama', 'Miles Teller|J.K. Simmons|Paul Reiser'],
  ['The Grand Budapest Hotel', 2014, 'Wes Anderson', 'Comedy', 'Ralph Fiennes|Tony Revolori|F. Murray Abraham'],
  ['Barbie', 2023, 'Greta Gerwig', 'Comedy|Fantasy', 'Margot Robbie|Ryan Gosling|America Ferrera'],
  ['Oppenheimer', 2023, 'Christopher Nolan', 'Drama', 'Cillian Murphy|Emily Blunt|Matt Damon'],
  ['Little Women', 2019, 'Greta Gerwig', 'Drama|Romance', 'Saoirse Ronan|Emma Watson|Florence Pugh'],
  ['Lady Bird', 2017, 'Greta Gerwig', 'Comedy|Drama', 'Saoirse Ronan|Laurie Metcalf|Tracy Letts'],
  ['Everything Everywhere All at Once', 2022, 'Daniel Kwan & Daniel Scheinert', 'Sci-Fi|Comedy', 'Michelle Yeoh|Ke Huy Quan|Stephanie Hsu'],
  ['Mad Max: Fury Road', 2015, 'George Miller', 'Action|Sci-Fi', 'Tom Hardy|Charlize Theron|Nicholas Hoult'],
  ['Top Gun', 1986, 'Tony Scott', 'Action', 'Tom Cruise|Kelly McGillis|Val Kilmer'],
  ['Top Gun: Maverick', 2022, 'Joseph Kosinski', 'Action', 'Tom Cruise|Miles Teller|Jennifer Connelly'],
  ['Mission: Impossible', 1996, 'Brian De Palma', 'Action|Thriller', 'Tom Cruise|Jon Voight|Emmanuelle Béart'],
  ['Die Hard', 1988, 'John McTiernan', 'Action|Thriller', 'Bruce Willis|Alan Rickman|Bonnie Bedelia'],
  ['The Avengers', 2012, 'Joss Whedon', 'Action|Sci-Fi', 'Robert Downey Jr.|Chris Evans|Scarlett Johansson'],
  ['Avengers: Endgame', 2019, 'Anthony & Joe Russo', 'Action|Sci-Fi', 'Robert Downey Jr.|Chris Evans|Mark Ruffalo'],
  ['Iron Man', 2008, 'Jon Favreau', 'Action|Sci-Fi', 'Robert Downey Jr.|Gwyneth Paltrow|Terrence Howard'],
  ['Black Panther', 2018, 'Ryan Coogler', 'Action|Sci-Fi', "Chadwick Boseman|Michael B. Jordan|Lupita Nyong'o"],
  ['Spider-Man: Into the Spider-Verse', 2018, 'Bob Persichetti', 'Animation|Action', 'Shameik Moore|Jake Johnson|Hailee Steinfeld'],
  ['Pirates of the Caribbean: The Curse of the Black Pearl', 2003, 'Gore Verbinski', 'Adventure|Fantasy', 'Johnny Depp|Geoffrey Rush|Orlando Bloom'],
  ['Home Alone', 1990, 'Chris Columbus', 'Comedy|Family', 'Macaulay Culkin|Joe Pesci|Daniel Stern'],
  ['Mean Girls', 2004, 'Mark Waters', 'Comedy', 'Lindsay Lohan|Rachel McAdams|Tina Fey'],
  ['Clueless', 1995, 'Amy Heckerling', 'Comedy|Romance', 'Alicia Silverstone|Stacey Dash|Paul Rudd'],
  ['The Devil Wears Prada', 2006, 'David Frankel', 'Comedy|Drama', 'Meryl Streep|Anne Hathaway|Emily Blunt'],
  ['Legally Blonde', 2001, 'Robert Luketic', 'Comedy|Romance', 'Reese Witherspoon|Luke Wilson|Selma Blair'],
  ['Superbad', 2007, 'Greg Mottola', 'Comedy', 'Jonah Hill|Michael Cera|Christopher Mintz-Plasse'],
  ['The Hangover', 2009, 'Todd Phillips', 'Comedy', 'Bradley Cooper|Ed Helms|Zach Galifianakis'],
  ['Bridesmaids', 2011, 'Paul Feig', 'Comedy', 'Kristen Wiig|Maya Rudolph|Rose Byrne'],
  ['Ghostbusters', 1984, 'Ivan Reitman', 'Comedy|Fantasy', 'Bill Murray|Dan Aykroyd|Sigourney Weaver'],
  ['Groundhog Day', 1993, 'Harold Ramis', 'Comedy|Fantasy', 'Bill Murray|Andie MacDowell|Chris Elliott'],
  ["Ferris Bueller's Day Off", 1986, 'John Hughes', 'Comedy', 'Matthew Broderick|Alan Ruck|Mia Sara'],
  ['The Breakfast Club', 1985, 'John Hughes', 'Comedy|Drama', 'Emilio Estevez|Molly Ringwald|Judd Nelson'],
  ['Pretty Woman', 1990, 'Garry Marshall', 'Romance|Comedy', 'Julia Roberts|Richard Gere|Laura San Giacomo'],
  ['Notting Hill', 1999, 'Roger Michell', 'Romance|Comedy', 'Julia Roberts|Hugh Grant|Rhys Ifans'],
  ['The Notebook', 2004, 'Nick Cassavetes', 'Romance|Drama', 'Ryan Gosling|Rachel McAdams|Gena Rowlands'],
  ['When Harry Met Sally...', 1989, 'Rob Reiner', 'Romance|Comedy', 'Billy Crystal|Meg Ryan|Carrie Fisher'],
  ['The Princess Bride', 1987, 'Rob Reiner', 'Fantasy|Adventure', 'Cary Elwes|Robin Wright|Mandy Patinkin'],
  ['Dirty Dancing', 1987, 'Emile Ardolino', 'Romance|Drama', 'Patrick Swayze|Jennifer Grey|Jerry Orbach'],
  ['Grease', 1978, 'Randal Kleiser', 'Musical|Romance', 'John Travolta|Olivia Newton-John|Stockard Channing'],
  ['Rocky', 1976, 'John G. Avildsen', 'Drama', 'Sylvester Stallone|Talia Shire|Burt Young'],
  ['Good Will Hunting', 1997, 'Gus Van Sant', 'Drama', 'Matt Damon|Robin Williams|Ben Affleck'],
  ['Dead Poets Society', 1989, 'Peter Weir', 'Drama', 'Robin Williams|Ethan Hawke|Robert Sean Leonard'],
  ['The Truman Show', 1998, 'Peter Weir', 'Comedy|Drama', 'Jim Carrey|Laura Linney|Ed Harris'],
  ['Catch Me If You Can', 2002, 'Steven Spielberg', 'Crime|Drama', 'Leonardo DiCaprio|Tom Hanks|Christopher Walken'],
  ['The Wolf of Wall Street', 2013, 'Martin Scorsese', 'Comedy|Crime', 'Leonardo DiCaprio|Jonah Hill|Margot Robbie'],
  ['The Departed', 2006, 'Martin Scorsese', 'Crime|Thriller', 'Leonardo DiCaprio|Matt Damon|Jack Nicholson'],
  ['Django Unchained', 2012, 'Quentin Tarantino', 'Western|Drama', 'Jamie Foxx|Christoph Waltz|Leonardo DiCaprio'],
  ['Inglourious Basterds', 2009, 'Quentin Tarantino', 'War|Drama', 'Brad Pitt|Christoph Waltz|Mélanie Laurent'],
  ['Kill Bill: Volume 1', 2003, 'Quentin Tarantino', 'Action|Crime', 'Uma Thurman|Lucy Liu|Vivica A. Fox'],
  ['No Country for Old Men', 2007, 'Joel & Ethan Coen', 'Crime|Thriller', 'Josh Brolin|Javier Bardem|Tommy Lee Jones'],
  ['Fargo', 1996, 'Joel & Ethan Coen', 'Crime|Comedy', 'Frances McDormand|William H. Macy|Steve Buscemi'],
  ['The Big Lebowski', 1998, 'Joel & Ethan Coen', 'Comedy|Crime', 'Jeff Bridges|John Goodman|Julianne Moore'],
  ['Eternal Sunshine of the Spotless Mind', 2004, 'Michel Gondry', 'Romance|Sci-Fi', 'Jim Carrey|Kate Winslet|Kirsten Dunst'],
  ['Amélie', 2001, 'Jean-Pierre Jeunet', 'Comedy|Romance', 'Audrey Tautou|Mathieu Kassovitz|Rufus'],
  ['Slumdog Millionaire', 2008, 'Danny Boyle', 'Drama|Romance', 'Dev Patel|Freida Pinto|Anil Kapoor'],
  ['Life of Pi', 2012, 'Ang Lee', 'Adventure|Drama', 'Suraj Sharma|Irrfan Khan|Rafe Spall'],
  ['Crouching Tiger, Hidden Dragon', 2000, 'Ang Lee', 'Action|Fantasy', 'Chow Yun-fat|Michelle Yeoh|Zhang Ziyi'],
  ['Black Swan', 2010, 'Darren Aronofsky', 'Thriller|Drama', 'Natalie Portman|Mila Kunis|Vincent Cassel'],
  ['The Sixth Sense', 1999, 'M. Night Shyamalan', 'Thriller|Mystery', 'Bruce Willis|Haley Joel Osment|Toni Collette'],
  ['A Quiet Place', 2018, 'John Krasinski', 'Horror|Sci-Fi', 'Emily Blunt|John Krasinski|Millicent Simmonds'],
  ['Knives Out', 2019, 'Rian Johnson', 'Mystery|Comedy', 'Daniel Craig|Chris Evans|Ana de Armas'],
  ['Dune', 2021, 'Denis Villeneuve', 'Sci-Fi|Adventure', 'Timothée Chalamet|Rebecca Ferguson|Oscar Isaac'],
  ['Arrival', 2016, 'Denis Villeneuve', 'Sci-Fi|Drama', 'Amy Adams|Jeremy Renner|Forest Whitaker'],
  ['The Hunger Games', 2012, 'Gary Ross', 'Sci-Fi|Adventure', 'Jennifer Lawrence|Josh Hutcherson|Liam Hemsworth'],
  ['Twilight', 2008, 'Catherine Hardwicke', 'Fantasy|Romance', 'Kristen Stewart|Robert Pattinson|Billy Burke'],
  ['Joker', 2019, 'Todd Phillips', 'Crime|Drama', 'Joaquin Phoenix|Robert De Niro|Zazie Beetz'],
  ['Coco', 2017, 'Lee Unkrich', 'Animation|Family', 'Anthony Gonzalez|Gael García Bernal|Benjamin Bratt'],
  ['Moana', 2016, 'Ron Clements', 'Animation|Musical', 'Auliʻi Cravalho|Dwayne Johnson|Rachel House'],
  ['Ratatouille', 2007, 'Brad Bird', 'Animation|Comedy', 'Patton Oswalt|Ian Holm|Lou Romano'],
  ['The Incredibles', 2004, 'Brad Bird', 'Animation|Action', 'Craig T. Nelson|Holly Hunter|Samuel L. Jackson'],
  ['Beauty and the Beast', 1991, 'Gary Trousdale', 'Animation|Musical', "Paige O'Hara|Robby Benson|Richard White"],
  ['Aladdin', 1992, 'Ron Clements', 'Animation|Musical', 'Scott Weinger|Robin Williams|Linda Larkin'],
  ['Pride & Prejudice', 2005, 'Joe Wright', 'Romance|Drama', 'Keira Knightley|Matthew Macfadyen|Brenda Blethyn'],
  ['Love Actually', 2003, 'Richard Curtis', 'Romance|Comedy', 'Hugh Grant|Emma Thompson|Colin Firth'],
  ['The Lego Movie', 2014, 'Phil Lord', 'Animation|Comedy', 'Chris Pratt|Elizabeth Banks|Will Arnett'],
  ['Guardians of the Galaxy', 2014, 'James Gunn', 'Action|Sci-Fi', 'Chris Pratt|Zoe Saldaña|Dave Bautista'],
  ['Jumanji', 1995, 'Joe Johnston', 'Adventure|Fantasy', 'Robin Williams|Kirsten Dunst|Bonnie Hunt'],
  ['Mrs. Doubtfire', 1993, 'Chris Columbus', 'Comedy|Family', 'Robin Williams|Sally Field|Pierce Brosnan'],
].map(([t, y, d, g, c]) => ({ t, y, d, g: g.split('|'), c: c.split('|') }));

// Movie posters come from Wikipedia (the film's article picture), looked up by title and year.
// Results are remembered on this device, so each poster is only looked up once.
const Posters = (() => {
  const KEY = 'dd-posters-v1';
  let cache = {}; try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) {} };
  const pending = {};
  return {
    get: (m) => cache[m.t],
    forget: (t) => { cache[t] = ''; keep(); },
    load(m) {
      if (cache[m.t] !== undefined) return Promise.resolve(cache[m.t]);
      if (pending[m.t]) return pending[m.t];
      const q = `"${m.t.replace(/"/g, '')}" ${m.y} hastemplate:"Infobox film"`;
      const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=320&gsrsearch=' + encodeURIComponent(q);
      return (pending[m.t] = fetch(url).then((r) => r.json()).then((d) => {
        const page = Object.values(d?.query?.pages || {})[0];
        cache[m.t] = page?.thumbnail?.source || ''; keep(); return cache[m.t];
      }).catch(() => '' /* offline: try again next time */).finally(() => delete pending[m.t]));
    },
  };
})();

function reel() {
  const pool = shuffle(MOVIES, rng(1234)), ans = pool[(DAY - 1) % pool.length], MAX = 8;
  const saved = store.get('reel');
  let gs = saved ? saved.gs : [], done = !!(saved && saved.done);
  // Every miss unlocks one more credit about the mystery movie.
  const CREDS = [['Genre', ans.g.join(' · ')], ['Decade', Math.floor(ans.y / 10) * 10 + 's'], ['Supporting', ans.c[2]], ['Director', ans.d], ['Co-star', ans.c[1]], ['Lead', ans.c[0]], ['Year', ans.y]];
  $('main').innerHTML = `<div class="ghead"><h2>Movie Night <small>#${DAY}</small></h2><p>Guess today's movie in 8 tries. Each guess shows what it shares with the mystery movie, and every miss unlocks a new clue.</p></div>
   <div class="ac"><label class="sr" for="mIn">Movie title</label><input id="mIn" autocomplete="off" placeholder="Search for a movie…" role="combobox" aria-expanded="false" aria-controls="mOpts"><ul class="opts" id="mOpts" role="listbox" hidden></ul></div>
   <p class="msg" id="mMsg" aria-live="polite" style="margin-bottom:0"></p>
   <div class="creds" id="creds"></div>
   <div class="mkey"><span><i style="background:var(--hit)"></i>Match</span><span><i style="background:var(--near)"></i>Close: within 5 years, or in the cast in a different role</span><span><i style="background:var(--tile2)"></i>No match</span></div>
   <div class="mcards" id="gl"></div><div id="mRes"></div>`;
  const byT = (t) => MOVIES.find((m) => m.t === t);
  const ini = (n) => n.replace(/\(.*?\)/g, '').split(/[\s&-]+/).filter(Boolean).map((w) => w[0]).filter((c) => /[A-Za-zÀ-ÿ]/.test(c)).slice(0, 2).join('').toUpperCase();
  const short = (n) => { const p = n.split(' '); return p.length > 1 && !n.includes('&') ? p[0][0] + '. ' + p.slice(1).join(' ') : n; };
  const ansCast = new Set(ans.c);
  function person(name, role) {
    // role: 0 lead, 1 co-star, 2 supporting, 'd' director
    let cls = '';
    if (role === 'd') cls = name === ans.d ? 'h' : '';
    else if (ans.c[role] === name) cls = 'h';
    else if (ansCast.has(name)) cls = 'n';
    return `<div class="per ${cls}"><div class="av" aria-hidden="true">${esc(ini(name))}</div>${esc(short(name))}</div>`;
  }
  const GCOL = { Drama: ['#3b4a7a', '#1c2340', '🎭'], Crime: ['#5a2330', '#1d0c10', '🔫'], Action: ['#a8432a', '#3a140b', '💥'], 'Sci-Fi': ['#1f6f86', '#0b2430', '🚀'], Romance: ['#b3506e', '#3b1424', '💘'], Adventure: ['#3f7a3a', '#132812', '🧭'], Family: ['#d08a2e', '#4a2c0b', '🏠'], Animation: ['#2f8fb8', '#0e2f40', '✏️'], Thriller: ['#3a3a46', '#111116', '🔪'], Horror: ['#5b1a1a', '#0d0505', '👻'], War: ['#5b5b38', '#1b1b0e', '🎖️'], Fantasy: ['#6d4a9c', '#201431', '🐉'], Comedy: ['#e0a63a', '#5a3a0c', '😂'], Musical: ['#c2477f', '#3a0f26', '🎵'], Mystery: ['#36536b', '#0f1a24', '🔍'], Western: ['#a0662f', '#3a220c', '🤠'] };
  // The real poster, from Wikipedia, once it's loaded; until then (or if there isn't one) a genre-coloured stand-in.
  const poster = (m) => {
    const url = Posters.get(m);
    if (url) return `<div class="poster img" aria-hidden="true"><img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-t="${esc(m.t)}"></div>`;
    const [a, b, e] = GCOL[m.g[0]] || ['#335', '#112', '🎬'];
    return `<div class="poster" aria-hidden="true" style="background:linear-gradient(160deg,${a},${b})"><em>${e}</em><span>${esc(m.t.length > 34 ? m.t.slice(0, 32) + '…' : m.t)}</span><small>${m.y}</small></div>`;
  };
  function card(t) {
    const m = byT(t), win = t === ans.t;
    const yc = m.y === ans.y ? 'h' : Math.abs(m.y - ans.y) <= 5 ? 'n' : '';
    const arrow = m.y === ans.y ? '' : m.y < ans.y ? ' ↑' : ' ↓';
    const dec = Math.floor(m.y / 10) === Math.floor(ans.y / 10);
    const gShared = m.g.filter((g) => ans.g.includes(g)).length;
    return `<article class="mc ${win ? 'win' : ''} ${t === gs[gs.length - 1] ? 'new' : ''}"><div class="mtop">${poster(m)}<div><div class="mh"><h3>${esc(m.t)}</h3><small>${win ? 'Correct' : 'Guess ' + (gs.indexOf(t) + 1)}</small></div>
      <div class="pills">${m.g.map((g) => `<span class="pill ${ans.g.includes(g) ? 'h' : ''}">${esc(g)}</span>`).join('')}</div>
      <div class="stats"><div class="st ${yc}"><div class="cap">Year</div><b>${m.y}${arrow}</b></div><div class="st ${dec ? 'h' : ''}"><div class="cap">Decade</div><b>${Math.floor(m.y / 10) * 10}s</b></div><div class="st ${gShared === ans.g.length && m.g.length === ans.g.length ? 'h' : gShared ? 'n' : ''}"><div class="cap">Genres shared</div><b>${gShared} of ${ans.g.length}</b></div></div></div></div>
      <div class="people"><div class="grp"><div class="cap">Director</div><div class="ppl">${person(m.d, 'd')}</div></div><div class="grp"><div class="cap">Lead</div><div class="ppl">${person(m.c[0], 0)}</div></div><div class="grp"><div class="cap">Supporting</div><div class="ppl">${person(m.c[1], 1)}${person(m.c[2], 2)}</div></div></div></article>`;
  }
  function draw() {
    const misses = gs.filter((t) => t !== ans.t).length, shown = done ? CREDS.length : Math.min(misses, CREDS.length);
    $('creds').innerHTML = `<span class="cap" style="align-self:center;margin-right:4px">Clues</span>` + CREDS.map(([k, v], i) => `<div class="cr ${i < shown ? 'on' : ''}"><b>${k}</b>${i < shown ? esc(v) : 'Miss ' + (i + 1)}</div>`).join('');
    $('gl').innerHTML = [...gs].reverse().map(card).join('');
    // Fetch any posters we don't have yet, then redraw once they arrive.
    const need = gs.map(byT).filter((m) => Posters.get(m) === undefined);
    if (done && !gs.includes(ans.t) && Posters.get(ans) === undefined) need.push(ans);
    if (need.length) Promise.all(need.map(Posters.load)).then((got) => { if (got.some(Boolean) && $('gl') && current === 'reel') draw(); });
    $('gl').querySelectorAll('img[data-t]').forEach((im) => im.addEventListener('error', () => { Posters.forget(im.dataset.t); draw(); }, { once: true }));
    if ($('ansPoster')) $('ansPoster').innerHTML = poster(ans);
    $('mIn').disabled = done;
    $('mIn').placeholder = done ? 'Come back tomorrow' : `Guess ${gs.length + 1} of ${MAX}: search for a movie…`;
  }
  const save = () => store.set('reel', { gs, done, score: done && gs.includes(ans.t) ? gs.length : null });
  function finish() {
    done = true; save(); draw();
    const won = gs.includes(ans.t);
    sound(won);
    const share = `Movie Night #${DAY} ${won ? gs.length : 'X'}/${MAX}\n${gs.map((t) => (t === ans.t ? '🟩' : '🟥')).join('')}`;
    showResult($('mRes'), won ? `${ans.t} in ${gs.length}` : `It was ${ans.t} (${ans.y})`, won ? `Got it in ${gs.length} of ${MAX}.` : 'New movie tomorrow.', share, 'reel', won ? gs.length : 9);
    if (!won) { $('mRes').querySelector('.result').insertAdjacentHTML('afterbegin', '<div class="ansposter" id="ansPoster"></div>'); $('ansPoster').innerHTML = poster(ans); }
    $('mRes').scrollIntoView({ block: 'nearest' });
  }
  function guess(t) {
    if (done || !t) return;
    if (gs.includes(t)) { $('mMsg').textContent = 'You already guessed that one.'; return; }
    gs.push(t); $('mIn').value = ''; closeOpts(); $('mMsg').textContent = '';
    if (t === ans.t || gs.length >= MAX) finish(); else { sound('bad'); save(); draw(); }
  }
  let act = -1, matches = [];
  const closeOpts = () => { if (!$('mOpts')) return; $('mOpts').hidden = true; $('mIn').setAttribute('aria-expanded', 'false'); act = -1; };
  function openOpts() {
    const q = norm($('mIn').value);
    if (!q) return closeOpts();
    matches = MOVIES.filter((m) => norm(m.t).includes(q) && !gs.includes(m.t)).slice(0, 8);
    $('mOpts').innerHTML = matches.map((m, i) => `<li role="option" id="o${i}" data-t="${esc(m.t)}" aria-selected="${i === act}">${esc(m.t)} <small>${m.y}</small></li>`).join('') || '<li><small>No movie by that name in the list</small></li>';
    $('mOpts').hidden = false; $('mIn').setAttribute('aria-expanded', 'true');
  }
  $('mIn').addEventListener('input', () => { act = -1; openOpts(); });
  $('mIn').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!matches.length) return; act = (act + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length; openOpts(); }
    if (e.key === 'Enter') { e.preventDefault(); const m = matches[act >= 0 ? act : 0]; if (m && !$('mOpts').hidden) guess(m.t); else $('mMsg').textContent = 'Pick a movie from the list.'; }
    if (e.key === 'Escape') closeOpts();
  });
  $('mOpts').addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-t]'); if (li) { e.preventDefault(); guess(li.dataset.t); } });
  $('mIn').addEventListener('blur', () => setTimeout(closeOpts, 120));
  draw(); if (done) finish();
}

/* ---------- 5. Top 5 ---------- */
// Everything a player might reasonably guess for each kind of list. Guesses are picked from these,
// so a typo never costs a strike, and a real answer that just isn't in the top 5 does.
const COUNTRIES = 'Afghanistan|Albania|Algeria|Andorra|Angola|Antigua and Barbuda|Argentina|Armenia|Australia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia and Herzegovina|Botswana|Brazil|Brunei|Bulgaria|Burkina Faso|Burundi|Cambodia|Cameroon|Canada|Cape Verde|Central African Republic|Chad|Chile|China|Colombia|Comoros|DR Congo|Republic of the Congo|Costa Rica|Croatia|Cuba|Cyprus|Czechia|Denmark|Djibouti|Dominica|Dominican Republic|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Fiji|Finland|France|Gabon|Gambia|Georgia|Germany|Ghana|Greece|Grenada|Guatemala|Guinea|Guinea-Bissau|Guyana|Haiti|Honduras|Hungary|Iceland|India|Indonesia|Iran|Iraq|Ireland|Israel|Italy|Ivory Coast|Jamaica|Japan|Jordan|Kazakhstan|Kenya|Kiribati|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta|Marshall Islands|Mauritania|Mauritius|Mexico|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique|Myanmar|Namibia|Nauru|Nepal|Netherlands|New Zealand|Nicaragua|Niger|Nigeria|North Korea|North Macedonia|Norway|Oman|Pakistan|Palau|Panama|Papua New Guinea|Paraguay|Peru|Philippines|Poland|Portugal|Qatar|Romania|Russia|Rwanda|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|Samoa|San Marino|Sao Tome and Principe|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Singapore|Slovakia|Slovenia|Solomon Islands|Somalia|South Africa|South Korea|South Sudan|Spain|Sri Lanka|Sudan|Suriname|Sweden|Switzerland|Syria|Taiwan|Tajikistan|Tanzania|Thailand|Timor-Leste|Togo|Tonga|Trinidad and Tobago|Tunisia|Turkey|Turkmenistan|Tuvalu|Uganda|Ukraine|United Arab Emirates|United Kingdom|United States|Uruguay|Uzbekistan|Vanuatu|Vatican City|Venezuela|Vietnam|Yemen|Zambia|Zimbabwe|Greenland|Kosovo|Palestine|Western Sahara';
const AFRICA = 'Algeria|Angola|Benin|Botswana|Burkina Faso|Burundi|Cameroon|Cape Verde|Central African Republic|Chad|Comoros|DR Congo|Republic of the Congo|Djibouti|Egypt|Equatorial Guinea|Eritrea|Eswatini|Ethiopia|Gabon|Gambia|Ghana|Guinea|Guinea-Bissau|Ivory Coast|Kenya|Lesotho|Liberia|Libya|Madagascar|Malawi|Mali|Mauritania|Mauritius|Morocco|Mozambique|Namibia|Niger|Nigeria|Rwanda|Sao Tome and Principe|Senegal|Seychelles|Sierra Leone|Somalia|South Africa|South Sudan|Sudan|Tanzania|Togo|Tunisia|Uganda|Zambia|Zimbabwe|Western Sahara';
const STATES = 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming';
const POOLS = {
  countries: COUNTRIES, africa: AFRICA, states: STATES,
  planets: 'Mercury|Venus|Earth|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto',
  rivers: 'Nile|Amazon|Yangtze|Mississippi–Missouri|Mississippi|Missouri|Yenisei|Yellow River|Ob|Paraná|Congo|Amur|Lena|Mekong|Mackenzie|Niger|Volga|Murray|Danube|Ganges|Indus|Brahmaputra|Rio Grande|Zambezi|Euphrates|Colorado|Yukon|St. Lawrence|Rhine|Tigris|Orinoco|Thames|Columbia|Ohio',
  mountains: 'Everest|K2|Kangchenjunga|Lhotse|Makalu|Cho Oyu|Dhaulagiri|Manaslu|Nanga Parbat|Annapurna|Gasherbrum I|Broad Peak|Shishapangma|Aconcagua|Denali|Kilimanjaro|Mont Blanc|Elbrus|Matterhorn|Mount Fuji|Mount Rainier|Vinson|Mount Kenya|Ojos del Salado',
  moons: 'Ganymede|Titan|Callisto|Io|The Moon|Europa|Triton|Titania|Rhea|Oberon|Iapetus|Charon|Umbriel|Ariel|Dione|Tethys|Enceladus|Miranda|Phobos|Deimos|Mimas|Hyperion|Proteus|Nereid',
  provinces: 'Ontario|Quebec|British Columbia|Alberta|Manitoba|Saskatchewan|Nova Scotia|New Brunswick|Newfoundland and Labrador|Prince Edward Island|Northwest Territories|Yukon|Nunavut',
  lakes: 'Caspian Sea|Lake Superior|Lake Victoria|Lake Huron|Lake Michigan|Lake Tanganyika|Lake Baikal|Great Bear Lake|Lake Malawi|Great Slave Lake|Lake Erie|Lake Winnipeg|Lake Ontario|Lake Ladoga|Lake Balkhash|Lake Titicaca|Aral Sea|Lake Tahoe|Great Salt Lake|Lake Geneva|Dead Sea|Lake Chad',
  islands: 'Greenland|New Guinea|Borneo|Madagascar|Baffin Island|Sumatra|Honshu|Victoria Island|Great Britain|Ellesmere Island|Sulawesi|South Island|Java|North Island|Luzon|Newfoundland|Cuba|Iceland|Mindanao|Ireland|Hokkaido|Hispaniola|Sakhalin|Sri Lanka|Tasmania|Hawaii|Australia',
  continents: 'Asia|Africa|North America|South America|Antarctica|Europe|Australia',
  elements: 'Oxygen|Silicon|Aluminium|Iron|Calcium|Sodium|Magnesium|Potassium|Titanium|Hydrogen|Phosphorus|Manganese|Fluorine|Barium|Carbon|Strontium|Sulfur|Zirconium|Chlorine|Chromium|Nickel|Copper|Zinc|Nitrogen|Helium|Gold|Silver|Lead|Tin|Uranium|Neon|Argon',
};
// [question, kind of answer, the five in order]. "Name|alt|alt" lists other spellings that count.
const TOP5 = [
  ['Largest countries by area', 'countries', ['Russia', 'Canada', 'United States|usa|us|america|unitedstatesofamerica', 'China', 'Brazil']],
  ['Most populous countries', 'countries', ['India', 'China', 'United States|usa|us|america|unitedstatesofamerica', 'Indonesia', 'Pakistan']],
  ['Largest planets in our solar system', 'planets', ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Earth']],
  ['Longest rivers in the world', 'rivers', ['Nile', 'Amazon', 'Yangtze|changjiang', 'Mississippi–Missouri|mississippi|missouri|mississippimissouri', 'Yenisei|yenisey']],
  ['Tallest mountains on Earth', 'mountains', ['Everest|mounteverest|mteverest', 'K2', 'Kangchenjunga|kanchenjunga', 'Lhotse', 'Makalu']],
  ['Largest US states by area', 'states', ['Alaska', 'Texas', 'California', 'Montana', 'New Mexico']],
  ['Most populous US states', 'states', ['California', 'Texas', 'Florida', 'New York', 'Pennsylvania']],
  ['Largest moons in our solar system', 'moons', ['Ganymede', 'Titan', 'Callisto', 'Io', 'The Moon|moon|earthsmoon|luna']],
  ['Most populous Canadian provinces', 'provinces', ['Ontario', 'Quebec', 'British Columbia|bc', 'Alberta', 'Manitoba']],
  ['Largest countries in Africa by area', 'africa', ['Algeria', 'DR Congo|drc|congo|democraticrepublicofthecongo|drcongo', 'Sudan', 'Libya', 'Chad']],
  ['Smallest countries in the world', 'countries', ['Vatican City|vatican', 'Monaco', 'Nauru', 'Tuvalu', 'San Marino']],
  ['Largest lakes in the world', 'lakes', ['Caspian Sea|caspian', 'Lake Superior|superior', 'Lake Victoria|victoria', 'Lake Huron|huron', 'Lake Michigan|michigan']],
  ['Largest islands in the world', 'islands', ['Greenland', 'New Guinea|newguinea|papuanewguinea', 'Borneo', 'Madagascar', 'Baffin Island|baffin']],
  ['Largest continents by area', 'continents', ['Asia', 'Africa', 'North America', 'South America', 'Antarctica']],
  ['Most common elements in Earth\'s crust', 'elements', ['Oxygen', 'Silicon', 'Aluminium|aluminum', 'Iron', 'Calcium']],
];
// How many letters apart two words are (typos, swapped or missing letters).
function editDist(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), pp = null;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
    }
    pp = prev; prev = cur;
  }
  return prev[b.length];
}
const typoOk = (len) => (len <= 3 ? 0 : len <= 6 ? 1 : 2);

function top5() {
  const [q, kind, raw] = TOP5[(DAY - 1) % TOP5.length];
  const items = raw.map((s) => { const [name, ...alts] = s.split('|'); return { name, keys: new Set([name, ...alts].map(norm)) }; });
  // Options to pick from: the kind's list, plus the answers themselves.
  const opts = []; const seen = new Set();
  const addOpt = (name, keys) => { const k = norm(name); if (seen.has(k)) return; seen.add(k); opts.push({ name, keys: keys || new Set([k, k.replace(/^(the|lake|mount|mt)/, '')]) }); };
  items.forEach((it) => addOpt(it.name, it.keys));
  POOLS[kind].split('|').forEach((n) => addOpt(n));
  opts.sort((a, b) => a.name.localeCompare(b.name));
  const saved = store.get('top5');
  let found = saved ? saved.found : [], wrong = saved ? saved.wrong : [], done = !!(saved && saved.done);
  const STRIKES = 3;
  $('main').innerHTML = `<div class="ghead"><h2>Top 5 <small>#${DAY}</small></h2><p>Name all five, in any order. Pick from the list as you type; spelling slips are fixed for you. Three wrong answers and you're out.</p></div>
   <div class="card"><div class="cap">Today's list</div><div class="rb-prompt" style="margin-bottom:16px">${esc(q)}</div>
   <form id="tf" class="row" autocomplete="off"><div class="ac" style="flex:1;min-width:180px"><label class="sr" for="tIn">Your answer</label><input id="tIn" autocomplete="off" placeholder="Type or tap to pick (${opts.length} options)" role="combobox" aria-expanded="false" aria-controls="tOpts"><ul class="opts" id="tOpts" role="listbox" hidden></ul></div><button class="solid">Guess</button><button type="button" class="link" id="giveUp">Give up</button></form>
   <p class="msg" id="tMsg" aria-live="polite"></p><div class="strikes" id="strk"></div><div class="wrong" id="wr"></div><div class="t5" id="slots"></div></div><div id="tRes"></div>`;
  function draw() {
    $('slots').innerHTML = items.map((it, i) => { const got = found.includes(i); return `<div class="slot ${got ? 'got' : done ? 'missed' : ''}"><span class="n">${i + 1}</span><span class="a">${got || done ? esc(it.name) : ''}</span></div>`; }).join('');
    $('strk').innerHTML = 'Strikes ' + Array.from({ length: STRIKES }, (_, i) => `<i class="${i < wrong.length ? 'on' : ''}">✕</i>`).join('');
    $('wr').innerHTML = wrong.map((w) => `<span>${esc(w)}</span>`).join('');
    $('tIn').disabled = done; $('giveUp').hidden = done;
    if (done) closeOpts();
  }
  const save = () => store.set('top5', { found, wrong, done, score: found.length });
  function finish() {
    done = true; save(); draw();
    sound(found.length >= 3);
    const share = `Top 5 #${DAY} ${found.length}/5\n${items.map((_, i) => (found.includes(i) ? '🟩' : '⬛')).join('')}`;
    showResult($('tRes'), `${found.length} of 5`, found.length === 5 ? 'Full list.' : 'The full list is above.', share, 'top5', found.length);
  }
  const used = (o) => wrong.some((w) => norm(w) === norm(o.name)) || items.some((it, i) => found.includes(i) && [...o.keys].some((k) => it.keys.has(k)));
  // The option a typed answer means: exact first, then the closest spelling.
  function resolve(v) {
    const k = norm(v); if (!k) return null;
    const exact = opts.find((o) => o.keys.has(k)); if (exact) return exact;
    let best = null, bd = 9;
    for (const o of opts) for (const key of o.keys) { const d = editDist(k, key); if (d < bd) { bd = d; best = o; } }
    return best && bd <= typoOk(k.length) ? best : null;
  }
  let act = -1, matches = [];
  function closeOpts() { if (!$('tOpts')) return; $('tOpts').hidden = true; $('tIn').setAttribute('aria-expanded', 'false'); act = -1; }
  function openOpts() {
    if (done) return;
    const k = norm($('tIn').value);
    const left = opts.filter((o) => !used(o));
    matches = !k ? left : left.filter((o) => norm(o.name).includes(k));
    if (k && !matches.length) { const r = resolve($('tIn').value); if (r && !used(r)) matches = [r]; }
    $('tOpts').innerHTML = matches.map((o, i) => `<li role="option" data-i="${opts.indexOf(o)}" aria-selected="${i === act}">${esc(o.name)}</li>`).join('') || '<li><small>Nothing like that on the list</small></li>';
    $('tOpts').hidden = false; $('tIn').setAttribute('aria-expanded', 'true');
    const a = $('tOpts').children[act]; if (a) a.scrollIntoView({ block: 'nearest' });
  }
  function guess(o) {
    closeOpts(); $('tIn').value = '';
    if (used(o)) { $('tMsg').textContent = 'You already tried that.'; return; }
    const i = items.findIndex((it) => [...o.keys].some((k) => it.keys.has(k)));
    if (i >= 0) {
      found.push(i); $('tMsg').textContent = `Yes! ${items[i].name} is #${i + 1}.`;
      if (found.length === 5) return finish();
      sound('good');
    } else {
      wrong.push(o.name); $('tMsg').textContent = `${o.name} isn't in the top 5.`;
      $('tIn').classList.remove('shake'); void $('tIn').offsetWidth; $('tIn').classList.add('shake');
      if (wrong.length >= STRIKES) return finish();
      sound('bad');
    }
    save(); draw();
  }
  $('tIn').addEventListener('input', () => { act = -1; $('tMsg').textContent = ''; openOpts(); });
  $('tIn').addEventListener('focus', openOpts);
  $('tIn').addEventListener('click', openOpts);
  $('tIn').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if ($('tOpts').hidden) openOpts(); if (!matches.length) return; act = (act + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length; openOpts(); }
    if (e.key === 'Escape') closeOpts();
  });
  $('tOpts').addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); guess(opts[+li.dataset.i]); } });
  $('tIn').addEventListener('blur', () => setTimeout(closeOpts, 150));
  $('tf').onsubmit = (e) => {
    e.preventDefault(); if (done) return;
    const v = $('tIn').value.trim();
    const o = act >= 0 && matches[act] ? matches[act] : resolve(v) || (matches.length === 1 && v ? matches[0] : null);
    if (!v && !o) return;
    if (!o) { $('tMsg').textContent = `Hmm, "${v}" isn't one of the options. Pick one from the list.`; sound('tap'); openOpts(); return; }
    guess(o);
  };
  $('giveUp').onclick = finish;
  draw(); if (done) finish();
}

/* ---------- 5. Rare Wood ---------- */
// Five prompts, one letter a day. Every answer has to start with the letter, and the rarer the word, the more it scores.
// The prompts and word lists are big, so rare-words.js is only fetched when this game is opened.
const WOODS = [['Twig', 20, '🟫'], ['Pine', 35, '🟨'], ['Oak', 50, '🟧'], ['Walnut', 65, '🟥'], ['Mahogany', 80, '🟪'], ['Ebony', 100, '🟦']];
const RARE_SECS = 30;
let rareLoad = null;
const loadRare = () => rareLoad || (rareLoad = new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'rare-words.js'; s.onload = () => ok(window.DD_RARE);
  s.onerror = () => { rareLoad = null; s.remove(); no(new Error('offline')); };
  document.head.append(s);
}));
function rareWood() {
  const head = (letter) => `<div class="ghead"><h2>Rare Wood <small>#${DAY}</small></h2><p>Five prompts, ${RARE_SECS} seconds each. Every answer must start with ${letter ? `<b>${letter}</b>` : "today's letter"}, and rarer words score more.</p></div>`;
  let gone = false, timer = null;
  cleanup = () => { gone = true; clearInterval(timer); };
  $('main').innerHTML = head() + '<div class="card" id="rw"><p class="msg">Chopping the wood…</p></div><div id="rRes"></div>';
  loadRare().then((data) => { if (!gone) play(data); }, () => {
    if (gone) return;
    $('rw').innerHTML = '<p class="msg">Couldn\'t load today\'s prompts. Check your connection.</p><button type="button" class="solid" id="rAgain">Try again</button>';
    $('rAgain').onclick = () => show('rare');
  });

  function play(data) {
    const code = data.days[(DAY - 1) % data.days.length], L = code[0].toUpperCase();
    const cats = [...code.slice(1)].map((c) => data.cats[c < 'a' ? c.charCodeAt(0) - 65 : c.charCodeAt(0) - 71]);
    const startsRight = (k) => k[0] === code[0];
    // Per prompt: known = answers most people could think of (also used to fix spelling), all = everything accepted.
    const books = cats.map((c) => {
      const known = [], all = new Map();
      c.k.forEach((t, tier) => t.split('|').forEach((w) => { const k = norm(w); if (k && startsRight(k)) { known.push({ w, k, tier }); all.set(k, tier); } }));
      c.x.forEach((t, tier) => t.split('|').forEach((k) => { if (k && startsRight(k) && !all.has(k)) all.set(k, tier); }));
      return { known, all };
    });
    // at = when the open prompt started, so reloading the page doesn't give more time. res = finished prompts ({a, k, t}, or t: -1 for none).
    const st = Object.assign({ at: 0, res: [], done: false, score: 0 }, store.get('rare'));
    const pts = (r) => (r.t < 0 ? 0 : WOODS[r.t][1]);
    const total = () => st.res.reduce((n, r) => n + pts(r), 0);
    const save = () => { st.score = total(); store.set('rare', st); };
    $('main').querySelector('.ghead').outerHTML = head(L);

    // What a typed answer means on this prompt: exact, then singular/plural, then a small spelling slip in a well-known word.
    function find(v) {
      const { known, all } = books[st.res.length], k = norm(v);
      const forms = [k, k + 's', k + 'es', k.replace(/s$/, ''), k.replace(/es$/, ''), k.replace(/ies$/, 'y'), k.replace(/y$/, 'ies')];
      for (const f of forms) if (f.length > 1 && all.has(f)) return { k: f, t: all.get(f), a: known.find((o) => o.k === f)?.w || v.toLowerCase() };
      let best = null, bd = 9;
      for (const o of known) { const d = editDist(k, o.k); if (d < bd) { bd = d; best = o; } }
      return best && bd <= (k.length <= 4 ? 0 : k.length <= 7 ? 1 : 2) ? { k: best.k, t: best.tier, a: best.w } : null;
    }
    const chip = (r) => (r.t < 0 ? '<span class="wood none">No answer</span>' : `<span class="wood w${r.t}">${WOODS[r.t][0]} +${WOODS[r.t][1]}</span>`);
    // A couple of rare answers that were there for the taking.
    const could = (i) => books[i].known.filter((o) => o.k !== st.res[i].k && o.tier > Math.max(1, st.res[i].t)).sort((a, b) => b.tier - a.tier).slice(0, 2).map((o) => o.w);
    const bar = () => `<div class="rwbar"><span class="rwl" aria-label="Today's letter: ${L}">${L}</span><span class="rwdots">${cats.map((_, i) => `<i class="${st.res[i] ? (st.res[i].t < 0 ? 'none' : 'w' + st.res[i].t) : i === st.res.length && st.at ? 'now' : ''}"></i>`).join('')}</span><b>${total()} pts</b></div>`;

    function start() {
      $('rw').innerHTML = `${bar()}<div class="rb-prompt">Today's letter is ${L}</div>
        <p>You get one accepted answer per prompt. If a word isn't on the list, keep trying until time runs out.</p>
        <div class="rwkey">${WOODS.map((w, i) => `<span class="wood w${i}">${w[0]} ${w[1]}</span>`).join('')}</div>
        <p class="hint">The clock keeps running if you leave during a prompt. You can take a break between prompts.</p>
        <button type="button" class="solid" id="rGo">Start</button>`;
      $('rGo').onclick = open;
    }
    function open() { st.at = Date.now(); save(); ask(); }
    function ask() {
      const i = st.res.length, left = () => Math.max(0, st.at + RARE_SECS * 1000 - Date.now());
      clearInterval(timer);
      if (!left()) return close({ a: '', k: '', t: -1 });
      $('rw').innerHTML = `${bar()}<div class="cap">Prompt ${i + 1} of ${cats.length}</div><div class="rb-prompt">${esc(cats[i].q)}<br><span class="rwst">starting with ${L}</span></div>
        <div class="rwtime"><i id="rBar"></i></div>
        <form id="rf" class="row" autocomplete="off"><label class="sr" for="rIn">Your answer</label><input id="rIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="40" placeholder="${L}…"><button class="solid">Chop</button><button type="button" class="link" id="rSkip">Skip</button></form>
        <p class="msg"><span id="rSec" aria-hidden="true"></span> <span id="rMsg" role="status"></span></p>`;
      const input = $('rIn'), say = (m) => { $('rMsg').textContent = m; sound('bad'); input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); input.select(); };
      const tick = () => {
        const ms = left();
        if (!ms) { sound('bad'); return close({ a: '', k: '', t: -1 }); }
        $('rBar').style.width = ms / RARE_SECS / 10 + '%'; $('rBar').classList.toggle('low', ms < 8000); $('rSec').textContent = Math.ceil(ms / 1000) + 's';
      };
      $('rf').onsubmit = (e) => {
        e.preventDefault();
        if (!left()) return tick();
        const v = input.value.trim().replace(/^(an?|the)\s+(?=\S)/i, ''), k = norm(v);
        if (!k) return;
        if (!startsRight(k)) return say(`It has to start with ${L}.`);
        const hit = find(v);
        if (!hit) return say(`"${v}" isn't on the list. Try another.`);
        if (st.res.some((r) => r.k === hit.k)) return say(`You've already used ${hit.a} today.`);
        sound('good'); close(hit);
      };
      $('rSkip').onclick = () => close({ a: '', k: '', t: -1 });
      timer = setInterval(tick, 200); tick(); input.focus({ preventScroll: true });
    }
    function close(r) {
      clearInterval(timer); st.res.push(r); st.at = 0;
      if (st.res.length === cats.length) { st.done = true; save(); return finish(); }
      save(); between();
    }
    function between() {
      const i = st.res.length - 1, r = st.res[i], c = could(i);
      $('rw').innerHTML = `${bar()}<div class="cap">${esc(cats[i].q)}</div><div class="rb-prompt">${r.t < 0 ? 'No answer this time' : esc(r.a)}</div><p>${chip(r)}</p>
        ${c.length ? `<p class="hint">Rarer wood: ${c.map(esc).join(', ')}</p>` : ''}<button type="button" class="solid" id="rNext">Next prompt</button>`;
      $('rNext').onclick = open; $('rNext').focus({ preventScroll: true });
    }
    function finish() {
      const n = total(), max = cats.length * 100;
      $('rw').innerHTML = `${bar()}<ul class="rwlist">${st.res.map((r, i) => { const c = could(i); return `<li><small>${esc(cats[i].q)}</small><b>${r.t < 0 ? '–' : esc(r.a)}</b>${chip(r)}${c.length ? `<span class="hint">Rarer wood: ${c.map(esc).join(', ')}</span>` : ''}</li>`; }).join('')}</ul>`;
      sound(n >= 150);
      const share = `Rare Wood #${DAY} (${L}) ${n}/${max}\n${st.res.map((r) => (r.t < 0 ? '⬛' : WOODS[r.t][2])).join('')}`;
      showResult($('rRes'), `${n} of ${max}`, n >= 300 ? 'Top-shelf timber.' : n >= 150 ? 'A solid stack.' : 'New letter tomorrow.', share, 'rare', n);
    }
    if (st.done) finish(); else if (st.at) ask(); else if (st.res.length) between(); else start();
  }
}

const { pxDraw, ICONS } = window.Scene;

/* ---------- Daily Dam connection ---------- */
// Each arcade game is a game on the Daily Dam board. Scores: Dam Word and Movie Night = guesses used
// (a miss counts as one more than allowed), Connect the Logs = mistakes (4 = ran out), Top 5 = answers found,
// Rare Wood = points out of 500.
const BOARD = {
  word: { id: 'dam-word', name: 'Dam Word', kind: 'tries' },
  branch: { id: 'branch-out', name: 'Connect the Logs', kind: 'tries' },
  reel: { id: 'reel', name: 'Movie Night', kind: 'tries' },
  top5: { id: 'top-5', name: 'Top 5', kind: 'points' },
  rare: { id: 'rare-wood', name: 'Rare Wood', kind: 'points' },
};
let posted = {};
const D = window.Dam;
let adding = false, synced = false;
async function sync() {
  const S = D.S, me = S.me, profile = D.myProfile();
  posted = {};
  S.scores.filter((x) => x.uid === me && x.date === DATE).forEach((x) => (posted[x.game] = x.score));
  scene.setBeaver(profile ? profile.beaver : null);
  // The first time an admin opens the arcade, its games are added to the board.
  if (profile && profile.admin && S.loaded && !adding) {
    adding = true;
    let sort = Math.max(0, ...S.games.map((g) => g.sort || 0)), added = false;
    for (const g of Object.values(BOARD)) {
      const have = S.games.find((x) => x.id === g.id);
      // Renamed arcade games (Branch Out, Reel) get their new names on the board.
      if (have && have.name !== g.name && /^(Branch Out|Reel)$/.test(have.name)) { try { await api.updateGame({ ...have, name: g.name }); added = true; } catch (e) { console.warn(e); } continue; }
      if (have) continue;
      try { await api.addGame({ ...g, url: '', sort: ++sort }); added = true; } catch (e) { console.warn('Could not add', g.id, e); }
    }
    adding = false;
    if (added) { await D.refresh({ games: true }); return; }
  }
  tabs();
  // Played on another device before this page knew? Lock the game here too.
  if (S.loaded && !synced) { synced = true; if (posted[BOARD[current].id] != null && !(store.get(current) || {}).done) show(current); }
  if ($('saveTx') && !$('saveTx').dataset.done) saveNote();
  if (ARCHIVE && $('main').querySelector('.archlock')) show(current);
  friendsToday();
  archiveList();
}

/* ---------- the archive ---------- */
const archKey = (key, day = DAY) => `archive:${BOARD[key].id}:${day}`;
const unlocked = (key, day = DAY) => D.S.wardrobe.some((w) => w.item === archKey(key, day));
const playedOn = (key, date) => { try { const s = JSON.parse(localStorage.getItem(`dd-arc-${key}-${date}`)); if (s && s.done) return true; } catch (e) {} return D.S.scores.some((x) => x.uid === D.S.me && x.game === BOARD[key].id && x.date === date); };
const nice = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
function archiveList() {
  const box = $('archList'); if (!box) return;
  $('arCost').textContent = ARCH_COST;
  const items = [];
  for (let n = TODAY_DAY - 1; n >= 1; n--) {
    const d = new Date(2026, 11, n), date = keyOf(d);
    const dots = GAMES.map(([key, name]) => { const st = playedOn(key, date) ? 'on' : unlocked(key, n) ? 'open' : ''; return `<i class="ad ${st}" title="${esc(name)}: ${st === 'on' ? 'played' : st === 'open' ? 'unlocked' : 'locked'}"></i>`; }).join('');
    items.push(`<li${n === DAY && ARCHIVE ? ' class="cur"' : ''}><a href="index.html?day=${n}"><b>#${n}</b><span>${nice(d)}</span><span class="ads">${dots}</span></a></li>`);
  }
  box.innerHTML = items.join('') || '<li class="empty">Past days show up here from tomorrow.</li>';
}
// Shown in place of an archive game until it's unlocked.
function archiveLock(key) {
  if (!ARCHIVE || store.get(key) || unlocked(key)) return false;
  const g = GAMES.find((x) => x[0] === key), S = D.S, me = S.me && D.myProfile();
  let body;
  if (!S.me) body = `<p>Join to play past puzzles. Each one costs ${ARCH_COST} logs, and you earn logs by playing the daily games.</p><div class="row"><button type="button" class="solid" data-act="join">Join</button><button type="button" class="ghost" data-act="signin">Sign in</button></div>`;
  else if (!me) body = '<p>Finish your beaver to use the archive.</p><button type="button" class="solid" data-act="build">Make my beaver</button>';
  else if (S.wardrobeReady === false) body = '<p>The archive needs a quick database update first (run supabase/schema.sql).</p>';
  else {
    const have = D.logs(), can = have >= ARCH_COST;
    body = `<p>Missed this one? Unlock it for <b>${ARCH_COST} logs</b> and play it any time. Archive games are just for fun: they don't go on the rankings or earn logs.</p>
      <div class="row"><button type="button" class="solid" data-unlock="${key}" ${can ? '' : 'disabled'}>${can ? `Play for ${ARCH_COST}` : `Need ${ARCH_COST - have} more`} ${D.LOGICON}</button><span class="hint">You have ${have} ${have === 1 ? 'log' : 'logs'}.</span></div>${can ? '' : '<p class="hint">Play today\'s games to earn more.</p>'}`;
  }
  $('main').innerHTML = `<div class="ghead"><h2>${g[1]} <small>#${DAY}</small></h2><p>From ${nice(today)}.</p></div><div class="card archlock">${body}</div>`;
  return true;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-unlock]'); if (!b) return;
  const key = b.dataset.unlock; if (D.logs() < ARCH_COST) return;
  b.disabled = true;
  try { await api.buyItem(archKey(key), ARCH_COST); await D.refresh({ wardrobe: true }); sound('win'); D.toast(`Unlocked ${BOARD[key].name} #${DAY}. Have fun!`); show(key); }
  catch (err) { b.disabled = false; D.toast("Couldn't unlock that just now."); }
});
function saveNote() {
  const el = $('saveTx'); if (!el) return;
  if (!D.S.me) el.innerHTML = '<button type="button" class="link" data-act="join">Join</button> or <button type="button" class="link" data-act="signin">sign in</button> to put this on the board and see how your friends did.';
  else if (!D.myProfile()) el.innerHTML = '<button type="button" class="link" data-act="build">Finish your beaver</button> to post scores.';
}
async function submit(key, score, raw) {
  const el = $('saveTx'); if (!el) return;
  const id = BOARD[key].id, board = `<a href="rankings.html#${id}">See the rankings</a>`;
  const S = D.S;
  if (ARCHIVE) { el.dataset.done = 1; el.innerHTML = 'Archive game: just for fun, it doesn\'t go on the rankings. <a href="index.html">Back to today</a>'; return; }
  if (!S.me || !D.myProfile()) {
    // Not signed in yet: keep the result and post it once they are.
    store.set('pending-' + key, { score, raw }); saveNote(); return;
  }
  if (posted[id] != null) { el.dataset.done = 1; el.innerHTML = `On the Daily Dam board ✓ ${board}`; return; }
  if (!S.games.some((g) => g.id === id)) { el.textContent = "This game isn't on the board yet: the admin needs to open the arcade once to add it."; return; }
  el.textContent = 'Saving to Daily Dam…';
  try {
    await api.addScore({ game: id, date: DATE, score, raw: raw.slice(0, 600) });
    posted[id] = score; el.dataset.done = 1;
    const n = D.logsFor(id, score);
    el.innerHTML = `Saved to Daily Dam ✓ <span class="earned">${D.LOGICON} +${n} ${n === 1 ? 'log' : 'logs'}</span> ${board}`;
    D.toast(`+${n} ${n === 1 ? 'log' : 'logs'} for the Dressing Room`);
    await D.refresh({ scores: true });
  } catch (e) {
    if (e.message === 'already') { posted[id] = score; el.dataset.done = 1; el.innerHTML = `Already on the Daily Dam board ✓ ${board}`; }
    else el.textContent = `Couldn't save (${e.message}). Try again in a moment.`;
  }
  tabs();
}
// Results finished before signing in get posted once there's a beaver to post them as.
async function postPending() {
  if (ARCHIVE || !D.S.me || !D.myProfile()) return;
  for (const [key, g] of Object.entries(BOARD)) {
    const p = store.get('pending-' + key);
    if (!p) continue;
    store.clear('pending-' + key);
    if (posted[g.id] != null || !D.S.games.some((x) => x.id === g.id)) continue;
    try {
      await api.addScore({ game: g.id, date: DATE, score: p.score, raw: String(p.raw).slice(0, 600) });
      posted[g.id] = p.score; const n = D.logsFor(g.id, p.score); D.toast(`Posted your ${g.name} result: +${n} ${n === 1 ? 'log' : 'logs'}`);
      if (key === current && $('saveTx')) { $('saveTx').dataset.done = 1; $('saveTx').innerHTML = `Saved to Daily Dam ✓ <a href="rankings.html#${g.id}">See the rankings</a>`; }
      await D.refresh({ scores: true });
    } catch (e) { console.warn(e); }
  }
}

/* ---------- friends today ---------- */
function friendsToday() {
  const box = $('ftBody'); if (!box) return;
  const S = D.S, who = D.circle(), mode = D.scopeName();
  document.querySelectorAll('#ftSeg [data-scope]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scope === mode));
  $('ftSeg').hidden = !S.me || !D.myProfile();
  const games = D.sortedGames();
  const ids = new Set(S.scores.filter((x) => x.date === DATE && (!who || who.has(x.uid))).map((x) => x.uid));
  if (who && S.me) ids.add(S.me);
  // Best score among the people shown, per game, gets a crown.
  const top = {}; games.forEach((g) => { const r = D.ranked(g.id, DATE, who); top[g.id] = r.filter((x) => x.rank === 1).map((x) => x.uid); });
  const rows = [...ids].map((id) => ({ id, list: S.scores.filter((x) => x.uid === id && x.date === DATE) }))
    .sort((a, b) => (b.id === S.me) - (a.id === S.me) || b.list.length - a.list.length || D.name(a.id).localeCompare(D.name(b.id)));
  const order = Object.fromEntries(games.map((g, i) => [g.id, i]));
  const html = rows.map(({ id, list }) => {
    const chips = list.sort((a, b) => (order[a.game] ?? 99) - (order[b.game] ?? 99)).map((x) => {
      const g = D.gById(x.game); if (!g) return '';
      const crown = top[x.game]?.includes(id) && D.ranked(x.game, DATE, who).length > 1;
      return `<span class="chip${crown ? ' best' : ''}">${D.gIcon(g)}<span>${esc(g.name)}</span><b>${esc(D.fmt(g, x.score))}</b>${crown ? '<i aria-label="best today">♛</i>' : ''}</span>`;
    }).join('');
    return `<li${id === S.me ? ' class="me"' : ''}><span class="hd">${D.head(id)}</span><span class="who"><b>${esc(id === S.me ? D.name(id) + ' (you)' : D.name(id))}</b><small>${list.length} of ${games.length} played</small></span><span class="chips">${chips || '<span class="none">Nothing yet today</span>'}</span></li>`;
  }).join('');
  let note = '';
  if (!S.me) note = '<p class="ftnote">Everyone\'s scores today. <button type="button" class="link" data-act="join">Join</button> to add your friends and post your own.</p>';
  else if (who && who.size <= 1) note = '<p class="ftnote">No friends here yet. <button type="button" class="solid sm" data-act="friends">Add friends</button></p>';
  box.innerHTML = (html ? `<ul class="ftlist">${html}</ul>` : '<p class="ftnote">Nobody has played yet today. Be the first.</p>') + note;
}
document.addEventListener('click', (e) => { const b = e.target.closest('#ftSeg [data-scope]'); if (b) D.setScope(b.dataset.scope); });

// Played today on another device? Then this one stays locked.
function lockedElsewhere(key) {
  const id = BOARD[key].id, s = store.get(key);
  if (posted[id] == null || (s && s.done)) return false;
  const g = GAMES.find((x) => x[0] === key);
  $('main').innerHTML = `<div class="ghead"><h2>${g[1]} <small>#${DAY}</small></h2></div><div class="card"><h3 style="font-size:20px">${ARCHIVE ? `You played this on ${nice(today)}` : 'Already played today'}</h3><p style="color:var(--mut)">You posted ${esc(g[5](posted[id]))}${ARCHIVE ? '. Pick another day from the archive below.' : ' from another device. New puzzle tomorrow.'}</p><a class="solid" style="display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:4px;text-decoration:none" href="rankings.html#${id}">See the rankings</a></div>`;
  return true;
}

/* ---------- shell ---------- */
// [key, name, subtitle, game, local result label, board score label]
const GAMES = [
  ['word', 'Dam Word', 'Five letters, six tries', damWord, (s) => (s.score ? s.score + '/6' : 'X/6'), (v) => (v > 6 ? 'X/6' : v + '/6')],
  ['branch', 'Connect the Logs', 'Four groups of four', branchOut, (s) => s.score + (s.score === 1 ? ' mistake' : ' mistakes'), (v) => (v >= 4 ? 'out of mistakes' : v + (v === 1 ? ' mistake' : ' mistakes'))],
  ['reel', 'Movie Night', 'Guess the movie', reel, (s) => (s.score ? s.score + '/8' : 'X/8'), (v) => (v > 8 ? 'X/8' : v + '/8')],
  ['top5', 'Top 5', 'Name the whole list', top5, (s) => s.score + '/5', (v) => v + '/5'],
  ['rare', 'Rare Wood', 'One letter, rarest word', rareWood, (s) => s.score + ' pts', (v) => v + ' pts'],
];
let current = 'word';
function tabs() {
  $('tabs').innerHTML = GAMES.map(([id, name, sub, , res, boardRes]) => {
    const s = store.get(id), b = posted[BOARD[id].id], r = s && s.done ? res(s) : b != null ? boardRes(b) : '';
    return `<button class="tab" role="tab" data-g="${id}" aria-selected="${current === id}"><canvas data-i="${id}"></canvas><b>${name}</b><span>${r ? `<span class="done">✓ ${esc(r)}</span>` : sub}</span></button>`;
  }).join('');
  $('tabs').querySelectorAll('canvas').forEach((cv) => pxDraw(cv, ...ICONS[cv.dataset.i], 4));
  const played = GAMES.filter(([id]) => (store.get(id) || {}).done || posted[BOARD[id].id] != null).length;
  $('streak').textContent = ARCHIVE ? `${played}/${GAMES.length} played` : `${played}/${GAMES.length} played today`;
}
function show(id, scroll) {
  cleanup(); cleanup = () => {}; current = id; tabs();
  if (!lockedElsewhere(id) && !archiveLock(id)) GAMES.find((g) => g[0] === id)[3]();
  const hash = '#' + BOARD[id].id; if (location.hash !== hash) history.replaceState(null, '', hash);
  if (scroll) $('main').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t) { sound('pop'); show(t.dataset.g, true); } });
$('dayTag').textContent = (ARCHIVE ? 'Archive · ' : '') + `Day #${DAY} · ` + nice(today);
if (ARCHIVE) {
  const bar = $('archBar'); bar.hidden = false;
  bar.innerHTML = `<a class="solid sm" href="index.html">← Back to today</a><span>Playing <b>Day #${DAY}</b> from the archive</span><span class="nav">${DAY > 1 ? `<a href="index.html?day=${DAY - 1}" aria-label="Older day">‹ #${DAY - 1}</a>` : ''}${DAY + 1 < TODAY_DAY ? `<a href="index.html?day=${DAY + 1}" aria-label="Newer day">#${DAY + 1} ›</a>` : ''}</span>`;
  $('ftTitle').textContent = `${nice(today)} at the dam`;
  document.title = `Archive #${DAY} · Daily Dam`;
}
const scene = window.Scene.start($('scene'));
const fromHash = () => (Object.entries(BOARD).find(([, g]) => '#' + g.id === location.hash) || ['word'])[0];
addEventListener('hashchange', () => { const k = fromHash(); if (k !== current) show(k, true); });
show(fromHash());
const update = async () => { await sync(); await postPending(); };
D.on(update);
D.ready.then(update);
