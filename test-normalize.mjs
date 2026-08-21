import { normalizeMatch } from "./src/processors/normalize.js";
import * as insights from "./src/insights/index.js";
import { readFileSync } from "fs";

const raw = JSON.parse(readFileSync("./data/raw/basel-match-test.json", "utf-8"));

const match = normalizeMatch(raw, {
  homeTeam: "Basel",
  awayTeam: "FC Barcelona",
});

const xg = insights.xgVsActual(match);
const buildup = insights.buildupPatterns(match);
const pressing = insights.pressingStructure(match);
const exploits = insights.opponentExploits(match);
const standout = insights.standoutPlayerOrWrinkle(match);
const perf = insights.playerPerformanceStats(match);
const hook = insights.generateHookInsight({ xgVsActual: xg, pressingStructure: pressing });

console.log("\n=== HOOK INSIGHT ===");
console.log(hook);
console.log("\n=== XG VS ACTUAL ===");
console.log(JSON.stringify(xg, null, 2));
console.log("\n=== PRESSING STRUCTURE ===");
console.log(JSON.stringify(pressing, null, 2));
console.log("\n=== TOP PROGRESSORS (buildup) ===");
console.log(JSON.stringify(buildup.topProgressors, null, 2));
console.log("\n=== GOAL INVOLVEMENTS ===");
console.log(JSON.stringify(perf.goalInvolvementByPlayer, null, 2));
console.log("\n=== STANDOUT CANDIDATES (top 3) ===");
console.log(JSON.stringify(standout.candidates.slice(0, 3), null, 2));