import { MATCH_TIME_TOLERANCE_MS, startTimeMillis as parseStartTimeMillis } from "./timeUtils.js";

const sports = {
  nfl: { label: "NFL", sourceUrl: "https://www.covers.com/picks/nfl" },
  nba: { label: "NBA", sourceUrl: "https://www.covers.com/picks/nba" },
  nhl: { label: "NHL", sourceUrl: "https://www.covers.com/picks/nhl" },
  ncaaf: { label: "College Football", sourceUrl: "https://www.covers.com/picks/ncaaf" },
  ncaab: { label: "College Basketball", sourceUrl: "https://www.covers.com/picks/ncaab" }
};

const sportSlugs = new Set(Object.keys(sports));

const state = {
  sport: currentSport(),
  consensus: [],
  activeMarket: "",
  consensusOnly: false,
  theme: currentTheme(),
  expiryTimer: null
};

const VISIBLE_PICKS_PER_CARD = 3;

const STALE_THRESHOLD_HOURS = 10;
const MAX_TIMEOUT_MS = 2_147_483_647;

const els = {
  refreshButton: document.querySelector("#refreshButton"),
  sourceLink: document.querySelector("#sourceLink"),
  fetchedAt: document.querySelector("#fetchedAt"),
  gameCount: document.querySelector("#gameCount"),
  pickCount: document.querySelector("#pickCount"),
  sportTitle: document.querySelector("#sportTitle"),
  consensusIntro: document.querySelector("#consensusIntro"),
  consensusList: document.querySelector("#consensusList"),
  consensusTemplate: document.querySelector("#consensusTemplate"),
  sportLinks: document.querySelectorAll("[data-sport-link]"),
  staleWarning: document.querySelector("#staleWarning"),
  marketFilters: document.querySelector("#marketFilters"),
  themeToggle: document.querySelector("#themeToggle"),
  themeToggleText: document.querySelector("#themeToggleText"),
  suggestedParlays: document.querySelector("#suggestedParlays")
};

// Set up the saved light or dark theme.

function currentTheme() {
  const savedTheme = readSavedTheme();
  if (savedTheme) return savedTheme;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function readSavedTheme() {
  try {
    const savedTheme = localStorage.getItem("theme");
    return ["light", "dark"].includes(savedTheme) ? savedTheme : "";
  } catch {
    return "";
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Storage can fail in private browsing; the visual toggle still works.
  }
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;

  if (!els.themeToggle) return;
  const isLight = theme === "light";
  els.themeToggle.setAttribute("aria-pressed", String(isLight));
  els.themeToggle.setAttribute("aria-label", `Switch to ${isLight ? "dark" : "light"} mode`);
  if (els.themeToggleText) {
    els.themeToggleText.textContent = isLight ? "Light" : "Dark";
  }
}

function toggleTheme() {
  const nextTheme = state.theme === "light" ? "dark" : "light";
  applyTheme(nextTheme);
  saveTheme(nextTheme);
}

// Load consensus data and update the page.

async function loadConsensus(refresh = false) {
  setLoading(true);
  try {
    const consensusResponse = await fetch(consensusUrl(refresh));
    if (!consensusResponse.ok) {
      const errorData = await consensusResponse.json().catch(() => ({}));
      throw new Error(errorData.detail || errorData.error || `Unable to compare picks (HTTP ${consensusResponse.status}).`);
    }
    const consensusData = await consensusResponse.json();

    state.consensus = consensusData.consensus || [];
    state.sport = consensusData.sport || state.sport;

    renderSportChrome();
    els.fetchedAt.textContent = formatDate(consensusData.generatedAt);
    els.gameCount.textContent = consensusData.counts?.activeSources ?? 0;

    checkStale(consensusData.generatedAt);
    renderMarketFilters();
    renderSuggestedParlays();
    renderConsensus();

    els.consensusIntro.textContent = consensusSummary(consensusData);
  } catch (error) {
    if (state.expiryTimer) {
      clearTimeout(state.expiryTimer);
      state.expiryTimer = null;
    }
    state.consensus = [];
    els.pickCount.textContent = "0";
    els.gameCount.textContent = "—";
    els.fetchedAt.textContent = "—";
    els.consensusIntro.textContent = "";
    if (els.staleWarning) els.staleWarning.hidden = true;
    els.marketFilters?.replaceChildren();
    if (els.suggestedParlays) els.suggestedParlays.innerHTML = "";
    els.consensusList.innerHTML = `<div class="empty">Could not compare picks — ${escapeHtml(error.message)}</div>`;
  } finally {
    setLoading(false);
  }
}

// Show a warning when the generated data is old.

function checkStale(generatedAt) {
  if (!els.staleWarning) return;
  if (!generatedAt) {
    els.staleWarning.hidden = true;
    return;
  }
  const ageHours = (Date.now() - new Date(generatedAt).getTime()) / 3_600_000;
  els.staleWarning.hidden = !Number.isFinite(ageHours) || ageHours <= STALE_THRESHOLD_HOURS;
}

// Build the market filter buttons from the available picks.

const MARKET_ORDER = ["Moneyline", "Total", "Spread", "Player Props", "Prop"];
const ALL_MARKETS = "All";

function availableMarkets() {
  const seen = new Set(visibleConsensusPicks().map((p) => p.market || "Other"));
  const ordered = MARKET_ORDER.filter((market) => seen.has(market));
  const remaining = [...seen]
    .filter((market) => !MARKET_ORDER.includes(market))
    .sort((a, b) => a.localeCompare(b));
  return [ALL_MARKETS, ...ordered, ...remaining];
}

function renderMarketFilters() {
  if (!els.marketFilters) return;
  const markets = availableMarkets();
  if (!markets.includes(state.activeMarket)) {
    state.activeMarket = ALL_MARKETS;
  }

  const marketButtons = markets.map((market) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "market-filter-btn";
    button.classList.toggle("is-active", state.activeMarket === market);
    button.setAttribute("aria-pressed", String(state.activeMarket === market));
    button.dataset.market = market;
    button.textContent = market;
    return button;
  });

  const consensusBtn = document.createElement("button");
  consensusBtn.type = "button";
  consensusBtn.className = "market-filter-btn consensus-only-btn";
  consensusBtn.classList.toggle("is-active", state.consensusOnly);
  consensusBtn.setAttribute("aria-pressed", String(state.consensusOnly));
  consensusBtn.dataset.consensusOnly = "true";
  consensusBtn.textContent = "Agreed (2+)";

  els.marketFilters.replaceChildren(...marketButtons, consensusBtn);

  els.marketFilters.querySelectorAll("[data-market]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeMarket = btn.dataset.market;
      els.marketFilters.querySelectorAll("[data-market]").forEach((b) => {
        const active = b.dataset.market === state.activeMarket;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderConsensus();
    });
  });

  consensusBtn.addEventListener("click", () => {
    state.consensusOnly = !state.consensusOnly;
    consensusBtn.classList.toggle("is-active", state.consensusOnly);
    consensusBtn.setAttribute("aria-pressed", String(state.consensusOnly));
    renderConsensus();
  });
}

// Render the visible consensus cards.

function renderConsensus() {
  const visiblePicks = visibleConsensusPicks();
  const picks = sortByStartTime(visiblePicks.filter((p) => (
    (state.activeMarket === ALL_MARKETS || (p.market || "Other") === state.activeMarket) &&
    (!state.consensusOnly || (p.sourceCount || 0) >= 2)
  )));

  els.consensusList.innerHTML = "";
  els.pickCount.textContent = picks.length;
  scheduleNextExpiry();

  if (!picks.length) {
    els.consensusList.innerHTML = state.consensusOnly
      ? '<div class="empty">No 2+ source consensus picks match this filter right now.</div>'
      : '<div class="empty">No consensus picks available right now.</div>';
    return;
  }

  const games = groupPicksByGame(picks);

  games.forEach((game, i) => {
    const node = els.consensusTemplate.content.cloneNode(true);
    const card = node.querySelector(".consensus-card");
    const orderedPicks = collapseNearDuplicatePicks(rankGamePicks(game.picks));
    const topAgree = Math.max(...orderedPicks.map((p) => p.sourceCount || 0), 0);

    card.style.animationDelay = `${Math.min(i * 40, 480)}ms`;
    card.setAttribute("data-market", state.activeMarket === ALL_MARKETS ? ALL_MARKETS : (orderedPicks[0].market || "Other"));
    card.classList.toggle("has-multiple-picks", orderedPicks.length > 1);
    card.classList.toggle("has-consensus", topAgree >= 2);

    node.querySelector(".matchup").textContent = game.matchup;
    const startTime = node.querySelector(".start-time");
    if (startTime) {
      const formattedStart = formatStartTime(game.startsAt);
      startTime.textContent = formattedStart ? `Starts ${formattedStart}` : "";
      startTime.hidden = !formattedStart;
    }
    const altCount = orderedPicks.reduce((sum, p) => sum + (p.altLines?.length || 0), 0);
    node.querySelector(".game-pick-total").textContent = `${orderedPicks.length} ${orderedPicks.length === 1 ? "pick" : "picks"}${altCount ? ` · +${altCount} alt` : ""}`;

    const picksContainer = node.querySelector(".consensus-game-picks");
    const primary = orderedPicks.slice(0, VISIBLE_PICKS_PER_CARD);
    const overflow = orderedPicks.slice(VISIBLE_PICKS_PER_CARD);

    primary.forEach((pick) => picksContainer.append(createPickRow(pick)));

    if (overflow.length) {
      const extraWrap = document.createElement("div");
      extraWrap.className = "consensus-game-extra";
      extraWrap.hidden = true;
      overflow.forEach((pick) => extraWrap.append(createPickRow(pick)));

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "show-more-picks";
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.textContent = `Show ${overflow.length} more ${overflow.length === 1 ? "pick" : "picks"}`;
      toggleBtn.addEventListener("click", () => {
        const opening = extraWrap.hidden;
        extraWrap.hidden = !opening;
        toggleBtn.setAttribute("aria-expanded", String(opening));
        toggleBtn.textContent = opening
          ? "Show fewer picks"
          : `Show ${overflow.length} more ${overflow.length === 1 ? "pick" : "picks"}`;
      });

      picksContainer.append(extraWrap, toggleBtn);
    }

    els.consensusList.append(node);
  });
}

function rankGamePicks(picks) {
  return [...picks].sort((a, b) =>
    (b.sourceCount || 0) - (a.sourceCount || 0) ||
    (b.confidence || 0) - (a.confidence || 0) ||
    (b.pickCount || 0) - (a.pickCount || 0) ||
    `${a.selection || ""}`.localeCompare(`${b.selection || ""}`)
  );
}

/**
 * Collapse near-duplicate alternate lines (e.g. "B.Corum Over 69.5 Rushing Yards"
 * and "B.Corum Over 70.5 Rushing Yards") so cards stay scannable without losing
 * the alternate numbers in the expandable details.
 */
function collapseNearDuplicatePicks(picks) {
  const byGroup = new Map();
  const result = [];

  for (const pick of picks) {
    const groupKey = nearDuplicateKey(pick);
    if (!groupKey) {
      result.push(pick);
      continue;
    }
    const existing = byGroup.get(groupKey);
    if (existing) {
      existing.altLines = existing.altLines || [];
      existing.altLines.push(`${pick.selection} (${pick.agreement})`);
    } else {
      const entry = { ...pick };
      byGroup.set(groupKey, entry);
      result.push(entry);
    }
  }

  return result;
}

function nearDuplicateKey(pick) {
  const market = pick.market || "";
  if (market !== "Player Props") return "";
  const sel = `${pick.selection || ""}`.trim().toLowerCase();
  const match = sel.match(/^(.+?)\s+(over|under)\s+\d+(?:\.\d+)?\s+(.+)$/i);
  if (!match) return "";
  return `${market}|${match[1].trim()}|${match[2].toLowerCase()}|${match[3].trim()}`;
}

function groupPicksByGame(picks) {
  const gamesByMatchup = new Map();
  const toleranceMs = MATCH_TIME_TOLERANCE_MS;

  picks.forEach((pick) => {
    const matchup = pick.matchup || "Matchup unavailable";
    const matchupKey = matchup.trim().toLowerCase().replace(/\s+/g, " ");
    const timestamp = parseStartTimeMillis(pick.startsAt);
    const candidates = gamesByMatchup.get(matchupKey) || [];
    let game = Number.isFinite(timestamp)
      ? candidates.find((candidate) => Number.isFinite(candidate.timestamp) && Math.abs(candidate.timestamp - timestamp) <= toleranceMs)
      : candidates.length === 1 ? candidates[0] : null;

    if (!game && Number.isFinite(timestamp)) {
      game = candidates.find((candidate) => !Number.isFinite(candidate.timestamp));
    }

    if (!game) {
      game = { matchup, startsAt: pick.startsAt, timestamp, picks: [] };
      candidates.push(game);
      gamesByMatchup.set(matchupKey, candidates);
    }

    game.picks.push(pick);
    if (!Number.isFinite(game.timestamp) && Number.isFinite(timestamp)) {
      game.startsAt = pick.startsAt;
      game.timestamp = timestamp;
    }
  });

  return [...gamesByMatchup.values()].flat();
}

function formatMarketLabel(market) {
  const labels = {
    "Player Props": "Props",
    "Game Prop": "Game Prop",
    "Moneyline": "Moneyline",
    "Run Line": "Run Line"
  };
  return labels[market] || market;
}

function createPickRow(pick) {
  const row = document.createElement("section");
  const market = pick.market || "Other";
  const marketLabel = formatMarketLabel(market);
  const count = pick.sourceCount || 0;
  const agreeTier = count >= 3 ? "top" : count >= 2 ? "high" : "single";
  const altCount = pick.altLines?.length || 0;

  row.className = "consensus-game-pick";
  row.setAttribute("data-market", market);
  row.setAttribute("data-agree", agreeTier);
  row.innerHTML = `
    <div class="pick-row-main">
      <span class="badge badge--market" title="${escapeHtml(market)}">${escapeHtml(marketLabel)}</span>
      <h4 class="consensus-selection">${escapeHtml(pick.selection)}${altCount ? `<span class="alt-line-chip">+${altCount} alt</span>` : ""}</h4>
      <span class="agree-pill" data-agree="${agreeTier}">${escapeHtml(pick.agreement)}</span>
      <button type="button" class="row-toggle" aria-expanded="false" aria-label="Show pick details">
        <svg class="row-toggle__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
    </div>
    <div class="pick-row-details" hidden>
      <div class="consensus-meta">
        <span class="consensus-sources">${escapeHtml((pick.sources || []).map((source) => source.name).join(" · "))}</span>
        <span class="consensus-experts"><strong>${escapeHtml(pick.pickCount)}</strong> ${pick.pickCount === 1 ? "expert" : "experts"}</span>
      </div>
      <p class="consensus-examples">${escapeHtml(sampleExamples(pick.examples))}</p>
      ${altCount ? `<p class="alt-lines-list">Alt lines: ${escapeHtml(pick.altLines.join(" · "))}</p>` : ""}
      <p class="full-analysis" hidden></p>
    </div>`;

  const analyses = [...new Set(
    (pick.examples || [])
      .map((example) => (example.analysis ? `${example.source ? `${example.source}: ` : ""}${example.analysis}` : ""))
      .filter(Boolean)
  )];
  const fullBlock = row.querySelector(".full-analysis");
  if (analyses.length) {
    fullBlock.textContent = analyses.join("\n\n");
    fullBlock.hidden = false;
  }

  const toggleBtn = row.querySelector(".row-toggle");
  const details = row.querySelector(".pick-row-details");
  toggleBtn.addEventListener("click", () => {
    const opening = details.hidden;
    details.hidden = !opening;
    toggleBtn.setAttribute("aria-expanded", String(opening));
    toggleBtn.setAttribute("aria-label", opening ? "Hide pick details" : "Show pick details");
  });

  return row;
}

function sortByStartTime(picks) {
  return [...picks].sort((a, b) => {
    const timeDiff = startTimeMillis(a.startsAt) - startTimeMillis(b.startsAt);
    if (timeDiff !== 0) return timeDiff;
    return (b.confidence || 0) - (a.confidence || 0) ||
      (b.pickCount || 0) - (a.pickCount || 0) ||
      `${a.selection || ""}`.localeCompare(`${b.selection || ""}`);
  });
}

function visibleConsensusPicks() {
  return state.consensus.filter((pick) => isUnstartedPick(pick));
}

function isUnstartedPick(pick, now = Date.now()) {
  return parseStartTimeMillis(pick.startsAt) > now;
}

function scheduleNextExpiry() {
  if (state.expiryTimer) {
    clearTimeout(state.expiryTimer);
    state.expiryTimer = null;
  }

  const now = Date.now();
  const nextStart = state.consensus
    .map((pick) => startTimeMillis(pick.startsAt))
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp > now)
    .sort((a, b) => a - b)[0];

  if (!nextStart) return;

  state.expiryTimer = setTimeout(() => {
    renderMarketFilters();
    renderConsensus();
    renderSuggestedParlays();
  }, Math.min(Math.max(0, nextStart - now + 1000), MAX_TIMEOUT_MS));
}

function startTimeMillis(value) {
  const parsed = parseStartTimeMillis(value);
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
}

function renderSuggestedParlays() {
  if (!els.suggestedParlays) return;
  const ranked = [...visibleConsensusPicks()].sort((a, b) =>
    (b.sourceCount || 0) - (a.sourceCount || 0) ||
    (b.confidence || 0) - (a.confidence || 0) ||
    (b.pickCount || 0) - (a.pickCount || 0)
  );
  const bestByGame = groupPicksByGame(ranked).map((game) => game.picks[0]);

  const suggestions = [
    { title: "Top 2 picks", size: 2, picks: bestByGame.slice(0, 2) },
    { title: "Top 3 picks", size: 3, picks: bestByGame.slice(0, 3) }
  ].filter((suggestion) => suggestion.picks.length === suggestion.size);

  els.suggestedParlays.innerHTML = suggestions.length ? `
    <div class="suggested-parlays__heading">
      <h3>Suggested Parlays</h3>
      <p>Built from the strongest source agreement across different games.</p>
    </div>
    <div class="suggested-parlays__grid">
      ${suggestions.map((suggestion) => `
        <article class="suggested-parlay">
          <div class="suggested-parlay__head">
            <h4>${escapeHtml(suggestion.title)}</h4>
            <span class="suggested-parlay__count">${escapeHtml(suggestion.size)} legs</span>
          </div>
          <ol>${suggestion.picks.map((pick) => `
            <li>
              <div class="suggested-parlay__leg">
                <strong>${escapeHtml(pick.selection)}</strong>
                <span class="suggested-parlay__matchup">${escapeHtml(pick.matchup)}</span>
              </div>
              <span class="suggested-parlay__agree" data-agree="${(pick.sourceCount || 0) >= 3 ? "top" : (pick.sourceCount || 0) >= 2 ? "high" : "single"}">${escapeHtml(pick.agreement)}</span>
            </li>
          `).join("")}</ol>
        </article>
      `).join("")}
    </div>
  ` : `<div class="suggested-parlays__empty">Suggested parlays appear when picks are available from at least two games.</div>`;
}

// Shared helper functions.

function consensusUrl(refresh = false) {
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const params = new URLSearchParams({ sport: state.sport });
  if (refresh) params.set("refresh", "1");
  if (isLocal) return `/api/consensus?${params}`;
  const cacheBust = refresh ? `?t=${Date.now()}` : "";
  return staticConsensusUrl(cacheBust);
}

function staticConsensusUrl(cacheBust = "") {
  const base = siteRoot();
  return state.sport === "nfl"
    ? `${base}data/consensus.json${cacheBust}`
    : `${base}data/${state.sport}/consensus.json${cacheBust}`;
}

function siteRoot() {
  const { protocol, host, pathname } = window.location;
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length && /\.html$/i.test(parts[parts.length - 1])) {
    parts.pop();
  }
  if (parts.length && sportSlugs.has(parts[parts.length - 1])) {
    parts.pop();
  }
  const rootPath = parts.length ? `/${parts.join("/")}/` : "/";
  return `${protocol}//${host}${rootPath}`;
}

function setLoading(isLoading) {
  els.refreshButton.disabled = isLoading;
  els.refreshButton.innerHTML = isLoading
    ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation:spin 1s linear infinite"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg> Loading`
    : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg> Refresh`;
}

function consensusSummary(data) {
  const sources = (data.sources || []).filter((s) => !s.error && s.picks > 0);
  const names = sources.map((s) => s.name).join(", ");
  const unavailable = (data.sources || []).filter((s) => !s.error && s.picks === 0);
  const unavailableNote = unavailable.length
    ? ` ${unavailable.map((s) => s.name).join(", ")} currently ${unavailable.length === 1 ? "has" : "have"} no public selections.`
    : "";
  const sportLabel = data.sportLabel || sports[state.sport].label;

  return `Comparing ${sportLabel} picks from ${names || "available sources"}.${unavailableNote}`;
}

function sampleExamples(examples = []) {
  return examples
    .slice(0, 3)
    .map((e) => `${e.source}${e.expert ? ` (${e.expert})` : ""}${e.odds ? ` ${e.odds}` : ""}`)
    .join(" · ");
}

function formatDate(value) {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function formatStartTime(value) {
  if (!value) return "";
  if (!Number.isNaN(Date.parse(value))) {
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short"
    }).format(new Date(value));
  }
  return value;
}

function escapeHtml(value) {
  return `${value}`.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

function currentSport() {
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const sportFromPath = pathParts.find((part) => sportSlugs.has(part));
  if (sportFromPath) return sportFromPath;
  const querySport = new URLSearchParams(window.location.search).get("sport");
  if (sportSlugs.has(querySport)) return querySport;
  return "nfl";
}

function renderSportChrome() {
  const sport = sports[state.sport] || sports.nfl;
  els.sportTitle.textContent = `${sport.label} Most Agreed Picks`;
  els.sourceLink.href = sport.sourceUrl;
  els.sportLinks.forEach((link) => {
    const isActive = link.dataset.sportLink === state.sport;
    link.classList.toggle("is-active", isActive);
    link.setAttribute("aria-current", isActive ? "page" : "false");
  });
}

// Add the refresh-button spinner animation.

const style = document.createElement("style");
style.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
document.head.append(style);

// Start the page.

renderSportChrome();
applyTheme(state.theme);
els.refreshButton.addEventListener("click", () => loadConsensus(true));
els.themeToggle?.addEventListener("click", toggleTheme);

loadConsensus();
