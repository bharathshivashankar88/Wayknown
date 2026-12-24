# Adding a country

1. **Art from the owner** (never generated here): one map of the country in full colour (portrait, about 5:6, no text or markers), and five tall stamps, one per level, from the famous to the hidden. Large files, one image each.
2. **Prepare it** in `public/art/<iso>/`: `map.webp` (the parchment version, made from the colour map), `map-1..5.webp` (colour regions with soft edges, in route order), `stamp-1..5.webp` (560x1130) and `-small` copies (168x339).
3. **Register it** in `src/lib/countries.ts`: size, five regions with marker positions, five stamp names.
4. **Questions.** A migration with five prompts (`seconds` 86400), 25 to 45 answers each with aliases, a journey, and a `dig_schedule` date. Template: `supabase/migrations/20261224160000_daily_five.sql`. Leave out any answer the question itself gives away.
5. Remove it from `COMING_SOON`.

Check country shapes and borders on stamps against a reliable map, India's above all: showing its borders incorrectly is a legal matter in India.
