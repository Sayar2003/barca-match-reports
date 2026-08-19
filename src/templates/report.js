/**
 * Assembles insights + charts into the final match report.
 * Section order follows the agreed 9-part structure:
 * 1. Hook insight
 * 2. xG vs actual
 * 3. Buildup & progression patterns
 * 4. Pressing structure
 * 5. Opponent-specific exploits
 * 6. Set-piece breakdown
 * 7. Underused player / tactical wrinkle
 * 8. Visuals (embedded inline near relevant sections above)
 * 9. Forward-looking note
 */

export function buildReport({ match, insights, charts }) {
  // TODO: output as HTML (for screenshotting) or structured text + image paths
  return {
    meta: match.meta,
    sections: {
      hook: insights.hook,
      xgVsActual: insights.xgVsActual,
      buildupPatterns: insights.buildupPatterns,
      pressingStructure: insights.pressingStructure,
      opponentExploits: insights.opponentExploits,
      setPieces: insights.setPieces,
      standoutPlayerOrWrinkle: insights.standoutPlayerOrWrinkle,
      forwardLook: null, // TODO
    },
    charts,
  };
}
