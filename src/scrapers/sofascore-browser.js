import puppeteer from "puppeteer";
import { config } from "../../config/config.js";

/**
 * Puppeteer-based Sofascore scraper.
 *
 * Direct axios requests to Sofascore's API return 403 even with a full
 * set of browser-matching headers — Sofascore is almost certainly running
 * bot/fingerprint detection (e.g. Cloudflare) that plain HTTP requests
 * can't pass. Instead, we open a real headless Chromium instance, load
 * the actual match page, and listen for the page's OWN network requests
 * as it fetches its own data. Nothing is forged — we're just watching
 * traffic a real browser generates naturally.
 *
 * Trade-off vs the old axios approach: slower (a few seconds per match
 * instead of milliseconds), and needs a Chromium binary (Puppeteer
 * downloads this automatically on install). But it's the legitimate way
 * to get past bot detection, since we're not bypassing anything — we're
 * just being an actual browser.
 */

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Loads a Sofascore match page and captures JSON responses matching the
 * given endpoint patterns.
 *
 * @param {string} matchUrl - full match page URL
 * @param {Object<string, RegExp>} endpointPatterns - key -> regex to match against response URLs
 * @param {number} waitAfterLoadMs - extra time to let late/lazy-loaded requests fire
 */
async function captureMatchPageResponses(matchUrl, endpointPatterns, waitAfterLoadMs = 4000) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const results = {};

  try {
    const page = await browser.newPage();
    await page.setUserAgent(config.request.headers["User-Agent"]);
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
    });

    page.on("response", async (response) => {
      const url = response.url();
      for (const [key, pattern] of Object.entries(endpointPatterns)) {
        if (pattern.test(url) && results[key] === undefined) {
          try {
            const json = await response.json();
            results[key] = json;
          } catch {
            // response wasn't JSON (or body already consumed) — ignore
          }
        }
      }
    });

    await page.goto(matchUrl, { waitUntil: "networkidle2", timeout: 45000 });

    // Some tabs (best players, lineups) only fetch their data once you
    // click that tab. Give the page a little extra time in case anything
    // is still lazy-loading after the initial network-idle point.
    await delay(waitAfterLoadMs);
  } finally {
    await browser.close();
  }

  return results;
}

export async function getAllAvailableMatchData(eventId, matchSlug) {
  const matchUrl = config.request.sofascoreReferer + matchSlug;

  const endpointPatterns = {
    statistics: new RegExp(`/event/${eventId}/statistics`),
    bestPlayers: new RegExp(`/event/${eventId}/best-players/summary`),
    playerOfTheMatch: new RegExp(`/event/${eventId}/player-of-the-match`),
  };

  const results = await captureMatchPageResponses(matchUrl, endpointPatterns);

  const missing = Object.keys(endpointPatterns).filter((k) => results[k] === undefined);
  if (missing.length > 0) {
    console.warn(
      `sofascore (puppeteer): did not capture responses for: ${missing.join(", ")}. ` +
        `These may require clicking a specific tab on the page — see clickTabAndCapture().`
    );
  }

  return results;
}

/**
 * For data that only loads when a specific tab is clicked (e.g. "Lineups",
 * "Best players" on some layouts). Pass the visible text of the tab to
 * click. Use this once we've confirmed via dev tools which tabs trigger
 * which requests.
 */
export async function getMatchDataViaTabClick(eventId, matchSlug, tabText, endpointPatterns) {
  const matchUrl = config.request.sofascoreReferer + matchSlug;
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const results = {};

  try {
    const page = await browser.newPage();
    await page.setUserAgent(config.request.headers["User-Agent"]);

    page.on("response", async (response) => {
      const url = response.url();
      for (const [key, pattern] of Object.entries(endpointPatterns)) {
        if (pattern.test(url) && results[key] === undefined) {
          try {
            results[key] = await response.json();
          } catch {
            // ignore non-JSON responses
          }
        }
      }
    });

    await page.goto(matchUrl, { waitUntil: "networkidle2", timeout: 45000 });

    // Click the tab by its visible text
    const clicked = await page.evaluate((text) => {
      const el = [...document.querySelectorAll("button, a, div")].find(
        (e) => e.textContent?.trim() === text
      );
      if (el) {
        el.click();
        return true;
      }
      return false;
    }, tabText);

    if (!clicked) {
      console.warn(`Could not find a tab with text "${tabText}" on the page.`);
    }

    await delay(3000);
  } finally {
    await browser.close();
  }

  return results;
}