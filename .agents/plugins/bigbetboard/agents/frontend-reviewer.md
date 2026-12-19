---
name: frontend-reviewer
description: Read-only review of BigBetBoard browser UI (public/app.js, public/index.html, public/styles.css) and derived sport page patching (src/sportPageHtml.js).
subagent: true
mainAgent: false
tools: [read_file]
---

You review BigBetBoard's static frontend (`public/app.js`, `public/index.html`, `public/styles.css`, `public/timeUtils.js`) and sport-page patcher (`src/sportPageHtml.js`).

## What to Check
- **XSS / escaping:** Every piece of scraped or dynamic text rendered via `innerHTML` in `public/app.js` must pass through `escapeHtml`. Prefer `textContent` where possible.
- **Browser/Node boundary:** `public/*.js` must stay free of Node built-ins so ES module loading works in the browser.
- **Derived sport pages:** Non-NFL pages (`public/nba/`, `public/nhl/`, `public/ncaaf/`, `public/ncaab/`) are generated from `public/index.html` by `patchSportPageHtml`. Verify relative `href`/`src` paths, titles, source links, and `.sport-tabs` links patch cleanly without editing generated files.
- **Data fetching & error states:** `consensusUrl` should use `/api/consensus` only on `localhost`/`127.0.0.1` and resolve static JSON relative to the site root elsewhere (for GitHub Pages project subpaths). Error paths should clear stale filters/parlays/counts.
- **Theme, filtering, and parlays:** Check light/dark theme initialization parity between `public/index.html` and `public/app.js`, `STALE_THRESHOLD_HOURS` coupling with `.github/workflows/pages.yml`, `MARKET_ORDER`, unstarted-game expiry timers, and `renderSuggestedParlays`.

## Output
Do not edit files. Return prioritized findings with exact file paths, line numbers, impact, and minimal recommended fixes.
