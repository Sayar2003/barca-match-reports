import puppeteer from "puppeteer";

/**
 * Renders the report HTML to a JPG image using Puppeteer (the same
 * browser engine already used for scraping — no extra dependencies).
 *
 * @param {string} html - full HTML document string (from generateReportHTML)
 * @param {string} outputPath - where to save the JPG, e.g. "./report.jpg"
 * @param {number} width - viewport width in px (should match the HTML's body width)
 */
export async function renderReportToJPG(html, outputPath, width = 1080) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setExtraHTTPHeaders({ Referer: "https://www.sofascore.com/" });
    await page.setViewport({ width, height: 1000 }); // height auto-adjusts below
    await page.setContent(html, { waitUntil: "networkidle0" });

    // Measure actual content height so the screenshot isn't cropped or
    // padded with blank space
    const bodyHeight = await page.evaluate(() => document.body.scrollHeight);
    await page.setViewport({ width, height: bodyHeight });

    await page.screenshot({
      path: outputPath,
      type: "jpeg",
      quality: 92,
      fullPage: true,
    });

    console.log(`Report image saved: ${outputPath} (${width}x${bodyHeight})`);
  } finally {
    await browser.close();
  }
}