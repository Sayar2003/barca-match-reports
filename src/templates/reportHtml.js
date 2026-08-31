/**
 * Generates a single, styled HTML page combining the score, hook, quick
 * facts, and all stat sections with charts embedded inline as raw SVG.
 * This gets screenshotted to JPG via Puppeteer (see render/renderReportImage.js)
 * for posting to X/Instagram — one shareable image, no separate chart files.
 *
 * v2: minimalist polish — bolded key values, team crests (via Sofascore's
 * own team image endpoint), tighter spacing, reduced color palette.
 */

const BARCA_BLUE = "#004d98";
const BARCA_GOLD = "#edbb00";
const INK = "#14171a";
const MUTED = "#6b7280";

function escapeHtml(str) {
  if (str == null) return "";
  return String(str).replace(/[&<>"]/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  }[c]));
}

function fmtPct(value, decimals = 0) {
  return value == null ? "—" : `${value.toFixed(decimals)}%`;
}

function crestUrl(teamId) {
  return teamId ? `https://api.sofascore.com/api/v1/team/${teamId}/image` : null;
}

/**
 * Bolds the leading "Name:" token and any standalone numbers/percentages
 * in a plain-text fact/performer line, so key values stand out without
 * requiring the insights layer to know about HTML.
 */
function highlightLine(line) {
  const escaped = escapeHtml(line);
  // Bold a leading "Player Name:" or "Player Name —" prefix
  let result = escaped.replace(/^([^:—]+)([:—])/, "<strong>$1</strong>$2");
  // Bold standalone numbers, percentages, and fractions like 25/38
  result = result.replace(/(\d+(\.\d+)?%|\d+\/\d+|\d+(\.\d+)?)/g, '<span class="hl-num">$1</span>');
  return result;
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
          ${performerLines.map((l) => `<div class="performer-line">${highlightLine(l)}</div>`).join("")}
        </div>` : ""}
    </div>`;
}

/**
 * @param {Object} match - normalized match object (now includes
 *   meta.homeTeamId / meta.awayTeamId for crest images)
 * @param {Object} data - { xg, buildup, pressing, perf, hook, quickFacts }
 * @param {Object} charts - { shotMap, passCompletion, playerShotMap } raw SVG strings
 */
export function generateReportHTML(match, data, charts) {
  const { xg, buildup, pressing, perf, hook, quickFacts } = data;
  const barcaIsHome = match.meta.homeTeam === "FC Barcelona";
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

  const homeCrest = crestUrl(match.meta.homeTeamId);
  const awayCrest = crestUrl(match.meta.awayTeamId);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    background: #ffffff;
  }
  body {
    width: 1080px;
    font-family: -apple-system, 'Segoe UI', Arial, sans-serif;
    background: #ffffff;
    color: ${INK};
  }
  .header {
    background: ${BARCA_BLUE};
    color: white;
    padding: 44px 56px 36px;
  }
  .header-top {
    font-size: 13px;
    letter-spacing: 3px;
    text-transform: uppercase;
    opacity: 0.65;
    margin-bottom: 20px;
    text-align: center;
    font-weight: 600;
  }
  .score-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 24px;
  }
  .crest { width: 56px; height: 56px; object-fit: contain; margin: 0 4px; }
  .team-name { font-size: 24px; font-weight: 600; max-width: 260px; text-align: center; margin: 0 4px; }
  .score { font-size: 52px; font-weight: 800; letter-spacing: -1px; margin: 0 4px; }
  .dash { font-size: 32px; opacity: 0.5; font-weight: 300; margin: 0 4px; }
  .motm {
    text-align: center;
    margin-top: 20px;
    font-size: 15px;
    opacity: 0.85;
  }
  .motm strong { font-weight: 700; opacity: 1; }
  .hook-banner {
    background: ${BARCA_GOLD};
    color: #2b2100;
    padding: 22px 56px;
    font-size: 19px;
    font-weight: 700;
    text-align: center;
    line-height: 1.4;
  }
  .quick-facts {
    background: #fafafa;
    padding: 32px 56px;
    border-bottom: 1px solid #ececec;
  }
  .quick-facts-title {
    font-size: 12px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: ${MUTED};
    margin-bottom: 16px;
    font-weight: 700;
  }
  .fact-line {
    font-size: 17px;
    padding: 9px 0 9px 22px;
    position: relative;
    line-height: 1.45;
  }
  .fact-line::before {
    content: "";
    position: absolute;
    left: 0;
    top: 17px;
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: ${BARCA_GOLD};
  }
  .hl-num { font-weight: 800; color: ${BARCA_BLUE}; }
  .fact-line strong { font-weight: 700; }
  .section {
    background: white;
    padding: 36px 56px;
    border-bottom: 1px solid #ececec;
  }
  .section-title {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: ${MUTED};
    margin-bottom: 22px;
  }
  .stat-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 2px;
    background: #ececec;
    border-radius: 12px;
    overflow: hidden;
    margin-bottom: 24px;
  }
  .stat-card {
    background: white;
    padding: 20px 12px;
    text-align: center;
  }
  .stat-value {
    font-size: 30px;
    font-weight: 800;
    color: ${INK};
    letter-spacing: -0.5px;
  }
  .stat-label {
    font-size: 11px;
    color: ${MUTED};
    margin-top: 6px;
    text-transform: uppercase;
    letter-spacing: 1px;
    font-weight: 600;
  }
  .chart-wrap {
    display: flex;
    justify-content: center;
    margin: 20px 0;
  }
  .chart-wrap svg {
    max-width: 100%;
    height: auto;
    border-radius: 12px;
  }
  .performers {
    margin-top: 8px;
  }
  .performer-line {
    font-size: 15px;
    padding: 10px 0;
    color: #333;
    border-top: 1px solid #f0f0f0;
  }
  .performer-line:first-child { border-top: none; }
  .footer {
    background: ${INK};
    color: #888;
    padding: 22px 56px;
    font-size: 12px;
    text-align: center;
    letter-spacing: 0.5px;
  }
</style>
</head>
<body>

  <div class="header">
    <div class="header-top">Match Report</div>
    <div class="score-row">
      ${homeCrest ? `<img class="crest" src="${homeCrest}" alt="" />` : ""}
      <div class="team-name">${escapeHtml(match.meta.homeTeam)}</div>
      <div class="score">${match.meta.score?.home ?? "?"}</div>
      <div class="dash">–</div>
      <div class="score">${match.meta.score?.away ?? "?"}</div>
      <div class="team-name">${escapeHtml(match.meta.awayTeam)}</div>
      ${awayCrest ? `<img class="crest" src="${awayCrest}" alt="" />` : ""}
    </div>
    ${match.meta.manOfTheMatch ? `<div class="motm">Player of the Match: <strong>${escapeHtml(match.meta.manOfTheMatch)}</strong></div>` : ""}
  </div>

  ${hook?.summary ? `<div class="hook-banner">${escapeHtml(hook.summary)}</div>` : ""}

  ${quickFacts.length > 0 ? `
  <div class="quick-facts">
    <div class="quick-facts-title">Quick Facts</div>
    ${quickFacts.map((f) => `<div class="fact-line">${highlightLine(f)}</div>`).join("")}
  </div>` : ""}

  ${sectionBlock(
    "xG vs Actual",
    statCard("xG", xg.stats.barca.xG != null ? xg.stats.barca.xG.toFixed(2) : "—") +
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

  <div class="footer">Data via Sofascore</div>

</body>
</html>`;
}