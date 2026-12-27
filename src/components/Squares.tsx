import { LEVELS } from '../lib/countries';

/** One little stamp for each question in turn; an empty place where it was missed. */
export const Squares = ({ stamps, className = '' }: { stamps: (number | null)[]; className?: string }) => (
  <span role="img" aria-label={stamps.map((s) => (s ? LEVELS[s - 1].name : 'missed')).join(', ')} className={`squares ${className}`}>
    {stamps.map((s, i) => (
      <i key={i} className={s ? '' : 'missed'} style={s ? { background: LEVELS[s - 1].colour } : undefined} />
    ))}
  </span>
);
