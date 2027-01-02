import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Button, ButtonLink, Page } from './components/ui';
import { getCorner, getDaily, getExplore, getPack, getPassport, type Daily, type Explore, type GameId, type PassportCountry, type Run } from './lib/api';
import { countryArt, playable } from './lib/countries';
import { useDare } from './lib/dare';
import { PERKS } from './lib/perks';
import { Country } from './games/Country';
import { GAMES, land, open } from './games/games';
import { Dared } from './screens/Dared';
import { Outline } from './games/Outline';
import { keep, recall } from './lib/kept';
import { Home } from './screens/Home';
import { Ranking } from './screens/Ranking';

// fetched when first opened, so the first page arrives sooner
const Passport = lazy(() => import('./screens/Passport').then((m) => ({ default: m.Passport })));
const PerkPage = lazy(() => import('./screens/PerkPage').then((m) => ({ default: m.PerkPage })));
const Profile = lazy(() => import('./screens/Profile').then((m) => ({ default: m.Profile })));
const EditIdentity = lazy(() => import('./screens/Profile').then((m) => ({ default: m.EditIdentity })));
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })));
const TravellerPage = lazy(() => import('./screens/TravellerPage').then((m) => ({ default: m.TravellerPage })));
const game = () => import('./games/Play');
const rare = () => import('./screens/Play');
const Game = lazy(game);
const Play = lazy(() => rare().then((m) => ({ default: m.Play })));
const Countries = lazy(() => import('./screens/Countries').then((m) => ({ default: m.Countries })));
const Score = lazy(() => import('./screens/Score').then((m) => ({ default: m.Score })));
const Share = lazy(() => import('./screens/Share').then((m) => ({ default: m.Share })));

/** Hash routes keep every screen working on static hosting: #/, #/today, #/play, #/play/again, #/ranking for today's country, #/ranking/today, #/ranking/week, #/ranking/world, #/ranking/friends (and one game: #/ranking/week/pinpoint, or one country: #/ranking/world/all/JP), #/d/code (a friend's dare), #/passport, #/passport/been, #/passport/perks and #/perks/id (sample version only), #/profile(/edit, /settings), #/t/code (another traveller), #/share, #/share/stamp, #/share/last; #/countries for all of them; #/c/IN for a country and its games (#/today for today's): /play and /share(/stamp) are Rare Finds there, /pinpoint, /where, /table and /time the others, /stamp its Expedition stamp, /score the picture of its Way Score */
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
  const [kept] = useState(recall);
  const [daily, setDaily] = useState<Daily | null>(null);
  const [passport, setPassport] = useState<PassportCountry[]>([]);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState<Explore | null>(kept?.all ?? null);
  const [fresh, setFresh] = useState(false); // `all` has come from the server, not from the last visit
  const asked = useRef(false);
  const [unmapped, setUnmapped] = useState(false);
  const refresh = useCallback(() => {
    getExplore()
      .then((x) => (setAll(x), setFresh(true), setUnmapped(false)))
      .catch(() => setUnmapped(true));
  }, []);
  // Home and the country pages always show where the player stands now
  const place = /^\/(countries|today(\/(stamp|score))?|c\/\w\w(\/(stamp|score))?)?$/.test(route);
  useEffect(() => {
    if (place || !asked.current) refresh();
    asked.current = true;
  }, [route, place, refresh]);

  useEffect(() => {
    getDaily().then(setDaily).catch(() => setFailed(true));
    getPassport().then(setPassport).catch(() => {});
    getCorner().catch(() => {}); // for the animal in the corner of every page
  }, []);

  useEffect(() => {
    if (daily && all && fresh) keep(daily, all);
  }, [daily, all, fresh]);

  // the games' own code, fetched while the player is still choosing, so that Play answers at once
  useEffect(() => {
    const t = setTimeout(() => void Promise.all([game(), rare()]).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0); // in braces: newer browsers return a promise here, which React would call as a cleanup
  }, [route]);

  // an open country: #/c/IN and its pages
  const { dare, settle, forget } = useDare(route);
  const dared = route.startsWith('/d/');
  const iso = /^\/c\/\w\w\/(play|share)/.test(route) ? route.slice(3, 5).toUpperCase() : dared && dare?.pack ? dare.country_iso : '';
  const [pack, setPack] = useState<Daily | null>(null);
  // a friend's dare brings the friend's own questions. Once met, that game stays for its result and share pages
  const met = pack?.country_iso === iso && pack.run?.finished && /\/(play|share)/.test(route) ? pack.dare : undefined;
  const code = dare?.pack && dare.open && dare.country_iso === iso && (dared || !dare.played) ? dare.code : met;
  const looking = dare === undefined;
  const [lost, setLost] = useState('');
  useEffect(() => {
    if (!iso || looking) return;
    let gone = false;
    getPack(iso, code)
      .then((p) => !gone && setPack(p))
      .catch(() => !gone && setLost(iso));
    return () => {
      gone = true;
    };
  }, [iso, code, looking]);
  const ready = pack?.country_iso === iso && (!code || pack.dare === code);
  const onPackRun = useCallback((run: Run) => {
    setPack((p) => p && { ...p, run });
    if (run.finished) getPassport().then(setPassport).catch(() => {});
  }, []);

  const onRun = useCallback((run: Run) => {
    setDaily((d) => d && { ...d, run });
    if (run.finished) getPassport().then(setPassport).catch(() => {});
  }, []);

  if (route.startsWith('/profile/settings')) return <Settings />;
  if (route.startsWith('/profile/edit')) return <EditIdentity />;
  if (route.startsWith('/profile')) return <Profile passport={passport} saved={all?.points ?? null} />;
  if (route.startsWith('/t/')) return <TravellerPage key={route} code={route.slice(3)} daily={daily} />;
  if (route.startsWith('/countries')) return <Countries all={all} />;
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
  if (dared && daily && dare !== undefined && (!iso || ready || lost === iso)) {
    if (dare && countryArt(dare.country_iso)) return <Dared dare={dare} daily={daily} pack={iso ? pack : null} onMet={forget} />;
    return <Home daily={daily} all={all} dare={null} />; // their own link, or one that no longer exists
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
  if (iso && !dared && pack && ready) {
    if (route.endsWith('/play')) return <Play key={iso} daily={pack} practice={false} onRun={onPackRun} dare={dare?.pack && dare.country_iso === iso && dare.code !== code ? null : dare} onMet={settle} all={all} />;
    if (route.includes('/share') && pack.run?.finished) return <Share key={route} daily={pack} view={route.endsWith('/stamp') ? 'stamp' : 'postcard'} />;
  }
  // Home and the country pages can start from what this device saw last
  const now = daily ?? (/^\/(today.*|c\/.*)?$/.test(route) ? (kept?.daily ?? null) : null);
  if (!now && !dared && !iso && /^\/(today|c\/\w\w)$/.test(route)) return <Outline iso={route.slice(3, 5).toUpperCase()} />;
  if (!now && route === '/') {
    return (
      <Page tab="Home" className="front">
        <section className="hero">
          <div className="hero-words">
            <h1>
              Know your <span className="text-red">way</span> around the world
            </h1>
            <p className="aim">A new country daily. Name what others won’t.</p>
          </div>
          <div role="status" aria-label="Finding today’s country" className="globe-waits" />
        </section>
      </Page>
    );
  }
  if (!now || iso || dared) {
    return (
      <Page>
        <p role="status" className="m-auto text-[18px] text-navy-soft">
          {dared ? 'Opening the dare…' : iso ? 'Opening the country…' : 'Finding today’s country…'}
        </p>
      </Page>
    );
  }

  const perk = route.startsWith('/perks/') && PERKS.find((p) => p.id === route.slice(7));
  if (perk) return <PerkPage key={perk.id} perk={perk} passport={passport} />;
  if (route.startsWith('/passport')) return <Passport passport={passport} been={route.endsWith('/been')} perks={PERKS.length > 0 && route.endsWith('/perks')} />;
  if (route.startsWith('/ranking')) {
    // the tab opens on today's country, everyone who ever played it; every other address says what it shows
    if (route === '/ranking') return <Ranking key={`world/all/${now.country_iso}`} board="world" game="all" at={now.country_iso} today={now.country_iso} finished={!!now.run?.finished} />;
    const board = (['friends', 'world', 'week'] as const).find((b) => b === route.split('/')[2]) ?? 'today';
    const game = GAMES.find((g) => g.id === route.split('/')[3])?.id ?? 'all';
    const at = playable.find((c) => c.iso === route.split('/')[4]?.toUpperCase())?.iso ?? null;
    return <Ranking key={`${board}/${game}/${at}`} board={board} game={game} at={at} today={now.country_iso} finished={!!now.run?.finished} />;
  }
  if (route.startsWith('/share/last') || (route.startsWith('/share') && now.run?.finished)) {
    const view = route.endsWith('/last') ? 'last' : route.endsWith('/stamp') ? 'stamp' : 'postcard';
    return <Share key={view} daily={now} view={view} />;
  }
  if (route.startsWith('/play')) {
    const again = route.startsWith('/play/again') && !!now.run?.finished;
    return <Play key={again ? 'again' : 'today'} daily={now} practice={again} onRun={onRun} dare={dare} onMet={settle} all={all} />;
  }
  if (route.startsWith('/today') || route.startsWith('/c/')) {
    const where = route.startsWith('/c/') ? route.slice(3, 5).toUpperCase() : now.country_iso;
    const game = GAMES.find((g) => g.id !== 'rare' && g.id === route.split('/')[3])?.id as Exclude<GameId, 'rare'> | undefined;
    if (all && land(all, where) && countryArt(where)) {
      if (game && open(land(all, where)!.games).some((g) => g.game === game)) return <Game key={route} iso={where} id={game} all={all} onDone={refresh} />;
      if (route.endsWith('/score') && land(all, where)!.games.some((g) => g.ever)) return <Score iso={where} all={all} />;
      return <Country iso={where} all={all} view={route.endsWith('/stamp') ? 'stamp' : undefined} />;
    }
    if (!all && !unmapped && !game) return <Outline iso={where} />;
    return (
      <Page tab="Home">
        <div role="status" className="m-auto max-w-[340px] text-center text-[18px]">
          {all || unmapped ? (
            <>
              <p className="mb-5">This country didn’t open. Check your connection, or choose another one.</p>
              <ButtonLink href="#/">Back to home</ButtonLink>
            </>
          ) : (
            <p className="text-navy-soft">Opening the country…</p>
          )}
        </div>
      </Page>
    );
  }
  return <Home daily={now} all={all} dare={dare} />;
}
