import { motion } from 'framer-motion';
import {
  ArrowRight,
  FileText,
  PlayCircle,
  Shield,
  Sparkles,
  Swords,
  Database,
} from 'lucide-react';
import type { TeamAnalytics, WarRoomData } from '../types/warroom';
import type { WarRoomTab } from './TacticalHeader';
import { ChampionAvatar } from './ChampionAvatar';
import { getChampionSplashUrl } from '../utils/ddragon';

interface OverviewHomeProps {
  data: WarRoomData;
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  replayCount: number;
  onNavigate: (tab: WarRoomTab) => void;
  onLaunchFullDemo: () => void;
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function OverviewHome({
  data,
  c9,
  opponent,
  replayCount,
  onNavigate,
  onLaunchFullDemo,
}: OverviewHomeProps) {
  const shallowest = [...opponent.roster].sort((a, b) => a.uniqueChamps - b.uniqueChamps)[0];
  const oppFearlessDelta = Math.round((opponent.g35Wr - opponent.g12Wr) * 100);

  const modules: {
    num: string;
    tab: WarRoomTab;
    title: string;
    tagline: string;
    howTo: [string, string];
    liveStat: string;
    accent: string;
    icon: typeof Shield;
  }[] = [
    {
      num: '01',
      tab: 'dossier',
      title: 'Scouting',
      tagline: 'Study the enemy team before stepping on stage.',
      howTo: [
        'Compare Cloud9 Kia vs opponent across 10 GRID team averages & H2H history.',
        'Inspect all 5 enemy players (KDA, DPM, GPM, CS/m, VSPM, FWD%) and their early-game kill heatmap.',
      ],
      liveStat: `${opponent.name}: ${pct(opponent.wr)} WR · ${opponent.games} pro games`,
      accent: 'text-[#00AEEF] border-[#00AEEF]/30 bg-[#00AEEF]/10',
      icon: Shield,
    },
    {
      num: '02',
      tab: 'simulator',
      title: 'Fearless Draft',
      tagline: 'Simulate a full Bo5 where picked champions lock out globally.',
      howTo: [
        'Click "Full Demo (G4 R5)" to pre-load Games 1–3 (30 locked champs) or draft step-by-step.',
        'Read the Live Win Probability breakdown (5 factors) and 5v5 Lane Matchup table as you pick.',
      ],
      liveStat: `Pinch target: ${shallowest?.name || 'Enemy'} (${shallowest?.uniqueChamps || 0} unique champs)`,
      accent: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
      icon: Swords,
    },
    {
      num: '03',
      tab: 'replay',
      title: 'Match Replay',
      tagline: 'Review real Cloud9 Kia matches second-by-second.',
      howTo: [
        'Hit Play (or Space) to watch 2D map pathing, live monster timers, and a real-time 5v5 Box Score.',
        'Click any role row (Top/Jgl/Mid/Bot/Sup) to open the 1v1 Duel Inspector & head-to-head curves.',
      ],
      liveStat: `${replayCount} real Cloud9 Kia LCS 2026 GRID replays`,
      accent: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
      icon: PlayCircle,
    },
    {
      num: '04',
      tab: 'brief',
      title: 'Coach Sheet',
      tagline: 'Export an actionable 30-second stage dossier between games.',
      howTo: [
        'Review the Phase 1/2 Ban Priority Matrix and Strong-Side vs Weak-Side lane assignments.',
        'Inspect the full Bo5 Games 1–5 Draft Ledger and export to Markdown, JSON, or Print/PDF.',
      ],
      liveStat: `Enemy G3–5 shift: ${oppFearlessDelta >= 0 ? `+${oppFearlessDelta}%` : `${oppFearlessDelta}%`} WR`,
      accent: 'text-purple-300 border-purple-500/30 bg-purple-500/10',
      icon: FileText,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Clean Hero Command Banner with Riot Champion Splash Art */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <img
          src={getChampionSplashUrl(c9.draftDna.b1Picks[0]?.champ || 'Azir')}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_22%] opacity-20 mix-blend-luminosity"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B13] via-[#070B13]/85 to-[#070B13]/40" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#00AEEF]/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00AEEF]/25 bg-[#00AEEF]/10 px-3 py-1 text-[11px] font-bold tracking-wider text-[#00AEEF] uppercase">
              <Database className="h-3.5 w-3.5" />
              Cloud9 Kia × GRID Official Esports Telemetry
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              FEARLESS <span className="text-[#00AEEF]">WAR ROOM</span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              End-to-end tactical platform for League of Legends coaches. Pick any opponent in the top-right selector,
              then follow the 4 modules below — from pre-match scouting to Fearless Bo5 drafting, live 2D VOD review,
              and stage-ready exports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('dossier')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-300"
            >
              Start at 1. Scouting
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onLaunchFullDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-400/20"
            >
              <Sparkles className="h-4 w-4" />
              Instant Bo5 Demo (G4 R5)
            </button>
          </div>
        </div>

        {/* 4 Compact Telemetry Proof Pills */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-slate-800/80 pt-5 sm:grid-cols-4">
          <div className="rounded-xl bg-[#080E1A]/90 px-3.5 py-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">GRID Series</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-white">{data.summary.seriesCount}</div>
          </div>
          <div className="rounded-xl bg-[#080E1A]/90 px-3.5 py-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Pro Games Parsed</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-[#00AEEF]">
              {data.summary.gamesCount.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-[#080E1A]/90 px-3.5 py-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Pro Teams / Champs</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-white">
              {data.summary.teamsCount} <span className="text-slate-600">/</span> {data.summary.championsCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#080E1A]/90 px-3.5 py-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Active Matchup</div>
            <div className="mt-0.5 truncate text-sm font-bold text-rose-400">
              C9 vs {opponent.name}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step How-to-Use Module Cards */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold tracking-widest text-slate-400 uppercase">
            How to Use the War Room (4-Step Coaching Workflow)
          </h2>
          <span className="text-xs text-slate-500">Click any module to open directly</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {modules.map((m, idx) => {
            const Icon = m.icon;
            return (
              <motion.button
                key={m.tab}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06, duration: 0.22 }}
                whileHover={{ y: -2 }}
                onClick={() => onNavigate(m.tab)}
                className="glass-card group flex flex-col justify-between rounded-2xl p-5 text-left transition hover:border-[#00AEEF]/50 hover:bg-[#0D1627]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${m.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-mono-num text-[10px] font-bold text-slate-500">STEP {m.num}</div>
                        <h3 className="font-display text-lg font-bold text-white group-hover:text-[#00AEEF]">
                          {m.title}
                        </h3>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-[#00AEEF]" />
                  </div>

                  <p className="mt-2.5 text-sm font-medium text-slate-200">{m.tagline}</p>

                  <ul className="mt-3 space-y-1.5 text-xs text-slate-400">
                    {m.howTo.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-[#00AEEF]" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <span className="font-mono-num text-[11px] text-slate-400">{m.liveStat}</span>
                  <span className="text-xs font-bold text-[#00AEEF]">Open →</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Quick Preview of Current Selected Opponent */}
      <section className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Currently Loaded Opponent ({opponent.region})
            </div>
            <div className="mt-0.5 text-sm font-bold text-white">
              {c9.name} <span className="text-slate-500">({pct(c9.wr)})</span> vs{' '}
              <span className="text-rose-400">{opponent.name}</span>{' '}
              <span className="text-slate-500">({pct(opponent.wr)})</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">Enemy Top B1s:</span>
          {opponent.draftDna.b1Picks.slice(0, 4).map((p) => (
            <div
              key={p.champ}
              className="flex items-center gap-1 rounded-lg bg-[#080E1A] py-1 pr-2 pl-1"
              title={`${p.champ}: ${p.games}g (${pct(p.wr)} WR)`}
            >
              <ChampionAvatar name={p.champ} size="xs" />
              <span className="text-[11px] font-semibold text-slate-200">{p.champ}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
