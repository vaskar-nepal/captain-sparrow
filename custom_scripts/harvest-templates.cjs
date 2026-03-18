/**
 * harvest-templates.js
 * Reads the block audit XLSX, finds one representative URL per unique template,
 * fetches the live HTML, and saves it to static_output/
 *
 * Usage:
 *   node harvest-templates.js
 *
 * Dependencies:
 *   npm install xlsx cheerio
 */

const XLSX = require("xlsx");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");

// ─── Config ───────────────────────────────────────────────────────────────────
const XLSX_PATH = path.join(__dirname, "_project_data", "blindspot_nj_block_audit.xlsx");
const OUTPUT_DIR = path.join(__dirname, "static_output");
const SHEET_NAME = "master_sheet";
const DELAY_MS = 3000; // polite delay between requests
// ──────────────────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getUniqueTemplates(sheetData) {
  const seen = new Map();
  for (const row of sheetData) {
    const template = row["Template File"];
    const url = row["URL"];
    if (template && url && !seen.has(template)) {
      seen.set(template, url);
    }
  }
  return seen;
}

function templateToFilename(templateName) {
  // front-page.php → front-page.html
  return templateName.replace(".php", ".html");
}

async function fetchHTML(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return await res.text();
}

function extractMainContent(html, templateName) {
  const $ = cheerio.load(html);

  // Try common main content selectors in order of preference
  const selectors = ["main", "body"];
  let content = html;

  for (const sel of selectors) {
    const el = $(sel).first();
    if (el.length) {
      content = $.html(el);
      break;
    }
  }

  // Wrap in full HTML shell for styled browser preview
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Preview: ${templateName}</title>
  <link rel="stylesheet" href="../theme/style.css">
</head>
<body>
${content}
</body>
</html>`;
}

async function run() {
  // 1. Ensure output dir exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`Created: ${OUTPUT_DIR}`);
  }

  // 2. Read XLSX
  if (!fs.existsSync(XLSX_PATH)) {
    console.error(`XLSX not found at: ${XLSX_PATH}`);
    process.exit(1);
  }
  const wb = XLSX.readFile(XLSX_PATH);
  const ws = wb.Sheets[SHEET_NAME];
  const sheetData = XLSX.utils.sheet_to_json(ws);

  // 3. Extract unique templates
  const templates = getUniqueTemplates(sheetData);
  console.log(`\nFound ${templates.size} unique templates:\n`);
  for (const [template, url] of templates) {
    console.log(`  ${template} → ${url}`);
  }
  console.log();

  // 4. Fetch and save
  let success = 0;
  let failed = 0;

  for (const [template, url] of templates) {
    const filename = templateToFilename(template);
    const outputPath = path.join(OUTPUT_DIR, filename);

    process.stdout.write(`Fetching ${template}... `);
    try {
      const html = await fetchHTML(url);
      const content = extractMainContent(html, template);
      fs.writeFileSync(outputPath, content, "utf8");
      console.log(`✓ saved → static_output/${filename}`);
      success++;
    } catch (err) {
      console.log(`✗ FAILED — ${err.message}`);
      failed++;
    }

    await sleep(DELAY_MS);
  }

  // 5. Summary
  console.log(`\nDone. ${success} saved, ${failed} failed.`);
  console.log(`Output: ${OUTPUT_DIR}`);
}

run();