/**
 * Assembles everything (hook, quick facts, insight sections) into one
 * structured report object, plus a markdown renderer for reading or
 * adapting into an X thread. Charts stay as separate SVG files — this
 * module just tells you which chart goes with which section.
 */

function pct(value, decimals = 0) {
  return value == null ? "—" : `${value.toFixed(decimals)}%`;
}

function num(value, decimals = 2) {
  return value == null ? "—" : Number.isInteger(value) ? value : value.toFixed(decimals);
}

/**
 * @param {Object} match - normalized match object
 * @param {Object} insightsData - { xg, buildup, pressing, exploits, standout, perf, hook, quickFacts }
 *   (the outputs of each insights/index.js function, already computed by the caller)
 */
export function buildReport(match, insightsData) {
  const { xg, buildup, pressing, exploits, perf, hook, quickFacts } = insightsData;
  const barcaIsHome = match.meta.homeTeam === "FC Barcelona";
  const barcaScore = barcaIsHome ? match.meta.score?.home : match.meta.score?.away;
  const opponentScore = barcaIsHome ? match.meta.score?.away : match.meta.score?.home;
  const opponentName = barcaIsHome ? match.meta.awayTeam : match.meta.homeTeam;

  return {
    header: {
      homeTeam: match.meta.homeTeam,
      awayTeam: match.meta.awayTeam,
      score: match.meta.score,
      manOfTheMatch: match.meta.manOfTheMatch,
    },

    hook: hook?.summary ?? null,

    quickFacts: quickFacts ?? [],

    sections: [
      {
        title: "xG vs Actual",
        chart: "shotMap",
        lines: [
          `Barça: ${num(xg.stats.barca.xG)} xG → ${xg.stats.barca.goals} goals (${xg.stats.barca.xGDiff >= 0 ? "+" : ""}${num(xg.stats.barca.xGDiff)})`,
          `${opponentName}: ${num(xg.stats.opponent.xG)} xG → ${xg.stats.opponent.goals} goals (${xg.stats.opponent.xGDiff >= 0 ? "+" : ""}${num(xg.stats.opponent.xGDiff)})`,
          `Shots: ${xg.stats.barca.shots} vs ${xg.stats.opponent.shots} | On target: ${xg.stats.barca.shotsOnTarget}`,
          `Big chances: ${xg.stats.barca.bigChances} created, ${xg.stats.barca.bigChancesMissed} missed`,
          ...Object.entries(exploits.shotsByZone).map(([zone, count]) => `Shots by distance — ${zone}: ${count}`),
        ],
        topPerformers: xg.shotConversionByPlayer
          .filter((p) => p.team === (barcaIsHome ? "home" : "away") && p.goals > 0)
          .slice(0, 3)
          .map((p) => `${p.name}: ${p.goals}/${p.shots} shots (${pct(p.conversionRate * 100)})`),
      },
      {
        title: "Shot Timing",
        chart: "shotTiming",
        lines: ["When each shot happened across the 90 minutes — see chart."],
        topPerformers: [],
      },
      {
        title: "Buildup & Possession",
        chart: "passCompletion",
        lines: [
          `Possession: ${pct(buildup.stats.possession)}`,
          `Passes: ${buildup.stats.passesCompleted}/${buildup.stats.passesAttempted} (${pct(buildup.stats.passCompletionRate * 100)})`,
          `Touches in box: ${buildup.stats.touchesInBox}`,
          `Dribbles: ${buildup.stats.dribblesCompleted}/${buildup.stats.dribblesAttempted}`,
        ],
        topPerformers: buildup.topProgressors
          .slice(0, 3)
          .map((p) => `${p.name}: ${p.progressiveCarries ?? 0} progressive carries`),
      },
      {
        title: "Defensive Workload",
        chart: null,
        lines: [
          `Tackles: ${pressing.stats.tacklesWon}/${pressing.stats.tacklesAttempted} (${pct(pressing.stats.tackleSuccessRate * 100)})`,
          `Interceptions: ${pressing.stats.interceptions}`,
          `Aerial duels: ${pressing.stats.aerialDuelsWon}/${pressing.stats.aerialDuelsAttempted}`,
          `Ball recoveries: ${pressing.stats.ballRecoveries}`,
        ],
        topPerformers: pressing.tacklesAndInterceptionsByPlayer
          .filter((p) => p.combined > 0)
          .slice(0, 3)
          .map((p) => `${p.name}: ${p.combined} (${p.tacklesWon} tackles, ${p.interceptions} interceptions)`),
      },
      {
        title: "Goal Involvements",
        chart: "playerShotMap",
        lines: [],
        topPerformers: perf.goalInvolvementByPlayer
          .slice(0, 5)
          .map((p) => `${p.name}: ${p.goals}G ${p.assists}A (${pct(p.goalInvolvementRatio * 100)} of goals)`),
      },
    ],

    footer: {
      note: "Stats via Sofascore. Per-shot xG and pass-network data not available from current data source.",
    },
  };
}

/**
 * Renders the structured report as markdown text — readable standalone,
 * or split into chunks for an X thread (each ## section is a natural
 * thread-post boundary).
 */
export function renderReportMarkdown(report) {
  const lines = [];
  const { header } = report;

  lines.push(`# ${header.homeTeam} ${header.score?.home ?? "?"} - ${header.score?.away ?? "?"} ${header.awayTeam}`);
  if (header.manOfTheMatch) lines.push(`**Player of the Match:** ${header.manOfTheMatch}`);
  lines.push("");

  if (report.hook) {
    lines.push(`> ${report.hook}`);
    lines.push("");
  }

  if (report.quickFacts.length > 0) {
    lines.push("## Quick Facts");
    report.quickFacts.forEach((f) => lines.push(`- ${f}`));
    lines.push("");
  }

  for (const section of report.sections) {
    lines.push(`## ${section.title}`);
    if (section.chart) lines.push(`*[chart: ${section.chart}]*`);
    section.lines.forEach((l) => lines.push(l));
    if (section.topPerformers.length > 0) {
      lines.push("");
      lines.push("**Top performers:**");
      section.topPerformers.forEach((p) => lines.push(`- ${p}`));
    }
    lines.push("");
  }

  lines.push("---");
  lines.push(report.footer.note);

  return lines.join("\n");
}