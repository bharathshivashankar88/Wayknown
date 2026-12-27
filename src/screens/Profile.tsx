import { useCallback, useEffect, useState } from 'react';

import { Section, Titles } from '../components/Journey';
import { Face, Marks } from '../components/Traveller';
import { Back, Button, ButtonLink, Emblem, Page } from '../components/ui';
import { askFriend, getAccount, getCircle, leaveFriend, overLimit, refused, setIdentity, type Account, type Circle, type PassportCountry } from '../lib/api';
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

/** Who the player is in the world of roamly: the animal, the journey, the titles, the friends. */
export function Profile({ passport, saved }: { passport: PassportCountry[]; /** every point ever earned */ saved: number | null }) {
  const { me, note } = useAccount();
  const [said, setSaid] = useState('');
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
          <a href="#/profile/settings" className="inline-flex min-h-11 items-center gap-1.5 text-[16px] font-semibold text-teal underline-offset-4 hover:underline">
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
                Edit identity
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
              <span className="mt-1 block text-[16px] font-semibold text-teal underline underline-offset-4">Open passport</span>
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

        <Section title="Titles" id="titles">
          <Titles stats={s} />
        </Section>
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
    <dd>{n}</dd>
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
              <button type="button" disabled={busy} onClick={() => answer(p.code, false)} className="min-h-11 px-1 text-[15px] font-semibold text-teal underline underline-offset-4 disabled:opacity-50">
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

/** Choose an animal, shuffle the word before it, or use a name of your own. Nothing changes until it is saved. */
export function EditIdentity() {
  const { me, note } = useAccount();
  return me ? <Editor me={me} /> : <Waiting note={note} />;
}

function Editor({ me }: { me: Account }) {
  const [crest, setCrest] = useState(me.crest);
  const [word, setWord] = useState(() => (WORDS.includes(me.name.split(' ')[0]) && !me.chosen ? me.name.split(' ')[0] : 'Silver'));
  const [own, setOwn] = useState(me.chosen ? me.name : '');
  const [mine, setMine] = useState(me.chosen);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const typed = own.trim().replace(/ +/g, ' ');
  const fine = !mine || /^[\p{L}\p{M} .'’-]{2,20}$/u.test(typed);
  const name = mine ? typed || 'Your name' : `${word} ${crest}`;

  const shuffle = () => {
    setMine(false);
    setWord((w) => {
      const others = WORDS.filter((x) => x !== w);
      return others[Math.floor(Math.random() * others.length)];
    });
  };
  async function save() {
    setBusy(true);
    setNote('');
    try {
      await setIdentity(crest, mine ? null : word, mine ? typed : null);
      location.hash = '/profile';
    } catch (e) {
      setNote(overLimit(e) ? 'That’s enough changes for today. More tomorrow.' : refused(e) ? 'We can’t use that name. Try another.' : 'That didn’t save. Check your connection.');
      setBusy(false);
    }
  }
  return (
    <Page tab="Profile">
      <div className="mx-auto w-full max-w-[560px]">
        <Back href="#/profile">Cancel</Back>
        <div className="text-center">
          <h1 className="font-serif text-[29px] leading-tight font-bold">Edit identity</h1>
          <Emblem key={crest} crest={crest} className="turns mx-auto mt-2 w-[min(42vw,180px)]" />
          <p aria-live="polite" className="mt-1 font-serif text-[clamp(28px,8.400vw,40px)] leading-[1.100] font-bold wrap-anywhere">
            {name}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={shuffle} className="small-button">
              Shuffle name
            </button>
            {!mine && (
              <button
                type="button"
                onClick={() => {
                  setMine(true);
                  setOwn((o) => o || me.first_name || '');
                }}
                className="small-button"
              >
                Use my own name
              </button>
            )}
          </div>
          {mine ? (
            <div className="mx-auto mt-3 max-w-[360px]">
              <input
                aria-label="Your own name"
                aria-describedby="own-help"
                value={own}
                onChange={(e) => setOwn(e.target.value)}
                placeholder="First name or nickname"
                autoCorrect="off"
                autoComplete="given-name"
                spellCheck={false}
                className="min-h-13 w-full rounded-xl border-2 border-navy/45 bg-white px-3.5 text-center text-[18px] placeholder:text-navy-soft focus:border-navy"
              />
              <p id="own-help" className={`mt-1.5 text-[15px] ${fine || !typed ? 'text-navy-soft' : 'font-semibold text-red-deep'}`}>
                {fine || !typed ? 'Everyone can see it. A first name or nickname is enough.' : 'Use 2 to 20 letters, without numbers or links.'}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-[15px] text-navy-soft">Your real name isn’t needed.</p>
          )}
        </div>
        <fieldset className="mt-5">
          <legend className="mb-3 w-full text-center font-serif text-[24px] font-bold">Choose your emblem</legend>
          <div className="emblems">
            {ANIMALS.map((a) => (
              <label key={a}>
                <input type="radio" name="crest" checked={a === crest} onChange={() => setCrest(a)} className="sr-only" />
                <Emblem crest={a} />
                <span>{a}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="save-bar">
          <p role="status" className="mb-1.5 text-center text-[16px] font-semibold text-red-deep empty:hidden">
            {note}
          </p>
          <Button onClick={save} disabled={busy || !fine}>
            {busy ? 'Saving…' : 'Save identity'}
          </Button>
        </div>
      </div>
    </Page>
  );
}
