# Adding content

## A new country

1. **Art from the owner** (made in ChatGPT, never generated here):
   - `journey.webp`: portrait painting (about 2:3) with a clear winding path from bottom to top.
   - `scene.png`: one lit painting of the country for the stamp.
2. **Stamp layers.** From the lit painting, produce in `public/scenes/<iso>/`:
   - `lit.webp`: the painting as is
   - `dusk.webp`: lights off, desaturated, blue-hour grade
   - `lights-landmarks.webp` and `lights-streets.webp`: RGBA masks of warm light only (warm, saturated, bright pixels; exclude snow and clouds), split by image band
   Register the country in `src/lib/countries.ts`.
3. **Trail.** Trace the painted path into `points` (image pixel space) and choose 4 `gates` on it (Tourist, Explorer, Insider, Wayfinder) plus `flags` positions `[x, y, width, height]`. Add to `src/lib/trails.ts`. The Japan path was traced with a shortest-path search over a mask of the path colour; check it by overlaying the SVG on the image.
4. **Prompts.** A migration that adds 6 prompts (15 s each) and a journey with rounds 1–6, then schedules a date. See `supabase/migrations/20261222100100_japan_journey_content.sql` as the template.

## Writing answer lists

- 30–50 answers per prompt, ranging from the obvious to the deep.
- `editor_share` is your honest guess of the fraction of players who would name it: obvious ~0.5–0.95, known ~0.05–0.2, deep ~0.001–0.01.
- Aliases: alternate spellings, romanisations, common English names of the same thing ("Mount Fuji" ← "fuji", "mt fuji"). In a "words" round, do not alias English translations.
- Avoid answers that belong equally to another prompt in the same journey unless both are fair.
- Spot-check with a rolled-back test play (see `docs/GAME.md`).

## Japan (live)

Dishes 46, cities 43, places 40, festivals and traditions 28, words 40, arts and sports 34.
