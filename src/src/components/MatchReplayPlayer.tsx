import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Skull,
  Flame,
  Crown,
  Castle,
  Sparkles,
  Lightbulb,
  TrendingUp,
  Radio,
} from 'lucide-react';
import type { MatchReplay, ReplayEvent, ReplayPlayer } from '../types/warroom';
import { ChampionAvatar } from './ChampionAvatar';
import { getChampionIconUrl, getSummonersRiftMapUrl } from '../utils/ddragon';

interface MatchReplayPlayerProps {
  replays: MatchReplay[];
}

type EventFilter = 'all' | 'kill' | 'dragon' | 'voidgrub' | 'baron' | 'tower';

const MAP_MAX = 14870;
const SVG_SIZE = 540; // Large, crisp broadcast tactical map
const TRAIL_WINDOW_SEC = 50; // Smooth fading comet tail
const MAX_STEP_JUMP_UNITS = 2800; // Auto-break trail on Recall / Teleport / Respawn!

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatGoldShort(diff: number): string {
  const sign = diff >= 0 ? '+' : '-';
  const abs = Math.abs(diff);
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${abs}g`;
}

function distUnits(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function interpolatePos(track: [number, number, number][], sec: number): { x: number; y: number } {
  if (!track.length) return { x: 7400, y: 7400 };
  if (sec <= track[0][0]) return { x: track[0][1], y: track[0][2] };
  const last = track[track.length - 1];
  if (sec >= last[0]) return { x: last[1], y: last[2] };

  let lo = 0;
  let hi = track.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (track[mid][0] <= sec) lo = mid;
    else hi = mid;
  }
  const [t0, x0, y0] = track[lo];
  const [t1, x1, y1] = track[hi];
  // If player recalled/teleported between keyframes, snap cleanly instead of sliding across the whole map!
  if (Math.hypot(x1 - x0, y1 - y0) > MAX_STEP_JUMP_UNITS) {
    return sec - t0 < t1 - sec ? { x: x0, y: y0 } : { x: x1, y: y1 };
  }
  const span = Math.max(1, t1 - t0);
  const alpha = Math.max(0, Math.min(1, (sec - t0) / span));
  return {
    x: x0 + (x1 - x0) * alpha,
    y: y0 + (y1 - y0) * alpha,
  };
}

function toSvg(x: number, y: number): { sx: number; sy: number } {
  return {
    sx: Math.max(18, Math.min(SVG_SIZE - 18, (x / MAP_MAX) * SVG_SIZE)),
    sy: Math.max(18, Math.min(SVG_SIZE - 18, SVG_SIZE - (y / MAP_MAX) * SVG_SIZE)),
  };
}

function eventColor(type: ReplayEvent['type']): string {
  switch (type) {
    case 'kill':
      return '#F43F5E';
    case 'dragon':
      return '#F59E0B';
    case 'voidgrub':
      return '#A855F7';
    case 'herald':
      return '#C084FC';
    case 'baron':
      return '#E879F9';
    case 'tower':
      return '#38BDF8';
  }
}

function getObjectiveStatus(
  events: ReplayEvent[],
  currentSec: number,
  kind: 'dragon' | 'top_pit',
): { label: string; alive: boolean; countdownSec: number; color: string } {
  if (kind === 'dragon') {
    const firstSpawn = 300;
    if (currentSec < firstSpawn) {
      return { label: 'DRAGON', alive: false, countdownSec: firstSpawn - currentSec, color: '#F59E0B' };
    }
    const pastDrags = events.filter((e) => e.type === 'dragon' && e.sec <= currentSec);
    if (pastDrags.length === 0) {
      return { label: 'DRAGON', alive: true, countdownSec: 0, color: '#F59E0B' };
    }
    const respawnAt = pastDrags[pastDrags.length - 1].sec + 300;
    if (currentSec < respawnAt) {
      return { label: 'DRAGON', alive: false, countdownSec: respawnAt - currentSec, color: '#F59E0B' };
    }
    return { label: 'DRAGON', alive: true, countdownSec: 0, color: '#F59E0B' };
  }

  if (currentSec < 360) {
    return { label: 'GRUBS', alive: false, countdownSec: 360 - currentSec, color: '#A855F7' };
  }
  if (currentSec < 840) {
    const grubsTaken = events.filter((e) => e.type === 'voidgrub' && e.sec <= currentSec).length;
    if (grubsTaken >= 3) {
      return { label: 'HERALD', alive: false, countdownSec: 840 - currentSec, color: '#C084FC' };
    }
    return { label: 'GRUBS', alive: true, countdownSec: 0, color: '#A855F7' };
  }
  if (currentSec < 1200) {
    const heraldTaken = events.some((e) => e.type === 'herald' && e.sec <= currentSec);
    if (heraldTaken) {
      return { label: 'BARON', alive: false, countdownSec: 1200 - currentSec, color: '#E879F9' };
    }
    return { label: 'HERALD', alive: true, countdownSec: 0, color: '#C084FC' };
  }
  const pastBarons = events.filter((e) => e.type === 'baron' && e.sec <= currentSec);
  if (pastBarons.length === 0) {
    return { label: 'BARON', alive: true, countdownSec: 0, color: '#E879F9' };
  }
  const respawnAt = pastBarons[pastBarons.length - 1].sec + 360;
  if (currentSec < respawnAt) {
    return { label: 'BARON', alive: false, countdownSec: respawnAt - currentSec, color: '#E879F9' };
  }
  return { label: 'BARON', alive: true, countdownSec: 0, color: '#E879F9' };
}

function computeLiveCoachCalls(
  replay: MatchReplay,
  currentSec: number,
  goldDiff: number,
  dragonStatus: ReturnType<typeof getObjectiveStatus>,
  topPitStatus: ReturnType<typeof getObjectiveStatus>,
): { phase: string; calls: { level: 'info' | 'warn' | 'action'; text: string }[] } {
  const calls: { level: 'info' | 'warn' | 'action'; text: string }[] = [];
  const min = Math.floor(currentSec / 60);
  const phase =
    min < 14
      ? 'Early Laning & Objective Setup (0–14m)'
      : min < 22
        ? 'Mid-Game Map Transitions (14–22m)'
        : 'Late-Game Baron & Soul Control (22m+)';

  const c9IsBlue = replay.blueTeam.name.includes('Cloud9');
  const c9Diff = c9IsBlue ? goldDiff : -goldDiff;

  if (!dragonStatus.alive && dragonStatus.countdownSec > 0 && dragonStatus.countdownSec <= 65) {
    calls.push({
      level: 'action',
      text: `Dragon spawns in ${formatClock(dragonStatus.countdownSec)} — push Mid wave and clear Bot River wards NOW.`,
    });
  } else if (dragonStatus.alive) {
    calls.push({
      level: 'info',
      text: 'Dragon is LIVE in Bot River — establish flank vision before committing.',
    });
  }

  if (!topPitStatus.alive && topPitStatus.countdownSec > 0 && topPitStatus.countdownSec <= 65) {
    calls.push({
      level: 'action',
      text: `${topPitStatus.label} spawns in ${formatClock(topPitStatus.countdownSec)} — sync Top/Mid wave priority.`,
    });
  } else if (topPitStatus.alive && topPitStatus.label === 'BARON') {
    calls.push({
      level: 'warn',
      text: 'Baron Nashor is LIVE — avoid showing carries Bot without Teleport.',
    });
  }

  if (c9Diff >= 2500) {
    calls.push({
      level: 'action',
      text: `Cloud9 Kia leads by ${formatGoldShort(c9Diff)} — choke enemy jungle vision and force objective fights.`,
    });
  } else if (c9Diff <= -2500) {
    calls.push({
      level: 'warn',
      text: `Cloud9 Kia trails by ${formatGoldShort(c9Diff)} — avoid fair 5v5s; trade cross-map towers or look for side-lane picks.`,
    });
  } else {
    calls.push({
      level: 'info',
      text: `Even economy (${formatGoldShort(c9Diff)}) — next neutral objective sets mid-game tempo.`,
    });
  }

  const recent = replay.events
    .filter((e) => e.sec <= currentSec && currentSec - e.sec <= 60)
    .slice(-1)[0];
  if (recent) {
    if (recent.type === 'voidgrub') {
      calls.push({
        level: 'action',
        text: `${recent.actor} secured Voidgrub — convert siege buff into Top/Mid turret plates immediately.`,
      });
    } else if (recent.type === 'baron') {
      calls.push({
        level: 'action',
        text: `${recent.actor} secured Baron! Reset for items and run 1-3-1 siege lanes.`,
      });
    } else if (recent.type === 'kill') {
      calls.push({
        level: 'info',
        text: `Numbers advantage after ${recent.actor} eliminated ${recent.target} — convert into river vision or tower damage.`,
      });
    }
  }

  return { phase, calls: calls.slice(0, 4) };
}

export function MatchReplayPlayer({ replays }: MatchReplayPlayerProps) {
  const [selectedId, setSelectedId] = useState<string>(replays[0]?.id || '');
  const [currentSec, setCurrentSec] = useState<number>(320);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(15);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');

  const replay = useMemo(
    () => replays.find((r) => r.id === selectedId) || replays[0],
    [replays, selectedId],
  );

  useEffect(() => {
    if (!replay) return;
    const blaber = replay.players.find((p) => p.name.toLowerCase().includes('blaber'));
    setSelectedPlayerIds(blaber ? [blaber.id] : replay.players[0] ? [replay.players[0].id] : []);
    setCurrentSec(Math.min(320, Math.floor(replay.durationSec * 0.18)));
    setPlaying(false);
  }, [replay?.id]);

  useEffect(() => {
    if (!playing || !replay) return;
    let lastTs = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dtSec = (now - lastTs) / 1000;
      lastTs = now;
      setCurrentSec((prev) => {
        const next = prev + dtSec * speed;
        if (next >= replay.durationSec) {
          setPlaying(false);
          return replay.durationSec;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, replay]);

  useEffect(() => {
    if (!replay) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.ctrlKey || event.altKey || event.metaKey ||
        (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)))
      ) return;

      if (event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) setPlaying((prev) => !prev);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const step = event.key === 'ArrowLeft' ? -15 : 15;
        setCurrentSec((prev) => Math.max(0, Math.min(replay.durationSec, prev + step)));
      } else if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        setPlaying(false);
        setCurrentSec(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replay]);

  if (!replay) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
        No replay data loaded. Run <code>pipeline/extract_replays.py</code>.
      </div>
    );
  }

  const togglePlayerPath = (pid: string) => {
    setSelectedPlayerIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid],
    );
  };

  const filteredEvents = replay.events.filter((e) =>
    eventFilter === 'all' ? true : e.type === eventFilter,
  );
  const recentActiveEvents = replay.events.filter(
    (e) => e.sec <= currentSec && currentSec - e.sec <= 16,
  );

  const liveStats = useMemo(() => {
    const b = { kills: 0, drags: 0, grubs: 0, barons: 0, towers: 0 };
    const r = { kills: 0, drags: 0, grubs: 0, barons: 0, towers: 0 };
    for (const ev of replay.events) {
      if (ev.sec > currentSec) break;
      const tgt = ev.side === 'blue' ? b : r;
      if (ev.type === 'kill') tgt.kills += 1;
      else if (ev.type === 'dragon') tgt.drags += 1;
      else if (ev.type === 'voidgrub') tgt.grubs += 1;
      else if (ev.type === 'baron') tgt.barons += 1;
      else if (ev.type === 'tower') tgt.towers += 1;
    }
    return { blue: b, red: r };
  }, [replay.events, currentSec]);

  const dragonStatus = useMemo(
    () => getObjectiveStatus(replay.events, currentSec, 'dragon'),
    [replay.events, currentSec],
  );
  const topPitStatus = useMemo(
    () => getObjectiveStatus(replay.events, currentSec, 'top_pit'),
    [replay.events, currentSec],
  );

  const maxAbsGold = Math.max(3000, ...replay.goldCurve.map((g) => Math.abs(g.diff)));
  const goldW = 540;
  const goldH = 108;
  const midY = goldH / 2;
  const goldCoords = replay.goldCurve.map((pt) => ({
    x: (pt.sec / Math.max(1, replay.durationSec)) * goldW,
    y: midY - (pt.diff / maxAbsGold) * (goldH * 0.42),
    diff: pt.diff,
  }));
  const linePath = goldCoords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    goldCoords.length > 1
      ? `${linePath} L${goldCoords[goldCoords.length - 1].x.toFixed(1)},${midY} L0,${midY} Z`
      : '';

  const currentGoldPoint = replay.goldCurve.reduce(
    (best, pt) => (Math.abs(pt.sec - currentSec) < Math.abs(best.sec - currentSec) ? pt : best),
    replay.goldCurve[0],
  );
  const currentDiff = currentGoldPoint?.diff ?? 0;

  const liveCoach = useMemo(
    () => computeLiveCoachCalls(replay, currentSec, currentDiff, dragonStatus, topPitStatus),
    [replay, currentSec, currentDiff, dragonStatus, topPitStatus],
  );

  const deadNames = new Set(
    replay.events
      .filter((e) => e.type === 'kill' && e.sec <= currentSec && currentSec - e.sec <= 18 && e.target)
      .map((e) => e.target!),
  );

  const bluePlayers = replay.players.filter((p) => p.side === 'blue');
  const redPlayers = replay.players.filter((p) => p.side === 'red');

  const renderPlayerRow = (p: ReplayPlayer) => {
    const isTracked = selectedPlayerIds.includes(p.id);
    const isDead = deadNames.has(p.name);
    return (
      <button
        key={p.id}
        type="button"
        onClick={() => togglePlayerPath(p.id)}
        className={`flex w-full items-center justify-between rounded-xl border px-2 py-1.5 text-left transition ${
          isTracked
            ? p.side === 'blue'
              ? 'border-[#00AEEF] bg-[#00AEEF]/15'
              : 'border-rose-500 bg-rose-500/15'
            : 'border-slate-800/80 bg-[#080E1A] hover:border-slate-700'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <ChampionAvatar name={p.champ} size="sm" banned={isDead} />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">{p.name}</div>
            <div className="truncate text-[10px] text-slate-400">{p.champ}</div>
          </div>
        </div>
        <div className="shrink-0 pl-1 text-right font-mono-num">
          <div className="text-[11px] font-bold text-slate-200">
            {p.kills}/{p.deaths}
          </div>
          <div className={`text-[9px] font-bold uppercase ${isTracked ? 'text-amber-300' : 'text-slate-500'}`}>
            {isTracked ? 'ON' : 'OFF'}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Match Selector & Clean Vector Broadcast Scoreboard (Zero OS Emojis!) */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select past Cloud9 match"
            value={replay.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-[#00AEEF]/40 bg-[#080E1A] px-3.5 py-2 text-xs font-bold text-white focus:border-[#00AEEF] focus:outline-none sm:text-sm"
          >
            {replays.map((r) => (
              <option key={r.id} value={r.id}>
                {r.date} · {r.blueTeam.name} vs {r.redTeam.name} ({formatClock(r.durationSec)})
              </option>
            ))}
          </select>
          <span className="rounded-lg bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300">
            Winner:{' '}
            <strong className={replay.winnerSide === 'blue' ? 'text-[#00AEEF]' : 'text-rose-400'}>
              {replay.winnerSide === 'blue' ? replay.blueTeam.name : replay.redTeam.name}
            </strong>
          </span>
        </div>

        {/* Sleek Vector Scoreboard */}
        <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-[#080E1A] px-4 py-2 font-mono-num text-xs">
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-[#00AEEF]">{replay.blueTeam.name.split(' ')[0]}</span>
            <span className="text-base font-black text-white">{liveStats.blue.kills}</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300" title="Dragons">
              <Flame className="h-3.5 w-3.5" />
              {liveStats.blue.drags}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-purple-300" title="Voidgrubs">
              <Sparkles className="h-3.5 w-3.5" />
              {liveStats.blue.grubs}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-fuchsia-300" title="Barons">
              <Crown className="h-3.5 w-3.5" />
              {liveStats.blue.barons}
            </span>
          </div>
          <span className="text-[10px] font-bold text-slate-600">VS</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-fuchsia-300" title="Barons">
              <Crown className="h-3.5 w-3.5" />
              {liveStats.red.barons}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-purple-300" title="Voidgrubs">
              <Sparkles className="h-3.5 w-3.5" />
              {liveStats.red.grubs}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300" title="Dragons">
              <Flame className="h-3.5 w-3.5" />
              {liveStats.red.drags}
            </span>
            <span className="text-base font-black text-white">{liveStats.red.kills}</span>
            <span className="font-bold text-rose-400">{replay.redTeam.name.split(' ')[0]}</span>
          </div>
        </div>
      </div>

      {/* Main 12-Col Layout: 2 (Players) + 6 (Large 540px Map & Gold) + 4 (Live Coach & Events) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 2 Cols: Compact Player Path Toggles */}
        <div className="space-y-3 lg:col-span-2">
          <div className="glass-card rounded-2xl border-[#00AEEF]/30 p-3">
            <div className="mb-2 font-display text-[11px] font-bold text-[#00AEEF] uppercase">
              {replay.blueTeam.name}
            </div>
            <div className="space-y-1.5">{bluePlayers.map(renderPlayerRow)}</div>
          </div>

          <div className="glass-card rounded-2xl border-rose-500/30 p-3">
            <div className="mb-2 font-display text-[11px] font-bold text-rose-400 uppercase">
              {replay.redTeam.name}
            </div>
            <div className="space-y-1.5">{redPlayers.map(renderPlayerRow)}</div>
          </div>
        </div>

        {/* Center 6 Cols: Large 540px Color-Graded Broadcast Rift Map + Scrubber + Gold Chart */}
        <div className="space-y-4 lg:col-span-6">
          <div className="glass-card flex flex-col items-center rounded-2xl p-4">
            <div className="relative w-full max-w-[540px] overflow-hidden rounded-2xl border border-slate-700/70 bg-[#060B15] p-1.5 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.9)]">
              <svg
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                className="h-auto w-full rounded-xl bg-[#070D19]"
              >
                <defs>
                  {/* Color-grade Data Dragon minimap into sleek obsidian-blue broadcast radar */}
                  <filter id="tacticalRiftGrade">
                    <feColorMatrix
                      type="matrix"
                      values="0.22 0.08 0.05 0 0.03
                              0.12 0.28 0.25 0 0.05
                              0.10 0.32 0.65 0 0.09
                              0    0    0    1 0"
                    />
                  </filter>
                  <filter id="trailGlow">
                    <feGaussianBlur stdDeviation="2.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  {replay.players.map((p) => (
                    <clipPath key={`clip-${p.id}`} id={`clip-${p.id}`}>
                      <circle cx={0} cy={0} r={14} />
                    </clipPath>
                  ))}
                </defs>

                {/* Broadcast-Graded Summoner's Rift */}
                <image
                  href={getSummonersRiftMapUrl()}
                  x={0}
                  y={0}
                  width={SVG_SIZE}
                  height={SVG_SIZE}
                  preserveAspectRatio="xMidYMid slice"
                  filter="url(#tacticalRiftGrade)"
                />

                {/* Top Pit Monster Badge (Grubs / Herald / Baron + Live Respawn Timer) */}
                <g transform={`translate(${SVG_SIZE * 0.335}, ${SVG_SIZE * 0.295})`}>
                  <rect
                    x={-30}
                    y={-12}
                    width={60}
                    height={24}
                    rx={12}
                    fill="rgba(6,10,18,0.92)"
                    stroke={topPitStatus.color}
                    strokeWidth={topPitStatus.alive ? 1.8 : 1.2}
                    strokeDasharray={topPitStatus.alive ? undefined : '3 2'}
                  />
                  <text
                    y={3.5}
                    textAnchor="middle"
                    fill={topPitStatus.alive ? '#FFFFFF' : topPitStatus.color}
                    fontSize="9"
                    fontWeight="800"
                  >
                    {topPitStatus.alive
                      ? `${topPitStatus.label} LIVE`
                      : formatClock(topPitStatus.countdownSec)}
                  </text>
                </g>

                {/* Bot Pit Dragon Badge */}
                <g transform={`translate(${SVG_SIZE * 0.665}, ${SVG_SIZE * 0.705})`}>
                  <rect
                    x={-32}
                    y={-12}
                    width={64}
                    height={24}
                    rx={12}
                    fill="rgba(6,10,18,0.92)"
                    stroke={dragonStatus.color}
                    strokeWidth={dragonStatus.alive ? 1.8 : 1.2}
                    strokeDasharray={dragonStatus.alive ? undefined : '3 2'}
                  />
                  <text
                    y={3.5}
                    textAnchor="middle"
                    fill={dragonStatus.alive ? '#FFFFFF' : dragonStatus.color}
                    fontSize="9"
                    fontWeight="800"
                  >
                    {dragonStatus.alive
                      ? 'DRK LIVE'
                      : formatClock(dragonStatus.countdownSec)}
                  </text>
                </g>

                {/* Smooth Fading Comet Trails (Breaks cleanly on Recall / Teleport!) */}
                {replay.players
                  .filter((p) => selectedPlayerIds.includes(p.id))
                  .map((p) => {
                    const minSec = Math.max(0, currentSec - TRAIL_WINDOW_SEC);
                    const samples: { raw: { x: number; y: number }; sx: number; sy: number; age: number }[] = [];
                    const step = 4;
                    for (let t = minSec; t <= currentSec; t += step) {
                      const raw = interpolatePos(p.track, t);
                      const { sx, sy } = toSvg(raw.x, raw.y);
                      samples.push({ raw, sx, sy, age: (t - minSec) / Math.max(1, currentSec - minSec) });
                    }
                    const curRaw = interpolatePos(p.track, currentSec);
                    const curSvg = toSvg(curRaw.x, curRaw.y);
                    samples.push({ raw: curRaw, sx: curSvg.sx, sy: curSvg.sy, age: 1 });

                    const trailColor = p.side === 'blue' ? '#38BDF8' : '#FB7185';
                    return (
                      <g key={`comet-${p.id}`} filter="url(#trailGlow)">
                        {samples.slice(1).map((pt, idx) => {
                          const prev = samples[idx];
                          // Skip segment if player recalled/teleported!
                          if (distUnits(prev.raw, pt.raw) > MAX_STEP_JUMP_UNITS) return null;
                          const fade = Math.pow(pt.age, 1.8);
                          return (
                            <line
                              key={idx}
                              x1={prev.sx}
                              y1={prev.sy}
                              x2={pt.sx}
                              y2={pt.sy}
                              stroke={trailColor}
                              strokeWidth={1.2 + fade * 4.2}
                              strokeOpacity={fade * 0.85}
                              strokeLinecap="round"
                            />
                          );
                        })}
                      </g>
                    );
                  })}

                {/* Active Event Pulse Rings */}
                {recentActiveEvents.map((ev, i) => {
                  const { sx, sy } = toSvg(ev.x, ev.y);
                  return (
                    <circle
                      key={`ev-${ev.sec}-${i}`}
                      cx={sx}
                      cy={sy}
                      r={22}
                      fill={eventColor(ev.type)}
                      fillOpacity="0.22"
                      stroke={eventColor(ev.type)}
                      strokeWidth="2"
                    />
                  );
                })}

                {/* 10 Live Champion Portrait Tokens (with anti-overlap spiral offset at fountain/clusters) */}
                {(() => {
                  const placed: { sx: number; sy: number }[] = [];
                  return replay.players.map((p) => {
                    const pos = interpolatePos(p.track, currentSec);
                    let { sx, sy } = toSvg(pos.x, pos.y);
                    // Nudge overlapping tokens (e.g. multiple players at fountain) cleanly apart
                    const overlapCount = placed.filter((q) => Math.hypot(q.sx - sx, q.sy - sy) < 20).length;
                    if (overlapCount > 0) {
                      const angle = overlapCount * 1.45;
                      const radius = 14 + overlapCount * 4;
                      sx = Math.max(18, Math.min(SVG_SIZE - 18, sx + Math.cos(angle) * radius));
                      sy = Math.max(18, Math.min(SVG_SIZE - 18, sy + Math.sin(angle) * radius));
                    }
                    placed.push({ sx, sy });
                    const isTracked = selectedPlayerIds.includes(p.id);
                    const isDead = deadNames.has(p.name);
                    const ring = p.side === 'blue' ? '#00AEEF' : '#F43F5E';
                    return (
                      <g
                        key={p.id}
                        transform={`translate(${sx}, ${sy})`}
                        onClick={() => togglePlayerPath(p.id)}
                        className="cursor-pointer"
                      >
                        {isTracked && (
                          <circle r={19} fill="none" stroke="#FBBF24" strokeWidth="2.2" strokeDasharray="4 2" />
                        )}
                        <circle r={15.5} fill="#070B12" stroke={ring} strokeWidth="2.5" />
                        <image
                          href={getChampionIconUrl(p.champ)}
                          x={-14}
                          y={-14}
                          width={28}
                          height={28}
                          clipPath={`url(#clip-${p.id})`}
                          opacity={isDead ? 0.35 : 1}
                        />
                        {isDead && (
                          <g stroke="#F43F5E" strokeWidth="2.8" strokeLinecap="round">
                            <line x1={-6} y1={-6} x2={6} y2={6} />
                            <line x1={6} y1={-6} x2={-6} y2={6} />
                          </g>
                        )}
                        <title>{`${p.name} (${p.champ}) — Click to toggle path trail`}</title>
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>

            {/* Playback Controls & Timeline Scrubber */}
            <div className="mt-4 w-full max-w-[540px] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-300"
                  >
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setCurrentSec(0);
                    }}
                    className="rounded-xl border border-slate-700 bg-[#080E1A] p-2 text-slate-300 hover:text-white"
                    title="Restart from 00:00"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <div className="flex rounded-xl border border-slate-700/80 bg-[#080E1A] p-0.5 font-mono-num text-[11px] font-bold">
                    {[
                      [5, '5x'],
                      [15, '15x'],
                      [30, '30x'],
                      [60, '60x'],
                    ].map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSpeed(Number(val))}
                        className={`rounded-lg px-2 py-1 ${
                          speed === val ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="shrink-0 whitespace-nowrap font-mono-num text-xs font-bold text-white">
                  {formatClock(currentSec)}{' '}
                  <span className="text-slate-500">/ {formatClock(replay.durationSec)}</span>
                </div>
              </div>

              <div className="relative pt-1 pb-1">
                <input
                  type="range"
                  min={0}
                  max={replay.durationSec}
                  value={Math.floor(currentSec)}
                  onChange={(e) => {
                    setPlaying(false);
                    setCurrentSec(Number(e.target.value));
                  }}
                  aria-label="Match timeline scrubber"
                  className="h-2 w-full cursor-pointer accent-[#00AEEF]"
                />
                <div className="pointer-events-none relative h-2.5 w-full">
                  {replay.events
                    .filter((e) => e.type !== 'tower')
                    .map((ev, idx) => (
                      <span
                        key={idx}
                        style={{
                          left: `${Math.min(100, (ev.sec / Math.max(1, replay.durationSec)) * 100)}%`,
                          backgroundColor: eventColor(ev.type),
                        }}
                        className="absolute top-0.5 h-2 w-1 -translate-x-1/2 rounded-full opacity-85"
                      />
                    ))}
                </div>
              </div>
              <div className="mt-1 inline-flex rounded-full border border-slate-700/80 bg-[#080E1A] px-3 py-1 text-[10px] text-slate-400">
                Space: play/pause · ←/→: ±15s · R: reset
              </div>
            </div>
          </div>

          {/* Dual-Color Filled Gold Difference Chart */}
          <div className="glass-card rounded-2xl p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                <TrendingUp className="h-3.5 w-3.5 text-[#00AEEF]" />
                Gold Advantage (Click to jump)
              </div>
              <span
                className={`shrink-0 whitespace-nowrap font-mono-num text-xs font-bold ${
                  currentDiff >= 0 ? 'text-[#00AEEF]' : 'text-rose-400'
                }`}
              >
                {currentDiff >= 0 ? replay.blueTeam.name : replay.redTeam.name} {formatGoldShort(Math.abs(currentDiff))}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${goldW} ${goldH}`}
              className="h-28 w-full cursor-pointer rounded-xl bg-[#080E1A]"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setPlaying(false);
                setCurrentSec(Math.floor(ratio * replay.durationSec));
              }}
            >
              <defs>
                <clipPath id="goldAbove">
                  <rect x={0} y={0} width={goldW} height={midY} />
                </clipPath>
                <clipPath id="goldBelow">
                  <rect x={0} y={midY} width={goldW} height={midY} />
                </clipPath>
              </defs>
              {areaPath && <path d={areaPath} fill="rgba(0,174,239,0.28)" clipPath="url(#goldAbove)" />}
              {areaPath && <path d={areaPath} fill="rgba(244,63,94,0.28)" clipPath="url(#goldBelow)" />}
              <line x1={0} y1={midY} x2={goldW} y2={midY} stroke="rgba(148,163,184,0.3)" strokeDasharray="4 4" />
              {linePath && <path d={linePath} fill="none" stroke="#E2E8F0" strokeWidth="2" />}
              <line
                x1={(currentSec / Math.max(1, replay.durationSec)) * goldW}
                y1={0}
                x2={(currentSec / Math.max(1, replay.durationSec)) * goldW}
                y2={goldH}
                stroke="#FBBF24"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>

        {/* Right 4 Cols: LIVE Dynamic Coach Recommendations + Jump-to-Event Feed */}
        <div className="space-y-4 lg:col-span-4">
          <div className="glass-card rounded-2xl border-amber-400/25 p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wide text-white uppercase">
                <Radio className="h-4 w-4 text-emerald-400" />
                Live Coach Calls @ {formatClock(currentSec)}
              </h3>
              <span className="rounded-md bg-[#00AEEF]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#00AEEF]">
                LIVE
              </span>
            </div>
            <div className="mt-1 text-[11px] font-semibold text-slate-400">{liveCoach.phase}</div>

            <div className="mt-3 space-y-2 text-xs">
              {liveCoach.calls.map((c, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 ${
                    c.level === 'action'
                      ? 'border-[#00AEEF]/35 bg-[#00AEEF]/10 text-sky-100'
                      : c.level === 'warn'
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-100'
                        : 'border-slate-800 bg-[#080E1A] text-slate-200'
                  }`}
                >
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{c.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold tracking-wide text-white uppercase">
                Jump to Key Moments
              </h3>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'All'],
                    ['kill', 'Kills'],
                    ['dragon', 'Dragons'],
                    ['voidgrub', 'Grubs'],
                    ['baron', 'Baron'],
                    ['tower', 'Towers'],
                  ] as [EventFilter, string][]
                ).map(([f, lbl]) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setEventFilter(f)}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                      eventFilter === f ? 'bg-[#00AEEF] text-slate-950' : 'bg-[#080E1A] text-slate-400 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[320px] space-y-1.5 overflow-y-auto pr-1">
              {filteredEvents.map((ev, idx) => {
                const isNear = Math.abs(ev.sec - currentSec) <= 15;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setCurrentSec(ev.sec);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isNear
                        ? 'border-amber-400/60 bg-amber-500/15'
                        : 'border-slate-800/80 bg-[#080E1A] hover:border-[#00AEEF]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate pr-2">
                      {ev.type === 'kill' && <Skull className="h-3.5 w-3.5 shrink-0 text-rose-400" />}
                      {ev.type === 'dragon' && <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                      {ev.type === 'voidgrub' && <Sparkles className="h-3.5 w-3.5 shrink-0 text-purple-400" />}
                      {ev.type === 'herald' && <Sparkles className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />}
                      {ev.type === 'baron' && <Crown className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />}
                      {ev.type === 'tower' && <Castle className="h-3.5 w-3.5 shrink-0 text-sky-400" />}
                      <span className="truncate font-medium text-slate-200">{ev.label}</span>
                    </div>
                    <span className="shrink-0 font-mono-num text-[11px] font-bold text-[#00AEEF]">
                      {formatClock(ev.sec)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
