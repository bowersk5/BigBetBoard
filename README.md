# BigBetBoard

A zero-dependency Node.js dashboard that gathers public betting picks, normalizes them into a shared format, and highlights agreement between sources for NFL, NBA, NHL, college football, and college basketball.

The production site is generated into `public/` and deployed through GitHub Pages. The local server uses the same frontend while providing live API endpoints for refreshing source data.

## Features

- Separate NFL, NBA, NHL, college-football, and college-basketball pages.
- One compact horizontal card per game, with its distinct picks ranked by source agreement (top 3 shown by default, expandable to view the rest) and near-duplicate alternate player-prop lines collapsed (`+N alt`).
- An **All** view plus market filters for Moneyline, Total, Spread, Player Props, and Prop when those markets are available, alongside an **Agreed (2+)** toggle to show only multi-source picks. NFL, NBA, and NHL player props have their own view.
- Game start times when supplied by a source.
- Source agreement, expert counts, odds samples, and expandable analysis.
- Suggested two and three pick parlays based on source agreement across different games.
- Light and dark themes saved in local storage.
- A stale-data warning after generated data is more than 10 hours old.

The **All** view opens automatically and shows every upcoming pick with a known start time grouped into one card per game. Market filters show only picks from the selected market while keeping picks for each game together, and **Agreed (2+)** hides single-source picks. If sources report start times within one hour of each other for the same matchup, their picks are merged and grouped together; games farther apart remain separate for doubleheaders. Source-pick totals in `consensus.json` describe the ingestion pool, not the number of cards displayed at once.

Suggested parlays show a two-pick and three-pick option when enough games are available. They select one pick per game, favoring source agreement first, followed by consensus confidence and expert-pick count.

## Sports and Sources

Source configuration and parsers live in `src/consensus.js`.

### NFL

- [Covers](https://www.covers.com/picks/nfl)
- [Pickswise](https://www.pickswise.com/nfl/picks/)
- [Action Network](https://www.actionnetwork.com/nfl/picks/)
- [The Lines](https://www.thelines.com/nfl/picks/)
- [BettingPros](https://www.bettingpros.com/)
- [WagerTalk](https://www.wagertalk.com/free-sports-picks/nfl)
- [Boyd's Bets](https://www.boydsbets.com/free-sports-picks/)

### NBA

- [Covers](https://www.covers.com/picks/nba)
- [Pickswise](https://www.pickswise.com/nba/picks/)
- [Action Network](https://www.actionnetwork.com/nba/picks/)
- [The Lines](https://www.thelines.com/nba/picks/)
- [WagerTalk](https://www.wagertalk.com/free-sports-picks/nba)
- [Boyd's Bets](https://www.boydsbets.com/free-sports-picks/)

### NHL

- [Covers](https://www.covers.com/picks/nhl)
- [Pickswise](https://www.pickswise.com/nhl/picks/)
- [Action Network](https://www.actionnetwork.com/nhl/picks/)
- [The Lines](https://www.thelines.com/nhl/picks/)
- [WagerTalk](https://www.wagertalk.com/free-sports-picks/nhl)
- [Boyd's Bets](https://www.boydsbets.com/free-sports-picks/)

### College Football (NCAAF)

- [Covers](https://www.covers.com/picks/ncaaf)
- [Pickswise](https://www.pickswise.com/college-football/picks/)
- [Action Network](https://www.actionnetwork.com/ncaaf/picks/)
- [BettingPros](https://www.bettingpros.com/)
- [WagerTalk](https://www.wagertalk.com/free-sports-picks/college-football)
- [Boyd's Bets](https://www.boydsbets.com/free-sports-picks/)

### College Basketball (NCAAB)

- [Covers](https://www.covers.com/picks/ncaab)
- [Pickswise](https://www.pickswise.com/college-basketball/picks/)
- [Action Network](https://www.actionnetwork.com/ncaab/picks/)
- [BettingPros](https://www.bettingpros.com/)
- [WagerTalk](https://www.wagertalk.com/free-sports-picks/college-basketball)
- [Boyd's Bets](https://www.boydsbets.com/free-sports-picks/)

Covers also supplies each sport's standalone `picks.json` payload. When a Covers page links to expanded matchup picks, the build follows those pages and merges their cards into the league-page results.

## Requirements

- Node.js 20 or newer.
- No dependency installation is required to run the app; it uses Node built-ins and native `fetch`. ESLint is an optional dev-only tool (see `npm run lint` below) and is the only thing in this project that needs `npm install`.

## Local Development

Run the tests, generate static data, and start the watch server:

```bash
npm test
npm run build:pages
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The server uses port `3000` by default. Set `PORT` to use a different port.

```bash
PORT=4000 npm start
```

## Routes

| Route | Description |
| --- | --- |
| `/` | NFL dashboard |
| `/nba/` | NBA dashboard |
| `/nhl/` | NHL dashboard |
| `/ncaaf/` | College Football dashboard |
| `/ncaab/` | College Basketball dashboard |
| `/api/picks?sport=nfl` | Live Covers NFL payload |
| `/api/picks?sport=nba` | Live Covers NBA payload |
| `/api/picks?sport=nhl` | Live Covers NHL payload |
| `/api/picks?sport=ncaaf` | Live Covers College Football payload |
| `/api/picks?sport=ncaab` | Live Covers College Basketball payload |
| `/api/consensus?sport=nfl` | Live multi-source NFL consensus |
| `/api/consensus?sport=nba` | Live multi-source NBA consensus |
| `/api/consensus?sport=nhl` | Live multi-source NHL consensus |
| `/api/consensus?sport=ncaaf` | Live multi-source College Football consensus |
| `/api/consensus?sport=ncaab` | Live multi-source College Basketball consensus |

Add `refresh=1` to an API URL to bypass the local server's daily in-memory cache.

```text
/api/consensus?sport=nfl&refresh=1
```

The page's Refresh button uses the same behavior: on `localhost`/`127.0.0.1` it asks the live API to bypass its cache, while the deployed static site adds a timestamp to its JSON URL to avoid a stale browser/CDN response. Refreshing the static site does not rescrape sources; new pick data is published by `npm run build:pages` or the scheduled Pages workflow.

## npm Scripts

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Node test suite |
| `npm run build:pages` | Fetch sources and generate the static GitHub Pages output |
| `npm start` | Start the local server |
| `npm run dev` | Start the local server with Node watch mode |
| `npm run lint` | Lint the codebase with ESLint (run `npm install` first) |

## How Consensus Works

Every source pick is normalized to a shared shape containing:

- matchup
- start time
- market
- selection
- odds
- expert
- analysis
- source

Normalized picks sharing the same event, market, and selection become one consensus entry. Trailing `(Live)` tags are stripped and common player-prop abbreviations are canonicalized so cross-source picks merge cleanly. Both the server and browser match timed picks within one hour (via the shared `MATCH_TIME_TOLERANCE_MS` constant in `public/timeUtils.js`) to preserve doubleheaders. Confidence ranking favors:

1. Agreement across unique sources.
2. Agreement across unique experts.
3. A small recency bonus for picks published within four hours.

The UI displays all upcoming consensus entries in the selected market (or every market in **All**), ordered by game start time. Each game card shows its top 3 picks by agreement (with a toggle for any remaining picks) and collapses near-duplicate alternate player-prop lines under `+N alt`. Picks are removed after their start time passes. Suggested parlays are chosen from upcoming entries across all markets and use at most one pick from each displayed game.

## Generated Data

`npm run build:pages` writes:

```text
public/data/picks.json (NFL)
public/data/consensus.json (NFL)
public/data/nba/picks.json
public/data/nba/consensus.json
public/nba/index.html
public/data/nhl/picks.json
public/data/nhl/consensus.json
public/nhl/index.html
public/data/ncaaf/picks.json
public/data/ncaaf/consensus.json
public/ncaaf/index.html
public/data/ncaab/picks.json
public/data/ncaab/consensus.json
public/ncaab/index.html
```

The root data files belong to NFL. Other sport output lives under `public/data/<sport>/`.

### `picks.json`

The Covers-only payload contains:

- `sport` and `sportLabel`
- `fetchedAt` and `sourceUrl`
- `games`
- `picks`
- `bestPicks`
- `counts`

Count fields have distinct meanings:

- `expertPicks` and `picks`: expert picks listed by Covers.
- `parsedPicks`: current expert cards successfully parsed.
- `computerPicks`: computer picks listed by Covers, when present.

The listed and parsed totals can differ when Covers exposes only teaser cards or changes its markup.

### `consensus.json`

The multi-source payload contains:

- `sport` and `sportLabel`
- `generatedAt`
- source status, errors, warnings, and parsed counts
- all normalized source `picks`
- grouped and ranked `consensus` entries
- aggregate `counts`

These aggregate counts describe processed data. They are not intended to equal the number of visible cards in one selected market.

### `posting-times.json`

`/data/posting-times.json` reports the typical posting time for each source and sport in Eastern Time. It records a pick when it is first seen by a scheduled build, retains 120 days of observations, and labels whether a result is based on an explicit source publish time (currently available from Covers) or first observation. Scheduled builds check hourly from 10:17–23:17 UTC, so first-seen results are precise to roughly one hour.

The observation store is preserved between GitHub Actions runs with a workflow cache; it is operational tracking rather than the retired public `history/` archive.

Generated data and sport subpages are ignored by Git because CI rebuilds them for deployment. The retired `history/` snapshot workflow must not be reintroduced unless archival output becomes an explicit requirement.

## Project Layout

```text
.
├── .github/workflows/pages.yml
├── public/
│   ├── app.js
│   ├── index.html
│   ├── styles.css
│   └── timeUtils.js
├── scripts/
│   └── generateStaticData.js
├── src/
│   ├── consensus.js
│   ├── coversParser.js
│   ├── postingTimes.js
│   ├── sportPageHtml.js
│   └── utils.js
├── test/
│   ├── consensus.test.js
│   ├── coversParser.test.js
│   ├── nba.test.js
│   ├── postingTimes.test.js
│   ├── sportPageHtml.test.js
│   └── utils.test.js
├── package.json
└── server.js
```

- `public/index.html` is the NFL page and template for generated sport subpages.
- `public/app.js` selects the current sport, loads data, renders market filters and suggested parlays, and manages the theme controls.
- `scripts/generateStaticData.js` fetches sources and produces deployable static files.
- `src/consensus.js` defines sports, source parsers, normalization, and consensus ranking.
- `src/coversParser.js` handles Covers league and expanded matchup markup.
- `src/postingTimes.js` tracks first-seen posting-time observations per source and sport.
- `src/utils.js` provides shared HTML and network helpers.
- `server.js` serves static assets and the local live-data APIs.

## Deployment

`.github/workflows/pages.yml` deploys the site:

- On pushes to `main` or `master`.
- On manual `workflow_dispatch` runs.
- Hourly at `:17` from `10:17–23:17 UTC` (6:17 AM–7:17 PM EDT; one hour later during EST).

The workflow uses Node 22, runs the test suite, generates fresh static data, uploads `public/`, and deploys it to GitHub Pages.

## Parser Maintenance

These sources publish HTML for human-facing sites rather than stable public APIs, so parser maintenance is expected.

When a source count looks wrong:

1. Compare the live source page with its parser output.
2. Check both `picks.json` and `consensus.json`.
3. Review source `error` and `warning` fields.
4. Run `npm test`.
5. Run `npm run build:pages` and verify the generated sport page.

The build isolates source failures where possible. A failed consensus source should not prevent Covers-only `picks.json` from being written, and a sport-level consensus failure produces an empty placeholder rather than aborting every output file.
