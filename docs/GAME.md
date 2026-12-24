# Game rules and server API

One country a day (India time), the same for everyone. Five questions, one answer each, two tries, no clock. Each right answer colours one part of the stamp. The score is right answers out of five. One counted game a day; after it, "play again for fun" never changes the passport.

Matching ignores accents, case and punctuation, accepts aliases, and forgives small typos (trigram similarity ≥ 0.5 for 4+ letters). After two misses the most common answer is shown.

| Call | Does |
|---|---|
| `daily()` | today's country, number of questions, and this player's run if started |
| `start_daily(p_practice)` | starts or resumes; practice only after today's game is finished |
| `answer_daily(p_run, p_guess)` | answers the open question: `correct`, `again`, `missed` or `empty`; finishes the game after the last one |
| `passport()` | best finished stamp per country |

These four are the only functions players may call. They sit on the older journey functions (`start_journey`, `start_round`, `submit_dig_guess`, `finish_journey`), which are closed to players because calling them directly would allow unlimited tries.

Tables: `dig_journeys` and `dig_journey_rounds` (a country and its five questions), `dig_prompts`, `dig_answers`, `dig_schedule`, `dig_journey_plays` (`score`), `dig_plays` (`tries`), `dig_finds`.

Tested on the real database, 24 Dec 2026, then rolled back: right, wrong, second try, missed, aliases, blank answers, finishing, no answers after finishing, practice kept apart, one player unable to use another's game.
