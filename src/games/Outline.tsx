import { Page } from '../components/ui';
import { countryArt } from '../lib/countries';
import { art, GAMES } from './games';
import './games.css';

/** A country's page before the server has answered: everything that is known already, so nothing jumps when the rest arrives. */
export function Outline({ iso }: { iso: string }) {
  return (
    <Page tab="Home" className="games">
      <div className="h-11" />
      <div className="font-serif">
        <p className="text-[clamp(18px,5vw,24px)] font-semibold text-red italic">Explore</p>
        <h1 className="text-[clamp(44px,13vw,72px)] leading-[0.98] font-bold">{countryArt(iso)?.name ?? '\u00a0'}</h1>
      </div>
      <p role="status" className="flex min-h-9 items-center text-[16px] text-navy-soft">
        Opening the country…
      </p>
      <div className="panorama waits" />
      <ul className="five-list" aria-hidden="true">
        {GAMES.filter((g) => g.id !== 'where').map(({ id, name, about }) => (
          <li key={id}>
            <div className="five-game">
              <img src={art(id)} alt="" />
              <span className="min-w-0">
                <b>{name}</b>
                <small>{about}</small>
              </span>
              <i className="play waits" />
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}
