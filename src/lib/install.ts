import { useSyncExternalStore } from 'react';

/** Android and desktop browsers offer to put Wayknown on the home screen; the offer is kept for a quiet moment. */
type Offer = Event & { prompt: () => Promise<void> };
let offer: Offer | null = null;
const heard = new Set<() => void>();
const tell = () => heard.forEach((f) => f());
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e as Offer;
  tell();
});
window.addEventListener('appinstalled', () => {
  offer = null;
  tell();
});
const listen = (f: () => void) => {
  heard.add(f);
  return () => heard.delete(f);
};
export const useInstall = () => {
  const ready = useSyncExternalStore(listen, () => offer);
  return ready
    ? () => {
        void ready.prompt();
        offer = null; // a browser allows each offer to be used once
        tell();
      }
    : null;
};
