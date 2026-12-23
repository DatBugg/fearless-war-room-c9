import { useState } from 'react';
import { Lock } from 'lucide-react';
import { getChampionIconUrl } from '../utils/ddragon';

interface ChampionAvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  dimmed?: boolean;
  locked?: boolean;
  banned?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-8 w-8 text-[10px]',
  md: 'h-11 w-11 text-xs',
  lg: 'h-14 w-14 text-sm',
};

export function ChampionAvatar({
  name,
  size = 'md',
  dimmed = false,
  locked = false,
  banned = false,
  className = '',
}: ChampionAvatarProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900 ${SIZE_CLASSES[size]} ${className}`}
    >
      {!failed ? (
        <img
          src={getChampionIconUrl(name)}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`h-full w-full scale-110 object-cover transition ${
            dimmed || locked || banned ? 'grayscale opacity-35' : ''
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-slate-800 font-bold text-slate-300">
          {name.slice(0, 2).toUpperCase()}
        </div>
      )}
      {banned && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-rose-950/50">
          <div className="h-[2px] w-[130%] -rotate-45 bg-rose-500/90" />
        </div>
      )}
      {locked && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-amber-950/55 ring-1 ring-inset ring-amber-400/50">
          <Lock className="h-3.5 w-3.5 text-amber-300" />
        </div>
      )}
    </div>
  );
}
