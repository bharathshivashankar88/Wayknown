# Adding a country

1. **Art from the owner** (never generated here): one map of the country in full colour (portrait, about 5:6, no text or markers), and five tall stamps, one per level, from the famous to the hidden. Large files, one image each.
2. **Prepare it** in `public/art/<iso>/`: `colour.webp` (1080 wide), `faded.webp` (the same picture, pale and warm), `stamp-1..5.webp` (560x1130), `-small` copies (168x339) and `scene-1..5.webp` (220 square, cut from the stamp).
3. **Register it** in `src/lib/countries.ts`: size, two teaser squares, five stamp names.
4. **Questions.** A migration with five prompts (`seconds` 86400), 25 to 45 answers each with aliases, a journey, and a `dig_schedule` date. Template: `supabase/migrations/20261224160000_daily_five.sql`. Leave out any answer the question itself gives away.
5. Remove it from `COMING_SOON`.

Check country shapes and borders on stamps against a reliable map, India's above all: showing its borders incorrectly is a legal matter in India.

Japan's `colour.webp` was rebuilt from the owner's two screen mockups, where only 9 of 20 squares were in full colour. Replace it (and `faded.webp`) when the owner sends a clean full-colour map.

Question banks hold the answers, and this repository is public: load new ones straight into the database and never commit them.

## Open countries from one painting

With only one landscape stamp painting, `python3 art/build_country.py <iso>` makes everything a country needs (map, five level stamps, row pictures, "next time"). Add it to `PACKS` in `countries.ts`, a `flag.svg`, and load five questions with `pack = true` on the journey (private, straight into the database). When the owner paints a real map and five places, use `build_stamps.py` instead. Take the country's cities out of `lib/cities.ts`.

## A country with its five paintings

Save them as `art/<iso>/1.webp` to `5.webp` (1024 by 1536, no frame or text, Common to Legendary), add the five places in `art/build_covers.py` and `PACKS`, and run it. It makes the stamps, the cover, the map in squares and the row. A missing painting borrows the first. Do not run `build_country.py` for that country again. The places can be answers to its questions, so ask the "name a place" question first.
