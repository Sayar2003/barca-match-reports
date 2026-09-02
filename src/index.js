/**
 * Pipeline orchestrator — runs the ENTIRE process for one match with a
 * single command:
 *   scrape → save raw JSON → normalize → run insights → generate charts
 *   → render HTML → screenshot to JPG → update manifest.json
 *
 * Usage:
 *   node src/index.js --eventId 16834803 --slug fc-barcelona-basel/babsrgb \
 *     --home Basel --away "FC Barcelona" --competition Friendly --date 2026-08-24
 *
 * Flags:
 *   --eventId       Sofascore numeric match/event ID (from the match URL)
 *   --slug          Sofascore match slug, e.g. "fc-barcelona-basel/babsrgb"
 *   --home          Home team name exactly as Sofascore shows it
 *   --away          Away team name exactly as Sofascore shows it
 *   --competition   Optional, e.g. "La Liga", "Champions League" (default: "")
 *   --date          Optional, YYYY-MM-DD (default: today)
 *   --skip-scrape   Optional flag — reuse an already-saved raw JSON instead
 *                   of hitting Sofascore again (useful for re-running the
 *                   report after a design tweak, without re-scraping)
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { getAllAvailableMatchData, getMatchDataViaTabClick } from "./scrapers/sofascore-browser.js";
import { normalizeMatch } from "./processors/normalize.js";
import * as insights from "./insights/index.js";
import { generateShotMapSVG, generatePassCompletionChartSVG, generatePlayerShotMapSVG } from "./charts/svg-charts.js";
import { generateReportHTML } from "./templates/reportHtml.js";
import { renderReportToJPG } from "./render/renderReportImage.js";

const RAW_DIR = "./data/raw";
const REPORTS_DIR = "./data/reports";
const MANIFEST_PATH = "./data/manifest.json";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const value = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true;
      args[key] = value;
      if (value !== true) i++;
    }
  }
  return args;
}

function slugify(str) {
  return str
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // strip accents
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function updateManifest(entry) {
  ensureDir("./data");
  let manifest = [];
  if (existsSync(MANIFEST_PATH)) {
    manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf-8"));
  }
  // Replace an existing entry with the same slug (re-run), else append
  const idx = manifest.findIndex((m) => m.slug === entry.slug);
  if (idx >= 0) manifest[idx] = entry;
  else manifest.push(entry);
  manifest.sort((a, b) => a.date.localeCompare(b.date));
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
}

async function run() {
  const args = parseArgs(process.argv.slice(2));

  const required = ["eventId", "slug", "home", "away"];
  const missing = required.filter((k) => !args[k]);
  if (missing.length > 0) {
    console.error(`Missing required flags: ${missing.map((m) => "--" + m).join(", ")}`);
    console.error("Usage: node src/index.js --eventId <id> --slug <slug> --home <team> --away <team> [--competition <name>] [--date YYYY-MM-DD] [--skip-scrape]");
    process.exit(1);
  }

  const date = args.date ?? new Date().toISOString().slice(0, 10);
  const fileSlug = `${date}_${slugify(args.home)}-vs-${slugify(args.away)}`;
  const rawPath = `${RAW_DIR}/${fileSlug}.json`;
  const reportPath = `${REPORTS_DIR}/${fileSlug}.jpg`;

  ensureDir(RAW_DIR);
  ensureDir(REPORTS_DIR);

  // --- 1. Scrape (or reuse saved data) ---
  let raw;
  if (args["skip-scrape"] && existsSync(rawPath)) {
    console.log(`Skipping scrape — reusing ${rawPath}`);
    raw = JSON.parse(readFileSync(rawPath, "utf-8"));
  } else {
    console.log("Scraping main data (statistics, best players, POTM)...");
    const mainData = await getAllAvailableMatchData(args.eventId, args.slug);

    console.log("Scraping lineups (clicking 'Lineups' tab)...");
    const lineupsData = await getMatchDataViaTabClick(args.eventId, args.slug, "Lineups", {
      lineups: new RegExp(`/event/${args.eventId}/lineups`),
    });

    console.log("Scraping shotmap (clicking 'Statistics' tab)...");
    const shotmapData = await getMatchDataViaTabClick(args.eventId, args.slug, "Statistics", {
      shotmap: new RegExp(`/event/${args.eventId}/shotmap`),
    });

    raw = { ...mainData, ...lineupsData, ...shotmapData };
    writeFileSync(rawPath, JSON.stringify(raw, null, 2));
    console.log(`Raw data saved: ${rawPath}`);
  }

  // --- 2. Normalize ---
  const match = normalizeMatch(raw, {
    homeTeam: args.home,
    awayTeam: args.away,
    competition: args.competition ?? null,
    date,
  });
  const barcaSide = match.meta.homeTeam === "FC Barcelona" ? "home" : "away";
  const opponentName = barcaSide === "home" ? match.meta.awayTeam : match.meta.homeTeam;

  // --- 3. Insights ---
  const xg = insights.xgVsActual(match);
  const buildup = insights.buildupPatterns(match);
  const pressing = insights.pressingStructure(match);
  const perf = insights.playerPerformanceStats(match);
  const hook = insights.generateHookInsight({ xgVsActual: xg, pressingStructure: pressing }, match);
  const quickFacts = insights.generateQuickFacts(match, {
    xgVsActual: xg,
    pressingStructure: pressing,
    playerPerformanceStats: perf,
  });

  // --- 4. Charts ---
  const topGoalInvolvement = perf.goalInvolvementByPlayer[0]?.name;
  const charts = {
    shotMap: generateShotMapSVG(match, undefined, false),
    passCompletion: generatePassCompletionChartSVG(match, barcaSide, 10),
    playerShotMap: topGoalInvolvement ? generatePlayerShotMapSVG(match, topGoalInvolvement) : "",
  };

  // --- 5. HTML + JPG ---
  const html = generateReportHTML(match, { xg, buildup, pressing, perf, hook, quickFacts }, charts);
  console.log("Rendering report image...");
  await renderReportToJPG(html, reportPath);

  // --- 6. Manifest ---
  updateManifest({
    date,
    opponent: opponentName,
    competition: args.competition ?? "",
    score: `${match.meta.score?.home ?? "?"}-${match.meta.score?.away ?? "?"}`,
    slug: fileSlug,
    rawFile: rawPath,
    reportFile: reportPath,
  });

  console.log("\nDone!");
  console.log(`Report: ${reportPath}`);
  console.log(`Raw data: ${rawPath}`);
  console.log(`Manifest updated: ${MANIFEST_PATH}`);
}

run().catch((err) => {
  console.error("Pipeline failed:", err);
  process.exit(1);
});