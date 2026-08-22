import { normalizeMatch } from "./src/processors/normalize.js";
import * as insights from "./src/insights/index.js";
import { readFileSync } from "fs";

const raw = JSON.parse(readFileSync("./data/raw/basel-match-test.json", "utf-8"));
const match = normalizeMatch(raw, { homeTeam: "Basel", awayTeam: "FC Barcelona" });

const xg = insights.xgVsActual(match);
const pressing = insights.pressingStructure(match);
const exploits = insights.opponentExploits(match);
const standout = insights.standoutPlayerOrWrinkle(match);
const hook = insights.generateHookInsight({ xgVsActual: xg, pressingStructure: pressing }, match);

console.log("HOOK:", hook);
console.log("\nOPPONENT EXPLOITS (bug check):", JSON.stringify(exploits, null, 2));