# Game rules and server API

One country a day (India time), the same for everyone. Five questions, one answer each, two tries. One counted game a day; "play again for fun" never changes the passport or ranking.

## Points and stamps

Every answer has a share: how many of all right answers it is.

| Share | Stamp | Points |
|---|---|---|
| 10% or more | Common | 4 |
| 4 to 10% | Uncommon | 8 |
| 1.5 to 4% | Rare | 12 |
| 0.5 to 1.5% | Epic | 16 |
| under 0.5% | Legendary | 20 |

- **Clock:** 20 seconds per question (22 on the server, for slow connections). After that a right answer earns a Common stamp. This makes searching the web pointless without punishing slow players.
- **Second try:** the stamp stays, the points halve.
- Every game is out of 100: 20 a question. The headline score stays "4 of 5".

**Where shares come from** (`private.price_prompt`): `(100 x editor's share + real answers) / (100 + all real answers)`. The estimate counts as 100 players and fades as people play. Shares are set once a day per question, from earlier days only, so everyone playing the same day gets the same points. Practice games never count.

Matching ignores accents, case and punctuation, accepts aliases, and forgives small typos (trigram similarity of 0.5 for 4+ letters).

## Rankings

Rankings count saved points (`private.points_book`, one line for every finished game), for all five games together or one: `today`, `week` (since Monday, also for friends) and `world` (all time). In one country a ranking is out of 100: the best go at a game, or the Way Score for all of them. Ties share a rank. Visited countries earn no points, because nobody can check them.

**The stamps** are built by `python3 art/build_stamps.py jp` from the paintings in `art/jp/`: every level has its own ink, pattern, printed value and name plate (Legendary is black and gold), plus `stamp-0` for a day without one. The finish screen and the shared picture put the stamp on the country's flag (`flag.svg` under `cloth.webp`); the share page is wrapped in the ink and pattern of the level.

**The screens**: Home (`#/`) is the front door: the globe, today's country, every country with its games, then the games themselves. Today (`#/today`) is today's country page with its five games.

**Open countries (packs)**: India, Italy, Egypt, Brazil and Mexico stay open beside today's country (`#/c/IN`). Each offers one new set of five questions a day until the player has had them all; nobody meets a set twice. A set kept for a coming country of the day is held back until its day has passed, then joins its country (so Japan opens this way too). A friend's dare always brings the friend's own questions. They count for the passport and the World ranking, never for Today or This week, so the daily game stays fair. Server: `packs()`, `pack()`, `start_pack()`, `pack_result()`.



**The demo** (`?demo`, `lib/demo.ts`): the whole app with made-up players, for showing it around. It never calls the server, never touches the visitor's real player, and every page and shared picture says it is a sample. Never put made-up players in the live ranking.

**What players share** (`day_result`, `lib/postcard.ts`): the day's rarest stamp, large, with its level name and a postmark for their rank. The map is only a small detail on it; a full map picture is the second choice on the Share page. Winner (red), top 10% (gold), 25% (silver), 50% (bronze), otherwise Explorer (navy). With fewer than 20 players it says "3rd of 8" instead. It can be shared at once as "so far"; the final one waits on Home the next day until it is opened.

## Calls players may make

| Call | Does |
|---|---|
| `daily()` | today's country and this player's run |
| `start_daily(p_practice)` | starts or resumes a game |
| `open_question(p_run)` | reveals the next question and starts its clock; reopening never restarts it |
| `answer_daily(p_run, p_guess)` | `correct`, `again`, `missed` or `empty`, with stamp, points and share |
| `passport()` | per country: best score, best points, stamps held by level and the day each level was first earned |
| `standings(p_board, p_game)`: today, week, world, friends; all, rare, pinpoint, where, table, time | top 20, own row, games, stamps by level, share of players beaten. Counts saved points, so the five games add up to `all` |
| `rankings(p_board)` | the old Rare Finds ranking, only for pages opened before 28 December 2026 |
| `day_result(p_today)` | today's rank so far, or the final one of the last day finished |
| `account()`, `set_home(p_iso)`, `delete_account()` | the player's own profile |
| `new_name()` | draws another traveller name |
| `visited()`, `set_visited(p_iso, p_on)` | countries the player says they've been to |

Older functions (`start_journey`, `start_round`, `submit_dig_guess`, `finish_journey`) are for the server only: called directly they would allow unlimited tries.

Tested on the real database, 24 Dec 2026, then rolled back: all five levels, clock, second try, hidden questions, blocked shortcuts, rankings, names, visited countries, shares adding to 100% after real answers.

## Coming back and bringing friends (27 December 2026)

- **Dare:** every finished game that counts has a link, `#/d/<code>` (`public.dare`, `dare_view`, `accept_dare`; tables `private.dares`, `private.companions`). It shows the sender's traveller name, points and stamp levels, never an answer. Today's questions can be met on the same day; an open country on any day. Once the friend has finished a game, the two are companions and share the Friends board: every point since Monday.
- **What is shared:** the postcard, or a short text with one coloured square per question, black where it was missed.
- **Trail:** days played (`public.trail`). One missed day is a rest day; two in a row start a new trail. Deliberately no countdowns, lost lives or guilt: one game a day that counts, and then it is done.
- **Rarity at a glance:** one to five stars (`Stars`) on the result, the stamp row and the how-to; beams and a glow grow from Rare to Legendary, Common stays plain. The postmark never covers the level's name.
- **No answers:** the game never shows an answer the player didn't give, not after a miss and not at the end (owner's decision, 27 December).
- **Real travellers:** players look like people, not bots. A name of their own (`set_name`, checked by `private.good_name`; barred words live in `private.barred_words`, loaded apart from this repo), the animal as crest, the home flag, a tick for Google sign-in, days played and countries visited (ticked by the player, not proven), and their Google photo only if they switch it on. `private.face` is the one place that decides what others see.
- **Traveller identity:** `#/profile` (animal, stats, titles, friends), `#/profile/edit` (choose one of 24 animals, shuffle the word, or an own name), `#/profile/settings`, and `#/t/code`, the page every traveller has. Titles are in `src/lib/identity.ts`, worked out from `private.stats`, never stored.
- **Friends:** by asking (`ask_friend`), by saying no or leaving (`leave_friend`, the other side isn't told), or by playing from a dare link. Only friends can send each other a challenge (`challenge`), which waits on Home until the friend has played that game.
- **Real travels are private by default** (`show_travels`). The list of countries is never sent to anyone else.
- **Instagram:** an optional username (`private.handles`), typed by the player and not checked. Only dares and the Friends board show it. Instagram has no sign-in for personal accounts.
- **Spelling:** one wrong letter is forgiven in words of five letters or more, two in words of eight or more, if the first letter is right. Rejected answers are kept in `dig_misses`; read them often and add what should have counted.
- **Schedule:** never show one country two days running for longer than needed; each day's title after the colon is its theme.

## Five games in every country (28 December 2026)

Every country page (`#/c/IN`, or `#/today` for today's) opens the same five games, 100 points each. Code: `src/games/`; server: migration `country_games`.

| Game | How | Points |
|---|---|---|
| Rare Finds | the five questions above | as above |
| Pinpoint | drop a pin, five places | 20 within 40 km, then 16, 12, 8, 4, 0 by 90, 160, 260, 450 km (times a measure per country, the third value of the answer, so all six are about equally hard) |
| Where in the World? | name a painting under mist, two tries | 20 for the first 6 seconds, then 4 less every 4 seconds; half for a second try |
| Local Table | pick the two things in a dish, five dishes | 20 for both, 4 for one |
| Time Traveller | put five moments in order, two tries | 20 each at the first try, 10 at the second |

- **One new set of each game a day**, in every country, until the player has had them all. A set started is resumed, and its points never change.
- **The postcard** gains a part for each game played once. When every open game has been played, it is whole and the wide Expedition stamp is earned (`#/c/IN/stamp`). A game without questions yet says "Opening soon" and does not count.
- **Japan's Rare Finds** uses the daily sets, so each opens on Japan's page once its day has passed. With none left it says "Opens when Japan is today's country".
- **Points saved** (`private.points_book`): one line for every game that counted (each worth the points it was played for), never changed afterwards, earlier games included. The total is shown on Home, the country pages and the profile. A line with a negative number and the reason `used` is how points will be spent one day; nothing can be bought with them yet, so the app doesn't promise anything. They do not count for any ranking: those stay Rare Finds only.
- **Calls:** `explore()` (points and every country's games), `open_game(p_iso, p_game)` (starts, resumes, or shows the finished one), `answer_game(p_play, p_part, p_answer)`. Answers, clock and points stay on the server. The reply never says what was missed: Pinpoint gives the distance and a ring, the others only what the player got right.
- **Balance** (audit of 28 December 2026): pure luck scores about 34 of 100 in Where in the World?, 22 in Local Table, 30 in Time Traveller and 8 to 24 in Pinpoint. Check this again whenever a rule changes. Every set must have an order of its own: the answers may never stand in the same places from country to country.
- **The sample version** has its own small Japan set in `lib/demo-games.ts`, never used in the real game.

## The Way Score

A country's Way Score is the player's best go at each of its open games, averaged, out of 100 with at most one decimal; a game not played yet counts as nothing, so every game can only lift it. It stands on the country page with a Share button (`#/c/IN/score`), which draws the picture for WhatsApp and Instagram (`src/lib/scorecard.ts`, 1080 by 1350): the painting as a big stamp, the score over the country's outline, and one small stamp for each game. `FOCUS` there says where each painting is cut. The server's own sum is in `ranking_in` (migration `out_of_100`), which also turned every earlier point into two fifths of itself; nothing was rounded.

## The first game (2 January 2027)

Home leads straight into today's five questions. There is no help page before Rare Finds: the first question explains it in two lines, and a traveller's very first question has no clock (`dig_plays.untimed`, set by the server). The clock is announced with the first result. The "?" beside the country opens the full guide at any time. The other four games still explain themselves first.

The calendar (`dig_schedule`) runs to 30 April 2027 through all 52 countries; a set returns after 60 days at the soonest. A set closes in its country for the week before its day.

Daily totals: `select * from private.steps order by day desc, step`. `fresh` is a device's first day. Opening `#team` once on a device keeps its visits out of the count.
