import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { Button, Page } from './components/ui';
import { exploredBy, getDaily, getPassport, type Daily, type PassportCountry, type Run } from './lib/api';
import { ACCOUNTS } from './lib/brand';
import { countryArt } from './lib/countries';
import { Home } from './screens/Home';
import { Passport } from './screens/Passport';
import { Play } from './screens/Play';
import { Profile } from './screens/Profile';
import { Ranking } from './screens/Ranking';
import { Share } from './screens/Share';
import { Today } from './screens/Today';

/** Hash routes keep every screen working on static hosting: #/, #/today, #/play, #/play/again, #/ranking, #/ranking/week, #/ranking/world, #/passport, #/passport/been, #/profile, #/share, #/share/map, #/share/last */
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const useRoute = () => useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#/, '') || '/');

export default function App() {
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
  if (!daily) {
    return (
      <Page>
        <p role="status" className="m-auto text-[18px] text-navy-soft">
          Finding today’s country…
        </p>
      </Page>
    );
  }

  if (route.startsWith('/passport')) return <Passport passport={passport} been={route.endsWith('/been')} />;
  if (route.startsWith('/ranking')) {
    const board = route.endsWith('/world') ? 'world' : route.endsWith('/week') ? 'week' : 'today';
    return <Ranking key={board} board={board} country={daily.country} iso={daily.country_iso} explored={daily.run?.finished ? exploredBy(daily.run) : undefined} />;
  }
  if (route.startsWith('/share/last') || (route.startsWith('/share') && daily.run?.finished)) {
    const view = route.endsWith('/last') ? 'last' : route.endsWith('/map') ? 'map' : 'stamp';
    return <Share key={view} daily={daily} view={view} />;
  }
  if (route.startsWith('/play')) {
    const again = route.startsWith('/play/again') && !!daily.run?.finished;
    return <Play key={again ? 'again' : 'today'} daily={daily} practice={again} onRun={onRun} />;
  }
  if (route.startsWith('/today')) return <Today daily={daily} />;
  return <Home daily={daily} />;
}
