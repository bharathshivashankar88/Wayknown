# Adding content

## A new country

1. **Art from the owner** (never generated here): the open map as a stamp, about 1024×1536, on a plain dark background. Check the shape and borders of the country against a real map.
2. **Prepare it.** Cut out the background, export `public/scenes/<iso>/map.webp` about 900 px wide, and add `cover.webp` with the proportions of the picture area.
3. **Register it** in `src/lib/maps.ts`: size, picture area in % (inside the frame) and the opening order. Lay a 4×6 grid over the art to choose it: famous landmarks first, the best surprise last.
4. **Prompts.** A migration that adds 6 prompts (15 s each) and a journey with rounds 1–6, then schedules a date. See `supabase/migrations/20261222100100_japan_journey_content.sql` as the template.

## Writing answer lists

- 30–50 answers per prompt, ranging from the obvious to the deep.
- `editor_share` is your honest guess of the fraction of players who would name it: obvious ~0.5–0.95, known ~0.05–0.2, deep ~0.001–0.01.
- Aliases: alternate spellings, romanisations, common English names of the same thing ("Mount Fuji" ← "fuji", "mt fuji"). In a "words" round, do not alias English translations.
- Avoid answers that belong equally to another prompt in the same journey unless both are fair.
- Spot-check with a rolled-back test play (see `docs/GAME.md`).

## Japan (live)

Dishes 46, cities 43, places 40, festivals and traditions 28, words 40, arts and sports 34.
