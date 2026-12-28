# AGENTS.md

Guidance for AI coding agents working in this repository. Humans should read `README.md` first; this file covers conventions, constraints, and gotchas that are easy to get wrong.

## Project Overview

**BigBetBoard** is a zero-dependency Node.js dashboard that scrapes public betting picks from several sites, normalizes them into one shape, and highlights cross-source agreement for NFL, NBA, NHL, college football (NCAAF), and college basketball (NCAAB).

- Production: static files generated into `public/` and deployed to GitHub Pages by `.github/workflows/pages.yml`.
- Local: `server.js` serves the same frontend plus live `/api/*` endpoints.
- Runtime: Node >= 20 (CI uses Node 22), ES modules (`"type": "module"`), native `fetch`.
- **No runtime dependencies.** ESLint and its helpers are dev-only. Do not add runtime packages (no cheerio, axios, express, etc.). Use regex/string parsing and Node built-ins, as the existing parsers do.

## Commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run the suite with `node --test` (no install required) |
| `npm run build:pages` | Fetch live sources and write static output into `public/` |
| `npm start` / `npm run dev` | Local server on port 3000 (`PORT` overrides; `dev` uses `--watch`) |
| `npm run lint` | ESLint (the only command that needs `npm install`) |

Before finishing any change: run `npm test` and, if you touched JS, `npm run lint`. `npm run build:pages` hits the live internet; do not make tests depend on it.

## Architecture

```
src/utils.js          decodeEntities, fetchHtml (15s timeout, browser-like headers)
src/coversParser.js   Covers league pages + expanded matchup markup -> games/picks
src/consensus.js      sport/source config, per-source parsers, normalizePick, buildConsensus
src/postingTimes.js   first-seen posting-time tracking and report
src/sportPageHtml.js  patches public/index.html into /<sport>/index.html
public/app.js         browser UI (market filters, game cards, suggested parlays, theme)
public/timeUtils.js   start-time parsing shared by server AND browser
public/index.html     NFL page and template for all other sport pages
public/styles.css     styles (a "Phantom" theme layer overrides the earlier base styles)
scripts/generateStaticData.js  build entry point for GitHub Pages
server.js             static file server + /api/picks and /api/consensus
test/*.test.js        node:test suites
```

### Data flow

1. `fetchHtml` pulls each source page. Covers is fetched once, plus each game's expanded matchup page (wrapped in `<!-- COVERS_EXPANDED_START ... -->` markers by `wrapExpandedPage`).
2. Each source parser in `src/consensus.js` returns raw picks, passed through `normalizePick` into the shared shape: `matchup, startsAt, eventKey, market, selection, odds, expert, analysis, made, key`.
3. `buildConsensus` groups by `key` (`eventKey|market|selectionKey`) and ranks by confidence.
4. The frontend loads `data/consensus.json` (NFL) or `data/<sport>/consensus.json`, filters to unstarted games, and renders one card per game. The **All** view shows every market; market filters keep only matching pick rows inside each game card.
5. Suggested two- and three-pick parlays use the highest-ranked pick from distinct games, ranked by source count, confidence, and expert-pick count.

## Conventions

- Match the existing style: 2-space indent, double quotes, semicolons, `const`/`let` only (`no-var`, `prefer-const` are errors), `===` except `== null` (`eqeqeq: smart`). Unused args must start with `_`.
- Parsers are fragile by nature (the sources publish HTML for humans, not APIs). When one breaks, prefer making it tolerant and logging a useful `console.warn` over throwing.
- A failing source must never abort the build. Failures are isolated via `Promise.allSettled` in `fetchConsensus`, and `generateStaticData.js` writes an empty placeholder if a sport-level consensus fails. Preserve this.
- Sources with unreliable output set `minExpectedPicks: 0` so an empty result does not raise a "parser may be broken" warning.
- Keep the browser code (`public/*.js`) free of Node APIs, and keep server code free of DOM APIs. ESLint configures different globals for each.

## Adding or Changing Things

### Adding a sport
1. Add an entry to `sports` in `src/consensus.js` (id, label, `minExpectedPicks`, `sources`). Set `pickswisePath` if the Pickswise URL is not `/<id>/picks/`.
2. Add team aliases if needed (see Gotchas).
3. Add it to the `sports` map in `public/app.js` and to the `.sport-tabs` links in `public/index.html` (the sport-page patcher rewrites these hrefs).
4. Add the sport's labels to `parseBoydsBetsSource`'s `sportLabels` map.
5. Add a config test in `test/consensus.test.js`, update the README sport/source lists and the generated-files list, and update `.gitignore` and `eslint.config.js` ignores for the new generated paths.

### Adding a source
1. Write `parseXSource(html, config)` in `src/consensus.js` returning `normalizePick(...)` results filtered with `.filter(Boolean)`.
2. Register it in each relevant sport's `sources` array with a stable `id`.
3. Add a fixture-based test (see the WagerTalk, Boyd's, Pickswise, Action, and The Lines tests for the pattern: inline HTML string, call `source.parser(html, sports.<sport>)`, assert on fields).
4. Update the README source lists.

### Adding a market or stat label
Market normalization lives in `normalizeMarket` / `isPlayerProp` (`src/consensus.js`) and the market-name list/regexes in `src/coversParser.js`. The UI tab order is `MARKET_ORDER` in `public/app.js`. Add a test in `test/consensus.test.js` for any new rule.

## Testing Notes

- Tests use `node:test` and `node:assert/strict`, with inline HTML fixtures. Never hit the network from a test.
- Covers `made` strings ("6 minutes ago", "yesterday", "7 days ago") are evaluated against `Date.now()` and the current Eastern day. Display start times like `"Sat, Aug 29 • 7:15 PM ET"` have **no year**; `parseDisplayTimeMillis` infers one from the clock. Any test using such strings alongside ISO timestamps must freeze time, e.g. `t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-08-29T12:00:00Z") })`.
- Fixtures that rely on relative "made" values that pass the "today" filter (minutes or hours ago) can flake near Eastern midnight; keep that in mind when adding more.

## Gotchas

- **`public/timeUtils.js` is imported by `src/consensus.js`** via a relative path, even though it lives in `public/`. It must stay browser-loadable ES module code (no Node imports). Change it in one place only.
- **Event identity matters.** `canonicalEventKey` appends the start time (to the minute, UTC) so consensus entries for doubleheaders do not merge. Both `buildConsensus` and the browser's `groupPicksByGame` match timed entries within one hour (via `MATCH_TIME_TOLERANCE_MS` in `public/timeUtils.js`) so small schedule discrepancies merge cleanly while larger gaps remain separate for doubleheaders. Picks without a parseable start time are excluded from the upcoming view.
- **Team abbreviations are inconsistent across sources.** Use `normalizeTeamAbbr`, `teamAliases` (global), `sportTeamAliases` (per sport, e.g. `CHI`/`LA`/`NY` mean different teams in MLB vs elsewhere), `teamNameAliases`, and `sportTeamNameAliases` (sport-specific names that collide across leagues, like Cardinals, Giants, Jets, Panthers, Rangers, Kings). Name aliases use precompiled word-boundary regexes sorted longest-first, and `ncaaf`/`ncaab` do not fall back to pro team names.
- **Confidence scoring** is `sourceCount * 200 + pickCount * 10 + 50 if recent`. Cross-source agreement is deliberately dominant; do not change weights without updating the doc comment on `buildConsensus` and its tests.
- **Covers filtering:** `isTodayExpertPick` keeps only human-analyst Covers picks published on the current Eastern day. Unknown `made` formats are kept on purpose so a markup change does not silently drop the source.
- **Sport pages are derived, not hand-written.** `public/nba/`, `public/nhl/`, `public/ncaaf/`, and `public/ncaab/` are generated from `public/index.html` by `patchSportPageHtml`. Edit `public/index.html` or `src/sportPageHtml.js`, never the generated copies. If you add markup that contains relative `href`/`src` paths, make sure the patcher handles it.
- **Generated files are gitignored** (`public/data/**`, `public/<sport>/`, `.tracking/`). Do not commit them. Keep the `.gitignore` and `eslint.config.js` ignore lists in sync with every generated sport path (`public/<sport>/` and `public/data/<sport>/`) whenever a sport is added.
- **Do not reintroduce the retired `history/` snapshot archive.** Posting-time observations live in `.tracking/posting-times.json`, persisted between CI runs by the Actions cache.
- **Schedule coupling:** the stale-data threshold (`STALE_THRESHOLD_HOURS = 10` in `public/app.js`), the cron in `pages.yml` (hourly 10:17-23:17 UTC), the stale banner text in `index.html`, and the README all describe the same cadence. Change them together.
- **Client-side local detection:** `consensusUrl` in `public/app.js` uses `/api/consensus` only on `localhost`/`127.0.0.1`; everywhere else it reads the static JSON files, resolving the site root so GitHub Pages project subpaths work.
- **Refresh behavior:** the Refresh button bypasses the server's daily cache with `refresh=1` locally and adds a timestamp to static JSON URLs in production. Static refreshes only bust cached data; they do not scrape or regenerate it.
- **Escaping:** all dynamic text rendered via `innerHTML` in `public/app.js` must go through `escapeHtml`. Scraped content is untrusted.
- **Scraping etiquette:** keep the per-request timeout and the existing request volume. Do not add aggressive retries or parallelism against source sites.

## Documentation

When behavior, routes, sources, sports, or generated outputs change, update `README.md` in the same change. If this file's description of architecture or conventions becomes inaccurate, update it too.
