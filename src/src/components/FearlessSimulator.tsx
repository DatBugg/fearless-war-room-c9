import { useMemo, useState } from 'react';
import {
  Lock,
  RotateCcw,
  Undo2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Search,
  FastForward,
  Flame,
  TrendingUp,
  Lightbulb,
  Info,
} from 'lucide-react';
import type {
  ChampionMeta,
  CompAudit,
  GameDraftState,
  Role,
  TeamAnalytics,
} from '../types/warroom';
import {
  DRAFT_SEQUENCE,
  auditComposition,
  computeDraftRecommendations,
  evaluateTeamPinch,
  forecastMatchEvolution,
  getActiveStep,
  getFearlessBurnedSet,
  getGamePicks,
} from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';
import { getChampionSplashUrl } from '../utils/ddragon';

interface FearlessSimulatorProps {
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  champions: ChampionMeta[];
  champMap: Map<string, ChampionMeta>;
  games: GameDraftState[];
  currentGameIndex: number;
  onSelectGameIndex: (idx: number) => void;
  onCommitAction: (champName: string) => void;
  onUndo: () => void;
  onResetCurrentGame: () => void;
  onAutoStep: () => void;
  onLoadGame4Scenario: () => void;
}

const ROLE_FILTERS: ('ALL' | Role)[] = ['ALL', 'Top', 'Jgl', 'Mid', 'Bot', 'Sup'];

function CompHealthMini({ audit, accent }: { audit: CompAudit; accent: 'blue' | 'red' }) {
  return (
    <div className="mt-4 rounded-xl bg-[#080E1A]/90 p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Comp Health</span>
        <span
          className={`text-xs font-bold ${accent === 'blue' ? 'text-[#00AEEF]' : 'text-rose-400'}`}
        >
          {audit.identity}
        </span>
      </div>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-800">
        <div className="bg-amber-400" style={{ width: `${audit.adPct}%` }} />
        <div className="bg-sky-400" style={{ width: `${audit.apPct}%` }} />
      </div>
      <div className="mt-1 flex justify-between font-mono-num text-[10px] text-slate-400">
        <span>AD {audit.adPct}%</span>
        <span>AP {audit.apPct}%</span>
      </div>
      <div className="mt-2.5 space-y-1.5">
        {audit.warnings.slice(0, 2).map((w, i) => (
          <div
            key={i}
            className={`flex items-start gap-1.5 text-[11px] leading-snug ${
              w.level === 'danger'
                ? 'text-rose-400'
                : w.level === 'warn'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
            }`}
          >
            {w.level === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>{w.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FearlessSimulator({
  c9,
  opponent,
  champions,
  champMap,
  games,
  currentGameIndex,
  onSelectGameIndex,
  onCommitAction,
  onUndo,
  onResetCurrentGame,
  onAutoStep,
  onLoadGame4Scenario,
}: FearlessSimulatorProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [lastActionMsg, setLastActionMsg] = useState<string | null>(null);

  const currentGame = games[currentGameIndex];
  const blueTeam = currentGame.blueTeamId === c9.id ? c9 : opponent;
  const redTeam = currentGame.redTeamId === c9.id ? c9 : opponent;

  const burnedSet = useMemo(
    () => getFearlessBurnedSet(games, currentGameIndex),
    [games, currentGameIndex],
  );
  const activeStep = useMemo(() => getActiveStep(currentGame), [currentGame]);

  const bluePicks = useMemo(() => getGamePicks(currentGame, 'blue'), [currentGame]);
  const redPicks = useMemo(() => getGamePicks(currentGame, 'red'), [currentGame]);

  const blueAudit = useMemo(() => auditComposition(bluePicks, champMap), [bluePicks, champMap]);
  const redAudit = useMemo(() => auditComposition(redPicks, champMap), [redPicks, champMap]);
  const forecast = useMemo(
    () => forecastMatchEvolution(bluePicks, redPicks, blueTeam, redTeam, champMap),
    [bluePicks, redPicks, blueTeam, redTeam, champMap],
  );

  const handleSelectChamp = (champName: string) => {
    if (activeStep) {
      const teamName = activeStep.side === 'blue' ? blueTeam.name : redTeam.name;
      const verb = activeStep.kind === 'ban' ? 'banned' : 'picked';
      setLastActionMsg(`${teamName} ${verb} ${champName} (${activeStep.label})`);
    }
    onCommitAction(champName);
  };

  const enemyPinch = useMemo(
    () => evaluateTeamPinch(opponent, burnedSet, currentGame),
    [opponent, burnedSet, currentGame],
  );

  const recommendations = useMemo(() => {
    if (!activeStep) return [];
    const actingTeam = activeStep.side === 'blue' ? blueTeam : redTeam;
    const otherTeam = activeStep.side === 'blue' ? redTeam : blueTeam;
    return computeDraftRecommendations(
      activeStep,
      currentGame,
      burnedSet,
      actingTeam,
      otherTeam,
      champions,
      champMap,
    ).slice(0, 4);
  }, [activeStep, blueTeam, redTeam, currentGame, burnedSet, champions, champMap]);

  const { bannedInCurrent, pickedInCurrent, usedInCurrent } = useMemo(() => {
    const banned = new Set<string>();
    const picked = new Set<string>();
    const used = new Set<string>();
    DRAFT_SEQUENCE.forEach((step) => {
      const champ = currentGame.actions[step.index];
      if (!champ) return;
      used.add(champ);
      if (step.kind === 'ban') banned.add(champ);
      else picked.add(champ);
    });
    return { bannedInCurrent: banned, pickedInCurrent: picked, usedInCurrent: used };
  }, [currentGame]);

  const filteredChampions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return champions.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q)) return false;
      if (roleFilter !== 'ALL' && !c.roles.includes(roleFilter)) return false;
      return true;
    });
  }, [champions, search, roleFilter]);

  return (
    <div className="space-y-5">
      {/* Clear 1-Line Guided Instruction Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0A1120] px-4 py-2.5 text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-[#00AEEF]" />
          <span>
            <strong className="text-white">How to use:</strong> Click{' '}
            <strong className="text-amber-300">Demo: Game 4 Pinch</strong> to simulate Games 1–3 automatically, or click
            any recommended champion to fill the blinking slot. Picks lock globally across all games!
          </span>
        </div>
        {lastActionMsg && (
          <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono-num text-[11px] font-bold text-emerald-300">
            ✓ {lastActionMsg}
          </span>
        )}
      </div>

      {/* Top Series Bar */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {games.map((g, idx) => {
            const picksDone = DRAFT_SEQUENCE.filter((s) => s.kind === 'pick' && g.actions[s.index]).length;
            const isActive = idx === currentGameIndex;
            return (
              <button
                key={g.gameNumber}
                type="button"
                onClick={() => onSelectGameIndex(idx)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? 'border-[#00AEEF] bg-[#00AEEF]/15 text-[#00AEEF]'
                    : 'border-slate-800 bg-[#080E1A] text-slate-400 hover:text-white'
                }`}
              >
                <span>G{g.gameNumber}</span>
                <span className="font-mono-num text-[10px] opacity-75">{picksDone}/10</span>
              </button>
            );
          })}
          <span className="ml-1 inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            {burnedSet.size} Fearless Locked
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadGame4Scenario}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            <Flame className="h-3.5 w-3.5" />
            Demo: Game 4 Pinch
          </button>
          <button
            type="button"
            onClick={onAutoStep}
            disabled={!activeStep}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00AEEF]/40 bg-[#00AEEF]/15 px-3.5 py-1.5 text-xs font-bold text-[#00AEEF] transition hover:bg-[#00AEEF]/25 disabled:opacity-40"
          >
            <FastForward className="h-3.5 w-3.5" />
            Auto-Step
          </button>
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#080E1A] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={onResetCurrentGame}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#080E1A] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Main 3-Column Broadcast Draft Board */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* BLUE SIDE (3 cols) */}
        <div className="glass-card rounded-2xl border-[#00AEEF]/30 p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="font-mono-num text-[10px] font-bold tracking-widest text-[#00AEEF]">BLUE SIDE</div>
              <h3 className="font-display text-lg font-bold text-white">{blueTeam.name}</h3>
            </div>
            <span className="rounded-lg bg-[#00AEEF]/15 px-2 py-1 font-mono-num text-xs font-bold text-[#00AEEF]">
              {Math.round(blueTeam.blueWr * 100)}%
            </span>
          </div>

          {/* Blue Bans (5 Portrait Squares) */}
          <div className="mb-4 flex items-center justify-between gap-1.5">
            {[0, 2, 4, 13, 15].map((stepIdx, i) => {
              const champ = currentGame.actions[stepIdx];
              const isTurn = activeStep?.index === stepIdx;
              return (
                <div
                  key={stepIdx}
                  className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border ${
                    isTurn
                      ? 'animate-pulse border-[#00AEEF] bg-[#00AEEF]/20 text-[#00AEEF]'
                      : 'border-slate-800 bg-[#080E1A]'
                  }`}
                  title={champ ? `Banned: ${champ}` : `Blue Ban ${i + 1}`}
                >
                  {champ ? (
                    <ChampionAvatar name={champ} size="md" banned className="border-0" />
                  ) : (
                    <span className="font-mono-num text-[10px] font-bold text-slate-600">B{i + 1}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Blue Picks (5 Visual Cards) */}
          <div className="space-y-2">
            {[6, 9, 10, 17, 18].map((stepIdx, i) => {
              const step = DRAFT_SEQUENCE[stepIdx];
              const champ = currentGame.actions[stepIdx];
              const meta = champ ? champMap.get(champ) : null;
              const isTurn = activeStep?.index === stepIdx;
              return (
                <div
                  key={stepIdx}
                  className={`relative flex items-center gap-3 overflow-hidden rounded-xl border p-2.5 transition ${
                    isTurn
                      ? 'border-[#00AEEF] bg-[#00AEEF]/15 shadow-[0_0_20px_rgba(0,174,239,0.22)]'
                      : champ
                        ? 'border-slate-700/80 bg-[#080E1A]'
                        : 'border-slate-800/70 bg-[#080E1A]/50'
                  }`}
                >
                  {champ && (
                    <img
                      src={getChampionSplashUrl(champ)}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-15"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3">
                    {champ ? (
                      <ChampionAvatar name={champ} size="md" />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-slate-700 font-mono-num text-xs font-bold text-[#00AEEF]">
                        {step.label}
                      </div>
                    )}
                    <div>
                      <div className={`text-sm font-bold ${champ ? 'text-white' : 'text-slate-500'}`}>
                        {champ || `Blue Pick ${i + 1}`}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {meta ? `${meta.roles[0]} · ${meta.dmg} · ${meta.tags[0] || ''}` : step.label}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <CompHealthMini audit={blueAudit} accent="blue" />
        </div>

        {/* CENTER GUIDED CONSOLE (6 cols) */}
        <div className="space-y-4 lg:col-span-6">
          {/* Guided Active Turn Banner */}
          <div
            className={`rounded-2xl border p-4 ${
              !activeStep
                ? 'border-emerald-500/40 bg-emerald-950/20'
                : activeStep.side === 'blue'
                  ? 'border-[#00AEEF]/40 bg-[#00AEEF]/10'
                  : 'border-rose-500/40 bg-rose-500/10'
            }`}
          >
            {activeStep ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-num text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                    Step {activeStep.index + 1} / 20 · Phase {activeStep.phase}
                  </div>
                  <h3 className="font-display text-lg font-bold text-white uppercase">
                    {activeStep.side === 'blue' ? blueTeam.name : redTeam.name} —{' '}
                    <span className={activeStep.side === 'blue' ? 'text-[#00AEEF]' : 'text-rose-400'}>
                      {activeStep.kind === 'ban' ? 'BAN' : 'PICK'} ({activeStep.label})
                    </span>
                  </h3>
                </div>
                <span className="text-xs text-slate-300">Click a top recommendation or portrait below</span>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-emerald-300 uppercase">
                  Game {currentGame.gameNumber} Complete — Ready for Game {Math.min(5, currentGame.gameNumber + 1)}!
                </h3>
                {currentGameIndex < 4 && (
                  <button
                    type="button"
                    onClick={() => onSelectGameIndex(currentGameIndex + 1)}
                    className="rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950"
                  >
                    Next Game →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Top 4 Coach Recommendations */}
          {activeStep && (
            <div className="glass-card rounded-2xl p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-[#00AEEF] uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                Top Coach Recommendations
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {recommendations.map((rec) => (
                  <button
                    key={rec.champ}
                    type="button"
                    onClick={() => handleSelectChamp(rec.champ)}
                    className="group flex items-start gap-3 rounded-xl border border-slate-800 bg-[#080E1A] p-3 text-left transition hover:border-[#00AEEF] hover:bg-[#0D1A2F]"
                  >
                    <ChampionAvatar name={rec.champ} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-bold text-white group-hover:text-[#00AEEF]">
                          {rec.champ}
                        </span>
                        <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-emerald-300">
                          {rec.role}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
                        {rec.reason}
                      </p>
                      {rec.burnWarning && (
                        <div className="mt-1.5 text-[10px] font-medium text-amber-300">
                          ⚠ {rec.burnWarning}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Visual Champion Portrait Grid (LoL Client Style) */}
          <div className="glass-card rounded-2xl p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search champion..."
                  className="w-full rounded-xl border border-slate-700/80 bg-[#080E1A] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-[#00AEEF] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1">
                {ROLE_FILTERS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      roleFilter === r
                        ? 'bg-[#00AEEF] text-slate-950'
                        : 'bg-[#080E1A] text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid max-h-[260px] grid-cols-5 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-7">
              {filteredChampions.map((c) => {
                const isBurned = burnedSet.has(c.name);
                const isBanned = bannedInCurrent.has(c.name);
                const isPicked = pickedInCurrent.has(c.name);
                const disabled = !activeStep || isBurned || usedInCurrent.has(c.name);
                return (
                  <button
                    key={c.name}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelectChamp(c.name)}
                    title={`${c.name} (${c.roles.join('/')}) · ${Math.round(c.presence * 100)}% pro presence`}
                    className={`group flex flex-col items-center rounded-xl p-1.5 transition ${
                      disabled
                        ? 'cursor-not-allowed opacity-60'
                        : 'hover:bg-[#00AEEF]/15'
                    }`}
                  >
                    <ChampionAvatar
                      name={c.name}
                      size="md"
                      locked={isBurned}
                      banned={isBanned}
                      dimmed={isPicked}
                      className={
                        isPicked
                          ? 'ring-2 ring-emerald-400/70'
                          : !disabled
                            ? 'group-hover:border-[#00AEEF]'
                            : ''
                      }
                    />
                    <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-slate-300">
                      {c.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RED SIDE (3 cols) */}
        <div className="glass-card rounded-2xl border-rose-500/30 p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="font-mono-num text-[10px] font-bold tracking-widest text-rose-400">RED SIDE</div>
              <h3 className="font-display text-lg font-bold text-white">{redTeam.name}</h3>
            </div>
            <span className="rounded-lg bg-rose-500/15 px-2 py-1 font-mono-num text-xs font-bold text-rose-400">
              {Math.round(redTeam.redWr * 100)}%
            </span>
          </div>

          {/* Red Bans (5 Portrait Squares) */}
          <div className="mb-4 flex items-center justify-between gap-1.5">
            {[1, 3, 5, 12, 14].map((stepIdx, i) => {
              const champ = currentGame.actions[stepIdx];
              const isTurn = activeStep?.index === stepIdx;
              return (
                <div
                  key={stepIdx}
                  className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border ${
                    isTurn
                      ? 'animate-pulse border-rose-500 bg-rose-500/20 text-rose-300'
                      : 'border-slate-800 bg-[#080E1A]'
                  }`}
                  title={champ ? `Banned: ${champ}` : `Red Ban ${i + 1}`}
                >
                  {champ ? (
                    <ChampionAvatar name={champ} size="md" banned className="border-0" />
                  ) : (
                    <span className="font-mono-num text-[10px] font-bold text-slate-600">R{i + 1}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Red Picks (5 Visual Cards) */}
          <div className="space-y-2">
            {[7, 8, 11, 16, 19].map((stepIdx, i) => {
              const step = DRAFT_SEQUENCE[stepIdx];
              const champ = currentGame.actions[stepIdx];
              const meta = champ ? champMap.get(champ) : null;
              const isTurn = activeStep?.index === stepIdx;
              return (
                <div
                  key={stepIdx}
                  className={`relative flex items-center gap-3 overflow-hidden rounded-xl border p-2.5 transition ${
                    isTurn
                      ? 'border-rose-500 bg-rose-500/15 shadow-[0_0_20px_rgba(244,63,94,0.22)]'
                      : champ
                        ? 'border-slate-700/80 bg-[#080E1A]'
                        : 'border-slate-800/70 bg-[#080E1A]/50'
                  }`}
                >
                  {champ && (
                    <img
                      src={getChampionSplashUrl(champ)}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-15"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3">
                    {champ ? (
                      <ChampionAvatar name={champ} size="md" />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-slate-700 font-mono-num text-xs font-bold text-rose-400">
                        {step.label}
                      </div>
                    )}
                    <div>
                      <div className={`text-sm font-bold ${champ ? 'text-white' : 'text-slate-500'}`}>
                        {champ || `Red Pick ${i + 1}`}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {meta ? `${meta.roles[0]} · ${meta.dmg} · ${meta.tags[0] || ''}` : step.label}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <CompHealthMini audit={redAudit} accent="red" />
        </div>
      </div>

      {/* Match Evolution Forecast, Synergies & Improvement Points */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 6 Cols: Early/Mid/Late Power Curve */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold tracking-wide text-white uppercase sm:text-base">
              <TrendingUp className="h-4 w-4 shrink-0 text-[#00AEEF]" />
              Match Evolution Forecast
            </h3>
            <div className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[11px] font-bold">
              <span className="text-[#00AEEF]">● {blueTeam.name}</span>
              <span className="text-rose-400">● {redTeam.name}</span>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-300">{forecast.evolutionSummary}</p>

          <div className="mt-4 grid grid-cols-3 gap-3">
            {(
              [
                ['Early (0–15m)', forecast.bluePower.early, forecast.redPower.early],
                ['Mid (15–25m)', forecast.bluePower.mid, forecast.redPower.mid],
                ['Late (25m+)', forecast.bluePower.late, forecast.redPower.late],
              ] as [string, number, number][]
            ).map(([label, bVal, rVal]) => (
              <div key={label} className="rounded-xl bg-[#080E1A] p-3">
                <div className="text-[11px] font-bold text-slate-400">{label}</div>
                <div className="mt-2 space-y-1.5">
                  <div>
                    <div className="flex justify-between font-mono-num text-[10px]">
                      <span className="text-[#00AEEF]">Blue</span>
                      <span className="font-bold text-white">{bVal}</span>
                    </div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-[#00AEEF]" style={{ width: `${bVal}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-mono-num text-[10px]">
                      <span className="text-rose-400">Red</span>
                      <span className="font-bold text-white">{rVal}</span>
                    </div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-rose-500" style={{ width: `${rVal}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 6 Cols: Active Synergies & Concrete Improvement Points */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-6">
          <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
            <Lightbulb className="h-4 w-4 text-amber-300" />
            Detected Synergies &amp; Points to Improve
          </h3>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#080E1A] p-3.5">
              <div className="text-[10px] font-bold tracking-wider text-[#00AEEF] uppercase">
                Active Synergies
              </div>
              <div className="mt-2 space-y-1.5 text-xs text-slate-200">
                {[...forecast.blueSynergies, ...forecast.redSynergies].length > 0 ? (
                  <>
                    {forecast.blueSynergies.map((s, i) => (
                      <div key={`b-${i}`} className="text-[#7DD3FC]">
                        • [Blue] {s}
                      </div>
                    ))}
                    {forecast.redSynergies.map((s, i) => (
                      <div key={`r-${i}`} className="text-rose-300">
                        • [Red] {s}
                      </div>
                    ))}
                  </>
                ) : (
                  <span className="text-slate-500">Pick 2+ champions to detect team &amp; GRID duo synergies.</span>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1A] p-3.5">
              <div className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                Points to Improve / Exploit
              </div>
              <div className="mt-2 space-y-1.5 text-xs text-amber-100">
                {forecast.improvementPoints.length > 0 ? (
                  forecast.improvementPoints.map((pt, i) => <div key={i}>• {pt}</div>)
                ) : (
                  <span className="text-slate-500">
                    Lock 2+ picks to generate live draft improvement &amp; counter-strategy callouts.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Visual Role Pinching & Comfort Cliff Strip */}
      <div className="glass-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold tracking-wide text-white uppercase">
              Enemy Comfort Cliff &amp; Role Pinching — {opponent.name}
            </h3>
            <p className="text-xs text-slate-400">
              Visual status of each opponent player&apos;s top 5 comfort picks (Lock icon = Fearless burned in prior games)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {enemyPinch.map((st) => (
            <div
              key={st.player.playerId}
              className={`rounded-xl border p-3.5 ${
                st.risk === 'CRITICAL'
                  ? 'border-rose-500/60 bg-rose-950/20'
                  : st.risk === 'HIGH'
                    ? 'border-amber-500/50 bg-amber-950/15'
                    : 'border-slate-800 bg-[#080E1A]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-bold text-[#00AEEF]">{st.player.role}</span>
                <span
                  className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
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
              <div className="mt-1 text-sm font-bold text-white">{st.player.name}</div>

              {/* Visual 5-Portrait Comfort Strip */}
              <div className="mt-3 flex items-center gap-1.5">
                {st.player.pool.slice(0, 5).map((c) => {
                  const isBurned = burnedSet.has(c.champ);
                  const isBanned = !isBurned && bannedInCurrent.has(c.champ);
                  const isPicked = !isBurned && pickedInCurrent.has(c.champ);
                  return (
                    <div key={c.champ} title={`${c.champ} (${c.games}g, ${Math.round(c.wr * 100)}% WR)`}>
                      <ChampionAvatar
                        name={c.champ}
                        size="sm"
                        locked={isBurned}
                        banned={isBanned}
                        dimmed={isPicked}
                        className={isPicked ? 'ring-2 ring-emerald-400/70' : ''}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
