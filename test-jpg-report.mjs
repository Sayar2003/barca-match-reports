import { normalizeMatch } from "./src/processors/normalize.js";
import * as insights from "./src/insights/index.js";
import { generateReportHTML } from "./src/templates/reportHtml.js";
import { renderReportToJPG } from "./src/render/renderReportImage.js";
import { generateShotMapSVG, generatePassCompletionChartSVG, generatePlayerShotMapSVG } from "./src/charts/svg-charts.js";
import { readFileSync } from "fs";

const raw = JSON.parse(readFileSync("./data/raw/basel-match-test.json", "utf-8"));
const match = normalizeMatch(raw, { homeTeam: "Basel", awayTeam: "FC Barcelona" });
const barcaSide = match.meta.homeTeam === "FC Barcelona" ? "home" : "away";

const xg = insights.xgVsActual(match);
const buildup = insights.buildupPatterns(match);
const pressing = insights.pressingStructure(match);
const perf = insights.playerPerformanceStats(match);
const hook = insights.generateHookInsight({ xgVsActual: xg, pressingStructure: pressing }, match);
const quickFacts = insights.generateQuickFacts(match, { xgVsActual: xg, pressingStructure: pressing, playerPerformanceStats: perf });

const charts = {
  shotMap: generateShotMapSVG(match),
  passCompletion: generatePassCompletionChartSVG(match, barcaSide, 10),
  playerShotMap: generatePlayerShotMapSVG(match, perf.goalInvolvementByPlayer[0]?.name),
};

const html = generateReportHTML(match, { xg, buildup, pressing, perf, hook, quickFacts }, charts);

console.log("Rendering to JPG...");
await renderReportToJPG(html, "barca-report.jpg");