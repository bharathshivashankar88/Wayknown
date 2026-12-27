import { useEffect, useState } from 'react';

import { Collection, Featured, Section } from '../components/Journey';
import { Face, Marks, record } from '../components/Traveller';
import { Back, Button, ButtonLink, Page } from '../components/ui';
import { askFriend, challengeFriend, getTraveller, leaveFriend, overLimit, type Daily, type Traveller } from '../lib/api';
import { titleOf } from '../lib/identity';

/** Someone else's page: who they are, how the two journeys compare, and what can be done together. */
export function TravellerPage({ code, daily }: { code: string; daily: Daily | null }) {
  const [them, setThem] = useState<Traveller | null | undefined>(undefined);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let gone = false;
    getTraveller(code)
      .then((t) => {
        if (gone) return;
        if (t?.bond === 'me') location.replace('#/profile');
        setThem(t);
      })
      .catch(() => !gone && setThem(null));
    return () => {
      gone = true;
    };
  }, [code]);

  if (!them || them.bond === 'me') {
    return (
      <Page tab="Ranking">
        <div className="m-auto max-w-[340px] text-center">
          <p role="status" className="mb-4 text-[18px] text-navy-soft">
            {them === null ? 'We couldn’t find this traveller. They may have moved on.' : 'Finding this traveller…'}
          </p>
          {them === null && <ButtonLink href="#/">Go to today’s journey</ButtonLink>}
        </div>
      </Page>
    );
  }

  const { bond, stats, mine } = them;
  async function tie(yes: boolean) {
    setBusy(true);
    setNote('');
    try {
      const now = await (yes ? askFriend(code) : leaveFriend(code));
      // a friend's Instagram comes with friendship, and goes with it
      setThem(await getTraveller(code));
      if (yes) setNote(now === 'friend' ? `You and ${them!.name} are friends now.` : `Asked. ${them!.name} will see it on their profile.`);
      setSure(false);
    } catch (e) {
      setNote(overLimit(e) ? 'That’s enough requests for today. More tomorrow.' : 'That didn’t work. Check your connection.');
    } finally {
      setBusy(false);
    }
  }
  async function challenge() {
    setBusy(true);
    try {
      const ok = await challengeFriend(daily!.run!.id, code);
      setNote(ok ? `Challenge sent: beat ${daily!.run!.points} points in ${daily!.country}. It waits on ${them!.name}’s home page until they play today.` : 'Only friends can be challenged.');
    } catch {
      setNote('That didn’t send. Check your connection.');
    } finally {
      setBusy(false);
    }
  }
  const played = daily?.run?.finished;
  return (
    <Page tab="Ranking">
      <div className="mx-auto w-full max-w-[560px]">
        <Back href="#/ranking">Rankings</Back>
        <div className="text-center">
          <Face who={them} className="mx-auto w-[min(46vw,200px)]" />
          <h1 className="mt-2 font-serif text-[clamp(32px,9.500vw,44px)] leading-[1.050] font-bold wrap-anywhere">
            {them.name}
            <Marks who={them} />
          </h1>
          <p className="font-serif text-[19px] text-teal italic">{titleOf(stats)}</p>
          <p className="text-[16px] text-navy-soft">{record(them)}</p>
          {them.instagram && (
            <a href={`https://www.instagram.com/${them.instagram}/`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[16px] font-semibold text-teal underline underline-offset-4">
              @{them.instagram}
            </a>
          )}
        </div>
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
          {bond === 'friend' &&
            (played ? (
              <Button onClick={challenge} disabled={busy}>
                Challenge
              </Button>
            ) : (
              <ButtonLink href="#/today" className="text-center text-[18px]!">Play, then challenge</ButtonLink>
            ))}
          {bond === 'none' && (
            <Button onClick={() => tie(true)} disabled={busy}>
              Add friend
            </Button>
          )}
          {bond === 'asks' && (
            <>
              <Button onClick={() => tie(true)} disabled={busy}>
                Accept friend
              </Button>
              <Button outline onClick={() => tie(false)} disabled={busy}>
                Not now
              </Button>
            </>
          )}
          {bond === 'asked' && (
            <Button outline onClick={() => tie(false)} disabled={busy}>
              Asked. Take it back
            </Button>
          )}
          {bond === 'friend' && (
            <Button outline onClick={() => (sure ? tie(false) : setSure(true))} disabled={busy}>
              {sure ? 'Really remove?' : 'Friends'}
            </Button>
          )}
        </div>
        <p role="status" className="mt-2 text-center text-[16px] font-semibold text-teal">
          {note || (bond === 'none' ? <span className="font-medium text-navy-soft">Friends can challenge each other.</span> : '')}
        </p>

        <Section title="Journey comparison" id="compare">
          <table className="compare">
            <thead>
              <tr>
                <th scope="col">
                  <Face who={{ crest: them.my_crest }} className="mx-auto w-16" />
                  You
                </th>
                <td />
                <th scope="col">
                  <Face who={them} className="mx-auto w-16" />
                  <span className="wrap-anywhere">{them.name}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['World points', 'points'],
                  ['Countries explored', 'explored'],
                  ['Different stamps', 'stamps'],
                  ['Legendary stamps', 'legendary'],
                ] as const
              ).map(([name, k]) => (
                <tr key={k}>
                  <td className={mine[k] > stats[k] ? 'more' : ''}>{mine[k]}</td>
                  <th scope="row">{name}</th>
                  <td className={stats[k] > mine[k] ? 'more' : ''}>{stats[k]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {stats.collection.length > 0 && (
          <Section title="Rarest stamps" id="rarest">
            {all ? <Collection stats={stats} /> : <Featured stats={stats} />}
            <button type="button" onClick={() => setAll(!all)} className="mx-auto mt-2 flex min-h-11 items-center text-[16px] font-semibold text-teal underline underline-offset-4">
              {all ? 'Only the rarest' : 'See their whole collection'}
            </button>
          </Section>
        )}
      </div>
    </Page>
  );
}
