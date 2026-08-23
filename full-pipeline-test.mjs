import { normalizeMatch } from "./src/processors/normalize.js";
import * as insights from "./src/insights/index.js";
import { buildReport, renderReportMarkdown } from "./src/templates/report.js";
import { generateShotMapSVG, generateShotTimingSVG, generatePassCompletionChartSVG, generatePlayerShotMapSVG } from "./src/charts/svg-charts.js";
import { readFileSync, writeFileSync } from "fs";

const raw = JSON.parse(readFileSync("./data/raw/basel-match-test.json", "utf-8"));
const match = normalizeMatch(raw, { homeTeam: "Basel", awayTeam: "FC Barcelona" });
const barcaSide = match.meta.homeTeam === "FC Barcelona" ? "home" : "away";

const xg = insights.xgVsActual(match);
const buildup = insights.buildupPatterns(match);
const pressing = insights.pressingStructure(match);
const exploits = insights.opponentExploits(match);
const perf = insights.playerPerformanceStats(match);
const hook = insights.generateHookInsight({ xgVsActual: xg, pressingStructure: pressing }, match);
const quickFacts = insights.generateQuickFacts(match, { xgVsActual: xg, pressingStructure: pressing, playerPerformanceStats: perf });

const report = buildReport(match, { xg, buildup, pressing, exploits, perf, hook, quickFacts });
const markdown = renderReportMarkdown(report);

writeFileSync("final-report-test.md", markdown);
console.log(markdown);

// Generate all charts
writeFileSync("report-shotmap.svg", generateShotMapSVG(match));
writeFileSync("report-shottiming.svg", generateShotTimingSVG(match));
writeFileSync("report-passcompletion.svg", generatePassCompletionChartSVG(match, barcaSide, 10));
const topScorer = perf.goalInvolvementByPlayer[0]?.name;
if (topScorer) writeFileSync("report-playershotmap.svg", generatePlayerShotMapSVG(match, topScorer));

console.log("\n\n=== Charts generated for:", topScorer, "===");