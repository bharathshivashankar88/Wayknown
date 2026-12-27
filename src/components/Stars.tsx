/** How rare an answer is, at a glance: one star for Common, five for Legendary. */
export const Stars = ({ level, all = false, className = '' }: { level: number; /** also show the stars not reached */ all?: boolean; className?: string }) => (
  <span aria-hidden="true" className={`stars ${className}`}>
    {Array.from({ length: all ? 5 : level }, (_, i) => (
      <svg key={i} viewBox="0 0 24 24" className={i < level ? 'lit' : ''} style={{ ['--i' as string]: i }}>
        <path d="M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z" />
      </svg>
    ))}
  </span>
);
