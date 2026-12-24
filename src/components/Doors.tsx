import { Poster } from './Poster';

/** The poster splits down the middle and swings open like a cover, showing the map behind it. */
export function Doors({ country }: { country: string }) {
  return (
    <div className="doors" aria-hidden="true">
      {(['left', 'right'] as const).map((side) => (
        <div key={side} className={`door door-${side}`}>
          <div className="w-screen">
            <Poster country={country} />
          </div>
        </div>
      ))}
    </div>
  );
}
