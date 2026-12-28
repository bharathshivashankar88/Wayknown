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

// two rows and a seal, close together but never over each other's words
const A: Look['spots'] = [[88, 236, -5], [270, 234, 4], [85, 345, 5], [304, 351, -5], [201, 404, 8]];
const B: Look['spots'] = [[273, 236, 5], [90, 234, -4], [275, 345, -5], [57, 350, 4], [160, 404, -8]];
const C: Look['spots'] = [[89, 236, 4], [271, 234, -5], [275, 346, 4], [56, 351, -4], [160, 404, 7]];

export const LOOKS: Record<string, Look> = {
  JP: { native: '日本', arrived: '到着', code: 'JPN', tint: '#a3221c', spots: A },
  IN: { native: 'भारत', arrived: 'आगमन', code: 'IND', tint: '#8f430c', spots: B },
  EG: { native: 'مصر', arrived: 'وصول', code: 'EGY', tint: '#74490d', spots: C },
  IT: { native: 'Italia', arrived: 'ARRIVO', code: 'ITA', tint: '#2a5a3e', spots: A },
  BR: { native: 'Brasil', arrived: 'CHEGADA', code: 'BRA', tint: '#175c3f', spots: B },
  MX: { native: 'México', arrived: 'LLEGADA', code: 'MEX', tint: '#8d2451', spots: C },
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
