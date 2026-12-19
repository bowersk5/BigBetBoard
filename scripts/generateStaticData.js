import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchCoversHtmlWithExpandedPages, parseCoversPicks } from "../src/coversParser.js";
import { fetchConsensus, sports } from "../src/consensus.js";
import { buildPostingTimeReport, trackPostingTimes } from "../src/postingTimes.js";
import { patchSportPageHtml } from "../src/sportPageHtml.js";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const publicDir = join(rootDir, "public");
const outputDir = join(publicDir, "data");
const trackingFile = join(rootDir, ".tracking", "posting-times.json");
const postingTimesFile = join(outputDir, "posting-times.json");

async function main() {
  await mkdir(outputDir, { recursive: true });
  let trackingHistory = await readTrackingHistory();

  for (const config of Object.values(sports)) {
    const sportDir = config.id === "nfl" ? outputDir : join(outputDir, config.id);
    await mkdir(sportDir, { recursive: true });
    trackingHistory = await writeSportData(config, sportDir, trackingHistory);
  }

  await mkdir(join(rootDir, ".tracking"), { recursive: true });
  await writeFile(trackingFile, `${JSON.stringify(trackingHistory, null, 2)}\n`);
  await writeFile(postingTimesFile, `${JSON.stringify(buildPostingTimeReport(trackingHistory), null, 2)}\n`);

  // Write sport pages so GitHub Pages can serve supported sport routes.
  for (const config of Object.values(sports)) {
    if (config.id !== "nfl") {
      await writeSportHtml(config);
    }
  }
}

async function writeSportData(config, sportDir, trackingHistory) {
  const coversSource = config.sources.find((source) => source.id === "covers");
  const outputFile = join(sportDir, "picks.json");
  const consensusFile = join(sportDir, "consensus.json");

  // Fetch Covers once so picks.json and consensus.json use the same page data.
  // Isolate Covers failures so one sport or outage never aborts the whole build.
  let html = "";
  try {
    html = await fetchCoversHtmlWithExpandedPages(coversSource.url, config.id, {
      onExpandedError: (url, error) => {
        console.warn(`[covers/${config.id}] Expanded picks fetch failed for ${url}: ${error.message}`);
      }
    });
    const parsed = parseCoversPicks(html, { sport: config.id, sourceUrl: coversSource.url });
    const payload = {
      ...parsed,
      sport: config.id,
      sportLabel: config.label,
      fetchedAt: new Date().toISOString(),
      sourceUrl: coversSource.url
    };

    await writeFile(outputFile, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(`Wrote ${payload.picks.length} parsed ${config.label} expert picks (${payload.counts.expertPicks} listed) to ${outputFile}`);
  } catch (error) {
    console.error(`${config.label} Covers fetch failed — writing empty placeholder:`, error.message);
    await writeFile(outputFile, `${JSON.stringify(emptyPicks(config, coversSource.url), null, 2)}\n`);
  }

  // If a consensus source fails, still publish the Covers picks.
  try {
    const consensus = await fetchConsensus({ sport: config.id, coversHtml: html || undefined });
    await writeFile(consensusFile, `${JSON.stringify(consensus, null, 2)}\n`);
    console.log(`Wrote ${consensus.counts.consensus} ${config.label} consensus groups to ${consensusFile}`);

    // Print parser warnings in CI so source changes are easy to spot.
    for (const source of consensus.sources) {
      if (source.warning) {
        console.warn(`[health] ${config.label}/${source.name}: ${source.warning}`);
      }
    }
    return trackPostingTimes(trackingHistory, { sport: config.id, picks: consensus.picks });
  } catch (error) {
    console.error(`${config.label} consensus fetch failed — writing empty placeholder:`, error.message);
    await writeFile(consensusFile, `${JSON.stringify(emptyConsensus(config), null, 2)}\n`);
    return trackingHistory;
  }
}

async function readTrackingHistory() {
  try {
    return JSON.parse(await readFile(trackingFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { version: 1, observations: {} };
    throw error;
  }
}

async function writeSportHtml(config) {
  const rootHtml = await readFile(join(publicDir, "index.html"), "utf8");

  const sportDir = join(publicDir, config.id);
  await mkdir(sportDir, { recursive: true });

  const patched = patchSportPageHtml(rootHtml, config, sports);

  const outFile = join(sportDir, "index.html");
  await writeFile(outFile, patched);
  console.log(`Wrote ${outFile}`);
}

function emptyPicks(config, sourceUrl) {
  const now = new Date().toISOString();
  return {
    title: `${config.label} Picks`,
    intro: "",
    sourceUrl,
    generatedAt: now,
    games: [],
    picks: [],
    bestPicks: [],
    counts: { games: 0, picks: 0, expertPicks: 0, parsedPicks: 0, computerPicks: 0 },
    sport: config.id,
    sportLabel: config.label,
    fetchedAt: now
  };
}

function emptyConsensus(config) {
  return {
    sport: config.id,
    sportLabel: config.label,
    generatedAt: new Date().toISOString(),
    sources: [],
    picks: [],
    consensus: [],
    counts: { sources: 0, activeSources: 0, picks: 0, consensus: 0 }
  };
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
