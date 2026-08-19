/**
 * Normalizes raw data from FotMob and Sofascore into one common
 * match object that the rest of the pipeline (insights, charts,
 * templates) consumes — so those layers never need to know which
 * source a stat came from.
 */

export function normalizeMatch({ fotmobData, sofascoreData }) {
  return {
    meta: {
      date: null,
      competition: null,
      matchday: null,
      venue: null,
      referee: null,
      homeTeam: null,
      awayTeam: null,
      score: null,
      halftimeScore: null,
      manOfTheMatch: null,
    },

    team: {
      home: {
        formation: null,
        xG: null,
        xGOpen: null,
        xGSetPiece: null,
        xGOT: null,
        goals: null,
        possession: null,
        shots: null,
        shotsOnTarget: null,
        shotsOffTarget: null,
        shotsBlocked: null,
        shotConversionRate: null,       // goals / shots
        bigChances: null,
        bigChancesMissed: null,
        passesAttempted: null,
        passesCompleted: null,
        passCompletionRate: null,       // passesCompleted / passesAttempted
        passesFinalThird: null,
        progressivePasses: null,
        crosses: null,
        crossAccuracy: null,
        touchesInBox: null,
        ppda: null,
        highTurnovers: null,
        tacklesAttempted: null,
        tacklesWon: null,
        interceptions: null,
        dribblesAttempted: null,
        dribblesCompleted: null,
        duelsWon: null,
        aerialDuelsAttempted: null,
        aerialDuelsWon: null,
        foulsCommitted: null,
        foulsSuffered: null,
        offsides: null,
        corners: null,
        cornerGoals: null,
        throwIns: null,
        distanceCoveredKm: null,        // team total
      },
      away: {
        // mirrors home shape
      },
    },

    players: [
      // {
      //   name, position, minutesPlayed, rating,
      //   goals, assists,
      //   xG, xA, xGChain, xGBuildup,
      //   shots, shotsOnTarget, shotConversionRate,
      //   keyPasses,
      //   passesAttempted, passesCompleted, passCompletionRate,
      //   progressivePasses, progressiveCarries,
      //   dribblesAttempted, dribblesCompleted, dribbleSuccessRate,
      //   tacklesAttempted, tacklesWon, interceptions,
      //   duelsWon, aerialDuelsAttempted, aerialDuelsWon,
      //   foulsCommitted, foulsSuffered,
      //   touches, touchesInBox, dispossessed,
      //   pressures, pressureRegains,
      //   distanceCoveredKm, sprintCount,
      //   goalInvolvements,          // goals + assists
      //   goalInvolvementRatio,      // goalInvolvements / team goals
      //   buildUpContribution,       // composite score, see insights layer
      //   heatmapData, averagePosition: { x, y },
      // }
    ],

    shotmap: [
      // { player, team, minute, xG, bodyPart, situation, outcome, x, y, assistedBy }
    ],

    passNetwork: [
      // { fromPlayer, toPlayer, count, avgFromPos: {x,y}, avgToPos: {x,y} }
    ],

    pressEvents: [
      // { player, minute, x, y, outcome: "regain" | "foul" | "evaded" }
    ],

    setPieces: [
      // { type, minute, routine, outcome, targetedPlayer, marking }
    ],

    substitutions: [
      // { player, minute, reason, tacticalNote }
    ],
  };
}