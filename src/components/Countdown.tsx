import { useEffect, useState } from 'react';

const left = () => {
  const day = 86_400_000;
  const india = Date.now() + 5.5 * 3_600_000;
  return Math.ceil((day - (india % day)) / 60_000);
};

/** Time left until midnight in India, when the next questions open. */
export function Countdown({ className = '', short }: { className?: string; short?: boolean }) {
  const [min, setMin] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setMin(left()), 20_000);
    return () => clearInterval(t);
  }, []);
  const h = Math.floor(min / 60);
  return (
    <span className={`whitespace-nowrap tabular-nums ${className}`}>
      {h > 0 && (short ? `${h}h ` : `${h} h `)}
      {min % 60}
      {short ? 'm' : ' min'}
    </span>
  );
}
