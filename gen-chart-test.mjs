import { normalizeMatch } from "./src/processors/normalize.js";
import { generateShotMapSVG, generateShotTimingSVG } from "./src/charts/svg-charts.js";
import { readFileSync, writeFileSync } from "fs";

const raw = JSON.parse(readFileSync("./data/raw/basel-match-test.json", "utf-8"));
const match = normalizeMatch(raw, { homeTeam: "Basel", awayTeam: "FC Barcelona" });

writeFileSync("shotmap-test.svg", generateShotMapSVG(match));
writeFileSync("shot-timing-test.svg", generateShotTimingSVG(match));
console.log("Generated shotmap-test.svg and shot-timing-test.svg");
console.log("Total shots plotted:", match.shotmap.length);