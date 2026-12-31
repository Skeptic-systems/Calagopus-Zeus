const DOTS = 18;

/** Two rows of dots. They are drawn by CSS, the component only says how many are lit. */
export default function Meter({ value, tone, dots = DOTS }: { value: number; tone?: string; dots?: number }) {
  const lit = value <= 0 ? 0 : Math.max(1, Math.min(dots, Math.round(value * dots)));
  return (
    <span
      className='zeus-meter'
      aria-hidden='true'
      style={{ '--dots': dots, '--lit': lit, '--meter': tone } as React.CSSProperties}
    />
  );
}
