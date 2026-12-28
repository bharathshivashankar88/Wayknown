import { ATLAS } from './atlas';

/** What makes each country's passport page its own. The paper itself is art/passport/<iso>-page.svg (art/build_passport.py). */
export type Look = {
  /** the country's own name for itself, and the word a traveller sees on arriving */
  native: string;
  arrived: string;
  code: string;
  /** the ink of the page's print */
  tint: string;
  /** where the five stamps landed: x, y, turn */
  spots: [number, number, number][];
};

// five stamps with paper around each
const A: Look['spots'] = [[100, 104, -6], [258, 138, 5], [102, 236, 4], [272, 284, -5], [128, 380, 8]];
const B: Look['spots'] = [[258, 106, 5], [102, 132, -5], [262, 240, -4], [84, 284, 4], [226, 380, -8]];
const C: Look['spots'] = [[102, 102, 4], [256, 142, -6], [100, 238, -5], [274, 286, 5], [136, 382, 7]];

export const LOOKS: Record<string, Look> = {
  JP: { native: '日本', arrived: '到着', code: 'JPN', tint: '#a3221c', spots: A },
  IN: { native: 'भारत', arrived: 'आगमन', code: 'IND', tint: '#8f430c', spots: B },
  EG: { native: 'مصر', arrived: 'وصول', code: 'EGY', tint: '#74490d', spots: C },
  IT: { native: 'Italia', arrived: 'ARRIVO', code: 'ITA', tint: '#2a5a3e', spots: A },
  BR: { native: 'Brasil', arrived: 'CHEGADA', code: 'BRA', tint: '#175c3f', spots: B },
  MX: { native: 'México', arrived: 'LLEGADA', code: 'MEX', tint: '#8d2451', spots: C },
  ...Object.fromEntries(Object.entries(ATLAS).map(([iso, [, native, arrived, code, tint]], i) => [iso, { native, arrived, code, tint, spots: [A, B, C][i % 3] }])),
};

/** The real colour of each country's passport (passportindex.org, December 2026). Every one not named here is blue. */
const COVERS: Record<'red' | 'green' | 'black', string> = {
  red: 'AL AD AT BH BE BO BN BG KH CN CO CY CZ DK EC GQ EE ET FI FR GE DE GR HU IR IE IT JP XK LV LT LU MG MY MV MT MD MC MN ME MM NP NL MK NO OM PE PH PL PT QA RO RU SN RS SC SG SK SI ES SE CH TH TL TR UZ',
  green: 'DZ AZ BD BJ BF CM CF TD KM CI EG GA GM GH GN GW ID LS LR MO ML MR MX MA NA NE NG PK SA SL SB ZA TW TG TO TN TM VU VA ZM ZW',
  black: 'AO CG MW NZ PS TJ TT',
};
const DYES = { red: ['#8f2433', '#5a0f1b'], green: ['#1d5c40', '#0b3524'], black: ['#33373c', '#131619'], blue: ['#25467c', '#0f2347'] };
/** The cover's colour, lit side and dark side */
export const leather = (home?: string | null) => {
  const dye = (Object.keys(COVERS) as (keyof typeof COVERS)[]).find((k) => home && COVERS[k].split(' ').includes(home));
  return home ? DYES[dye ?? 'blue'] : ['#1f466f', '#102b40'];
};
