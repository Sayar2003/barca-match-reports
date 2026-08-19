import axios from "axios";
import { config } from "../../config/config.js";

/**
 * Sofascore scraper — pulls match data via Sofascore's internal JSON API.
 *
 * Confirmed working endpoints (found via browser dev tools, Network tab,
 * on a real match page):
 *   /event/{eventId}/statistics
 *   /event/{eventId}/best-players/summary
 *   /event/{eventId}/player-of-the-match
 *
 * matchSlug (e.g. "fc-barcelona-basel/babsrgb") is needed to build a
 * realistic Referer header — Sofascore's API appears to check this.
 * You can read it straight out of the match page URL:
 *   https://www.sofascore.com/football/match/{matchSlug}
 */

async function fetchJson(path, { eventId, matchSlug }) {
  const url =
    config.sources.sofascore.baseUrl + path.replace("{eventId}", eventId);

  const headers = {
    ...config.request.headers,
    Referer: matchSlug
      ? config.request.sofascoreReferer + matchSlug
      : config.request.sofascoreReferer,
  };

  try {
    const res = await axios.get(url, { headers });
    return res.data;
  } catch (err) {
    if (err.response) {
      throw new Error(
        `sofascore request failed: ${err.response.status} ${url}`
      );
    }
    throw err;
  }
}

export async function getMatchStatistics(eventId, matchSlug) {
  return fetchJson(config.sources.sofascore.endpoints.matchStatistics, {
    eventId,
    matchSlug,
  });
}

export async function getBestPlayers(eventId, matchSlug) {
  return fetchJson(config.sources.sofascore.endpoints.bestPlayers, {
    eventId,
    matchSlug,
  });
}

export async function getPlayerOfTheMatch(eventId, matchSlug) {
  return fetchJson(config.sources.sofascore.endpoints.playerOfTheMatch, {
    eventId,
    matchSlug,
  });
}

// TODO: not yet mapped — shotmap, lineups (detailed player stats), heatmap
export async function getShotmap(eventId, matchSlug) {
  throw new Error("sofascore.getShotmap: endpoint not yet found — check Network tab");
}

export async function getLineups(eventId, matchSlug) {
  throw new Error("sofascore.getLineups: endpoint not yet found — check Network tab");
}

export async function getPlayerHeatmap(eventId, playerId, matchSlug) {
  throw new Error("sofascore.getPlayerHeatmap: endpoint not yet found — check Network tab");
}

/**
 * Convenience — fetches everything currently available for one match
 * in a single call, respecting the configured delay between requests.
 */
export async function getAllAvailableMatchData(eventId, matchSlug) {
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));

  const statistics = await getMatchStatistics(eventId, matchSlug);
  await delay(config.request.minDelayMs);

  const bestPlayers = await getBestPlayers(eventId, matchSlug);
  await delay(config.request.minDelayMs);

  const playerOfTheMatch = await getPlayerOfTheMatch(eventId, matchSlug);

  return { statistics, bestPlayers, playerOfTheMatch };
}