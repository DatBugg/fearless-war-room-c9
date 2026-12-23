import { useState } from 'react';
import {
  ArrowRight,
  Crosshair,
  Flame,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { TeamAnalytics } from '../types/warroom';
import { ChampionAvatar } from './ChampionAvatar';
import { SummonersRiftMap } from './SummonersRiftMap';

interface OpponentDossierProps {
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  onStartSimulator: () => void;
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function OpponentDossier({ c9, opponent, onStartSimulator }: OpponentDossierProps) {
  const [mapTeam, setMapTeam] = useState<'opponent' | 'c9'>('opponent');

  const oppSideDelta = Math.round((opponent.blueWr - opponent.redWr) * 100);
  const oppFearlessDelta = Math.round((opponent.g35Wr - opponent.g12Wr) * 100);

  // Identify the enemy player with the shallowest champion pool as primary Pinch Target
  const shallowestPlayer = [...opponent.roster].sort((a, b) => a.uniqueChamps - b.uniqueChamps)[0];
  const topB1 = opponent.draftDna.b1Picks[0]?.champ;
  const sideCallout =
    oppSideDelta >= 8
      ? `${opponent.name} drops ${oppSideDelta}% WR on Red Side — force them Red or deny ${topB1 || 'their B1'}.`
      : `Balanced Blue/Red WR — focus on Game 3+ pool pinching.`;

  const activeMapTeam = mapTeam === 'opponent' ? opponent : c9;

  return (
    <div className="space-y-8">
      {/* 1. Hero Matchup Verdict Banner */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#00AEEF]/10 blur-3xl" />

        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00AEEF]/30 bg-[#00AEEF]/10 px-3 py-1 text-[11px] font-bold tracking-wider text-[#00AEEF] uppercase">
              Pre-Match Tactical Verdict · {opponent.region}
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

        {/* 4 Clean Executive Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-5 lg:grid-cols-4">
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
              Early Tempo (Avg {opponent.avgDurationMin}m)
            </div>
            <div className="mt-1 flex items-baseline gap-3 font-mono-num text-sm">
              <span className="text-slate-200">
                FB <strong className="text-white">{pct(opponent.macro.firstBloodRate)}</strong>
              </span>
              <span className="text-purple-300">
                Grubs <strong>{opponent.macro.avgVoidGrubs}</strong>
              </span>
              <span className="text-amber-300">
                Drk <strong>{opponent.macro.avgDragons}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Opponent 5-Player Visual Portrait Strip */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide text-white uppercase">
              {opponent.name} Roster &amp; Comfort Pools
            </h3>
            <p className="text-xs text-slate-400">
              Top 4 signature picks per player — shallow pools collapse first in Fearless Games 3–5
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {opponent.roster.map((player) => {
            const isPinchTarget = shallowestPlayer && player.playerId === shallowestPlayer.playerId;
            return (
              <div
                key={player.playerId}
                className={`glass-card flex flex-col justify-between rounded-2xl p-4 transition ${
                  isPinchTarget ? 'ring-1 ring-amber-400/50' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-[#00AEEF]/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#00AEEF]">
                      {player.role}
                    </span>
                    {isPinchTarget ? (
                      <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        PINCH TARGET
                      </span>
                    ) : (
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {player.uniqueChamps} champs
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-base font-bold text-white">{player.name}</div>
                  <div className="text-[11px] text-slate-400">{player.games} GRID pro games</div>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-1.5">
                  {player.pool.slice(0, 4).map((c) => (
                    <div key={c.champ} className="flex flex-col items-center text-center" title={`${c.champ}: ${c.games}g (${pct(c.wr)} WR)`}>
                      <ChampionAvatar name={c.champ} size="md" />
                      <span
                        className={`mt-1 font-mono-num text-[10px] font-bold ${
                          c.wr >= 0.55 ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {pct(c.wr)}
                      </span>
                      <span className="font-mono-num text-[9px] text-slate-500">{c.games}g</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Draft DNA + Interactive 2D Summoner's Rift Tactical Map */}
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
                    className="flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 pr-2.5 pl-1 py-1"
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

            {/* Map Team Toggle */}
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

          {/* Compact Macro Bars */}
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
