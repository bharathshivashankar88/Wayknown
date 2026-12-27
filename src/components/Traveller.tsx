import { useState } from 'react';

import type { Person } from '../lib/api';
import { Emblem } from './ui';

/** A traveller's face: their animal, or their Google photo with the animal as a small badge. */
export function Face({ who, className = '' }: { who: Pick<Person, 'crest'> & { photo?: string | null }; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!who.photo || broken) return <Emblem crest={who.crest} className={className} />;
  return (
    <span className={`face-photo ${className}`}>
      <img src={who.photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      <Emblem crest={who.crest} />
    </span>
  );
}

/** What follows a name: the flag of home, and a tick once Google knows them. Never breaks away from the name's last word. */
export const Marks = ({ who }: { who: Pick<Person, 'home' | 'google'> }) => (
  <span className="marks">
    {who.home && <img src={`${import.meta.env.BASE_URL}flags/${who.home}.svg`} alt={`from ${new Intl.DisplayNames('en', { type: 'region' }).of(who.home)}`} className="flag-mark" />}
    {who.google && (
      <svg viewBox="0 0 24 24" role="img" aria-label="Signed in with Google" className="google-tick">
        <title>Signed in with Google</title>
        <circle cx="12" cy="12" r="11" fill="var(--color-teal)" />
        <path d="M6.800 12.400l3.600 3.600 7-7.600" fill="none" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </span>
);

/** Signs of real play: "9 days played, 12 countries visited" */
export const record = ({ days, visited }: Pick<Person, 'days' | 'visited'>) =>
  [days && `${days} ${days === 1 ? 'day' : 'days'} played`, visited && `${visited} ${visited === 1 ? 'country' : 'countries'} visited`].filter(Boolean).join(', ');
