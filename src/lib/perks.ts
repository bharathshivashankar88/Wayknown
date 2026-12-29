import type { PassportCountry, Run } from './api';
import { DEMO } from './brand';

/**
 * Perks: offers from travel businesses, unlocked by stamps, never bought with points.
 * There are no partners yet, so these are examples and exist only in the sample version (?demo).
 * Real ones will come from the server, which also decides who has unlocked them. See docs/PERKS.md.
 */
export type Perk = {
  id: string;
  /** where it is, as on a ticket */
  country: string;
  place?: string;
  title: string;
  by: string;
  off: number;
  art: string;
  /** one stamp of a level, a country's whole set, or a number of countries */
  needs: { iso: string; level: number } | { iso: string; all: true } | { countries: number };
  details: string[];
};

const at = `${import.meta.env.BASE_URL}art`;
const EXAMPLES: Perk[] = [
  { id: 'meghalaya', country: 'India', place: 'Meghalaya', title: 'Meghalaya escape', by: 'A stay at a local homestay', off: 10, art: `${at}/perks/meghalaya.webp`, needs: { iso: 'IN', level: 5 }, details: ['Two nights or more, booked directly with the homestay.', 'One use per traveller, within six months of saving it.', 'Not valid with other offers.'] },
  { id: 'kyoto', country: 'Japan', place: 'Kyoto', title: 'Guided walking tour', by: 'A morning with a local guide', off: 15, art: `${at}/perks/kyoto.webp`, needs: { iso: 'JP', level: 4 }, details: ['For up to four people.', 'Book at least three days ahead.', 'One use per traveller.'] },
  { id: 'tuscany', country: 'Italy', place: 'Tuscany', title: 'Olive oil tasting', by: 'At a family-run farm', off: 10, art: `${at}/perks/tuscany.webp`, needs: { iso: 'IT', level: 3 }, details: ['For two people.', 'April to November.', 'One use per traveller.'] },
  { id: 'karnak', country: 'Egypt', place: 'Luxor', title: 'Temple tour at dawn', by: 'With a licensed guide', off: 12, art: `${at}/perks/karnak.webp`, needs: { iso: 'EG', all: true }, details: ['Entry tickets not included.', 'One use per traveller.'] },
  { id: 'esim', country: 'Anywhere', title: 'Travel eSIM', by: 'Data in more than 100 countries', off: 20, art: `${at}/ornament/globe.webp`, needs: { countries: 5 }, details: ['On your first plan.', 'One use per traveller.'] },
];
export const PERKS: Perk[] = DEMO ? EXAMPLES : [];

/** How far along a player is: [have, need]. */
export function progress({ needs }: Perk, passport: PassportCountry[]): [number, number] {
  if ('countries' in needs) return [Math.min(passport.length, needs.countries), needs.countries];
  const stamps = passport.find((p) => p.country_iso === needs.iso)?.stamps ?? [];
  if ('all' in needs) return [stamps.filter(Boolean).length, 5];
  return [stamps[needs.level - 1] ? 1 : 0, 1];
}
export const unlocked = (perk: Perk, passport: PassportCountry[]) => {
  const [have, need] = progress(perk, passport);
  return have >= need;
};
/** The perk this very game opened, if any. */
export const wonBy = (run: Run, iso: string) => PERKS.find(({ needs }) => 'level' in needs && needs.iso === iso && run.questions.some((q) => q.stamp === needs.level));

const KEY = 'wayknown-demo:perks';
export const savedPerks = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
};
export const savePerk = (id: string, on: boolean) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...savedPerks().filter((x) => x !== id), ...(on ? [id] : [])]));
  } catch {
    // private windows: it lasts until the page is closed
  }
};
