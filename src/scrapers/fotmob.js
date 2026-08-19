import axios from "axios";
import { config } from "../../config/config.js";

/**
 * FotMob scraper — pulls match data via FotMob's internal JSON endpoints.
 * NOTE: endpoint paths in config.js are placeholders until we map them
 * from the browser Network tab for a real match.
 */

async function fetchJson(url) {
  const res = await axios.get(url, {
    headers: config.request.headers,
  });
  return res.data;
}

export async function getMatchDetails(matchId) {
  // TODO: wire up real endpoint once mapped
  throw new Error("fotmob.getMatchDetails: endpoint not yet configured");
}

export async function getTeamFixtures(teamId) {
  // TODO: wire up real endpoint once mapped
  throw new Error("fotmob.getTeamFixtures: endpoint not yet configured");
}
