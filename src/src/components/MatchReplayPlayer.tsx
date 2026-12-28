import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  RotateCcw,
  Skull,
  Flame,
  Crown,
  Castle,
  TrendingUp,
  Radio,
  Swords,
  X,
} from 'lucide-react';
import type { DragonElement, MatchReplay, ReplayEvent, ReplayPlayer } from '../types/warroom';
import { ChampionAvatar } from './ChampionAvatar';
import { MonsterPitEmblem, RoleIcon } from './MonsterIcons';
import { LiquidCompareBar } from './LiquidCharts';
import {
  LOL_ICONS,
  SR_TURRETS,
  getChampionIconUrl,
  getSummonersRiftMapUrl,
  resolveItemIconUrl,
  useItemIconMap,
} from '../utils/ddragon';

interface MatchReplayPlayerProps {
  replays: MatchReplay[];
}

type EventFilter = 'all' | 'kill' | 'dragon' | 'voidgrub' | 'baron' | 'tower';
type ChartMetric = 'gold' | 'cs' | 'xp' | 'dmg';
type StandardRole = 'Top' | 'Jgl' | 'Mid' | 'Bot' | 'Sup';
type ChartScope = 'team' | StandardRole;

interface LivePlayerSnapshot {
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  csMin: number;
  gold: number;
  dmg: number;
  xp: number;
  vision: number;
  kp: number;
  dmgPct: number;
}

const MAP_MAX = 14870;
const SVG_SIZE = 520;
const TRAIL_WINDOW_SEC = 50;
const MAX_STEP_JUMP_UNITS = 2800;
const ROLES: StandardRole[] = ['Top', 'Jgl', 'Mid', 'Bot', 'Sup'];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

function formatDiff(metric: ChartMetric, val: number): string {
  const sign = val >= 0 ? '+' : '-';
  const abs = Math.abs(val);
  if (metric === 'cs') return `${sign}${Math.round(abs)} CS`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${Math.round(abs)}`;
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
  if (Math.hypot(x1 - x0, y1 - y0) > MAX_STEP_JUMP_UNITS) {
    return sec - t0 < t1 - sec ? { x: x0, y: y0 } : { x: x1, y: y1 };
  }
  const span = Math.max(1, t1 - t0);
  const alpha = Math.max(0, Math.min(1, (sec - t0) / span));
  return { x: x0 + (x1 - x0) * alpha, y: y0 + (y1 - y0) * alpha };
}

/** Sample & smoothly interpolate a player's live stats at currentSec */
function samplePlayerAt(player: ReplayPlayer, sec: number): Omit<LivePlayerSnapshot, 'kp' | 'dmgPct'> {
  const tr = player.statsTrack;
  const mins = Math.max(1, sec / 60);
  if (!tr || tr.length === 0) {
    return {
      kills: player.kills,
      deaths: player.deaths,
      assists: player.assists ?? 0,
      cs: player.cs ?? 0,
      csMin: player.csMin ?? 0,
      gold: player.gold ?? 0,
      dmg: player.dmg ?? 0,
      xp: player.xp ?? 0,
      vision: Math.round(player.visionScore ?? 0),
    };
  }
  if (sec <= tr[0][0]) {
    const [, k, d, a, cs, g, dmg, xp, vis] = tr[0];
    return { kills: k, deaths: d, assists: a, cs, csMin: Number((cs / mins).toFixed(1)), gold: g, dmg, xp, vision: vis };
  }
  const last = tr[tr.length - 1];
  if (sec >= last[0]) {
    const [, k, d, a, cs, g, dmg, xp, vis] = last;
    return { kills: k, deaths: d, assists: a, cs, csMin: Number((cs / mins).toFixed(1)), gold: g, dmg, xp, vision: vis };
  }
  let lo = 0;
  let hi = tr.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (tr[mid][0] <= sec) lo = mid;
    else hi = mid;
  }
  const a0 = tr[lo];
  const a1 = tr[hi];
  const alpha = Math.max(0, Math.min(1, (sec - a0[0]) / Math.max(1, a1[0] - a0[0])));
  const lerp = (i: number) => Math.round(a0[i] + (a1[i] - a0[i]) * alpha);
  const cs = lerp(4);
  return {
    kills: a0[1],
    deaths: a0[2],
    assists: a0[3],
    cs,
    csMin: Number((cs / mins).toFixed(1)),
    gold: lerp(5),
    dmg: lerp(6),
    xp: lerp(7),
    vision: lerp(8),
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
    case 'kill': return '#F43F5E';
    case 'dragon': return '#F59E0B';
    case 'voidgrub': return '#A855F7';
    case 'herald': return '#C084FC';
    case 'baron': return '#E879F9';
    case 'tower': return '#38BDF8';
  }
}

function getObjectiveStatus(
  events: ReplayEvent[],
  currentSec: number,
  kind: 'dragon' | 'top_pit',
): {
  kind: 'GRUBS' | 'HERALD' | 'BARON' | 'DRAGON';
  dragonType?: DragonElement;
  alive: boolean;
  countdownSec: number;
} {
  if (kind === 'dragon') {
    const allDrags = events.filter((e) => e.type === 'dragon');
    const pastDrags = allDrags.filter((e) => e.sec <= currentSec);
    const nextDrag = allDrags.find((e) => e.sec > currentSec);
    const activeElement: DragonElement =
      nextDrag?.dragonType || pastDrags[pastDrags.length - 1]?.dragonType || 'generic';

    if (currentSec < 300) {
      return { kind: 'DRAGON', dragonType: activeElement, alive: false, countdownSec: 300 - currentSec };
    }
    if (pastDrags.length === 0) {
      return { kind: 'DRAGON', dragonType: activeElement, alive: true, countdownSec: 0 };
    }
    const respawnAt = pastDrags[pastDrags.length - 1].sec + 300;
    if (currentSec < respawnAt) {
      return { kind: 'DRAGON', dragonType: activeElement, alive: false, countdownSec: respawnAt - currentSec };
    }
    return { kind: 'DRAGON', dragonType: activeElement, alive: true, countdownSec: 0 };
  }
  if (currentSec < 360) return { kind: 'GRUBS', alive: false, countdownSec: 360 - currentSec };
  if (currentSec < 840) {
    const grubsTaken = events.filter((e) => e.type === 'voidgrub' && e.sec <= currentSec).length;
    if (grubsTaken >= 3) return { kind: 'HERALD', alive: false, countdownSec: 840 - currentSec };
    return { kind: 'GRUBS', alive: true, countdownSec: 0 };
  }
  if (currentSec < 1200) {
    const heraldTaken = events.some((e) => e.type === 'herald' && e.sec <= currentSec);
    if (heraldTaken) return { kind: 'BARON', alive: false, countdownSec: 1200 - currentSec };
    return { kind: 'HERALD', alive: true, countdownSec: 0 };
  }
  const pastBarons = events.filter((e) => e.type === 'baron' && e.sec <= currentSec);
  if (pastBarons.length === 0) return { kind: 'BARON', alive: true, countdownSec: 0 };
  const respawnAt = pastBarons[pastBarons.length - 1].sec + 360;
  if (currentSec < respawnAt) return { kind: 'BARON', alive: false, countdownSec: respawnAt - currentSec };
  return { kind: 'BARON', alive: true, countdownSec: 0 };
}

function computeLiveCoachCalls(
  replay: MatchReplay,
  currentSec: number,
  goldDiff: number,
  dragonStatus: ReturnType<typeof getObjectiveStatus>,
  topPitStatus: ReturnType<typeof getObjectiveStatus>,
): { level: 'info' | 'warn' | 'action'; text: string }[] {
  const calls: { level: 'info' | 'warn' | 'action'; text: string }[] = [];
  const c9IsBlue = replay.blueTeam.name.includes('Cloud9');
  const c9Diff = c9IsBlue ? goldDiff : -goldDiff;

  if (!dragonStatus.alive && dragonStatus.countdownSec > 0 && dragonStatus.countdownSec <= 65) {
    calls.push({ level: 'action', text: `Dragon in ${formatClock(dragonStatus.countdownSec)} — push Mid & sweep Bot River.` });
  } else if (dragonStatus.alive) {
    calls.push({ level: 'info', text: 'Dragon LIVE — establish flank vision before starting.' });
  }

  if (!topPitStatus.alive && topPitStatus.countdownSec > 0 && topPitStatus.countdownSec <= 65) {
    calls.push({ level: 'action', text: `${topPitStatus.kind} in ${formatClock(topPitStatus.countdownSec)} — sync Top/Mid wave prio.` });
  } else if (topPitStatus.alive && topPitStatus.kind === 'BARON') {
    calls.push({ level: 'warn', text: 'Baron LIVE — keep carries near Top River or hold TP.' });
  }

  if (c9Diff >= 2500) {
    calls.push({ level: 'action', text: `C9 leads ${formatDiff('gold', c9Diff)} — choke jungle vision & force fights.` });
  } else if (c9Diff <= -2500) {
    calls.push({ level: 'warn', text: `C9 trails ${formatDiff('gold', c9Diff)} — trade cross-map towers, avoid fair 5v5s.` });
  }

  const recent = replay.events.filter((e) => e.sec <= currentSec && currentSec - e.sec <= 60).slice(-1)[0];
  if (recent) {
    calls.push({ level: 'info', text: `${formatClock(recent.sec)} · ${recent.label}` });
  }
  return calls.slice(0, 3);
}

function estimateLevelFromXp(xp: number): number {
  const thresholds = [0, 280, 660, 1140, 1720, 2400, 3180, 4060, 5040, 6120, 7300, 8580, 9960, 11440, 13020, 14700, 16480, 18360];
  let lvl = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) lvl = i + 1;
    else break;
  }
  return lvl;
}

const METRIC_INDEX: Record<ChartMetric, number> = { gold: 5, cs: 4, xp: 7, dmg: 6 };
const TEAM_CURVE_KEY: Record<ChartMetric, 'diff' | 'csDiff' | 'xpDiff' | 'dmgDiff'> = {
  gold: 'diff',
  cs: 'csDiff',
  xp: 'xpDiff',
  dmg: 'dmgDiff',
};

export function MatchReplayPlayer({ replays }: MatchReplayPlayerProps) {
  const [selectedId, setSelectedId] = useState<string>(replays[0]?.id || '');
  const [currentSec, setCurrentSec] = useState<number>(360);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(15);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('gold');
  const [chartScope, setChartScope] = useState<ChartScope>('team');
  const itemIconMap = useItemIconMap();

  const replay = useMemo(
    () => replays.find((r) => r.id === selectedId) || replays[0],
    [replays, selectedId],
  );

  useEffect(() => {
    if (!replay) return;
    const blaber = replay.players.find((p) => p.name.toLowerCase().includes('blaber'));
    setSelectedPlayerIds(blaber ? [blaber.id] : replay.players[0] ? [replay.players[0].id] : []);
    setCurrentSec(Math.min(360, Math.floor(replay.durationSec * 0.2)));
    setPlaying(false);
    setChartScope('team');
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
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setCurrentSec((prev) => Math.max(0, prev - 15));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setCurrentSec((prev) => Math.min(replay.durationSec, prev + 15));
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setPlaying(false);
        setCurrentSec(0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [replay]);

  if (!replay) {
    return (
      <div className="glass-card rounded-2xl p-6 text-center text-sm text-slate-400">
        No replay data loaded.
      </div>
    );
  }

  const bluePlayers = replay.players.filter((p) => p.side === 'blue');
  const redPlayers = replay.players.filter((p) => p.side === 'red');

  // LIVE second-by-second player snapshots for all 10 players!
  const liveMap = useMemo(() => {
    const raw = new Map<string, Omit<LivePlayerSnapshot, 'kp' | 'dmgPct'>>();
    let bKills = 0, rKills = 0, bDmg = 0, rDmg = 0;
    for (const p of replay.players) {
      const s = samplePlayerAt(p, currentSec);
      raw.set(p.id, s);
      if (p.side === 'blue') { bKills += s.kills; bDmg += s.dmg; }
      else { rKills += s.kills; rDmg += s.dmg; }
    }
    const out = new Map<string, LivePlayerSnapshot>();
    for (const p of replay.players) {
      const s = raw.get(p.id)!;
      const teamKills = p.side === 'blue' ? bKills : rKills;
      const teamDmg = p.side === 'blue' ? bDmg : rDmg;
      out.set(p.id, {
        ...s,
        kp: teamKills > 0 ? Math.round(((s.kills + s.assists) / teamKills) * 100) : 0,
        dmgPct: teamDmg > 0 ? Math.round((s.dmg / teamDmg) * 100) : 0,
      });
    }
    return out;
  }, [replay.players, currentSec]);

  const liveObj = useMemo(() => {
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

  const blueTotalGold = bluePlayers.reduce((a, p) => a + (liveMap.get(p.id)?.gold ?? 0), 0);
  const redTotalGold = redPlayers.reduce((a, p) => a + (liveMap.get(p.id)?.gold ?? 0), 0);
  const liveGoldDiff = blueTotalGold - redTotalGold;

  const dragonStatus = useMemo(() => getObjectiveStatus(replay.events, currentSec, 'dragon'), [replay.events, currentSec]);
  const topPitStatus = useMemo(() => getObjectiveStatus(replay.events, currentSec, 'top_pit'), [replay.events, currentSec]);
  const liveCoachCalls = useMemo(
    () => computeLiveCoachCalls(replay, currentSec, liveGoldDiff, dragonStatus, topPitStatus),
    [replay, currentSec, liveGoldDiff, dragonStatus, topPitStatus],
  );

  // Active 1v1 Role players (when chartScope !== 'team')
  const roleIdx = chartScope === 'team' ? -1 : ROLES.indexOf(chartScope);
  const p1v1Blue = roleIdx >= 0 ? bluePlayers[roleIdx] : null;
  const p1v1Red = roleIdx >= 0 ? redPlayers[roleIdx] : null;

  // Chart geometry (supports BOTH Team Diff mode AND 1v1 Dual-Player Comparison mode!)
  const chartW = 540;
  const chartH = 128;
  const midY = chartH / 2;

  const chartData = useMemo(() => {
    const dur = Math.max(1, replay.durationSec);
    if (chartScope === 'team') {
      const key = TEAM_CURVE_KEY[chartMetric];
      const vals = replay.goldCurve.map((pt) => Number(pt[key] ?? 0));
      const maxAbs = Math.max(chartMetric === 'cs' ? 30 : 2500, ...vals.map((v) => Math.abs(v)));
      const coords = replay.goldCurve.map((pt, i) => ({
        x: (pt.sec / dur) * chartW,
        y: midY - (vals[i] / maxAbs) * (chartH * 0.42),
      }));
      const path = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
      const area = coords.length > 1 ? `${path} L${coords[coords.length - 1].x.toFixed(1)},${midY} L0,${midY} Z` : '';
      const curPt = replay.goldCurve.reduce(
        (best, pt) => (Math.abs(pt.sec - currentSec) < Math.abs(best.sec - currentSec) ? pt : best),
        replay.goldCurve[0],
      );
      return {
        mode: 'team' as const,
        path,
        area,
        maxAbs,
        curDiff: chartMetric === 'gold' ? liveGoldDiff : Number(curPt?.[key] ?? 0),
      };
    }

    // 1v1 Player-vs-Player dual lines
    const mIdx = METRIC_INDEX[chartMetric];
    const bTr = p1v1Blue?.statsTrack || [];
    const rTr = p1v1Red?.statsTrack || [];
    const maxVal = Math.max(
      chartMetric === 'cs' ? 50 : 2000,
      ...bTr.map((row) => row[mIdx]),
      ...rTr.map((row) => row[mIdx]),
    );
    const toPath = (tr: number[][]) =>
      tr
        .map((row, i) => {
          const x = (row[0] / dur) * chartW;
          const y = chartH - 12 - (row[mIdx] / maxVal) * (chartH - 24);
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    const bLive = p1v1Blue ? liveMap.get(p1v1Blue.id)?.[chartMetric] ?? 0 : 0;
    const rLive = p1v1Red ? liveMap.get(p1v1Red.id)?.[chartMetric] ?? 0 : 0;

    return {
      mode: '1v1' as const,
      bluePath: toPath(bTr),
      redPath: toPath(rTr),
      maxVal,
      bLive,
      rLive,
      curDiff: bLive - rLive,
    };
  }, [chartScope, chartMetric, replay, currentSec, liveGoldDiff, p1v1Blue, p1v1Red, liveMap]);

  const togglePlayerPath = (pid: string) => {
    setSelectedPlayerIds((prev) => (prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]));
  };

  const selectRoleMatchup = (role: StandardRole, bp?: ReplayPlayer, rp?: ReplayPlayer) => {
    setChartScope((prev) => (prev === role ? 'team' : role));
    if (bp && rp) {
      setSelectedPlayerIds([bp.id, rp.id]);
    }
  };

  const filteredEvents = replay.events.filter((e) => (eventFilter === 'all' ? true : e.type === eventFilter));
  const recentActiveEvents = replay.events.filter((e) => e.sec <= currentSec && currentSec - e.sec <= 14);
  const latestBannerEvent = replay.events
    .filter((e) => e.sec <= currentSec && currentSec - e.sec <= 12)
    .slice(-1)[0];
  const deadNames = new Set(
    replay.events
      .filter((e) => e.type === 'kill' && e.sec <= currentSec && currentSec - e.sec <= 18 && e.target)
      .map((e) => e.target!),
  );

  // Map each tower destruction event to its nearest enemy turret on Summoner's Rift
  const turretDestroyedAt = useMemo(() => {
    const destroyed = new Map<string, number>();
    const towerEvents = replay.events.filter((e) => e.type === 'tower');
    for (const ev of towerEvents) {
      // Actor's side destroyed the OPPOSITE side's turret
      const victimSide = ev.side === 'blue' ? 'red' : 'blue';
      const candidates = SR_TURRETS.filter((t) => t.side === victimSide && !destroyed.has(t.id));
      if (candidates.length === 0) continue;
      let best = candidates[0];
      let bestDist = Infinity;
      for (const t of candidates) {
        const d = Math.hypot(t.x - ev.x, t.y - ev.y);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      destroyed.set(best.id, ev.sec);
    }
    return destroyed;
  }, [replay.events]);

  // De-overlap players stacked in fountain
  const rawPositions = replay.players.map((p) => {
    const pos = interpolatePos(p.track, currentSec);
    return { player: p, ...toSvg(pos.x, pos.y) };
  });
  const displayPosMap = new Map<string, { sx: number; sy: number }>();
  const placed: { sx: number; sy: number }[] = [];
  for (const item of rawPositions) {
    let sx = item.sx;
    let sy = item.sy;
    let attempt = 0;
    while (placed.some((q) => Math.hypot(q.sx - sx, q.sy - sy) < 22) && attempt < 8) {
      attempt += 1;
      const angle = (attempt * 60 * Math.PI) / 180;
      sx = Math.max(20, Math.min(SVG_SIZE - 20, item.sx + Math.cos(angle) * 20));
      sy = Math.max(20, Math.min(SVG_SIZE - 20, item.sy + Math.sin(angle) * 20));
    }
    placed.push({ sx, sy });
    displayPosMap.set(item.player.id, { sx, sy });
  }

  return (
    <div className="space-y-4">
      {/* Compact Broadcast Control Bar (Match Selector + Scoreboard + Scrubber in 1 sleek bar) */}
      <div className="glass-card rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={replay.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-1.5 text-xs font-bold text-white focus:border-[#00AEEF] focus:outline-none"
            >
              {replays.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.date} · {r.blueTeam.name} vs {r.redTeam.name} ({formatClock(r.durationSec)})
                </option>
              ))}
            </select>

            {/* Compact Live Scoreboard with Official Riot HUD Icons */}
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#080E1A] px-3 py-1 font-mono-num text-xs">
              <span className="font-bold text-[#00AEEF]">{replay.blueTeam.name.split(' ')[0]}</span>
              <span className="text-sm font-black text-white">{liveObj.blue.kills}</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-300" title="Dragons">
                <img src={LOL_ICONS.dragonHud} alt="Drk" className="h-3.5 w-3.5" />
                {liveObj.blue.drags}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[10px] text-purple-300" title="Voidgrubs">
                <img src={LOL_ICONS.grub} alt="Grub" className="h-3.5 w-3.5" />
                {liveObj.blue.grubs}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-300" title="Towers">
                <img src={LOL_ICONS.towerBlue} alt="Twr" className="h-3.5 w-3.5" />
                {liveObj.blue.towers}
              </span>
              <span className="text-[10px] font-bold text-slate-600">VS</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] text-rose-300" title="Towers">
                <img src={LOL_ICONS.towerRed} alt="Twr" className="h-3.5 w-3.5" />
                {liveObj.red.towers}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[10px] text-purple-300" title="Voidgrubs">
                <img src={LOL_ICONS.grub} alt="Grub" className="h-3.5 w-3.5" />
                {liveObj.red.grubs}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-300" title="Dragons">
                <img src={LOL_ICONS.dragonHud} alt="Drk" className="h-3.5 w-3.5" />
                {liveObj.red.drags}
              </span>
              <span className="text-sm font-black text-white">{liveObj.red.kills}</span>
              <span className="font-bold text-rose-400">{replay.redTeam.name.split(' ')[0]}</span>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (currentSec >= replay.durationSec - 1) setCurrentSec(0);
                setPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00AEEF] px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => { setPlaying(false); setCurrentSec(0); }}
              className="rounded-lg border border-slate-700 bg-[#080E1A] p-1.5 text-slate-300 hover:text-white"
              title="Restart (R)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <div className="flex rounded-lg border border-slate-700 bg-[#080E1A] p-0.5 text-[11px] font-bold">
              {[5, 15, 30, 60].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded px-2 py-0.5 transition ${
                    speed === s ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
            <div className="ml-1 font-mono-num text-sm font-bold text-white">
              {formatClock(currentSec)}
              <span className="text-xs font-normal text-slate-500"> / {formatClock(replay.durationSec)}</span>
            </div>
          </div>
        </div>

        {/* Scrubber + Event Markers */}
        <div className="relative mt-2.5">
          <input
            type="range"
            min={0}
            max={replay.durationSec}
            step={1}
            value={Math.floor(currentSec)}
            onChange={(e) => { setPlaying(false); setCurrentSec(Number(e.target.value)); }}
            className="w-full cursor-pointer accent-[#00AEEF]"
          />
          <div className="relative mt-0.5 h-2.5 w-full">
            {replay.events.map((ev, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => { setPlaying(false); setCurrentSec(ev.sec); }}
                title={`${formatClock(ev.sec)} — ${ev.label}`}
                style={{
                  left: `${(ev.sec / Math.max(1, replay.durationSec)) * 100}%`,
                  backgroundColor: eventColor(ev.type),
                }}
                className="absolute top-0 h-2 w-1.5 -translate-x-1/2 rounded-sm opacity-85 hover:scale-150 hover:opacity-100"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Map (5 cols) + Live Chart & Live 5v5 Box Score (7 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT 5 COLS: Summoner's Rift Map + Compact Path Toggles */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-3.5 lg:col-span-5">
          <div className="relative mx-auto w-full max-w-[520px] overflow-hidden rounded-xl border border-slate-700/80 bg-[#050B14]">
            <svg viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} className="block h-auto w-full">
              <defs>
                <filter id="sr-broadcast-grade">
                  <feColorMatrix
                    type="matrix"
                    values="0.55 0.08 0.12 0 -0.02  0.06 0.62 0.16 0 -0.01  0.08 0.14 0.85 0 0.03  0 0 0 1 0"
                  />
                </filter>
                {replay.players.map((p) => (
                  <clipPath key={`clip-${p.id}`} id={`clip-${p.id}`}>
                    <circle cx="0" cy="0" r="14" />
                  </clipPath>
                ))}
              </defs>

              <image
                href={getSummonersRiftMapUrl()}
                x="0"
                y="0"
                width={SVG_SIZE}
                height={SVG_SIZE}
                preserveAspectRatio="xMidYMid slice"
                filter="url(#sr-broadcast-grade)"
              />
              <rect width={SVG_SIZE} height={SVG_SIZE} fill="#060E1B" opacity="0.22" />

              {/* Live Standing vs Destroyed Official LoL Turrets (All 22 aligned on Summoner's Rift!) */}
              {SR_TURRETS.map((t) => {
                const { sx, sy } = toSvg(t.x, t.y);
                const deadAt = turretDestroyedAt.get(t.id);
                const isDestroyed = deadAt !== undefined && currentSec >= deadAt;
                const justFell = deadAt !== undefined && currentSec >= deadAt && currentSec - deadAt <= 14;
                const iconSize = t.tier === 'nexus' ? 17 : 20;
                const haloCol = t.side === 'blue' ? '#00AEEF' : '#F43F5E';
                return (
                  <g key={t.id} transform={`translate(${sx}, ${sy})`}>
                    <title>{`${t.side.toUpperCase()} ${t.lane.toUpperCase()} ${t.tier} turret — ${isDestroyed ? `Destroyed @ ${formatClock(deadAt!)}` : 'Standing'}`}</title>
                    {justFell && (
                      <circle r="15" fill="none" stroke="#F59E0B" strokeWidth="2.4">
                        <animate attributeName="r" from="8" to="25" dur="0.9s" repeatCount="indefinite" />
                        <animate attributeName="opacity" from="0.95" to="0" dur="0.9s" repeatCount="indefinite" />
                      </circle>
                    )}
                    {isDestroyed ? (
                      <g opacity="0.45">
                        <circle r="6.5" fill="#050B14" stroke="#475569" strokeWidth="1.2" />
                        <line x1="-4" y1="-4" x2="4" y2="4" stroke="#94A3B8" strokeWidth="1.5" />
                        <line x1="4" y1="-4" x2="-4" y2="4" stroke="#94A3B8" strokeWidth="1.5" />
                      </g>
                    ) : (
                      <g>
                        <circle r={iconSize / 2 - 1} fill="#050B14" fillOpacity="0.68" stroke={haloCol} strokeOpacity="0.45" strokeWidth="1" />
                        <image
                          href={t.side === 'blue' ? LOL_ICONS.towerBlue : LOL_ICONS.towerRed}
                          x={-iconSize / 2}
                          y={-iconSize / 2}
                          width={iconSize}
                          height={iconSize}
                          opacity="0.96"
                        />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* LoL Monster Pit Emblems (Official Riot In-Game PNGs) */}
              <MonsterPitEmblem
                kind={topPitStatus.kind}
                alive={topPitStatus.alive}
                countdownText={formatClock(topPitStatus.countdownSec)}
                x={toSvg(4950, 10400).sx}
                y={toSvg(4950, 10400).sy}
              />
              <MonsterPitEmblem
                kind="DRAGON"
                dragonType={dragonStatus.dragonType}
                alive={dragonStatus.alive}
                countdownText={formatClock(dragonStatus.countdownSec)}
                x={toSvg(9850, 4400).sx}
                y={toSvg(9850, 4400).sy}
              />

              {/* Smooth Fading Comet Trails (breaks on recall/TP) */}
              {replay.players
                .filter((p) => selectedPlayerIds.includes(p.id))
                .map((p) => {
                  const windowStart = Math.max(0, currentSec - TRAIL_WINDOW_SEC);
                  const pts: { x: number; y: number; sec: number }[] = [];
                  for (let t = windowStart; t <= currentSec; t += 10) {
                    const pos = interpolatePos(p.track, t);
                    pts.push({ ...pos, sec: t });
                  }
                  pts.push({ ...interpolatePos(p.track, currentSec), sec: currentSec });
                  const strokeCol = p.side === 'blue' ? '#38BDF8' : '#FB7185';
                  return (
                    <g key={`trail-${p.id}`}>
                      {pts.slice(0, -1).map((pt, idx) => {
                        const nextPt = pts[idx + 1];
                        if (distUnits(pt, nextPt) > MAX_STEP_JUMP_UNITS) return null;
                        const a = toSvg(pt.x, pt.y);
                        const b = toSvg(nextPt.x, nextPt.y);
                        const ratio = (idx + 1) / Math.max(1, pts.length - 1);
                        return (
                          <line
                            key={idx}
                            x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy}
                            stroke={strokeCol}
                            strokeWidth={1.5 + ratio * 2.5}
                            strokeLinecap="round"
                            opacity={0.12 + ratio * 0.72}
                          />
                        );
                      })}
                    </g>
                  );
                })}

              {/* Active Event Pings */}
              {recentActiveEvents.map((ev, idx) => {
                const { sx, sy } = toSvg(ev.x, ev.y);
                return (
                  <g key={`ping-${idx}`}>
                    <circle cx={sx} cy={sy} r="20" fill="none" stroke={eventColor(ev.type)} strokeWidth="2.5" opacity="0.85">
                      <animate attributeName="r" from="10" to="28" dur="1.1s" repeatCount="indefinite" />
                      <animate attributeName="opacity" from="0.9" to="0" dur="1.1s" repeatCount="indefinite" />
                    </circle>
                  </g>
                );
              })}

              {/* 10 Champion Portrait Tokens */}
              {replay.players.map((p) => {
                const disp = displayPosMap.get(p.id) || { sx: 260, sy: 260 };
                const isSelected = selectedPlayerIds.includes(p.id);
                const isDead = deadNames.has(p.name);
                const ringCol = p.side === 'blue' ? '#00AEEF' : '#F43F5E';
                return (
                  <g
                    key={p.id}
                    transform={`translate(${disp.sx}, ${disp.sy})`}
                    onClick={() => togglePlayerPath(p.id)}
                    className="cursor-pointer"
                    opacity={isDead ? 0.42 : 1}
                  >
                    <title>{`${p.name} (${p.champ}) — Click to toggle path`}</title>
                    {isSelected && <circle r="19" fill="none" stroke="#FACC15" strokeWidth="2" opacity="0.9" />}
                    <circle r="15.5" fill="#050B14" stroke={ringCol} strokeWidth={isSelected ? 2.5 : 2} />
                    <image
                      href={getChampionIconUrl(p.champ)}
                      x="-14" y="-14" width="28" height="28"
                      clipPath={`url(#clip-${p.id})`}
                      preserveAspectRatio="xMidYMid slice"
                    />
                    {isDead && (
                      <g>
                        <line x1="-8" y1="-8" x2="8" y2="8" stroke="#F43F5E" strokeWidth="2.5" />
                        <line x1="8" y1="-8" x2="-8" y2="8" stroke="#F43F5E" strokeWidth="2.5" />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Live Broadcast Kill / Objective Banner Toast */}
            <AnimatePresence>
              {latestBannerEvent && (
                <motion.div
                  key={`${latestBannerEvent.sec}-${latestBannerEvent.label}`}
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22 }}
                  className={`pointer-events-none absolute top-2.5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold shadow-lg backdrop-blur-md ${
                    latestBannerEvent.side === 'blue'
                      ? 'border-[#00AEEF]/60 bg-[#050E1E]/90 text-sky-100'
                      : 'border-rose-500/60 bg-[#1B0912]/90 text-rose-100'
                  }`}
                >
                  <span className="font-mono-num text-[10px] text-amber-300">
                    {formatClock(latestBannerEvent.sec)}
                  </span>
                  <span className="whitespace-nowrap">{latestBannerEvent.label}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Compact Path-Trail Toggle Strip (10 portraits, 1 row) */}
          <div className="mt-2.5 flex items-center justify-between gap-1 rounded-xl bg-[#080E1A] px-2.5 py-2">
            <div className="flex items-center gap-1">
              {bluePlayers.map((p) => {
                const active = selectedPlayerIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlayerPath(p.id)}
                    title={`Toggle trail: ${p.name} (${p.champ})`}
                    className={`rounded-lg p-0.5 transition ${active ? 'ring-2 ring-amber-400' : 'opacity-65 hover:opacity-100'}`}
                  >
                    <ChampionAvatar name={p.champ} size="xs" />
                  </button>
                );
              })}
            </div>
            <span className="text-[10px] font-bold text-slate-500">TRAILS</span>
            <div className="flex items-center gap-1">
              {redPlayers.map((p) => {
                const active = selectedPlayerIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlayerPath(p.id)}
                    title={`Toggle trail: ${p.name} (${p.champ})`}
                    className={`rounded-lg p-0.5 transition ${active ? 'ring-2 ring-amber-400' : 'opacity-65 hover:opacity-100'}`}
                  >
                    <ChampionAvatar name={p.champ} size="xs" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT 7 COLS: 1v1 / Team Multi-Metric Chart + LIVE 5v5 Broadcast Box Score */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* Interactive Chart: Team 5v5 OR Player-vs-Player 1v1 Comparison */}
          <div className="glass-card rounded-2xl p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              {/* Scope Selector: Team vs Individual Role 1v1 */}
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1A] p-0.5 text-[10px] font-bold">
                {(['team', ...ROLES] as ChartScope[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setChartScope(sc)}
                    className={`rounded px-2 py-1 uppercase transition ${
                      chartScope === sc
                        ? 'bg-[#00AEEF] text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sc === 'team' ? 'Team 5v5' : sc}
                  </button>
                ))}
              </div>

              {/* Metric Selector: Gold / CS / XP / Damage */}
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1A] p-0.5 text-[10px] font-bold">
                {(
                  [
                    ['gold', 'Gold'],
                    ['cs', 'CS'],
                    ['xp', 'XP'],
                    ['dmg', 'Damage'],
                  ] as [ChartMetric, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setChartMetric(key)}
                    className={`rounded px-2 py-1 transition ${
                      chartMetric === key
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Chart Header Readout */}
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-300">
                <TrendingUp className="h-3.5 w-3.5 text-[#00AEEF]" />
                {chartData.mode === 'team' ? (
                  <span>Team Advantage Curve</span>
                ) : (
                  <span>
                    <strong className="text-[#00AEEF]">{p1v1Blue?.name}</strong> ({formatCompact(chartData.bLive)}) vs{' '}
                    <strong className="text-rose-400">{p1v1Red?.name}</strong> ({formatCompact(chartData.rLive)})
                  </span>
                )}
              </div>
              <span
                className={`font-mono-num text-xs font-bold ${
                  chartData.curDiff >= 0 ? 'text-[#00AEEF]' : 'text-rose-400'
                }`}
              >
                {chartData.curDiff >= 0
                  ? `${chartData.mode === 'team' ? replay.blueTeam.name.split(' ')[0] : p1v1Blue?.name} ${formatDiff(chartMetric, chartData.curDiff)}`
                  : `${chartData.mode === 'team' ? replay.redTeam.name.split(' ')[0] : p1v1Red?.name} ${formatDiff(chartMetric, -chartData.curDiff)}`}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-32 w-full cursor-pointer rounded-xl border border-slate-800/80 bg-[#060B15]"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setPlaying(false);
                setCurrentSec(Math.round(ratio * replay.durationSec));
              }}
            >
              <defs>
                <linearGradient id="liqBlueArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.45" />
                  <stop offset="65%" stopColor="#0284C7" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="liqRedArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.42" />
                  <stop offset="65%" stopColor="#BE123C" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#BE123C" stopOpacity="0.02" />
                </linearGradient>
                <filter id="neonLineGlow">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                {chartData.mode === 'team' && (
                  <clipPath id="teamAreaClip">
                    <path d={chartData.area} />
                  </clipPath>
                )}
              </defs>

              {chartData.mode === 'team' ? (
                <>
                  <line x1="0" y1={midY} x2={chartW} y2={midY} stroke="#334155" strokeDasharray="4 4" />
                  <text x="6" y="13" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                    +{formatCompact(chartData.maxAbs)}
                  </text>
                  <text x="6" y={chartH - 5} fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                    -{formatCompact(chartData.maxAbs)}
                  </text>
                  {/* Silky Multi-Layer Organic Water Fluid Clipped Inside Advantage Area */}
                  <path
                    d={chartData.area}
                    fill={chartData.curDiff >= 0 ? 'url(#liqBlueArea)' : 'url(#liqRedArea)'}
                  />
                  <g clipPath="url(#teamAreaClip)">
                    <path
                      className="fluid-wave-a"
                      d={`M0 ${midY - 8} Q60 ${midY - 22} 120 ${midY - 8} T240 ${midY - 8} T360 ${midY - 8} T480 ${midY - 8} T600 ${midY - 8} T720 ${midY - 8} L720 ${chartH} L0 ${chartH} Z`}
                      fill={chartData.curDiff >= 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(251, 113, 133, 0.14)'}
                    />
                    <path
                      className="fluid-wave-b"
                      d={`M0 ${midY + 8} Q60 ${midY + 24} 120 ${midY + 8} T240 ${midY + 8} T360 ${midY + 8} T480 ${midY + 8} T600 ${midY + 8} T720 ${midY + 8} L720 0 L0 0 Z`}
                      fill={chartData.curDiff >= 0 ? 'rgba(14, 165, 233, 0.12)' : 'rgba(225, 29, 72, 0.12)'}
                    />
                  </g>
                  <path
                    d={chartData.path}
                    fill="none"
                    stroke={chartData.curDiff >= 0 ? '#38BDF8' : '#FB7185'}
                    strokeWidth="2.5"
                    filter="url(#neonLineGlow)"
                  />
                  {/* Live Glowing Tracer Dot on the Curve */}
                  {(() => {
                    const cx = (currentSec / Math.max(1, replay.durationSec)) * chartW;
                    const cy = midY - (chartData.curDiff / Math.max(1, chartData.maxAbs)) * (chartH * 0.42);
                    const dotCol = chartData.curDiff >= 0 ? '#38BDF8' : '#FB7185';
                    return (
                      <g>
                        <circle cx={cx} cy={cy} r="7" fill={dotCol} opacity="0.28">
                          <animate attributeName="r" values="5;10;5" dur="1.4s" repeatCount="indefinite" />
                        </circle>
                        <circle cx={cx} cy={cy} r="3.6" fill="#FFFFFF" stroke={dotCol} strokeWidth="2" />
                      </g>
                    );
                  })()}
                </>
              ) : (
                <>
                  <line x1="0" y1={chartH - 12} x2={chartW} y2={chartH - 12} stroke="#1E293B" />
                  <line x1="0" y1={chartH / 2} x2={chartW} y2={chartH / 2} stroke="#1E293B" strokeDasharray="3 3" />
                  <text x="6" y="13" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                    {formatCompact(chartData.maxVal)}
                  </text>
                  {chartData.bluePath && (
                    <path
                      d={`${chartData.bluePath} L${chartW},${chartH - 12} L0,${chartH - 12} Z`}
                      fill="url(#liqBlueArea)"
                      opacity="0.55"
                    />
                  )}
                  {chartData.redPath && (
                    <path
                      d={`${chartData.redPath} L${chartW},${chartH - 12} L0,${chartH - 12} Z`}
                      fill="url(#liqRedArea)"
                      opacity="0.45"
                    />
                  )}
                  <path d={chartData.bluePath} fill="none" stroke="#38BDF8" strokeWidth="2.6" filter="url(#neonLineGlow)" />
                  <path d={chartData.redPath} fill="none" stroke="#FB7185" strokeWidth="2.6" filter="url(#neonLineGlow)" />
                </>
              )}
              <line
                x1={(currentSec / Math.max(1, replay.durationSec)) * chartW}
                y1="0"
                x2={(currentSec / Math.max(1, replay.durationSec)) * chartW}
                y2={chartH}
                stroke="#FACC15"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
            </svg>
          </div>

          {/* LIVE Second-by-Second 5v5 Broadcast Box Score (Click any row for 1v1 Chart!) */}
          <div className="glass-card flex-1 rounded-2xl p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Swords className="h-3.5 w-3.5 text-[#00AEEF]" />
                <span className="font-display text-xs font-bold tracking-wider text-white uppercase">
                  Live 5v5 Box Score · {formatClock(currentSec)}
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-emerald-300">
                  LIVE SYNC
                </span>
              </div>
              <span className="text-[10px] text-slate-400">Click any role row to compare 1v1</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    <th className="px-1.5 py-1.5 text-[#00AEEF]">{replay.blueTeam.name.split(' ')[0]}</th>
                    <th className="px-1 py-1.5 text-right">K/D/A</th>
                    <th className="px-1 py-1.5 text-right">CS</th>
                    <th className="px-1 py-1.5 text-right">DMG</th>
                    <th className="px-1 py-1.5 text-right">Gold</th>
                    <th className="px-1.5 py-1.5 text-center">Diff</th>
                    <th className="px-1 py-1.5">Gold</th>
                    <th className="px-1 py-1.5">DMG</th>
                    <th className="px-1 py-1.5">CS</th>
                    <th className="px-1 py-1.5">K/D/A</th>
                    <th className="px-1.5 py-1.5 text-right text-rose-400">{replay.redTeam.name.split(' ')[0]}</th>
                  </tr>
                </thead>
                <tbody>
                  {ROLES.map((role, idx) => {
                    const bp = bluePlayers[idx];
                    const rp = redPlayers[idx];
                    if (!bp || !rp) return null;
                    const bs = liveMap.get(bp.id)!;
                    const rs = liveMap.get(rp.id)!;
                    const gDiff = bs.gold - rs.gold;
                    const isActiveRole = chartScope === role;

                    return (
                      <tr
                        key={role}
                        onClick={() => selectRoleMatchup(role, bp, rp)}
                        className={`cursor-pointer border-t border-slate-800/60 text-[11px] transition ${
                          isActiveRole ? 'bg-[#00AEEF]/12' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-1.5 py-2">
                          <div className="flex items-center gap-1.5">
                            <ChampionAvatar name={bp.champ} size="xs" />
                            <div className="leading-tight">
                              <div className="font-bold text-white">{bp.name}</div>
                              <div className="font-mono-num text-[9px] text-slate-500">KP {bs.kp}% · V:{bs.vision}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-1 py-2 text-right font-mono-num text-slate-200">
                          {bs.kills}/{bs.deaths}/{bs.assists}
                        </td>
                        <td className="px-1 py-2 text-right font-mono-num text-slate-300">{bs.cs}</td>
                        <td className="px-1 py-2 text-right font-mono-num text-rose-300">
                          {formatCompact(bs.dmg)}
                          <span className="ml-0.5 text-[9px] text-slate-500">({bs.dmgPct}%)</span>
                        </td>
                        <td className="px-1 py-2 text-right font-mono-num font-bold text-amber-300">
                          {formatCompact(bs.gold)}
                        </td>

                        {/* Center Role + Live Lane Gold Diff */}
                        <td className="px-1.5 py-2 text-center">
                          <div className="flex flex-col items-center">
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-num text-[9px] font-bold ${
                                isActiveRole ? 'bg-[#00AEEF] text-slate-950' : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              <RoleIcon role={role} className="h-3 w-3" />
                              {role}
                            </span>
                            <span
                              className={`mt-0.5 font-mono-num text-[9px] font-bold ${
                                gDiff > 150 ? 'text-[#00AEEF]' : gDiff < -150 ? 'text-rose-400' : 'text-slate-500'
                              }`}
                            >
                              {gDiff >= 0 ? `+${formatCompact(gDiff)}` : `-${formatCompact(-gDiff)}`}
                            </span>
                          </div>
                        </td>

                        <td className="px-1 py-2 font-mono-num font-bold text-amber-300">
                          {formatCompact(rs.gold)}
                        </td>
                        <td className="px-1 py-2 font-mono-num text-rose-300">
                          {formatCompact(rs.dmg)}
                          <span className="ml-0.5 text-[9px] text-slate-500">({rs.dmgPct}%)</span>
                        </td>
                        <td className="px-1 py-2 font-mono-num text-slate-300">{rs.cs}</td>
                        <td className="px-1 py-2 font-mono-num text-slate-200">
                          {rs.kills}/{rs.deaths}/{rs.assists}
                        </td>
                        <td className="px-1.5 py-2">
                          <div className="flex items-center justify-end gap-1.5 text-right">
                            <div className="leading-tight">
                              <div className="font-bold text-white">{rp.name}</div>
                              <div className="font-mono-num text-[9px] text-slate-500">V:{rs.vision} · KP {rs.kp}%</div>
                            </div>
                            <ChampionAvatar name={rp.champ} size="xs" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: transforms into Live 1v1 Duel Deep-Dive when a role is selected! */}
      {chartScope !== 'team' && p1v1Blue && p1v1Red ? (
        (() => {
          const bs = liveMap.get(p1v1Blue.id)!;
          const rs = liveMap.get(p1v1Red.id)!;
          const mins = Math.max(1, currentSec / 60);
          const bGpm = Math.round(bs.gold / mins);
          const rGpm = Math.round(rs.gold / mins);
          const bDpm = Math.round(bs.dmg / mins);
          const rDpm = Math.round(rs.dmg / mins);
          const bLvl = estimateLevelFromXp(bs.xp);
          const rLvl = estimateLevelFromXp(rs.xp);
          const duelEvents = replay.events.filter(
            (e) =>
              e.actor === p1v1Blue.name ||
              e.target === p1v1Blue.name ||
              e.actor === p1v1Red.name ||
              e.target === p1v1Red.name,
          );

          return (
            <div className="glass-card rounded-2xl border-[#00AEEF]/30 p-4">
              {/* Duel Header */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-lg bg-[#00AEEF] px-2.5 py-1 font-mono-num text-[11px] font-black text-slate-950 uppercase">
                    1v1 {chartScope} FOCUS
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <ChampionAvatar name={p1v1Blue.champ} size="xs" />
                    <span className="font-bold text-[#00AEEF]">{p1v1Blue.name}</span>
                    <span className="font-mono-num text-[10px] text-slate-400">
                      Lvl {bLvl} · {bs.kills}/{bs.deaths}/{bs.assists}
                    </span>
                    <span className="font-bold text-slate-600">VS</span>
                    <span className="font-mono-num text-[10px] text-slate-400">
                      {rs.kills}/{rs.deaths}/{rs.assists} · Lvl {rLvl}
                    </span>
                    <span className="font-bold text-rose-400">{p1v1Red.name}</span>
                    <ChampionAvatar name={p1v1Red.champ} size="xs" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChartScope('team')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080E1A] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-[#00AEEF] hover:text-white"
                >
                  <X className="h-3 w-3" />
                  Back to Team Overview
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left 7 Cols: 6 Live Head-to-Head Stat Bars + Items */}
                <div className="space-y-3 lg:col-span-7">
                  <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                    <LiquidCompareBar
                      label="Live Gold (GPM)"
                      blueVal={bs.gold}
                      redVal={rs.gold}
                      blueText={`${formatCompact(bs.gold)} (${bGpm}/m)`}
                      redText={`${formatCompact(rs.gold)} (${rGpm}/m)`}
                    />
                    <LiquidCompareBar
                      label="Creep Score (CS/m)"
                      blueVal={bs.cs}
                      redVal={rs.cs}
                      blueText={`${bs.cs} (${bs.csMin}/m)`}
                      redText={`${rs.cs} (${rs.csMin}/m)`}
                    />
                    <LiquidCompareBar
                      label="Champ Damage (DPM)"
                      blueVal={bs.dmg}
                      redVal={rs.dmg}
                      blueText={`${formatCompact(bs.dmg)} (${bDpm}/m)`}
                      redText={`${formatCompact(rs.dmg)} (${rDpm}/m)`}
                    />
                    <LiquidCompareBar
                      label="Experience (Est. Lvl)"
                      blueVal={bs.xp}
                      redVal={rs.xp}
                      blueText={`${formatCompact(bs.xp)} (L${bLvl})`}
                      redText={`${formatCompact(rs.xp)} (L${rLvl})`}
                    />
                    <LiquidCompareBar
                      label="Vision Score"
                      blueVal={bs.vision}
                      redVal={rs.vision}
                      blueText={`${bs.vision} (${(bs.vision / mins).toFixed(2)}/m)`}
                      redText={`${rs.vision} (${(rs.vision / mins).toFixed(2)}/m)`}
                    />
                    <LiquidCompareBar
                      label="Kill Participation & DMG%"
                      blueVal={bs.kp}
                      redVal={rs.kp}
                      blueText={`${bs.kp}% KP · ${bs.dmgPct}% DMG`}
                      redText={`${rs.kp}% KP · ${rs.dmgPct}% DMG`}
                    />
                  </div>

                  {/* Final Build / Items & Damage Taken Summary */}
                  <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800/80 pt-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#080E1A] px-3 py-2 text-[11px]">
                      <div className="flex items-center justify-between text-[10px] font-bold text-[#00AEEF]">
                        <span>{p1v1Blue.name} Build ({p1v1Blue.champ})</span>
                        <span className="font-mono-num text-slate-400">
                          Taken: {formatCompact(p1v1Blue.dmgTaken ?? 0)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {(p1v1Blue.items && p1v1Blue.items.length > 0 ? p1v1Blue.items : []).map((it, i) => {
                          const url = resolveItemIconUrl(it, itemIconMap);
                          return url ? (
                            <img
                              key={i}
                              src={url}
                              alt={it}
                              title={it}
                              className="h-7 w-7 rounded-md border border-slate-700/90 object-cover"
                            />
                          ) : (
                            <span key={i} className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                              {it}
                            </span>
                          );
                        })}
                        {(!p1v1Blue.items || p1v1Blue.items.length === 0) && (
                          <span className="text-[10px] text-slate-500">No item telemetry</span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#080E1A] px-3 py-2 text-[11px]">
                      <div className="flex items-center justify-between text-[10px] font-bold text-rose-400">
                        <span>{p1v1Red.name} Build ({p1v1Red.champ})</span>
                        <span className="font-mono-num text-slate-400">
                          Taken: {formatCompact(p1v1Red.dmgTaken ?? 0)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {(p1v1Red.items && p1v1Red.items.length > 0 ? p1v1Red.items : []).map((it, i) => {
                          const url = resolveItemIconUrl(it, itemIconMap);
                          return url ? (
                            <img
                              key={i}
                              src={url}
                              alt={it}
                              title={it}
                              className="h-7 w-7 rounded-md border border-slate-700/90 object-cover"
                            />
                          ) : (
                            <span key={i} className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                              {it}
                            </span>
                          );
                        })}
                        {(!p1v1Red.items || p1v1Red.items.length === 0) && (
                          <span className="text-[10px] text-slate-500">No item telemetry</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Role-Filtered Event Timeline (Click to jump!) */}
                <div className="lg:col-span-5">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                    <span>{chartScope} Lane Key Moments ({duelEvents.length})</span>
                    <span className="text-[10px] font-normal text-slate-500">Click to jump</span>
                  </div>
                  <div className="max-h-[175px] space-y-1.5 overflow-y-auto pr-1">
                    {duelEvents.length > 0 ? (
                      duelEvents.map((ev, idx) => {
                        const isPast = ev.sec <= currentSec;
                        const isBlueActor = ev.actor === p1v1Blue.name;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => { setPlaying(false); setCurrentSec(ev.sec); }}
                            className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                              isPast
                                ? 'border-slate-800 bg-[#080E1A] text-slate-200 hover:border-[#00AEEF]'
                                : 'border-slate-800/40 bg-[#080E1A]/40 text-slate-500 hover:text-slate-300'
                            }`}
                          >
                            <span className="font-mono-num text-[10px] font-bold text-slate-400">
                              {formatClock(ev.sec)}
                            </span>
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                isBlueActor ? 'bg-[#00AEEF]' : 'bg-rose-400'
                              }`}
                            />
                            <span className="truncate">{ev.label}</span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="rounded-lg bg-[#080E1A] p-3 text-xs text-slate-500">
                        No direct kills or objective finishes recorded for this lane pair.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        /* Default Team View: Live Coach Calls + Jump-to-Event Feed */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="glass-card rounded-2xl p-3.5 lg:col-span-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-emerald-400 uppercase">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Live Coach Calls · {formatClock(currentSec)}
          </div>
          <div className="space-y-1.5">
            {liveCoachCalls.map((c, idx) => (
              <div
                key={idx}
                className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                  c.level === 'action'
                    ? 'border-[#00AEEF]/35 bg-[#00AEEF]/10 text-sky-100'
                    : c.level === 'warn'
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-100'
                      : 'border-slate-800 bg-[#080E1A] text-slate-300'
                }`}
              >
                {c.text}
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-3.5 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Jump to Event ({filteredEvents.length})
            </span>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['all', 'All'],
                  ['kill', 'Kills'],
                  ['dragon', 'Drakes'],
                  ['voidgrub', 'Grubs'],
                  ['baron', 'Baron'],
                  ['tower', 'Towers'],
                ] as [EventFilter, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEventFilter(k)}
                  className={`rounded px-2 py-0.5 text-[10px] font-bold transition ${
                    eventFilter === k ? 'bg-[#00AEEF] text-slate-950' : 'bg-[#080E1A] text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid max-h-[116px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredEvents.map((ev, idx) => {
              const isPast = ev.sec <= currentSec;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => { setPlaying(false); setCurrentSec(ev.sec); }}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                    isPast
                      ? 'border-slate-800 bg-[#080E1A] text-slate-200 hover:border-[#00AEEF]'
                      : 'border-slate-800/40 bg-[#080E1A]/40 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span className="font-mono-num text-[10px] font-bold text-slate-400">{formatClock(ev.sec)}</span>
                  {ev.type === 'kill' && <Skull className="h-3 w-3 shrink-0 text-rose-400" />}
                  {ev.type === 'dragon' && <Flame className="h-3 w-3 shrink-0 text-amber-400" />}
                  {(ev.type === 'baron' || ev.type === 'herald' || ev.type === 'voidgrub') && (
                    <Crown className="h-3 w-3 shrink-0 text-purple-400" />
                  )}
                  {ev.type === 'tower' && <Castle className="h-3 w-3 shrink-0 text-sky-400" />}
                  <span className="truncate">{ev.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
