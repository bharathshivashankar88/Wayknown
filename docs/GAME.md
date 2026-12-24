# Game rules and server API

## The daily journey

- One country per day, the same for everyone (`dig_schedule`; the latest scheduled date on or before today wins).
- A journey is 6 rounds, played in order, 15 seconds each. Each round is one prompt, such as "Name cities in Japan".
- The player types answers; each one is matched on the server.

## Matching (server, `private.norm` and `submit_dig_guess`)

1. Normalise: remove accents, lowercase, keep letters and digits only.
2. Exact match on the canonical answer or any alias.
3. Otherwise trigram similarity ≥ 0.5, for inputs of 4+ characters (catches typos like "okonomiyake").
4. Results: `found`, `duplicate`, `not_found`, `time_up`, `finished`.
5. The server allows the round's seconds + 5 for network delay.

## Points

`points = min(6, 1 + log2(1 / share))`

`share` is the fraction of players who give that answer. Until an answer list has 100 finished plays, `share` is the editor's estimate in `dig_answers.editor_share`. Sushi (share .9) is worth about 1; Rakugo (.003) is worth 6.

## Stages (decided on the server when a journey finishes; `src/lib/stages.ts` mirrors them for live progress)

| Stage | Needs |
|---|---|
| Newcomer | start |
| Tourist | 3 answers |
| Explorer | 15 light and 2 answers with share ≤ 0.2 |
| Insider | 40 light and 4 answers with share ≤ 0.05 |
| Wayfinder | 75 light and 4 answers with share ≤ 0.01 |

Light = sum of points. Common answers alone stop at Explorer by design.

## RPCs (all `security definer`, authenticated only)

| Call | Returns |
|---|---|
| `today_journey()` | country, title, rounds, seconds, topics (each round's prompt), status `new` / `in_progress` / `finished` |
| `start_journey()` | `journey_play_id` and each round's prompt, category, seconds, state; resumes if already started |
| `start_round(p_journey_play, p_round)` | starts round n (must be in order; earlier rounds close), returns `play_id` |
| `submit_dig_guess(p_play, p_guess)` | match result with answer, share, points |
| `finish_journey(p_journey_play)` | finds, find_count, answer_count, points, stage; the first finish fixes the score |
| `today_board()` | players finished today, top score, players reaching each stage; after finishing also `me` (points, stage, rank, beat_pct) and the day's rarest answer |
| `start_dig`, `finish_dig` | old single-prompt game, kept for compatibility |

## Tables

`countries`, `dig_prompts`, `dig_answers` (canonical, aliases, editor_share), `dig_journeys`, `dig_journey_rounds`, `dig_schedule`, `dig_journey_plays`, `dig_plays`, `dig_finds`. Answer lists are never readable by clients.

## Tested on the real database (22 Dec 2026)

A full journey as the demo user: exact, typo, alias and accent matches; duplicates; misses; English translation rejected in the words round; skipping a round blocked; answers after finishing rejected; resume after finishing returns finished. Rolled back afterwards.

Not yet tested: a guess arriving after the time limit.

## Daily board (tested 24 Dec 2026, rolled back)

Four test players: scores, stages, ranks and percentages correct; finishing twice keeps the first score; the rarest answer is hidden until you finish. Journeys finished before scores were kept were backfilled.

## Practice replays

The first journey of the day is the ranked one. Once it is finished, `start_journey(p_practice => true)` starts a fresh practice run of the same journey, as often as the player likes. Practice runs (`practice = true` on `dig_journey_plays` and `dig_plays`) never count on the board, in Home's status, or towards how rare an answer is.

## Opening the map

Each right answer opens 1 of 24 pieces; an answer with share ≤ 0.05 opens 2 (`src/lib/maps.ts`). This is display only and derived from the server's finds. Stages and rank still come from points, so a fully open map does not guarantee Wayfinder.
