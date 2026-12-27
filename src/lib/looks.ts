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

const A: Look['spots'] = [[92, 236, -7], [268, 231, 5], [97, 347, 6], [299, 351, -6], [196, 413, 9]];
const B: Look['spots'] = [[270, 235, 6], [93, 232, -5], [264, 348, -7], [64, 350, 5], [167, 412, -10]];
const C: Look['spots'] = [[91, 238, 5], [269, 238, -8], [262, 420, 6], [66, 361, -5], [180, 335, 8]];

export const LOOKS: Record<string, Look> = {
  JP: { native: '日本', arrived: '到着', code: 'JPN', tint: '#a3221c', spots: A },
  IN: { native: 'भारत', arrived: 'आगमन', code: 'IND', tint: '#8f430c', spots: B },
  EG: { native: 'مصر', arrived: 'وصول', code: 'EGY', tint: '#74490d', spots: C },
  IT: { native: 'Italia', arrived: 'ARRIVO', code: 'ITA', tint: '#2a5a3e', spots: A },
  BR: { native: 'Brasil', arrived: 'CHEGADA', code: 'BRA', tint: '#175c3f', spots: B },
  MX: { native: 'México', arrived: 'LLEGADA', code: 'MEX', tint: '#8d2451', spots: C },
};

/** Cover leather, chosen by where home is. */
const GREEN = ['PK', 'SA', 'BD', 'NG', 'MX', 'EG', 'MA', 'ID', 'SN', 'GH', 'CI', 'ML', 'BF', 'NE', 'BJ', 'MR', 'LY', 'IR', 'JO', 'IQ'];
const RED = ['JP', 'CN', 'SG', 'CH', 'KR', 'RU', 'TR', 'PE', 'CO', 'CL', 'BO', 'EC', 'FR', 'IT', 'ES', 'PT', 'DE', 'NL', 'BE', 'AT', 'IE', 'PL', 'SE', 'DK', 'FI', 'GR', 'CZ', 'HU', 'NO', 'TH', 'MY'];
export const leather = (home?: string | null) => (home && GREEN.includes(home) ? ['#1c5a41', '#0d3526'] : home && RED.includes(home) ? ['#8a2430', '#571019'] : ['#1f466f', '#102b40']);
