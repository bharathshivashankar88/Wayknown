import { Page } from '../components/ui';
import { art, GAMES } from './games';
import { Top } from './Top';
import './games.css';

/** A country's page before the server has answered: everything that is known already, so nothing jumps when the rest arrives. */
export function Outline({ iso }: { iso: string }) {
  return (
    <Page tab="Home" className="games">
      <div className="h-11" />
      <div className="five-page">
        <div className="five-side">
          <Top iso={iso} say="Explore" />
      <p role="status" className="flex min-h-11 items-center text-[16px] text-navy-soft">
        Opening the country…
      </p>
      <div className="panorama waits" />
      </div>
      <ul className="five-list" aria-hidden="true">
        {GAMES.filter((g) => g.id !== 'where').map(({ id, name, about }) => (
          <li key={id}>
            <div className="five-game">
              <img src={art(id)} alt="" />
              <span className="min-w-0">
                <b>{name}</b>
                <small>{about}</small>
                <small>&nbsp;</small>
              </span>
              <i className="play waits" />
            </div>
          </li>
        ))}
      </ul>
      </div>
    </Page>
  );
}
