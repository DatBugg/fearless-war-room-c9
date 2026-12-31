import { describe, expect, it } from 'vitest';
import {
  DRAFT_SEQUENCE,
  auditComposition,
  computeDraftRecommendations,
  computeDraftWinProbability,
  createEmptyGame,
  evaluateTeamPinch,
  forecastMatchEvolution,
  generateCoachBriefMarkdown,
  getActiveStep,
  getFearlessBurnedSet,
  getGameBans,
  getGamePicks,
} from './fearlessEngine';
import type { ChampionMeta, TeamAnalytics } from '../types/warroom';

const MOCK_CHAMPS: ChampionMeta[] = [
  { name: 'Vi', dmg: 'AD', roles: ['Jgl'], tags: ['Engage', 'Pick', 'Dive'], picks: 120, bans: 80, presence: 0.5, wr: 0.54, blueWr: 0.56, redWr: 0.52, g12Picks: 80, g35Picks: 40, b1Picks: 20, r5Picks: 2 },
  { name: 'Orianna', dmg: 'AP', roles: ['Mid'], tags: ['Waveclear', 'Teamfight', 'Scaling'], picks: 110, bans: 60, presence: 0.45, wr: 0.53, blueWr: 0.55, redWr: 0.51, g12Picks: 70, g35Picks: 40, b1Picks: 15, r5Picks: 3 },
  { name: 'Ezreal', dmg: 'AD', roles: ['Bot'], tags: ['Poke', 'Scaling'], picks: 130, bans: 40, presence: 0.42, wr: 0.52, blueWr: 0.53, redWr: 0.51, g12Picks: 90, g35Picks: 40, b1Picks: 10, r5Picks: 1 },
  { name: 'Renekton', dmg: 'AD', roles: ['Top'], tags: ['Frontline', 'Early', 'Dive'], picks: 100, bans: 50, presence: 0.4, wr: 0.51, blueWr: 0.54, redWr: 0.48, g12Picks: 60, g35Picks: 40, b1Picks: 12, r5Picks: 4 },
  { name: 'Alistar', dmg: 'Utility', roles: ['Sup'], tags: ['Frontline', 'Engage', 'Disengage'], picks: 95, bans: 30, presence: 0.35, wr: 0.55, blueWr: 0.57, redWr: 0.53, g12Picks: 55, g35Picks: 40, b1Picks: 2, r5Picks: 5 },
  { name: 'Yone', dmg: 'AD', roles: ['Mid', 'Top'], tags: ['Engage', 'Scaling', 'Split'], picks: 90, bans: 70, presence: 0.48, wr: 0.56, blueWr: 0.58, redWr: 0.54, g12Picks: 60, g35Picks: 30, b1Picks: 14, r5Picks: 8 },
  { name: 'Azir', dmg: 'AP', roles: ['Mid'], tags: ['Scaling', 'Waveclear', 'Engage'], picks: 105, bans: 75, presence: 0.49, wr: 0.54, blueWr: 0.55, redWr: 0.53, g12Picks: 70, g35Picks: 35, b1Picks: 18, r5Picks: 2 },
  { name: 'Rumble', dmg: 'AP', roles: ['Top', 'Mid'], tags: ['Waveclear', 'Teamfight', 'Engage'], picks: 100, bans: 85, presence: 0.51, wr: 0.55, blueWr: 0.57, redWr: 0.53, g12Picks: 65, g35Picks: 35, b1Picks: 22, r5Picks: 3 },
];

const CHAMP_MAP = new Map(MOCK_CHAMPS.map((c) => [c.name, c]));

const MOCK_C9: TeamAnalytics = {
  id: '47351',
  name: 'Cloud9 Kia',
  region: 'LCS',
  games: 100,
  wins: 64,
  wr: 0.64,
  blueGames: 50,
  blueWr: 0.72,
  redGames: 50,
  redWr: 0.56,
  g12Games: 65,
  g12Wr: 0.66,
  g35Games: 35,
  g35Wr: 0.60,
  avgDurationMin: 31.2,
  macro: {
    firstBloodRate: 0.56,
    firstDragonRate: 0.58,
    firstVoidGrubRate: 0.54,
    firstTowerRate: 0.62,
    avgDragons: 2.5,
    avgVoidGrubs: 1.7,
    avgTowers: 7.4,
    plateShare: { top: 0.35, mid: 0.25, bot: 0.40 },
    scuttleSide: { top: 0.55, bot: 0.45 },
    earlyKillHeatmap: [[0]],
  },
  draftDna: {
    b1Picks: [{ champ: 'Vi', games: 12, wins: 9, wr: 0.75 }],
    r12Picks: [{ champ: 'Orianna', games: 10, wins: 7, wr: 0.7 }],
    r5Picks: [{ champ: 'Renekton', games: 6, wins: 4, wr: 0.67 }],
    bansBy: [{ champ: 'Yone', count: 14 }],
    bansAgainst: [{ champ: 'Vi', count: 18 }],
    synergies: [{ pair: 'Orianna + Vi', games: 8, wins: 7, wr: 0.875 }],
  },
  roster: [
    {
      playerId: 'p1',
      name: 'Blaber',
      role: 'Jgl',
      games: 100,
      uniqueChamps: 18,
      pool: [{ champ: 'Vi', games: 18, wins: 13, wr: 0.72, g35Games: 6 }],
    },
  ],
};

const MOCK_OPP: TeamAnalytics = {
  ...MOCK_C9,
  id: '999',
  name: 'LYON',
  roster: [
    {
      playerId: 'op1',
      name: 'Saint',
      role: 'Mid',
      games: 80,
      uniqueChamps: 12,
      pool: [
        { champ: 'Yone', games: 14, wins: 10, wr: 0.71, g35Games: 4 },
        { champ: 'Azir', games: 12, wins: 8, wr: 0.67, g35Games: 3 },
        { champ: 'Orianna', games: 10, wins: 6, wr: 0.60, g35Games: 2 },
      ],
    },
  ],
};

describe('fearlessEngine', () => {
  it('preserves every tournament draft slot, side, phase, and label', () => {
    const slots = [
      ['blue', 'ban', 'BB1', 1], ['red', 'ban', 'RB1', 1],
      ['blue', 'ban', 'BB2', 1], ['red', 'ban', 'RB2', 1],
      ['blue', 'ban', 'BB3', 1], ['red', 'ban', 'RB3', 1],
      ['blue', 'pick', 'B1', 1], ['red', 'pick', 'R1', 1],
      ['red', 'pick', 'R2', 1], ['blue', 'pick', 'B2', 1],
      ['blue', 'pick', 'B3', 1], ['red', 'pick', 'R3', 1],
      ['red', 'ban', 'RB4', 2], ['blue', 'ban', 'BB4', 2],
      ['red', 'ban', 'RB5', 2], ['blue', 'ban', 'BB5', 2],
      ['red', 'pick', 'R4', 2], ['blue', 'pick', 'B4', 2],
      ['blue', 'pick', 'B5', 2], ['red', 'pick', 'R5', 2],
    ];
    expect(DRAFT_SEQUENCE.map(({ index, side, kind, label, phase }) => [index, side, kind, label, phase]))
      .toEqual(slots.map((slot, index) => [index, ...slot]));
  });

  it('tracks independent games, active slots, and side-specific picks and bans', () => {
    const game = createEmptyGame(1, 'blue', 'red');
    const other = createEmptyGame(2, 'red', 'blue');
    expect(game).toEqual({ gameNumber: 1, blueTeamId: 'blue', redTeamId: 'red', actions: Array(20).fill(null) });
    for (let i = 0; i < 20; i++) {
      expect(getActiveStep(game)).toEqual(DRAFT_SEQUENCE[i]);
      game.actions[i] = `champ-${i}`;
    }
    expect(getActiveStep(game)).toBeNull();
    expect(other.actions).toEqual(Array(20).fill(null));
    expect(getGamePicks(game, 'blue')).toEqual(['champ-6', 'champ-9', 'champ-10', 'champ-17', 'champ-18']);
    expect(getGamePicks(game, 'red')).toEqual(['champ-7', 'champ-8', 'champ-11', 'champ-16', 'champ-19']);
    expect(getGameBans(game, 'blue')).toEqual(['champ-0', 'champ-2', 'champ-4', 'champ-13', 'champ-15']);
    expect(getGameBans(game, 'red')).toEqual(['champ-1', 'champ-3', 'champ-5', 'champ-12', 'champ-14']);
    game.actions[3] = null;
    expect(getActiveStep(game)).toEqual(DRAFT_SEQUENCE[3]);
    expect(getGameBans(game, 'red')).not.toContain('champ-3');
  });

  it('accumulates only both sides’ prior picks throughout a Bo5, regardless of side swaps', () => {
    const games = Array.from({ length: 5 }, (_, i) => {
      const game = createEmptyGame(i + 1, i % 2 ? 'red' : 'blue', i % 2 ? 'blue' : 'red');
      DRAFT_SEQUENCE.forEach((step) => {
        game.actions[step.index] = `${step.kind}-${i}-${step.index}`;
      });
      return game;
    });
    for (let current = 0; current < 5; current++) {
      const expected = games.slice(0, current).flatMap((game) =>
        DRAFT_SEQUENCE.filter((step) => step.kind === 'pick').map((step) => game.actions[step.index]!),
      );
      const burned = getFearlessBurnedSet(games, current);
      expect(burned).toEqual(new Set(expected));
      expect(burned.size).toBe(current * 10);
    }
    games[0].actions[6] = null;
    games[1].actions[7] = games[0].actions[7];
    const burned = getFearlessBurnedSet(games, 2);
    expect(burned.size).toBe(18);
    expect(burned.has('pick-0-6')).toBe(false);
  });

  it.each([0, 6, 12, 19])('never recommends unavailable champions at draft slot %i', (slot) => {
    const prior = createEmptyGame(1, 'blue', 'red');
    prior.actions[0] = 'Yone';
    prior.actions[6] = 'Vi';
    prior.actions[7] = 'Azir';
    const game = createEmptyGame(2, 'red', 'blue');
    game.actions[0] = 'Orianna';
    game.actions[6] = 'Ezreal';
    const burned = getFearlessBurnedSet([prior, game], 1);
    const recommendations = computeDraftRecommendations(DRAFT_SEQUENCE[slot], game, burned, MOCK_C9, MOCK_OPP, MOCK_CHAMPS, CHAMP_MAP);
    const names = recommendations.map((r) => r.champ);
    expect(names).toContain('Yone');
    for (const name of ['Vi', 'Azir', 'Orianna', 'Ezreal']) expect(names).not.toContain(name);
    expect(recommendations.every((r) => r.kind === DRAFT_SEQUENCE[slot].kind)).toBe(true);
    const exhausted = computeDraftRecommendations(DRAFT_SEQUENCE[slot], game, new Set(MOCK_CHAMPS.map((c) => c.name)), MOCK_C9, MOCK_OPP, MOCK_CHAMPS, CHAMP_MAP);
    expect(exhausted).toEqual([]);
  });
  it('enforces official 20-step LoL Esports tournament draft sequence', () => {
    expect(DRAFT_SEQUENCE).toHaveLength(20);
    expect(DRAFT_SEQUENCE[0]).toMatchObject({ side: 'blue', kind: 'ban', label: 'BB1' });
    expect(DRAFT_SEQUENCE[6]).toMatchObject({ side: 'blue', kind: 'pick', label: 'B1' });
    expect(DRAFT_SEQUENCE[19]).toMatchObject({ side: 'red', kind: 'pick', label: 'R5' });
  });

  it('locks ONLY prior picks globally under Fearless Draft and resets bans across games', () => {
    const g1 = createEmptyGame(1, MOCK_C9.id, MOCK_OPP.id);
    g1.actions[0] = 'Yone'; // BB1 ban — must NOT carry over!
    g1.actions[6] = 'Vi';   // B1 pick — MUST burn globally!
    g1.actions[7] = 'Azir'; // R1 pick — MUST burn globally!

    const g2 = createEmptyGame(2, MOCK_C9.id, MOCK_OPP.id);
    const burnedG2 = getFearlessBurnedSet([g1, g2], 1);

    expect(burnedG2.has('Vi')).toBe(true);
    expect(burnedG2.has('Azir')).toBe(true);
    expect(burnedG2.has('Yone')).toBe(false);
  });

  it('flags CRITICAL role pinch when opponent player loses comfort pool in deep games', () => {
    const g1 = createEmptyGame(1, MOCK_C9.id, MOCK_OPP.id);
    g1.actions[6] = 'Yone';
    g1.actions[7] = 'Azir';
    const g2 = createEmptyGame(2, MOCK_C9.id, MOCK_OPP.id);
    const burned = getFearlessBurnedSet([g1, g2], 1);
    const pinch = evaluateTeamPinch(MOCK_OPP, burned, g2);

    expect(pinch[0].player.name).toBe('Saint');
    expect(pinch[0].burnedComfort).toEqual(['Yone', 'Azir']);
    expect(pinch[0].availableComfort.map((c) => c.champ)).toEqual(['Orianna']);
    expect(pinch[0].risk).toBe('CRITICAL');
  });

  it('audits heavy AD composition and warns about Armor stacking', () => {
    const audit = auditComposition(['Vi', 'Ezreal', 'Renekton', 'Yone'], CHAMP_MAP);
    expect(audit.adPct).toBe(100);
    expect(audit.warnings.some((w) => w.level === 'danger' && w.text.includes('Heavy AD'))).toBe(true);
  });

  it('recommends valid unburned champions and surfaces Burn Strategy warning in Game 1-2', () => {
    const g1 = createEmptyGame(1, MOCK_C9.id, MOCK_OPP.id);
    const step = getActiveStep(g1)!;
    const recs = computeDraftRecommendations(
      step,
      g1,
      new Set(),
      MOCK_C9,
      MOCK_OPP,
      MOCK_CHAMPS,
      CHAMP_MAP,
    );
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].kind).toBe('ban');
    expect(recs.some((r) => Boolean(r.burnWarning))).toBe(true);
  });

  it('computes Match Evolution Forecast, GRID duo synergies, and Coach Brief Markdown', () => {
    const forecast = forecastMatchEvolution(['Vi', 'Orianna'], ['Renekton', 'Ezreal'], MOCK_C9, MOCK_OPP, CHAMP_MAP);
    expect(forecast.blueSynergies.some((s) => s.includes('Orianna + Vi'))).toBe(true);
    expect(forecast.bluePower.mid).toBeGreaterThan(50);

    const g1 = createEmptyGame(1, MOCK_C9.id, MOCK_OPP.id);
    const brief = generateCoachBriefMarkdown(MOCK_C9, MOCK_OPP, [g1], 0, CHAMP_MAP);
    expect(brief).toContain('FEARLESS WAR ROOM — 30-Second Coach Brief');
    expect(brief).toContain('Cloud9 Kia');
  });

  it('returns a neutral forecast with no synergies or improvements for empty picks', () => {
    const forecast = forecastMatchEvolution([], [], MOCK_C9, MOCK_OPP, CHAMP_MAP);

    expect(forecast.bluePower).toEqual({ early: 50, mid: 50, late: 50 });
    expect(forecast.redPower).toEqual({ early: 50, mid: 50, late: 50 });
    expect(forecast.blueSynergies).toEqual([]);
    expect(forecast.redSynergies).toEqual([]);
    expect(forecast.improvementPoints).toEqual([]);
    expect(forecast.evolutionSummary).toContain('Draft picks on both sides');
  });

  it('recommends an AD threat for a heavy AP blue composition', () => {
    const forecast = forecastMatchEvolution(['Orianna', 'Azir', 'Rumble', 'Vi'], [], MOCK_C9, MOCK_OPP, CHAMP_MAP);

    expect(forecast.improvementPoints).toContain('Cloud9 Kia: Too much magic damage (75% AP) — add an AD carry/bruiser.');
    expect(forecast.bluePower).toEqual({ early: 68, mid: 95, late: 95 });
    expect(forecast.redPower).toEqual({ early: 50, mid: 50, late: 50 });
  });

  it('does not flag magic damage below the heavy AP threshold', () => {
    const forecast = forecastMatchEvolution(['Orianna', 'Azir', 'Vi'], [], MOCK_C9, MOCK_OPP, CHAMP_MAP);

    expect(forecast.improvementPoints.some((point) => point.includes('Too much magic damage'))).toBe(false);
  });

  it('computes transparent Draft Win Probability summing to 100% with 5 role matchups', () => {
    const g1 = createEmptyGame(1, MOCK_C9.id, MOCK_OPP.id);
    g1.actions[6] = 'Vi';
    g1.actions[7] = 'Yone';
    g1.actions[9] = 'Orianna';
    const wp = computeDraftWinProbability(g1, new Set(['Azir']), MOCK_C9, MOCK_OPP, CHAMP_MAP);

    expect(Math.round(wp.blueProb + wp.redProb)).toBe(100);
    expect(wp.factors).toHaveLength(5);
    expect(wp.laneMatchups).toHaveLength(5);
    const jgl = wp.laneMatchups.find((m) => m.role === 'Jgl');
    expect(jgl?.blueChamp).toBe('Vi');
    expect(jgl?.blueChampGames).toBe(18);
  });
});
