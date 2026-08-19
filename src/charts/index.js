import { ChartJSNodeCanvas } from "chartjs-node-canvas";

const width = 800;
const height = 600;
const chartCanvas = new ChartJSNodeCanvas({ width, height, backgroundColour: "white" });

export async function generateShotMapChart(shotmap) {
  // TODO: render shot locations as a scatter/pitch-style chart
  throw new Error("generateShotMapChart: not yet implemented");
}

export async function generateXgTimelineChart(match) {
  // TODO: cumulative xG over match minutes, both teams
  throw new Error("generateXgTimelineChart: not yet implemented");
}

export async function generatePassMapChart(match) {
  // TODO: average player positions + pass connections
  throw new Error("generatePassMapChart: not yet implemented");
}
