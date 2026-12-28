import type {
  ChampionMeta,
  CompAudit,
  DraftRecommendation,
  DraftStep,
  DraftWinProbability,
  GameDraftState,
  LaneMatchupRow,
  MatchForecast,
  PlayerPinchStatus,
  Role,
  Side,
  TeamAnalytics,
  WinProbFactor,
} from '../types/warroom';

/** Official LoL Esports 20-step Tournament Draft sequence */
export const DRAFT_SEQUENCE: DraftStep[] = [
  // Phase 1 Bans
  { index: 0, side: 'blue', kind: 'ban', label: 'BB1', phase: 1 },
  { index: 1, side: 'red', kind: 'ban', label: 'RB1', phase: 1 },
  { index: 2, side: 'blue', kind: 'ban', label: 'BB2', phase: 1 },
  { index: 3, side: 'red', kind: 'ban', label: 'RB2', phase: 1 },
  { index: 4, side: 'blue', kind: 'ban', label: 'BB3', phase: 1 },
  { index: 5, side: 'red', kind: 'ban', label: 'RB3', phase: 1 },
  // Phase 1 Picks
  { index: 6, side: 'blue', kind: 'pick', label: 'B1', phase: 1 },
  { index: 7, side: 'red', kind: 'pick', label: 'R1', phase: 1 },
  { index: 8, side: 'red', kind: 'pick', label: 'R2', phase: 1 },
  { index: 9, side: 'blue', kind: 'pick', label: 'B2', phase: 1 },
  { index: 10, side: 'blue', kind: 'pick', label: 'B3', phase: 1 },
  { index: 11, side: 'red', kind: 'pick', label: 'R3', phase: 1 },
  // Phase 2 Bans
  { index: 12, side: 'red', kind: 'ban', label: 'RB4', phase: 2 },
  { index: 13, side: 'blue', kind: 'ban', label: 'BB4', phase: 2 },
  { index: 14, side: 'red', kind: 'ban', label: 'RB5', phase: 2 },
  { index: 15, side: 'blue', kind: 'ban', label: 'BB5', phase: 2 },
  // Phase 2 Picks
  { index: 16, side: 'red', kind: 'pick', label: 'R4', phase: 2 },
  { index: 17, side: 'blue', kind: 'pick', label: 'B4', phase: 2 },
  { index: 18, side: 'blue', kind: 'pick', label: 'B5', phase: 2 },
  { index: 19, side: 'red', kind: 'pick', label: 'R5', phase: 2 },
];

export function createEmptyGame(gameNumber: number, blueTeamId: string, redTeamId: string): GameDraftState {
  return {
    gameNumber,
    blueTeamId,
    redTeamId,
    actions: Array(20).fill(null),
  };
}

/** Under Global Fearless Draft, every champion PICKED in prior games is permanently locked out.
 *  BANS do NOT carry over across games! */
export function getFearlessBurnedSet(games: GameDraftState[], currentGameIndex: number): Set<string> {
  const burned = new Set<string>();
  for (let i = 0; i < currentGameIndex; i++) {
    const g = games[i];
    if (!g) continue;
    DRAFT_SEQUENCE.forEach((step) => {
      if (step.kind === 'pick') {
        const champ = g.actions[step.index];
        if (champ) burned.add(champ);
      }
    });
  }
  return burned;
}

export function getGamePicks(game: GameDraftState, side: Side): string[] {
  return DRAFT_SEQUENCE.filter((s) => s.kind === 'pick' && s.side === side)
    .map((s) => game.actions[s.index])
    .filter((c): c is string => Boolean(c));
}

export function getGameBans(game: GameDraftState, side: Side): string[] {
  return DRAFT_SEQUENCE.filter((s) => s.kind === 'ban' && s.side === side)
    .map((s) => game.actions[s.index])
    .filter((c): c is string => Boolean(c));
}

export function getActiveStep(game: GameDraftState): DraftStep | null {
  for (const step of DRAFT_SEQUENCE) {
    if (!game.actions[step.index]) return step;
  }
  return null;
}

/** Live Composition Auditor: checks AP/AD split, Engage, Frontline, Poke, Scaling, Waveclear */
export function auditComposition(
  picks: string[],
  champMap: Map<string, ChampionMeta>,
): CompAudit {
  let adCount = 0;
  let apCount = 0;
  let utilityCount = 0;
  let engageScore = 0;
  let frontlineScore = 0;
  let pokeScore = 0;
  let scalingScore = 0;
  let waveclearScore = 0;

  for (const name of picks) {
    const c = champMap.get(name);
    if (!c) continue;
    if (c.dmg === 'AD') adCount += 1;
    else if (c.dmg === 'AP') apCount += 1;
    else if (c.dmg === 'Hybrid') {
      adCount += 0.5;
      apCount += 0.5;
    } else {
      utilityCount += 1;
    }

    const tags = new Set(c.tags);
    if (tags.has('Engage') || tags.has('Dive')) engageScore += 1;
    if (tags.has('Frontline')) frontlineScore += 1;
    if (tags.has('Poke')) pokeScore += 1;
    if (tags.has('Scaling')) scalingScore += 1;
    if (tags.has('Waveclear')) waveclearScore += 1;
  }

  const dmgTotal = adCount + apCount || 1;
  const adPct = Math.round((adCount / dmgTotal) * 100);
  const apPct = Math.round((apCount / dmgTotal) * 100);

  let identity = 'Balanced Flex';
  if (picks.length >= 2) {
    if (engageScore >= 2 && frontlineScore >= 1) identity = 'Hard-Engage / Dive';
    else if (pokeScore >= 2) identity = 'Poke / Siege';
    else if (scalingScore >= 3) identity = 'Late-Game Scaling';
    else if (engageScore >= 1 && waveclearScore >= 2) identity = 'Control / Teamfight';
  } else if (picks.length === 0) {
    identity = 'Awaiting Draft';
  }

  const warnings: CompAudit['warnings'] = [];
  if (picks.length >= 3) {
    if (adPct >= 78) {
      warnings.push({
        level: 'danger',
        text: `Heavy AD (${adPct}%) — Opponent can stack Plated Steelcaps & Armor`,
      });
    } else if (apPct >= 78) {
      warnings.push({
        level: 'danger',
        text: `Heavy AP (${apPct}%) — Opponent can stack Mercury's & MR`,
      });
    }
    if (frontlineScore === 0) {
      warnings.push({
        level: 'warn',
        text: 'No primary Frontline — vulnerable to objective face-checks',
      });
    }
    if (engageScore === 0 && pokeScore < 2) {
      warnings.push({
        level: 'warn',
        text: 'Low Hard Engage & low Poke — lacks reliable fight initiation',
      });
    }
    if (picks.length >= 4 && waveclearScore === 0) {
      warnings.push({
        level: 'warn',
        text: 'Low Waveclear — hard to stall Baron/siege setups',
      });
    }
  }
  if (picks.length >= 3 && warnings.length === 0) {
    warnings.push({
      level: 'ok',
      text: `Coherent ${identity} profile (${adPct}% AD / ${apPct}% AP)`,
    });
  }

  return {
    adCount,
    apCount,
    utilityCount,
    adPct,
    apPct,
    engageScore,
    frontlineScore,
    pokeScore,
    scalingScore,
    waveclearScore,
    identity,
    warnings,
  };
}

/** Role Pinching & Comfort Cliff status for every player on a team */
export function evaluateTeamPinch(
  team: TeamAnalytics,
  burnedSet: Set<string>,
  currentGame: GameDraftState,
): PlayerPinchStatus[] {
  const currentBans = new Set([
    ...getGameBans(currentGame, 'blue'),
    ...getGameBans(currentGame, 'red'),
  ]);
  const currentPicks = new Set([
    ...getGamePicks(currentGame, 'blue'),
    ...getGamePicks(currentGame, 'red'),
  ]);

  return team.roster.map((player) => {
    // Top 5 comfort picks define a player's true pro-ready comfort core
    const comfortCore = player.pool.slice(0, 5);
    const burnedComfort = comfortCore.filter((c) => burnedSet.has(c.champ)).map((c) => c.champ);
    const bannedComfort = comfortCore
      .filter((c) => !burnedSet.has(c.champ) && (currentBans.has(c.champ) || currentPicks.has(c.champ)))
      .map((c) => c.champ);
    const availableComfort = comfortCore.filter(
      (c) => !burnedSet.has(c.champ) && !currentBans.has(c.champ) && !currentPicks.has(c.champ),
    );

    const totalGamesCore = comfortCore.reduce((acc, c) => acc + c.games, 0) || 1;
    const availGamesCore = availableComfort.reduce((acc, c) => acc + c.games, 0);
    const integrityPct = Math.round((availGamesCore / totalGamesCore) * 100);

    let risk: PlayerPinchStatus['risk'] = 'STABLE';
    if (availableComfort.length <= 1 || integrityPct <= 30) risk = 'CRITICAL';
    else if (availableComfort.length <= 2 || integrityPct <= 55) risk = 'HIGH';

    return {
      player,
      burnedComfort,
      bannedComfort,
      availableComfort,
      integrityPct,
      risk,
    };
  });
}

/** Algorithmic Coach Recommendation Engine (Zero-LLM, <5ms) */
export function computeDraftRecommendations(
  activeStep: DraftStep,
  currentGame: GameDraftState,
  burnedSet: Set<string>,
  actingTeam: TeamAnalytics,
  enemyTeam: TeamAnalytics,
  champions: ChampionMeta[],
  champMap: Map<string, ChampionMeta>,
): DraftRecommendation[] {
  const unavailable = new Set<string>(burnedSet);
  currentGame.actions.forEach((a) => {
    if (a) unavailable.add(a);
  });

  const ownPicks = getGamePicks(currentGame, activeStep.side);
  const enemySide: Side = activeStep.side === 'blue' ? 'red' : 'blue';
  const enemyPicks = getGamePicks(currentGame, enemySide);

  const ownAudit = auditComposition(ownPicks, champMap);
  const enemyPinch = evaluateTeamPinch(enemyTeam, burnedSet, currentGame);

  // Infer roles already filled by actingTeam
  const filledRoles = new Set<Role>();
  for (const p of ownPicks) {
    const meta = champMap.get(p);
    if (meta && meta.roles[0]) filledRoles.add(meta.roles[0]);
  }

  // Build quick lookup maps
  const enemyComfortMap = new Map<string, { player: string; role: Role; games: number; wr: number }>();
  for (const pl of enemyTeam.roster) {
    for (const c of pl.pool.slice(0, 6)) {
      const prev = enemyComfortMap.get(c.champ);
      if (!prev || c.games > prev.games) {
        enemyComfortMap.set(c.champ, { player: pl.name, role: pl.role, games: c.games, wr: c.wr });
      }
    }
  }

  const ownComfortMap = new Map<string, { player: string; role: Role; games: number; wr: number }>();
  for (const pl of actingTeam.roster) {
    for (const c of pl.pool.slice(0, 8)) {
      const prev = ownComfortMap.get(c.champ);
      if (!prev || c.games > prev.games) {
        ownComfortMap.set(c.champ, { player: pl.name, role: pl.role, games: c.games, wr: c.wr });
      }
    }
  }

  const enemyB1Set = new Set(enemyTeam.draftDna.b1Picks.slice(0, 5).map((x) => x.champ));
  const enemyBansAgainstMap = new Map(enemyTeam.draftDna.bansAgainst.map((b) => [b.champ, b.count]));

  const recs: DraftRecommendation[] = [];

  for (const c of champions) {
    if (unavailable.has(c.name)) continue;
    if (c.picks + c.bans < 3) continue;

    let score = c.presence * 45 + (c.wr - 0.5) * 30;
    const badges: string[] = [];
    const reasons: string[] = [];
    let burnWarning: string | undefined;

    if (activeStep.kind === 'ban') {
      const ec = enemyComfortMap.get(c.name);
      if (ec) {
        score += Math.min(35, ec.games * 2.5) + (ec.wr - 0.45) * 25;
        badges.push(`Target: ${ec.player} (${ec.role})`);
        reasons.push(`${ec.player} has ${ec.games}g (${Math.round(ec.wr * 100)}% WR) on ${c.name}`);
      }
      if (enemyB1Set.has(c.name) && activeStep.side === 'red' && activeStep.phase === 1) {
        score += 18;
        badges.push('Deny Enemy B1');
        reasons.push(`High-priority B1 for ${enemyTeam.name}`);
      }
      const targetBanFreq = enemyBansAgainstMap.get(c.name) || 0;
      if (targetBanFreq >= 4) {
        score += Math.min(20, targetBanFreq * 1.5);
        badges.push(`Respect Ban (${targetBanFreq}x)`);
      }
      // Role pinch amplifier: if enemy player is already HIGH/CRITICAL pinch, banning their last comfort pick is lethal
      const pinched = enemyPinch.find(
        (ep) => ep.risk !== 'STABLE' && ep.availableComfort.some((ac) => ac.champ === c.name),
      );
      if (pinched) {
        score += 22;
        badges.push(`Pinch ${pinched.player.role}`);
        reasons.push(`Starves ${pinched.player.name}'s remaining pool (${pinched.availableComfort.length} comfort left)`);
      }
      // Fearless Economy of Bans warning (Games 1-2)
      if (currentGame.gameNumber <= 2 && ec && ec.games >= 6) {
        burnWarning = `Banning does NOT burn ${c.name} for G${currentGame.gameNumber + 1}+ — consider trading to burn it.`;
      }
    } else {
      // PICK turn
      const oc = ownComfortMap.get(c.name);
      if (oc) {
        score += Math.min(34, oc.games * 2.2) + (oc.wr - 0.45) * 28;
        badges.push(`${oc.player} Comfort (${oc.games}g)`);
        reasons.push(`${oc.player} (${oc.role}) ${Math.round(oc.wr * 100)}% WR in ${oc.games} GRID games`);
      }

      // Role fit bonus / penalty
      const primaryRole = c.roles[0] || 'Flex';
      if (filledRoles.has(primaryRole) && c.roles.every((r) => filledRoles.has(r))) {
        score -= 45; // already filled all this champion's roles
      } else if (c.roles.length >= 2 && activeStep.phase === 1) {
        score += 14;
        badges.push(`Flex (${c.roles.slice(0, 2).join('/')})`);
        reasons.push('Hides lane assignment in Phase 1');
      }

      // Comp Auditor gap-filling
      if (ownPicks.length >= 2) {
        if (ownAudit.adPct >= 70 && c.dmg === 'AP') {
          score += 18;
          badges.push('Fixes AP Split');
          reasons.push('Balances heavy AD damage profile');
        } else if (ownAudit.apPct >= 70 && c.dmg === 'AD') {
          score += 18;
          badges.push('Fixes AD Split');
          reasons.push('Balances heavy AP damage profile');
        }
        if (ownAudit.frontlineScore === 0 && c.tags.includes('Frontline')) {
          score += 15;
          badges.push('Adds Frontline');
        }
        if (ownAudit.engageScore === 0 && c.tags.includes('Engage')) {
          score += 15;
          badges.push('Adds Engage');
        }
      }

      // Synergy with existing own picks
      for (const syn of actingTeam.draftDna.synergies) {
        const parts = syn.pair.split(' + ');
        if (parts.includes(c.name)) {
          const partner = parts[0] === c.name ? parts[1] : parts[0];
          if (ownPicks.includes(partner)) {
            score += 20;
            badges.push(`Synergy w/ ${partner}`);
            reasons.push(`${syn.pair}: ${Math.round(syn.wr * 100)}% WR (${syn.games}g)`);
          }
        }
      }

      // Fearless Pinch / Deny value: picking a champion that ALSO denies an enemy comfort pick permanently burns it!
      const ec = enemyComfortMap.get(c.name);
      if (ec && ec.games >= 4 && !enemyPicks.includes(c.name)) {
        score += 14;
        badges.push(`Steal & Burn (${ec.player})`);
        reasons.push(`Permanently burns ${ec.player}'s comfort pick for the series`);
      }

      // Side-specific bonus
      if (activeStep.label === 'B1' && c.b1Picks >= 10) {
        score += 12;
        badges.push('Meta B1');
      }
      if (activeStep.label === 'R5' && c.r5Picks >= 5) {
        score += 10;
        badges.push('R5 Counter');
      }
    }

    recs.push({
      champ: c.name,
      score: Math.round(score),
      role: c.roles[0] || 'Flex',
      kind: activeStep.kind,
      badges: badges.slice(0, 3),
      reason:
        reasons[0] ||
        `${Math.round(c.presence * 100)}% pro presence · ${Math.round(c.wr * 100)}% WR across GRID`,
      burnWarning,
    });
  }

  return recs.sort((a, b) => b.score - a.score).slice(0, 6);
}

/** Compute Match Evolution Forecast (Early/Mid/Late power curves), Active Synergies & Improvement Points */
export function forecastMatchEvolution(
  bluePicks: string[],
  redPicks: string[],
  blueTeam: TeamAnalytics,
  redTeam: TeamAnalytics,
  champMap: Map<string, ChampionMeta>,
): MatchForecast {
  const scorePhase = (picks: string[]) => {
    let early = 50;
    let mid = 50;
    let late = 50;
    const tagCounts: Record<string, number> = {};
    for (const p of picks) {
      const m = champMap.get(p);
      if (!m) continue;
      for (const t of m.tags) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
        if (t === 'Early' || t === 'Pick' || t === 'Dive') early += 9;
        if (t === 'Engage' || t === 'Teamfight' || t === 'Poke') mid += 9;
        if (t === 'Scaling' || t === 'Waveclear' || t === 'Split') late += 10;
      }
    }
    const clamp = (v: number) => Math.max(20, Math.min(95, Math.round(v)));
    return {
      power: { early: clamp(early), mid: clamp(mid), late: clamp(late) },
      tagCounts,
    };
  };

  const detectSynergies = (picks: string[], team: TeamAnalytics, tags: Record<string, number>): string[] => {
    const out: string[] = [];
    // Historical GRID synergy pairs
    for (const syn of team.draftDna.synergies) {
      const [a, b] = syn.pair.split(' + ');
      if (picks.includes(a) && picks.includes(b)) {
        out.push(`${a} + ${b} (${Math.round(syn.wr * 100)}% GRID WR in ${syn.games}g)`);
      }
    }
    // Archetype synergies
    if ((tags['Engage'] || 0) >= 2 && (tags['Teamfight'] || 0) >= 1) {
      out.push('Hard Engage + AoE Follow-up (strong 5v5 Dragon/Baron fights)');
    }
    if ((tags['Poke'] || 0) >= 2 && (tags['Waveclear'] || 0) >= 1) {
      out.push('Poke + Siege Control (chip enemies before objectives spawn)');
    }
    if ((tags['Global'] || 0) >= 1 && (tags['Pick'] || 0) >= 1) {
      out.push('Global + Pick Threat (punishes side-lane overextensions)');
    }
    if ((tags['Scaling'] || 0) >= 2 && (tags['Disengage'] || 0) >= 1) {
      out.push('Scaling + Disengage Shell (stalls safely to 3-item spike)');
    }
    return out.slice(0, 3);
  };

  const b = scorePhase(bluePicks);
  const r = scorePhase(redPicks);
  const blueSynergies = detectSynergies(bluePicks, blueTeam, b.tagCounts);
  const redSynergies = detectSynergies(redPicks, redTeam, r.tagCounts);

  const blueAudit = auditComposition(bluePicks, champMap);
  const redAudit = auditComposition(redPicks, champMap);

  let evolutionSummary = 'Draft picks on both sides to see how Early (0–15m), Mid (15–25m), and Late (25m+) power curves evolve.';
  if (bluePicks.length >= 2 || redPicks.length >= 2) {
    const earlyEdge = b.power.early - r.power.early;
    const lateEdge = b.power.late - r.power.late;
    if (earlyEdge >= 8 && lateEdge <= -5) {
      evolutionSummary = `${blueTeam.name} has early tempo (0–15m) and must snowball Voidgrubs/plates before ${redTeam.name} out-scales at 25m+.`;
    } else if (earlyEdge <= -8 && lateEdge >= 5) {
      evolutionSummary = `${redTeam.name} spikes early — ${blueTeam.name} should trade safely and play for 25m+ 5v5 teamfights.`;
    } else if (b.power.mid >= r.power.mid + 6) {
      evolutionSummary = `${blueTeam.name} peaks strongly in mid-game (15–25m) 2-item objective fights around 2nd/3rd Dragon.`;
    } else {
      evolutionSummary = `Evenly matched power curve — execution around Voidgrubs (6:00) and mid-game vision will decide the game.`;
    }
  }

  const improvementPoints: string[] = [];
  if (bluePicks.length >= 2) {
    if (blueAudit.frontlineScore === 0) {
      improvementPoints.push(`${blueTeam.name}: Add a Frontline/Tank next so carries don't have to face-check rivers.`);
    }
    if (blueAudit.adPct >= 72) {
      improvementPoints.push(`${blueTeam.name}: Too much physical damage (${blueAudit.adPct}% AD) — add an AP threat.`);
    } else if (blueAudit.apPct >= 72) {
      improvementPoints.push(`${blueTeam.name}: Too much magic damage (${blueAudit.apPct}% AP) — add an AD carry/bruiser.`);
    }
    if (blueAudit.engageScore === 0 && redAudit.pokeScore >= 2) {
      improvementPoints.push(`${blueTeam.name}: Enemy has Poke — draft hard Engage (e.g., Vi, Rell, Nautilus) to force fights.`);
    }
  }
  if (redPicks.length >= 2 && redAudit.frontlineScore === 0) {
    improvementPoints.push(`Exploit ${redTeam.name}: No frontline drafted yet — punish with Dive/Pick champions.`);
  }
  if (improvementPoints.length === 0 && (bluePicks.length >= 2 || redPicks.length >= 2)) {
    improvementPoints.push('Both comps are structurally balanced — prioritize comfort picks and enemy role pinching.');
  }

  return {
    bluePower: b.power,
    redPower: r.power,
    blueSynergies,
    redSynergies,
    evolutionSummary,
    improvementPoints,
  };
}

const STANDARD_ROLES: Role[] = ['Top', 'Jgl', 'Mid', 'Bot', 'Sup'];

/** Assign drafted champions to the 5 standard roles using player comfort + champion role tags */
function assignPicksToRoles(
  picks: string[],
  team: TeamAnalytics,
  champMap: Map<string, ChampionMeta>,
): Record<Role, string | null> {
  const assigned: Record<Role, string | null> = {
    Top: null,
    Jgl: null,
    Mid: null,
    Bot: null,
    Sup: null,
    Flex: null,
  };
  const remaining = [...picks];

  // Pass 1: exact player pool match for each role
  for (const role of STANDARD_ROLES) {
    const player = team.roster.find((p) => p.role === role);
    if (!player) continue;
    let bestIdx = -1;
    let bestGames = 0;
    remaining.forEach((champ, idx) => {
      const stat = player.pool.find((c) => c.champ === champ);
      if (stat && stat.games > bestGames) {
        bestGames = stat.games;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      assigned[role] = remaining[bestIdx];
      remaining.splice(bestIdx, 1);
    }
  }

  // Pass 2: match by champion primary/secondary role
  for (const role of STANDARD_ROLES) {
    if (assigned[role]) continue;
    const idx = remaining.findIndex((champ) => champMap.get(champ)?.roles.includes(role));
    if (idx >= 0) {
      assigned[role] = remaining[idx];
      remaining.splice(idx, 1);
    }
  }

  // Pass 3: fill any leftover role slots
  for (const role of STANDARD_ROLES) {
    if (!assigned[role] && remaining.length > 0) {
      assigned[role] = remaining.shift() || null;
    }
  }

  return assigned;
}

/** Transparent, data-backed Draft Win Probability + 5v5 Lane Matchup Breakdown */
export function computeDraftWinProbability(
  currentGame: GameDraftState,
  burnedSet: Set<string>,
  blueTeam: TeamAnalytics,
  redTeam: TeamAnalytics,
  champMap: Map<string, ChampionMeta>,
): DraftWinProbability {
  const bluePicks = getGamePicks(currentGame, 'blue');
  const redPicks = getGamePicks(currentGame, 'red');
  const blueAudit = auditComposition(bluePicks, champMap);
  const redAudit = auditComposition(redPicks, champMap);
  const bluePinch = evaluateTeamPinch(blueTeam, burnedSet, currentGame);
  const redPinch = evaluateTeamPinch(redTeam, burnedSet, currentGame);

  const blueRoles = assignPicksToRoles(bluePicks, blueTeam, champMap);
  const redRoles = assignPicksToRoles(redPicks, redTeam, champMap);

  const factors: WinProbFactor[] = [];

  // 1. Historical Side & Team Strength Edge
  const sideDelta = Number((((blueTeam.blueWr - redTeam.redWr) * 18)).toFixed(1));
  factors.push({
    label: 'Side & Team Baseline',
    delta: sideDelta,
    detail: `${blueTeam.name} ${Math.round(blueTeam.blueWr * 100)}% Blue WR vs ${redTeam.name} ${Math.round(redTeam.redWr * 100)}% Red WR`,
  });

  // 2. Lane-by-Lane Player Comfort WR + 5v5 Matchup Table
  let comfortScoreSum = 0;
  let comfortPairs = 0;
  const laneMatchups: LaneMatchupRow[] = STANDARD_ROLES.map((role) => {
    const bp = blueTeam.roster.find((p) => p.role === role) || null;
    const rp = redTeam.roster.find((p) => p.role === role) || null;
    const bc = blueRoles[role];
    const rc = redRoles[role];

    const bStat = bc && bp ? bp.pool.find((c) => c.champ === bc) : undefined;
    const rStat = rc && rp ? rp.pool.find((c) => c.champ === rc) : undefined;
    const bMeta = bc ? champMap.get(bc) : undefined;
    const rMeta = rc ? champMap.get(rc) : undefined;

    const bWr = bStat ? bStat.wr : bMeta ? bMeta.wr : null;
    const rWr = rStat ? rStat.wr : rMeta ? rMeta.wr : null;
    const bGames = bStat ? bStat.games : 0;
    const rGames = rStat ? rStat.games : 0;

    const bPinch = bluePinch.find((p) => p.player.role === role);
    const rPinch = redPinch.find((p) => p.player.role === role);
    const blueComfortOpen = bPinch ? bPinch.availableComfort.length : 5;
    const redComfortOpen = rPinch ? rPinch.availableComfort.length : 5;

    let laneScore = 0;
    if (bWr !== null) laneScore += (bWr - 0.5) * 14 + (bGames >= 3 ? 2.5 : bGames === 0 && bc ? -2.0 : 0);
    if (rWr !== null) laneScore -= (rWr - 0.5) * 14 + (rGames >= 3 ? 2.5 : rGames === 0 && rc ? -2.0 : 0);
    if (bc || rc) {
      comfortScoreSum += laneScore;
      comfortPairs += 1;
    }

    let edge: LaneMatchupRow['edge'] = 'even';
    if (laneScore >= 2.2) edge = 'blue';
    else if (laneScore <= -2.2) edge = 'red';

    let note = 'Awaiting picks';
    if (bc && rc) {
      if (bGames >= 3 && rGames === 0) {
        note = `${bp?.name || 'Blue'} on comfort (${bGames}g) vs off-comfort ${rc}`;
      } else if (rGames >= 3 && bGames === 0) {
        note = `${rp?.name || 'Red'} on comfort (${rGames}g) vs off-comfort ${bc}`;
      } else if (edge === 'blue') {
        note = `${bp?.name || 'Blue'} higher GRID WR (${Math.round((bWr ?? 0.5) * 100)}% vs ${Math.round((rWr ?? 0.5) * 100)}%)`;
      } else if (edge === 'red') {
        note = `${rp?.name || 'Red'} higher GRID WR (${Math.round((rWr ?? 0.5) * 100)}% vs ${Math.round((bWr ?? 0.5) * 100)}%)`;
      } else {
        note = `Skill matchup — ${blueComfortOpen}/5 vs ${redComfortOpen}/5 comfort left`;
      }
    } else if (bc) {
      note = bGames > 0 ? `${bp?.name || 'Blue'} comfort (${bGames}g, ${Math.round((bWr ?? 0.5) * 100)}% WR)` : `Meta pick (${Math.round((bWr ?? 0.5) * 100)}% GRID WR)`;
    } else if (rc) {
      note = rGames > 0 ? `${rp?.name || 'Red'} comfort (${rGames}g, ${Math.round((rWr ?? 0.5) * 100)}% WR)` : `Meta pick (${Math.round((rWr ?? 0.5) * 100)}% GRID WR)`;
    }

    return {
      role,
      bluePlayer: bp,
      redPlayer: rp,
      blueChamp: bc,
      redChamp: rc,
      blueChampGames: bGames,
      blueChampWr: bWr,
      redChampGames: rGames,
      redChampWr: rWr,
      blueComfortOpen,
      redComfortOpen,
      edge,
      note,
    };
  });

  const comfortDelta = Number(Math.max(-12, Math.min(12, comfortScoreSum * 0.65)).toFixed(1));
  factors.push({
    label: 'Champion & Comfort Mastery',
    delta: comfortDelta,
    detail:
      comfortPairs > 0
        ? `Weighted player comfort & GRID WR across ${comfortPairs} drafted lanes`
        : 'Lock picks to score player champion mastery',
  });

  // 3. Composition Structure & Damage Balance
  const auditPenalty = (a: CompAudit) =>
    a.warnings.reduce((acc, w) => acc + (w.level === 'danger' ? 4.5 : w.level === 'warn' ? 2.0 : 0), 0);
  const compDelta = Number((auditPenalty(redAudit) - auditPenalty(blueAudit)).toFixed(1));
  factors.push({
    label: 'Comp Structure & Balance',
    delta: compDelta,
    detail: `Blue ${blueAudit.identity} (${blueAudit.adPct}/${blueAudit.apPct} AD/AP) vs Red ${redAudit.identity} (${redAudit.adPct}/${redAudit.apPct})`,
  });

  // 4. Historical Synergy Duos
  const countSyn = (picks: string[], team: TeamAnalytics) =>
    team.draftDna.synergies.filter((s) => {
      const [a, b] = s.pair.split(' + ');
      return picks.includes(a) && picks.includes(b);
    }).length;
  const blueSynCount = countSyn(bluePicks, blueTeam);
  const redSynCount = countSyn(redPicks, redTeam);
  const synDelta = Number(((blueSynCount - redSynCount) * 3.0).toFixed(1));
  factors.push({
    label: 'Proven GRID Duos',
    delta: synDelta,
    detail: `Blue ${blueSynCount} historical duo(s) vs Red ${redSynCount} historical duo(s)`,
  });

  // 5. Fearless Pool Integrity Edge
  const avgIntegrity = (pinch: PlayerPinchStatus[]) =>
    pinch.length ? pinch.reduce((acc, p) => acc + p.integrityPct, 0) / pinch.length : 100;
  const blueInt = Math.round(avgIntegrity(bluePinch));
  const redInt = Math.round(avgIntegrity(redPinch));
  const pinchDelta = Number(Math.max(-8, Math.min(8, (blueInt - redInt) * 0.14)).toFixed(1));
  factors.push({
    label: 'Fearless Pool Integrity',
    delta: pinchDelta,
    detail: `Remaining comfort pool: Blue ${blueInt}% vs Red ${redInt}% (${burnedSet.size} globally locked)`,
  });

  const totalDelta = factors.reduce((acc, f) => acc + f.delta, 0);
  const blueProb = Number(Math.max(15, Math.min(85, 50 + totalDelta)).toFixed(1));
  const redProb = Number((100 - blueProb).toFixed(1));

  return {
    blueProb,
    redProb,
    factors,
    laneMatchups,
  };
}

/** Generate 30-Second Between-Games Coach Brief in Markdown */
export function generateCoachBriefMarkdown(
  c9: TeamAnalytics,
  opponent: TeamAnalytics,
  games: GameDraftState[],
  currentGameIndex: number,
  champMap: Map<string, ChampionMeta>,
): string {
  const curGame = games[currentGameIndex];
  const burned = getFearlessBurnedSet(games, currentGameIndex);
  const enemyPinch = evaluateTeamPinch(opponent, burned, curGame);
  const c9Side: Side = curGame.blueTeamId === c9.id ? 'blue' : 'red';
  const oppSide: Side = c9Side === 'blue' ? 'red' : 'blue';
  const c9Picks = getGamePicks(curGame, c9Side);
  const oppPicks = getGamePicks(curGame, oppSide);
  const c9Audit = auditComposition(c9Picks, champMap);

  const criticalTargets = enemyPinch.filter((p) => p.risk !== 'STABLE');
  const topTargetBans = opponent.draftDna.bansAgainst.slice(0, 4).map((b) => `${b.champ} (${b.count}x)`).join(', ');
  const topB1 = opponent.draftDna.b1Picks.slice(0, 3).map((b) => `${b.champ} (${b.games}g, ${Math.round(b.wr * 100)}% WR)`).join(', ');
  const fearlessDelta = Math.round((opponent.g35Wr - opponent.g12Wr) * 100);
  const sideBias = opponent.macro.scuttleSide.top >= opponent.macro.scuttleSide.bot ? 'Top-Side' : 'Bot-Side';

  return [
    `# FEARLESS WAR ROOM — 30-Second Coach Brief`,
    `**Matchup:** ${c9.name} (${c9Side.toUpperCase()}) vs. ${opponent.name} (${oppSide.toUpperCase()}) · **Game ${curGame.gameNumber}**`,
    `**Fearless Lockout:** ${burned.size} champions permanently burned from Games 1–${Math.max(1, curGame.gameNumber - 1)}`,
    ``,
    `## 1. Opponent Fearless Vulnerability (${opponent.name})`,
    `- **Side Split:** Blue ${Math.round(opponent.blueWr * 100)}% WR vs. Red ${Math.round(opponent.redWr * 100)}% WR`,
    `- **Deep Series Shift:** G1–2 ${Math.round(opponent.g12Wr * 100)}% WR → G3–5 ${Math.round(opponent.g35Wr * 100)}% WR (${fearlessDelta >= 0 ? '+' : ''}${fearlessDelta}%)`,
    `- **High-Priority B1s:** ${topB1 || 'N/A'}`,
    `- **Historical Respect Bans Against Them:** ${topTargetBans || 'N/A'}`,
    ``,
    `## 2. Role Pinching & Comfort Cliff Targets`,
    ...(criticalTargets.length
      ? criticalTargets.map(
          (t) =>
            `- **[${t.risk}] ${t.player.name} (${t.player.role}):** ${t.integrityPct}% comfort remaining (${t.availableComfort.map((c) => c.champ).join(', ') || 'EXHAUSTED'}). Burned: ${t.burnedComfort.join(', ') || 'None'}.`,
        )
      : [`- No enemy player pinched yet — target ${opponent.roster[1]?.name || 'Jungle'} / ${opponent.roster[2]?.name || 'Mid'} early comfort picks to force a Game 3+ cliff.`]),
    ``,
    `## 3. Early-Game Macro Callouts (GRID Telemetry)`,
    `- **First Blood:** ${Math.round(opponent.macro.firstBloodRate * 100)}% | **First Voidgrubs:** ${Math.round(opponent.macro.firstVoidGrubRate * 100)}% (avg ${opponent.macro.avgVoidGrubs}) | **First Dragon:** ${Math.round(opponent.macro.firstDragonRate * 100)}% (avg ${opponent.macro.avgDragons})`,
    `- **Jungle Tempo Bias:** ${sideBias} (Top Scuttle ${Math.round(opponent.macro.scuttleSide.top * 100)}% vs. Bot ${Math.round(opponent.macro.scuttleSide.bot * 100)}%)`,
    `- **Turret Plate Focus:** Top ${Math.round(opponent.macro.plateShare.top * 100)}% · Mid ${Math.round(opponent.macro.plateShare.mid * 100)}% · Bot ${Math.round(opponent.macro.plateShare.bot * 100)}%`,
    ``,
    `## 4. Current Game ${curGame.gameNumber} Comp Audit (${c9.name})`,
    `- **Picks:** ${c9Picks.join(', ') || 'Draft in progress'}`,
    `- **Enemy Picks:** ${oppPicks.join(', ') || 'Draft in progress'}`,
    `- **Identity:** ${c9Audit.identity} (${c9Audit.adPct}% AD / ${c9Audit.apPct}% AP)`,
    ...c9Audit.warnings.map((w) => `- ${w.level === 'ok' ? '✅' : '⚠️'} ${w.text}`),
  ].join('\n');
}
