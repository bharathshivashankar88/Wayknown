import { useSyncExternalStore } from 'react';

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
  if (route.startsWith('/play')) return <Play />;
  return <Home />;
}
