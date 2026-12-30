# Daily Dam

A daily arcade for a group of friends: five puzzles a day, one shot each. Everyone signs up with their email and designs their own pixel beaver (girl or boy, then fur, sweater, extras, sunglasses, what it's holding and its face). Finished games post themselves, and the podium updates live. There are daily winners, monthly leaderboards, an all-time board, and friends.

It's a plain website (HTML, CSS and JavaScript, no build step) with [Supabase](https://supabase.com) for sign-in and the database. Both are free at friend-group size.

## Try it first

Open `index.html` through any local web server, for example:

```bash
npx serve .
```

With `config.js` left empty, the site runs in **demo mode**. Everything is saved only in your browser, there are three sample beavers, and any 6-digit code signs you in.

## Put it online

### 1. Create the database (about 5 minutes)

1. Make a free account at supabase.com and create a new project. Pick a region near your friends.
2. Open **SQL Editor → New query**, paste everything in `supabase/schema.sql`, and press **Run**. This creates the tables, the rules that protect the data, and the five games. At the bottom you'll see a check that should read **games 5, rules 17, live_tables 4**. It's safe to run again any time; it skips what already exists.
3. Open **Authentication → Emails → Templates → Magic Link** and add this line to the email body, so people also get a 6-digit code they can type in:

   ```
   Your code: {{ .Token }}
   ```

4. Click **Connect** at the top of your project and scroll to the code box, or open **Project Settings → API Keys**. Copy the **Project URL** and the **publishable** key (`sb_publishable_…`) or the legacy **anon** key (`eyJ…`) into `config.js`. Either key works. Both values are meant to be public: the database rules decide what anyone can do. Never use the `service_role` or `secret` key here.

### 2. Host the site (about 5 minutes)

1. Push this folder to a GitHub repository.
2. Make a free account at vercel.com, choose **Add New → Project**, and import the repository. Leave the framework as **Other** with no build command, then press **Deploy**.
3. You'll get an address like `daily-dam.vercel.app`.

Netlify and Cloudflare Pages work the same way.

### 3. Tell Supabase your address

In Supabase, open **Authentication → URL Configuration**:

- Set **Site URL** to your site's address, for example `https://daily-dam.vercel.app`.
- Add the same address under **Redirect URLs**.

Do this again if you add a custom domain.

### 4. Your own domain (optional)

Buy a domain, for example from Cloudflare or Namecheap. In Vercel, open **Project → Settings → Domains**, add it, and follow the DNS instructions. Then update the URLs in step 3.

### 5. Make yourself the admin

Sign in on the live site and make your beaver. Then, in the Supabase SQL Editor, run this with your beaver's name:

```sql
update public.profiles set is_admin = true where name = 'YourBeaverName';
```

Admins can remove any score and remove players.

## Good to know

- **Who can join:** anyone with the link can sign up with an email. If someone you don't know joins, remove them in the **Players** list at the bottom of the page (only admins see it).
- **Email limits:** Supabase's built-in email sender only allows a handful of sign-in emails per hour, which is fine for testing. Before inviting the whole group, connect a free email service such as Resend in **Authentication → Emails → SMTP Settings**.
- **Sleeping projects:** free Supabase projects pause after about a week with nobody using them. Daily play keeps yours awake. If it does pause, press **Restore** in the Supabase dashboard.
- **Staying signed in:** people sign in once per device and stay signed in, because the session is saved in the browser and refreshed automatically. Leave **Authentication → Sessions → time-box** and **inactivity timeout** off so sessions never expire. A website saved to an iPhone home screen keeps its own storage, so people sign in once more there.
- **Days:** each player's "today" follows their own clock.
- **The arcade is the home page:** `index.html` has five games of our own: Dam Word, Connect the Logs, Movie Night, Top 5 and Rare Wood. Everyone gets the same puzzle each day. A finished game posts straight to the board when the player is signed in, so there's nothing to paste. A game finished before signing in is posted once the player joins. The first time an admin opens the arcade, any of its games that are missing are added to the board. Old `arcade.html` links still work.
- **Top 5 and Movie Night:** Top 5 answers are picked from a list of every option (all 50 states, every country, and so on), and spelling slips are fixed, so only a real wrong answer costs a strike. Movie Night shows each movie's poster, looked up on Wikipedia by the player's browser and remembered on their device; if one can't be found, a coloured stand-in shows instead.
- **Rare Wood:** five category prompts, 30 seconds each, and every answer must start with the day's letter. Rarer words score more: Twig 20, Pine 35, Oak 50, Walnut 65, Mahogany 80, Ebony 100. Rarity is how uncommon the word is in everyday English, compared with other well-known answers to the same prompt. A word can only be used once a day, small spelling slips are forgiven, and reloading doesn't reset the clock. Two years of days are planned in `rare-words.js`; after that they start again. To accept a missing answer, add it to the right list in that file.
- **Logs and the Dressing Room:** new beavers start with no outfit and a welcome gift of 5 logs. Every finished game earns 1 to 3 logs depending on the result, and the best score of the day in a game earns 3 more once the day is over (if at least 2 beavers played it). Logs buy outfits (jackets, a dress, a tux, sweaters), hats and hair accessories, sunglasses, things to hold, and a room (a background and a piece of furniture) on the **Me** page. Fur, face and girl/boy are always free. Beavers made before the shop keep whatever they were wearing. Logs are counted from the scores on the board; purchases are saved in the `wardrobe` table.
- **Archive:** past days are listed under the games on the home page. Each past game costs 2 logs to unlock and stays unlocked. Archive games are just for fun: they don't go on the rankings or earn logs. Unlocks are saved in the same `wardrobe` table as outfits, so no database change is needed.
- **Rankings:** `rankings.html` has today's podium per game, today's winners, and monthly and all-time wins.
- **Only the five games:** older games still in the database (Krillion, Spotle, Daily Tens) and their scores are hidden. To delete them and their old scores for good, run `delete from public.games where id in ('krillion', 'spotle', 'daily-tens');` in the SQL Editor.
- **Friends:** every player has an invite link (Friends → Copy). Opening it and joining makes you friends straight away. You can also find a beaver by name and send a request, which they accept in their Friends panel. The **Friends / Everyone** switch on the home page and on Rankings picks whose scores you see. Friendships are private: each player only sees their own.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `arcade.js` | The home page: the arcade and its five games, plus friends' scores today |
| `dressing.html`, `dressing.js` | The Me page: Dressing Room shop, friends and account |
| `rankings.html`, `rankings.js` | Podiums, winners, monthly and all-time wins |
| `dam.js` | Shared by both pages: data, top bar, sign-in, beaver builder, friends and invite links |
| `dam.css` | The look |
| `scene.js` | The pixel sunset at the top of each page |
| `beaver.js` | Draws every pixel beaver from its chosen look |
| `api.js` | Talks to Supabase, or the demo store |
| `config.js` | Your Supabase project URL and public key |
| `arcade-words.js` | Word lists for Dam Word |
| `rare-words.js` | Rare Wood's daily letters, prompts and accepted answers. Uses [WordNet 3.1](https://wordnet.princeton.edu/) (© Princeton University) and rarity from [wordfreq](https://github.com/rspeer/wordfreq) (data CC BY-SA 4.0) |
| `arcade.html` | Sends old arcade links to the home page |
| `supabase/schema.sql` | Database tables and access rules |
