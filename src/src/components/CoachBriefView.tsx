import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Check,
  Printer,
  Download,
  Upload,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  ShieldAlert,
  Swords,
  Table2,
  NotebookPen,
} from 'lucide-react';
import type { ChampionMeta, GameDraftState, Role, Side, TeamAnalytics } from '../types/warroom';
import {
  auditComposition,
  computeDraftWinProbability,
  evaluateTeamPinch,
  generateCoachBriefMarkdown,
  getFearlessBurnedSet,
  getGameBans,
  getGamePicks,
} from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';
import { RoleIcon } from './MonsterIcons';
import { LiquidCompareBar } from './LiquidCharts';
import { getChampionSplashUrl } from '../utils/ddragon';

interface CoachBriefViewProps {
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  games: GameDraftState[];
  currentGameIndex: number;
  champMap: Map<string, ChampionMeta>;
  onLoadFullDemo?: () => void;
  onImportSeries?: (importedGames: GameDraftState[]) => void;
}

const ROLES: Role[] = ['Top', 'Jgl', 'Mid', 'Bot', 'Sup'];

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function CoachBriefView({
  c9,
  opponent,
  games,
  currentGameIndex,
  champMap,
  onLoadFullDemo,
  onImportSeries,
}: CoachBriefViewProps) {
  const [copied, setCopied] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number>(currentGameIndex);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const curGame = games[selectedIdx] || games[currentGameIndex];
  const noteKey = `fearless_warroom_note_${opponent.id}_g${curGame.gameNumber}`;
  const [coachNote, setCoachNote] = useState<string>(() => {
    try {
      return localStorage.getItem(noteKey) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      setCoachNote(localStorage.getItem(noteKey) || '');
    } catch {
      setCoachNote('');
    }
  }, [noteKey]);

  const handleNoteChange = (val: string) => {
    setCoachNote(val);
    try {
      localStorage.setItem(noteKey, val);
    } catch {
      // ignore storage quota errors
    }
  };
  const blueTeam = curGame.blueTeamId === c9.id ? c9 : opponent;
  const redTeam = curGame.redTeamId === c9.id ? c9 : opponent;
  const c9Side: Side = curGame.blueTeamId === c9.id ? 'blue' : 'red';

  const burned = useMemo(() => getFearlessBurnedSet(games, selectedIdx), [games, selectedIdx]);
  const burnedList = Array.from(burned);
  const enemyPinch = useMemo(
    () => evaluateTeamPinch(opponent, burned, curGame),
    [opponent, burned, curGame],
  );
  const c9Picks = getGamePicks(curGame, c9Side);
  const c9Audit = auditComposition(c9Picks, champMap);
  const winProb = useMemo(
    () => computeDraftWinProbability(curGame, burned, blueTeam, redTeam, champMap),
    [curGame, burned, blueTeam, redTeam, champMap],
  );

  const markdown = useMemo(
    () => generateCoachBriefMarkdown(c9, opponent, games, selectedIdx, champMap),
    [c9, opponent, games, selectedIdx, champMap],
  );

  const fearlessDelta = Math.round((opponent.g35Wr - opponent.g12Wr) * 100);
  const sideBias =
    opponent.macro.scuttleSide.top >= opponent.macro.scuttleSide.bot
      ? 'Top-Side (Voidgrubs)'
      : 'Bot-Side (Dragons)';

  // Build Phase 1 / Phase 2 Ban Priority Matrix from opponent's actual comfort + respect bans + B1 DNA
  const banPriorityMatrix = useMemo(() => {
    const curBans = new Set([
      ...getGameBans(curGame, 'blue'),
      ...getGameBans(curGame, 'red'),
    ]);
    const respectMap = new Map(opponent.draftDna.bansAgainst.map((b) => [b.champ, b.count]));
    const b1Set = new Set(opponent.draftDna.b1Picks.slice(0, 4).map((b) => b.champ));

    const candidates: {
      champ: string;
      player: string;
      role: Role;
      games: number;
      wr: number;
      respectBans: number;
      status: 'OPEN' | 'BURNED' | 'BANNED';
      phase: 'Phase 1' | 'Phase 2';
      directive: string;
      score: number;
    }[] = [];

    const seen = new Set<string>();
    for (const pl of opponent.roster) {
      for (const c of pl.pool.slice(0, 4)) {
        if (seen.has(c.champ)) continue;
        seen.add(c.champ);
        const respectBans = respectMap.get(c.champ) || 0;
        const isB1 = b1Set.has(c.champ);
        const status: 'OPEN' | 'BURNED' | 'BANNED' = burned.has(c.champ)
          ? 'BURNED'
          : curBans.has(c.champ)
            ? 'BANNED'
            : 'OPEN';

        const isPinchedPlayer = enemyPinch.some(
          (p) => p.player.playerId === pl.playerId && p.risk !== 'STABLE',
        );

        let directive = 'Respect Ban (High Comfort WR)';
        let phase: 'Phase 1' | 'Phase 2' = 'Phase 2';
        if (status === 'BURNED') {
          directive = 'Already Fearless-Locked — save ban slot!';
          phase = 'Phase 2';
        } else if (isB1) {
          directive = curGame.gameNumber <= 2 ? 'MUST BAN P1 or First-Pick Steal' : 'MUST BAN P1 (Denies B1)';
          phase = 'Phase 1';
        } else if (isPinchedPlayer) {
          directive = `PINCH BAN — starves ${pl.name}'s remaining pool`;
          phase = 'Phase 2';
        } else if (curGame.gameNumber <= 2 && c.games >= 5) {
          directive = 'Trade to Burn in G1–2 (removes for G3–5)';
          phase = 'Phase 1';
        } else if (respectBans >= 4) {
          directive = `League-wide must-ban (${respectBans}x banned vs ${opponent.name})`;
          phase = 'Phase 1';
        }

        const score = c.games * 3 + c.wr * 25 + respectBans * 2.5 + (isB1 ? 18 : 0) + (status === 'OPEN' ? 15 : -25);
        candidates.push({
          champ: c.champ,
          player: pl.name,
          role: pl.role,
          games: c.games,
          wr: c.wr,
          respectBans,
          status,
          phase,
          directive,
          score,
        });
      }
    }

    return candidates.sort((a, b) => b.score - a.score).slice(0, 6);
  }, [opponent, burned, curGame, enemyPinch]);

  // Build 5v5 Lane & Jungle Gameplan from real player stats
  const laneGameplan = useMemo(() => {
    return ROLES.map((role) => {
      const c9Pl = c9.roster.find((p) => p.role === role);
      const oppPl = opponent.roster.find((p) => p.role === role);
      const c9Dpm = c9Pl?.stats?.dpm ?? 0;
      const oppDpm = oppPl?.stats?.dpm ?? 0;
      const c9Gpm = c9Pl?.stats?.gpm ?? 0;
      const oppGpm = oppPl?.stats?.gpm ?? 0;
      const oppFwd = oppPl?.stats?.fwdPct ?? 0.5;
      const pinch = enemyPinch.find((p) => p.player.role === role);

      let call = 'EVEN LANE — Play to Jungle Tempo';
      let badge: 'STRONG-SIDE' | 'WEAK-SIDE' | 'PINCH TARGET' | 'NEUTRALIZE' = 'NEUTRALIZE';

      if (pinch && pinch.risk === 'CRITICAL') {
        badge = 'PINCH TARGET';
        call = `Force off-comfort (${pinch.availableComfort.length}/5 open) and punish early wave states.`;
      } else if (c9Dpm - oppDpm >= 60 || c9Gpm - oppGpm >= 25) {
        badge = 'STRONG-SIDE';
        call = `${c9Pl?.name || 'C9'} holds +${Math.round(c9Dpm - oppDpm)} DPM / +${Math.round(c9Gpm - oppGpm)} GPM edge — funnel prio & plates here.`;
      } else if (oppDpm - c9Dpm >= 60 || oppFwd >= 0.54) {
        badge = 'WEAK-SIDE';
        call = `${oppPl?.name || 'Enemy'} plays high-pressure (${pct(oppFwd)} FWD, ${Math.round(oppDpm)} DPM) — draft safe waveclear & counter-gank.`;
      } else {
        badge = 'NEUTRALIZE';
        call = `Even statistical lane (${Math.round(c9Dpm)} vs ${Math.round(oppDpm)} DPM) — win via ${sideBias} objective setup.`;
      }

      return { role, c9Pl, oppPl, badge, call, pinch };
    });
  }, [c9, opponent, enemyPinch, sideBias]);

  const handleCopy = async () => {
    try {
      const fullMd = coachNote.trim()
        ? `${markdown}\n\n## 5. Stage Coach Notes (Game ${curGame.gameNumber})\n${coachNote.trim()}\n`
        : markdown;
      await navigator.clipboard.writeText(fullMd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      matchup: `${c9.name} vs ${opponent.name}`,
      gameNumber: curGame.gameNumber,
      c9Side,
      coachNote: coachNote.trim(),
      winProbability: {
        blueTeam: blueTeam.name,
        blueProb: winProb.blueProb,
        redTeam: redTeam.name,
        redProb: winProb.redProb,
        factors: winProb.factors,
      },
      banPriorityMatrix,
      burnedChampions: burnedList,
      rawGames: games,
      seriesLedger: games.map((g) => ({
        gameNumber: g.gameNumber,
        blueBans: getGameBans(g, 'blue'),
        bluePicks: getGamePicks(g, 'blue'),
        redBans: getGameBans(g, 'red'),
        redPicks: getGamePicks(g, 'red'),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fearless-war-dossier-g${curGame.gameNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(parsed.rawGames) && parsed.rawGames.length === 5 && onImportSeries) {
          onImportSeries(parsed.rawGames);
        }
        if (typeof parsed.coachNote === 'string') {
          handleNoteChange(parsed.coachNote);
        }
        setImportStatus(`Restored dossier (${file.name})`);
        setTimeout(() => setImportStatus(null), 3500);
      } catch {
        setImportStatus('Invalid JSON dossier file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header Banner + Game Switcher + Export Controls with Splash Art */}
      <div className="glass-card relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl p-6">
        <img
          src={getChampionSplashUrl(banPriorityMatrix[0]?.champ || 'Vi')}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_22%] opacity-16 mix-blend-luminosity"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B13] via-[#070B13]/85 to-[#070B13]/45" />
        <div className="relative z-10">
          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-[11px] font-bold tracking-widest text-[#00AEEF] uppercase">
              Stage-Ready Coach War Dossier · Game {curGame.gameNumber}
            </span>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono-num text-[10px] font-bold text-slate-300">
              Projected: {blueTeam.name} {winProb.blueProb.toFixed(1)}% vs {redTeam.name} {winProb.redProb.toFixed(1)}%
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">
            {c9.name} <span className="text-sm font-semibold text-[#00AEEF]">({c9Side.toUpperCase()})</span>{' '}
            <span className="text-slate-500">vs.</span>{' '}
            <span className="text-rose-400">{opponent.name}</span>
          </h2>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          {/* Quick Game Selector inside Coach Sheet */}
          <div className="flex rounded-xl border border-slate-700/80 bg-[#080E1A] p-0.5">
            {games.map((g, idx) => (
              <button
                key={g.gameNumber}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-bold transition ${
                  idx === selectedIdx
                    ? 'bg-[#00AEEF] text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                G{g.gameNumber}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-300"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy MD'}
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#080E1A] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-[#00AEEF] hover:text-white"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJsonFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#080E1A] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-400 hover:text-white"
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#080E1A] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
        </div>
      </div>

      {importStatus && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 font-mono-num text-xs font-bold text-emerald-300">
          ✓ {importStatus}
        </div>
      )}

      {/* Section 1: Phase 1 & Phase 2 Ban Priority Matrix */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              1. Ban Priority Matrix — {opponent.name} (Game {curGame.gameNumber})
            </h3>
            <p className="text-xs text-slate-400">
              Ranks top opponent threats by GRID comfort WR, B1 priority, league respect-bans, and Fearless Economy of Bans
            </p>
          </div>
          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono-num text-xs font-bold text-amber-300">
            {burnedList.length} Globally Burned
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <th className="px-3 py-2">Champion</th>
                <th className="px-3 py-2">Target Player</th>
                <th className="px-3 py-2 text-right">GRID Record</th>
                <th className="px-3 py-2 text-right">Respect Bans</th>
                <th className="px-3 py-2 text-center">Window</th>
                <th className="px-3 py-2 text-center">Status</th>
                <th className="px-3 py-2">Coach Directive</th>
              </tr>
            </thead>
            <tbody>
              {banPriorityMatrix.map((row) => (
                <tr key={row.champ} className="border-t border-slate-800/70 text-xs">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <ChampionAvatar
                        name={row.champ}
                        size="sm"
                        locked={row.status === 'BURNED'}
                        banned={row.status === 'BANNED'}
                      />
                      <span className="font-bold text-white">{row.champ}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#00AEEF]">
                      {row.role}
                    </span>{' '}
                    <span className="ml-1 font-semibold text-slate-200">{row.player}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num">
                    <span className={row.wr >= 0.55 ? 'font-bold text-emerald-400' : 'text-slate-300'}>
                      {pct(row.wr)}
                    </span>{' '}
                    <span className="text-slate-500">({row.games}g)</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num text-amber-300">
                    {row.respectBans}x
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                        row.phase === 'Phase 1'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {row.phase}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                        row.status === 'OPEN'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : row.status === 'BURNED'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-200">{row.directive}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: 5v5 Lane & Jungle Gameplan */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
              <Swords className="h-4 w-4 text-[#00AEEF]" />
              2. 5v5 Lane &amp; Jungle Gameplan (Strong-Side vs. Weak-Side)
            </h3>
            <p className="text-xs text-slate-400">
              Automatically assigns lane priority from GRID player DPM, GPM, Forward%, and Fearless pool pinch status
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="flex items-center gap-1">
              <Crosshair className="h-3.5 w-3.5 text-rose-400" />
              Enemy Jungle Bias: <strong className="text-purple-300">{sideBias}</strong>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2 text-[#00AEEF]">{c9.name}</th>
                <th className="px-3 py-2 text-rose-400">{opponent.name}</th>
                <th className="px-3 py-2 text-center">Assignment</th>
                <th className="px-3 py-2">Actionable On-Stage Call</th>
              </tr>
            </thead>
            <tbody>
              {laneGameplan.map((row) => (
                <tr key={row.role} className="border-t border-slate-800/70 text-xs">
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 rounded bg-[#00AEEF]/12 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#00AEEF]">
                      <RoleIcon role={row.role} className="h-3.5 w-3.5" />
                      {row.role}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-white">{row.c9Pl?.name || '—'}</div>
                    <div className="font-mono-num text-[10px] text-slate-400">
                      {row.c9Pl?.stats
                        ? `${Math.round(row.c9Pl.stats.dpm)} DPM · ${Math.round(row.c9Pl.stats.gpm)} GPM · ${row.c9Pl.stats.kda.toFixed(1)} KDA`
                        : '—'}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-white">{row.oppPl?.name || '—'}</div>
                    <div className="font-mono-num text-[10px] text-slate-400">
                      {row.oppPl?.stats
                        ? `${Math.round(row.oppPl.stats.dpm)} DPM · ${Math.round(row.oppPl.stats.gpm)} GPM · ${pct(row.oppPl.stats.fwdPct)} FWD`
                        : '—'}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`inline-block rounded-lg px-2.5 py-1 font-mono-num text-[10px] font-bold ${
                        row.badge === 'STRONG-SIDE'
                          ? 'bg-[#00AEEF]/20 text-[#00AEEF]'
                          : row.badge === 'PINCH TARGET'
                            ? 'bg-rose-500/20 text-rose-300'
                            : row.badge === 'WEAK-SIDE'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {row.badge}
                    </span>
                    <div className="mt-1.5 min-w-[140px]">
                      <LiquidCompareBar
                        label="DPM"
                        blueVal={row.c9Pl?.stats?.dpm ?? 400}
                        redVal={row.oppPl?.stats?.dpm ?? 400}
                        blueText={`${Math.round(row.c9Pl?.stats?.dpm ?? 0)}`}
                        redText={`${Math.round(row.oppPl?.stats?.dpm ?? 0)}`}
                        heightClass="h-1.5"
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3 text-slate-200">{row.call}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Full Bo5 Series Draft Ledger (Games 1–5) */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
              <Table2 className="h-4 w-4 text-emerald-400" />
              3. Full Bo5 Series Draft Ledger (Games 1–5)
            </h3>
            <p className="text-xs text-slate-400">
              Tracks every pick &amp; ban drafted in Fearless Draft across Games 1–5
            </p>
          </div>
          {onLoadFullDemo && (
            <button
              type="button"
              onClick={() => {
                onLoadFullDemo();
                setSelectedIdx(3);
              }}
              className="rounded-lg bg-[#00AEEF]/15 px-3 py-1.5 text-xs font-bold text-[#00AEEF] transition hover:bg-[#00AEEF] hover:text-slate-950"
            >
              Auto-Simulate Bo5 Series (G1–G4)
            </button>
          )}
        </div>

        {games.every((g) => getGamePicks(g, 'blue').length === 0 && getGamePicks(g, 'red').length === 0) ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-[#080E1A]/70 px-6 py-8 text-center">
            <div className="text-sm font-bold text-white">No Bo5 Draft Simulated Yet</div>
            <p className="mt-1 max-w-md text-xs text-slate-400">
              This ledger fills automatically as you draft in <strong>2. Fearless Draft</strong> — or click below to
              simulate Games 1–4 right now using real Cloud9 Kia &amp; {opponent.name} GRID champion pools.
            </p>
            {onLoadFullDemo && (
              <button
                type="button"
                onClick={() => {
                  onLoadFullDemo();
                  setSelectedIdx(3);
                }}
                className="mt-4 rounded-xl bg-[#00AEEF] px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-300"
              >
                Auto-Simulate Bo5 Series (G1–G4) Now
              </button>
            )}
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <th className="px-3 py-2">Game</th>
                <th className="px-3 py-2 text-[#00AEEF]">Blue Picks</th>
                <th className="px-3 py-2 text-rose-400">Red Picks</th>
                <th className="px-3 py-2">Bans (B / R)</th>
                <th className="px-3 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g, idx) => {
                const bPicks = getGamePicks(g, 'blue');
                const rPicks = getGamePicks(g, 'red');
                const bBans = getGameBans(g, 'blue');
                const rBans = getGameBans(g, 'red');
                const isSelected = idx === selectedIdx;
                return (
                  <tr
                    key={g.gameNumber}
                    onClick={() => setSelectedIdx(idx)}
                    className={`cursor-pointer border-t border-slate-800/70 text-xs transition ${
                      isSelected ? 'bg-[#00AEEF]/10' : 'hover:bg-[#0D1A2F]/50'
                    }`}
                  >
                    <td className="px-3 py-2.5 font-mono-num font-bold text-white">
                      G{g.gameNumber}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {bPicks.length > 0 ? (
                          bPicks.map((ch) => (
                            <span
                              key={ch}
                              className="inline-flex items-center gap-1 rounded bg-[#080E1A] pr-1.5 pl-0.5 py-0.5 text-[10px] text-sky-200"
                            >
                              <ChampionAvatar name={ch} size="xs" />
                              {ch}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {rPicks.length > 0 ? (
                          rPicks.map((ch) => (
                            <span
                              key={ch}
                              className="inline-flex items-center gap-1 rounded bg-[#080E1A] pr-1.5 pl-0.5 py-0.5 text-[10px] text-rose-200"
                            >
                              <ChampionAvatar name={ch} size="xs" />
                              {ch}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono-num text-[11px] text-slate-400">
                      {bBans.length + rBans.length > 0
                        ? `${bBans.length}B / ${rBans.length}R`
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-[11px]">
                      {bPicks.length + rPicks.length === 10 ? (
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-300">
                          COMPLETE
                        </span>
                      ) : bPicks.length + rPicks.length > 0 ? (
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                          IN DRAFT ({bPicks.length + rPicks.length}/10)
                        </span>
                      ) : (
                        <span className="text-slate-500">EMPTY</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>

      {/* Section 4: Current Comp Audit + Macro Edge + Burned Pool */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display text-base font-bold tracking-wide text-white uppercase">
            4. {c9.name} Comp Audit &amp; Series Shift (G{curGame.gameNumber})
          </h3>
          <div className="mt-2 text-xs text-slate-400">
            {opponent.name} shifts{' '}
            <strong className={fearlessDelta < 0 ? 'text-emerald-400' : 'text-amber-300'}>
              {fearlessDelta >= 0 ? `+${fearlessDelta}%` : `${fearlessDelta}%`}
            </strong>{' '}
            from Games 1–2 ({pct(opponent.g12Wr)}) to Games 3–5 ({pct(opponent.g35Wr)}).
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {c9Picks.length > 0 ? (
              c9Picks.map((p) => (
                <div key={p} className="flex items-center gap-1.5 rounded-lg bg-[#080E1A] py-1 pr-2.5 pl-1">
                  <ChampionAvatar name={p} size="xs" />
                  <span className="text-xs font-bold text-white">{p}</span>
                </div>
              ))
            ) : (
              <span className="text-xs text-slate-500">
                Lock picks in Fearless Draft (or click Full Demo) to audit Game {curGame.gameNumber}.
              </span>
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

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 font-display text-base font-bold tracking-wide text-white uppercase">
              <Lock className="h-4 w-4 text-amber-400" />
              5. Globally Burned Champions ({burnedList.length})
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
                  className="flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-[#080E1A] py-1 pr-2 pl-1"
                  title={c}
                >
                  <ChampionAvatar name={c} size="xs" locked />
                  <span className="text-[11px] font-medium text-amber-100/90">{c}</span>
                </div>
              ))
            ) : (
              <span className="text-xs text-slate-500">
                No champions burned yet — advance past Game 1 or click &quot;Full Demo (G4 R5)&quot; in Fearless Draft.
              </span>
            )}
          </div>
        </div>
      </div>
      {/* Section 5: Persisted Stage Coach Notes (Closed-Loop Write-Back) */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-wide text-white uppercase">
            <NotebookPen className="h-4 w-4 text-[#00AEEF]" />
            6. Stage Coach Notes — Game {curGame.gameNumber} (Auto-Saved &amp; Included in Export)
          </h3>
          <span className="font-mono-num text-[10px] text-emerald-400">LOCALSTORAGE SYNC · ON</span>
        </div>
        <textarea
          value={coachNote}
          onChange={(e) => handleNoteChange(e.target.value)}
          rows={3}
          placeholder={`Write between-game tactical reminders for Cloud9 Kia vs ${opponent.name} (Game ${curGame.gameNumber}) — saved automatically and included in Copy MD & Export JSON...`}
          className="w-full rounded-xl border border-slate-700/80 bg-[#080E1A] p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#00AEEF] focus:outline-none"
        />
      </section>
    </div>
  );
}
