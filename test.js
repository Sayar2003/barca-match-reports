import { writeFileSync } from "fs";
import { getAllAvailableMatchData, getMatchDataViaTabClick } from "./src/scrapers/sofascore-browser.js";

console.log("Fetching main data (statistics, best players, POTM)...");
const mainData = await getAllAvailableMatchData("16834803", "fc-barcelona-basel/babsrgb");
console.log("Main data keys found:", Object.keys(mainData));

console.log("Fetching lineups (clicking 'Lineups' tab)...");
const lineupsData = await getMatchDataViaTabClick(
  "16834803",
  "fc-barcelona-basel/babsrgb",
  "Lineups",
  { lineups: /\/event\/16834803\/lineups/ }
);
console.log("Lineups keys found:", Object.keys(lineupsData));

console.log("Fetching shotmap (clicking 'Statistics' tab)...");
const shotmapData = await getMatchDataViaTabClick(
  "16834803",
  "fc-barcelona-basel/babsrgb",
  "Statistics",
  { shotmap: /\/event\/16834803\/shotmap/ }
);
console.log("Shotmap keys found:", Object.keys(shotmapData));

const combined = { ...mainData, ...lineupsData, ...shotmapData };
writeFileSync("data/raw/basel-match-test.json", JSON.stringify(combined, null, 2));
console.log("Saved combined data. Total keys:", Object.keys(combined));