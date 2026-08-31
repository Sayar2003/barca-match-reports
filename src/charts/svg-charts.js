/**
 * SVG chart generators — no native dependencies (no canvas/chartjs-node-canvas).
 * Returns raw SVG strings you can save as .svg files, embed in an HTML report,
 * or convert to PNG later with a headless browser screenshot if needed.
 *
 * Sofascore's shot coordinates are attacker-relative: x = distance from the
 * goal line the shot was taken from (0 = right on the line), y = position
 * across the pitch width (0-100). We plot both teams' shots on one
 * "attacking third" diagram, mirrored toward a single goal on the right,
 * since that's the clearest way to compare two teams' shot locations.
 *
 * NOTE: per-shot xG is not exposed by this Sofascore endpoint, so shot
 * markers are sized uniformly and distinguished by outcome, not xG value.
 */

const OUTCOME_STYLE = {
  goal: { fill: "#f5c518", stroke: "#8a6d00", r: 8, shape: "star" },
  save: { fill: "#4a90d9", stroke: "#1d4e7a", r: 6, shape: "circle" },
  block: { fill: "#9b9b9b", stroke: "#555", r: 5, shape: "circle" },
  post: { fill: "#e8622c", stroke: "#8a3813", r: 6, shape: "diamond" },
  miss: { fill: "none", stroke: "#c9c9c9", r: 5, shape: "circle" },
};

function starPoints(cx, cy, r) {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    points.push(`${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`);
  }
  return points.join(" ");
}

function diamondPoints(cx, cy, r) {
  return `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
}

function shotMarker(cx, cy, outcome, teamColor) {
  const style = OUTCOME_STYLE[outcome] ?? OUTCOME_STYLE.miss;
  const fill = outcome === "miss" ? "none" : teamColor;
  const strokeColor = outcome === "miss" ? teamColor : style.stroke;

  if (style.shape === "star") {
    return `<polygon points="${starPoints(cx, cy, style.r)}" fill="${fill}" stroke="${strokeColor}" stroke-width="1.5" />`;
  }
  if (style.shape === "diamond") {
    return `<polygon points="${diamondPoints(cx, cy, style.r)}" fill="${fill}" stroke="${strokeColor}" stroke-width="1.5" />`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${style.r}" fill="${fill}" stroke="${strokeColor}" stroke-width="1.5" />`;
}

/**
 * Generates a shot map SVG for one match, plotting both teams' shots on a
 * shared attacking-third diagram (goal on the right).
 *
 * @param {Object} match - normalized match object (from normalize.js)
 * @param {Object} teamColors - { home: "#hexcolor", away: "#hexcolor" }
 */
export function generateShotMapSVG(match, teamColors = { home: "#004d98", away: "#a50044" }, showTitle = true) {
  const width = 700;
  const topPadding = showTitle ? 40 : 16;
  const height = showTitle ? 500 : 476;
  const padding = 40;
  const pitchW = width - padding * 2;
  const pitchH = height - topPadding - 40; // 40px bottom margin for legend

  // Sofascore x = distance from goal (0-100+), y = width position (0-100)
  const maxX = 40; // shots are almost always inside this range; clamp outliers
  const toSvgX = (x) => padding + pitchW - (Math.min(x, maxX) / maxX) * pitchW;
  const toSvgY = (y) => topPadding + (y / 100) * pitchH;

  const shots = match.shotmap ?? [];

  const markers = shots
    .filter((s) => s.x != null && s.y != null)
    .map((s) => {
      const cx = toSvgX(s.x);
      const cy = toSvgY(s.y);
      const color = teamColors[s.team] ?? "#888";
      return shotMarker(cx, cy, s.outcome, color);
    })
    .join("\n    ");

  const goalX = padding + pitchW;
  const goalY1 = topPadding + pitchH * 0.4;
  const goalY2 = topPadding + pitchH * 0.6;

  const legendTop = showTitle ? 20 : 12;
  const outcomeLegend = [
    { key: "goal", label: "Goal" },
    { key: "save", label: "Saved" },
    { key: "block", label: "Blocked" },
    { key: "post", label: "Post" },
    { key: "miss", label: "Missed" },
  ]
    .map((o, i) => {
      const cx = width - 90;
      const cy = legendTop + i * 20;
      const marker = shotMarker(cx, cy, o.key, "#dddddd");
      return `${marker}<text x="${cx + 14}" y="${cy + 4}" fill="#ffffff" font-size="11" font-family="sans-serif">${o.label}</text>`;
    })
    .join("\n  ");

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#1a5c2e" />
  ${showTitle ? `<text x="${padding}" y="20" fill="#ffffff" font-size="14" font-family="sans-serif" font-weight="bold">Shot Map — ${match.meta.homeTeam ?? "Home"} vs ${match.meta.awayTeam ?? "Away"}</text>` : ""}
  <!-- Pitch outline (attacking third) -->
  <rect x="${padding}" y="${topPadding}" width="${pitchW}" height="${pitchH}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2" />
  <!-- Penalty box -->
  <rect x="${padding + pitchW * 0.65}" y="${topPadding + pitchH * 0.2}" width="${pitchW * 0.35}" height="${pitchH * 0.6}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2" />
  <!-- Six-yard box -->
  <rect x="${padding + pitchW * 0.87}" y="${topPadding + pitchH * 0.36}" width="${pitchW * 0.13}" height="${pitchH * 0.28}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2" />
  <!-- Goal -->
  <line x1="${goalX}" y1="${goalY1}" x2="${goalX}" y2="${goalY2}" stroke="#ffffff" stroke-width="4" />
  <!-- Shots -->
  ${markers}
  <!-- Outcome legend -->
  ${outcomeLegend}
  <!-- Team legend -->
  <circle cx="${padding}" cy="${height - 15}" r="6" fill="${teamColors.home}" />
  <text x="${padding + 12}" y="${height - 11}" fill="#ffffff" font-size="12" font-family="sans-serif">${match.meta.homeTeam ?? "Home"}</text>
  <circle cx="${padding + 130}" cy="${height - 15}" r="6" fill="${teamColors.away}" />
  <text x="${padding + 142}" y="${height - 11}" fill="#ffffff" font-size="12" font-family="sans-serif">${match.meta.awayTeam ?? "Away"}</text>
</svg>`;
}

/**
 * Generates a shot-timing SVG (substitute for an xG timeline, since
 * per-shot xG isn't exposed by this Sofascore endpoint). Plots each shot
 * as a dot on a 0-90(+) minute timeline, one row per team, goals shown
 * larger and gold.
 */
export function generateShotTimingSVG(match, teamColors = { home: "#004d98", away: "#a50044" }) {
  const width = 800;
  const height = 220;
  const padding = 60;
  const timelineW = width - padding * 2;
  const maxMinute = 95;

  const shots = match.shotmap ?? [];
  const homeShots = shots.filter((s) => s.team === "home" && s.minute != null);
  const awayShots = shots.filter((s) => s.team === "away" && s.minute != null);

  const rowY = { home: 70, away: 150 };

  const toSvgX = (minute) => padding + (Math.min(minute, maxMinute) / maxMinute) * timelineW;

  const dot = (s, side) => {
    const cx = toSvgX(s.minute);
    const cy = rowY[side];
    const isGoal = s.outcome === "goal";
    const r = isGoal ? 8 : 5;
    const fill = isGoal ? "#f5c518" : teamColors[side];
    const opacity = isGoal ? 1 : 0.65;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" fill-opacity="${opacity}" stroke="#222" stroke-width="1" />`;
  };

  const ticks = [0, 15, 30, 45, 60, 75, 90]
    .map(
      (m) =>
        `<text x="${toSvgX(m)}" y="${height - 15}" fill="#666" font-size="11" font-family="sans-serif" text-anchor="middle">${m}'</text>`
    )
    .join("\n    ");

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#fafafa" />
  <line x1="${padding}" y1="${height - 30}" x2="${padding + timelineW}" y2="${height - 30}" stroke="#ccc" stroke-width="1" />
  ${ticks}
  <text x="10" y="${rowY.home + 4}" fill="#333" font-size="13" font-family="sans-serif">${match.meta.homeTeam ?? "Home"}</text>
  <text x="10" y="${rowY.away + 4}" fill="#333" font-size="13" font-family="sans-serif">${match.meta.awayTeam ?? "Away"}</text>
  ${homeShots.map((s) => dot(s, "home")).join("\n  ")}
  ${awayShots.map((s) => dot(s, "away")).join("\n  ")}
</svg>`;
}

/**
 * Generates a horizontal bar chart of pass completion rate per player
 * (Barça side only), sorted highest to lowest. Only includes players
 * with a meaningful number of pass attempts, so subs with 2 passes at
 * 100% don't dominate the top of the chart.
 *
 * @param {Object} match - normalized match object
 * @param {string} barcaSide - "home" or "away", whichever side is Barça
 * @param {number} minPasses - minimum passesAttempted to include a player
 */
export function generatePassCompletionChartSVG(match, barcaSide, minPasses = 15) {
  const players = (match.players ?? [])
    .filter((p) => p.team === barcaSide && p.passesAttempted >= minPasses)
    .sort((a, b) => (b.passCompletionRate ?? 0) - (a.passCompletionRate ?? 0))
    .slice(0, 12); // cap at 12 bars so it stays readable

  const width = 700;
  const rowHeight = 32;
  const height = 60 + players.length * rowHeight;
  const labelW = 160;
  const barMaxW = width - labelW - 90;
  const barStartX = labelW;

  const bars = players
    .map((p, i) => {
      const y = 50 + i * rowHeight;
      const pct = (p.passCompletionRate ?? 0) * 100;
      const barW = (pct / 100) * barMaxW;
      const color = pct >= 90 ? "#2e7d32" : pct >= 75 ? "#f9a825" : "#c62828";

      return `
  <text x="${labelW - 8}" y="${y + 15}" fill="#333" font-size="12" font-family="sans-serif" text-anchor="end">${p.name}</text>
  <rect x="${barStartX}" y="${y}" width="${barMaxW}" height="20" fill="#eee" rx="3" />
  <rect x="${barStartX}" y="${y}" width="${barW}" height="20" fill="${color}" rx="3" />
  <text x="${barStartX + barMaxW + 8}" y="${y + 15}" fill="#333" font-size="12" font-family="sans-serif">${pct.toFixed(0)}% (${p.passesCompleted}/${p.passesAttempted})</text>`;
    })
    .join("\n");

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" />
  <text x="${labelW}" y="24" fill="#111" font-size="14" font-family="sans-serif" font-weight="bold">Pass Completion by Player (min ${minPasses} attempts)</text>
  ${bars}
</svg>`;
}

/**
 * Player-focused shot map — our version of the "individual player pass
 * map" visual, adapted to what Sofascore actually gives us. We don't
 * have pass-by-pass coordinates, so instead of pass arrows this plots
 * one player's own shots on the pitch (location, outcome, minute) —
 * still gives a single-player spotlight the way that visual does.
 *
 * @param {Object} match - normalized match object
 * @param {string} playerName - exact player name to spotlight
 */
export function generatePlayerShotMapSVG(match, playerName) {
  const width = 700;
  const height = 500;
  const padding = 40;
  const pitchW = width - padding * 2;
  const pitchH = height - padding * 2;
  const maxX = 40;

  const toSvgX = (x) => padding + pitchW - (Math.min(x, maxX) / maxX) * pitchW;
  const toSvgY = (y) => padding + (y / 100) * pitchH;

  const playerShots = (match.shotmap ?? []).filter((s) => s.player === playerName);
  const playerData = (match.players ?? []).find((p) => p.name === playerName);

  const markers = playerShots
    .filter((s) => s.x != null && s.y != null)
    .map((s) => {
      const cx = toSvgX(s.x);
      const cy = toSvgY(s.y);
      const marker = shotMarker(cx, cy, s.outcome, "#f5c518");
      const label = `<text x="${cx}" y="${cy - 12}" fill="#ffffff" font-size="9" font-family="sans-serif" text-anchor="middle">${s.minute}'</text>`;
      return marker + label;
    })
    .join("\n    ");

  const statsLine = playerData
    ? `${playerData.shots ?? 0} shots · ${playerData.goals ?? 0} goal(s) · ${playerData.passCompletionRate != null ? (playerData.passCompletionRate * 100).toFixed(0) + "% pass completion" : "N/A passing"}`
    : "";

  const goalX = padding + pitchW;
  const goalY1 = padding + pitchH * 0.4;
  const goalY2 = padding + pitchH * 0.6;

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#1a5c2e" />
  <text x="${padding}" y="20" fill="#ffffff" font-size="14" font-family="sans-serif" font-weight="bold">${playerName} — Shot Locations</text>
  <text x="${padding}" y="38" fill="#ffffffcc" font-size="11" font-family="sans-serif">${statsLine}</text>
  <rect x="${padding}" y="${padding + 20}" width="${pitchW}" height="${pitchH - 20}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2" />
  <rect x="${padding + pitchW * 0.65}" y="${padding + pitchH * 0.2 + 10}" width="${pitchW * 0.35}" height="${pitchH * 0.6}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2" />
  <line x1="${goalX}" y1="${goalY1}" x2="${goalX}" y2="${goalY2}" stroke="#ffffff" stroke-width="4" />
  ${markers}
</svg>`;
}