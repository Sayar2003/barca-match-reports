/**
 * Normalizes raw Sofascore data into one common match object that the
 * rest of the pipeline (insights, charts, templates) consumes.
 *
 * Confirmed real Sofascore shapes (from actual API responses):
 *   statistics.statistics[period].groups[].statisticsItems[]
 *     each item: { name, key, home, away, homeValue, awayValue,
 *                  homeTotal?, awayTotal?, valueType, ... }
 *     "team" valueType items (tackles won, dribbles, aerial duels) carry
 *     BOTH homeValue (won/completed) AND homeTotal (attempted).
 *   lineups.home.players[] / lineups.away.players[]
 *     each entry: { player: {...}, statistics: {...}, position, substitute }
 *   shotmap.shotmap[]
 *     each entry: { player, isHome, shotType, situation, playerCoordinates,
 *                   bodyPart, time, ... } — NOTE: no per-shot xG field is
 *     present in this endpoint version, only team-level xG from statistics.
 *   bestPlayers.playerOfTheMatch.player.name
 *
 * IMPORTANT: home/away in Sofascore's data reflects the actual home/away
 * fixture assignment, which can differ from which team is "Barcelona" —
 * always resolve via meta.homeTeam, never assume a side.
 */

function findStatItem(statisticsData, key) {
  const periods = statisticsData?.statistics ?? [];
  const allPeriod = periods.find((p) => p.period === "ALL") ?? periods[0];
  if (!allPeriod) return null;

  for (const group of allPeriod.groups ?? []) {
    const item = group.statisticsItems?.find((i) => i.key === key);
    if (item) return item;
  }
  return null;
}

/** Simple value (count/percent) for one side. */
function statValue(statisticsData, key, side) {
  const item = findStatItem(statisticsData, key);
  if (!item) return null;
  return side === "home" ? item.homeValue ?? null : item.awayValue ?? null;
}

/** For "team" valueType items: returns { won, attempted } for one side. */
function statWonAttempted(statisticsData, key, side) {
  const item = findStatItem(statisticsData, key);
  if (!item) return { won: null, attempted: null };
  return side === "home"
    ? { won: item.homeValue ?? null, attempted: item.homeTotal ?? null }
    : { won: item.awayValue ?? null, attempted: item.awayTotal ?? null };
}

function ratio(numerator, denominator) {
  return numerator != null && denominator ? numerator / denominator : null;
}

/** Counts goals for one side by scanning the shotmap (goals aren't in `statistics`). */
function countGoalsFromShotmap(shotmapData, side) {
  const shots = shotmapData?.shotmap ?? [];
  const wantHome = side === "home";
  return shots.filter((s) => s.isHome === wantHome && s.shotType === "goal").length;
}

function extractTeamIds(raw) {
  return {
    homeTeamId: raw.bestPlayers?.bestHomeTeamPlayers?.[0]?.team?.id ?? null,
    awayTeamId: raw.bestPlayers?.bestAwayTeamPlayers?.[0]?.team?.id ?? null,
  };
}

function buildTeamStats(statisticsData, shotmapData, side) {
  const tackles = statWonAttempted(statisticsData, "wonTacklePercent", side);
  const dribbles = statWonAttempted(statisticsData, "dribblesPercentage", side);
  const aerials = statWonAttempted(statisticsData, "aerialDuelsPercentage", side);
  const longBalls = statWonAttempted(statisticsData, "accurateLongBalls", side);
  const crosses = statWonAttempted(statisticsData, "accurateCross", side);

  const passesAttempted = statValue(statisticsData, "passes", side);
  const passesCompleted = statValue(statisticsData, "accuratePasses", side);

  return {
    formation: null, // filled from lineups.home/away.formation in normalizeMatch
    possession: statValue(statisticsData, "ballPossession", side),
    xG: statValue(statisticsData, "expectedGoals", side),
    xGOpen: null, // not broken out separately by Sofascore in this endpoint
    xGSetPiece: null,
    xGOT: statValue(statisticsData, "expectedGoalsOnTarget", side),
    goals: countGoalsFromShotmap(shotmapData, side),
    shots: statValue(statisticsData, "totalShotsOnGoal", side), // Sofascore's key for "total shots"
    shotsOnTarget: statValue(statisticsData, "shotsOnGoal", side),
    shotsOffTarget: statValue(statisticsData, "shotsOffGoal", side),
    shotsBlocked: statValue(statisticsData, "blockedScoringAttempt", side),
    bigChances: statValue(statisticsData, "bigChanceCreated", side),
    bigChancesMissed: statValue(statisticsData, "bigChanceMissed", side),
    passesAttempted,
    passesCompleted,
    passCompletionRate: ratio(passesCompleted, passesAttempted),
    passesFinalThird: statValue(statisticsData, "finalThirdEntries", side),
    progressivePasses: null, // not directly exposed at team level
    longBallsAttempted: longBalls.attempted,
    longBallsCompleted: longBalls.won,
    crossesAttempted: crosses.attempted,
    crossesCompleted: crosses.won,
    crossAccuracy: ratio(crosses.won, crosses.attempted),
    touchesInBox: statValue(statisticsData, "touchesInOppBox", side),
    ppda: null, // Sofascore doesn't expose this directly
    highTurnovers: null,
    tacklesAttempted: tackles.attempted,
    tacklesWon: tackles.won,
    interceptions: statValue(statisticsData, "interceptionWon", side),
    dribblesAttempted: dribbles.attempted,
    dribblesCompleted: dribbles.won,
    duelWonPercent: statValue(statisticsData, "duelWonPercent", side), // % only — no raw count exposed at team level
    aerialDuelsAttempted: aerials.attempted,
    aerialDuelsWon: aerials.won,
    foulsCommitted: statValue(statisticsData, "fouls", side),
    foulsSuffered: null, // not exposed at team level (only per-player as wasFouled)
    offsides: statValue(statisticsData, "offsides", side),
    corners: statValue(statisticsData, "cornerKicks", side),
    cornerGoals: null,
    throwIns: statValue(statisticsData, "throwIns", side),
    distanceCoveredKm: null, // not exposed by Sofascore in these endpoints
    ballRecoveries: statValue(statisticsData, "ballRecovery", side),
    clearances: statValue(statisticsData, "totalClearance", side),
  };
}

/** Maps one Sofascore lineups player entry into our normalized player shape. */
function buildPlayer(entry, side) {
  const info = entry.player ?? {};
  const s = entry.statistics ?? {};

  const aerialAttempted =
    s.aerialWon != null || s.aerialLost != null
      ? (s.aerialWon ?? 0) + (s.aerialLost ?? 0)
      : null;
  const duelsAttempted =
    s.duelWon != null || s.duelLost != null
      ? (s.duelWon ?? 0) + (s.duelLost ?? 0)
      : null;

  return {
    name: info.name ?? null,
    team: side ?? null, // "home" or "away" — needed to filter players by side
    position: entry.position ?? info.position ?? null,
    isSubstitute: entry.substitute ?? null,
    minutesPlayed: s.minutesPlayed ?? null,
    rating: s.rating ?? null,

    goals: s.goals ?? 0,
    assists: s.goalAssist ?? 0,
    xG: null, // not exposed per-player in these endpoints
    xA: null,
    xGChain: null,
    xGBuildup: null,

    shots: s.totalShots ?? 0,
    shotsOnTarget: s.onTargetScoringAttempt ?? 0,
    keyPasses: s.keyPass ?? 0,

    passesAttempted: s.totalPass ?? null,
    passesCompleted: s.accuratePass ?? null,
    passCompletionRate: ratio(s.accuratePass, s.totalPass),

    progressivePasses: null, // not directly exposed; totalProgression mixes passing+carrying
    progressiveCarries: s.progressiveBallCarriesCount ?? null,
    ballCarriesDistance: s.totalBallCarriesDistance ?? null,

    dribblesAttempted: s.totalContest ?? 0,
    dribblesCompleted: s.wonContest ?? 0,

    tacklesAttempted: s.totalTackle ?? 0,
    tacklesWon: s.wonTackle ?? 0,
    interceptions: s.interceptionWon ?? 0,

    duelsWon: s.duelWon ?? 0,
    duelsAttempted,
    aerialDuelsWon: s.aerialWon ?? 0,
    aerialDuelsAttempted: aerialAttempted,

    foulsCommitted: s.fouls ?? 0,
    foulsSuffered: s.wasFouled ?? 0,

    touches: s.touches ?? null,
    touchesInBox: null, // not exposed per-player
    dispossessed: s.dispossessed ?? 0,
    possessionLost: s.possessionLostCtrl ?? null, // broader "lost control" metric, distinct from dispossessed

    crossesAttempted: s.totalCross ?? 0,
    crossesCompleted: s.accurateCross ?? 0,

    // goalkeeper-specific (null for outfield players)
    saves: s.saves ?? null,
    goodHighClaims: s.goodHighClaim ?? null,
    penaltiesFaced: s.penaltyFaced ?? null,

    pressures: null, // Sofascore doesn't expose a direct pressure count
    pressureRegains: null,

    distanceCoveredKm: null, // not exposed (totalBallCarriesDistance is carries only, not full match distance)
    sprintCount: null,

    heatmapData: null,
    averagePosition: null,
  };
}

/**
 * Extracts Sofascore team IDs from bestPlayers data — needed to build
 * crest image URLs. bestHomeTeamPlayers[0].team.id / bestAwayTeamPlayers[0]
 * reliably carry the team id for each side.
 */
function extractTeamIds(raw) {
  return {
    homeTeamId: raw.bestPlayers?.bestHomeTeamPlayers?.[0]?.team?.id ?? null,
    awayTeamId: raw.bestPlayers?.bestAwayTeamPlayers?.[0]?.team?.id ?? null,
  };
}

/**
 * @param {Object} raw - the combined scrape result:
 *   { statistics, bestPlayers, playerOfTheMatch, lineups, shotmap }
 * @param {Object} meta - match-level info not present in these 5 endpoints
 *   (date, competition, score, etc.) — pass in manually per match, or
 *   from a matchDetails-equivalent source later. meta.homeTeam is used
 *   to resolve which normalized side ("home"/"away") is Barcelona.
 */
export function normalizeMatch(raw, meta = {}) {
  const lineupsHome = raw.lineups?.home;
  const lineupsAway = raw.lineups?.away;
  const { homeTeamId, awayTeamId } = extractTeamIds(raw);

  const homePlayers = (lineupsHome?.players ?? []).map((p) => buildPlayer(p, "home"));
  const awayPlayers = (lineupsAway?.players ?? []).map((p) => buildPlayer(p, "away"));

  const homeStats = buildTeamStats(raw.statistics, raw.shotmap, "home");
  const awayStats = buildTeamStats(raw.statistics, raw.shotmap, "away");
  homeStats.formation = lineupsHome?.formation ?? null;
  awayStats.formation = lineupsAway?.formation ?? null;

  return {
    meta: {
      date: meta.date ?? null,
      competition: meta.competition ?? null,
      matchday: meta.matchday ?? null,
      venue: meta.venue ?? null,
      referee: meta.referee ?? null,
      homeTeam: meta.homeTeam ?? null,
      homeTeamId,
      awayTeamId,
      awayTeam: meta.awayTeam ?? null,
      score: meta.score ?? {
        home: countGoalsFromShotmap(raw.shotmap, "home"),
        away: countGoalsFromShotmap(raw.shotmap, "away"),
      },
      halftimeScore: meta.halftimeScore ?? null,
      manOfTheMatch:
        raw.bestPlayers?.playerOfTheMatch?.player?.name ??
        raw.playerOfTheMatch?.player?.name ??
        null,
    },

    team: {
      home: homeStats,
      away: awayStats,
    },

    players: [...homePlayers, ...awayPlayers],

    shotmap: (raw.shotmap?.shotmap ?? []).map((s) => ({
      player: s.player?.name ?? null,
      team: s.isHome ? "home" : "away",
      minute: s.time ?? null,
      xG: null, // not present in this Sofascore endpoint version
      bodyPart: s.bodyPart ?? null,
      situation: s.situation ?? null,
      outcome: s.shotType ?? null, // "goal" | "miss" | "block" | "save" | "post"
      x: s.playerCoordinates?.x ?? null,
      y: s.playerCoordinates?.y ?? null,
      assistedBy: null, // not directly named in shotmap; situation:"assisted" only flags that one existed
    })),

    passNetwork: [],   // not available from these 5 endpoints
    pressEvents: [],   // not available — Sofascore doesn't expose raw press event coordinates here
    setPieces: [],     // fill manually while watching the match
    substitutions: [], // TODO: derive from lineups substitute flags + match events, or fill manually
  };
}