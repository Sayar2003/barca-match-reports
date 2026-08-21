/**
 * Insight generators — each function takes the normalized match object
 * and returns detailed findings for one section of the report template.
 */

const PASS_COMPLETION_HIGH_THRESHOLD = 0.9; // 90%+

function getSides(match) {
  const barcaIsHome = match.meta.homeTeam === "FC Barcelona";
  return {
    barca: barcaIsHome ? match.team.home : match.team.away,
    opponent: barcaIsHome ? match.team.away : match.team.home,
    barcaIsHome,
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
        xGOpenPlay: barca.xGOpen,
        xGSetPiece: barca.xGSetPiece,
        xGOnTarget: barca.xGOT,
        bigChances: barca.bigChances,
        bigChancesMissed: barca.bigChancesMissed,
        shotConversionRate: ratio(barca.goals, barca.shots),
      },
      opponent: {
        xG: opponent.xG,
        goals: opponent.goals,
        xGDiff:
          opponent.xG != null && opponent.goals != null
            ? opponent.goals - opponent.xG
            : null,
        shotConversionRate: ratio(opponent.goals, opponent.shots),
      },
    },
    playerXgDiffs: (match.players ?? [])
      .filter((p) => p.xG != null && p.goals != null)
      .map((p) => ({
        name: p.name,
        goals: p.goals,
        xG: p.xG,
        diff: p.goals - p.xG,
      })),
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
    notes: [],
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
      passCompletionRate:
        barca.passCompletionRate ?? ratio(barca.passesCompleted, barca.passesAttempted),
      passesFinalThird: barca.passesFinalThird,
      progressivePasses: barca.progressivePasses,
      touchesInBox: barca.touchesInBox,
      dribblesAttempted: barca.dribblesAttempted,
      dribblesCompleted: barca.dribblesCompleted,
      dribbleSuccessRate: ratio(barca.dribblesCompleted, barca.dribblesAttempted),
    },
    topProgressors: (match.players ?? [])
      .filter((p) => p.progressivePasses != null || p.progressiveCarries != null)
      .map((p) => ({
        name: p.name,
        position: p.position,
        progressivePasses: p.progressivePasses,
        progressiveCarries: p.progressiveCarries,
        dribblesCompleted: p.dribblesCompleted,
        dribbleSuccessRate: ratio(p.dribblesCompleted, p.dribblesAttempted),
      }))
      .sort(
        (a, b) =>
          (b.progressivePasses ?? 0) + (b.progressiveCarries ?? 0) -
          ((a.progressivePasses ?? 0) + (a.progressiveCarries ?? 0))
      ),
    // pass completion rate per player + who clears the "high" threshold
    passCompletionByPlayer: (match.players ?? [])
      .filter((p) => p.passesAttempted != null && p.passesAttempted > 0)
      .map((p) => ({
        name: p.name,
        position: p.position,
        passesAttempted: p.passesAttempted,
        passesCompleted: p.passesCompleted,
        passCompletionRate:
          p.passCompletionRate ?? ratio(p.passesCompleted, p.passesAttempted),
      }))
      .sort((a, b) => (b.passCompletionRate ?? 0) - (a.passCompletionRate ?? 0)),
    highPassCompletionPlayers: (match.players ?? [])
      .filter((p) => {
        const rate = p.passCompletionRate ?? ratio(p.passesCompleted, p.passesAttempted);
        return rate != null && rate >= PASS_COMPLETION_HIGH_THRESHOLD;
      })
      .map((p) => ({
        name: p.name,
        passCompletionRate: p.passCompletionRate ?? ratio(p.passesCompleted, p.passesAttempted),
      })),
    // build-up contribution composite: progression + buildup xG + completed passes
    buildUpContributionByPlayer: (match.players ?? [])
      .map((p) => ({
        name: p.name,
        position: p.position,
        xGBuildup: p.xGBuildup,
        progressivePasses: p.progressivePasses,
        progressiveCarries: p.progressiveCarries,
        passesCompleted: p.passesCompleted,
        compositeScore:
          (p.xGBuildup ?? 0) * 10 +
          (p.progressivePasses ?? 0) * 0.5 +
          (p.progressiveCarries ?? 0) * 0.5,
      }))
      .sort((a, b) => b.compositeScore - a.compositeScore),
    keyConnections: (match.passNetwork ?? [])
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
      .slice(0, 5),
    notes: [],
  };
}

export function pressingStructure(match) {
  const { barca, opponent } = getSides(match);

  return {
    summary: null,
    stats: {
      ppda: barca.ppda,
      highTurnovers: barca.highTurnovers,
      tacklesAttempted: barca.tacklesAttempted,
      tacklesWon: barca.tacklesWon,
      tackleSuccessRate: ratio(barca.tacklesWon, barca.tacklesAttempted),
      interceptions: barca.interceptions,
      tacklesPlusInterceptions: (barca.tacklesWon ?? 0) + (barca.interceptions ?? 0),
      duelsWon: barca.duelsWon,
      aerialDuelsAttempted: barca.aerialDuelsAttempted,
      aerialDuelsWon: barca.aerialDuelsWon,
      aerialDuelSuccessRate: ratio(barca.aerialDuelsWon, barca.aerialDuelsAttempted),
      opponentPpda: opponent.ppda,
    },
    pressureRegainZones: (match.pressEvents ?? [])
      .filter((e) => e.outcome === "regain")
      .map((e) => ({ x: e.x, y: e.y, minute: e.minute, player: e.player })),
    topPressers: (match.players ?? [])
      .filter((p) => p.pressures != null)
      .map((p) => ({
        name: p.name,
        pressures: p.pressures,
        pressureRegains: p.pressureRegains,
        regainRate: ratio(p.pressureRegains, p.pressures),
      }))
      .sort((a, b) => (b.pressures ?? 0) - (a.pressures ?? 0)),
    // tackles + interceptions per player — core defensive workload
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
    // aerial duels per player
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
  const { opponent } = getSides(match);

  return {
    summary: null,
    stats: {
      opponentDuelsWon: opponent.duelsWon,
      opponentAerialDuelsWon: opponent.aerialDuelsWon,
      opponentAerialDuelSuccessRate: ratio(
        opponent.aerialDuelsWon,
        opponent.aerialDuelsAttempted
      ),
      opponentFoulsCommitted: opponent.foulsCommitted,
      opponentFoulsSuffered: opponent.foulsSuffered,
      opponentTacklesWon: opponent.tacklesWon,
    },
    shotsByZone: (match.shotmap ?? [])
      .filter((s) => s.team === "barca")
      .reduce((acc, s) => {
        const zone = s.x < 33 ? "left" : s.x > 66 ? "right" : "central";
        acc[zone] = (acc[zone] ?? 0) + 1;
        return acc;
      }, {}),
    chancesBySituation: (match.shotmap ?? [])
      .filter((s) => s.team === "barca")
      .reduce((acc, s) => {
        acc[s.situation ?? "unknown"] = (acc[s.situation ?? "unknown"] ?? 0) + 1;
        return acc;
      }, {}),
    notes: [],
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
    routines: setPieces.map((sp) => ({
      type: sp.type,
      minute: sp.minute,
      routine: sp.routine,
      outcome: sp.outcome,
      targetedPlayer: sp.targetedPlayer,
      opponentMarking: sp.marking,
    })),
    notes: [],
  };
}

export function standoutPlayerOrWrinkle(match) {
  return {
    summary: null,
    candidates: (match.players ?? [])
      .map((p) => ({
        name: p.name,
        position: p.position,
        rating: p.rating,
        xGChain: p.xGChain,
        xGBuildup: p.xGBuildup,
        progressiveActions: (p.progressivePasses ?? 0) + (p.progressiveCarries ?? 0),
        defensiveActions:
          (p.tacklesWon ?? 0) + (p.interceptions ?? 0) + (p.pressureRegains ?? 0),
      }))
      .sort(
        (a, b) =>
          b.progressiveActions + b.defensiveActions -
          (a.progressiveActions + a.defensiveActions)
      ),
    substitutionImpact: (match.substitutions ?? []).map((s) => ({
      player: s.player,
      minute: s.minute,
      tacticalNote: s.tacticalNote,
    })),
    notes: [],
  };
}

/**
 * New: player physical/discipline/involvement stats — covers distance
 * covered, fouls committed/suffered, and goal involvement ratio, which
 * don't fit neatly under the tactical sections above.
 */
export function playerPerformanceStats(match) {
  const { barca } = getSides(match);
  const teamGoals = barca.goals ?? 0;

  return {
    summary: null,
    stats: {
      teamDistanceCoveredKm: barca.distanceCoveredKm,
      teamFoulsCommitted: barca.foulsCommitted,
      teamFoulsSuffered: barca.foulsSuffered,
    },
    distanceCoveredByPlayer: (match.players ?? [])
      .filter((p) => p.distanceCoveredKm != null)
      .map((p) => ({
        name: p.name,
        position: p.position,
        distanceCoveredKm: p.distanceCoveredKm,
        sprintCount: p.sprintCount,
      }))
      .sort((a, b) => (b.distanceCoveredKm ?? 0) - (a.distanceCoveredKm ?? 0)),
    foulsByPlayer: (match.players ?? [])
      .filter((p) => p.foulsCommitted != null || p.foulsSuffered != null)
      .map((p) => ({
        name: p.name,
        foulsCommitted: p.foulsCommitted,
        foulsSuffered: p.foulsSuffered,
      })),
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

export function generateHookInsight(allInsights) {
  const candidates = [];

  const xg = allInsights.xgVsActual;
  if (xg?.stats?.barca?.xGDiff != null) {
    candidates.push({
      score: Math.abs(xg.stats.barca.xGDiff),
      summary: `Barça ${xg.stats.barca.xGDiff >= 0 ? "outscored" : "underperformed"} their xG by ${Math.abs(xg.stats.barca.xGDiff).toFixed(2)} (${xg.stats.barca.goals} goals from ${xg.stats.barca.xG} xG)`,
      source: "xgVsActual",
    });
  }

  const press = allInsights.pressingStructure;
  if (press?.stats?.tackleSuccessRate != null) {
    candidates.push({
      score: Math.abs(press.stats.tackleSuccessRate - 0.6) * 10,
      summary: `Tackle success rate of ${(press.stats.tackleSuccessRate * 100).toFixed(0)}% (${press.stats.tacklesWon}/${press.stats.tacklesAttempted})`,
      source: "pressingStructure",
    });
  }

  if (candidates.length === 0) {
    return { summary: null, source: null };
  }

  candidates.sort((a, b) => b.score - a.score);
  return { summary: candidates[0].summary, source: candidates[0].source };
}