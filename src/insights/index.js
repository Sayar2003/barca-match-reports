/**
 * Insight generators — each function takes the normalized match object
 * and returns detailed findings for one section of the report template.
 *
 * Fixed from the earlier draft:
 *  - opponentExploits/shotsByZone was filtering shots by team === "barca",
 *    but normalize.js tags shots "home"/"away" — this was silently
 *    returning empty results. Now resolves the correct side via getSides().
 *  - pressingStructure/opponentExploits referenced barca.duelsWon, which
 *    doesn't exist on the normalized team object (only duelWonPercent is
 *    available — Sofascore doesn't expose a raw team-level duel count).
 *  - Dropped only fields that are ALWAYS null/empty from these 5 Sofascore
 *    endpoints regardless of match (ppda, per-player xG/xGChain/xGBuildup,
 *    progressivePasses, pressures, distanceCoveredKm) — kept everything
 *    that has real data.
 */

const PASS_COMPLETION_HIGH_THRESHOLD = 0.9;

function getSides(match) {
  const barcaIsHome = match.meta.homeTeam === "FC Barcelona";
  const barcaSide = barcaIsHome ? "home" : "away";
  const opponentSide = barcaIsHome ? "away" : "home";
  return {
    barca: match.team[barcaSide],
    opponent: match.team[opponentSide],
    barcaSide,
    opponentSide,
  };
}

function ratio(numerator, denominator) {
  return denominator ? numerator / denominator : null;
}

export function xgVsActual(match) {
  const { barca, opponent } = getSides(match);

  return {
    summary: null,
    stats: {
      barca: {
        xG: barca.xG,
        goals: barca.goals,
        xGDiff: barca.xG != null && barca.goals != null ? barca.goals - barca.xG : null,
        xGOnTarget: barca.xGOT,
        bigChances: barca.bigChances,
        bigChancesMissed: barca.bigChancesMissed,
        shotConversionRate: ratio(barca.goals, barca.shots),
        shots: barca.shots,
        shotsOnTarget: barca.shotsOnTarget,
      },
      opponent: {
        xG: opponent.xG,
        goals: opponent.goals,
        xGDiff:
          opponent.xG != null && opponent.goals != null
            ? opponent.goals - opponent.xG
            : null,
        shotConversionRate: ratio(opponent.goals, opponent.shots),
        shots: opponent.shots,
      },
    },
    // shot conversion leaders — who's actually clinical, not just shooting a lot
    shotConversionByPlayer: (match.players ?? [])
      .filter((p) => p.shots != null && p.shots > 0)
      .map((p) => ({
        name: p.name,
        shots: p.shots,
        goals: p.goals ?? 0,
        conversionRate: ratio(p.goals ?? 0, p.shots),
      }))
      .sort((a, b) => (b.conversionRate ?? 0) - (a.conversionRate ?? 0)),
    notes: [
      "Per-player xG isn't exposed by Sofascore in these endpoints — only team-level xG is available.",
    ],
  };
}

export function buildupPatterns(match) {
  const { barca } = getSides(match);

  return {
    summary: null,
    stats: {
      possession: barca.possession,
      passesAttempted: barca.passesAttempted,
      passesCompleted: barca.passesCompleted,
      passCompletionRate: barca.passCompletionRate,
      passesFinalThird: barca.passesFinalThird,
      touchesInBox: barca.touchesInBox,
      dribblesAttempted: barca.dribblesAttempted,
      dribblesCompleted: barca.dribblesCompleted,
      dribbleSuccessRate: ratio(barca.dribblesCompleted, barca.dribblesAttempted),
      longBallsAttempted: barca.longBallsAttempted,
      longBallsCompleted: barca.longBallsCompleted,
    },
    topProgressors: (match.players ?? [])
      .map((p) => ({
        name: p.name,
        position: p.position,
        progressiveCarries: p.progressiveCarries,
        ballCarriesDistance: p.ballCarriesDistance,
        dribblesCompleted: p.dribblesCompleted,
        dribbleSuccessRate: ratio(p.dribblesCompleted, p.dribblesAttempted),
      }))
      .sort((a, b) => (b.progressiveCarries ?? 0) - (a.progressiveCarries ?? 0)),
    passCompletionByPlayer: (match.players ?? [])
      .filter((p) => p.passesAttempted != null && p.passesAttempted > 0)
      .map((p) => ({
        name: p.name,
        position: p.position,
        passesAttempted: p.passesAttempted,
        passesCompleted: p.passesCompleted,
        passCompletionRate: p.passCompletionRate,
      }))
      .sort((a, b) => (b.passCompletionRate ?? 0) - (a.passCompletionRate ?? 0)),
    highPassCompletionPlayers: (match.players ?? [])
      .filter((p) => p.passCompletionRate != null && p.passCompletionRate >= PASS_COMPLETION_HIGH_THRESHOLD)
      .map((p) => ({ name: p.name, passCompletionRate: p.passCompletionRate })),
    // build-up contribution composite: progression + completed passes
    // (xGBuildup dropped — not exposed per-player by these endpoints)
    buildUpContributionByPlayer: (match.players ?? [])
      .map((p) => ({
        name: p.name,
        position: p.position,
        progressiveCarries: p.progressiveCarries,
        passesCompleted: p.passesCompleted,
        compositeScore: (p.progressiveCarries ?? 0) * 0.5 + (p.passesCompleted ?? 0) * 0.05,
      }))
      .sort((a, b) => b.compositeScore - a.compositeScore),
    keyConnections: [], // pass network not available from these endpoints
    notes: [],
  };
}

export function pressingStructure(match) {
  const { barca, opponent } = getSides(match);

  return {
    summary: null,
    stats: {
      tacklesAttempted: barca.tacklesAttempted,
      tacklesWon: barca.tacklesWon,
      tackleSuccessRate: ratio(barca.tacklesWon, barca.tacklesAttempted),
      interceptions: barca.interceptions,
      tacklesPlusInterceptions: (barca.tacklesWon ?? 0) + (barca.interceptions ?? 0),
      duelWonPercent: barca.duelWonPercent, // Sofascore only exposes this as a % at team level, no raw count
      aerialDuelsAttempted: barca.aerialDuelsAttempted,
      aerialDuelsWon: barca.aerialDuelsWon,
      aerialDuelSuccessRate: ratio(barca.aerialDuelsWon, barca.aerialDuelsAttempted),
      ballRecoveries: barca.ballRecoveries,
      opponentDuelWonPercent: opponent.duelWonPercent,
    },
    tacklesAndInterceptionsByPlayer: (match.players ?? [])
      .filter((p) => p.tacklesWon != null || p.interceptions != null)
      .map((p) => ({
        name: p.name,
        position: p.position,
        tacklesAttempted: p.tacklesAttempted,
        tacklesWon: p.tacklesWon,
        interceptions: p.interceptions,
        combined: (p.tacklesWon ?? 0) + (p.interceptions ?? 0),
      }))
      .sort((a, b) => b.combined - a.combined),
    aerialDuelsByPlayer: (match.players ?? [])
      .filter((p) => p.aerialDuelsAttempted != null && p.aerialDuelsAttempted > 0)
      .map((p) => ({
        name: p.name,
        position: p.position,
        aerialDuelsAttempted: p.aerialDuelsAttempted,
        aerialDuelsWon: p.aerialDuelsWon,
        aerialDuelSuccessRate: ratio(p.aerialDuelsWon, p.aerialDuelsAttempted),
      }))
      .sort((a, b) => (b.aerialDuelsWon ?? 0) - (a.aerialDuelsWon ?? 0)),
    notes: [],
  };
}

export function opponentExploits(match) {
  const { opponent, barcaSide } = getSides(match);

  // FIX: shots are tagged "home"/"away" in normalize.js, not "barca"/"opponent"
  const barcaShots = (match.shotmap ?? []).filter((s) => s.team === barcaSide);

  return {
    summary: null,
    stats: {
      opponentDuelWonPercent: opponent.duelWonPercent, // FIX: was opponent.duelsWon (doesn't exist)
      opponentAerialDuelsWon: opponent.aerialDuelsWon,
      opponentAerialDuelSuccessRate: ratio(opponent.aerialDuelsWon, opponent.aerialDuelsAttempted),
      opponentFoulsCommitted: opponent.foulsCommitted,
      opponentTacklesWon: opponent.tacklesWon,
    },
    shotsByZone: barcaShots.reduce((acc, s) => {
      if (s.x == null) return acc;
      // Sofascore's x is distance-from-goal (attacker-relative), not left/right —
      // "zone" here means shot distance, not pitch side
      const zone = s.x < 12 ? "close-range" : s.x < 25 ? "mid-range" : "long-range";
      acc[zone] = (acc[zone] ?? 0) + 1;
      return acc;
    }, {}),
    chancesBySituation: barcaShots.reduce((acc, s) => {
      acc[s.situation ?? "unknown"] = (acc[s.situation ?? "unknown"] ?? 0) + 1;
      return acc;
    }, {}),
    notes: [
      "Shot x is distance from goal (Sofascore's attacker-relative coordinates), not pitch side — 'zone' reflects shot distance.",
    ],
  };
}

export function setPieceBreakdown(match) {
  const setPieces = match.setPieces ?? [];
  return {
    summary: null,
    stats: {
      totalSetPieces: setPieces.length,
      byType: setPieces.reduce((acc, sp) => {
        acc[sp.type] = (acc[sp.type] ?? 0) + 1;
        return acc;
      }, {}),
      goalsFromSetPieces: setPieces.filter((sp) => sp.outcome === "goal").length,
    },
    routines: setPieces,
    notes: ["Sofascore doesn't expose set-piece routine detail — fill in manually while watching the match."],
  };
}

export function standoutPlayerOrWrinkle(match) {
  return {
    summary: null,
    // xGChain/xGBuildup dropped — not exposed per-player by these endpoints
    candidates: (match.players ?? [])
      .map((p) => ({
        name: p.name,
        position: p.position,
        rating: p.rating,
        progressiveActions: p.progressiveCarries ?? 0,
        defensiveActions: (p.tacklesWon ?? 0) + (p.interceptions ?? 0),
      }))
      .sort((a, b) => b.progressiveActions + b.defensiveActions - (a.progressiveActions + a.defensiveActions)),
    substitutionImpact: [], // TODO: derive from lineups substitute flags + match events
    notes: [],
  };
}

export function playerPerformanceStats(match) {
  const { barca } = getSides(match);
  const teamGoals = barca.goals ?? 0;

  return {
    summary: null,
    stats: {
      teamFoulsCommitted: barca.foulsCommitted,
    },
    // distanceCoveredByPlayer intentionally omitted — Sofascore doesn't
    // expose full match distance run in these endpoints (only carry distance)
    foulsByPlayer: (match.players ?? [])
      .filter((p) => p.foulsCommitted > 0 || p.foulsSuffered > 0)
      .map((p) => ({ name: p.name, foulsCommitted: p.foulsCommitted, foulsSuffered: p.foulsSuffered })),
    goalInvolvementByPlayer: (match.players ?? [])
      .map((p) => {
        const involvements = (p.goals ?? 0) + (p.assists ?? 0);
        return {
          name: p.name,
          position: p.position,
          goals: p.goals ?? 0,
          assists: p.assists ?? 0,
          goalInvolvements: involvements,
          goalInvolvementRatio: ratio(involvements, teamGoals),
        };
      })
      .filter((p) => p.goalInvolvements > 0)
      .sort((a, b) => b.goalInvolvements - a.goalInvolvements),
    notes: [],
  };
}

/**
 * Runs LAST — picks the single sharpest, most shareable finding.
 * Now also checks for dominant-performance stories (big shot/possession
 * gap), since blowout wins are often the real headline, not xG diff.
 */
export function generateHookInsight(allInsights, match) {
  const candidates = [];
  const { barca, opponent } = getSides(match);

  const shotGap = (barca.shots ?? 0) - (opponent.shots ?? 0);
  const possessionGap = (barca.possession ?? 0) - (opponent.possession ?? 0);
  if (shotGap >= 12 || possessionGap >= 30) {
    candidates.push({
      score: Math.abs(shotGap) + Math.abs(possessionGap) / 2,
      summary: `Total domination: Barça had ${barca.shots} shots to the opposition's ${opponent.shots}, and ${barca.possession}% possession.`,
      source: "dominance",
    });
  }

  const xg = allInsights.xgVsActual;
  if (xg?.stats?.barca?.xGDiff != null) {
    candidates.push({
      score: Math.abs(xg.stats.barca.xGDiff) * 3,
      summary: `Barça ${xg.stats.barca.xGDiff >= 0 ? "outscored" : "underperformed"} their xG by ${Math.abs(xg.stats.barca.xGDiff).toFixed(2)} (${xg.stats.barca.goals} goals from ${xg.stats.barca.xG} xG)`,
      source: "xgVsActual",
    });
  }

  const press = allInsights.pressingStructure;
  if (press?.stats?.tackleSuccessRate != null) {
    candidates.push({
      score: Math.abs(press.stats.tackleSuccessRate - 0.6) * 5,
      summary: `Tackle success rate of ${(press.stats.tackleSuccessRate * 100).toFixed(0)}% (${press.stats.tacklesWon}/${press.stats.tacklesAttempted})`,
      source: "pressingStructure",
    });
  }

  if (candidates.length === 0) return { summary: null, source: null };

  candidates.sort((a, b) => b.score - a.score);
  return { summary: candidates[0].summary, source: candidates[0].source };
}