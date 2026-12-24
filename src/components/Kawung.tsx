import { LANE_INFO, LANES } from '../core/lanes.ts';

/** The mark: a kawung batik flower, one petal per finger. */
export function Kawung({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {LANES.map((lane) => (
        <path
          key={lane}
          d="M47 47C20 44 6 28 8 8c20-2 36 12 39 39Z"
          fill={LANE_INFO[lane].color}
          transform={`rotate(${lane * 90} 50 50)`}
        />
      ))}
    </svg>
  );
}
