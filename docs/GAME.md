# Game rules and server API

One country a day (India time), the same for everyone. Five questions, one answer each, two tries. One counted game a day; "play again for fun" never changes the passport or ranking.

## Points and stamps

Every answer has a share: how many of all right answers it is.

| Share | Stamp | Points |
|---|---|---|
| 10% or more | Common | 10 |
| 4 to 10% | Uncommon | 20 |
| 1.5 to 4% | Rare | 30 |
| 0.5 to 1.5% | Epic | 40 |
| under 0.5% | Legendary | 50 |

- **Clock:** 20 seconds per question (22 on the server, for slow connections). After that a right answer earns a Common stamp. This makes searching the web pointless without punishing slow players.
- **Second try:** the stamp stays, the points halve.
- A perfect day is 250. The headline score stays "4 of 5".

**Where shares come from** (`private.price_prompt`): `(100 x editor's share + real answers) / (100 + all real answers)`. The estimate counts as 100 players and fades as people play. Shares are set once a day per question, from earlier days only, so everyone playing the same day gets the same points. Practice games never count.

Matching ignores accents, case and punctuation, accepts aliases, and forgives small typos (trigram similarity of 0.5 for 4+ letters).

## Rankings

`today`: points in today's country. `week`: the best two days since Monday, added up, so someone who only plays at weekends can still win. `world`: best day in each country, added up. Ties share a rank. Names are drawn by the server ("Roaming Otter 62"): players can swap but never type one, so there is nothing to moderate and no personal detail to leak. Visited countries are shown beside a name but earn no points, because nobody can check them.

**The stamps** are built by `python3 art/build_stamps.py jp` from the paintings in `art/jp/`: every level has its own ink, pattern, printed value and name plate (Legendary is black and gold), plus `stamp-0` for a day without one. The finish screen and the shared picture put the stamp on the country's flag (`flag.svg` under `cloth.webp`); the share page is wrapped in the ink and pattern of the level.

**The screens**: Home (`#/`) is the front door: the promise, today's country, how it works, the stories and what comes next. Today (`#/today`) is the challenge: the whole map and the way into the questions.

**Open countries (packs)**: India, Italy, Egypt, Brazil and Mexico stay open beside today's country (`#/c/IN`). Each can be played once, on any day. They count for the passport and the World ranking, never for Today or This week, so the daily game stays fair. Server: `packs()`, `pack()`, `start_pack()`, `pack_result()`.

**The stories** (`lib/tales.ts`, `components/Tales.tsx`): every stamp has a short checked story on Home. One is open to everyone each day (`ORDER`, kept clear of that day's questions); the others open for good once their stamp is earned. A new country needs five stories and its own order.

**Cities** (`lib/cities.ts`, `components/Atlas.tsx`): a world map on Home with one checked line per city. None is in a playable country, so none answers a question; remove a country's cities when it becomes playable.

**The demo** (`?demo`, `lib/demo.ts`): the whole app with made-up players, for showing it around. It never calls the server, never touches the visitor's real player, and every page and shared picture says it is a sample. Never put made-up players in the live ranking.

**What players share** (`day_result`, `lib/postcard.ts`): the day's rarest stamp, large, with its level name and a postmark for their rank. The map is only a small detail on it; a full map picture is the second choice on the Share page. Winner (red), top 10% (gold), 25% (silver), 50% (bronze), otherwise Explorer (navy). With fewer than 20 players it says "3rd of 8" instead. It can be shared at once as "so far"; the final one waits on Home the next day until it is opened.

## Calls players may make

| Call | Does |
|---|---|
| `daily()` | today's country and this player's run |
| `start_daily(p_practice)` | starts or resumes a game |
| `open_question(p_run)` | reveals the next question and starts its clock; reopening never restarts it |
| `answer_daily(p_run, p_guess)` | `correct`, `again`, `missed` or `empty`, with stamp, points and share |
| `passport()` | per country: best score, best points, stamps held by level |
| `rankings(p_board)`: today, week, world | top 20, own row, share of players beaten |
| `day_result(p_today)` | today's rank so far, or the final one of the last day finished |
| `account()`, `set_home(p_iso)`, `delete_account()` | the player's own profile |
| `new_name()` | draws another traveller name |
| `visited()`, `set_visited(p_iso, p_on)` | countries the player says they've been to |

Older functions (`start_journey`, `start_round`, `submit_dig_guess`, `finish_journey`) are for the server only: called directly they would allow unlimited tries.

Tested on the real database, 24 Dec 2026, then rolled back: all five levels, clock, second try, hidden questions, blocked shortcuts, rankings, names, visited countries, shares adding to 100% after real answers.
