import { writeFileSync } from "fs";
import { getAllAvailableMatchData } from "./src/scrapers/sofascore-browser.js";

console.log("Launching browser and loading match page... this may take 10-20 seconds");

const data = await getAllAvailableMatchData("16834803", "fc-barcelona-basel/babsrgb");

writeFileSync("data/raw/basel-match-test.json", JSON.stringify(data, null, 2));
console.log("Saved to data/raw/basel-match-test.json");
console.log("Top-level keys found:", Object.keys(data));