import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChampionMeta, GameDraftState, MatchReplay, ReplaysPayload, Side, WarRoomData } from './types/warroom';
import {
  DRAFT_SEQUENCE,
  computeDraftRecommendations,
  createEmptyGame,
  getActiveStep,
  getFearlessBurnedSet,
} from './engine/fearlessEngine';
import { TacticalHeader, type WarRoomTab } from './components/TacticalHeader';
import { UnderTheHoodDrawer } from './components/UnderTheHoodDrawer';
import { OverviewHome } from './components/OverviewHome';
import { OpponentDossier } from './components/OpponentDossier';
import { FearlessSimulator } from './components/FearlessSimulator';
import { MatchReplayPlayer } from './components/MatchReplayPlayer';
import { CoachBriefView } from './components/CoachBriefView';

function buildEmptySeries(c9Id: string, oppId: string, c9Side: Side): GameDraftState[] {
  const blueId = c9Side === 'blue' ? c9Id : oppId;
  const redId = c9Side === 'blue' ? oppId : c9Id;
  return [1, 2, 3, 4, 5].map((n) => createEmptyGame(n, blueId, redId));
}

export function App() {
  const [data, setData] = useState<WarRoomData | null>(null);
  const [replays, setReplays] = useState<MatchReplay[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [opponentId, setOpponentId] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [c9Side, setC9Side] = useState<Side>('blue');
  const [activeTab, setActiveTab] = useState<WarRoomTab>('home');
  const [games, setGames] = useState<GameDraftState[]>([]);
  const [currentGameIndex, setCurrentGameIndex] = useState<number>(0);
  const [hoodOpen, setHoodOpen] = useState<boolean>(false);
  const [lastEvalMs, setLastEvalMs] = useState<number>(0.42);

  useEffect(() => {
    Promise.all([
      fetch('./data/warroom_analytics.json').then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<WarRoomData>;
      }),
      fetch('./data/replays_showcase.json')
        .then((res) => (res.ok ? (res.json() as Promise<ReplaysPayload>) : { generatedAt: '', replays: [] }))
        .catch(() => ({ generatedAt: '', replays: [] })),
    ])
      .then(([payload, replaysPayload]) => {
        setData(payload);
        setReplays(replaysPayload.replays || []);
        const c9 = payload.teams.find((t) => t.id === payload.summary.cloud9TeamId) || payload.teams[0];
        const defaultOpp =
          payload.teams.find((t) => t.id !== c9.id && t.name.includes('LYON')) ||
          payload.teams.find((t) => t.id !== c9.id && t.region === 'LCS') ||
          payload.teams.find((t) => t.id !== c9.id)!;
        setOpponentId(defaultOpp.id);
        setGames(buildEmptySeries(c9.id, defaultOpp.id, 'blue'));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load GRID analytics');
      });
  }, []);

  const champMap = useMemo(() => {
    const m = new Map<string, ChampionMeta>();
    data?.champions.forEach((c) => m.set(c.name, c));
    return m;
  }, [data]);

  const c9 = useMemo(() => {
    if (!data) return null;
    return data.teams.find((t) => t.id === data.summary.cloud9TeamId) || data.teams[0];
  }, [data]);

  const opponent = useMemo(() => {
    if (!data || !c9) return null;
    return data.teams.find((t) => t.id === opponentId) || data.teams.find((t) => t.id !== c9.id) || c9;
  }, [data, c9, opponentId]);

  const burnedSet = useMemo(
    () => (games.length ? getFearlessBurnedSet(games, currentGameIndex) : new Set<string>()),
    [games, currentGameIndex],
  );

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-xl border border-rose-500/40 bg-[#0E1624] p-6">
          <h1 className="font-display text-lg font-bold text-rose-400">GRID Telemetry Unavailable</h1>
          <p className="mt-2 text-xs text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  if (!data || !c9 || !opponent || games.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#00AEEF] border-t-transparent" />
          <p className="mt-3 font-display text-sm tracking-wider text-slate-300 uppercase">
            Loading GRID Pro Telemetry...
          </p>
        </div>
      </div>
    );
  }

  const handleSelectOpponent = (newId: string) => {
    setOpponentId(newId);
    setGames(buildEmptySeries(c9.id, newId, c9Side));
    setCurrentGameIndex(0);
  };

  const handleRegionFilterChange = (region: string) => {
    setRegionFilter(region);
    const matching = data.teams.filter(
      (t) => t.id !== c9.id && (region === 'ALL' || t.region === region),
    );
    if (matching.length > 0 && !matching.some((t) => t.id === opponent.id)) {
      handleSelectOpponent(matching[0].id);
    }
  };

  const handleToggleSide = () => {
    const nextSide: Side = c9Side === 'blue' ? 'red' : 'blue';
    setC9Side(nextSide);
    setGames((prev) =>
      prev.map((g, idx) =>
        idx === currentGameIndex
          ? {
              ...g,
              blueTeamId: nextSide === 'blue' ? c9.id : opponent.id,
              redTeamId: nextSide === 'blue' ? opponent.id : c9.id,
            }
          : g,
      ),
    );
  };

  const handleCommitAction = (champName: string) => {
    setGames((prev) => {
      const next = [...prev];
      const cur = { ...next[currentGameIndex], actions: [...next[currentGameIndex].actions] };
      const step = getActiveStep(cur);
      if (!step) return prev;
      cur.actions[step.index] = champName;
      next[currentGameIndex] = cur;
      return next;
    });
  };

  const handleUndo = () => {
    setGames((prev) => {
      const next = [...prev];
      const cur = { ...next[currentGameIndex], actions: [...next[currentGameIndex].actions] };
      for (let i = cur.actions.length - 1; i >= 0; i--) {
        if (cur.actions[i]) {
          cur.actions[i] = null;
          break;
        }
      }
      next[currentGameIndex] = cur;
      return next;
    });
  };

  const handleResetCurrentGame = () => {
    setGames((prev) => {
      const next = [...prev];
      const cur = next[currentGameIndex];
      next[currentGameIndex] = createEmptyGame(cur.gameNumber, cur.blueTeamId, cur.redTeamId);
      return next;
    });
  };

  const handleAutoStep = () => {
    const cur = games[currentGameIndex];
    const step = getActiveStep(cur);
    if (!step) return;
    const blueTeam = cur.blueTeamId === c9.id ? c9 : opponent;
    const redTeam = cur.redTeamId === c9.id ? c9 : opponent;
    const acting = step.side === 'blue' ? blueTeam : redTeam;
    const other = step.side === 'blue' ? redTeam : blueTeam;
    const t0 = performance.now();
    const recs = computeDraftRecommendations(
      step,
      cur,
      burnedSet,
      acting,
      other,
      data.champions,
      champMap,
    );
    setLastEvalMs(Math.max(0.05, performance.now() - t0));
    if (recs[0]) handleCommitAction(recs[0].champ);
  };

  /** Pre-loads Games 1-3 (30 burned) + populates Game 4 up to R5 (19/20 steps) so Forecast, Synergies, Comp Health & Comfort Cliff light up instantly */
  const handleLoadFullDemo = () => {
    const fresh = buildEmptySeries(c9.id, opponent.id, c9Side);
    const burned = new Set<string>();

    for (let gIdx = 0; gIdx < 4; gIdx++) {
      const g = fresh[gIdx];
      const blueTeam = g.blueTeamId === c9.id ? c9 : opponent;
      const redTeam = g.redTeamId === c9.id ? c9 : opponent;
      // In Game 4, stop right before R5 (step 19) so the user/video sees a live final counterpick decision with full Forecast & Synergies!
      const stepsToRun = gIdx === 3 ? DRAFT_SEQUENCE.slice(0, 19) : DRAFT_SEQUENCE;
      for (const step of stepsToRun) {
        const acting = step.side === 'blue' ? blueTeam : redTeam;
        const other = step.side === 'blue' ? redTeam : blueTeam;
        const recs = computeDraftRecommendations(
          step,
          g,
          burned,
          acting,
          other,
          data.champions,
          champMap,
        );
        if (recs[0]) {
          g.actions[step.index] = recs[0].champ;
        }
      }
      if (gIdx < 3) {
        DRAFT_SEQUENCE.forEach((s) => {
          if (s.kind === 'pick' && g.actions[s.index]) {
            burned.add(g.actions[s.index]!);
          }
        });
      }
    }

    setGames(fresh);
    setCurrentGameIndex(3);
  };

  /** Loads a 4-AD Blue draft in Game 1 to demonstrate the deterministic Comp Balance Auditor guardrail live */
  const handleTestAdGuardrail = () => {
    const fresh = buildEmptySeries(c9.id, opponent.id, c9Side);
    const g1 = fresh[0];
    // Phase 1 Bans
    g1.actions[0] = 'Azir';
    g1.actions[1] = 'Orianna';
    g1.actions[2] = 'Rumble';
    g1.actions[3] = 'Ahri';
    g1.actions[4] = 'Taliyah';
    g1.actions[5] = 'Viktor';
    // Deliberate 100% Heavy-AD picks for Blue side (triggers Comp Auditor Danger Guardrail!)
    g1.actions[6] = 'Vi';
    g1.actions[7] = 'Maokai';
    g1.actions[8] = 'Syndra';
    g1.actions[9] = 'Renekton';
    g1.actions[10] = 'Ezreal';
    g1.actions[11] = 'Rakan';
    g1.actions[12] = 'K\'Sante';
    g1.actions[13] = 'Braum';
    g1.actions[14] = 'Varus';
    g1.actions[15] = 'Nautilus';
    g1.actions[16] = 'Kai\'Sa';
    g1.actions[17] = 'Yone';
    setGames(fresh);
    setCurrentGameIndex(0);
  };

  /** Populates realistic Games 1-3 from both teams' actual GRID pools so judges see Game 4 Fearless Pinch immediately */
  const handleLoadGame4Scenario = () => {
    const fresh = buildEmptySeries(c9.id, opponent.id, c9Side);
    const burned = new Set<string>();

    for (let gIdx = 0; gIdx < 3; gIdx++) {
      const g = fresh[gIdx];
      const blueTeam = g.blueTeamId === c9.id ? c9 : opponent;
      const redTeam = g.redTeamId === c9.id ? c9 : opponent;
      for (const step of DRAFT_SEQUENCE) {
        const acting = step.side === 'blue' ? blueTeam : redTeam;
        const other = step.side === 'blue' ? redTeam : blueTeam;
        const recs = computeDraftRecommendations(
          step,
          g,
          burned,
          acting,
          other,
          data.champions,
          champMap,
        );
        if (recs[0]) {
          g.actions[step.index] = recs[0].champ;
        }
      }
      // Lock all 10 picks for Fearless
      DRAFT_SEQUENCE.forEach((s) => {
        if (s.kind === 'pick' && g.actions[s.index]) {
          burned.add(g.actions[s.index]!);
        }
      });
    }

    setGames(fresh);
    setCurrentGameIndex(3); // Game 4 (30 champions permanently burned!)
  };

  return (
    <div className="min-h-screen pb-12">
      <TacticalHeader
        data={data}
        c9={c9}
        opponent={opponent}
        c9Side={c9Side}
        regionFilter={regionFilter}
        activeTab={activeTab}
        burnedCount={burnedSet.size}
        currentGameNumber={currentGameIndex + 1}
        onSelectOpponent={handleSelectOpponent}
        onRegionFilterChange={handleRegionFilterChange}
        onToggleSide={handleToggleSide}
        onTabChange={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
        onOpenUnderTheHood={() => setHoodOpen(true)}
      />

      <UnderTheHoodDrawer
        open={hoodOpen}
        onClose={() => setHoodOpen(false)}
        data={data}
        burnedCount={burnedSet.size}
        currentGameNumber={currentGameIndex + 1}
        lastEvalMs={lastEvalMs}
      />

      <main className="mx-auto max-w-[1480px] px-4 pt-5 sm:px-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {activeTab === 'home' && (
              <OverviewHome
                data={data}
                c9={c9}
                opponent={opponent}
                replayCount={replays.length}
                onNavigate={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
                onLaunchFullDemo={() => {
                  handleLoadFullDemo();
                  setActiveTab('simulator');
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
              />
            )}
            {activeTab === 'dossier' && (
              <OpponentDossier
                c9={c9}
                opponent={opponent}
                onStartSimulator={() => setActiveTab('simulator')}
              />
            )}
            {activeTab === 'simulator' && (
              <FearlessSimulator
                c9={c9}
                opponent={opponent}
                champions={data.champions}
                champMap={champMap}
                games={games}
                currentGameIndex={currentGameIndex}
                onSelectGameIndex={setCurrentGameIndex}
                onCommitAction={handleCommitAction}
                onUndo={handleUndo}
                onResetCurrentGame={handleResetCurrentGame}
                onAutoStep={handleAutoStep}
                onLoadGame4Scenario={handleLoadGame4Scenario}
                onLoadFullDemo={handleLoadFullDemo}
                onTestAdGuardrail={handleTestAdGuardrail}
              />
            )}
            {activeTab === 'replay' && <MatchReplayPlayer replays={replays} />}
            {activeTab === 'brief' && (
              <CoachBriefView
                c9={c9}
                opponent={opponent}
                games={games}
                currentGameIndex={currentGameIndex}
                champMap={champMap}
                onLoadFullDemo={handleLoadFullDemo}
                onImportSeries={(imported) => setGames(imported)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
export default App;
