# Adding a country

1. **Art from the owner** (never generated here), as separate large files, 2000 px wide, all with exactly the same composition:
   - `blank`: the engraving, no route dots drawn on it
   - `full`: the same stamp in full colour, no dots
   - five small pictures, each in colour and as an outline
2. **Layers.** Cut `full` into five soft-edged parts, one per question, and save with transparency to `public/art/<iso>/part-1..5.webp`, plus `blank.webp` and `mini-1..5(.webp|-off.webp)`.
3. **Register** it in `src/lib/countries.ts`: size, files, names of the five destinations and six route stops (start plus five).
4. **Questions.** A migration with five prompts (`seconds` 86400), 25 to 45 answers each with aliases, a journey, and a `dig_schedule` date. Template: `supabase/migrations/20261224160000_daily_five.sql`. Leave out any answer the question itself gives away.
5. Remove it from `COMING_SOON`.

Check country shapes and borders on stamps against a reliable map, India's above all: showing its borders incorrectly is a legal matter in India.
