import { useEffect, useMemo, useState } from 'react';

import { getVisited, setVisited } from '../lib/api';

export type Country = { iso: string; name: string; continent: string; d: string; x: number; y: number; small: boolean; shape: string };
export type World = { w: number; h: number; land: string; countries: Country[] };

/** Each continent has its ink. */
const INK: Record<string, string> = {
  Asia: '#c8391f',
  Europe: '#14438f',
  Africa: '#b7780c',
  'North America': '#0c6a5c',
  'South America': '#4d7a1f',
  Oceania: '#55237f',
};

/** The countries a player says they have been to, with the map they are drawn on. */
export function useBeen() {
  const [world, setWorld] = useState<World | null>(null);
  const [visited, setIsos] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}art/world.json`)
      .then((r) => r.json())
      .then(setWorld)
      .catch(() => setNote('The map didn’t load. Reload to try again.'));
    getVisited()
      .then(setIsos)
      .catch(() => setNote('Your countries didn’t load. Reload to try again.'));
  }, []);

  function toggle(iso: string) {
    const on = !visited.includes(iso);
    setNote('');
    setIsos((v) => (on ? [...v, iso] : v.filter((x) => x !== iso)));
    setVisited(iso, on).catch(() => {
      setIsos((v) => (on ? v.filter((x) => x !== iso) : [...v, iso]));
      setNote('That didn’t save. Check your connection.');
    });
  }

  const been = world ? visited.flatMap((iso) => world.countries.find((c) => c.iso === iso) ?? []) : [];
  return { world, visited, been, note, toggle, continents: new Set(been.map((c) => c.continent)).size };
}

/** The world as one big stamp. Countries take on ink as they are visited. */
export function WorldStamp({ world, been }: { world: World; been: Country[] }) {
  const rest = useMemo(() => {
    const done = new Set(been.map((c) => c.iso));
    return world.countries.filter((c) => !done.has(c.iso));
  }, [world, been]);
  const { w, h } = world;
  return (
    <div className="drop-shadow-[0_3px_4px_rgba(70,45,10,0.3)]">
      <div className="perforated p-[2.6%]" style={{ ['--r' as string]: '3px', ['--g' as string]: '10px' }}>
        <svg viewBox={`-24 -92 ${w + 48} ${h + 150}`} role="img" aria-label={`World map with ${been.length} countries visited`} className="block w-full">
          <defs>
            <pattern id="sea" width="44" height="14" patternUnits="userSpaceOnUse">
              <path d="M0 7q11-7 22 0t22 0" fill="none" stroke="#126d70" strokeWidth="0.9" opacity="0.3" />
            </pattern>
            <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
              <path d="M0 0v5" stroke="#6b4a24" strokeWidth="0.7" opacity="0.28" />
            </pattern>
          </defs>
          <rect x="-24" y="-92" width={w + 48} height={h + 150} fill="#cfe0d3" />
          <rect x="-24" y="-92" width={w + 48} height={h + 150} fill="url(#sea)" />
          <g stroke="#5a3d1e" strokeWidth="0.7" strokeLinejoin="round">
            <path d={world.land} fill="#eedfbd" />
            {rest.map((c) => (
              <path key={c.iso} d={c.d} fill="#f8eacb" />
            ))}
          </g>
          {rest.map((c) => (
            <path key={c.iso} d={c.d} fill="url(#hatch)" />
          ))}
          <g stroke="#fbf1da" strokeWidth="0.8" strokeLinejoin="round">
            {been.map((c) => (
              <path key={c.iso} d={c.d} fill={INK[c.continent]} />
            ))}
            {been
              .filter((c) => c.small)
              .map((c) => (
                <circle key={c.iso} cx={c.x} cy={c.y} r="6.5" fill={INK[c.continent]} strokeWidth="1.6" />
              ))}
          </g>
          <g fill="none" stroke="#126d70">
            <rect x="-21" y="-89" width={w + 42} height={h + 144} strokeWidth="5" />
            <rect x="-11" y="-79" width={w + 22} height={h + 124} strokeWidth="1.8" />
          </g>
          {[
            [-11, -79],
            [w + 11, -79],
            [-11, h + 45],
            [w + 11, h + 45],
          ].map(([x, y], i) => (
            <Rosette key={i} x={x + (x < 0 ? 26 : -26)} y={y + (y < 0 ? 26 : -26)} />
          ))}
          <path d={`M${w / 2 - 168} -88h336l24 28-24 28h-336l-24-28z`} fill="#fae9cb" stroke="#126d70" strokeWidth="3" />
          <text x={w / 2} y="-46" textAnchor="middle" fontSize="38" fontWeight="700" fill="#102b40" className="font-serif">
            Places I’ve been
          </text>
        </svg>
      </div>
    </div>
  );
}

const Rosette = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="22" fill="#126d70" />
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cy="-10" rx="7" ry="9" fill="#fae9cb" transform={`rotate(${a})`} />
    ))}
    <circle r="4" fill="#126d70" />
  </g>
);

/** One visited country: its own shape, inked on stamp paper. */
export function CountryStamp({ c }: { c: Country }) {
  const ink = INK[c.continent];
  return (
    <div className="perforated p-[7%]">
      <div className="flex flex-col items-center border-2 px-1 pt-2 pb-1" style={{ borderColor: ink }}>
        <svg viewBox="-3 -3 106 106" className="aspect-square w-[82%]" aria-hidden="true">
          <path d={c.shape} fill={ink} fillRule="evenodd" />
        </svg>
        <p className="flex min-h-[34px] items-center text-center font-serif text-[14px] leading-[1.15] font-bold" style={{ color: ink }}>
          {c.name}
        </p>
      </div>
    </div>
  );
}

/** One entry in the passport: the country's true outline in the ink of a border officer's stamp. */
export function InkStamp({ c, n }: { c: Country; n: number }) {
  const shape = (['rect', 'circle', 'oval', 'circle', 'rect', 'circle'] as const)[n % 6];
  const ink = n % 2 ? '#1f3f66' : '#b8301d';
  const words = c.name.split(' ');
  // long names take two lines, split where they are most even
  const lines =
    c.name.length > 13 && words.length > 1
      ? words.slice(1).reduce(
          (best, _, i) => {
            const pair = [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')];
            return Math.max(...pair.map((l) => l.length)) < Math.max(...best.map((l) => l.length)) ? pair : best;
          },
          [c.name],
        )
      : [c.name];
  const size = Math.min(13.5, (shape === 'rect' ? 86 : 74) / (Math.max(...lines.map((l) => l.length)) * 0.56));
  const id = `h${c.iso}`;
  const edge = (r: number, dash?: string) => {
    const p = { fill: 'none', strokeWidth: dash ? 0.9 : 2.1, strokeDasharray: dash };
    return shape === 'rect' ? <rect x={50 - r} y={55 - r} width={r * 2} height={r * 2 - 10} rx="9" {...p} /> : <ellipse cx="50" cy="50" rx={r} ry={shape === 'oval' ? r - 6 : r} {...p} />;
  };
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={c.name} className="block w-full mix-blend-multiply" stroke={ink} fill={ink}>
      <defs>
        <pattern id={id} width="2.600" height="2.600" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M0 0H2.600" stroke={ink} strokeWidth="1.900" />
        </pattern>
      </defs>
      {edge(48.5)}
      {edge(44.5, '7 1.4 13 .9 4 1.6')}
      <g transform={`translate(${shape === 'rect' ? 25 : 27} ${shape === 'rect' ? 15 : 14}) scale(${shape === 'rect' ? 0.5 : 0.46})`}>
        <path d={c.shape} fill={`url(#${id})`} fillRule="evenodd" strokeWidth="2.200" strokeLinejoin="round" />
      </g>
      {lines.map((l, i) => (
        <text key={l} x="50" y={(shape === 'rect' ? 80 : 76) + (i - (lines.length - 1) / 2) * size * 1.02} textAnchor="middle" fontSize={size} fontWeight="700" stroke="none" className="font-serif">
          {l}
        </text>
      ))}
    </svg>
  );
}

export function Picker({ ref, world, visited, onToggle }: { ref: React.Ref<HTMLDialogElement>; world: World; visited: string[]; onToggle: (iso: string) => void }) {
  const [find, setFind] = useState('');
  const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const list = world.countries.filter((c) => plain(c.name).includes(plain(find.trim())));
  return (
    <dialog ref={ref} aria-label="Countries you’ve been to" className="m-auto h-[min(88dvh,760px)] w-[min(94vw,520px)] overflow-hidden rounded-2xl bg-page p-0 text-navy backdrop:bg-navy/55">
      <div className="flex h-full flex-col">
        <div className="border-b border-line p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-[21px] font-bold">Where have you been?</h2>
            <form method="dialog">
              <button className="min-h-11 rounded-full bg-red px-5 text-[17px] font-bold text-page">Done</button>
            </form>
          </div>
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Find a country"
            aria-label="Find a country"
            className="min-h-12 w-full rounded-xl border-2 border-navy/45 bg-white px-4 text-[17px] placeholder:text-navy-soft focus:border-navy focus:outline-none"
          />
        </div>
        <div className="relative flex-1 overflow-y-auto px-4 pb-6">
          {Object.keys(INK).map((k) => {
            const here = list.filter((c) => c.continent === k);
            return here.length ? (
              <fieldset key={k} className="mt-4">
                <legend className="mb-1.5 text-[16px] font-bold" style={{ color: INK[k] }}>
                  {k}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {here.map((c) => {
                    const on = visited.includes(c.iso);
                    return (
                      <label
                        key={c.iso}
                        className="relative flex min-h-10 cursor-pointer items-center rounded-full border-2 px-3.5 text-[16px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal"
                        style={on ? { background: INK[k], borderColor: INK[k], color: 'var(--color-page)' } : { borderColor: 'var(--color-line)' }}
                      >
                        <input type="checkbox" checked={on} onChange={() => onToggle(c.iso)} className="sr-only" />
                        {c.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null;
          })}
          {list.length === 0 && <p className="mt-6 text-center text-[17px]">No country by that name. Try another spelling.</p>}
        </div>
      </div>
    </dialog>
  );
}
