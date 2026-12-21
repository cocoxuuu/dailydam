// Daily Dam Arcade: four daily games. Finished games post straight to the Daily Dam board.
const WORDS = window.DD_WORDS;
const api = window.DamApi;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = new Date(); today.setHours(0, 0, 0, 0);
const DAY = Math.round((today - new Date(2026, 11, 1)) / 864e5) + 1;
const pad2 = (n) => String(n).padStart(2, '0');
const DATE = today.getFullYear() + '-' + pad2(today.getMonth() + 1) + '-' + pad2(today.getDate());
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
    const em = { h: '🟩', n: '🟨', m: '⬛' };
    const share = `Dam Word #${DAY} ${won ? used : 'X'}/6${hint != null ? ' (hint)' : ''}\n${rows.map((g) => score(g).map((r) => em[r]).join('')).join('\n')}`;
    showResult($('wRes'), won ? `Solved in ${used}` : `The word was ${answer.toUpperCase()}`, won ? (used <= 3 ? 'Sharp.' : 'Got there.') : 'New word tomorrow.', share, 'word', won ? used : 7);
  }
  function key(k) {
    if (done) return;
    $('wMsg').textContent = '';
    if (k === 'back') cur = cur.slice(0, -1);
    else if (k === 'enter') {
      if (cur.length < 5) { $('wMsg').textContent = 'Five letters, please.'; return; }
      if (!valid.has(cur) && cur !== answer) { $('wMsg').textContent = `${cur.toUpperCase()} isn't in the word list.`; const r = $('wg').children[rows.length]; r && r.classList.add('shake'); return; }
      rows.push(cur); cur = '';
      if (rows[rows.length - 1] === answer || rows.length >= maxRows()) { finish(); return; }
      save();
    } else if (/^[a-z]$/.test(k) && cur.length < 5) cur += k;
    draw();
  }
  $('kb').addEventListener('click', (e) => { const b = e.target.closest('.k'); if (b) key(b.dataset.k); });
  const onKey = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.toLowerCase(); if (k === 'enter' || k === 'back' || /^[a-z]$/.test(k)) { e.preventDefault(); key(k); } };
  document.addEventListener('keydown', onKey); cleanup = () => document.removeEventListener('keydown', onKey);
  $('hintBtn').onclick = () => {
    const known = new Set(); rows.forEach((g) => score(g).forEach((r, i) => r === 'h' && known.add(i)));
    const order = shuffle([0, 1, 2, 3, 4], rng(DAY * 17));
    hint = order.find((i) => !known.has(i)) ?? order[0]; save(); draw();
    if (rows.length >= maxRows()) finish();
  };
  draw(); if (done) finish();
}

/* ---------- 3. Branch Out ---------- */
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
  $('main').innerHTML = `<div class="ghead"><h2>Branch Out <small>#${DAY}</small></h2><p>Find four groups of four. Some words look like they fit more than one group. You get 4 mistakes.</p></div>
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
    done = true; groups.forEach((g) => { if (!solved.includes(g.c)) solved.push(g.c); }); draw(); save();
    const sq = ['🟨', '🟩', '🟦', '🟪'];
    const share = `Branch Out #${DAY} ${won ? mistakes + (mistakes === 1 ? ' mistake' : ' mistakes') : 'X'}\n${guesses.map((g) => g.map((c) => sq[c]).join('')).join('\n')}`;
    showResult($('bRes'), won ? (mistakes ? `Solved with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}` : 'Perfect, no mistakes') : 'Out of mistakes', won ? 'All four groups found.' : 'Here are the groups.', share, 'branch', won ? mistakes : 4);
  }
  $('g4').addEventListener('click', (e) => {
    const b = e.target.closest('.w'); if (!b || done) return;
    const w = b.dataset.w;
    if (sel.includes(w)) sel = sel.filter((x) => x !== w); else if (sel.length < 4) sel.push(w);
    $('bMsg').textContent = ''; draw();
  });
  $('shuf').onclick = () => { view = shuffle(view, Math.random); draw(); };
  $('desel').onclick = () => { sel = []; draw(); };
  $('sub').onclick = () => {
    const key = [...sel].sort().join();
    if (guesses.some((g) => [...g.w].sort().join() === key)) { $('bMsg').textContent = 'You already tried that group.'; return; }
    const cs = sel.map((w) => groupOf(w).c); guesses.push(Object.assign([...cs], { w: [...sel] }));
    const counts = {}; cs.forEach((c) => (counts[c] = (counts[c] || 0) + 1));
    const top = Math.max(...Object.values(counts));
    if (top === 4) { solved.push(cs[0]); sel = []; $('bMsg').textContent = ''; save(); draw(); if (solved.length === 4) finish(true); return; }
    mistakes++; $('bMsg').textContent = top === 3 ? 'One away…' : 'Not quite.';
    $('g4').classList.remove('shake'); void $('g4').offsetWidth; $('g4').classList.add('shake');
    save(); draw(); if (mistakes >= 4) finish(false);
  };
  draw(); if (done) finish(mistakes < 4);
}

/* ---------- 4. Reel ---------- */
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

function reel() {
  const pool = shuffle(MOVIES, rng(1234)), ans = pool[(DAY - 1) % pool.length], MAX = 8;
  const saved = store.get('reel');
  let gs = saved ? saved.gs : [], done = !!(saved && saved.done);
  // Every miss unlocks one more credit about the mystery movie.
  const CREDS = [['Genre', ans.g.join(' · ')], ['Decade', Math.floor(ans.y / 10) * 10 + 's'], ['Supporting', ans.c[2]], ['Director', ans.d], ['Co-star', ans.c[1]], ['Lead', ans.c[0]], ['Year', ans.y]];
  $('main').innerHTML = `<div class="ghead"><h2>Reel <small>#${DAY}</small></h2><p>Guess today's movie in 8 tries. Each guess shows what it shares with the mystery movie, and every miss unlocks a new clue.</p></div>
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
  const poster = (m) => { const [a, b, e] = GCOL[m.g[0]] || ['#335', '#112', '🎬']; return `<div class="poster" aria-hidden="true" style="background:linear-gradient(160deg,${a},${b})"><em>${e}</em><span>${esc(m.t.length > 34 ? m.t.slice(0, 32) + '…' : m.t)}</span><small>${m.y}</small></div>`; };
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
    $('mIn').disabled = done;
    $('mIn').placeholder = done ? 'Come back tomorrow' : `Guess ${gs.length + 1} of ${MAX}: search for a movie…`;
  }
  const save = () => store.set('reel', { gs, done, score: done && gs.includes(ans.t) ? gs.length : null });
  function finish() {
    done = true; save(); draw();
    const won = gs.includes(ans.t);
    const share = `Reel #${DAY} ${won ? gs.length : 'X'}/${MAX}\n${gs.map((t) => (t === ans.t ? '🟩' : '🟥')).join('')}`;
    showResult($('mRes'), won ? `${ans.t} in ${gs.length}` : `It was ${ans.t} (${ans.y})`, won ? `Got it in ${gs.length} of ${MAX}.` : 'New movie tomorrow.', share, 'reel', won ? gs.length : 9);
    $('mRes').scrollIntoView({ block: 'nearest' });
  }
  function guess(t) {
    if (done || !t) return;
    if (gs.includes(t)) { $('mMsg').textContent = 'You already guessed that one.'; return; }
    gs.push(t); $('mIn').value = ''; closeOpts(); $('mMsg').textContent = '';
    if (t === ans.t || gs.length >= MAX) finish(); else { save(); draw(); }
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
const TOP5 = [
  ['Largest countries by area', ['Russia', 'Canada', 'United States|usa|us|america|unitedstatesofamerica', 'China', 'Brazil']],
  ['Most populous countries', ['India', 'China', 'United States|usa|us|america|unitedstatesofamerica', 'Indonesia', 'Pakistan']],
  ['Largest planets in our solar system', ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Earth']],
  ['Longest rivers in the world', ['Nile', 'Amazon', 'Yangtze|changjiang', 'Mississippi–Missouri|mississippi|missouri|mississippimissouri', 'Yenisei|yenisey']],
  ['Tallest mountains on Earth', ['Everest|mounteverest|mteverest', 'K2', 'Kangchenjunga|kanchenjunga', 'Lhotse', 'Makalu']],
  ['Largest US states by area', ['Alaska', 'Texas', 'California', 'Montana', 'New Mexico']],
  ['Most populous US states', ['California', 'Texas', 'Florida', 'New York', 'Pennsylvania']],
  ['Largest moons in our solar system', ['Ganymede', 'Titan', 'Callisto', 'Io', 'The Moon|moon|earthsmoon|luna']],
  ['Most populous Canadian provinces', ['Ontario', 'Quebec', 'British Columbia|bc', 'Alberta', 'Manitoba']],
  ['Largest countries in Africa by area', ['Algeria', 'DR Congo|drc|congo|democraticrepublicofthecongo|drcongo', 'Sudan', 'Libya', 'Chad']],
  ['Smallest countries in the world', ['Vatican City|vatican', 'Monaco', 'Nauru', 'Tuvalu', 'San Marino']],
  ['Largest lakes in the world', ['Caspian Sea|caspian', 'Lake Superior|superior', 'Lake Victoria|victoria', 'Lake Huron|huron', 'Lake Michigan|michigan']],
  ['Largest islands in the world', ['Greenland', 'New Guinea|newguinea|papuanewguinea', 'Borneo', 'Madagascar', 'Baffin Island|baffin']],
  ['Largest continents by area', ['Asia', 'Africa', 'North America', 'South America', 'Antarctica']],
  ['Most common elements in Earth\'s crust', ['Oxygen', 'Silicon', 'Aluminium|aluminum', 'Iron', 'Calcium']],
];

function top5() {
  const [q, raw] = TOP5[(DAY - 1) % TOP5.length];
  const items = raw.map((s) => { const [name, ...alts] = s.split('|'); return { name, keys: new Set([name, ...alts].map(norm)) }; });
  const saved = store.get('top5');
  let found = saved ? saved.found : [], wrong = saved ? saved.wrong : [], done = !!(saved && saved.done);
  const STRIKES = 3;
  $('main').innerHTML = `<div class="ghead"><h2>Top 5 <small>#${DAY}</small></h2><p>Name all five, in any order. Each right answer drops into its ranked spot. Three wrong answers and you're out.</p></div>
   <div class="card"><div class="cap">Today's list</div><div class="rb-prompt" style="margin-bottom:16px">${esc(q)}</div>
   <form id="tf" class="row"><label class="sr" for="tIn">Your answer</label><input id="tIn" autocomplete="off" placeholder="Type an answer" style="flex:1;min-width:180px"><button class="solid">Guess</button><button type="button" class="link" id="giveUp">Give up</button></form>
   <p class="msg" id="tMsg" aria-live="polite"></p><div class="strikes" id="strk"></div><div class="wrong" id="wr"></div><div class="t5" id="slots"></div></div><div id="tRes"></div>`;
  function draw() {
    $('slots').innerHTML = items.map((it, i) => { const got = found.includes(i); return `<div class="slot ${got ? 'got' : done ? 'missed' : ''}"><span class="n">${i + 1}</span><span class="a">${got || done ? esc(it.name) : ''}</span></div>`; }).join('');
    $('strk').innerHTML = 'Strikes ' + Array.from({ length: STRIKES }, (_, i) => `<i class="${i < wrong.length ? 'on' : ''}">✕</i>`).join('');
    $('wr').innerHTML = wrong.map((w) => `<span>${esc(w)}</span>`).join('');
    $('tIn').disabled = done; $('giveUp').hidden = done;
  }
  const save = () => store.set('top5', { found, wrong, done, score: found.length });
  function finish() {
    done = true; save(); draw();
    const share = `Top 5 #${DAY} ${found.length}/5\n${items.map((_, i) => (found.includes(i) ? '🟩' : '⬛')).join('')}`;
    showResult($('tRes'), `${found.length} of 5`, found.length === 5 ? 'Full list.' : 'The full list is above.', share, 'top5', found.length);
  }
  $('tf').onsubmit = (e) => {
    e.preventDefault(); if (done) return;
    const v = $('tIn').value.trim(); if (!v) return;
    const k = norm(v), k2 = k.replace(/^(the|lake|mount|mt|river)/, '').replace(/(river|island|lake|sea)$/, '');
    const i = items.findIndex((it) => it.keys.has(k) || it.keys.has(k2));
    $('tIn').value = '';
    if (i >= 0) {
      if (found.includes(i)) { $('tMsg').textContent = 'Already got that one.'; return; }
      found.push(i); $('tMsg').textContent = `Yes, #${i + 1}.`;
      if (found.length === 5) return finish();
    } else {
      if (wrong.map(norm).includes(k)) { $('tMsg').textContent = 'You already tried that.'; return; }
      wrong.push(v); $('tMsg').textContent = 'Not on the list.';
      $('tIn').classList.remove('shake'); void $('tIn').offsetWidth; $('tIn').classList.add('shake');
      if (wrong.length >= STRIKES) return finish();
    }
    save(); draw();
  };
  $('giveUp').onclick = finish;
  draw(); if (done) finish();
}

/* ---------- pixel art ---------- */
function pxDraw(cv, rows, pal, s = 1) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  cv.width = w * s; cv.height = h * s;
  const c = cv.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x * s, y * s, s, s); } }));
}
const BEAVER = [
  '...dd........dd...',
  '..dbbd......dbbd..',
  '..dbbbdddddddbbd..',
  '...dbbbbbbbbbbd...',
  '..dbbbbbbbbbbbbd..',
  '.dbbkkbbbbbbkkbbd.',
  '.dbbkwbbbbbbkwbbd.',
  '.dbbbbbbbbbbbbbbd.',
  '.dbbbttttttttbbbd.',
  '.dbbttttnnttttbbd.',
  '..dbbttttttttbbd..',
  '..dbbbttwwttbbbd..',
  '...dbbbbwwbbbbd...',
  '..dbbbbbbbbbbbbd..',
  '.dbbbttttttttbbbd.',
  'dbbbttttttttttbbbd',
  'dbbbttttttttttbbbdlll',
  'dbbbbttttttttbbbbdllll',
  '.ddbbbbbbbbbbbbddlllll',
  '...ddbb....bbdd..llll.',
];
const BPAL = { d: '#3b210e', b: '#9a6232', t: '#d9a96d', k: '#111', w: '#fff', n: '#2a160a', l: '#5c3a1e' };
const ICONS = {
  word: [['gggggggggggg', 'gGGGGGGGGGGg', 'gGwGGGGGGwGg', 'gGwGGGGGGwGg', 'gGwGGwwGGwGg', 'gGwGGwwGGwGg', 'gGwGwGGwGwGg', 'gGwwGGGGwwGg', 'gGwGGGGGGwGg', 'gGGGGGGGGGGg', 'gggggggggggg'], { g: '#1f7a4f', G: '#3fbf7f', w: '#fff' }],
  _rare: [['............', '.....dddd...', '...ddbbbbdd.', '..dbbb..bbbd', '.dbbb....rRd', '.dbbbb..rRRd', 'dbbbbbbbrRrd', 'dbbbbbbbrRRd', '.dbbbbbbbrd.', '..ddddddddd.'], { d: '#4a2a12', b: '#9a6232', r: '#d9a96d', R: '#b98245' }],
  branch: [['.........gg.', '........gGGg', '.....b.gGGg.', '....b...gg..', '...b.b......', '..b...b.gg..', '.b.....bGGg.', 'b.......gg..', 'b...........', '.b..........'], { b: '#9a6232', g: '#1f7a4f', G: '#5ccf8f' }],
  reel: [['wkwkwkwkwkw.', 'kwkwkwkwkwk.', '.k........k.', 'wwwwwwwwwww.', 'wkkkkkkkkkw.', 'wkkrrrrkkkw.', 'wkkrrrrkkkw.', 'wkkkkkkkkkw.', 'wwwwwwwwwww.'], { w: '#eef5f2', k: '#1a2a30', r: '#e2604b' }],
  top5: [['.yyyyyyyyy..', 'yyYYYYYYYyy.', 'y.YYYYYYY.y.', 'y.YYYYYYY.y.', '.yyYYYYYyy..', '...YYYYY....', '....YYY.....', '.....Y......', '....yyy.....', '...yyyyy....'], { y: '#b9772a', Y: '#f0c34a' }],
};
function startScene(cv) {
  let timer = null;
  function build() {
    clearInterval(timer);
    const H = 150, O = 30, W = Math.max(150, Math.round(H * (cv.clientWidth || 1000) / (cv.clientHeight || 400)));
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), R = rng(7);
    const sky = ['#a9c8f0', '#b7c9f2', '#c8c6ef', '#d9c2ea', '#ecc3e0', '#f7c7d2', '#fcd0c2', '#fedbb8', '#ffe8bd'];
    const clouds = Array.from({ length: Math.ceil(W / 40) }, () => ({ x: R() * W, y: 3 + R() * 10, w: 14 + R() * 22 }));
    const trees = Array.from({ length: Math.ceil(W / 8) }, (_, i) => ({ x: i * 9 + R() * 6 - 4, h: 9 + R() * 13 }));
    const hills = (x) => O + 58 - 6 * Math.sin(x / 23) - 3 * Math.sin(x / 9 + 1);
    const logs = []; for (let row = 0; row < 3; row++) for (let x = -10 + row * 7; x < W; x += 22 + R() * 6) logs.push({ x, y: O + 74 + row * 5, w: 18 + R() * 8 });
    const beaver = document.createElement('canvas'); pxDraw(beaver, BEAVER, BPAL);
    const sx = Math.round(W * 0.76), bx = Math.round(W * 0.12);
    let t = 0;
    function frame() {
      const horizon = O + 66;
      for (let y = 0; y < horizon; y++) { c.fillStyle = sky[Math.min(sky.length - 1, Math.floor((y / horizon) * sky.length))]; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#fff6d6'; for (let dy = -9; dy <= 9; dy++) { const hw = Math.round(Math.sqrt(81 - dy * dy)); c.fillRect(sx - hw, O + 52 + dy, hw * 2, 1); }
      c.fillStyle = '#ffffff';
      clouds.forEach((k) => { const x = ((k.x + t * 0.05) % (W + 40)) - 30; c.fillRect(x, k.y, k.w, 3); c.fillRect(x + 4, k.y - 2, k.w - 10, 2); c.fillRect(x + 2, k.y + 3, k.w - 4, 1); });
      c.fillStyle = '#c3a9d9'; for (let x = 0; x < W; x++) c.fillRect(x, hills(x), 1, horizon + 4 - hills(x));
      c.fillStyle = '#5f9c8a';
      trees.forEach((tr) => { for (let i = 0; i < tr.h; i++) { const hw = Math.floor((i / tr.h) * 4) + 1; c.fillRect(tr.x - hw, O + 68 - tr.h + i, hw * 2 + 1, 1); } });
      for (let y = O + 66; y < O + 76; y++) { c.fillStyle = y % 3 ? '#8fd3dc' : '#a8e1e6'; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#ffffffaa'; c.fillRect(sx - 12 + Math.sin(t / 9) * 2, O + 68, 22, 1); c.fillRect(sx - 8, O + 71, 14, 1);
      logs.forEach((l) => { c.fillStyle = '#4a2a12'; c.fillRect(l.x, l.y, l.w, 5); c.fillStyle = '#8b5328'; c.fillRect(l.x, l.y + 1, l.w, 3); c.fillStyle = '#a86a35'; c.fillRect(l.x + 1, l.y + 1, l.w - 3, 1); c.fillStyle = '#d9a066'; c.fillRect(l.x + l.w - 2, l.y + 1, 2, 3); });
      c.fillStyle = '#6dbb6a'; for (let x = 3; x < W; x += 13) c.fillRect(x, O + 73, 2, 1);
      for (let y = O + 89; y < H; y++) { c.fillStyle = y < O + 92 ? '#5fb9c8' : y % 4 === 0 ? '#3f93a6' : '#3a8a9e'; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#dff6f7';
      for (let x = 0; x < W; x += 3) if ((x * 7 + Math.floor(t / 2)) % 5 < 2) c.fillRect(x, O + 89 + ((x + Math.floor(t / 3)) % 3), 2, 1);
      c.fillStyle = '#ffffff55';
      for (let i = 0; i < W / 14; i++) { const x = ((i * 37 + t * 0.6) % (W + 20)) - 10, y = O + 95 + ((i * 13) % 22); c.fillRect(x, y, 6, 1); }
      c.drawImage(beaver, bx, O + 56);
      t++;
    }
    frame();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(frame, 110);
  }
  build();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 200); });
}
/* ---------- Daily Dam connection ---------- */
// Each arcade game is a game on the Daily Dam board. Scores: Dam Word and Reel = guesses used
// (a miss counts as one more than allowed), Branch Out = mistakes (4 = ran out), Top 5 = answers found.
const BOARD = {
  word: { id: 'dam-word', name: 'Dam Word', kind: 'tries' },
  branch: { id: 'branch-out', name: 'Branch Out', kind: 'tries' },
  reel: { id: 'reel', name: 'Reel', kind: 'tries' },
  top5: { id: 'top-5', name: 'Top 5', kind: 'points' },
};
let me = null, profile = null, boardGames = [], posted = {};
async function refresh() {
  try {
    const r = await api.load({ profiles: true, games: true, scores: true });
    me = api.userId();
    profile = r.profiles.find((p) => p.id === me) || null;
    boardGames = r.games;
    posted = {};
    r.scores.filter((x) => x.uid === me && x.date === DATE).forEach((x) => (posted[x.game] = x.score));
    // The first time an admin opens the arcade, its games are added to the board.
    if (profile && profile.admin) {
      let sort = Math.max(0, ...boardGames.map((g) => g.sort || 0));
      for (const g of Object.values(BOARD)) {
        if (boardGames.some((x) => x.id === g.id)) continue;
        const row = { ...g, url: '', sort: ++sort };
        try { await api.addGame(row); boardGames.push(row); } catch (e) { console.warn('Could not add', g.id, e); }
      }
    }
  } catch (e) { console.warn('Daily Dam is not reachable', e); }
  acct();
}
function acct() {
  $('acctTx').innerHTML = me && profile ? `Playing as <b>${esc(profile.name)}</b>` : `<a href="index.html">Sign in</a> to post scores`;
}
async function submit(key, score, raw) {
  const el = $('saveTx'); if (!el) return;
  const id = BOARD[key].id, board = '<a href="index.html#board">See the board</a>';
  if (!me) { el.innerHTML = '<a href="index.html">Sign in on Daily Dam</a> to put this on the leaderboard.'; return; }
  if (!profile) { el.innerHTML = 'Finish making your beaver on <a href="index.html">Daily Dam</a> to post scores.'; return; }
  if (posted[id] != null) { el.innerHTML = `On the Daily Dam board ✓ ${board}`; return; }
  if (!boardGames.some((g) => g.id === id)) { el.textContent = "This game isn't on the board yet: the admin needs to open the arcade once to add it."; return; }
  el.textContent = 'Saving to Daily Dam…';
  try {
    await api.addScore({ game: id, date: DATE, score, raw: raw.slice(0, 600) });
    posted[id] = score; el.innerHTML = `Saved to Daily Dam ✓ ${board}`;
  } catch (e) {
    if (e.message === 'already') { posted[id] = score; el.innerHTML = `Already on the Daily Dam board ✓ ${board}`; }
    else el.textContent = `Couldn't save (${e.message}). Copy your result and paste it on Daily Dam instead.`;
  }
  tabs();
}
// Played today on another device? Then this one stays locked.
function lockedElsewhere(key) {
  const id = BOARD[key].id, s = store.get(key);
  if (posted[id] == null || (s && s.done)) return false;
  const g = GAMES.find((x) => x[0] === key);
  $('main').innerHTML = `<div class="ghead"><h2>${g[1]} <small>#${DAY}</small></h2></div><div class="card"><h3 style="font-size:20px">Already played today</h3><p style="color:var(--mut)">You posted ${esc(g[5](posted[id]))} from another device. New puzzle tomorrow.</p><a class="solid" style="display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:4px;text-decoration:none" href="index.html#board">See the board</a></div>`;
  return true;
}

/* ---------- shell ---------- */
// [key, name, subtitle, game, local result label, board score label]
const GAMES = [
  ['word', 'Dam Word', 'Five letters, six tries', damWord, (s) => (s.score ? s.score + '/6' : 'X/6'), (v) => (v > 6 ? 'X/6' : v + '/6')],
  ['branch', 'Branch Out', 'Four groups of four', branchOut, (s) => s.score + (s.score === 1 ? ' mistake' : ' mistakes'), (v) => (v >= 4 ? 'out of mistakes' : v + (v === 1 ? ' mistake' : ' mistakes'))],
  ['reel', 'Reel', 'Guess the movie', reel, (s) => (s.score ? s.score + '/8' : 'X/8'), (v) => (v > 8 ? 'X/8' : v + '/8')],
  ['top5', 'Top 5', 'Name the whole list', top5, (s) => s.score + '/5', (v) => v + '/5'],
];
let current = 'word';
function tabs() {
  $('tabs').innerHTML = GAMES.map(([id, name, sub, , res, boardRes]) => {
    const s = store.get(id), b = posted[BOARD[id].id], r = s && s.done ? res(s) : b != null ? boardRes(b) : '';
    return `<button class="tab" role="tab" data-g="${id}" aria-selected="${current === id}"><canvas data-i="${id}"></canvas><b>${name}</b><span>${r ? `<span class="done">✓ ${esc(r)}</span>` : sub}</span></button>`;
  }).join('');
  $('tabs').querySelectorAll('canvas').forEach((cv) => pxDraw(cv, ...ICONS[cv.dataset.i], 4));
  const played = GAMES.filter(([id]) => (store.get(id) || {}).done || posted[BOARD[id].id] != null).length;
  $('streak').textContent = `${played}/4 played today`;
}
function show(id, scroll) {
  cleanup(); cleanup = () => {}; current = id; tabs();
  if (!lockedElsewhere(id)) GAMES.find((g) => g[0] === id)[3]();
  const hash = '#' + BOARD[id].id; if (location.hash !== hash) history.replaceState(null, '', hash);
  if (scroll) $('main').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t) show(t.dataset.g, true); });
$('dayTag').textContent = `Day #${DAY} · ` + today.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
startScene($('scene'));
const fromHash = () => (Object.entries(BOARD).find(([, g]) => '#' + g.id === location.hash) || ['word'])[0];
(async () => {
  try { await api.init(async (what) => { if (what === 'auth') { await refresh(); tabs(); } }); } catch (e) { console.warn(e); }
  await refresh();
  show(fromHash());
})();
