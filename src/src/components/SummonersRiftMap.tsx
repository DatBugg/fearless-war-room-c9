import { LOL_ICONS, SR_TURRETS, getSummonersRiftMapUrl } from '../utils/ddragon';
import { MonsterPitEmblem } from './MonsterIcons';

interface SummonersRiftMapProps {
  heatmap: number[][]; // 12x12 grid, row 0 = bottom (y=0), row 11 = top (y=14870)
  teamName: string;
  accentColor: string;
}

const MAP_MAX = 14870;
const SVG_SIZE = 320;

function toSvg(x: number, y: number) {
  return {
    sx: (x / MAP_MAX) * SVG_SIZE,
    sy: SVG_SIZE - (y / MAP_MAX) * SVG_SIZE,
  };
}

export function SummonersRiftMap({ heatmap, teamName, accentColor }: SummonersRiftMapProps) {
  const rows = heatmap.length || 12;
  const cols = heatmap[0]?.length || 12;

  let maxVal = 1;
  for (const row of heatmap) {
    for (const v of row) {
      if (v > maxVal) maxVal = v;
    }
  }

  return (
    <div className="relative mx-auto w-full max-w-[360px]">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#050B14] shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
        <svg viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} className="h-full w-full">
          <defs>
            <filter id="sr-scouting-grade">
              <feColorMatrix
                type="matrix"
                values="0.58 0.08 0.12 0 -0.02  0.06 0.65 0.15 0 -0.01  0.08 0.14 0.88 0 0.03  0 0 0 1 0"
              />
            </filter>
            <filter id="heatGlow">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Real Riot Summoner's Rift Map */}
          <image
            href={getSummonersRiftMapUrl()}
            x="0"
            y="0"
            width={SVG_SIZE}
            height={SVG_SIZE}
            preserveAspectRatio="xMidYMid slice"
            filter="url(#sr-scouting-grade)"
          />
          <rect width={SVG_SIZE} height={SVG_SIZE} fill="#060D1A" opacity="0.28" />

          {/* Real Riot Standing Turrets (Outer/Inner/Inhib) */}
          {SR_TURRETS.filter((t) => t.tier !== 'nexus').map((t) => {
            const { sx, sy } = toSvg(t.x, t.y);
            return (
              <image
                key={t.id}
                href={t.side === 'blue' ? LOL_ICONS.towerBlue : LOL_ICONS.towerRed}
                x={sx - 6}
                y={sy - 6}
                width="12"
                height="12"
                opacity="0.72"
              />
            );
          })}

          {/* Real Riot Objective Icons */}
          <MonsterPitEmblem kind="GRUBS" alive x={toSvg(4950, 10400).sx} y={toSvg(4950, 10400).sy} />
          <MonsterPitEmblem kind="DRAGON" alive x={toSvg(9850, 4400).sx} y={toSvg(9850, 4400).sy} />

          {/* GRID Early Kill Heatmap Hotspots (0-16m) */}
          <g filter="url(#heatGlow)">
            {heatmap.map((row, ry) =>
              row.map((val, cx) => {
                if (val <= 0) return null;
                const intensity = val / maxVal;
                const x = ((cx + 0.5) / cols) * SVG_SIZE;
                const y = ((rows - 1 - ry + 0.5) / rows) * SVG_SIZE;
                const r = 6 + intensity * 14;
                return (
                  <g key={`${ry}-${cx}`}>
                    <circle cx={x} cy={y} r={r} fill={accentColor} opacity={0.22 + intensity * 0.55} />
                    {intensity > 0.6 && (
                      <circle cx={x} cy={y} r={3} fill="#FFFFFF" opacity="0.88" />
                    )}
                  </g>
                );
              }),
            )}
          </g>
        </svg>

        <div className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-lg border border-slate-700/80 bg-[#050B14]/90 px-2.5 py-1 text-[10px] font-semibold text-slate-300 backdrop-blur">
          {teamName} · 0–16m Kill Density
        </div>
      </div>
    </div>
  );
}
