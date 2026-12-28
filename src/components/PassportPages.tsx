import type { ReactNode } from 'react';

import type { Account, PassportCountry } from '../lib/api';
import { LEVELS, type CountryArt } from '../lib/countries';
import { leather, LOOKS } from '../lib/looks';
import { INK, WorldStamp, type Country, type World } from './Been';
import type { Moment } from './Book';
import { EmptyStamp, EntryStamp, SANS, SIZE, SERIF, stampDate, T, VisitStamp, Worn } from './Ink';
import { emblemOf, Wordmark } from './ui';

/** The pages of the passport, 360 by 500 units each, drawn only with attributes so that any page can be saved as a picture. */
const paper = `${import.meta.env.BASE_URL}art/passport`;
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const NAVY = '#102b40';
const SOFT = '#46586c';

const Sheet = ({ of, tint = '#126d70', n, title, faint, children }: { of: string; tint?: string; /** how strong its landmark shows behind a page of writing */ faint?: number; n: number; /** what a screen reader hears */ title: string; children: ReactNode }) => {
  const small = `ROAMLY UNOFFICIAL PASSPORT ${title.split(/[,:]/)[0].toUpperCase()} `.repeat(9).slice(0, 200);
  return (
    <svg viewBox="0 0 360 500" role="img" aria-label={title} preserveAspectRatio="xMidYMid slice" className="page-art">
      <g data-back>
        <rect width="360" height="500" fill="#fdf8ee" />
        <image href={`${paper}/${of}-page.svg`} width="360" height="500" opacity="0.750" />
        {of !== 'own' && <image href={`${paper}/${of}-mark.webp`} x="34" y={faint ? 60 : 206} width="292" height="230" opacity={faint ?? 0.13} />}
      </g>
      {/* microprint, as on banknotes: there for those who look */}
      <g fill={tint} opacity="0.600">
        {[9, 494].map((y) => (
          <text key={y} x="12" y={y} fontSize="3.600" fontFamily={SANS} textLength="336" lengthAdjust="spacing">
            {small}
          </text>
        ))}
      </g>
      {children}
      <T x={18} y={485} s={9.5} w={600} fill={tint} anchor="start">
        roamly, unofficial passport
      </T>
      <T x={342} y={486} s={13} fill={tint} anchor="end" font={MONO}>
        {String(n).padStart(2, '0')}
      </T>
    </svg>
  );
};

const land = (m: Moment, i: number) => ({ className: m === 'landing' ? 'thud' : undefined, opacity: m === 'before' ? 0 : undefined, style: m === 'landing' ? { animationDelay: `${150 + i * 170}ms` } : undefined });

/** The machine's lines. They say plainly what this is. */
const code = (t: string, length = 36) => t.toUpperCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Z0-9]+/g, '<').padEnd(length, '<').slice(0, length);

/** A country's own page: its paper, the visa stuck in, and an entry stamp for each level earned. */
export function VisaPage({ iso, art, held, me, n, moment }: { iso: string; art: CountryArt; held?: PassportCountry; me: Account | null; n: number; moment: Moment }) {
  const look = LOOKS[iso];
  const counts = held?.stamps ?? [0, 0, 0, 0, 0];
  const have = counts.filter(Boolean).length;
  const best = counts.reduce((top, c, i) => (c ? i + 1 : top), 0);
  const day = (i: number) => held?.dates?.[i] ?? held!.date;
  const first = held && [...(held.dates ?? []), held.date].filter(Boolean).sort()[0]!;
  const two = look.native !== art.name;
  const stamps = counts.map((c, i) => ({ c, i, spot: look.spots[i] }));
  const draw = ({ c, i, spot: [x, y, turn] }: (typeof stamps)[number]) => (
    <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(${SIZE})`}>
      {c ? (
        <g {...land(moment, i + 1)}>
          <EntryStamp level={i + 1} iso={iso} look={look} name={art.name} place={art.stamps[i].name} date={day(i)} />
        </g>
      ) : (
        <EmptyStamp level={i + 1} colour={look.tint} />
      )}
    </g>
  );
  return (
    <Sheet of={iso.toLowerCase()} tint={look.tint} n={n} title={`${art.name}, ${have} of 5 stamps${held ? `, best score ${held.points}` : ''}`}>
      <T x={18} y={41} s={27} fill={look.tint} font={SERIF} anchor="start">
        {two ? look.native : art.name}
      </T>
      <T x={342} y={30} s={two ? 17 : 14} fill={NAVY} font={SERIF} anchor="end">
        {two ? art.name : 'Entries'}
      </T>
      <T x={342} y={44} s={11.5} w={600} fill={SOFT} anchor="end">
        {`${have} of 5 stamps`}
      </T>
      {stamps.filter((s) => !s.c).map(draw)}
      {held ? <Visa {...{ iso, art, held, me, best, have, first: first! }} moment={moment} /> : <NoVisa art={art} tint={look.tint} daily={iso === 'JP'} />}
      <Worn>{stamps.filter((s) => s.c && s.i < 4).map(draw)}</Worn>
      {/* foil doesn't wear like ink */}
      {stamps.filter((s) => s.c && s.i === 4).map(draw)}
    </Sheet>
  );
}

/** The sticker: the traveller's portrait, their entries, and the country in full colour. */
function Visa({ iso, art, held, me, best, have, first, moment }: { iso: string; art: CountryArt; held: PassportCountry; me: Account | null; best: number; have: number; first: string; moment: Moment }) {
  const look = LOOKS[iso];
  const field = (x: number, y: number, name: string, value: string, max: number) => (
    <>
      <T x={x} y={y} s={9.5} w={600} fill={SOFT} anchor="start">
        {name}
      </T>
      <T x={x} y={y + 14.5} s={14.5} fill={NAVY} anchor="start" max={max}>
        {value}
      </T>
    </>
  );
  return (
    <g transform="rotate(-0.700 180 118)">
      <g {...land(moment, 0)}>
        <clipPath id={`k${iso}`}>
          <rect x="14" y="54" width="332" height="128" rx="6" />
        </clipPath>
        <rect x="15.500" y="57" width="332" height="128" rx="6" fill="#3c2a10" opacity="0.280" />
        <g clipPath={`url(#k${iso})`}>
          <rect x="14" y="54" width="332" height="128" fill="#fffdf6" />
          <path d={Array.from({ length: 11 }, (_, k) => `M14 ${82 + k * 8}q41 ${k % 2 ? -14 : 14} 83 0t83 0 83 0 83 0`).join('')} fill="none" stroke={look.tint} strokeWidth="0.600" opacity="0.300" />
          <image href={art.colour} x="214" y={78 - (132 * art.height) / art.width / 4} width="132" height={(132 * art.height) / art.width} />
          <linearGradient id={`melt${iso}`}>
            <stop offset="0" stopColor="#fffdf6" />
            <stop offset="1" stopColor="#fffdf6" stopOpacity="0" />
          </linearGradient>
          <rect x="213" y="54" width="62" height="128" fill={`url(#melt${iso})`} />
          <rect x="14" y="54" width="332" height="23" fill={look.tint} />
          <rect x="14" y="161" width="332" height="21" fill="#fffdf6" />
          <path d="M14 161H346" stroke={look.tint} strokeWidth="0.800" />
        </g>
        <rect x="14" y="54" width="332" height="128" rx="6" fill="none" stroke={look.tint} strokeWidth="1.400" />
        <T x={24} y={71.5} s={16} fill="#fffdf6" font={SERIF} anchor="start" gap={2.5}>
          VISA
        </T>
        <T x={336} y={70.5} s={12} w={600} fill="#fffdf6" anchor="end" italic font={SERIF}>
          for the curious
        </T>
        <rect x="23" y="85" width="56" height="68" rx="2" fill="#fffdf6" stroke={look.tint} strokeWidth="1.200" />
        {me && <image href={emblemOf(me.crest)} x="25" y="91" width="52" height="52" />}
        {field(90, 92, 'Traveller', me?.name ?? '', 122)}
        {field(90, 119, 'First entry', stampDate(first), 82)}
        {field(178, 119, 'Best', `${held.points}`, 40)}
        <g role="img" aria-label={`${have} of 5 stamps`}>
          {held.stamps.map((c, i) => (
            <path key={i} transform={`translate(${90 + i * 18} 140) scale(0.660)`} d="M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z" fill={c ? LEVELS[i].ink : '#fffdf6'} stroke={c ? LEVELS[i].ink : SOFT} strokeWidth="1.600" strokeLinejoin="round" />
          ))}
        </g>
        {best > 0 && <image href={art.stamps[best - 1].small} x="296" y="82" width="42" height="76" preserveAspectRatio="xMidYMid meet" transform="rotate(5 317 120)" />}
        <T x={22} y={175.500} s={10.5} w={600} fill={NAVY} font={MONO} anchor="start">
          {`V<${look.code}<${code(`${me?.name ?? ''} roamly unofficial`, 44)}`.slice(0, 50)}
        </T>
      </g>
    </g>
  );
}

const NoVisa = ({ art, tint, daily }: { art: CountryArt; tint: string; daily: boolean }) => (
  <g>
    <rect x="14" y="55" width="332" height="124" rx="5" fill="#fffdf6" fillOpacity="0.600" stroke={tint} strokeWidth="1.400" strokeDasharray="6 5" strokeOpacity="0.700" />
    <T x={180} y={daily ? 113 : 98} s={18} fill={NAVY} font={SERIF}>
      Your visa goes here
    </T>
    {daily && (
      <T x={180} y={134} s={12.5} w={600} fill={SOFT}>
        {`${art.name} comes round as a country of the day`}
      </T>
    )}
  </g>
);

/** The page with the photo. `photo` is left out of anything shared. */
export function IdentityPage({ me, home, n, photo }: { me: Account | null; home?: Country; n: number; photo?: string | null }) {
  const long = (iso: string) => stampDate(iso);
  const number = me ? `R${String([...`${me.name}${me.since}`].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 9_999_991, 7)).padStart(7, '0')}` : '';
  const row = (x: number, y: number, name: string, value: string, max: number) => (
    <>
      <T x={x} y={y} s={10} w={600} fill={SOFT} anchor="start">
        {name}
      </T>
      <T x={x} y={y + 16} s={15.5} fill={NAVY} anchor="start" max={max}>
        {value}
      </T>
    </>
  );
  const face = photo ?? (me ? emblemOf(me.crest) : '');
  const look = home && LOOKS[home.iso];
  return (
    <Sheet of={look ? home.iso.toLowerCase() : 'own'} tint={look?.tint} faint={look ? 0.12 : undefined} n={n} title={`Traveller: ${me?.name ?? ''}`}>
      {home && (
        <svg x="190" y="250" width="150" height="150" viewBox="-3 -3 106 106" opacity="0.160">
          <path d={home.shape} fill="#126d70" fillRule="evenodd" />
        </svg>
      )}
      <T x={18} y={42} s={25} fill={NAVY} font={SERIF} anchor="start">
        Traveller
      </T>
      <T x={342} y={30} s={11.5} fill="#126d70" anchor="end">
        Unofficial passport
      </T>
      <T x={342} y={45} s={12.5} fill={NAVY} anchor="end" font={MONO}>
        {number}
      </T>
      <path d="M18 54H342" stroke="#126d70" strokeWidth="1.500" />
      <rect x="20" y="70" width="112" height="140" fill="#3c2a10" opacity="0.200" />
      <rect x="18" y="68" width="112" height="140" fill="#fffdf6" stroke="#126d70" strokeWidth="1.200" />
      <clipPath id="portrait">
        <rect x="22" y="72" width="104" height="132" />
      </clipPath>
      {face && <image href={face} x={photo ? 8 : 22} y={photo ? 72 : 84} width={photo ? 132 : 104} height={photo ? 132 : 104} clipPath="url(#portrait)" preserveAspectRatio="xMidYMid slice" />}
      {/* the faint second portrait every real passport hides */}
      {me && <image href={emblemOf(me.crest)} x="262" y="146" width="74" height="74" opacity="0.350" />}
      {row(146, 80, 'Name', me?.name ?? '', 190)}
      {row(146, 119, 'Home', home?.name ?? 'Not chosen yet', 190)}
      {row(146, 158, 'Animal', me?.crest ?? '', 110)}
      {row(146, 197, 'Exploring since', me ? long(me.since) : '', 110)}
      {row(18, 240, 'Days played', `${me?.days ?? ''}`, 90)}
      {row(130, 240, 'Stamps earned', `${me?.stamps ?? ''}`, 90)}
      {row(242, 240, 'Countries visited', `${me?.visited ?? ''}`, 90)}
      <T x={18} y={296} s={10} w={600} fill={SOFT} anchor="start">
        Signature of traveller
      </T>
      <T x={24} y={326} s={25} w={500} fill="#1f3f8f" font={SERIF} italic anchor="start" max={250}>
        {me?.name ?? ''}
      </T>
      <path d="M18 336H250" stroke={NAVY} strokeWidth="0.800" opacity="0.600" />
      <T x={18} y={366} s={12} w={500} fill={NAVY} font={SERIF} italic anchor="start" max={326}>
        Let this traveller pass freely wherever curiosity leads.
      </T>
      <rect x="0" y="424" width="360" height="46" fill="#fffdf6" opacity="0.750" />
      {[code(`R<ROAMLY ${me?.name ?? ''}`), code(`${number} UNOFFICIAL NOT FOR TRAVEL`)].map((l, i) => (
        <text key={i} x="18" y={442 + i * 18} fontFamily={MONO} fontSize="13" fontWeight="600" fill={NAVY} textLength="324" lengthAdjust="spacingAndGlyphs">
          {l}
        </text>
      ))}
    </Sheet>
  );
}

export const MapPage = ({ world, been, continents, n }: { world: World | null; been: Country[]; continents: number; n: number }) => (
  <Sheet of="own" n={n} title={`Places you’ve been: ${been.length} countries`}>
    <T x={18} y={42} s={25} fill={NAVY} font={SERIF} anchor="start">
      Been there
    </T>
    <T x={342} y={41} s={13} w={600} fill={SOFT} anchor="end">
      {world ? `${been.length} of ${world.countries.length}` : ''}
    </T>
    <path d="M18 54H342" stroke="#126d70" strokeWidth="1.500" />
    {world && (
      <>
        <rect x="18" y="86" width="328" height="210" fill="#3c2a10" opacity="0.200" />
        <rect x="16" y="84" width="328" height="210" fill="#fae9cb" />
        <WorldStamp world={world} been={been} x={23} y={91} width={314} />
      </>
    )}
    <T x={180} y={330} s={15} w={600} fill={NAVY} max={320}>
      {been.length ? `${been.length} ${been.length === 1 ? 'country' : 'countries'} on ${continents} of 6 continents` : 'Add the countries you’ve been to'}
    </T>
  </Sheet>
);

/** Where each of nine stamps landed, a little on top of each other */
const SCATTER: [number, number, number][] = [
  [69, 118, -9],
  [181, 108, 6],
  [292, 122, -5],
  [66, 238, 7],
  [184, 230, -8],
  [293, 243, 9],
  [71, 362, -6],
  [180, 355, 8],
  [291, 366, -10],
];
export const PER_PAGE = SCATTER.length;

export const VisitsPage = ({ some, from, n, moment }: { some: Country[]; from: number; n: number; moment: Moment }) => (
  <Sheet of="own" n={n} title={some.length ? `Stamps of ${some.map((c) => c.name).join(', ')}` : 'No countries yet'}>
    <T x={18} y={42} s={25} fill={NAVY} font={SERIF} anchor="start">
      Entries
    </T>
    <T x={342} y={41} s={13} w={600} fill={SOFT} anchor="end">
      {some.length ? `${from + 1} to ${from + some.length}` : 'None yet'}
    </T>
    <path d="M18 54H342" stroke="#126d70" strokeWidth="1.500" />
    <Worn>
      {some.map((c, i) => {
        const [x, y, turn] = SCATTER[i];
        return (
          <g key={c.iso} transform={`translate(${x} ${y}) rotate(${turn + ((c.name.length * 7) % 9) - 4})`}>
            <g {...land(moment, i * 0.6)}>
              <VisitStamp c={c} n={from + i} ink={INK[c.continent]} />
            </g>
          </g>
        );
      })}
    </Worn>
    <T x={180} y={446} s={12} w={500} fill={NAVY} font={SERIF} italic>
      Your real travels, separate from the game
    </T>
  </Sheet>
);

export const EndPage = ({ n }: { n: number }) => (
  <Sheet of="own" n={n} title="Last page">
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
    <svg viewBox="0 0 360 500" role="img" aria-label={`Cover of your unofficial roamly passport${home ? `, ${home.name}` : ''}`} preserveAspectRatio="xMidYMid slice" className="page-art">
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
      {look ? (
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
      <Wordmark x="120" y="402" width="120" height="36" color={leaf} dot={leaf} />
      {/* a small golden plane, where the chip's sign would be */}
      <path d="M20 12.500c0-1-1-1.500-2-1.500h-4.500L9 4H7.200l2 7H5L3.500 9H2l1 3.500L2 16h1.500L5 14h4.200l-2 7H9l4.500-7H18c1 0 2-.5 2-1.500z" transform="translate(167 446) scale(1.150)" fill={leaf} />
    </svg>
  );
}
