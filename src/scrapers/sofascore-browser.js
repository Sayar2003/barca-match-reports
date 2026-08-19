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
 */

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Loads a Sofascore match page and captures JSON responses matching the
 * given endpoint patterns.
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
        `These may require clicking a specific tab on the page — see getMatchDataViaTabClick().`
    );
  }

  return results;
}

/**
 * For data that only loads when a specific tab is clicked. Pass the visible
 * text of the tab to click. Tries real interactive elements (button/a/role=tab)
 * first, then falls back to plain div/span tabs (picking the LAST visible
 * match, since nav tabs tend to render after page headings with the same text).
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

    const findAndClick = (text, selector, preferLast) => {
      const candidates = [...document.querySelectorAll(selector)].filter(
        (e) => e.textContent?.trim() === text
      );
      const visible = candidates.filter((e) => {
        const rect = e.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      const pool = visible.length > 0 ? visible : candidates;
      const target = preferLast ? pool[pool.length - 1] : pool[0];
      if (target) {
        target.click();
        return true;
      }
      return false;
    };

    const clickTab = async () => {
      // Try narrow selector first (real interactive elements)
      try {
        await page.waitForFunction(
          (text) =>
            [...document.querySelectorAll('button, a, [role="tab"]')].some(
              (e) => e.textContent?.trim() === text
            ),
          { timeout: 8000 },
          tabText
        );
        const clicked = await page.evaluate(
          findAndClick,
          tabText,
          'button, a, [role="tab"]',
          false
        );
        if (clicked) return true;
      } catch {
        // fall through to broader search below
      }

      // Fallback: some tabs are plain divs/spans, not real buttons/links.
      try {
        await page.waitForFunction(
          (text) =>
            [...document.querySelectorAll("div, span")].some(
              (e) => e.textContent?.trim() === text
            ),
          { timeout: 8000 },
          tabText
        );
        return await page.evaluate(findAndClick, tabText, "div, span", true);
      } catch {
        return false;
      }
    };

    let clicked = await clickTab();
    if (!clicked) {
      console.warn(`Could not find a tab with text "${tabText}" on the page.`);
    }

    await delay(4000);

    const gotNothing = Object.keys(endpointPatterns).every(
      (k) => results[k] === undefined
    );
    if (clicked && gotNothing) {
      console.warn(`No data captured for "${tabText}" on first try — retrying once...`);
      await clickTab();
      await delay(4000);
    }
  } finally {
    await browser.close();
  }

  return results;
}