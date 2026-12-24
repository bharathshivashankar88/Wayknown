import { useState, useSyncExternalStore } from 'react';

import { Doors } from './components/Doors';
import { Home } from './screens/Home';
import { Play } from './screens/Play';

/** Hash routes keep every screen working on static hosting: #/ and #/play. */
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const useRoute = () => useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#/, '') || '/');

export default function App() {
  const route = useRoute();
  // Set while the poster swings open over the game
  const [opening, setOpening] = useState<string | null>(null);

  function open(country: string) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setOpening(country);
    setTimeout(() => setOpening(null), 1300);
  }

  // key: a new practice run (#/play?practice=…) starts a fresh game
  if (route.startsWith('/play')) {
    return (
      <>
        <Play key={route} practice={route.includes('practice')} />
        {opening && <Doors country={opening} />}
      </>
    );
  }
  return <Home onOpen={open} />;
}
