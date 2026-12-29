import { Home, Shield, Swords, FileText, ArrowLeftRight, PlayCircle, Cpu } from 'lucide-react';
import type { Side, TeamAnalytics, WarRoomData } from '../types/warroom';

export type WarRoomTab = 'home' | 'dossier' | 'simulator' | 'replay' | 'brief';

interface TacticalHeaderProps {
  data: WarRoomData;
  c9: TeamAnalytics;
  opponent: TeamAnalytics;
  c9Side: Side;
  regionFilter: string;
  activeTab: WarRoomTab;
  burnedCount: number;
  currentGameNumber: number;
  onSelectOpponent: (teamId: string) => void;
  onRegionFilterChange: (region: string) => void;
  onToggleSide: () => void;
  onTabChange: (tab: WarRoomTab) => void;
  onOpenUnderTheHood: () => void;
}

const REGIONS = ['ALL', 'LCS', 'LCK', 'LEC', 'LTA North', 'LTA South'];

export function TacticalHeader({
  data,
  c9,
  opponent,
  c9Side,
  regionFilter,
  activeTab,
  burnedCount,
  currentGameNumber,
  onSelectOpponent,
  onRegionFilterChange,
  onToggleSide,
  onTabChange,
  onOpenUnderTheHood,
}: TacticalHeaderProps) {
  const filteredOpponents = data.teams.filter(
    (t) => t.id !== c9.id && (regionFilter === 'ALL' || t.region === regionFilter),
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060A12]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: Compact Brand (clickable -> Home) */}
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#00AEEF] to-sky-600 text-slate-950">
            <Shield className="h-4 w-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-wider text-white uppercase leading-none">
              FEARLESS <span className="text-[#00AEEF]">WAR ROOM</span>
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              Cloud9 Kia · <span className="font-mono-num text-slate-300">{data.summary.gamesCount}</span> GRID Games
            </div>
          </div>
        </button>

        {/* Center: Clean Workflow Pills (Home + 1 -> 2 -> 3 -> 4) */}
        <nav className="flex items-center gap-0.5 rounded-xl border border-slate-800/90 bg-[#0A101D] p-1">
          <button
            type="button"
            onClick={() => onTabChange('home')}
            title="Overview & Guide"
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'home'
                ? 'bg-[#00AEEF] text-slate-950'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Home</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('dossier')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'dossier'
                ? 'bg-[#00AEEF] text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>1. Scouting</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('simulator')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'simulator'
                ? 'bg-[#00AEEF] text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>2. Fearless Draft</span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                activeTab === 'simulator'
                  ? 'bg-slate-950/25 text-slate-950'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              G{currentGameNumber} · {burnedCount} LOCKED
            </span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('replay')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'replay'
                ? 'bg-[#00AEEF] text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <PlayCircle className="h-3.5 w-3.5" />
            <span>3. Match Replay</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('brief')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'brief'
                ? 'bg-[#00AEEF] text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>4. Coach Sheet</span>
          </button>
        </nav>

        {/* Right: Clean Matchup Switcher */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSide}
            title="Click to swap Blue / Red side"
            className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0D1525] px-3 py-1.5 text-xs font-semibold transition hover:border-[#00AEEF]/60"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                c9Side === 'blue' ? 'bg-[#00AEEF]' : 'bg-rose-500'
              }`}
            />
            <span className="text-white">C9</span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                c9Side === 'blue' ? 'bg-[#00AEEF]/15 text-[#00AEEF]' : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              {c9Side}
            </span>
            <ArrowLeftRight className="h-3 w-3 text-slate-400" />
          </button>

          <select
            aria-label="Filter region"
            value={regionFilter}
            onChange={(e) => onRegionFilterChange(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#0D1525] px-2.5 py-1.5 text-xs font-medium text-slate-300 focus:border-[#00AEEF] focus:outline-none"
          >
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r === 'ALL' ? 'All' : r}
              </option>
            ))}
          </select>

          <select
            aria-label="Select opponent"
            value={opponent.id}
            onChange={(e) => onSelectOpponent(e.target.value)}
            className="max-w-[190px] rounded-xl border border-rose-500/40 bg-[#0D1525] px-3 py-1.5 text-xs font-bold text-white focus:border-rose-400 focus:outline-none"
          >
            {filteredOpponents.map((t) => (
              <option key={t.id} value={t.id}>
                vs {t.name} ({t.region})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenUnderTheHood}
            title="Inspect deterministic guardrails, latency & GRID telemetry"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono-num text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">Under the Hood</span>
          </button>
        </div>
      </div>
    </header>
  );
}
