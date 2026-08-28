/**
 * Generates a single, styled HTML page combining the score, hook, quick
 * facts, and all stat sections with charts embedded inline as raw SVG.
 * This gets screenshotted to JPG via Puppeteer (see render/renderReportImage.js)
 * for posting to X/Instagram — one shareable image, no separate chart files.
 *
 * Takes the raw insight objects directly (not the formatted report.js
 * text output) so stat numbers come straight from the source data —
 * no fragile regex-parsing of pre-formatted strings.
 */

const BARCA_BLUE = "#004d98";
const BARCA_RED = "#a50044";
const BARCA_GOLD = "#edbb00";

function escapeHtml(str) {
  if (str == null) return "";
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function fmtPct(value, decimals = 0) {
  return value == null ? "—" : `${value.toFixed(decimals)}%`;
}

function fmtNum(value, decimals = 2) {
  return value == null ? "—" : Number.isInteger(value) ? String(value) : value.toFixed(decimals);
}

function statCard(label, value) {
  return `
    <div class="stat-card">
      <div class="stat-value">${escapeHtml(value)}</div>
      <div class="stat-label">${escapeHtml(label)}</div>
    </div>`;
}

function sectionBlock(title, statCardsHtml, chartSvg, performerLines) {
  return `
    <div class="section">
      <div class="section-title">${escapeHtml(title)}</div>
      ${statCardsHtml ? `<div class="stat-grid">${statCardsHtml}</div>` : ""}
      ${chartSvg ? `<div class="chart-wrap">${chartSvg}</div>` : ""}
      ${performerLines && performerLines.length > 0 ? `
        <div class="performers">
          ${performerLines.map((l) => `<div class="performer-line">${escapeHtml(l)}</div>`).join("")}
        </div>` : ""}
    </div>`;
}

/**
 * @param {Object} match - normalized match object
 * @param {Object} data - { xg, buildup, pressing, perf, hook, quickFacts }
 *   (the raw outputs of each insights/index.js function)
 * @param {Object} charts - { shotMap, passCompletion, playerShotMap } raw SVG strings
 */
export function generateReportHTML(match, data, charts) {
  const { xg, buildup, pressing, perf, hook, quickFacts } = data;
  const barcaIsHome = match.meta.homeTeam === "FC Barcelona";
  const opponentName = barcaIsHome ? match.meta.awayTeam : match.meta.homeTeam;
  const barcaSide = barcaIsHome ? "home" : "away";

  const xgTopPerformers = xg.shotConversionByPlayer
    .filter((p) => p.team === barcaSide && p.goals > 0)
    .slice(0, 3)
    .map((p) => `${p.name}: ${p.goals}/${p.shots} shots (${fmtPct((p.conversionRate ?? 0) * 100)})`);

  const buildupTopPerformers = buildup.topProgressors
    .slice(0, 3)
    .map((p) => `${p.name}: ${p.progressiveCarries ?? 0} progressive carries`);

  const defenseTopPerformers = pressing.tacklesAndInterceptionsByPlayer
    .filter((p) => p.combined > 0)
    .slice(0, 3)
    .map((p) => `${p.name}: ${p.combined} (${p.tacklesWon} tackles, ${p.interceptions} interceptions)`);

  const goalTopPerformers = perf.goalInvolvementByPlayer
    .slice(0, 5)
    .map((p) => `${p.name}: ${p.goals}G ${p.assists}A (${fmtPct((p.goalInvolvementRatio ?? 0) * 100)} of goals)`);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: 1080px;
    font-family: 'Segoe UI', Arial, sans-serif;
    background: #f4f4f2;
    color: #1a1a1a;
  }
  .header {
    background: linear-gradient(135deg, ${BARCA_BLUE} 0%, ${BARCA_RED} 100%);
    color: white;
    padding: 40px 50px 32px;
  }
  .header-top {
    font-size: 15px;
    letter-spacing: 2px;
    text-transform: uppercase;
    opacity: 0.85;
    margin-bottom: 12px;
    text-align: center;
  }
  .score-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 28px;
  }
  .team-name { font-size: 26px; font-weight: 600; max-width: 300px; text-align: center; }
  .score { font-size: 54px; font-weight: 800; }
  .dash { font-size: 38px; opacity: 0.7; }
  .motm {
    text-align: center;
    margin-top: 16px;
    font-size: 16px;
    opacity: 0.9;
  }
  .hook-banner {
    background: ${BARCA_GOLD};
    color: #3a2c00;
    padding: 20px 50px;
    font-size: 19px;
    font-weight: 600;
    text-align: center;
    line-height: 1.4;
  }
  .quick-facts {
    background: white;
    padding: 28px 50px;
    border-bottom: 1px solid #e0e0e0;
  }
  .quick-facts-title {
    font-size: 13px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: #888;
    margin-bottom: 14px;
    font-weight: 700;
  }
  .fact-line {
    font-size: 17px;
    padding: 8px 0 8px 24px;
    position: relative;
    line-height: 1.4;
  }
  .fact-line::before {
    content: "\\25AA";
    position: absolute;
    left: 0;
    color: ${BARCA_RED};
  }
  .section {
    background: white;
    padding: 32px 50px;
    border-bottom: 1px solid #e0e0e0;
  }
  .section-title {
    font-size: 22px;
    font-weight: 700;
    color: ${BARCA_BLUE};
    margin-bottom: 20px;
    padding-bottom: 10px;
    border-bottom: 3px solid ${BARCA_GOLD};
    display: inline-block;
  }
  .stat-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
    margin-bottom: 20px;
  }
  .stat-card {
    background: #f4f4f2;
    border-radius: 10px;
    padding: 16px 12px;
    text-align: center;
  }
  .stat-value {
    font-size: 26px;
    font-weight: 800;
    color: ${BARCA_BLUE};
  }
  .stat-label {
    font-size: 12px;
    color: #666;
    margin-top: 4px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .chart-wrap {
    display: flex;
    justify-content: center;
    margin: 16px 0;
  }
  .chart-wrap svg {
    max-width: 100%;
    height: auto;
    border-radius: 10px;
  }
  .performers {
    background: #f4f4f2;
    border-radius: 10px;
    padding: 16px 20px;
    margin-top: 16px;
  }
  .performer-line {
    font-size: 15px;
    padding: 5px 0;
    color: #333;
  }
  .footer {
    background: #1a1a1a;
    color: #999;
    padding: 20px 50px;
    font-size: 13px;
    text-align: center;
  }
</style>
</head>
<body>

  <div class="header">
    <div class="header-top">Match report</div>
    <div class="score-row">
      <div class="team-name">${escapeHtml(match.meta.homeTeam)}</div>
      <div class="score">${match.meta.score?.home ?? "?"}</div>
      <div class="dash">-</div>
      <div class="score">${match.meta.score?.away ?? "?"}</div>
      <div class="team-name">${escapeHtml(match.meta.awayTeam)}</div>
    </div>
    ${match.meta.manOfTheMatch ? `<div class="motm">Player of the Match: ${escapeHtml(match.meta.manOfTheMatch)}</div>` : ""}
  </div>

  ${hook?.summary ? `<div class="hook-banner">${escapeHtml(hook.summary)}</div>` : ""}

  ${quickFacts.length > 0 ? `
  <div class="quick-facts">
    <div class="quick-facts-title">Quick Facts</div>
    ${quickFacts.map((f) => `<div class="fact-line">${escapeHtml(f)}</div>`).join("")}
  </div>` : ""}

  ${sectionBlock(
    "xG vs Actual",
    statCard("xG", fmtNum(xg.stats.barca.xG)) +
    statCard("Shots", xg.stats.barca.shots ?? "—") +
    statCard("On target", xg.stats.barca.shotsOnTarget ?? "—") +
    statCard("Big chances", xg.stats.barca.bigChances ?? "—"),
    charts.shotMap,
    xgTopPerformers
  )}

  ${sectionBlock(
    "Buildup & Possession",
    statCard("Possession", fmtPct(buildup.stats.possession)) +
    statCard("Pass completion", fmtPct((buildup.stats.passCompletionRate ?? 0) * 100)) +
    statCard("Touches in box", buildup.stats.touchesInBox ?? "—") +
    statCard("Dribbles", `${buildup.stats.dribblesCompleted ?? 0}/${buildup.stats.dribblesAttempted ?? 0}`),
    charts.passCompletion,
    buildupTopPerformers
  )}

  ${sectionBlock(
    "Defensive Workload",
    statCard("Tackles won", `${pressing.stats.tacklesWon ?? 0}/${pressing.stats.tacklesAttempted ?? 0}`) +
    statCard("Interceptions", pressing.stats.interceptions ?? "—") +
    statCard("Aerial duels", `${pressing.stats.aerialDuelsWon ?? 0}/${pressing.stats.aerialDuelsAttempted ?? 0}`) +
    statCard("Recoveries", pressing.stats.ballRecoveries ?? "—"),
    null,
    defenseTopPerformers
  )}

  ${sectionBlock(
    "Goal Involvements",
    "",
    charts.playerShotMap,
    goalTopPerformers
  )}

  <div class="footer">Stats via Sofascore</div>

</body>
</html>`;
}