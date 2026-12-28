import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';

import { Picker, useBeen } from '../components/Been';
import { Book, type Moment, type Sheet } from '../components/Book';
import { EntryStamp, SIZES, stampDate } from '../components/Ink';
import { CoverPage, EndPage, IdentityPage, MapPage, PER_PAGE, VisaPage, VisitsPage } from '../components/PassportPages';
import { Perks } from '../components/Perks';
import { Stars } from '../components/Stars';
import { Button, Heading, Page, Switch } from '../components/ui';
import { getAccount, type Account, type PassportCountry } from '../lib/api';
import { BRAND, DEMO, LINK } from '../lib/brand';
import { countryArt, LEVELS, playable } from '../lib/countries';
import { leather, LOOKS } from '../lib/looks';
import { PERKS } from '../lib/perks';

type Leaf = Sheet & { picture: () => ReactElement; says: string };

/** Something to press, laid over the drawing: x, y, width, height in page units. */
const Hot = ({ at: [x, y, w, h], children, className = '', ...rest }: { at: number[]; children: ReactNode; className?: string } & ({ href: string } | { onClick: () => void; 'aria-label'?: string })) => {
  const style = { left: `${x / 3.6}%`, top: `${y / 5}%`, width: `${w / 3.6}%`, height: `${h / 5}%` };
  const look = `absolute grid place-items-center text-center ${className}`;
  return 'href' in rest ? (
    <a style={style} className={look} {...rest}>
      {children}
    </a>
  ) : (
    <button type="button" style={style} className={look} {...rest}>
      {children}
    </button>
  );
};

/** An unofficial passport: cover, photo page, a visa page per country played, and entry stamps for real travels. Private until a page is shared. */
export function Passport({ passport, been: startAtBeen, perks }: { passport: PassportCountry[]; been: boolean; perks: boolean }) {
  const [me, setMe] = useState<Account | null>(null);
  const places = useBeen();
  const picker = useRef<HTMLDialogElement>(null);
  const [loupe, setLoupe] = useState<{ iso: string; level: number } | null>(null);
  const [sharing, setSharing] = useState<Leaf | null>(null);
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
  const home = world?.countries.find((c) => c.iso === me?.home);

  const sheets = useMemo<Leaf[]>(() => {
    const add = () => picker.current?.showModal();
    const list: Leaf[] = [];
    const put = (id: string, label: string, short: string, says: string, page: (m: Moment, n: number, shared: boolean) => ReactElement, over?: ReactNode) => {
      const n = list.length;
      list.push({ id, label, short, says, draw: (m) => <>{page(m, n, false)}{over}</>, picture: () => page('still', n, true) });
    };
    put(
      'cover',
      'Cover',
      'Cover',
      'My roamly passport.',
      () => <CoverPage home={home} />,
      me && !me.home && (
        <Hot at={[62, 316, 236, 0.1]} href="#/profile/edit" className="min-h-12 rounded-full bg-red text-[max(16px,4.600cqw)] font-bold text-page">
          Choose your country
        </Hot>
      ),
    );
    put(
      'me',
      'Traveller',
      'You',
      'My roamly passport.',
      (_, n, shared) => <IdentityPage me={me} home={home} n={n} photo={!shared && me?.show_photo ? me.photo : null} />,
      <Hot at={[18, 374, 150, 40]} href="#/profile" className="page-link justify-items-start">
        Edit your profile
      </Hot>,
    );
    for (const { iso, art } of countries) {
      const held = passport.find((p) => p.country_iso === iso);
      const have = held?.stamps.filter(Boolean).length ?? 0;
      put(
        iso,
        `${art.name}, ${have} of 5 stamps`,
        art.name,
        held ? `${art.name} is in my passport: ${have} of 5 stamps.` : `Next in my passport: ${art.name}.`,
        (m, n) => <VisaPage iso={iso} art={art} held={held} me={me} n={n} moment={m} />,
        <>
          {!held && iso !== 'JP' && (
            <Hot at={[85, 112, 190, 46]} href={`#/c/${iso}`} className="rounded-full bg-red text-[max(15px,4.4cqw)] font-bold text-page">
              Explore {art.name}
            </Hot>
          )}
          {held?.stamps.map((c, i) => {
            const [x, y] = LOOKS[iso].spots[i];
            const [w, h] = SIZES[i];
            return (
              c > 0 && (
                <Hot key={i} at={[x - w, y - h, w * 2, h * 2]} onClick={() => setLoupe({ iso, level: i + 1 })} aria-label={`${LEVELS[i].name} stamp of ${art.stamps[i].name}. Look closer`}>
                  {null}
                </Hot>
              )
            );
          })}
        </>,
      );
    }
    put(
      'been',
      'Places you’ve been',
      'Map',
      `I’ve been to ${been.length} ${been.length === 1 ? 'country' : 'countries'}.`,
      (_, n) => <MapPage world={world} been={been} continents={continents} n={n} />,
      <Hot at={[70, 352, 220, 48]} onClick={add} className="rounded-full bg-red text-[max(15px,4.4cqw)] font-bold text-page">
        {been.length ? 'Add or remove countries' : 'Add countries'}
      </Hot>,
    );
    for (let i = 0; i === 0 || i < been.length; i += PER_PAGE) {
      const some = been.slice(i, i + PER_PAGE);
      put(
        `been-${i}`,
        some.map((c) => c.name).join(', ') || 'Empty page',
        i ? 'More' : 'Entries',
        `I’ve been to ${been.length} ${been.length === 1 ? 'country' : 'countries'}.`,
        (m, n) => <VisitsPage some={some} from={i} n={n} moment={m} />,
        some.length < PER_PAGE && (
          <Hot at={some.length ? [234, 318, 116, 96] : [90, 200, 180, 100]} onClick={add} className="slot text-[max(14px,4cqw)] font-bold text-teal">
            + Add a country
          </Hot>
        ),
      );
    }
    // a booklet has an even number of page sides after its cover
    if (list.length % 2 === 0) put('end', 'Last page', 'Last page', 'My roamly passport.', (_, n) => <EndPage n={n} />);
    return list;
  }, [me, home, passport, countries, world, been, continents]);

  const index = (id: string) => sheets.findIndex((s) => s.id === id);
  const [open, setOpen] = useState<string | null>(null);
  // phones open on the stamps, where the player's own progress is; wide screens show them beside the identity page
  const beenTo = been.length ? 'been-0' : 'been';
  const now = Math.max(0, index(open ?? (startAtBeen ? beenTo : countries[0].iso)));
  const inBeen = now >= index('been');
  const turnTo = (id: string) => {
    setOpen(id);
    if (perks) location.hash = '/passport';
  };
  const right = Math.ceil(now / 2) * 2;
  const facing = [sheets[right - 1], sheets[right]].filter((s) => s && s.id !== 'end');
  const contents = useRef<HTMLDialogElement>(null);

  return (
    <Page tab="Passport">
      <Heading>Your passport</Heading>
      <Switch
        options={[
          { name: 'Stamps', on: !perks && !inBeen, go: () => turnTo(countries[0].iso) },
          { name: 'Been there', on: !perks && inBeen, go: () => turnTo(beenTo) },
          // only where there are perks to show
          ...(PERKS.length ? [{ name: 'Perks', on: perks, href: '#/passport/perks' }] : []),
        ]}
      />
      {perks ? (
        <Perks passport={passport} />
      ) : (
        <>
      <Book sheets={sheets} open={now} leather={leather(me?.home)[1]} onOpen={(n) => setOpen(sheets[n].id)}>
        <button type="button" onClick={() => (inBeen ? picker : contents).current?.showModal()} className="min-h-11 px-1 text-[16px] whitespace-nowrap font-semibold text-red underline underline-offset-4">
          {inBeen ? 'Add a country' : 'All countries'}
        </button>
        {/* two pages lie open on wide screens: each has its own button */}
        {facing.map((s) => (
          <button key={s.id} type="button" onClick={() => setSharing(s)} className="min-h-11 rounded-full border-2 border-navy px-4 text-[16px] font-bold whitespace-nowrap max-[859px]:hidden">
            Share {s.short === 'You' ? 'your page' : s.short}
          </button>
        ))}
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
      <p className="mt-1 text-center text-[15px] text-navy-soft max-[859px]:hidden">Private, unless you share a page.</p>
      <div className="mx-auto mt-3 w-full max-w-[420px] text-center min-[860px]:hidden">
        <Button outline onClick={() => setSharing(sheets[now])}>
          Share this page
        </Button>
        <p className="mt-1.5 text-[15px] text-navy-soft">Private, unless you share a page.</p>
      </div>
        </>
      )}
      {loupe && <Loupe {...loupe} held={passport.find((p) => p.country_iso === loupe.iso)!} onClose={() => setLoupe(null)} />}
      {sharing && <SharePage key={sharing.id} leaf={sharing} hide={leather(me?.home)} onClose={() => setSharing(null)} />}
      <p role="status" className="mt-2 text-center text-[16px] font-semibold text-red-deep empty:hidden">
        {note}
      </p>
      {me && !me.saved && !me.shared && (
        <a href="#/profile/settings" className="mx-auto mt-3 flex min-h-11 items-center text-[16px] font-semibold text-teal underline-offset-4 hover:underline">
          Only on this device. Save your passport
        </a>
      )}
      {world && <Picker ref={picker} world={world} visited={visited} onToggle={toggle} />}
    </Page>
  );
}

/** A dialog that is open for as long as it is on the page. */
function Pop({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} className="m-auto w-[min(92vw,460px)] rounded-2xl bg-page p-0 text-navy backdrop:bg-navy/60">
      <div className="p-5">{children}</div>
    </dialog>
  );
}

/** One stamp under the magnifying glass, beside the painting it was cut from. */
function Loupe({ iso, level, held, onClose }: { iso: string; level: number; held: PassportCountry; onClose: () => void }) {
  const art = countryArt(iso)!;
  const stamp = art.stamps[level - 1];
  const count = held.stamps[level - 1];
  const day = held.dates?.[level - 1] ?? held.date;
  return (
    <Pop label={`${LEVELS[level - 1].name} stamp of ${stamp.name}`} onClose={onClose}>
      <div className="flex items-center gap-4">
        <svg viewBox="-84 -72 168 144" className="min-w-0 flex-1" aria-hidden="true">
          <g transform="rotate(-4)">
            <EntryStamp level={level} iso={iso} look={LOOKS[iso]} name={art.name} place={stamp.name} date={day} />
          </g>
        </svg>
        <img src={stamp.src} alt="" className="w-[26%] drop-shadow-[0_3px_5px_rgba(70,45,10,0.35)]" />
      </div>
      <div className="mt-3 text-center" style={{ color: LEVELS[level - 1].colour, ['--ink' as string]: LEVELS[level - 1].colour }}>
        <Stars level={level} all className="earned justify-center" />
        <h2 className="font-serif text-[27px] leading-tight font-bold text-navy">{stamp.name}</h2>
        <p className="text-[17px] font-bold">
          {LEVELS[level - 1].name} stamp of {art.name}
        </p>
        <p className="mt-1 mb-4 text-[16px] text-navy">
          {count > 1 ? `Earned ${count} times, first on ` : 'Earned on '}
          {stampDate(day).toLowerCase().replace(/[a-z]/, (l) => l.toUpperCase())}
        </p>
      </div>
      <Button onClick={onClose}>Back to the passport</Button>
    </Pop>
  );
}

/** Makes a picture of one page, and only then offers to send it. */
function SharePage({ leaf, hide, onClose }: { leaf: Leaf; hide: string[]; onClose: () => void }) {
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    let url = '';
    let gone = false;
    import('../lib/pageshot')
      .then((m) => m.shoot(leaf.picture(), hide, leaf.id === 'cover'))
      .then((blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      })
      .catch(() => !gone && setNote('The picture couldn’t be made. Close this and try again.'));
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
    // made once, for the page it was opened on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send() {
    if (!card) return;
    const file = new File([card.blob], `${BRAND}-passport-${leaf.id.toLowerCase()}.png`, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: `${DEMO ? 'Sample: ' : ''}${leaf.says} ${LINK}` });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // they closed the share menu
      }
    }
    const a = document.createElement('a');
    a.href = card.url;
    a.download = file.name;
    a.click();
    setNote('Picture saved. Post it anywhere.');
  }

  return (
    <Pop label="Share this page" onClose={onClose}>
      <div className="mx-auto grid aspect-[4/5] w-[min(100%,46dvh)] place-items-center overflow-hidden rounded-lg bg-stamp">
        {card ? <img src={card.url} alt={`${leaf.label}, as others will see it`} className="size-full" /> : !note && <p role="status" className="text-[16px] text-navy-soft">Making the picture…</p>}
      </div>
      {leaf.id === 'me' && <p className="mt-2 text-center text-[15px] text-navy-soft">Your Google photo is left out. Your name and home country are on it.</p>}
      <p role="status" className="my-2 min-h-6 text-center text-[16px] font-semibold">
        {note}
      </p>
      <Button onClick={send} disabled={!card}>
        Share the picture
      </Button>
      <button type="button" onClick={onClose} className="mt-1 min-h-11 w-full text-[16px] font-semibold text-teal underline underline-offset-4">
        Keep it private
      </button>
    </Pop>
  );
}
