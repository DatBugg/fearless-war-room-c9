import { useState } from 'react';
import { Copy, Check, Printer, Lock, AlertTriangle, CheckCircle2, Crosshair } from 'lucide-react';
import type { ChampionMeta, GameDraftState, Side, TeamAnalytics } from '../types/warroom';
import {
  auditComposition,
  evaluateTeamPinch,
  generateCoachBriefMarkdown,
  getFearlessBurnedSet,
  getGamePicks,
} from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';

interface CoachBriefViewProps {
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  games: GameDraftState[];
  currentGameIndex: number;
  champMap: Map<string, ChampionMeta>;
}

export function CoachBriefView({
  c9,
  opponent,
  games,
  currentGameIndex,
  champMap,
}: CoachBriefViewProps) {
  const [copied, setCopied] = useState(false);

  const curGame = games[currentGameIndex];
  const burned = getFearlessBurnedSet(games, currentGameIndex);
  const burnedList = Array.from(burned);
  const enemyPinch = evaluateTeamPinch(opponent, burned, curGame);
  const c9Side: Side = curGame.blueTeamId === c9.id ? 'blue' : 'red';
  const c9Picks = getGamePicks(curGame, c9Side);
  const c9Audit = auditComposition(c9Picks, champMap);

  const markdown = generateCoachBriefMarkdown(c9, opponent, games, currentGameIndex, champMap);
  const fearlessDelta = Math.round((opponent.g35Wr - opponent.g12Wr) * 100);
  const sideBias = opponent.macro.scuttleSide.top >= opponent.macro.scuttleSide.bot ? 'Top-Side (Grubs)' : 'Bot-Side (Drakes)';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header Banner */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <div className="font-mono-num text-[11px] font-bold tracking-widest text-[#00AEEF] uppercase">
            30-Second Between-Games Stage Sheet · Game {curGame.gameNumber}
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">
            {c9.name} <span className="text-sm font-semibold text-[#00AEEF]">({c9Side.toUpperCase()})</span>{' '}
            <span className="text-slate-500">vs.</span>{' '}
            <span className="text-rose-400">{opponent.name}</span>
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-300"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied for Discord/Notion!' : 'Copy Markdown'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#080E1A] px-4 py-2 text-xs font-semibold text-slate-200 hover:text-white"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* 2x2 Visual Executive Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Card 1: Priority Pinch Targets */}
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display text-base font-bold tracking-wide text-white uppercase">
            1. Priority Pinch Targets ({opponent.name})
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Players running out of pro-ready comfort picks in Game {curGame.gameNumber}
          </p>
          <div className="mt-4 space-y-2.5">
            {enemyPinch.map((st) => (
              <div
                key={st.player.playerId}
                className="flex items-center justify-between rounded-xl bg-[#080E1A] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-9 rounded bg-slate-800 py-0.5 text-center font-mono-num text-[10px] font-bold text-[#00AEEF]">
                    {st.player.role}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">{st.player.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {st.availableComfort.length}/5 comfort open
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-bold ${
                    st.risk === 'CRITICAL'
                      ? 'bg-rose-500/20 text-rose-300'
                      : st.risk === 'HIGH'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {st.risk} · {st.integrityPct}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Early Macro Gameplan */}
        <div className="glass-card rounded-2xl p-5">
          <h3 className="flex items-center gap-1.5 font-display text-base font-bold tracking-wide text-white uppercase">
            <Crosshair className="h-4 w-4 text-rose-400" />
            2. Early-Game Macro Callouts
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">Key GRID telemetry edges to call on comms</p>

          <div className="mt-4 space-y-3 text-sm">
            <div className="rounded-xl bg-[#080E1A] p-3.5">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Opponent Jungle Tempo
              </div>
              <div className="mt-1 font-bold text-white">
                Skews <span className="text-purple-300">{sideBias}</span> (Top{' '}
                {Math.round(opponent.macro.scuttleSide.top * 100)}% vs Bot{' '}
                {Math.round(opponent.macro.scuttleSide.bot * 100)}%)
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1A] p-3.5">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Objective Priority
              </div>
              <div className="mt-1 flex items-center justify-between font-mono-num text-xs text-slate-200">
                <span>First Blood: {Math.round(opponent.macro.firstBloodRate * 100)}%</span>
                <span>First Grubs: {Math.round(opponent.macro.firstVoidGrubRate * 100)}%</span>
                <span>First Drake: {Math.round(opponent.macro.firstDragonRate * 100)}%</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1A] p-3.5">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Deep Series Resilience
              </div>
              <div className="mt-1 text-xs text-slate-200">
                {opponent.name} shifts{' '}
                <strong className={fearlessDelta < 0 ? 'text-emerald-400' : 'text-amber-300'}>
                  {fearlessDelta >= 0 ? `+${fearlessDelta}%` : `${fearlessDelta}%`}
                </strong>{' '}
                from Games 1–2 ({Math.round(opponent.g12Wr * 100)}%) to Games 3–5 ({Math.round(opponent.g35Wr * 100)}%).
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Current C9 Comp Audit */}
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display text-base font-bold tracking-wide text-white uppercase">
            3. {c9.name} Comp Audit (Game {curGame.gameNumber})
          </h3>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {c9Picks.length > 0 ? (
              c9Picks.map((p) => (
                <div key={p} className="flex items-center gap-1.5 rounded-lg bg-[#080E1A] pr-2.5 pl-1 py-1">
                  <ChampionAvatar name={p} size="xs" />
                  <span className="text-xs font-bold text-white">{p}</span>
                </div>
              ))
            ) : (
              <span className="text-xs text-slate-500">Draft picks not locked yet for Game {curGame.gameNumber}.</span>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {c9Audit.warnings.map((w, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 rounded-xl bg-[#080E1A] p-3 text-xs ${
                  w.level === 'danger'
                    ? 'text-rose-400'
                    : w.level === 'warn'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {w.level === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{w.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 4: Fearless Burned Ledger */}
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 font-display text-base font-bold tracking-wide text-white uppercase">
              <Lock className="h-4 w-4 text-amber-400" />
              4. Globally Burned Champions ({burnedList.length})
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Locked out permanently from Games 1–{Math.max(1, curGame.gameNumber - 1)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {burnedList.length > 0 ? (
              burnedList.map((c) => (
                <div
                  key={c}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-[#080E1A] pr-2 pl-1 py-1"
                  title={c}
                >
                  <ChampionAvatar name={c} size="xs" locked />
                  <span className="text-[11px] font-medium text-amber-100/90">{c}</span>
                </div>
              ))
            ) : (
              <span className="text-xs text-slate-500">
                No champions burned yet — advance past Game 1 or click &quot;Demo: Game 4 Pinch&quot; in the Simulator.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
