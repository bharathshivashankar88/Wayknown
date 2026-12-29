import { useCallback, useEffect, useRef, useState } from 'react';

import { Section, Titles } from '../components/Journey';
import { Tomorrow, Trail } from '../components/Trail';
import { Face, Marks } from '../components/Traveller';
import { Back, ButtonLink, Emblem, Page } from '../components/ui';
import { askFriend, getAccount, getCircle, getTrail, leaveFriend, overLimit, refused, setHome, setIdentity, type Account, type Circle, type PassportCountry, type Trail as Walk } from '../lib/api';
import { countryArt } from '../lib/countries';
import { ANIMALS, invite, titleOf, WORDS } from '../lib/identity';

const Waiting = ({ note }: { note: string }) => (
  <Page tab="Profile">
    <p role="status" className="m-auto text-center text-[18px] text-navy-soft">
      {note || 'Finding your page…'}
    </p>
  </Page>
);

function useAccount() {
  const [me, setMe] = useState<Account | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    getAccount()
      .then(setMe)
      .catch(() => setNote('Your profile didn’t load. Check your connection and reload.'));
  }, []);
  return { me, note };
}

/** Who the player is in the world of Wayknown: the animal, the journey, the titles, the friends. */
export function Profile({ passport, saved }: { passport: PassportCountry[]; /** every point ever earned */ saved: number | null }) {
  const { me, note } = useAccount();
  const [said, setSaid] = useState('');
  const [walk, setWalk] = useState<Walk | null>(null);
  useEffect(() => void getTrail().then(setWalk).catch(() => {}), []);
  if (!me) return <Waiting note={note} />;
  const s = me.stats;
  // the collection worth finishing: closest to five, but not there yet
  const near = [...passport].sort((a, b) => b.stamps.filter(Boolean).length - a.stamps.filter(Boolean).length);
  const next = near.find((p) => p.stamps.some((n) => !n)) ?? near[0];
  const art = next && countryArt(next.country_iso);
  const have = next?.stamps.filter(Boolean).length ?? 0;
  const ask = () => void invite(me.name, me.code).then(setSaid);
  return (
    <Page tab="Profile">
      <div className="mx-auto w-full max-w-[560px]">
        <div className="flex justify-end">
          <a href="#/profile/settings" className="inline-flex min-h-11 items-center gap-1.5 text-[16px] font-semibold text-red underline-offset-4 hover:underline">
            <svg viewBox="0 0 24 24" className="w-5" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3.200" />
              <path d="M10.200 2.800h3.600l.5 2.700 1.900 1.100 2.600-.9 1.800 3.100-2.100 1.800v2.800l2.100 1.800-1.800 3.100-2.600-.9-1.900 1.100-.5 2.700h-3.600l-.5-2.700-1.900-1.100-2.600.9-1.800-3.100 2.100-1.800v-2.800L3.400 8.800l1.800-3.100 2.600.9 1.900-1.100z" />
            </svg>
            Settings
          </a>
        </div>
        <div className="-mt-6 text-center">
          <Face who={{ crest: me.crest, photo: me.show_photo ? me.photo : null }} className="mx-auto w-[min(46vw,200px)]" />
          <h1 className="mt-2 font-serif text-[clamp(32px,9.500vw,44px)] leading-[1.050] font-bold">
            {me.name}
            <Marks who={me} />
          </h1>
          <p className="font-serif text-[19px] text-teal italic">{titleOf(s)}</p>
          <div className="mt-3 flex justify-center gap-3">
            {!me.shared && (
              <a href="#/profile/edit" className="small-button">
                Edit profile
              </a>
            )}
            <button type="button" onClick={ask} className="small-button">
              Share profile
            </button>
          </div>
        </div>
        <p role="status" className="mt-2 text-center text-[16px] font-semibold text-teal empty:hidden">
          {said}
        </p>

        <Section title="Your journey" id="journey">
          <dl className="facts">
            <Fact n={saved ?? s.points} name={saved === null ? 'World points' : 'Points saved'} />
            <Fact n={s.explored} name={s.explored === 1 ? 'Country explored' : 'Countries explored'} more="in the game" />
            <Fact n={s.stamps} name={s.stamps === 1 ? 'Stamp collected' : 'Stamps collected'} />
            <Fact n={me.visited} name="Been there" more={me.show_travels ? 'others can see this' : 'only you see this'} />
          </dl>
          {walk && (
            <div className="home-trail">
              <Trail walk={walk} />
              {walk.week.at(-1) && <Tomorrow walk={walk} />}
            </div>
          )}
        </Section>

        {art ? (
          <a href="#/passport" className="collection">
            <img src={art.cover} alt="" />
            <span className="min-w-0">
              <span className="block font-serif text-[21px] leading-tight font-bold">{art.name} collection</span>
              <span className="block text-[16px]">{have} of 5 stamps</span>
              <span aria-hidden="true" className="meter">
                <span style={{ width: `${have * 20}%` }} />
              </span>
              <span className="mt-1 block text-[16px] font-semibold text-red underline underline-offset-4">Open passport</span>
            </span>
          </a>
        ) : (
          <ButtonLink href="#/today" className="mt-4">
            Explore your first country
          </ButtonLink>
        )}

        {!me.saved && !me.shared && (
          <a href="#/profile/settings" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border-2 border-dashed border-red/60 px-4 py-2 text-center text-[16px] font-semibold text-red-deep">
            This traveller lives on this device only. Save with Google
          </a>
        )}

        <Friends onInvite={ask} />

        <details className="help">
          <summary>All titles</summary>
          <Titles stats={s} />
        </details>
      </div>
    </Page>
  );
}

const Fact = ({ n, name, more }: { n: number; name: string; more?: string }) => (
  <div>
    <dt>
      {name}
      {more && <span>{more}</span>}
    </dt>
    <dd>{n.toLocaleString('en-IN')}</dd>
  </div>
);

function Friends({ onInvite }: { onInvite: () => void }) {
  const [circle, setCircle] = useState<Circle | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => getCircle().then(setCircle).catch(() => {}), []);
  useEffect(() => void load(), [load]);
  async function answer(code: string, yes: boolean) {
    setBusy(true);
    try {
      await (yes ? askFriend(code) : leaveFriend(code));
      await load();
    } catch {
      // nothing changed; the buttons are still there
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section title="Friends" id="friends">
      {circle?.challenges.map((c) => (
        <a key={c.code} href={`#/d/${c.code}`} className="waiting">
          <Face who={c} className="w-14 shrink-0" />
          <span>
            <span className="block font-serif text-[20px] leading-tight font-bold">{c.name} challenges you</span>
            <span className="block text-[16px]">
              {c.points} points in {c.country}
            </span>
          </span>
        </a>
      ))}
      {!!circle?.asks.length && (
        <ul className="mb-4 grid gap-2.5">
          {circle.asks.map((p) => (
            <li key={p.code} className="flex items-center gap-3 rounded-xl border-[1.5px] border-teal/45 bg-white/50 p-2.5">
              <a href={`#/t/${p.code}`} className="flex min-w-0 flex-1 items-center gap-2.5 font-serif text-[17px] leading-tight font-bold">
                <Face who={p} className="w-12 shrink-0" />
                <span className="wrap-anywhere">
                  {p.name}
                  <span className="block font-sans text-[14px] font-medium text-navy-soft">wants to be friends</span>
                </span>
              </a>
              <button type="button" disabled={busy} onClick={() => answer(p.code, true)} className="min-h-11 rounded-full bg-red px-4 text-[16px] font-bold text-page disabled:opacity-50">
                Accept
              </button>
              <button type="button" disabled={busy} onClick={() => answer(p.code, false)} className="min-h-11 px-1 text-[15px] font-semibold text-red underline underline-offset-4 disabled:opacity-50">
                Not now
              </button>
            </li>
          ))}
        </ul>
      )}
      <ul className="friends">
        {circle?.friends.map((p) => (
          <li key={p.code}>
            <a href={`#/t/${p.code}`}>
              <Face who={p} className="w-full" />
              <span>{p.name}</span>
            </a>
          </li>
        ))}
        <li>
          <button type="button" onClick={onInvite}>
            <span className="plus" aria-hidden="true">
              +
            </span>
            <span>Invite a friend</span>
          </button>
        </li>
      </ul>
      {circle && !circle.friends.length && <p className="mt-2 text-[16px] text-navy-soft">Friends can challenge each other and share a ranking. Invite one, or open anyone on the rankings.</p>}
    </Section>
  );
}

/** Name, country and animal. Each is saved by itself as soon as it is chosen, so nothing is lost by leaving the page. */
export function EditIdentity() {
  const { me, note } = useAccount();
  return me ? <Editor me={me} /> : <Waiting note={note} />;
}

type Who = { crest: string; word: string | null; own: string | null };

function Editor({ me }: { me: Account }) {
  const [crest, setCrest] = useState(me.crest);
  const [name, setName] = useState(me.name);
  const [home, setPlace] = useState(me.home ?? '');
  const [places, setPlaces] = useState<{ iso: string; name: string }[]>([]);
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'wrong'>('');
  const [note, setNote] = useState('');
  // what still has to be sent, and the clock that sends it
  const next = useRef<Who | null>(null);
  const clock = useRef(0);
  const word = me.name.split(' ')[0];
  const now = useRef<Who>(me.chosen ? { crest: me.crest, word: null, own: me.name } : { crest: me.crest, word: WORDS.includes(word) ? word : 'Silver', own: null });
  const here = useRef(true);

  const send = useCallback(async () => {
    clearTimeout(clock.current);
    const who = next.current;
    if (!who) return;
    next.current = null;
    try {
      const kept = await setIdentity(who.crest, who.word, who.own);
      if (!here.current || next.current) return;
      setState('saved');
      setNote('');
      if (!who.own) setName(kept);
    } catch (e) {
      if (!here.current) return;
      setState('wrong');
      setNote(overLimit(e) ? 'That’s enough changes for today. More tomorrow.' : refused(e) ? 'We can’t use that name. Try another.' : 'That didn’t save. Check your connection, then tap Save.');
      next.current ??= who; // Save tries again
    }
  }, []);
  useEffect(() => {
    here.current = true;
    fetch(`${import.meta.env.BASE_URL}art/world.json`)
      .then((r) => r.json())
      .then((w: { countries: { iso: string; name: string }[] }) => setPlaces([...w.countries].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {});
    return () => {
      here.current = false;
      void send(); // leaving: whatever was typed goes with them
    };
  }, [send]);

  const change = (who: Partial<Who>, wait: number) => {
    now.current = { ...now.current, ...who };
    next.current = now.current;
    setState('saving');
    setNote('');
    clearTimeout(clock.current);
    clock.current = window.setTimeout(() => void send(), wait);
  };
  const type = (v: string) => {
    setName(v);
    const typed = v.trim().replace(/ +/g, ' ');
    if (/^[\p{L}\p{M} .'’-]{2,20}$/u.test(typed)) return change({ own: typed, word: null }, 900);
    clearTimeout(clock.current);
    next.current = null;
    setState('');
    setNote(typed.length > 1 ? 'Use 2 to 20 letters, without numbers or links.' : '');
  };
  const shuffle = () => {
    const others = WORDS.filter((x) => !name.startsWith(x));
    const pick = others[Math.floor(Math.random() * others.length)];
    setName(`${pick} ${crest}`);
    change({ word: pick, own: null }, 700);
  };
  const animal = (a: string) => {
    setCrest(a);
    if (now.current.word) setName(`${now.current.word} ${a}`);
    change({ crest: a }, 500);
  };
  const live = async (iso: string) => {
    const was = home;
    setPlace(iso);
    setNote('');
    setState('saving');
    try {
      await setHome(iso || null);
      setState('saved');
    } catch {
      setPlace(was);
      setState('wrong');
      setNote('Your country didn’t save. Check your connection and choose it again.');
    }
  };
  const box = 'min-h-14 w-full rounded-xl border-2 border-navy/45 bg-white px-3.5 text-[19px] font-semibold focus:border-navy';
  return (
    <Page tab="Profile">
      <div className="mx-auto w-full max-w-[560px]">
        <Back href="#/profile">Your profile</Back>
        <div className="text-center">
          <h1 className="font-serif text-[29px] leading-tight font-bold">Who’s travelling?</h1>
          <Emblem key={crest} crest={crest} className="turns mx-auto mt-2 w-[min(36vw,150px)]" />
        </div>
        <form
          className="mt-3 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement)?.blur();
            void send();
          }}
        >
          <div>
            <label htmlFor="own" className="mb-1.5 block font-serif text-[20px] font-bold">
              Your name
            </label>
            <div className="flex gap-2">
              <input id="own" aria-describedby="own-help" value={name} onChange={(e) => type(e.target.value)} onBlur={() => void send()} placeholder={me.first_name ?? 'First name or nickname'} maxLength={30} autoCorrect="off" autoComplete="given-name" spellCheck={false} enterKeyHint="done" className={`${box} min-w-0`} />
              <button type="submit" className="min-h-14 shrink-0 rounded-xl bg-red px-5 font-serif text-[19px] font-bold text-page">
                Save
              </button>
            </div>
            <p id="own-help" role="status" className={`mt-1.5 min-h-6 text-[16px] ${state === 'wrong' || note ? 'font-semibold text-red-deep' : state === 'saved' ? 'font-semibold text-teal' : 'text-navy-soft'}`}>
              {note || (state === 'saving' ? 'Saving…' : state === 'saved' ? '✓ Saved. Everyone sees you like this now.' : 'Everyone can see it. A nickname is fine.')}
            </p>
            <button type="button" onClick={shuffle} className="min-h-11 text-[16px] font-semibold text-red underline underline-offset-4">
              Pick a traveller name for me
            </button>
          </div>
          <div>
            <label htmlFor="home" className="mb-1.5 block font-serif text-[20px] font-bold">
              Your country
            </label>
            <select id="home" value={home} disabled={!places.length} onChange={(e) => void live(e.target.value)} className={box}>
              <option value="">Choose your country</option>
              {places.map((p) => (
                <option key={p.iso} value={p.iso}>
                  {p.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[16px] text-navy-soft">Your passport takes its colours, and your flag shows beside your name.</p>
          </div>
        </form>
        <fieldset className="mt-5">
          <legend className="mb-3 font-serif text-[20px] font-bold">Your animal</legend>
          <div className="emblems">
            {ANIMALS.map((a) => (
              <label key={a}>
                <input type="radio" name="crest" checked={a === crest} onChange={() => animal(a)} className="sr-only" />
                <Emblem crest={a} />
                <span>{a}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="save-bar">
          <ButtonLink href="#/profile">Done</ButtonLink>
        </div>
      </div>
    </Page>
  );
}
