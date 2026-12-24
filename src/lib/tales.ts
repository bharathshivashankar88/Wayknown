/**
 * The story behind each stamp, Common to Legendary. Every fact here was checked; the first is a legend and says so.
 * They must never answer a question of the same day: see ORDER.
 */
export type Tale = { title: string; opening: string; text: string[]; note: string };

const TALES: Record<string, Tale[]> = {
  JP: [
    {
      title: 'The letter burned on the mountain',
      opening: 'An old bamboo cutter once found a tiny girl, glowing inside a stalk.',
      text: [
        'She grew up so lovely that the emperor himself fell in love with her. But she came from the moon, and one night the moon took her back. She left him a letter, and a potion for living for ever.',
        'What use was for ever without her? He had them both burned on top of a great mountain. An old word for undying is fushi. Some say that is how Mount Fuji got its name.',
      ],
      note: 'A legend more than a thousand years old. Nobody knows who wrote it.',
    },
    {
      title: 'The tower made of tanks',
      opening: 'In 1957 Tokyo was still mending after the war, and it began to build upwards.',
      text: [
        'At least four hundred people worked on the tower each day. About a third of its steel came from American tanks, wrecked in the Korean War and sold for scrap.',
        'It opened just before Christmas in 1958, 333 metres tall, and beat the Eiffel Tower by 13. The orange and white was never about fashion. It is there so that planes can see it. Look up at night and you are looking at old tanks, lit like a lantern.',
      ],
      note: 'It is repainted every five years, by hand, with brushes.',
    },
    {
      title: 'Ten thousand thank-yous',
      opening: 'Make a wish at the foot of this hill. If it comes true, you say thank you with a gate.',
      text: [
        'People have done so for some four hundred years. Today about ten thousand gates climb the hill, in places so close together that you walk through a red tunnel.',
        'Look at the back of each one and you find a name: a family, a shop, a company whose wish came true. Stone foxes keep watch along the way. Some hold a key in their mouth. It is the key to the rice store.',
      ],
      note: 'The shrine dates from the year 711.',
    },
    {
      title: 'Two hundred neighbours, one roof',
      opening: 'The snow is so heavy here that houses have roofs like two hands pressed in prayer.',
      text: [
        'The roofs are thick grass, and every twenty or thirty years each one must be replaced. So the village comes. Up to two hundred neighbours pull off the old roof and lay a new one, by tradition in a single day.',
        'Who helped is written down in a book. When your own roof grows old, the book remembers, and they all come for you.',
      ],
      note: 'The oldest of these books is from 1792. In the attics above, families raised silkworms.',
    },
    {
      title: 'The tree too crooked to cut',
      opening: 'On this island, people say, it rains thirty-five days a month.',
      text: [
        'Deep in the wet forest stands a cedar that is at least two thousand years old, and perhaps seven thousand. Its heart is hollow, so nobody can count the rings.',
        'Loggers cut down the giants around it. This one was too twisted to make good planks, so they left it, and in time it was forgotten. A local man found it again in 1966. After that, the cutting slowly stopped. The crooked tree had helped to save the straight ones.',
      ],
      note: 'Its trunk is more than 16 metres around.',
    },
  ],
};

export const talesOf = (iso: string) => TALES[iso.toUpperCase()] ?? [];

/**
 * Which story is open to everyone, by day from 25 December 2026 (India time, like the game).
 * Kept clear of that day's questions: no gates and foxes on the shrine days, no island on the island day.
 */
const FIRST = Date.UTC(2026, 11, 25);
const ORDER = [1, 3, 0, 4, 2, 1, 4, 3, 0, 2];
const AFTER = [1, 3, 2]; // the last day's questions repeat, and one asks for a natural wonder
export function taleToday(now = Date.now()): number {
  const day = Math.floor((now + 5.5 * 3600_000 - FIRST) / 86_400_000);
  if (day < 0) return 0;
  return ORDER[day] ?? AFTER[day % AFTER.length];
}
