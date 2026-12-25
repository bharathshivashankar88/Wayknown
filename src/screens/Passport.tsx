import { useEffect, useMemo, useRef, useState } from 'react';

import { CountryStamp, Picker, useBeen, WorldStamp, type Country } from '../components/Been';
import { Count } from '../components/Board';
import { Book, type Moment, type Sheet } from '../components/Book';
import { Page } from '../components/ui';
import { getAccount, type Account, type PassportCountry } from '../lib/api';
import { BRAND } from '../lib/brand';
import { COMING_SOON, LEVELS, playable } from '../lib/countries';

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
      { id: 'cover', label: 'Cover', draw: () => <Cover /> },
      { id: 'me', label: 'Traveller', draw: () => <Identity me={me} home={home} /> },
      ...countries.map(({ iso, art }) => ({
        id: iso,
        label: art.name,
        draw: (m: Moment) => <CountryPage art={art} held={passport.find((p) => p.country_iso === iso)} moment={m} />,
      })),
      {
        id: 'been',
        label: 'Places you’ve been',
        draw: () => (
          <div className="flex h-full flex-col">
            <Heading title="Been there" side={world ? `${been.length} of ${world.countries.length}` : ''} />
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
        draw: (m) => (
          <div className="flex h-full flex-col">
            <Heading title="Entries" side={some.length ? `${i + 1} to ${i + some.length}` : ''} />
            <ul className="grid flex-1 grid-cols-3 content-start gap-[3.4cqw]">
              {some.map((c, n) => (
                <li key={c.iso} style={{ rotate: `${TILT[n]}deg`, animationDelay: `${n * 90}ms` }} className={`drop-shadow-[0_2px_2px_rgba(70,45,10,0.3)] ${m === 'landing' ? 'lands held' : m === 'before' ? 'opacity-0' : ''}`}>
                  <CountryStamp c={c} />
                </li>
              ))}
              {Array.from({ length: PER_PAGE - some.length }, (_, n) => (
                <li key={n} className="slot aspect-[4/5]" />
              ))}
            </ul>
          </div>
        ),
      });
    }
    for (const c of COMING_SOON) {
      list.push({
        id: c.name,
        label: `${c.name}, coming soon`,
        draw: () => (
          <div className="flex h-full flex-col">
            <Heading title={c.name} side="Page kept for you" />
            <div className="flex flex-1 flex-col items-center justify-center gap-[6cqw]">
              <img src={c.src} alt="" className="faded w-[84%] -rotate-2" />
              <p className="text-center font-serif text-[max(17px,5cqw)] text-navy-soft italic">Opens soon</p>
            </div>
          </div>
        ),
      });
    }
    // a booklet has an even number of page sides after its cover
    if (list.length % 2 === 0) list.push({ id: 'end', label: 'Last page', draw: () => <LastPage /> });
    return list;
  }, [me, passport, countries, world, been, continents]);

  const index = (id: string) => sheets.findIndex((s) => s.id === id);
  const [open, setOpen] = useState<string | null>(null);
  const tabs = [
    { name: 'Stamps', id: countries[0].iso, from: 0 },
    { name: 'Been there', id: 'been', from: index('been') },
    ...COMING_SOON.slice(0, 1).map((c) => ({ name: 'Coming soon', id: c.name, from: index(c.name) })),
  ];
  // phones open on the stamps, where the player's own progress is; wide screens show them beside the identity page
  const now = Math.max(1, index(open ?? (startAtBeen ? 'been' : tabs[0].id)));
  const tab = tabs.findLast((t) => now >= t.from)!;

  return (
    <Page tab="Passport">
      <h1 className="sr-only">Your passport</h1>
      <nav aria-label="Passport sections" className="mx-auto mb-3 flex gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t ? 'page' : undefined}
            onClick={() => setOpen(t.id)}
            className={`min-h-10 rounded-full px-4 text-[15px] font-bold ${tab === t ? 'bg-navy text-page' : 'text-navy hover:bg-navy/5'}`}
          >
            {t.name}
          </button>
        ))}
      </nav>
      <Book sheets={sheets} open={now} onOpen={(n) => setOpen(sheets[n].id)} />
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

const Heading = ({ title, side }: { title: string; side?: string }) => (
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
      <Heading title="Traveller" side="roamly passport" />
      <div className="flex items-start justify-between gap-[4cqw]">
        <div className="min-w-0">
          <p className="text-[max(13px,3.2cqw)] text-navy-soft">Travels as</p>
          <p className="font-serif text-[max(25px,8.4cqw)] leading-[1.08] font-bold">{me?.name.replace(/ (\d+)$/, '\u00a0$1') ?? '…'}</p>
        </div>
        {/* where a passport has a photo, this one has home */}
        <a href="#/profile" aria-label={home ? `Home: ${home.name}. Change` : 'Choose your home country'} className="w-[31cqw] shrink-0 rotate-2 drop-shadow-[0_2px_3px_rgba(70,45,10,0.3)]">
          {home ? <CountryStamp c={home} /> : <span className="slot grid aspect-[4/5] place-items-center p-2 text-center text-[max(13px,3.2cqw)] leading-snug font-semibold text-teal">Add your home country</span>}
        </a>
      </div>
      <dl className="mt-[5cqw] grid grid-cols-2 gap-x-[4cqw] gap-y-[3.6cqw]">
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
  return (
    <div className="flex h-full flex-col">
      <Heading title={art.name} side={held ? `${counts.filter(Boolean).length} of 5 stamps, best ${held.points} points` : 'No stamps yet'} />
      <ol className="flex flex-1 flex-wrap content-center justify-center gap-x-[4.5cqw] gap-y-[2.6cqw]" aria-label={`Stamps of ${art.name}`}>
        {art.stamps.map((s, i) => (
          <li key={i} className="w-[26.5cqw] text-center">
            <div className="relative" style={{ rotate: `${TILT[i]}deg` }}>
              <img src={s.src} alt={counts[i] ? '' : `${s.name}, not earned yet`} className="unearned w-full" style={{ aspectRatio: '560 / 1130' }} />
              {counts[i] > 0 && (
                <img
                  src={s.src}
                  alt={`${s.name}, you have ${counts[i]}`}
                  style={{ aspectRatio: '560 / 1130', animationDelay: `${120 + i * 150}ms` }}
                  className={`absolute inset-0 w-full drop-shadow-[0_3px_4px_rgba(70,45,10,0.35)] ${moment === 'landing' ? 'lands held' : moment === 'before' ? 'opacity-0' : ''}`}
                />
              )}
              <Count n={counts[i]} />
            </div>
            <p className="mt-1 text-[max(12px,3cqw)] leading-tight font-bold" style={{ color: LEVELS[i].colour }}>
              {LEVELS[i].name}
            </p>
          </li>
        ))}
      </ol>
      {held && <p className="text-center text-[max(13px,3.2cqw)] text-navy-soft">Last explored {longDate(held.date)}</p>}
    </div>
  );
}

const LastPage = () => (
  <div className="flex h-full flex-col items-center justify-center text-center">
    <p className="font-serif text-[max(22px,7cqw)] leading-tight text-teal italic">The world is wide. Turn back tomorrow.</p>
  </div>
);
