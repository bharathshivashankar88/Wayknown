import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';

import { Button, Page, Rule, Emblem } from '../components/ui';
import { deleteAccount, getAccount, newName, overLimit, setHome, setInstagram, type Account } from '../lib/api';
import { trouble } from '../lib/returning';

type Place = { iso: string; name: string };
const auth = () => import('../lib/supabase');

export function Profile() {
  const [me, setMe] = useState<Account | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [google, setGoogle] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const removing = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    getAccount()
      .then(setMe)
      .catch(() => setNote('Your profile didn’t load. Check your connection and reload.'));
    fetch(`${import.meta.env.BASE_URL}art/world.json`)
      .then((r) => r.json())
      .then((w: { countries: Place[] }) => setPlaces([...w.countries].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {});
    auth()
      .then((a) => a.googleReady())
      .then(setGoogle)
      .catch(() => {});
  }, []);

  /** One thing at a time; says what went wrong if it does. */
  async function run(work: () => Promise<unknown>, sorry: string) {
    setBusy(true);
    setNote('');
    try {
      await work();
    } catch (e) {
      setNote(overLimit(e) ? 'That’s enough changes for today. More tomorrow.' : sorry);
    } finally {
      setBusy(false);
    }
  }
  const rename = () => run(async () => { const name = await newName(); setMe((m) => m && { ...m, name }); }, 'That didn’t save. Check your connection.');
  const live = (iso: string) => run(async () => { await setHome(iso || null); setMe((m) => m && { ...m, home: iso || null }); }, 'That didn’t save. Check your connection.');
  const insta = (typed: string) =>
    run(async () => {
      const instagram = await setInstagram(typed);
      setMe((m) => m && { ...m, instagram });
    }, 'That didn’t save. Check the username and your connection.');
  const startAgain = () => {
    location.hash = '/';
    location.reload();
  };
  const signOut = () => run(async () => { await (await auth()).leave(); startAgain(); }, 'You’re still signed in. Try again.');
  const remove = () =>
    run(async () => {
      try {
        await deleteAccount();
      } finally {
        removing.current?.close();
      }
      await (await auth()).leave();
      startAgain();
    }, 'Nothing was deleted. Check your connection and try again.');

  if (!me) {
    return (
      <Page tab="Profile">
        <p role="status" className="m-auto text-center text-[18px] text-navy-soft">
          {note || 'Finding your page…'}
        </p>
      </Page>
    );
  }

  const since = new Date(`${me.since}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Page tab="Profile">
      <div className="mx-auto w-full max-w-[560px]">
        <Rule as="h1" className="mb-4 font-serif text-[27px]">
          Your profile
        </Rule>

        {/* The passport's identity page */}
        <section aria-label="Traveller" className="drop-shadow-[0_3px_4px_rgba(70,45,10,0.3)]">
          <div className="perforated p-3">
            <div className="border-2 border-teal px-4 pt-4 pb-3.5">
              <p className="text-[15px] text-navy-soft">You travel as</p>
              <div className="flex items-start justify-between gap-3">
                <Emblem name={me.name} className="w-16 shrink-0" />
                <h2 className="min-w-0 flex-1 font-serif text-[clamp(23px,6.6vw,34px)] leading-[1.1] font-bold">{me.name.replace(/ (\d+)$/, '\u00a0$1')}</h2>
                <button type="button" onClick={rename} disabled={busy} className="min-h-11 shrink-0 rounded-full border-2 border-navy px-4 text-[15px] font-bold disabled:opacity-50">
                  Change
                </button>
              </div>
              <p className="mt-1 text-[15px] text-navy-soft">Exploring since {since}</p>
              <dl className="mt-4 grid grid-cols-3 border-t-2 border-teal/30 pt-3">
                <Fact n={me.days} one="day played" many="days played" />
                <Fact n={me.stamps} one="stamp earned" many="stamps earned" />
                <Fact n={me.visited} one="country visited" many="countries visited" />
              </dl>
            </div>
          </div>
        </section>

        <p role="status" className="mt-3 text-center text-[16px] font-semibold text-red-deep empty:hidden">
          {note}
        </p>

        <Block title="Home country">
          <select
            aria-label="Home country"
            value={me.home ?? ''}
            disabled={busy || !places.length}
            onChange={(e) => void live(e.target.value)}
            className="min-h-13 w-full rounded-xl border-2 border-navy/45 bg-white px-3.5 text-[18px] focus:border-navy"
          >
            <option value="">Choose your country</option>
            {places.map((p) => (
              <option key={p.iso} value={p.iso}>
                {p.name}
              </option>
            ))}
          </select>
        </Block>

        {/* hidden until the database can keep it */}
        {!me.shared && me.instagram !== undefined && (
          <Block title="Instagram">
            <Instagram key={me.instagram ?? ''} now={me.instagram ?? ''} busy={busy} onSave={insta} />
          </Block>
        )}

        {me.shared ? (
          <Block title="Preview player">
            <p className="text-[17px]">Everyone shares this player while roamly is being tested. Your own passport arrives when accounts open.</p>
          </Block>
        ) : me.saved ? (
          <Block title="Your passport is saved">
            <p className="mb-3 text-[17px]">
              Sign in with Google on any device to open it. Saved to <strong className="break-all">{me.email}</strong>, which only you can see.
            </p>
            <Button outline onClick={signOut} disabled={busy}>
              Sign out
            </Button>
          </Block>
        ) : (
          <Block title="Save your passport">
            {trouble === 'taken' ? (
              <>
                <p className="mb-3 text-[17px]">That Google account already has a passport. Open it here, and this device’s stamps are left behind.</p>
                <Button disabled={busy} onClick={() => run(async () => (await auth()).openWithGoogle(), 'Google didn’t open. Try again.')}>
                  Open that passport
                </Button>
              </>
            ) : (
              <>
                <p className="mb-3 text-[17px]">
                  {trouble === 'failed' && <strong className="mb-1 block text-red-deep">Google didn’t finish. Your stamps are safe. Try again.</strong>}
                  Your stamps live in this browser only. Clear it or lose the phone, and they’re gone.
                </p>
                {google ? (
                  <>
                    <GoogleButton disabled={busy} onClick={() => run(async () => (await auth()).saveWithGoogle(), 'Google didn’t open. Try again.')} />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(async () => (await auth()).openWithGoogle(), 'Google didn’t open. Try again.')}
                      className="mt-1 min-h-11 w-full text-[16px] font-semibold text-teal underline-offset-4 hover:underline"
                    >
                      I already have a saved passport
                    </button>
                  </>
                ) : (
                  <p className="text-[17px] font-semibold">Saving with Google opens soon.</p>
                )}
              </>
            )}
          </Block>
        )}

        <Block title="What we keep">
          <p className="text-[16px] leading-snug text-navy-soft">
            Your answers, stamps, home country and the countries you tick. If you save with Google, also your email address and the name and photo Google sends. Other players see only your traveller name, points and how many countries you’ve visited.{me.instagram !== undefined && ' If you add an Instagram username, people you dare, or who dare you, see it too.'}{' '}
            <a href={`${import.meta.env.BASE_URL}privacy.html`} className="font-semibold text-teal underline underline-offset-4">
              Privacy
            </a>
          </p>
          {!me.shared && (
            <button type="button" onClick={() => removing.current?.showModal()} className="mt-1 min-h-11 text-[16px] font-semibold text-red-deep underline-offset-4 hover:underline">
              Delete my passport
            </button>
          )}
        </Block>
      </div>
      <Remove ref={removing} busy={busy} onYes={remove} />
    </Page>
  );
}

/** Only a username, typed by the player: Instagram doesn't let games sign people in. */
function Instagram({ now, busy, onSave }: { now: string; busy: boolean; onSave: (name: string) => void }) {
  const [typed, setTyped] = useState(now);
  // a pasted profile link or an @ works too
  const name = typed.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, '');
  const fine = name === '' || /^[a-z0-9_][a-z0-9._]{0,29}$/.test(name);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (fine && name !== now) onSave(name);
      }}
    >
      <div className="flex gap-2.5">
        <input
          aria-label="Instagram username"
          aria-describedby="insta-help"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="@username"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          className="min-h-13 min-w-0 flex-1 rounded-xl border-2 border-navy/45 bg-white px-3.5 text-[18px] focus:border-navy"
        />
        <button type="submit" disabled={busy || !fine || name === now} className="min-h-13 shrink-0 rounded-xl bg-navy px-5 text-[17px] font-bold text-page disabled:opacity-40">
          {now && !name ? 'Remove' : now && name === now ? 'Saved' : 'Save'}
        </button>
      </div>
      <p id="insta-help" className={`mt-2 text-[15px] leading-snug ${fine ? 'text-navy-soft' : 'font-semibold text-red-deep'}`}>
        {fine ? 'Optional. It shows on your dares and the Friends board, so friends know who you are. Anyone who opens a dare link of yours can see it.' : 'Usernames have only letters, numbers, dots and underscores.'}
      </p>
    </form>
  );
}

const Fact = ({ n, one, many }: { n: number; one: string; many: string }) => (
  <div className="flex flex-col-reverse justify-end text-center">
    <dt className="text-[14px] leading-tight text-navy-soft">{n === 1 ? one : many}</dt>
    <dd className="font-serif text-[30px] leading-none font-bold tabular-nums">{n}</dd>
  </div>
);

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-6">
    <h2 className="mb-2 font-serif text-[21px] font-bold">{title}</h2>
    {children}
  </section>
);

/** Google asks for its own colours and wording on this button. */
const GoogleButton = (p: { disabled: boolean; onClick: () => void }) => (
  <button type="button" {...p} className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full border-2 border-navy bg-white px-6 text-[19px] font-bold hover:bg-navy/5 disabled:opacity-60">
    <svg viewBox="0 0 48 48" className="size-6" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" />
      <path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z" />
      <path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" />
      <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
    Continue with Google
  </button>
);

function Remove({ ref, busy, onYes }: { ref: Ref<HTMLDialogElement>; busy: boolean; onYes: () => void }) {
  return (
    <dialog ref={ref} aria-labelledby="remove" className="m-auto w-[min(92vw,420px)] rounded-2xl bg-page p-6 text-navy backdrop:bg-navy/55">
      <h2 id="remove" className="mb-2 font-serif text-[25px] leading-tight font-bold">
        Delete your passport?
      </h2>
      <p className="mb-5 text-[17px]">Your stamps, points, ranking and visited countries go with it. This can’t be undone.</p>
      <form method="dialog" className="flex flex-col gap-3">
        <button autoFocus className="min-h-14 rounded-full border-2 border-navy text-[19px] font-bold">
          Keep it
        </button>
        <Button onClick={onYes} disabled={busy}>
          Delete forever
        </Button>
      </form>
    </dialog>
  );
}
