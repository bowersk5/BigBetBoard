import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchCoversHtmlWithExpandedPages, parseCoversPicks } from "./src/coversParser.js";
import { fetchConsensus, sportConfig, sports } from "./src/consensus.js";
import { patchSportPageHtml } from "./src/sportPageHtml.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = resolve(__dirname, "public");
const DEFAULT_PORT = 3000;
const PORT_RETRY_LIMIT = 10;
const preferredPort = Number(process.env.PORT || DEFAULT_PORT);
const useExactPort = Boolean(process.env.PORT);
const cache = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};
const noStoreHeaders = { "cache-control": "no-store" };

const sportSlugs = new Set(Object.keys(sports));

function isSportPath(pathname) {
  const slug = pathname.replace(/^\/|\/$/g, "");
  return sportSlugs.has(slug);
}

function todayKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function cacheForSport(sport) {
  const config = sportConfig(sport);
  if (!cache.has(config.id)) {
    cache.set(config.id, {
      picksDateKey: null,
      consensusDateKey: null,
      fetchedAt: null,
      payload: null,
      consensus: null
    });
  }
  return { config, entry: cache.get(config.id) };
}

async function fetchDailyPicks(sport, force = false) {
  const { config, entry } = cacheForSport(sport);
  const key = todayKey();
  const coversSource = config.sources.find((source) => source.id === "covers");

  if (!force && entry.picksDateKey === key && entry.payload) {
    return entry.payload;
  }

  const html = await fetchCoversHtmlWithExpandedPages(coversSource.url, config.id);
  const parsed = parseCoversPicks(html, { sport: config.id, sourceUrl: coversSource.url });
  entry.picksDateKey = key;
  entry.fetchedAt = new Date().toISOString();
  entry.payload = {
    ...parsed,
    sport: config.id,
    sportLabel: config.label,
    fetchedAt: entry.fetchedAt,
    cachedFor: key,
    sourceUrl: coversSource.url
  };

  return entry.payload;
}

async function fetchDailyConsensus(sport, force = false) {
  const { config, entry } = cacheForSport(sport);
  const key = todayKey();
  const coversSource = config.sources.find((source) => source.id === "covers");

  if (!force && entry.consensusDateKey === key && entry.consensus) {
    return entry.consensus;
  }

  let coversHtml = "";
  try {
    coversHtml = await fetchCoversHtmlWithExpandedPages(coversSource.url, config.id);
  } catch (error) {
    console.warn(`[covers/${config.id}] Fetch failed: ${error.message}`);
  }
  const payload = await fetchConsensus({ sport: config.id, coversHtml });
  entry.consensusDateKey = coversHtml ? key : null;
  entry.consensus = payload;
  return payload;
}

/**
 * Read public/index.html and patch asset paths + sport-specific content
 * for pages served from a subdirectory (e.g. /nfl/).
 * On the local dev server there are no pre-built sport subpages, so we
 * generate the patched HTML on the fly — the same transformations that
 * generateStaticData.js applies at build time.
 */
async function sportPageHtml(sport) {
  const rootHtml = await readFile(join(publicDir, "index.html"), "utf8");
  return patchSportPageHtml(rootHtml, sportConfig(sport), sports);
}

async function serveStatic(pathname, res) {
  // The root page is the NFL page.
  if (pathname === "/") {
    try {
      const body = await readFile(join(publicDir, "index.html"));
      res.writeHead(200, { "content-type": mimeTypes[".html"], ...noStoreHeaders });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
    return;
  }

  // Sport pages reuse index.html, with titles and relative asset paths adjusted.
  if (isSportPath(pathname)) {
    try {
      const slug = pathname.replace(/^\/|\/$/g, "");
      const body = await sportPageHtml(slug);
      res.writeHead(200, { "content-type": mimeTypes[".html"], ...noStoreHeaders });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
    return;
  }

  // Serve static files from public/. Two independent checks guard against
  // path traversal (e.g. "/../server.js"): normalize() collapses ".." segments
  // within the path, and stripping any that remain at the very start handles
  // a request path that tries to climb above the root. The startsWith(publicDir)
  // check below is the actual guarantee — it catches anything that gets this
  // far and still resolves outside public/, regardless of how it got there.
  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const filePath = resolve(publicDir, safePath.replace(/^[/\\]+/, ""));

  if (filePath !== publicDir && !filePath.startsWith(publicDir + sep)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      "content-type": mimeTypes[extname(filePath)] || "application/octet-stream",
      ...noStoreHeaders
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const handleRequest = async (req, res) => {
  let url;
  try {
    url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }
  const sport = sportConfig(url.searchParams.get("sport") || url.pathname.replace(/^\/|\/$/g, "")).id;

  if (url.pathname === "/api/picks") {
    try {
      const data = await fetchDailyPicks(sport, url.searchParams.get("refresh") === "1");
      res.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      });
      res.end(JSON.stringify(data));
    } catch (error) {
      res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({
        error: `Unable to fetch Covers ${sportConfig(sport).label} picks right now.`,
        detail: error.message,
        sourceUrl: sportConfig(sport).sources.find((source) => source.id === "covers")?.url
      }));
    }
    return;
  }

  if (url.pathname === "/api/consensus") {
    try {
      const data = await fetchDailyConsensus(sport, url.searchParams.get("refresh") === "1");
      res.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      });
      res.end(JSON.stringify(data));
    } catch (error) {
      res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({
        error: `Unable to compare ${sportConfig(sport).label} picks right now.`,
        detail: error.message
      }));
    }
    return;
  }

  await serveStatic(url.pathname, res);
};

function listen(port) {
  const server = createServer(handleRequest);

  server.once("error", (error) => {
    if (error.code !== "EADDRINUSE") {
      console.error(error);
      process.exit(1);
    }

    if (useExactPort) {
      console.error(`Port ${port} is already in use. Stop that process or run with a different PORT value.`);
      process.exit(1);
    }

    const nextPort = port + 1;
    if (nextPort > preferredPort + PORT_RETRY_LIMIT) {
      console.error(`Ports ${preferredPort}-${preferredPort + PORT_RETRY_LIMIT} are already in use.`);
      process.exit(1);
    }

    console.warn(`Port ${port} is already in use; trying ${nextPort}...`);
    listen(nextPort);
  });

  server.listen(port, () => {
    console.log(`BigBetBoard is running at http://localhost:${port}`);
  });
}

listen(preferredPort);
