import { getSummonersRiftMapUrl } from '../utils/ddragon';

interface SummonersRiftMapProps {
  heatmap: number[][];
  teamName: string;
  accentColor?: string;
}

/** Broadcast-graded Summoner's Rift map overlaid with glowing Gaussian GRID early-game kill density (0-16m). */
export function SummonersRiftMap({
  heatmap,
  teamName,
  accentColor = '#F43F5E',
}: SummonersRiftMapProps) {
  const size = 340;
  const grid = heatmap.length || 12;
  const cell = size / grid;
  const gradId = `heat-${teamName.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="flex flex-col items-center">
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/70 bg-[#060B15] p-1.5 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.85)]">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="rounded-xl bg-[#070D19]"
          role="img"
          aria-label={`Early game kill heatmap for ${teamName}`}
        >
          <defs>
            {/* Color-grade olive Data Dragon minimap into sleek LCK/Cloud9 obsidian-blue tactical map */}
            <filter id="scoutRiftGrade">
              <feColorMatrix
                type="matrix"
                values="0.22 0.08 0.05 0 0.03
                        0.12 0.28 0.25 0 0.05
                        0.10 0.32 0.65 0 0.09
                        0    0    0    1 0"
              />
            </filter>
            <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.95" />
              <stop offset="45%" stopColor={accentColor} stopOpacity="0.45" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
            </radialGradient>
            <filter id="scoutGlow">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
          </defs>

          <image
            href={getSummonersRiftMapUrl()}
            x={0}
            y={0}
            width={size}
            height={size}
            preserveAspectRatio="xMidYMid slice"
            filter="url(#scoutRiftGrade)"
          />

          {/* Glowing GRID Early Kill Heatmap (0-16m) */}
          <g filter="url(#scoutGlow)">
            {heatmap.map((row, gy) =>
              row.map((val, gx) => {
                if (val <= 0.1) return null;
                const cx = (gx + 0.5) * cell;
                const cy = size - (gy + 0.5) * cell;
                const r = cell * (0.85 + val * 1.0);
                return (
                  <circle
                    key={`${gx}-${gy}`}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={`url(#${gradId})`}
                    opacity={Math.min(1, 0.3 + val * 0.85)}
                  />
                );
              }),
            )}
          </g>

          {/* Pit Callouts */}
          <g transform={`translate(${size * 0.33}, ${size * 0.29})`}>
            <circle r={12} fill="rgba(7,11,18,0.88)" stroke="#A855F7" strokeWidth="1.5" />
            <text y={3} textAnchor="middle" fill="#E9D5FF" fontSize="7" fontWeight="800">
              GRUB
            </text>
          </g>
          <g transform={`translate(${size * 0.67}, ${size * 0.71})`}>
            <circle r={12} fill="rgba(7,11,18,0.88)" stroke="#F59E0B" strokeWidth="1.5" />
            <text y={3} textAnchor="middle" fill="#FDE68A" fontSize="7" fontWeight="800">
              DRK
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
