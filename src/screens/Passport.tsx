import { useEffect, useMemo, useRef, useState } from 'react';

import { CountryStamp, InkStamp, Picker, useBeen, WorldStamp, type Country } from '../components/Been';
import { Book, type Moment, type Sheet } from '../components/Book';
import { Face, Marks } from '../components/Traveller';
import { Heading, Page, Switch } from '../components/ui';
import { getAccount, type Account, type PassportCountry } from '../lib/api';
import { BRAND } from '../lib/brand';
import { COMING_SOON, LEVELS, playable } from '../lib/countries';

const ORNAMENT = `${import.meta.env.BASE_URL}art/ornament`;
const PER_PAGE = 9;
/** Stamps are never quite straight */
const TILT = [-3, 2.5, -1.5, 3, -2.5, 1.5, -2, 3.5, -1];
const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** A real booklet: identity page, a page per country played, the places visited, and pages kept for what's next. */
export function Passport({ passport, been: startAtBeen }: { passport: PassportCountry[]; been: boolean }) {
  const [me, setMe] = useState<Account | null>(null);
  const places = useBeen();
  const picker = useRef<HTMLDialogElement>(null);
  const { world, been, continents, visited, note, toggle } = places;

  useEffect(() => {
    getAccount()
      .then(setMe)
      .catch(() => {});
  }, []);

  // the country explored last comes first, then the ones still to explore
  const countries = useMemo(() => {
    const last = (iso: string) => passport.find((p) => p.country_iso === iso)?.date ?? '';
    return [...playable].sort((a, b) => last(b.iso).localeCompare(last(a.iso)));
  }, [passport]);

  const sheets = useMemo<Sheet[]>(() => {
    const home = world?.countries.find((c) => c.iso === me?.home);
    const list: Sheet[] = [
      { id: 'cover', label: 'Cover', short: 'Cover', draw: () => <Cover /> },
      { id: 'me', label: 'Traveller', short: 'You', draw: () => <Identity me={me} home={home} /> },
      ...countries.map(({ iso, art }) => ({
        id: iso,
        label: art.name,
        short: art.name,
        draw: (m: Moment) => <CountryPage art={art} held={passport.find((p) => p.country_iso === iso)} moment={m} />,
      })),
      {
        id: 'been',
        label: 'Places you’ve been',
        short: 'Map',
        draw: () => (
          <div className="flex h-full flex-col">
            <Top title="Been there" side={world ? `${been.length} of ${world.countries.length}` : ''} />
            <div className="flex flex-1 flex-col justify-center gap-[5cqw]">
              {world ? <WorldStamp world={world} been={been} /> : <p className="text-center text-navy-soft">Unrolling the map…</p>}
              <p className="text-center text-[max(14px,3.6cqw)]">
                {been.length ? `${been.length} ${been.length === 1 ? 'country' : 'countries'} on ${continents} of 6 continents` : 'Add the countries you’ve been to and ink them on your map.'}
              </p>
              <button type="button" onClick={() => picker.current?.showModal()} className="mx-auto min-h-11 rounded-full bg-red px-6 text-[max(15px,3.6cqw)] font-bold text-page">
                {been.length ? 'Add or remove countries' : 'Add countries'}
              </button>
            </div>
          </div>
        ),
      },
    ];
    for (let i = 0; i === 0 || i < been.length; i += PER_PAGE) {
      const some = been.slice(i, i + PER_PAGE);
      list.push({
        id: `been-${i}`,
        label: some.map((c) => c.name).join(', ') || 'Empty page',
        short: i ? 'More' : 'Entries',
        draw: (m) => (
          <div className="flex h-full flex-col">
            <div className="page-top">
              <img src={`${ORNAMENT}/stamper.webp`} alt="" className="w-[13cqw]" />
              <div className="page-rule" />
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-[max(19px,6.2cqw)] leading-[1.05] font-bold">Places you’ve visited</h2>
                <p className="font-serif text-[max(14px,3.7cqw)] italic">{some.length ? `Entries ${i + 1}–${i + some.length}` : 'No entries yet'}</p>
              </div>
            </div>
            <ul className="grid flex-1 grid-cols-3 content-center gap-x-[2.4cqw] gap-y-[3cqw]">
              {some.map((c, n) => (
                <li key={c.iso} style={{ rotate: `${TILT[n]}deg`, animationDelay: `${n * 90}ms` }} className={m === 'landing' ? 'lands held' : m === 'before' ? 'opacity-0' : ''}>
                  <InkStamp c={c} n={i + n} />
                </li>
              ))}
              {Array.from({ length: PER_PAGE - some.length }, (_, n) => (
                <li key={n}>
                  {n === 0 ? (
                    <button type="button" onClick={() => picker.current?.showModal()} className="slot add">
                      <span aria-hidden="true">+</span>
                      Add a country
                    </button>
                  ) : (
                    <div className="slot aspect-square" />
                  )}
                </li>
              ))}
            </ul>
            <p className="ruled mt-[2cqw] text-[max(12px,3cqw)] italic">Your real travels, separate from game stamps</p>
          </div>
        ),
      });
    }
    for (const c of COMING_SOON) {
      list.push({
        id: c.name,
        label: `${c.name}, coming soon`,
        short: c.name,
        draw: () => (
          <div className="flex h-full flex-col">
            <Top title={c.name} side="Page kept for you" />
            <div className="flex flex-1 flex-col items-center justify-center gap-[6cqw]">
              <img src={c.src} alt="" className="faded w-[84%] -rotate-2" />
              <p className="text-center font-serif text-[max(17px,5cqw)] text-navy-soft italic">Opens soon</p>
            </div>
          </div>
        ),
      });
    }
    // a booklet has an even number of page sides after its cover
    if (list.length % 2 === 0) list.push({ id: 'end', label: 'Last page', short: 'Last page', draw: () => <LastPage /> });
    return list;
  }, [me, passport, countries, world, been, continents]);

  const index = (id: string) => sheets.findIndex((s) => s.id === id);
  const [open, setOpen] = useState<string | null>(null);
  // phones open on the stamps, where the player's own progress is; wide screens show them beside the identity page
  const beenTo = been.length ? 'been-0' : 'been';
  const now = Math.max(1, index(open ?? (startAtBeen ? beenTo : countries[0].iso)));
  const inBeen = now >= index('been');
  const contents = useRef<HTMLDialogElement>(null);

  return (
    <Page tab="Passport">
      <Heading>Your passport</Heading>
      <Switch
        options={[
          { name: 'Stamps', on: !inBeen, go: () => setOpen(countries[0].iso) },
          { name: 'Been there', on: inBeen, go: () => setOpen(beenTo) },
        ]}
      />
      <Book sheets={sheets} open={now} onOpen={(n) => setOpen(sheets[n].id)}>
        <button type="button" onClick={() => (inBeen ? picker : contents).current?.showModal()} className="min-h-11 px-1 text-[16px] whitespace-nowrap font-semibold text-red underline underline-offset-4">
          {inBeen ? 'Add a country' : 'All countries'}
        </button>
      </Book>
      <dialog ref={contents} aria-label="All countries" className="m-auto w-[min(92vw,460px)] rounded-2xl bg-page p-5 text-navy backdrop:bg-navy/55">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-[24px] font-bold">All countries</h2>
          <form method="dialog">
            <button className="min-h-11 rounded-full bg-red px-5 text-[17px] font-bold text-page">Close</button>
          </form>
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-5">
          {countries.map(({ iso, art }) => {
            const held = passport.find((p) => p.country_iso === iso);
            return (
              <li key={iso}>
                <button
                  type="button"
                  className="block w-full text-center"
                  onClick={() => {
                    contents.current?.close();
                    setOpen(iso);
                  }}
                >
                  <img src={art.cover} alt="" className="aspect-[560/500] w-full object-contain drop-shadow-[0_3px_5px_rgba(70,45,10,0.3)]" />
                  <span className="mt-1.5 block font-serif text-[20px] leading-tight font-bold">{art.name}</span>
                  <span className="block text-[15px] text-navy-soft">{held ? `${held.stamps.filter(Boolean).length} of 5 stamps` : 'Not explored yet'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </dialog>
      <p role="status" className="mt-2 text-center text-[16px] font-semibold text-red-deep empty:hidden">
        {note}
      </p>
      {me && !me.saved && !me.shared && (
        <a href="#/profile" className="mx-auto mt-3 flex min-h-11 items-center text-[16px] font-semibold text-teal underline-offset-4 hover:underline">
          Only on this device. Save your passport
        </a>
      )}
      {world && <Picker ref={picker} world={world} visited={visited} onToggle={toggle} />}
    </Page>
  );
}

const Top = ({ title, side }: { title: string; side?: string }) => (
  <div className="mb-[4cqw] flex items-baseline justify-between gap-3 border-b-2 border-teal/35 pb-[1.6cqw]">
    <h2 className="font-serif text-[max(22px,6.6cqw)] leading-none font-bold">{title}</h2>
    <p className="text-right text-[max(13px,3.2cqw)] text-navy-soft">{side}</p>
  </div>
);

const Cover = () => (
  <div className="flex h-full flex-col items-center justify-between py-[9cqw] text-[#e9c877]">
    <p className="font-serif text-[max(20px,6.4cqw)]">Passport</p>
    <svg viewBox="0 0 200 200" className="w-[52%]" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
      <circle cx="100" cy="100" r="92" />
      <circle cx="100" cy="100" r="84" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="58" />
      <ellipse cx="100" cy="100" rx="24" ry="58" />
      <path d="M42 100h116M50 71h100M50 129h100" />
      {Array.from({ length: 24 }, (_, i) => (
        <path key={i} d="M100 20l3.500 7h-7z" fill="currentColor" stroke="none" transform={`rotate(${i * 15} 100 100)`} />
      ))}
    </svg>
    <p className="font-serif text-[max(30px,11cqw)] leading-none font-bold">
      {BRAND}
      <span className="text-[#ff6a55]">.</span>
    </p>
  </div>
);

function Identity({ me, home }: { me: Account | null; home?: Country }) {
  const rows = [
    ['Home country', home?.name ?? 'Not chosen yet'],
    ['Exploring since', me ? longDate(me.since) : ''],
    ['Days played', me?.days ?? ''],
    ['Stamps earned', me?.stamps ?? ''],
    ['Countries visited', me?.visited ?? ''],
  ];
  const code = `ROAMLY<<${(me?.name ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, '<')}`.padEnd(30, '<').slice(0, 30);
  return (
    <div className="flex h-full flex-col">
      <Top title="Traveller" side="roamly passport" />
      <div className="flex items-start justify-between gap-[4cqw]">
        <div className="min-w-0">
          <p className="text-[max(13px,3.2cqw)] text-navy-soft">Travels as</p>
          <Face who={{ crest: me?.crest ?? '', photo: me?.show_photo ? me.photo : null }} className="float-left mt-[1cqw] mr-[3cqw] w-[17cqw]" />
          <p className="font-serif text-[max(20px,7cqw)] leading-[1.08] font-bold">{me?.name ?? '…'}{me && <Marks who={{ home: null, google: me.google }} />}</p>
        </div>
        {/* where a passport has a photo, this one has home */}
        <a href="#/profile" aria-label={home ? `Home: ${home.name}. Change` : 'Choose your home country'} className="w-[31cqw] shrink-0 rotate-2 drop-shadow-[0_2px_3px_rgba(70,45,10,0.3)]">
          {home ? <CountryStamp c={home} /> : <span className="slot grid aspect-[4/5] place-items-center p-2 text-center text-[max(13px,3.2cqw)] leading-snug font-semibold text-teal">Add your home country</span>}
        </a>
      </div>
      <dl className="mt-[4cqw] grid grid-cols-2 gap-x-[4cqw] gap-y-[2.8cqw]">
        {rows.map(([k, v], i) => (
          <div key={k} className={i < 2 ? 'col-span-2' : ''}>
            <dt className="text-[max(13px,3.2cqw)] text-navy-soft">{k}</dt>
            <dd className="text-[max(17px,4.8cqw)] leading-tight font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <a href="#/profile" className="mt-[4cqw] inline-flex min-h-10 items-center self-start text-[max(15px,3.6cqw)] font-semibold text-teal underline underline-offset-4">
        Edit your profile
      </a>
      <p aria-hidden="true" className="mt-auto overflow-hidden border-t-2 border-teal/35 pt-[2.4cqw] font-mono text-[4.7cqw] leading-tight whitespace-nowrap text-navy/55">
        {code}
      </p>
    </div>
  );
}

function CountryPage({ art, held, moment }: { art: (typeof playable)[number]['art']; held?: PassportCountry; moment: Moment }) {
  const counts = held?.stamps ?? [0, 0, 0, 0, 0];
  const have = counts.filter(Boolean).length;
  return (
    <div className="flex h-full flex-col">
      <div className="page-top">
        <img src={art.landmark} alt="" className="h-[14cqw] w-[17cqw] object-contain" />
        <div className="page-rule" />
        <h2 className="min-w-0 flex-1 font-serif text-[max(24px,8cqw)] leading-none font-bold">{art.name}</h2>
        <div className="page-rule" />
        <p className="font-serif shrink-0 text-[max(12px,3.5cqw)] leading-[1.35] font-semibold">
          {have} of 5 stamps
          <br />
          {held ? `Best score: ${held.points}` : 'Not explored yet'}
        </p>
      </div>
      <div aria-hidden="true" className="filled">
        {counts.map((_, i) => (
          <span key={i} className={i < have ? 'on' : ''} />
        ))}
      </div>
      <ol className="flex flex-1 flex-wrap content-center justify-center gap-x-[5cqw] gap-y-[2.4cqw]" aria-label={`Stamps of ${art.name}`}>
        {art.stamps.map((s, i) => (
          <li key={i} className="w-[22.5cqw] text-center">
            <div className="relative" style={{ rotate: `${TILT[i] * 0.5}deg` }}>
              <img src={s.src} alt={counts[i] ? '' : `${s.name}, not earned yet`} className="unearned w-full" style={{ aspectRatio: '560 / 1130' }} />
              {counts[i] > 0 ? (
                <img
                  src={s.src}
                  alt={`${s.name}, you have ${counts[i]}`}
                  style={{ aspectRatio: '560 / 1130', animationDelay: `${120 + i * 150}ms` }}
                  className={`absolute inset-0 w-full drop-shadow-[0_3px_4px_rgba(70,45,10,0.35)] ${moment === 'landing' ? 'lands held' : moment === 'before' ? 'opacity-0' : ''}`}
                />
              ) : (
                <Lock />
              )}
              {counts[i] > 1 && (
                <span aria-hidden="true" className="absolute -top-1.5 -right-2.5 rounded-full border-2 border-page bg-red px-1.5 text-[13px] leading-[1.45] font-bold text-page">
                  ×{counts[i]}
                </span>
              )}
            </div>
            <p className="plate" style={{ ['--ink' as string]: LEVELS[i].colour }}>
              {LEVELS[i].name}
            </p>
          </li>
        ))}
      </ol>
      <p className="ruled mt-[1.6cqw] text-[max(12px,3.2cqw)] italic">{held ? `Last explored ${longDate(held.date)}` : 'Five stamps to collect'}</p>
    </div>
  );
}

const Lock = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute -top-[4%] -right-[9%] w-[34%]">
    <circle cx="12" cy="12" r="11.300" fill="#fbf1da" stroke="#102b40" strokeWidth="1.100" />
    <rect x="7" y="11" width="10" height="7" rx="1.200" fill="#102b40" />
    <path d="M9 11V8.700a3 3 0 0 1 6 0V11" fill="none" stroke="#102b40" strokeWidth="1.700" />
  </svg>
);

const LastPage = () => (
  <div className="flex h-full flex-col items-center justify-center text-center">
    <p className="font-serif text-[max(22px,7cqw)] leading-tight text-teal italic">The world is wide. Turn back tomorrow.</p>
  </div>
);
