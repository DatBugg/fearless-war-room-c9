import { DRAGON_ELEMENT_META, LOL_ICONS } from '../utils/ddragon';
import type { DragonElement, Role } from '../types/warroom';

interface MonsterPitEmblemProps {
  kind: 'GRUBS' | 'HERALD' | 'BARON' | 'DRAGON';
  dragonType?: DragonElement;
  alive: boolean;
  countdownText?: string;
  x: number;
  y: number;
}

/** Real official Riot Games in-game minimap monster icons (all 7 elemental dragons + Baron/Herald/Voidgrubs) */
export function MonsterPitEmblem({
  kind,
  dragonType = 'generic',
  alive,
  countdownText,
  x,
  y,
}: MonsterPitEmblemProps) {
  const drakeMeta = DRAGON_ELEMENT_META[dragonType] || DRAGON_ELEMENT_META.generic;

  const accent =
    kind === 'DRAGON'
      ? drakeMeta.color
      : kind === 'BARON'
        ? '#E879F9'
        : '#A855F7';

  const iconHref =
    kind === 'DRAGON'
      ? drakeMeta.icon
      : kind === 'BARON'
        ? LOL_ICONS.baron
        : kind === 'HERALD'
          ? LOL_ICONS.herald
          : LOL_ICONS.grub;

  const titleLabel = kind === 'DRAGON' ? drakeMeta.label : kind;
  const iconSize = kind === 'BARON' || dragonType === 'elder' ? 30 : 26;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <title>{`${titleLabel}: ${alive ? 'ALIVE' : `Spawns in ${countdownText || '--:--'}`}`}</title>

      {alive && (
        <circle r="19" fill={accent} opacity="0.22">
          <animate attributeName="r" values="16;24;16" dur="2.1s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.34;0.05;0.34" dur="2.1s" repeatCount="indefinite" />
        </circle>
      )}

      {/* Dark circular medallion housing the official Riot icon */}
      <circle
        r="16.5"
        fill="#050B14"
        fillOpacity={alive ? 0.9 : 0.74}
        stroke={alive ? accent : '#475569'}
        strokeWidth={alive ? 2.2 : 1.2}
        strokeDasharray={alive ? undefined : '3 2'}
      />

      {/* Official Riot Games PNG icon */}
      <image
        href={iconHref}
        x={-iconSize / 2}
        y={-iconSize / 2}
        width={iconSize}
        height={iconSize}
        opacity={alive ? 1 : 0.38}
        preserveAspectRatio="xMidYMid meet"
      />

      {/* Compact respawn countdown pill ONLY when dead */}
      {!alive && countdownText && (
        <g transform="translate(0, 19.5)">
          <rect
            x="-18"
            y="-7"
            width="36"
            height="14"
            rx="4"
            fill="#040811"
            fillOpacity="0.94"
            stroke={accent}
            strokeOpacity="0.6"
            strokeWidth="0.9"
          />
          <text
            y="3"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="8.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            {countdownText}
          </text>
        </g>
      )}
    </g>
  );
}

/** Real official Riot Games LoL Role Icon (Top / Jgl / Mid / Bot / Sup) */
export function RoleIcon({ role, className = 'h-4 w-4' }: { role: Role; className?: string }) {
  return (
    <img
      src={LOL_ICONS.role[role] || LOL_ICONS.role.Mid}
      alt={role}
      title={role}
      className={className}
      loading="lazy"
    />
  );
}
