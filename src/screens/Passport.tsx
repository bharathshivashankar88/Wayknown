import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';

import { Picker, useBeen } from '../components/Been';
import { Book, type Moment, type Sheet } from '../components/Book';
import { EntryStamp, SIZE, SIZES, stampDate } from '../components/Ink';
import { ContentsPage, CoverPage, EndPage, IdentityPage, MapPage, PER_PAGE, ROW, ROWS, StampsPage, VisaPage, VisitsPage } from '../components/PassportPages';
import { Perks } from '../components/Perks';
import { Stars } from '../components/Stars';
import { Back, Button, Heading, Page, Switch } from '../components/ui';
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
  const [sharing, setSharing] = useState<Leaf[] | null>(null);
  const { world, been, continents, visited, note, toggle } = places;

  useEffect(() => {
    getAccount()
      .then(setMe)
      .catch(() => {});
  }, []);

  // the country explored last comes first, then a few still to explore: a book of all of them would never end
  const countries = useMemo(() => {
    const last = (iso: string) => passport.find((p) => p.country_iso === iso)?.date ?? '';
    const all = [...playable].sort((a, b) => last(b.iso).localeCompare(last(a.iso)));
    return all.slice(0, Math.max(6, all.filter((c) => last(c.iso)).length + 1));
  }, [passport]);
  const home = world?.countries.find((c) => c.iso === me?.home);

  const [open, setOpen] = useState<string | null>(null);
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
      'My Wayknown passport.',
      () => <CoverPage home={home} />,
      me && !me.home && (
        <Hot at={[62, 192, 236, 0.1]} href="#/profile/edit" className="min-h-12 rounded-full bg-red text-[max(16px,4.600cqw)] font-bold text-page">
          Choose your country
        </Hot>
      ),
    );
    put(
      'me',
      'Traveller',
      'You',
      'My Wayknown passport.',
      (_, n, shared) => <IdentityPage me={me} home={home} n={n} photo={!shared && me?.show_photo ? me.photo : null} />,
      <Hot at={[18, 338, 150, 44]} href="#/profile/edit" className="page-link justify-items-start">
        Edit
      </Hot>,
    );
    // the first line of the first page leads to the player's own travels
    for (let k = -1; k < countries.length; k += ROWS) {
      const first = k < 0;
      const some = countries.slice(Math.max(0, k), k + ROWS);
      put(
        first ? 'contents' : `contents-${k}`,
        'Contents',
        'Contents',
        'My Wayknown passport.',
        (_, n) => <ContentsPage n={n} been={first ? been.length : undefined} rows={some.map(({ iso, art }) => ({ iso, name: art.name, stamps: passport.find((p) => p.country_iso === iso)?.stamps ?? [0, 0, 0, 0, 0] }))} />,
        <>
          {first && (
            <Hot at={[20, 64, 320, ROW - 2]} onClick={() => setOpen('been')} aria-label="Open places you’ve been">
              {null}
            </Hot>
          )}
          {some.map(({ iso, art }, i) => (
            <Hot key={iso} at={[20, 64 + (i + (first ? 1 : 0)) * ROW, 320, ROW - 2]} onClick={() => setOpen(iso)} aria-label={`Open ${art.name}`}>
              {null}
            </Hot>
          ))}
        </>,
      );
    }
    for (const { iso, art } of countries) {
      const held = passport.find((p) => p.country_iso === iso);
      const have = held?.stamps.filter(Boolean).length ?? 0;
      put(
        iso,
        `${art.name}, ${have} of 5 stamps`,
        art.name,
        held ? `${art.name} is in my passport: ${have} of 5 stamps.` : `Next in my passport: ${art.name}.`,
        (m, n) => <VisaPage iso={iso} art={art} held={held} me={me} n={n} moment={m} />,
        !held && iso !== 'JP' && (
          <Hot at={[85, 178, 190, 48]} href={`#/c/${iso}`} className="rounded-full bg-red text-[max(15px,4.4cqw)] font-bold text-page">
            Explore {art.name}
          </Hot>
        ),
      );
      put(
        `${iso}-in`,
        `Stamps of ${art.name}`,
        'Stamps',
        `${art.name} is in my passport: ${have} of 5 stamps.`,
        (m, n) => <StampsPage iso={iso} art={art} held={held} n={n} moment={m} />,
        held?.stamps.map((c, i) => {
          const [x, y] = LOOKS[iso].spots[i];
          const [w, h] = SIZES[i];
          return (
            c > 0 && (
              <Hot key={i} at={[x - w * SIZE, y - h * SIZE, w * 2 * SIZE, h * 2 * SIZE]} onClick={() => setLoupe({ iso, level: i + 1 })} aria-label={`${LEVELS[i].name} stamp of ${art.stamps[i].name}. Look closer`}>
                {null}
              </Hot>
            )
          );
        }),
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
          <Hot at={some.length ? [204, 342, 122, 96] : [90, 200, 180, 100]} onClick={add} className="slot text-[max(14px,4cqw)] font-bold text-teal">
            + Add a country
          </Hot>
        ),
      );
    }
    // a booklet has an even number of page sides after its cover
    if (list.length % 2 === 0) put('end', 'Last page', 'Last page', 'My Wayknown passport.', (_, n) => <EndPage n={n} />);
    return list;
  }, [me, home, passport, countries, world, been, continents]);

  const index = (id: string) => sheets.findIndex((s) => s.id === id);
  // phones open on the stamps, where the player's own progress is; wide screens show them beside the identity page
  const beenTo = been.length ? 'been-0' : 'been';
  const now = Math.max(0, index(open ?? (startAtBeen ? beenTo : countries[0].iso)));
  const right = Math.ceil(now / 2) * 2;
  const facing = [sheets[right - 1], sheets[right]].filter((s) => s && s.id !== 'end');

  // two pages lie open on wide screens: either can be shared
  const share = () => setSharing(matchMedia('(min-width: 860px)').matches ? facing : [sheets[now]]);

  if (perks)
    return (
      <Page tab="Passport">
        <Back href="#/passport">Your passport</Back>
        <Perks passport={passport} />
      </Page>
    );
  return (
    <Page tab="Passport">
      <Heading>Your passport</Heading>
      <Book sheets={sheets} open={now} leather={leather(me?.home)[1]} onOpen={(n) => setOpen(sheets[n].id)}>
        <button type="button" onClick={() => setOpen('contents')} className="page-act">
          Contents
        </button>
        <button type="button" onClick={share} className="page-act">
          Share
        </button>
        {/* only where there are perks to show */}
        {PERKS.length > 0 && (
          <a href="#/passport/perks" className="page-act">
            Perks
          </a>
        )}
      </Book>
      {loupe && <Loupe {...loupe} held={passport.find((p) => p.country_iso === loupe.iso)!} onClose={() => setLoupe(null)} />}
      {sharing && <SharePage leaves={sharing} hide={leather(me?.home)} onClose={() => setSharing(null)} />}
      <p role="status" className="mt-2 text-center text-[16px] font-semibold text-red-deep empty:hidden">
        {note}
      </p>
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
            <EntryStamp level={level} iso={iso} name={art.name} place={stamp.name} date={day} />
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
function SharePage({ leaves, hide, onClose }: { leaves: Leaf[]; hide: string[]; onClose: () => void }) {
  const [leaf, setLeaf] = useState(leaves[0]);
  return (
    <Pop label="Share this page" onClose={onClose}>
      {leaves.length > 1 && (
        <div className="mb-4">
          <Switch options={leaves.map((l) => ({ name: l.short, on: l === leaf, go: () => setLeaf(l) }))} />
        </div>
      )}
      <Shot key={leaf.id} leaf={leaf} hide={hide} onClose={onClose} />
    </Pop>
  );
}

function Shot({ leaf, hide, onClose }: { leaf: Leaf; hide: string[]; onClose: () => void }) {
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
    <>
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
      <button type="button" onClick={onClose} className="mt-1 min-h-11 w-full text-[16px] font-semibold text-red underline underline-offset-4">
        Keep it private
      </button>
    </>
  );
}
