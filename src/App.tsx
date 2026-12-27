import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { Button, ButtonLink, Page } from './components/ui';
import { getDaily, getPack, getPassport, type Daily, type PassportCountry, type Run } from './lib/api';
import { ACCOUNTS } from './lib/brand';
import { countryArt } from './lib/countries';
import { useDare } from './lib/dare';
import { Dared } from './screens/Dared';
import { Home } from './screens/Home';
import { Play } from './screens/Play';
import { Ranking } from './screens/Ranking';
import { Today } from './screens/Today';

// fetched when first opened, so the first page arrives sooner
const Passport = lazy(() => import('./screens/Passport').then((m) => ({ default: m.Passport })));
const Profile = lazy(() => import('./screens/Profile').then((m) => ({ default: m.Profile })));
const Share = lazy(() => import('./screens/Share').then((m) => ({ default: m.Share })));

/** Hash routes keep every screen working on static hosting: #/, #/today, #/play, #/play/again, #/ranking, #/ranking/week, #/ranking/world, #/ranking/friends, #/d/code (a friend's dare), #/passport, #/passport/been, #/profile, #/share, #/share/stamp, #/share/last; #/c/IN(/play, /share, /share/stamp) for an open country */
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const useRoute = () => useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#/, '') || '/');

export default function App() {
  return (
    <Suspense fallback={<Page>{null}</Page>}>
      <Screens />
    </Suspense>
  );
}

function Screens() {
  const route = useRoute();
  const [daily, setDaily] = useState<Daily | null>(null);
  const [passport, setPassport] = useState<PassportCountry[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getDaily().then(setDaily).catch(() => setFailed(true));
    getPassport().then(setPassport).catch(() => {});
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0); // in braces: newer browsers return a promise here, which React would call as a cleanup
  }, [route]);

  // an open country: #/c/IN and its pages
  const { dare, settle, forget } = useDare(route);
  const dared = route.startsWith('/d/');
  const iso = route.startsWith('/c/') ? route.split('/')[2]?.toUpperCase() : dared && dare?.pack ? dare.country_iso : '';
  const [pack, setPack] = useState<Daily | null>(null);
  const [lost, setLost] = useState('');
  useEffect(() => {
    if (!iso) return;
    let gone = false;
    getPack(iso)
      .then((p) => !gone && setPack(p))
      .catch(() => !gone && setLost(iso));
    return () => {
      gone = true;
    };
  }, [iso]);
  const onPackRun = useCallback((run: Run) => {
    setPack((p) => p && { ...p, run });
    if (run.finished) getPassport().then(setPassport).catch(() => {});
  }, []);

  const onRun = useCallback((run: Run) => {
    setDaily((d) => d && { ...d, run });
    if (run.finished) getPassport().then(setPassport).catch(() => {});
  }, []);

  if (ACCOUNTS && route.startsWith('/profile')) return <Profile />;
  if (failed || (daily && !countryArt(daily.country_iso))) {
    return (
      <Page>
        <div className="m-auto max-w-[340px] text-center">
          <p className="mb-5 text-[19px]">Today’s country didn’t load. Check your connection, then try again.</p>
          <Button onClick={() => location.reload()}>Try again</Button>
        </div>
      </Page>
    );
  }
  if (dared && daily && dare !== undefined && (!iso || pack?.country_iso === iso || lost === iso)) {
    if (dare && countryArt(dare.country_iso)) return <Dared dare={dare} daily={daily} pack={iso ? pack : null} onMet={forget} />;
    return <Home daily={daily} passport={passport} dare={null} />; // their own link, or one that no longer exists
  }
  if (iso && (lost === iso || !countryArt(iso))) {
    return (
      <Page tab="Home">
        <div className="m-auto max-w-[340px] text-center">
          <p className="mb-5 text-[19px]">This country didn’t open. Check your connection, or choose another one.</p>
          <ButtonLink href="#/">Back to home</ButtonLink>
        </div>
      </Page>
    );
  }
  if (iso && !dared && pack?.country_iso === iso) {
    if (route.endsWith('/play')) return <Play key={iso} daily={pack} practice={false} onRun={onPackRun} dare={dare} onMet={settle} />;
    if (route.includes('/share') && pack.run?.finished) return <Share key={route} daily={pack} view={route.endsWith('/stamp') ? 'stamp' : 'postcard'} />;
    return <Today daily={pack} />;
  }
  if (!daily || iso || dared) {
    return (
      <Page>
        <p role="status" className="m-auto text-[18px] text-navy-soft">
          {dared ? 'Opening the dare…' : iso ? 'Opening the country…' : 'Finding today’s country…'}
        </p>
      </Page>
    );
  }

  if (route.startsWith('/passport')) return <Passport passport={passport} been={route.endsWith('/been')} />;
  if (route.startsWith('/ranking')) {
    const board = route.endsWith('/friends') ? 'friends' : route.endsWith('/world') ? 'world' : route.endsWith('/week') ? 'week' : 'today';
    return <Ranking key={board} board={board} country={daily.country} iso={daily.country_iso} finished={!!daily.run?.finished} />;
  }
  if (route.startsWith('/share/last') || (route.startsWith('/share') && daily.run?.finished)) {
    const view = route.endsWith('/last') ? 'last' : route.endsWith('/stamp') ? 'stamp' : 'postcard';
    return <Share key={view} daily={daily} view={view} />;
  }
  if (route.startsWith('/play')) {
    const again = route.startsWith('/play/again') && !!daily.run?.finished;
    return <Play key={again ? 'again' : 'today'} daily={daily} practice={again} onRun={onRun} dare={dare} onMet={settle} />;
  }
  if (route.startsWith('/today')) return <Today daily={daily} />;
  return <Home daily={daily} passport={passport} dare={dare} />;
}
