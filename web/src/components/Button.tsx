import type { AnchorHTMLAttributes, ReactNode } from 'react';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { icon?: ReactNode };

/** The main action: a coral pill that presses down like a physical button. */
export function PrimaryLink({ icon, children, className = '', ...rest }: Props) {
  return (
    <a
      {...rest}
      className={`flex min-h-14 items-center justify-center gap-3 rounded-full bg-coral px-6 text-[19px] font-bold text-white shadow-[0_4px_0_var(--color-coral-deep)] transition-transform duration-100 active:translate-y-[3px] active:shadow-[0_1px_0_var(--color-coral-deep)] ${className}`}
    >
      {icon}
      {children}
    </a>
  );
}

export const PlayIcon = () => (
  <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
    <path d="M1 1.5 L13 8 L1 14.5 Z" fill="currentColor" />
  </svg>
);
