import type { ReactNode } from 'react';

import type { Account, PassportCountry } from '../lib/api';
import { ATLAS } from '../lib/atlas';
import { LEVELS, type CountryArt } from '../lib/countries';
import { leather, LOOKS } from '../lib/looks';
import { INK, WorldStamp, type Country, type World } from './Been';
import type { Moment } from './Book';
import { EntryStamp, SIZE, SERIF, stampDate, T, VisitStamp, Worn } from './Ink';
import { emblemOf, Wordmark } from './ui';

/** The pages of the passport, 360 by 500 units each, drawn only with attributes so that any page can be saved as a picture. */
const paper = `${import.meta.env.BASE_URL}art/passport`;
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const NAVY = '#102b40';
const SOFT = '#46586c';

/** Paper as in a real one: nearly white, its pattern only a breath, one watermark. `head` is the quiet line at the top. */
const Sheet = ({ of, tint = '#3d5a73', n, title, head, mark = true, children }: { of: string; tint?: string; n: number; /** what a screen reader hears */ title: string; head: string; mark?: boolean; children?: ReactNode }) => (
  <svg viewBox="0 0 360 500" role="img" aria-label={title} preserveAspectRatio="xMidYMid slice" className="page-art">
    <g data-back>
      <rect width="360" height="500" fill="#fefdfa" />
      <image href={`${paper}/${of.toUpperCase() in ATLAS ? 'own' : of}-page.svg`} width="360" height="500" opacity="0.300" />
      {of !== 'own' && mark && <image href={`${paper}/${of}-mark.webp`} x="60" y="292" width="240" height="160" opacity="0.140" />}
    </g>
    <T x={180} y={32} s={13} w={600} fill={tint} font={SERIF} gap={1}>
      {head}
    </T>
    {children}
    <T x={180} y={484} s={12} w={600} fill={tint} font={MONO}>
      {String(n)}
    </T>
  </svg>
);

const land = (m: Moment, i: number) => ({ className: m === 'landing' ? 'thud' : undefined, opacity: m === 'before' ? 0 : undefined, style: m === 'landing' ? { animationDelay: `${150 + i * 170}ms` } : undefined });

/** The machine's lines. They say plainly what this is. */
const code = (t: string, length = 36) => t.toUpperCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Z0-9]+/g, '<').padEnd(length, '<').slice(0, length);

type Held = { iso: string; art: CountryArt; held?: PassportCountry; me: Account | null; n: number; moment: Moment };

/** The left page of a country: its visa, and nothing else. */
export function VisaPage({ iso, art, held, me, n, moment }: Held) {
  const look = LOOKS[iso];
  const have = held?.stamps.filter(Boolean).length ?? 0;
  const first = held && [...(held.dates ?? []), held.date].filter(Boolean).sort()[0]!;
  const field = (x: number, y: number, name: string, value: string, max: number) => (
    <>
      <T x={x} y={y} s={9.5} w={500} fill={SOFT} anchor="start">
        {name}
      </T>
      <T x={x} y={y + 16} s={15} w={600} fill={NAVY} anchor="start" max={max}>
        {value}
      </T>
    </>
  );
  return (
    <Sheet of={iso.toLowerCase()} tint={look.tint} n={n} head="Visas" title={`Visa for ${art.name}${held ? `, best score ${held.points}, ${have} of 5 stamps` : ', not given yet'}`}>
      {held ? (
        <g {...land(moment, 0)}>
          <clipPath id={`k${iso}`}>
            <rect x="18" y="56" width="324" height="208" rx="5" />
          </clipPath>
          <rect x="19.500" y="59" width="324" height="208" rx="5" fill="#2a3a48" opacity="0.200" />
          <g clipPath={`url(#k${iso})`}>
            <rect x="18" y="56" width="324" height="208" fill="#fffefb" />
            <image href={art.colour} x="150" y={118 - (192 * art.height) / art.width / 3} width="192" height={(192 * art.height) / art.width} opacity="0.200" />
            <linearGradient id={`melt${iso}`}>
              <stop offset="0" stopColor="#fffefb" />
              <stop offset="1" stopColor="#fffefb" stopOpacity="0" />
            </linearGradient>
            <rect x="149" y="56" width="110" height="208" fill={`url(#melt${iso})`} />
            <rect x="18" y="56" width="324" height="7" fill={look.tint} />
            <rect x="18" y="222" width="324" height="42" fill="#fffefb" />
          </g>
          <rect x="18" y="56" width="324" height="208" rx="5" fill="none" stroke={look.tint} strokeOpacity="0.550" strokeWidth="1" />
          <T x={32} y={92} s={21} fill={look.tint} font={SERIF} anchor="start">
            {look.native === art.name ? art.name : `${art.name}  ${look.native}`}
          </T>
          <T x={328} y={91} s={16} fill={look.tint} font={SERIF} anchor="end" gap={2}>
            Visa
          </T>
          <rect x="32" y="106" width="78" height="100" fill="#fff" stroke={SOFT} strokeOpacity="0.500" strokeWidth="0.800" />
          {me && <image href={emblemOf(me.crest)} x="35" y="120" width="72" height="72" />}
          {field(126, 117, 'Traveller', me?.name ?? '', 200)}
          {field(126, 152, 'First entry', stampDate(first!), 104)}
          {field(246, 152, 'Valid', 'For good', 90)}
          {field(126, 187, 'Best score', `${held.points}`, 90)}
          {field(246, 187, 'Stamps', `${have} of 5`, 90)}
          {[`V<${look.code}<${code(me?.name ?? '', 32)}`.slice(0, 36), code(`wayknown unofficial not for travel`)].map((l, i) => (
            <text key={i} x="32" y={238 + i * 16} fontFamily={MONO} fontSize="12" fontWeight="600" fill={NAVY} textLength="296" lengthAdjust="spacingAndGlyphs">
              {l}
            </text>
          ))}
        </g>
      ) : (
        <>
          <rect x="18" y="56" width="324" height="208" rx="5" fill="none" stroke={look.tint} strokeWidth="1.200" strokeDasharray="5 6" strokeOpacity="0.500" />
          <T x={180} y={132} s={22} fill={NAVY} font={SERIF}>
            {art.name}
          </T>
          <T x={180} y={iso === 'JP' ? 160 : 154} s={14} w={500} fill={SOFT}>
            {iso === 'JP' ? 'Comes round as a country of the day' : 'Your visa goes here'}
          </T>
        </>
      )}
    </Sheet>
  );
}

/** The right page: an entry stamp for each level earned, in plain ink on open paper. */
export function StampsPage({ iso, art, held, n, moment }: Omit<Held, 'me'>) {
  const look = LOOKS[iso];
  const counts = held?.stamps ?? [0, 0, 0, 0, 0];
  const missing = LEVELS.filter((_, i) => !counts[i]).map((l) => l.name);
  const draw = (i: number) => {
    const [x, y, turn] = look.spots[i];
    return (
      <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(${SIZE})`}>
        <g {...land(moment, i + 1)}>
          <EntryStamp level={i + 1} iso={iso} name={art.name} place={art.stamps[i].name} date={held!.dates?.[i] ?? held!.date} />
        </g>
      </g>
    );
  };
  return (
    <Sheet of={iso.toLowerCase()} tint={look.tint} n={n} head="Entries" mark={false} title={`${art.name}, ${5 - missing.length} of 5 stamps`}>
      {/* foil doesn't wear like ink */}
      <Worn>{[0, 1, 2, 3].filter((i) => counts[i]).map(draw)}</Worn>
      {counts[4] > 0 && draw(4)}
      {missing.length === 5 ? (
        <T x={180} y={246} s={15} w={500} fill={SOFT} font={SERIF} italic>
          {`Your stamps of ${art.name} land here`}
        </T>
      ) : (
        missing.length > 0 && (
          <T x={180} y={462} s={12} w={500} fill={SOFT} font={SERIF} italic max={320}>
            {`Still to find: ${missing.join(', ')}`}
          </T>
        )
      )}
    </Sheet>
  );
}

/** What is in the book: one line a country. */
export const ContentsPage = ({ rows, n, been }: { rows: { iso: string; name: string; stamps: number[] }[]; n: number; /** first page only: how many countries the player has really visited */ been?: number }) => (
  <Sheet of="own" n={n} head="Contents" title="Contents: the countries in this passport">
    {been !== undefined && (
      <g>
        <path d="M44.500 77c-5.500 0-9 4-9 8.500 0 6 9 14.500 9 14.500s9-8.500 9-14.500c0-4.500-3.500-8.500-9-8.500z" fill="none" stroke={NAVY} strokeWidth="1.800" />
        <circle cx="44.500" cy="85.500" r="3" fill={NAVY} />
        <T x={74} y={95} s={18} w={600} fill={NAVY} font={SERIF} anchor="start">
          Places I’ve been
        </T>
        <T x={332} y={95} s={18} w={600} fill={NAVY} font={SERIF} anchor="end">
          {`${been}`}
        </T>
        <path d="M28 116H332" stroke={SOFT} strokeOpacity="0.250" strokeWidth="0.800" />
      </g>
    )}
    {rows.map((r, at) => ({ ...r, i: at + (been === undefined ? 0 : 1) })).map(({ i, ...r }) => (
      <g key={r.iso}>
        <image href={`${import.meta.env.BASE_URL}flags/${r.iso}.svg`} x="28" y={78 + i * ROW} width="33" height="22" />
        <T x={74} y={95 + i * ROW} s={18} w={600} fill={NAVY} font={SERIF} anchor="start">
          {r.name}
        </T>
        {r.stamps.map((c, l) => (
          <circle key={l} cx={264 + l * 17} cy={89 + i * ROW} r="5.500" fill={c ? LEVELS[l].ink : 'none'} stroke={c ? LEVELS[l].ink : SOFT} strokeOpacity={c ? 1 : 0.5} strokeWidth="1.200" />
        ))}
        <path d={`M28 ${116 + i * ROW}H332`} stroke={SOFT} strokeOpacity="0.250" strokeWidth="0.800" />
      </g>
    ))}
  </Sheet>
);
export const ROW = 54;
/** Lines on one contents page */
export const ROWS = 7;

/** The page with the photo. `photo` is left out of anything shared. */
export function IdentityPage({ me, home, n, photo }: { me: Account | null; home?: Country; n: number; photo?: string | null }) {
  const number = me ? `R${String([...`${me.name}${me.since}`].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 9_999_991, 7)).padStart(7, '0')}` : '';
  const row = (x: number, y: number, name: string, value: string, max: number) => (
    <>
      <T x={x} y={y} s={10} w={500} fill={SOFT} anchor="start">
        {name}
      </T>
      <T x={x} y={y + 17} s={16} w={600} fill={NAVY} anchor="start" max={max}>
        {value}
      </T>
    </>
  );
  const face = photo ?? (me ? emblemOf(me.crest) : '');
  const look = home && LOOKS[home.iso];
  return (
    <Sheet of={look ? home.iso.toLowerCase() : 'own'} tint={look?.tint} n={n} head="Passport, unofficial" title={`Traveller: ${me?.name ?? ''}`} mark={false}>
      <rect x="24" y="64" width="112" height="144" fill="#fff" stroke={SOFT} strokeOpacity="0.500" strokeWidth="0.800" />
      <clipPath id="portrait">
        <rect x="24" y="64" width="112" height="144" />
      </clipPath>
      {face && <image href={face} x={photo ? 8 : 28} y={photo ? 64 : 84} width={photo ? 144 : 104} height={photo ? 144 : 104} clipPath="url(#portrait)" preserveAspectRatio="xMidYMid slice" />}
      {row(154, 74, 'Passport no.', number, 180)}
      {row(154, 113, 'Name', me?.name ?? '', 184)}
      {row(154, 152, 'Home', home?.name ?? 'Not chosen yet', 184)}
      {row(154, 191, 'Exploring since', me ? stampDate(me.since) : '', 184)}
      <T x={28} y={284} s={27} w={500} fill="#1f3f8f" font={SERIF} italic anchor="start" max={250}>
        {me?.name ?? ''}
      </T>
      <path d="M24 296H224" stroke={NAVY} strokeWidth="0.700" opacity="0.500" />
      <T x={24} y={311} s={10} w={500} fill={SOFT} anchor="start">
        Signature of traveller
      </T>
      {[code(`W<WAYKNOWN ${me?.name ?? ''}`), code(`${number} UNOFFICIAL NOT FOR TRAVEL`)].map((l, i) => (
        <text key={i} x="24" y={432 + i * 19} fontFamily={MONO} fontSize="13" fontWeight="600" fill={NAVY} textLength="312" lengthAdjust="spacingAndGlyphs">
          {l}
        </text>
      ))}
    </Sheet>
  );
}

export const MapPage = ({ world, been, continents, n }: { world: World | null; been: Country[]; continents: number; n: number }) => (
  <Sheet of="own" n={n} head="Been there" title={`Places you’ve been: ${been.length} countries`}>
    {world && (
      <>
        <rect x="17.500" y="82" width="328" height="210" fill="#2a3a48" opacity="0.160" />
        <rect x="16" y="80" width="328" height="210" fill="#fffefb" />
        <WorldStamp world={world} been={been} x={23} y={87} width={314} />
      </>
    )}
    <T x={180} y={328} s={16} w={600} fill={NAVY} max={320}>
      {been.length ? `${been.length} ${been.length === 1 ? 'country' : 'countries'} on ${continents} of 6 continents` : 'Add the countries you’ve been to'}
    </T>
  </Sheet>
);

/** Where each of six stamps landed, with paper around it */
const SCATTER: [number, number, number][] = [
  [98, 114, -7],
  [264, 124, 5],
  [100, 248, 6],
  [262, 260, -6],
  [97, 384, -5],
  [264, 392, 7],
];
export const PER_PAGE = SCATTER.length;

export const VisitsPage = ({ some, n, from, moment }: { some: Country[]; from: number; n: number; moment: Moment }) => (
  <Sheet of="own" n={n} head="Real travels" title={some.length ? `Stamps of ${some.map((c) => c.name).join(', ')}` : 'No countries yet'}>
    <Worn>
      {some.map((c, i) => {
        const [x, y, turn] = SCATTER[i];
        return (
          <g key={c.iso} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <g {...land(moment, i * 0.6)}>
              <VisitStamp c={c} n={from + i} ink={INK[c.continent]} />
            </g>
          </g>
        );
      })}
    </Worn>
  </Sheet>
);

export const EndPage = ({ n }: { n: number }) => (
  <Sheet of="own" n={n} head="" title="Last page">
    <T y={250} x={180} s={22} w={600} fill="#126d70" font={SERIF} italic>
      The world is wide.
    </T>
    <T y={278} x={180} s={22} w={600} fill="#126d70" font={SERIF} italic>
      Turn back tomorrow.
    </T>
  </Sheet>
);

/** The cover, in the real colour of home's passport. Where that one has a coat of arms, this has a landmark in gold leaf, or the country's shape: never the official emblem. */
export function CoverPage({ home }: { home?: Country }) {
  const [light, dark] = leather(home?.iso);
  const look = home && LOOKS[home.iso];
  const gold = 'url(#gold)';
  const leaf = '#ecca78';
  const native = look && look.native !== home.name ? look.native : '';
  return (
    <svg viewBox="0 0 360 500" role="img" aria-label={`Cover of your unofficial Wayknown passport${home ? `, ${home.name}` : ''}`} preserveAspectRatio="xMidYMid slice" className="page-art">
      <defs>
        <radialGradient id="hide" cx="0.300" cy="0.180" r="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="360" y2="500">
          {['#c99b3f', '#f7e3a1', '#c1902f', '#f3d98d', '#b98526', '#f2d687'].map((c, i) => (
            <stop key={i} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <path d="M0 2q2-2 3.500 0T7 2M0 5.500q2 2 3.500 0T7 5.500" fill="none" stroke="#000" strokeWidth="0.700" opacity="0.180" />
        </pattern>
        <pattern id="engrave" width="3.200" height="3.200" patternUnits="userSpaceOnUse">
          <path d="M0 1.600H3.200" stroke={leaf} strokeWidth="2.100" />
        </pattern>
      </defs>
      <rect width="360" height="500" fill="url(#hide)" />
      <rect width="360" height="500" fill="url(#grain)" />
      <rect x="16" y="16" width="328" height="468" rx="8" fill="none" stroke={gold} strokeWidth="1.500" />
      <T x={180} y={native ? 74 : 86} s={native ? 31 : 36} fill={leaf} font={SERIF} gap={1.5} max={290}>
        {home?.name ?? 'The world'}
      </T>
      {native && (
        <T x={180} y={106} s={22} w={600} fill={leaf} font={SERIF}>
          {native}
        </T>
      )}
      {look && !(home.iso in ATLAS) ? (
        <image href={`${paper}/${home.iso.toLowerCase()}-gold.webp`} x="62" y="128" width="236" height="184" preserveAspectRatio="xMidYMid meet" />
      ) : home ? (
        <svg x="82" y="122" width="196" height="196" viewBox="-3 -3 106 106">
          <path d={home.shape} fill="url(#engrave)" stroke={leaf} strokeWidth="1.300" strokeLinejoin="round" fillRule="evenodd" />
        </svg>
      ) : (
        <path d="M180 130v176M92 218h176M180 130c-58 40-58 136 0 176M180 130c58 40 58 136 0 176M106 172h148M106 264h148M268 218a88 88 0 1 1-176 0a88 88 0 1 1 176 0" fill="none" stroke={gold} strokeWidth="1.800" />
      )}
      <T x={180} y={352} s={27} fill={leaf} font={SERIF} gap={2}>
        Passport
      </T>
      <T x={180} y={374} s={14.5} w={600} fill={leaf} font={SERIF} italic>
        unofficial, for the curious
      </T>
      <Wordmark x="120" y="402" width="120" height="36" color={leaf} accent={leaf} />
      {/* a small golden plane, where the chip's sign would be */}
      <path d="M20 12.500c0-1-1-1.500-2-1.500h-4.500L9 4H7.200l2 7H5L3.500 9H2l1 3.500L2 16h1.500L5 14h4.200l-2 7H9l4.500-7H18c1 0 2-.5 2-1.500z" transform="translate(167 446) scale(1.150)" fill={leaf} />
    </svg>
  );
}
