import type { CSSProperties } from 'react';

import { countryArt } from '../lib/countries';

/** What the page is about: the country's name, as large as its longest word allows, beside its stamp */
export function Top({ iso, say }: { iso: string; say: string }) {
  const { name, thumb } = countryArt(iso)!;
  return (
    <div className="five-top" style={{ '--long': Math.max(...name.split(' ').map((w) => w.length)) } as CSSProperties}>
      <div className="min-w-0">
        <p>{say}</p>
        <h1>{name}</h1>
      </div>
      <img src={thumb} alt="" width="360" height="321" className="five-stamp" />
    </div>
  );
}
