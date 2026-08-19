import { normalizeMatch } from "./processors/normalize.js";
import * as insights from "./insights/index.js";
import * as charts from "./charts/index.js";
import { buildReport } from "./templates/report.js";

/**
 * Pipeline entry point — currently a skeleton.
 * Once scrapers are wired up (src/scrapers/fotmob.js, sofascore.js),
 * this will:
 *   1. Fetch raw data for a given match
 *   2. Normalize it into one match object
 *   3. Run all insight generators
 *   4. Generate charts
 *   5. Assemble the final report
 *   6. Save/export it for posting
 */
async function generateMatchReport(matchId) {
  console.log(`Generating report for match: ${matchId}`);

  // TODO: 1. fetch raw data from fotmob.js + sofascore.js scrapers
  // TODO: 2. normalize
  // const match = normalizeMatch({ fotmobData, sofascoreData });

  // TODO: 3. run insights
  // TODO: 4. generate charts
  // TODO: 5. build report
  // TODO: 6. save to data/reports/

  console.log("Pipeline not yet wired up — see TODOs in each module.");
}

const matchId = process.argv[2] ?? null;
generateMatchReport(matchId);
