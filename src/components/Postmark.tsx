/** A round ink postmark with the date, laid over a stamp's corner. */
export function Postmark({ date, className = '' }: { date: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={`text-coral ${className}`}>
      <defs>
        <path id="pm-ring" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0" />
      </defs>
      <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text fontSize="10" fontWeight="700" letterSpacing="2" fill="currentColor" fontFamily="Inter Variable, sans-serif">
        <textPath href="#pm-ring" textLength="250" lengthAdjust="spacing">
          WAYKNOWN · DAILY STAMP ·
        </textPath>
      </text>
      <text x="60" y="66" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor" fontFamily="Fraunces Variable, serif">
        {date}
      </text>
    </svg>
  );
}
