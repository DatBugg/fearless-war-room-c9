import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Crosshair,
  Flame,
  History,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { PlayerPool, TeamAnalytics } from '../types/warroom';
import { ChampionAvatar } from './ChampionAvatar';
import { RoleIcon } from './MonsterIcons';
import { LiquidCompareBar, TeamRadarChart } from './LiquidCharts';
import { SummonersRiftMap } from './SummonersRiftMap';
import { getChampionSplashUrl } from '../utils/ddragon';

interface OpponentDossierProps {
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  onStartSimulator: () => void;
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function fmt1(v?: number): string {
  return typeof v === 'number' ? v.toFixed(1) : '—';
}

function fmt0(v?: number): string {
  return typeof v === 'number' ? Math.round(v).toLocaleString() : '—';
}

interface CompareRowProps {
  label: string;
  c9Val: number;
  oppVal: number;
  c9Display: string;
  oppDisplay: string;
  lowerIsBetter?: boolean;
}

function TeamCompareBar({
  label,
  c9Val,
  oppVal,
  c9Display,
  oppDisplay,
  lowerIsBetter = false,
}: CompareRowProps) {
  return (
    <LiquidCompareBar
      label={label}
      blueVal={c9Val}
      redVal={oppVal}
      blueText={c9Display}
      redText={oppDisplay}
      lowerIsBetter={lowerIsBetter}
    />
  );
}

export function OpponentDossier({ c9, opponent, onStartSimulator }: OpponentDossierProps) {
  const [mapTeam, setMapTeam] = useState<'opponent' | 'c9'>('opponent');
  const [rosterTab, setRosterTab] = useState<'opponent' | 'c9'>('opponent');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const oppSideDelta = Math.round((opponent.blueWr - opponent.redWr) * 100);
  const oppFearlessDelta = Math.round((opponent.g35Wr - opponent.g12Wr) * 100);

  const shallowestPlayer = [...opponent.roster].sort((a, b) => a.uniqueChamps - b.uniqueChamps)[0];
  const topB1 = opponent.draftDna.b1Picks[0]?.champ;
  const sideCallout =
    oppSideDelta >= 8
      ? `${opponent.name} drops ${oppSideDelta}% WR on Red Side — force them Red or deny ${topB1 || 'their B1'}.`
      : `Balanced Blue/Red WR — focus on Game 3+ pool pinching.`;

  const activeMapTeam = mapTeam === 'opponent' ? opponent : c9;
  const activeRosterTeam = rosterTab === 'opponent' ? opponent : c9;

  const h2h = opponent.h2hC9 || [];
  const h2hWins = h2h.filter((g) => g.c9Won).length;
  const h2hLosses = h2h.length - h2hWins;

  // Identify highest DPM carry in active roster for visual badge
  const topDpmPlayerId = [...activeRosterTeam.roster].sort(
    (a, b) => (b.stats?.dpm ?? 0) - (a.stats?.dpm ?? 0),
  )[0]?.playerId;

  const renderPlayerRow = (player: PlayerPool) => {
    const s = player.stats;
    const isPinchTarget =
      rosterTab === 'opponent' && shallowestPlayer && player.playerId === shallowestPlayer.playerId;
    const isTopCarry = player.playerId === topDpmPlayerId && (s?.dpm ?? 0) > 0;

    const isSelected = selectedPlayerId === player.playerId;

    return (
      <tr
        key={player.playerId}
        onClick={() => setSelectedPlayerId(isSelected ? null : player.playerId)}
        className={`cursor-pointer border-t border-slate-800/70 transition ${
          isSelected ? 'bg-[#00AEEF]/12' : 'hover:bg-[#0D1A2F]/60'
        }`}
      >
        <td className="px-3 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#00AEEF]/12 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#00AEEF]">
            <RoleIcon role={player.role} className="h-3.5 w-3.5" />
            {player.role}
          </span>
        </td>
        <td className="px-3 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-white">{player.name}</span>
            {isPinchTarget && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                PINCH
              </span>
            )}
            {isTopCarry && (
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
                CARRY
              </span>
            )}
          </div>
          <div className="font-mono-num text-[10px] text-slate-500">
            {player.games}g · {player.uniqueChamps} unique champs
          </div>
        </td>
        <td className="px-3 py-3 text-right font-mono-num">
          <div className="text-xs font-bold text-white">{s ? s.kda.toFixed(2) : '—'}</div>
          <div className="text-[10px] text-slate-400">
            {s ? `${s.avgKills}/${s.avgDeaths}/${s.avgAssists}` : '—'}
          </div>
        </td>
        <td className="px-3 py-3 text-right font-mono-num text-xs font-semibold text-sky-300">
          {s ? pct(s.kp) : '—'}
        </td>
        <td className="px-3 py-3 text-right font-mono-num">
          <div className="text-xs font-bold text-rose-300">{s ? fmt0(s.dpm) : '—'}</div>
          <div className="text-[10px] text-slate-400">{s ? `${pct(s.dmgPct)} share` : '—'}</div>
        </td>
        <td className="px-3 py-3 text-right font-mono-num">
          <div className="text-xs font-bold text-amber-300">{s ? fmt0(s.gpm) : '—'}</div>
          <div className="text-[10px] text-slate-400">{s ? `${s.csMin.toFixed(1)} CS/m` : '—'}</div>
        </td>
        <td className="px-3 py-3 text-right font-mono-num text-xs text-emerald-300">
          {s ? s.vspm.toFixed(2) : '—'}
        </td>
        <td className="px-3 py-3 text-right font-mono-num text-xs text-purple-300">
          {s ? pct(s.fwdPct) : '—'}
        </td>
        <td className="px-3 py-3">
          <div className="flex items-center justify-end gap-1.5">
            {player.pool.slice(0, 3).map((c) => (
              <div
                key={c.champ}
                className="flex flex-col items-center"
                title={`${c.champ}: ${c.games}g (${pct(c.wr)} WR)`}
              >
                <ChampionAvatar name={c.champ} size="xs" />
                <span
                  className={`mt-0.5 font-mono-num text-[9px] font-bold ${
                    c.wr >= 0.55 ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {pct(c.wr)}
                </span>
              </div>
            ))}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Hero Matchup Verdict Banner with Opponent Signature Splash Art */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6">
        <img
          src={getChampionSplashUrl(topB1 || 'Orianna')}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_20%] opacity-18 mix-blend-luminosity"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B13] via-[#070B13]/85 to-[#070B13]/45" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#00AEEF]/12 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#00AEEF]/30 bg-[#00AEEF]/10 px-3 py-1 text-[11px] font-bold tracking-wider text-[#00AEEF] uppercase">
                Season Scouting · {opponent.games} Official GRID Pro Games ({opponent.region})
              </span>
              {h2h.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono-num text-[11px] font-bold text-emerald-300">
                  H2H vs C9: {h2hWins}W – {h2hLosses}L ({h2h.length}g)
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {c9.name} <span className="text-slate-500">vs.</span>{' '}
              <span className="text-rose-400">{opponent.name}</span>
            </h2>
            <p className="max-w-2xl text-sm text-slate-300">
              {sideCallout}{' '}
              {shallowestPlayer && (
                <span>
                  Primary Fearless pinch target:{' '}
                  <strong className="text-amber-300">
                    {shallowestPlayer.name} ({shallowestPlayer.role}, {shallowestPlayer.uniqueChamps} champs)
                  </strong>
                  .
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onStartSimulator}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(0,174,239,0.35)] transition hover:bg-sky-300"
          >
            Launch Fearless Draft
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Executive Metrics */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-5 lg:grid-cols-4">
          <div className="rounded-xl bg-[#080E1A]/80 px-4 py-3">
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Win Rate ({opponent.games}g)
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono-num text-2xl font-bold text-rose-400">{pct(opponent.wr)}</span>
              <span className="text-xs text-slate-400">vs C9 {pct(c9.wr)}</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#080E1A]/80 px-4 py-3">
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Blue / Red Side Split
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono-num">
              <span className="text-xl font-bold text-[#00AEEF]">{pct(opponent.blueWr)}</span>
              <span className="text-slate-600">/</span>
              <span className="text-xl font-bold text-rose-400">{pct(opponent.redWr)}</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#080E1A]/80 px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              <span>Fearless Shift (G1–2 → G3–5)</span>
              {oppFearlessDelta < 0 ? (
                <TrendingDown className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono-num">
              <span className="text-xl font-bold text-white">
                {pct(opponent.g12Wr)} → {pct(opponent.g35Wr)}
              </span>
              <span
                className={`text-xs font-bold ${
                  oppFearlessDelta <= -5 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                ({oppFearlessDelta >= 0 ? `+${oppFearlessDelta}%` : `${oppFearlessDelta}%`})
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#080E1A]/80 px-4 py-3">
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Pace &amp; Combat ({opponent.avgDurationMin}m avg)
            </div>
            <div className="mt-1 flex items-baseline gap-3 font-mono-num text-xs">
              <span className="text-emerald-300">
                <strong>{fmt1(opponent.macro.avgKills)}</strong> K/g
              </span>
              <span className="text-rose-300">
                <strong>{fmt1(opponent.macro.avgDeaths)}</strong> D/g
              </span>
              <span className="text-amber-300">
                <strong>{fmt0(opponent.macro.avgGpm)}</strong> GPM
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Team-vs-Team Liquid Comparison + 6-Axis Radar Chart + H2H History */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 5 Cols: Broadcast Liquid Team Comparison */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
                <BarChart3 className="h-4 w-4 text-[#00AEEF]" />
                Team Telemetry Comparison
              </h3>
              <p className="text-xs text-slate-400">
                Cloud9 Kia ({c9.games}g) vs {opponent.name} ({opponent.games}g)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <TeamCompareBar
              label="Win Rate"
              c9Val={c9.wr}
              oppVal={opponent.wr}
              c9Display={pct(c9.wr)}
              oppDisplay={pct(opponent.wr)}
            />
            <TeamCompareBar
              label="Kills / Game"
              c9Val={c9.macro.avgKills ?? 12}
              oppVal={opponent.macro.avgKills ?? 12}
              c9Display={fmt1(c9.macro.avgKills)}
              oppDisplay={fmt1(opponent.macro.avgKills)}
            />
            <TeamCompareBar
              label="Deaths / Game (Lower Better)"
              c9Val={c9.macro.avgDeaths ?? 12}
              oppVal={opponent.macro.avgDeaths ?? 12}
              c9Display={fmt1(c9.macro.avgDeaths)}
              oppDisplay={fmt1(opponent.macro.avgDeaths)}
              lowerIsBetter
            />
            <TeamCompareBar
              label="Team Gold / Min"
              c9Val={c9.macro.avgGpm ?? 1800}
              oppVal={opponent.macro.avgGpm ?? 1800}
              c9Display={fmt0(c9.macro.avgGpm)}
              oppDisplay={fmt0(opponent.macro.avgGpm)}
            />
            <TeamCompareBar
              label="Team Damage / Min"
              c9Val={c9.macro.avgDpm ?? 2200}
              oppVal={opponent.macro.avgDpm ?? 2200}
              c9Display={fmt0(c9.macro.avgDpm)}
              oppDisplay={fmt0(opponent.macro.avgDpm)}
            />
            <TeamCompareBar
              label="Dragons + Grubs / Game"
              c9Val={c9.macro.avgDragons + c9.macro.avgVoidGrubs}
              oppVal={opponent.macro.avgDragons + opponent.macro.avgVoidGrubs}
              c9Display={(c9.macro.avgDragons + c9.macro.avgVoidGrubs).toFixed(1)}
              oppDisplay={(opponent.macro.avgDragons + opponent.macro.avgVoidGrubs).toFixed(1)}
            />
            <TeamCompareBar
              label="Team Vision / Min"
              c9Val={c9.macro.avgVspm ?? 7}
              oppVal={opponent.macro.avgVspm ?? 7}
              c9Display={fmt1(c9.macro.avgVspm)}
              oppDisplay={fmt1(opponent.macro.avgVspm)}
            />
          </div>
        </div>

        {/* Center 3 Cols: Animated 6-Axis Radar Profile */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-3">
          <div>
            <h3 className="font-display text-base font-bold tracking-wide text-white uppercase">
              Macro Profile Radar
            </h3>
            <p className="text-xs text-slate-400">6-axis GRID combat &amp; objective shape</p>
          </div>
          <TeamRadarChart
            blueName={c9.name.split(' ')[0]}
            redName={opponent.name.split(' ')[0]}
            axes={[
              {
                label: 'Win Rate',
                blueNorm: Math.min(1, c9.wr / 0.8),
                redNorm: Math.min(1, opponent.wr / 0.8),
                blueLabel: pct(c9.wr),
                redLabel: pct(opponent.wr),
              },
              {
                label: 'Early FB',
                blueNorm: Math.min(1, c9.macro.firstBloodRate / 0.75),
                redNorm: Math.min(1, opponent.macro.firstBloodRate / 0.75),
                blueLabel: pct(c9.macro.firstBloodRate),
                redLabel: pct(opponent.macro.firstBloodRate),
              },
              {
                label: 'Gold/m',
                blueNorm: Math.min(1, (c9.macro.avgGpm ?? 1800) / 2150),
                redNorm: Math.min(1, (opponent.macro.avgGpm ?? 1800) / 2150),
                blueLabel: fmt0(c9.macro.avgGpm),
                redLabel: fmt0(opponent.macro.avgGpm),
              },
              {
                label: 'Dmg/m',
                blueNorm: Math.min(1, (c9.macro.avgDpm ?? 2200) / 3000),
                redNorm: Math.min(1, (opponent.macro.avgDpm ?? 2200) / 3000),
                blueLabel: fmt0(c9.macro.avgDpm),
                redLabel: fmt0(opponent.macro.avgDpm),
              },
              {
                label: 'Objectives',
                blueNorm: Math.min(1, (c9.macro.avgDragons + c9.macro.avgVoidGrubs) / 6),
                redNorm: Math.min(1, (opponent.macro.avgDragons + opponent.macro.avgVoidGrubs) / 6),
                blueLabel: `${(c9.macro.avgDragons + c9.macro.avgVoidGrubs).toFixed(1)}/g`,
                redLabel: `${(opponent.macro.avgDragons + opponent.macro.avgVoidGrubs).toFixed(1)}/g`,
              },
              {
                label: 'Vision/m',
                blueNorm: Math.min(1, (c9.macro.avgVspm ?? 7) / 10),
                redNorm: Math.min(1, (opponent.macro.avgVspm ?? 7) / 10),
                blueLabel: fmt1(c9.macro.avgVspm),
                redLabel: fmt1(opponent.macro.avgVspm),
              },
            ]}
          />
        </div>

        {/* Right 4 Cols: Direct Head-to-Head History vs Cloud9 Kia */}
        <div className="glass-card flex flex-col rounded-2xl p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
              <History className="h-4 w-4 text-amber-300" />
              H2H vs. Cloud9 Kia
            </h3>
            {h2h.length > 0 && (
              <span className="font-mono-num text-xs font-bold text-white">
                {h2hWins}W – {h2hLosses}L
              </span>
            )}
          </div>

          {h2h.length > 0 ? (
            <div className="flex-1 space-y-2 overflow-y-auto pr-1 max-h-[265px]">
              {h2h.slice(0, 10).map((g, idx) => (
                <div
                  key={`${g.date}-${g.gameNum}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#080E1A] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-mono-num font-bold text-slate-200">
                      {g.date} · Game {g.gameNum}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Patch {g.patch || '—'} · C9 on{' '}
                      <span className={g.c9Side === 'blue' ? 'text-[#00AEEF]' : 'text-rose-400'}>
                        {g.c9Side.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-bold ${
                      g.c9Won
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {g.c9Won ? 'C9 WIN' : 'C9 LOSS'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#080E1A]/60 p-5 text-center">
              <div className="text-xs font-semibold text-slate-300">
                No direct GRID H2H games on record
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {opponent.name} ({opponent.region}) has not played Cloud9 Kia in the 728-series GRID dataset — use the
                Team Telemetry Comparison &amp; Player Pro Stats below.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 3. Full 5-Player Pro Analytics Table */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
              <Users className="h-4 w-4 text-[#00AEEF]" />
              5-Player Pro Analytics &amp; Comfort Pools — {activeRosterTeam.name}
            </h3>
            <p className="text-xs text-slate-400">
              Click any player row to expand their full champion pool &amp; Fearless G3–5 depth
            </p>
          </div>

          <div className="flex rounded-xl border border-slate-700/80 bg-[#080E1A] p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setRosterTab('opponent')}
              className={`rounded-lg px-3 py-1.5 transition ${
                rosterTab === 'opponent' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {opponent.name}
            </button>
            <button
              type="button"
              onClick={() => setRosterTab('c9')}
              className={`rounded-lg px-3 py-1.5 transition ${
                rosterTab === 'c9' ? 'bg-[#00AEEF] text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {c9.name}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Player</th>
                <th className="px-3 py-2 text-right">KDA (K/D/A)</th>
                <th className="px-3 py-2 text-right">KP%</th>
                <th className="px-3 py-2 text-right">DPM / Share</th>
                <th className="px-3 py-2 text-right">GPM / CS/m</th>
                <th className="px-3 py-2 text-right">VSPM</th>
                <th className="px-3 py-2 text-right" title="Forward Percentage (avg positioning depth)">
                  FWD%
                </th>
                <th className="px-3 py-2 text-right">Top 3 Comfort</th>
              </tr>
            </thead>
            <tbody>{activeRosterTeam.roster.map(renderPlayerRow)}</tbody>
          </table>
        </div>

        {/* Interactive Click-to-Inspect Full Player Champion Pool Drawer */}
        {(() => {
          const inspected =
            activeRosterTeam.roster.find((p) => p.playerId === selectedPlayerId) ||
            activeRosterTeam.roster[0];
          if (!inspected) return null;
          return (
            <div className="mt-4 rounded-xl border border-[#00AEEF]/25 bg-[#080E1A]/95 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <RoleIcon role={inspected.role} className="h-4 w-4" />
                  <span className="text-sm font-bold text-white">{inspected.name}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono-num text-[10px] text-slate-300">
                    Full Champion Pool ({inspected.uniqueChamps} unique in {inspected.games} GRID games)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onStartSimulator}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00AEEF]/15 px-3 py-1 text-[11px] font-bold text-[#00AEEF] transition hover:bg-[#00AEEF] hover:text-slate-950"
                >
                  Target-Ban {inspected.name} in Draft
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
                {inspected.pool.slice(0, 8).map((c) => (
                  <div
                    key={c.champ}
                    className="flex flex-col items-center rounded-xl border border-slate-800/80 bg-[#0B1220] p-2.5 text-center"
                  >
                    <ChampionAvatar name={c.champ} size="md" />
                    <div className="mt-1.5 w-full truncate text-xs font-bold text-white">{c.champ}</div>
                    <div
                      className={`font-mono-num text-[11px] font-bold ${
                        c.wr >= 0.55 ? 'text-emerald-400' : c.wr < 0.45 ? 'text-rose-400' : 'text-slate-300'
                      }`}
                    >
                      {pct(c.wr)} WR
                    </div>
                    <div className="font-mono-num text-[9px] text-slate-500">
                      {c.games}g · {c.g35Games} G3–5
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </section>

      {/* 4. Draft DNA + Interactive 2D Summoner's Rift Tactical Map */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Visual Draft DNA */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-7">
          <h3 className="font-display text-lg font-bold tracking-wide text-white uppercase">
            Draft DNA — {opponent.name}
          </h3>
          <p className="text-xs text-slate-400">
            Sequence-level priorities extracted from official GRID pick/ban telemetry
          </p>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* B1 First Picks */}
            <div className="rounded-xl bg-[#080E1A]/90 p-4">
              <div className="mb-3 text-xs font-bold tracking-wider text-[#00AEEF] uppercase">
                Blue-1 First Picks (B1)
              </div>
              <div className="space-y-2.5">
                {opponent.draftDna.b1Picks.slice(0, 4).map((p) => (
                  <div key={p.champ} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <ChampionAvatar name={p.champ} size="sm" />
                      <span className="text-sm font-semibold text-white">{p.champ}</span>
                    </div>
                    <div className="text-right font-mono-num text-xs">
                      <span className={p.wr >= 0.55 ? 'font-bold text-emerald-400' : 'text-slate-300'}>
                        {pct(p.wr)}
                      </span>
                      <span className="ml-1.5 text-slate-500">{p.games}g</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* R1-R2 Rotation */}
            <div className="rounded-xl bg-[#080E1A]/90 p-4">
              <div className="mb-3 text-xs font-bold tracking-wider text-rose-400 uppercase">
                Red 1–2 Rotation (R1/R2)
              </div>
              <div className="space-y-2.5">
                {opponent.draftDna.r12Picks.slice(0, 4).map((p) => (
                  <div key={p.champ} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <ChampionAvatar name={p.champ} size="sm" />
                      <span className="text-sm font-semibold text-white">{p.champ}</span>
                    </div>
                    <div className="text-right font-mono-num text-xs">
                      <span className={p.wr >= 0.55 ? 'font-bold text-emerald-400' : 'text-slate-300'}>
                        {pct(p.wr)}
                      </span>
                      <span className="ml-1.5 text-slate-500">{p.games}g</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Most Banned Against */}
            <div className="rounded-xl bg-[#080E1A]/90 p-4">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-400 uppercase">
                <ShieldAlert className="h-3.5 w-3.5" />
                Respect Bans Against Them
              </div>
              <div className="flex flex-wrap gap-2">
                {opponent.draftDna.bansAgainst.slice(0, 6).map((b) => (
                  <div
                    key={b.champ}
                    className="flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 py-1 pr-2.5 pl-1"
                  >
                    <ChampionAvatar name={b.champ} size="xs" />
                    <span className="text-xs font-semibold text-amber-100">{b.champ}</span>
                    <span className="font-mono-num text-[10px] text-amber-400">{b.count}x</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Signature Synergy Duos */}
            <div className="rounded-xl bg-[#080E1A]/90 p-4">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-emerald-400 uppercase">
                <Flame className="h-3.5 w-3.5" />
                Top Synergy Duos
              </div>
              <div className="space-y-2.5">
                {opponent.draftDna.synergies.slice(0, 4).map((s) => {
                  const [c1, c2] = s.pair.split(' + ');
                  return (
                    <div key={s.pair} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          <ChampionAvatar name={c1} size="xs" />
                          <ChampionAvatar name={c2} size="xs" />
                        </div>
                        <span className="text-xs font-semibold text-slate-200">{s.pair}</span>
                      </div>
                      <span className="font-mono-num text-xs text-emerald-400">
                        {pct(s.wr)} <span className="text-slate-500">({s.games}g)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Interactive 2D Rift Map & Macro */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 font-display text-lg font-bold tracking-wide text-white uppercase">
                <Crosshair className="h-4 w-4 text-rose-400" />
                Early Macro Map (0–16m)
              </h3>
              <p className="text-xs text-slate-400">GRID X/Y early kills &amp; objective priorities</p>
            </div>

            <div className="flex rounded-lg border border-slate-700/80 bg-[#080E1A] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setMapTeam('opponent')}
                className={`rounded-md px-2.5 py-1 transition ${
                  mapTeam === 'opponent' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {opponent.name.split(' ')[0]}
              </button>
              <button
                type="button"
                onClick={() => setMapTeam('c9')}
                className={`rounded-md px-2.5 py-1 transition ${
                  mapTeam === 'c9' ? 'bg-[#00AEEF] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                C9 Kia
              </button>
            </div>
          </div>

          <SummonersRiftMap
            heatmap={activeMapTeam.macro.earlyKillHeatmap}
            teamName={activeMapTeam.name}
            accentColor={mapTeam === 'opponent' ? '#F43F5E' : '#00AEEF'}
          />

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#080E1A]/90 p-3">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Jungle Scuttle Bias
              </div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="bg-purple-500"
                  style={{ width: `${Math.round(activeMapTeam.macro.scuttleSide.top * 100)}%` }}
                />
                <div
                  className="bg-amber-400"
                  style={{ width: `${Math.round(activeMapTeam.macro.scuttleSide.bot * 100)}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono-num text-[11px]">
                <span className="text-purple-300">Top {pct(activeMapTeam.macro.scuttleSide.top)}</span>
                <span className="text-amber-300">Bot {pct(activeMapTeam.macro.scuttleSide.bot)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1A]/90 p-3">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                First Objectives
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono-num text-xs">
                <span className="text-purple-300">
                  Grub <strong>{pct(activeMapTeam.macro.firstVoidGrubRate)}</strong>
                </span>
                <span className="text-amber-300">
                  Drk <strong>{pct(activeMapTeam.macro.firstDragonRate)}</strong>
                </span>
              </div>
              <div className="mt-1 font-mono-num text-[11px] text-slate-400">
                Plates T/M/B: {pct(activeMapTeam.macro.plateShare.top)} / {pct(activeMapTeam.macro.plateShare.mid)} /{' '}
                {pct(activeMapTeam.macro.plateShare.bot)}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
