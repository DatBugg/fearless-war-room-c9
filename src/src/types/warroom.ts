export type Role = 'Top' | 'Jgl' | 'Mid' | 'Bot' | 'Sup' | 'Flex';
export type Side = 'blue' | 'red';
export type DamageType = 'AD' | 'AP' | 'Hybrid' | 'Utility';

export interface PickStat {
  champ: string;
  games: number;
  wins: number;
  wr: number;
}

export interface BanStat {
  champ: string;
  count: number;
}

export interface SynergyStat {
  pair: string;
  games: number;
  wins: number;
  wr: number;
}

export interface PlayerChampStat {
  champ: string;
  games: number;
  wins: number;
  wr: number;
  g35Games: number;
}

export interface PlayerPool {
  playerId: string;
  name: string;
  role: Role;
  games: number;
  uniqueChamps: number;
  pool: PlayerChampStat[];
}

export interface MacroStats {
  firstBloodRate: number;
  firstDragonRate: number;
  firstVoidGrubRate: number;
  firstTowerRate: number;
  avgDragons: number;
  avgVoidGrubs: number;
  avgTowers: number;
  plateShare: { top: number; mid: number; bot: number };
  scuttleSide: { top: number; bot: number };
  earlyKillHeatmap: number[][];
}

export interface DraftDna {
  b1Picks: PickStat[];
  r12Picks: PickStat[];
  r5Picks: PickStat[];
  bansBy: BanStat[];
  bansAgainst: BanStat[];
  synergies: SynergyStat[];
}

export interface TeamAnalytics {
  id: string;
  name: string;
  region: string;
  games: number;
  wins: number;
  wr: number;
  blueGames: number;
  blueWr: number;
  redGames: number;
  redWr: number;
  g12Games: number;
  g12Wr: number;
  g35Games: number;
  g35Wr: number;
  avgDurationMin: number;
  macro: MacroStats;
  draftDna: DraftDna;
  roster: PlayerPool[];
}

export interface ChampionMeta {
  name: string;
  dmg: DamageType;
  roles: Role[];
  tags: string[];
  picks: number;
  bans: number;
  presence: number;
  wr: number;
  blueWr: number;
  redWr: number;
  g12Picks: number;
  g35Picks: number;
  b1Picks: number;
  r5Picks: number;
}

export interface WarRoomData {
  generatedAt: string;
  source: string;
  summary: {
    seriesCount: number;
    gamesCount: number;
    teamsCount: number;
    championsCount: number;
    cloud9TeamId: string;
  };
  teams: TeamAnalytics[];
  champions: ChampionMeta[];
}

export interface DraftStep {
  index: number;
  side: Side;
  kind: 'ban' | 'pick';
  label: string;
  phase: 1 | 2;
}

export interface GameDraftState {
  gameNumber: number;
  blueTeamId: string;
  redTeamId: string;
  actions: (string | null)[]; // length 20, indexed by DraftStep.index
}

export interface CompAudit {
  adCount: number;
  apCount: number;
  utilityCount: number;
  adPct: number;
  apPct: number;
  engageScore: number;
  frontlineScore: number;
  pokeScore: number;
  scalingScore: number;
  waveclearScore: number;
  identity: string;
  warnings: { level: 'danger' | 'warn' | 'ok'; text: string }[];
}

export interface PlayerPinchStatus {
  player: PlayerPool;
  burnedComfort: string[];
  bannedComfort: string[];
  availableComfort: PlayerChampStat[];
  integrityPct: number; // 0-100
  risk: 'CRITICAL' | 'HIGH' | 'STABLE';
}

export interface DraftRecommendation {
  champ: string;
  score: number;
  role: Role;
  kind: 'ban' | 'pick';
  badges: string[];
  reason: string;
  burnWarning?: string;
}

export interface MatchForecast {
  bluePower: { early: number; mid: number; late: number }; // 0-100
  redPower: { early: number; mid: number; late: number }; // 0-100
  blueSynergies: string[];
  redSynergies: string[];
  evolutionSummary: string;
  improvementPoints: string[];
}

export interface ReplayPlayer {
  id: string;
  name: string;
  champ: string;
  side: Side;
  teamId: string;
  kills: number;
  deaths: number;
  track: [number, number, number][]; // [sec, x, y]
}

export interface ReplayEvent {
  sec: number;
  type: 'kill' | 'dragon' | 'voidgrub' | 'herald' | 'baron' | 'tower';
  side: Side;
  actor: string;
  target?: string;
  label: string;
  x: number;
  y: number;
}

export interface ReplayGoldPoint {
  sec: number;
  blueGold: number;
  redGold: number;
  diff: number;
}

export interface MatchReplay {
  id: string;
  seriesId: string;
  gameNumber: number;
  event: string;
  stage: string;
  date: string;
  durationSec: number;
  blueTeam: { id: string; name: string };
  redTeam: { id: string; name: string };
  winnerSide: Side;
  players: ReplayPlayer[];
  events: ReplayEvent[];
  goldCurve: ReplayGoldPoint[];
  report: {
    insights: string[];
    improvements: string[];
  };
}

export interface ReplaysPayload {
  generatedAt: string;
  replays: MatchReplay[];
}
