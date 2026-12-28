import { parseCoversPicks } from "./coversParser.js";
import { decodeEntities, fetchHtml } from "./utils.js";
import { MATCH_TIME_TOLERANCE_MS, startTimeMillis } from "../public/timeUtils.js";

export const sports = {
  nfl: {
    id: "nfl",
    label: "NFL",
    minExpectedPicks: 0,
    sources: [
      { id: "covers",    name: "Covers",        url: "https://www.covers.com/picks/nfl",         parser: parseCoversSource },
      { id: "pickswise", name: "Pickswise",      url: "https://www.pickswise.com/nfl/picks/",     parser: parsePickswiseSource },
      { id: "action",    name: "Action Network", url: "https://www.actionnetwork.com/nfl/picks/", parser: parseActionSource },
      { id: "thelines",  name: "The Lines",      url: "https://www.thelines.com/nfl/picks/",      parser: parseTheLinesSource, minExpectedPicks: 0 },
      { id: "bettingpros", name: "BettingPros",   url: "https://www.bettingpros.com/",             parser: parseBettingProsSource, minExpectedPicks: 0 },
      { id: "wagertalk", name: "WagerTalk",       url: "https://www.wagertalk.com/free-sports-picks/nfl", parser: parseWagerTalkSource, minExpectedPicks: 0 },
      { id: "boydsbets", name: "Boyd's Bets",     url: "https://www.boydsbets.com/free-sports-picks/", parser: parseBoydsBetsSource, minExpectedPicks: 0 }
    ]
  },
  nhl: {
    id: "nhl",
    label: "NHL",
    minExpectedPicks: 0,
    sources: [
      { id: "covers",    name: "Covers",         url: "https://www.covers.com/picks/nhl",         parser: parseCoversSource },
      { id: "pickswise", name: "Pickswise",      url: "https://www.pickswise.com/nhl/picks/",      parser: parsePickswiseSource },
      { id: "action",    name: "Action Network", url: "https://www.actionnetwork.com/nhl/picks/",  parser: parseActionSource },
      { id: "thelines",  name: "The Lines",      url: "https://www.thelines.com/nhl/picks/",       parser: parseTheLinesSource, minExpectedPicks: 0 },
      { id: "wagertalk", name: "WagerTalk",      url: "https://www.wagertalk.com/free-sports-picks/nhl", parser: parseWagerTalkSource, minExpectedPicks: 0 },
      { id: "boydsbets", name: "Boyd's Bets",     url: "https://www.boydsbets.com/free-sports-picks/", parser: parseBoydsBetsSource, minExpectedPicks: 0 }
    ]
  },
  nba: {
    id: "nba",
    label: "NBA",
    minExpectedPicks: 0,
    sources: [
      { id: "covers",    name: "Covers",         url: "https://www.covers.com/picks/nba",          parser: parseCoversSource },
      { id: "pickswise", name: "Pickswise",      url: "https://www.pickswise.com/nba/picks/",      parser: parsePickswiseSource },
      { id: "action",    name: "Action Network", url: "https://www.actionnetwork.com/nba/picks/",  parser: parseActionSource },
      { id: "thelines",  name: "The Lines",      url: "https://www.thelines.com/nba/picks/",       parser: parseTheLinesSource, minExpectedPicks: 0 },
      { id: "wagertalk", name: "WagerTalk",      url: "https://www.wagertalk.com/free-sports-picks/nba", parser: parseWagerTalkSource, minExpectedPicks: 0 },
      { id: "boydsbets", name: "Boyd's Bets",    url: "https://www.boydsbets.com/free-sports-picks/", parser: parseBoydsBetsSource, minExpectedPicks: 0 }
    ]
  },
  ncaaf: {
    id: "ncaaf",
    label: "College Football",
    minExpectedPicks: 0,
    pickswisePath: "/college-football/picks/",
    sources: [
      { id: "covers",    name: "Covers",         url: "https://www.covers.com/picks/ncaaf",                parser: parseCoversSource },
      { id: "pickswise", name: "Pickswise",      url: "https://www.pickswise.com/college-football/picks/", parser: parsePickswiseSource },
      { id: "action",    name: "Action Network", url: "https://www.actionnetwork.com/ncaaf/picks/",         parser: parseActionSource },
      { id: "bettingpros", name: "BettingPros",   url: "https://www.bettingpros.com/",                      parser: parseBettingProsSource, minExpectedPicks: 0 },
      { id: "wagertalk", name: "WagerTalk",       url: "https://www.wagertalk.com/free-sports-picks/college-football", parser: parseWagerTalkSource, minExpectedPicks: 0 },
      { id: "boydsbets", name: "Boyd's Bets",     url: "https://www.boydsbets.com/free-sports-picks/",      parser: parseBoydsBetsSource, minExpectedPicks: 0 }
    ]
  },
  ncaab: {
    id: "ncaab",
    label: "College Basketball",
    minExpectedPicks: 0,
    pickswisePath: "/college-basketball/picks/",
    sources: [
      { id: "covers",    name: "Covers",         url: "https://www.covers.com/picks/ncaab",                parser: parseCoversSource },
      { id: "pickswise", name: "Pickswise",      url: "https://www.pickswise.com/college-basketball/picks/", parser: parsePickswiseSource },
      { id: "action",    name: "Action Network", url: "https://www.actionnetwork.com/ncaab/picks/",         parser: parseActionSource },
      { id: "bettingpros", name: "BettingPros",   url: "https://www.bettingpros.com/",                      parser: parseBettingProsSource, minExpectedPicks: 0 },
      { id: "wagertalk", name: "WagerTalk",       url: "https://www.wagertalk.com/free-sports-picks/college-basketball", parser: parseWagerTalkSource, minExpectedPicks: 0 },
      { id: "boydsbets", name: "Boyd's Bets",     url: "https://www.boydsbets.com/free-sports-picks/",      parser: parseBoydsBetsSource, minExpectedPicks: 0 }
    ]
  }
};

const defaultSport = "nfl";

// Team abbreviations that need a common spelling across sources.
const teamAliases = {
  ARZ: "ARI",
  ATH: "OAK",
  AZ: "ARI",
  BKN: "BRK",
  CHA: "CHA",
  CWS: "CHW",
  CLB: "CBJ",
  LAK: "LAK",
  MI: "MIA",
  MON: "MTL",
  NJ: "NJD",
  NYI: "NYI",
  NYR: "NYR",
  PHO: "PHX",
  SFG: "SF",
  UTA: "UTA",
  VEG: "VGK",
  WSH: "WAS"
};

// These aliases only apply within one sport.
const sportTeamAliases = {
  mlb: { CHI: "CHC", LA: "LAD", NO: "NOP", NY: "NYY" },
  nfl: { ARZ: "ARI", JAC: "JAX", LA: "LAR", WSH: "WAS" },
  nba: { NY: "NYK", NO: "NOP", NOR: "NOP", NOH: "NOP", GSW: "GS", SAS: "SA", UTAH: "UTA", CHO: "CHA" },
};

const teamNameAliases = [
  ["white sox", "CHW"], ["tigers", "DET"], ["royals", "KC"], ["rangers", "TEX"],
  ["twins", "MIN"], ["pirates", "PIT"], ["padres", "SD"], ["nationals", "WAS"],
  ["blue jays", "TOR"], ["orioles", "BAL"], ["angels", "LAA"], ["rays", "TB"],
  ["cubs", "CHC"], ["cardinals", "STL"], ["giants", "SF"], ["guardians", "CLE"],
  ["reds", "CIN"], ["diamondbacks", "ARI"], ["yankees", "NYY"], ["athletics", "ATH"],
  ["phillies", "PHI"], ["dodgers", "LAD"], ["brewers", "MIL"], ["rockies", "COL"],
  ["braves", "ATL"], ["red sox", "BOS"], ["mariners", "SEA"], ["mets", "NYM"],
  ["marlins", "MIA"], ["astros", "HOU"],
  ["hawks", "ATL"], ["celtics", "BOS"], ["nets", "BRK"], ["hornets", "CHA"],
  ["bulls", "CHI"], ["cavaliers", "CLE"], ["mavericks", "DAL"], ["nuggets", "DEN"],
  ["pistons", "DET"], ["warriors", "GS"], ["rockets", "HOU"], ["pacers", "IND"],
  ["clippers", "LAC"], ["lakers", "LAL"], ["grizzlies", "MEM"], ["heat", "MIA"],
  ["bucks", "MIL"], ["timberwolves", "MIN"], ["pelicans", "NOP"], ["knicks", "NYK"],
  ["thunder", "OKC"], ["magic", "ORL"], ["76ers", "PHI"], ["sixers", "PHI"],
  ["suns", "PHX"], ["trail blazers", "POR"], ["kings", "SAC"], ["spurs", "SA"],
  ["raptors", "TOR"], ["jazz", "UTA"], ["wizards", "WAS"],
  ["ducks", "ANA"], ["bruins", "BOS"], ["sabres", "BUF"], ["flames", "CGY"],
  ["hurricanes", "CAR"], ["blackhawks", "CHI"], ["avalanche", "COL"],
  ["blue jackets", "CBJ"], ["stars", "DAL"], ["red wings", "DET"], ["oilers", "EDM"],
  ["panthers", "FLA"], ["wild", "MIN"], ["canadiens", "MTL"], ["predators", "NSH"],
  ["devils", "NJD"], ["islanders", "NYI"], ["rangers", "NYR"], ["senators", "OTT"],
  ["flyers", "PHI"], ["penguins", "PIT"], ["sharks", "SJ"], ["kraken", "SEA"],
  ["blues", "STL"], ["lightning", "TB"], ["maple leafs", "TOR"], ["canucks", "VAN"],
  ["golden knights", "VGK"], ["capitals", "WAS"], ["jets", "WPG"]
];

const sportTeamNameAliases = {
  nba: [
    ["hornets", "CHA"], ["nets", "BRK"], ["hawks", "ATL"], ["celtics", "BOS"],
    ["bulls", "CHI"], ["cavaliers", "CLE"], ["mavericks", "DAL"], ["nuggets", "DEN"],
    ["pistons", "DET"], ["warriors", "GS"], ["rockets", "HOU"], ["pacers", "IND"],
    ["clippers", "LAC"], ["lakers", "LAL"], ["grizzlies", "MEM"], ["heat", "MIA"],
    ["bucks", "MIL"], ["timberwolves", "MIN"], ["pelicans", "NOP"], ["knicks", "NYK"],
    ["thunder", "OKC"], ["magic", "ORL"], ["76ers", "PHI"], ["sixers", "PHI"],
    ["suns", "PHX"], ["trail blazers", "POR"], ["blazers", "POR"], ["kings", "SAC"],
    ["spurs", "SA"], ["raptors", "TOR"], ["jazz", "UTA"], ["wizards", "WAS"]
  ],
  nhl: [
    ["ducks", "ANA"], ["bruins", "BOS"], ["sabres", "BUF"], ["flames", "CGY"],
    ["hurricanes", "CAR"], ["blackhawks", "CHI"], ["avalanche", "COL"],
    ["blue jackets", "CBJ"], ["stars", "DAL"], ["red wings", "DET"], ["oilers", "EDM"],
    ["panthers", "FLA"], ["kings", "LAK"], ["wild", "MIN"], ["canadiens", "MTL"],
    ["predators", "NSH"], ["devils", "NJD"], ["islanders", "NYI"], ["rangers", "NYR"],
    ["senators", "OTT"], ["flyers", "PHI"], ["penguins", "PIT"], ["sharks", "SJ"],
    ["kraken", "SEA"], ["blues", "STL"], ["lightning", "TB"], ["maple leafs", "TOR"],
    ["canucks", "VAN"], ["golden knights", "VGK"], ["capitals", "WAS"], ["jets", "WPG"]
  ],
  nfl: [
    ["cardinals", "ARI"], ["falcons", "ATL"], ["ravens", "BAL"], ["bills", "BUF"],
    ["panthers", "CAR"], ["bears", "CHI"], ["bengals", "CIN"], ["browns", "CLE"],
    ["cowboys", "DAL"], ["broncos", "DEN"], ["lions", "DET"], ["packers", "GB"],
    ["texans", "HOU"], ["colts", "IND"], ["jaguars", "JAX"], ["chiefs", "KC"],
    ["raiders", "LV"], ["chargers", "LAC"], ["rams", "LAR"], ["dolphins", "MIA"],
    ["vikings", "MIN"], ["patriots", "NE"], ["saints", "NO"], ["giants", "NYG"],
    ["jets", "NYJ"], ["eagles", "PHI"], ["steelers", "PIT"], ["49ers", "SF"],
    ["niners", "SF"], ["seahawks", "SEA"], ["buccaneers", "TB"], ["bucs", "TB"],
    ["titans", "TEN"], ["commanders", "WAS"]
  ]
};

const nbaTeamNamePatterns = sportTeamNameAliases.nba.map(([name]) => new RegExp(`\\b${name}\\b`));
const sportTeamNamePatterns = Object.fromEntries(
  Object.entries(sportTeamNameAliases).map(([sport, entries]) => [
    sport,
    [...entries]
      .sort((a, b) => b[0].length - a[0].length)
      .map(([name, abbr]) => [new RegExp(`\\b${name}\\b`), abbr])
  ])
);
const teamNamePatterns = [...teamNameAliases]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name, abbr]) => [new RegExp(`\\b${name}\\b`), abbr]);
const CONSENSUS_TIME_TOLERANCE_MS = MATCH_TIME_TOLERANCE_MS;

export async function fetchConsensus({ sport = defaultSport, coversHtml } = {}) {
  const config = sportConfig(sport);
  const settled = await Promise.allSettled(
    config.sources.map((source) =>
      source.id === "covers" && coversHtml !== undefined
        ? fetchSourceFromHtml(source, coversHtml, config)
        : fetchSource(source, config)
    )
  );

  const sourceResults = settled.map((result, index) => {
    if (result.status === "fulfilled") {
      const sr = result.value;
      const minExpectedPicks = sr.minExpectedPicks ?? config.minExpectedPicks ?? 1;
      if (minExpectedPicks > 0 && sr.picks.length < minExpectedPicks && !sr.error) {
        sr.warning = `Expected ≥${minExpectedPicks} picks but got ${sr.picks.length} — parser may be broken`;
        console.warn(`[health] ${sr.name}: ${sr.warning}`);
      }
      return sr;
    }
    return {
      id: config.sources[index].id,
      name: config.sources[index].name,
      url: config.sources[index].url,
      error: result.reason.message,
      picks: []
    };
  });

  const allPicks = sourceResults.flatMap((source) => source.picks);
  // A source that failed or has no selections cannot agree with a pick. Do not
  // count it in the displayed agreement denominator.
  const activeSources = sourceResults.filter((source) => !source.error && source.picks.length > 0);
  const consensus = buildConsensus(allPicks, { totalSources: activeSources.length });

  return {
    sport: config.id,
    sportLabel: config.label,
    generatedAt: new Date().toISOString(),
    sources: sourceResults.map(({ id, name, url, picks, error, warning }) => ({
      id, name, url,
      error: error || null,
      warning: warning || null,
      picks: picks.length
    })),
    picks: allPicks,
    consensus,
    counts: {
      sources: sourceResults.length,
      activeSources: activeSources.length,
      picks: allPicks.length,
      consensus: consensus.length
    }
  };
}

/**
 * Build consensus from a flat list of normalised picks.
 *
 * Confidence scoring:
 *   - Cross-source agreement is the primary signal: +200 per unique source
 *   - Expert count within a source is secondary: +10 per unique expert
 *   - Recency bonus: picks published in the last 4 hours get +50
 *
 * A 2-source/1-expert pick (score 410) always beats a 1-source/5-expert pick (score 250).
 */
export function buildConsensus(picks, { totalSources = sports[defaultSport].sources.length } = {}) {
  const grouped = new Map();
  const buckets = new Map();

  for (const pick of picks) {
    if (!pick.key) continue;

    const bucketInfo = parseConsensusKey(pick.key);
    let targetKey = pick.key;

    if (bucketInfo && Number.isFinite(bucketInfo.timestamp)) {
      const candidates = buckets.get(bucketInfo.baseKey) || [];
      const match = candidates.find(
        (candidate) => Math.abs(candidate.timestamp - bucketInfo.timestamp) <= CONSENSUS_TIME_TOLERANCE_MS
      );
      if (match) {
        targetKey = match.key;
      } else {
        candidates.push({ key: pick.key, timestamp: bucketInfo.timestamp });
        buckets.set(bucketInfo.baseKey, candidates);
      }
    }

    const existing = grouped.get(targetKey) || {
      key: targetKey,
      matchup: pick.matchup,
      startsAt: pick.startsAt,
      market: pick.market,
      selection: pick.selection,
      sourceCount: 0,
      pickCount: 0,
      sources: [],
      experts: [],
      odds: [],
      examples: [],
      _recentCount: 0
    };
    const sourceKey = `${pick.source}:${pick.expert || pick.source}`;

    if (!existing.sources.some((s) => s.id === pick.sourceId)) {
      existing.sources.push({ id: pick.sourceId, name: pick.source });
      existing.sourceCount += 1;
    }
    if (!existing.experts.includes(sourceKey)) {
      existing.experts.push(sourceKey);
      existing.pickCount += 1;
    }
    if (pick.odds && !existing.odds.includes(pick.odds)) {
      existing.odds.push(pick.odds);
    }
    if (isRecent(pick.made)) {
      existing._recentCount += 1;
    }
    existing.examples.push({
      source: pick.source,
      expert: pick.expert,
      odds: pick.odds,
      analysis: pick.analysis
    });
    grouped.set(targetKey, existing);
  }

  return [...grouped.values()]
    .map((pick) => {
      const { _recentCount, ...rest } = pick;
      const confidence =
        pick.sourceCount * 200 +
        pick.pickCount * 10 +
        (_recentCount > 0 ? 50 : 0);
      return { ...rest, agreement: `${pick.sourceCount}/${totalSources}`, confidence };
    })
    .sort((a, b) => b.confidence - a.confidence || b.pickCount - a.pickCount || a.selection.localeCompare(b.selection));
}

function parseConsensusKey(key) {
  const match = `${key}`.match(/^([^|]+)\|(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})\|(.+)$/);
  if (!match) return null;
  const timestamp = Date.parse(`${match[2]}:00Z`);
  if (!Number.isFinite(timestamp)) return null;
  return { baseKey: `${match[1]}|${match[3]}`, timestamp };
}

export function sportConfig(sport = defaultSport) {
  return sports[sport] || sports[defaultSport];
}

function isRecent(made = "") {
  const match = `${made}`.trim().match(/^(?:released\/revised\s+|about\s+)?(?:(\d+)|an?)\s+(minute(?:\(s\)|s)?|hour(?:\(s\)|s)?)\s+ago$/i);
  if (!match) return false;
  const amount = Number(match[1] || 1);
  const isHour = /^hour/i.test(match[2]);
  return isHour ? amount <= 4 : amount <= 240;
}

async function fetchSource(source, config) {
  const html = await fetchHtml(source.url);
  return fetchSourceFromHtml(source, html, config);
}

function fetchSourceFromHtml(source, html, config) {
  const picks = source.parser(html, config).map((pick) => ({
    ...pick,
    sourceId: source.id,
    source: source.name,
    url: source.url
  }));
  return { id: source.id, name: source.name, url: source.url, picks, minExpectedPicks: source.minExpectedPicks };
}

// Covers source parser.

function parseCoversSource(html, config) {
  const data = parseCoversPicks(html, {
    sport: config.id,
    sourceUrl: sports[config.id].sources.find((s) => s.id === "covers")?.url
  });
  return data.picks.map((pick) => normalizePick({
    matchup: pick.matchup,
    startsAt: pick.startsAt,
    market: pick.market,
    selection: pick.selection,
    odds: pick.odds,
    expert: pick.analyst,
    analysis: pick.analysis,
    made: pick.made,
    sport: config.id
  })).filter(Boolean);
}

// Pickswise source parser.
//
// Pickswise has used two page formats:
// - older pages put pick data in a __NEXT_DATA__ JSON script
// - newer pages stream rendered rows through self.__next_f.push(...)
// Try both formats so a site change does not silently remove every pick.

function parsePickswiseSource(html, config) {
  const data = readNextData(html);

  if (!data) {
    const picks = parsePickswiseFlightRows(html, config);
    if (picks.length > 0) {
      console.log(`[pickswise/${config.id}] Found ${picks.length} rendered pick row(s)`);
      return picks;
    }
    if (!pickswiseHasNoPicks(html, config.id)) {
      console.warn(`[pickswise/${config.id}] No __NEXT_DATA__ or rendered pick rows found in HTML`);
    }
    return picks;
  }

  const records = probePickswisePaths(data, config);

  if (records.length === 0) {
    const picks = parsePickswiseFlightRows(html, config);
    if (picks.length > 0) {
      console.log(`[pickswise/${config.id}] Found ${picks.length} rendered pick row(s)`);
      return picks;
    }
    if (!pickswiseHasNoPicks(html, config.id)) {
      // Show the available page data keys so the parser is easier to update.
      const topKeys = Object.keys(data?.props?.pageProps || {}).join(", ") || "(empty)";
      console.warn(`[pickswise/${config.id}] 0 games found. pageProps keys: ${topKeys}`);
    }
    return picks;
  }

  console.log(`[pickswise/${config.id}] Found ${records.length} game(s)`);

  const picks = [];
  for (const game of records) {
    const away = normalizeTeamAbbr(game.awayTeam?.abbreviation, config.id);
    const home = normalizeTeamAbbr(game.homeTeam?.abbreviation, config.id);

    for (const pick of game.basePicks || []) {
      picks.push(normalizePick({
        matchup: `${away} @ ${home}`,
        startsAt: game.startTime || game.startTimeString,
        market: pick.market,
        selection: pick.outcome,
        odds: pick.oddsAmerican,
        expert: "Pickswise",
        analysis: stripHtml(pick.reasoning || ""),
        line: pick.line,
        type: pick.market,
        sport: config.id,
        home, away
      }));
    }
  }

  return picks.filter(Boolean);
}

function parsePickswiseFlightRows(html, config) {
  const flight = readNextFlightPayload(html);
  if (!flight) return [];

  const picks = [];
  const seen = new Set();
  const startsAt = pickswiseStartTimes(html, config.id);
  const rowPattern = /\["\$","tr","[^"\\]+",\{[\s\S]*?"children":"([A-Z]{2,4})\s+vs\s+([A-Z]{2,4})"[\s\S]*?\]\]\}\],\["\$","td",null,\{"className":"px-4 py-3","children":\["\$","p",null,\{"className":"text-body-bold text-primary-blue-dark","children":"([^"\\]+)"\}\]\}\][\s\S]*?"children":"([+-]?\d+|—)"/g;

  let match;
  while ((match = rowPattern.exec(flight)) !== null) {
    const [, first, second, selection, odds] = match;
    const [away, home] = [first, second];
    const key = `${away}|${home}|${selection}|${odds}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const pick = normalizePick({
      matchup: `${away} @ ${home}`,
      away,
      home,
      startsAt: startsAt.get(`${normalizeTeamAbbr(away, config.id)} @ ${normalizeTeamAbbr(home, config.id)}`) || "",
      market: pickswiseMarketFromSelection(selection),
      selection,
      odds: odds === "—" ? "" : odds,
      expert: "Pickswise",
      analysis: selection,
      sport: config.id
    });
    if (pick) picks.push(pick);
  }

  return picks;
}

function pickswiseStartTimes(html, sport) {
  const result = new Map();
  const scripts = html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi);
  for (const match of scripts) {
    try {
      const event = JSON.parse(decodeEntities(match[1]));
      if (event?.["@type"] !== "SportsEvent" || !event.startDate) continue;
      const away = teamFromEventLabel(event.awayTeam?.name, sport);
      const home = teamFromEventLabel(event.homeTeam?.name, sport);
      if (away && home) result.set(`${away} @ ${home}`, event.startDate);
    } catch {
      // Ignore other structured-data blocks.
    }
  }
  return result;
}

function pickswiseMarketFromSelection(selection = "") {
  const clean = cleanText(selection);
  const prefix = clean.match(/^([A-Za-z ]+)\s+-\s+/)?.[1];
  if (prefix) return prefix;
  if (/\b[+-]\d+(?:\.\d+)?\b/.test(clean)) return "Spread";
  return clean;
}

function pickswiseHasNoPicks(html, sport) {
  const label = sportConfig(sport).label;
  const collegeLabel = sport === "ncaaf"
    ? "|NCAA(?: Men's)? Football"
    : sport === "ncaab"
      ? "|NCAA(?: Men's)? Basketball"
      : "";
  const noPicksPattern = new RegExp(`no\\s+(?:${label}${collegeLabel}|National \\w+(?: \\w+)*)\\s+(?:Picks|Best Bets)`, "i");
  return noPicksPattern.test(`${stripHtml(html)} ${readNextFlightPayload(html)}`);
}

function readNextFlightPayload(html) {
  const chunks = [];
  const pattern = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)<\/script>/g;
  let match;

  while ((match = pattern.exec(html)) !== null) {
    try {
      chunks.push(JSON.parse(`"${match[1]}"`));
    } catch {
      // Keep reading; another streamed chunk may still contain pick rows.
    }
  }

  return chunks.join("");
}

/**
 * Try known __NEXT_DATA__ paths for Pickswise pick data.
 * Returns the first non-empty array of game records found, or [].
 */
function probePickswisePaths(data, config) {
  const sport = config.id;
  const path = config.pickswisePath || `/${sport}/picks/`;
  const pp = data?.props?.pageProps;

  // Each candidate is either an array of picks or an object keyed by page path.
  const candidates = [
    pp?.initialState?.sportPredictionsPicks,
    pp?.picks,
    pp?.data?.picks,
    pp?.predictions,
    pp?.pageData?.picks,
    pp?.[sport]?.picks,
    pp?.initialData?.picks,
    pp?.serverState?.picks,
    pp?.dehydratedState?.queries?.[0]?.state?.data?.picks
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;

    // Some page data is keyed by URL path, such as /mlb/picks/.
    if (typeof candidate === "object" && !Array.isArray(candidate)) {
      const records =
        candidate[path] ||
        candidate[path.slice(0, -1)] ||
        Object.entries(candidate).find(([key]) => key.includes(`/${sport}/`))?.[1];
      if (Array.isArray(records) && records.length > 0) return records;
    }

    // Other page data is already an array of games.
    if (Array.isArray(candidate) && candidate.length > 0) return candidate;
  }

  return [];
}

// Action Network source parser.

function parseActionSource(html, config) {
  const data = readNextData(html);
  const profiles = data?.props?.pageProps?.initialExpertsResponse?.response?.profiles || [];
  const picks = [];

  for (const profile of profiles) {
    for (const pick of profile.picks || []) {
      const teams = pick.game?.teams || [];
      const away = normalizeTeamAbbr(teams.find((t) => t.id === pick.game?.away_team_id)?.abbr, config.id);
      const home = normalizeTeamAbbr(teams.find((t) => t.id === pick.game?.home_team_id)?.abbr, config.id);
      picks.push(normalizePick({
        matchup: `${away} @ ${home}`,
        startsAt: pick.starts_at || pick.game?.start_time,
        market: pick.type,
        selection: pick.play,
        odds: formatAmericanOdds(pick.odds),
        expert: profile.name?.trim() || "Action expert",
        analysis: pick.meta?.note || "",
        line: pick.value,
        type: pick.type,
        sport: config.id,
        home, away
      }));
    }
  }

  return picks.filter(Boolean);
}

// BettingPros' supplied landing page is intentionally kept as the source URL.
// Its public content is editorial and changes shape frequently; only accept
// explicitly labelled pick cards so headlines and promotion copy never become
// false consensus selections.
function parseBettingProsSource(html, config) {
  const picks = [];
  const cardPattern = /<[^>]+data-(?:bet|pick)-matchup=["']([^"']+)["'][^>]*data-(?:bet|pick)-selection=["']([^"']+)["'][^>]*>([\s\S]*?)<\/[^>]+>/gi;
  let match;

  while ((match = cardPattern.exec(html)) !== null) {
    const [, matchup, selection, content] = match;
    const pick = normalizePick({
      matchup: cleanText(matchup),
      market: cleanText(content),
      selection: cleanText(selection),
      odds: extractOddsFromText(content),
      expert: "BettingPros",
      analysis: stripHtml(content),
      sport: config.id
    });
    if (pick) picks.push(pick);
  }

  return picks;
}

// WagerTalk renders each free selection as a self-contained pro card.  The
// event label gives us both the matchup and market, while the play label holds
// the actual side/total and odds.
function parseWagerTalkSource(html, config) {
  const picks = [];
  const cards = html.match(/<div class="pro-card\b[\s\S]*?(?=<div class="pro-card\b|<\/main>)/gi) || [];

  for (const card of cards) {
    const expert = cleanText(card.match(/<h2[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] || "WagerTalk expert");
    const event = cleanText(card.match(/class="content-event"[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
    const startsAt = cleanText(card.match(/class="content-date"[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
    const selection = cleanText(card.match(/class="content-play"[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
    const analysis = stripHtml(card.match(/class="article-short-desc"[^>]*>([\s\S]*?)<\/p>\s*<p class="r-date"/i)?.[1] || "");
    const made = cleanText(card.match(/class="r-date"[^>]*>([\s\S]*?)<\/p>/i)?.[1]);
    const matchup = matchupFromEvent(event, config.id);

    if (!matchup || !selection) continue;
    const pick = normalizePick({
      matchup,
      startsAt,
      market: event.split(":").slice(1).join(":").trim(),
      selection,
      odds: extractOddsFromText(selection),
      expert,
      analysis,
      made,
      sport: config.id
    });
    if (pick) picks.push(pick);
  }

  return picks;
}

// Boyd's uses a daily listing shared by several sports. Prefer the current
// card layout (<article class="bbb-card bbb-row"> / featured bbb-pickcard),
// and keep the legacy table fallback so older fixtures still parse cleanly.
function parseBoydsBetsSource(html, config) {
  const cardPicks = parseBoydsBetsCards(html, config);
  if (cardPicks.length > 0) return cardPicks;

  const sportLabels = {
    mlb: ["MLB"],
    nfl: ["NFL"],
    nhl: ["NHL"],
    nba: ["NBA"],
    ncaaf: ["NCAA-F", "NCAAF", "College Football"],
    ncaab: ["NCAA-B", "NCAAB", "College Basketball"]
  }[config.id] || [];
  const picks = [];
  const rows = html.match(/<tr\b[\s\S]*?<\/tr>/gi) || [];

  for (const row of rows) {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((match) => stripHtml(match[1]));
    const sportIndex = cells.findIndex((cell) => sportLabels.includes(cell));
    if (sportIndex < 1 || !cells[sportIndex + 1]) continue;

    const expert = cells[sportIndex - 1];
    const selection = normalizeFractions(cells[sportIndex + 1]);
    const analysisLink = row.match(/analysis(\d+)/i)?.[1];
    const hiddenAnalysis = analysisLink
      ? html.match(new RegExp(`<tr\\b[^>]*id=["']analysis${analysisLink}["'][^>]*>([\\s\\S]*?)<\\/tr>`, "i"))?.[1] || ""
      : "";
    const analysis = cleanText(`${cells.slice(sportIndex + 2).join(" ")} ${stripHtml(hiddenAnalysis)}`);
    const matchup = matchupFromText(`${selection} ${analysis}`, config.id);
    if (!matchup) continue;

    const pick = normalizePick({
      matchup,
      market: marketFromSelection(selection),
      selection,
      odds: extractOddsFromText(selection),
      expert,
      analysis,
      sport: config.id
    });
    if (pick) picks.push(pick);
  }

  return picks;
}

function parseBoydsBetsCards(html, config) {
  const leagueCodes = {
    mlb: ["MLB"],
    nfl: ["NFL"],
    nhl: ["NHL"],
    nba: ["NBA"],
    ncaaf: ["CFB", "NCAAF", "NCAA-F", "COLLEGE FOOTBALL"],
    ncaab: ["CBB", "NCAAB", "NCAA-B", "COLLEGE BASKETBALL"]
  }[config.id] || [];
  if (!leagueCodes.length) return [];

  const picks = [];
  const cards = html.match(/<article\b[^>]*class="[^"]*bbb-card\b[^"]*"[^>]*>[\s\S]*?<\/article>/gi) || [];

  for (const card of cards) {
    const isFeatured = /\bbbb-pickcard\b/i.test(card);
    const dataLeague = card.match(/\bdata-league="([^"]+)"/i)?.[1]?.toUpperCase() || "";
    const kickText = cleanText(stripHtml(card.match(/class="[^"]*\bbbb-kick\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1] || ""));
    const leagueMatched = dataLeague
      ? leagueCodes.includes(dataLeague)
      : leagueCodes.some((code) => kickText.toUpperCase().includes(code));
    if (!leagueMatched) continue;

    const startsAt = card.match(/\bdata-at="([^"]+)"/i)?.[1] || "";
    const expert = isFeatured
      ? (kickText.match(/^([A-Za-z]+)'s\s+free\s+pick/i)?.[1] || "Boyd's Bets")
      : cleanText(stripHtml(card.match(/class="[^"]*\bbbb-who\b[^"]*"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] || "Boyd's Bets"));
    const gameLabel = isFeatured
      ? cleanText(stripHtml(card.match(/class="[^"]*\bbbb-game\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1] || ""))
      : cleanText(kickText.split("·").pop() || "");
    const rawSelection = card.match(
      isFeatured
        ? /class="[^"]*\bbbb-bigpick\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i
        : /class="[^"]*\bbbb-pick\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i
    )?.[1] || "";
    const selection = normalizeFractions(stripHtml(rawSelection));
    const analysis = normalizeFractions(stripHtml(card.match(/class="[^"]*\bbbb-writeup\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || ""));
    const matchup = matchupFromText(gameLabel || `${selection} ${analysis}`, config.id);
    if (!matchup || !selection) continue;

    const pick = normalizePick({
      matchup,
      startsAt,
      market: marketFromSelection(selection),
      selection,
      odds: extractOddsFromText(selection),
      expert,
      analysis,
      sport: config.id
    });
    if (pick) picks.push(pick);
  }

  return picks;
}

function normalizeFractions(value = "") {
  return `${value}`
    .replace(/¼/g, ".25")
    .replace(/½/g, ".5")
    .replace(/¾/g, ".75");
}

function matchupFromEvent(event, sport) {
  const eventWithoutRotationNumbers = cleanText(event).replace(/\(\d+\)\s*/g, "");
  const match = eventWithoutRotationNumbers.match(/^(.+?)\s+(?:at|@)\s+(.+?)(?::|$)/i);
  if (!match) return "";
  const away = teamFromEventLabel(match[1], sport);
  const home = teamFromEventLabel(match[2], sport);
  return away && home ? `${away} @ ${home}` : "";
}

function teamFromEventLabel(label, sport) {
  const namedTeam = teamFromName(label, sport);
  if (namedTeam) return namedTeam;
  const abbreviation = cleanText(label).match(/^[A-Z]{2,4}$/)?.[0] || "";
  return abbreviation ? normalizeTeamAbbr(abbreviation, sport) : "";
}

function matchupFromText(text, sport) {
  const match = cleanText(text).match(/(.{2,60}?)\s+(?:at|@|vs\.?|\/)\s+(.{2,60}?)(?=[,.!;:]|\b(?:over|under|pick|play|for|on)\b|$)/i);
  if (!match) return "";
  const away = teamFromName(match[1], sport);
  const home = teamFromName(match[2], sport);
  return away && home ? `${away} @ ${home}` : "";
}

function marketFromSelection(selection) {
  if (/\b(?:over|under)\s*\d/i.test(selection)) return "Total";
  // A spread normally has both its point line and American odds, whereas a
  // moneyline has only the odds (for example, "Yankees -125").
  if (/(?:^|\s)[+-]\d{1,2}(?:\.\d+)?\s+[+-]\d{3,4}\b/.test(selection)) return "Spread";
  return "Moneyline";
}

// The Lines source parser.
//
// The Lines publishes picks as article links on a sport picks page.
// We parse the article titles because they usually contain the matchup,
// market, selection, and odds.
//
// This is fragile by nature. If their article titles change, the health
// warning should make that visible during builds.

function parseTheLinesSource(html, config) {
  const picks = [];

  // First try normal WordPress title markup, tolerating unquoted href attributes.
  const articlePattern = /<(?:h2|h3)[^>]*(?:class="[^"]*(?:entry-title|post-title)[^"]*")?[^>]*>[\s\S]*?<a[^>]+href=(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi;
  const fallbackPattern = /<a[^>]+href=(?:"(https:\/\/www\.thelines\.com\/(?:picks\/[a-z]+|[a-z]+\/picks)\/[^"]+)"|'(https:\/\/www\.thelines\.com\/(?:picks\/[a-z]+|[a-z]+\/picks)\/[^']+)'|(\/(?:picks\/[a-z]+|[a-z]+\/picks)\/[^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi;

  const articles = [];
  let match;

  while ((match = articlePattern.exec(html)) !== null) {
    const href = match[1] || match[2] || match[3];
    const title = cleanText(match[4].replace(/<[^>]+>/g, " "));
    if (href && title && isRecentTheLinesArticle(title, href, config.id)) {
      articles.push({ href, title });
    }
  }

  // If title markup changes, scan every link that looks like a pick article.
  if (articles.length === 0) {
    while ((match = fallbackPattern.exec(html)) !== null) {
      const href = match[1] || match[2] || match[3];
      const title = cleanText(match[4].replace(/<[^>]+>/g, " "));
      if (href && title && isRecentTheLinesArticle(title, href, config.id)) {
        articles.push({ href, title });
      }
    }
  }

  // Extract pick data from article titles on the index page.
  // TheLines titles follow patterns like:
  //   "NYY vs BOS Picks and Predictions: Yankees Moneyline -130"
  // This avoids fetching every article during each build.
  for (const article of articles.slice(0, 10)) {
    const pick = extractTheLinesPickFromTitle(article.title, config.id);
    if (pick) picks.push(pick);
  }

  if (picks.length === 0 && articles.length === 0) {
    // Print a short sample so parser failures are easier to debug.
    const sample = html.slice(0, 2000).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 500);
    console.warn(`[thelines/${config.id}] No articles found. HTML sample: ${sample}`);
  } else {
    console.log(`[thelines/${config.id}] Found ${articles.length} article(s), extracted ${picks.length} pick(s)`);
  }

  return picks;
}

/**
 * Return true when the article looks like a current pick for this sport.
 */
function isRecentTheLinesArticle(title, href, sport) {
  const lower = title.toLowerCase();
  const hrefLower = href.toLowerCase();

  // Prefer the correct sport's picks page.
  if (!hrefLower.includes(`/picks/${sport}/`) && !hrefLower.includes(`/${sport}/picks/`)) {
    // Also accept generic pick URLs when the title names the sport.
    if (!hrefLower.includes("/picks/")) return false;
    const sportKeywords = {
      mlb: ["mlb", "baseball"],
      nfl: ["nfl", "football"],
      nba: ["nba", "basketball"],
      nhl: ["nhl", "hockey"],
      ncaaf: ["ncaaf", "college football", "cfb"],
      ncaab: ["ncaab", "college basketball", "cbb"]
    };
    if (!sportKeywords[sport]?.some((kw) => lower.includes(kw))) return false;
  }

  // Skip pages that are not daily picks.
  if (/futures|odds|review|promo|bonus|code/i.test(title)) return false;

  return true;
}

/**
 * Extract a normalized pick from a The Lines article title.
 *
 * Supported title patterns:
 *   "TOR vs BOS Pick: Over 6.5 (-115) | MLB Best Bet"
 *   "Spurs vs Knicks Game 4 Predictions: SA -3.5 Best Bet"
 *   "CAR vs VGK Picks and Predictions: Pavel Dorofeyev Anytime Goal"
 *   "MLB Best Bets Today: Under 8 Brewers vs Athletics"
 */
function extractTheLinesPickFromTitle(title, sport) {
  // First look for team abbreviations.
  const abbrPairPattern = /\b([A-Z]{2,4})\s+(?:vs?\.?|@)\s+([A-Z]{2,4})\b/;
  const abbrMatch = title.match(abbrPairPattern);

  let away = "", home = "";
  if (abbrMatch) {
    away = normalizeTeamAbbr(abbrMatch[1], sport);
    home = normalizeTeamAbbr(abbrMatch[2], sport);
  } else {
    // If abbreviations are missing, try full team names.
    const namePairPattern = /\b(\w[\w\s]+?)\s+(?:vs?\.?|@)\s+(\w[\w\s]+?)\b(?:\s+(?:Picks?|Predictions?|Best Bet))/i;
    const nameMatch = title.match(namePairPattern);
    if (nameMatch) {
      away = teamFromName(nameMatch[1], sport) || nameMatch[1].trim().toUpperCase().slice(0, 3);
      home = teamFromName(nameMatch[2], sport) || nameMatch[2].trim().toUpperCase().slice(0, 3);
    }
  }

  if (!away || !home) return null;
  const matchup = `${away} @ ${home}`;

  // The pick usually appears after the first colon.
  const colonIdx = title.indexOf(":");
  const pickText = colonIdx >= 0 ? title.slice(colonIdx + 1).trim() : title;

  // Infer the market from the pick text.
  const market = normalizeMarket("", pickText, "", sport);

  // Build the shared pick shape used by consensus.
  const normalized = normalizePick({
    matchup,
    startsAt: "",
    market,
    selection: pickText.replace(/\s*\|.*$/, "").trim(),
    odds: extractOddsFromText(pickText),
    expert: "The Lines",
    analysis: title,
    made: "",
    sport
  });

  return normalized;
}

/** Pull an American odds value from text, such as "(-115)" or "+130". */
function extractOddsFromText(text) {
  const match = text.match(/\(([+-]\d+)\)|([+-]\d{3,4})\b/);
  return match ? (match[1] || match[2]) : "";
}

// Shared normalization helpers.

export function normalizePick(raw) {
  const sport = raw.sport || "";
  const matchup = normalizeMatchup(raw.matchup, raw.away, raw.home, sport);
  const [away, home] = matchup.split(" @ ");
  const market = normalizeMarket(raw.market, raw.selection, raw.type, sport);
  const normalized = normalizeSelection({ ...raw, market, away, home });

  if (!away || !home || !market || !normalized) return null;

  const eventKey = canonicalEventKey(matchup, raw.startsAt);

  return {
    matchup,
    startsAt: raw.startsAt || "",
    eventKey,
    market,
    selection: normalized.label,
    odds: normalizeOdds(raw.odds),
    expert: raw.expert || "",
    analysis: raw.analysis || "",
    made: raw.made || "",
    key: `${eventKey}|${market}|${normalized.key}`
  };
}

/**
 * Match sources by the event they describe, not only by the team pairing.
 * This prevents two games in a doubleheader from becoming one consensus card.
 * Sources without a usable start time intentionally do not join a timed game:
 * a missed agreement is safer than assigning a pick to the wrong game.
 */
function canonicalEventKey(matchup, startsAt) {
  const timestamp = startTimeMillis(startsAt);
  if (!Number.isFinite(timestamp)) return matchup;
  return `${matchup}|${new Date(timestamp).toISOString().slice(0, 16)}`;
}

function normalizeMarket(market = "", selection = "", type = "", sport = "") {
  const value = `${market} ${selection} ${type}`.toLowerCase();
  const selectionText = cleanText(selection);
  if (/\bparlay\b/.test(value)) return "Parlay";
  if (/\bmoney\s*line\b|\bmoney\b|\bml_|\b3-way\b/.test(value)) return "Moneyline";
  if (/\b(?:f5|first\s*5(?:\s+innings?)?)\s*[+-]\d/.test(value)) return "Spread";
  if (/\b(?:run line|spread|puck line)\b/.test(value)) return "Spread";
  if (isPlayerProp(market, selection, type, sport)) return "Player Props";
  if (/^total$/i.test(cleanText(market))) return "Total";
  if (/\b(?:prop|custom)\b/.test(value) ||
      /\btotal (?:points|rebounds|assists|threes|steals|blocks|turnovers|bases|hits|strikeouts|saves)\b|\bpoints scored\b/i.test(value) ||
      /\b(?:to hit|hits|rbi|home runs|earned runs|strikeouts|ks|points|rebounds|assists|goals|shots|saves|anytime goal)\b/i.test(value)) {
    return "Prop";
  }
  if (/\b(?:total|over|under)\b/.test(value)) return "Total";
  // Match bare point spreads such as "New York Giants +6.5" or "DET -3".
  // Restrict to 1–2 digit lines so American odds like "-115" stay out.
  if (/(?:^|\s)[+-]\d{1,2}(?:\.\d+)?(?=\s|$|\(|[,;:])/.test(selectionText)) return "Spread";
  return cleanText(market) || "Other";
}

/**
 * Keep player markets distinct from game props. Source sites do not use one
 * consistent name for these markets, so use the market label first and fall
 * back to a player-name/stat combination in the pick text.
 */
function isPlayerProp(market = "", selection = "", type = "", sport = "") {
  if (!/^(?:mlb|nfl|nhl|nba)$/.test(sport) || /game\s+prop/i.test(market)) return false;

  const marketText = cleanText(`${market} ${type}`).toLowerCase();
  const selectionText = cleanText(selection);
  const lowerSelection = selectionText.toLowerCase();
  const isTeamOrPeriodTotal = /\b(?:team total|game total|first half|second half|1st half|2nd half|first period|second period|third period|first quarter)\b/i.test(`${marketText} ${lowerSelection}`);
  const teamPatterns = sportTeamNamePatterns[sport] || nbaTeamNamePatterns;
  const mentionsTeamName = sport === "nba" || sport === "nhl" || sport === "nfl"
    ? teamPatterns.some(([pattern]) => pattern.test(lowerSelection))
    : false;
  if (isTeamOrPeriodTotal || mentionsTeamName) return false;

  const playerStat = sport === "mlb"
    ? /\b(?:home runs?|hits?(?: allowed)?|total bases|runs(?: scored)?|runs batted in|rbi|stolen bases?|pitcher strikeouts?|strikeouts?|outs recorded|earned runs? allowed|walks(?: allowed)?|singles|doubles|triples)\b/i
    : sport === "nfl"
      ? /\b(?:pass(?:ing)?\s+(?:yds|yards|tds?|touchdowns?|att|attempts?|comp|completions?)|rush(?:ing)?\s+(?:yds|yards|tds?|touchdowns?|att|attempts?)|rec(?:eiving)?\s+(?:yds|yards|tds?|touchdowns?)|recs?|receptions?|pass\s*\+\s*rush|rush\s*\+\s*rec|tackles?(?:\s*\+\s*ast)?|sacks?|anytime\s+(?:td|touchdown)(?:\s+scorer)?|(?:first|last)\s+(?:td|touchdown)(?:\s+scorer)?|interceptions?(?:\s+thrown)?|longest\s+(?:pass|rush|reception)|kicking\s+points)\b/i
      : sport === "nba"
        ? /\b(?:pts|points?|total points|rebs?|rebounds?|total rebounds|ast|assists?|total assists|threes?|three-pointers?|3-pointers?|3pm|3ptm?|stl|steals?|blk|blocks?|tov|turnovers?|pts\s*\+\s*rebs?\s*\+\s*ast|pra|double[- ]double|triple[- ]double)\b/i
        : /\b(?:goals?|ast|assists?|pts|points?|sog|shots?(?: on goal)?|saves?|power play points?|blocked shots?|hits?|faceoffs? won|penalty minutes|pim)\b/i;

  if (playerStat.test(marketText)) return true;
  const hasPlayerName = (text) =>
    /\b(?:[A-Z][a-zA-Z'-]+|[A-Z]{2})\s+[A-Z][a-zA-Z'-]+\b/.test(text) ||
    /\b[A-Z]\.\s?[A-Z][a-zA-Z'-]+\b/.test(text);
  const nameText = selectionText.replace(/\b(?:total|team|scored|over|under|pts|points?|rebs?|rebounds?|ast|assists?|goals?|shots?|saves?|threes?|steals?|blocks?|turnovers?|passing|rushing|receiving|yards|touchdowns?|first|second|third|fourth|half|quarter|period|inning)\b/gi, " ");
  return playerStat.test(selectionText) && hasPlayerName(nameText);
}

function normalizeSelection(raw) {
  const selection = cleanText(raw.selection);

  if (raw.market === "Moneyline") {
    const side = sideFromSelection(selection, raw.type, raw.away, raw.home, raw.sport);
    if (!side) return null;
    if (side === "DRAW") return { key: side, label: "Draw Moneyline" };
    return { key: side, label: `${side} Moneyline` };
  }

  if (raw.market === "Spread") {
    const side = sideFromSelection(selection, raw.type, raw.away, raw.home, raw.sport);
    const spreadMatch = selection.match(/(?:^|\s)([+-]\d{1,2}(?:\.\d+)?)(?=\s|$|\(|[,;:])/);
    const line = signedLine(spreadMatch?.[1] || raw.line || selection.match(/([+-]\d+(?:\.\d+)?)/)?.[1]);
    if (!side || !line) return null;
    return { key: `${side} ${line}`, label: `${side} ${line}` };
  }

  if (raw.market === "Total") {
    const direction = /\b(?:under|u)(?=\s*\d)/i.test(selection)
      ? "Under"
      : /\b(?:over|o)(?=\s*\d)/i.test(selection) ? "Over" : "";
    const line = lineNumber(selection.match(/\b(?:over|under|[ou])\s*(\d+(?:\.\d+)?)/i)?.[1] || raw.line);
    if (!direction || !line) return null;
    return { key: `${direction} ${line}`, label: `${direction} ${line}` };
  }

  if (raw.market === "Prop") {
    const label = stripTrailingOdds(selection);
    return { key: label.toLowerCase(), label };
  }

  if (raw.market === "Player Props") {
    const label = canonicalizePlayerProp(stripTrailingOdds(selection));
    return { key: label.toLowerCase(), label };
  }

  const label = cleanSelectionLabel(stripTrailingOdds(selection));
  return { key: label.toLowerCase(), label };
}

function sideFromSelection(selection, type = "", away, home, sport = "") {
  const typeValue = `${type}`.toLowerCase();
  if (typeValue.includes("home")) return home;
  if (typeValue.includes("away")) return away;
  if (/\bdraw\b/i.test(selection)) return "DRAW";
  for (const match of selection.matchAll(/\b([A-Z]{2,4})\b/g)) {
    const normalized = normalizeTeamAbbr(match[1], sport);
    if ([away, home].includes(normalized)) return normalized;
  }
  const fromName = teamFromName(selection, sport);
  return fromName ? normalizeTeamAbbr(fromName, sport) : "";
}

function normalizeMatchup(matchup = "", away, home, sport = "") {
  if (away && home) {
    return `${normalizeTeamAbbr(away, sport)} @ ${normalizeTeamAbbr(home, sport)}`;
  }
  const match = matchup.match(/([A-Z]{2,4})\s+@\s+([A-Z]{2,4})/);
  if (!match) return "";
  return `${normalizeTeamAbbr(match[1], sport)} @ ${normalizeTeamAbbr(match[2], sport)}`;
}

function normalizeTeamAbbr(value = "", sport = "") {
  const upper = `${value}`.toUpperCase().replace(/[^A-Z]/g, "");
  const base = teamAliases[upper] || upper;
  return (sport && sportTeamAliases[sport]?.[base]) || base;
}

function teamFromName(value = "", sport = "") {
  const lower = value.toLowerCase();
  const sportFound = sportTeamNamePatterns[sport]?.find(([pattern]) => pattern.test(lower));
  if (sportFound) return sportFound[1];
  if (sport === "ncaaf" || sport === "ncaab") return "";
  const found = teamNamePatterns.find(([pattern]) => pattern.test(lower));
  return found ? found[1] : "";
}

function cleanText(value = "") {
  return decodeEntities(`${value}`).replace(/\s+/g, " ").trim();
}

function stripTrailingOdds(value = "") {
  return value
    .replace(/\s*\(live\)\s*$/i, "")
    .replace(/\s*\([+-]?\d+\)\s*$/, "")
    .replace(/\s*[+-]\d+\s*$/, "")
    .trim();
}

function canonicalizePlayerProp(value = "") {
  return cleanSelectionLabel(value)
    .replace(/\b([ou])(\d+(?:\.\d+)?)\b/gi, (_, dir, num) => `${dir.toLowerCase() === "o" ? "Over" : "Under"} ${num}`)
    .replace(/\banytime td scorer yes\b/gi, "Anytime Touchdown")
    .replace(/\banytime td scorer\b/gi, "Anytime Touchdown")
    .replace(/\banytime td\b/gi, "Anytime Touchdown")
    .replace(/\bscore a touchdown\s*\(yes(?::\s*[+-]?\d+)?\)/gi, "Anytime Touchdown")
    .replace(/\bpass(?:ing)?\s+yds\b/gi, "Passing Yards")
    .replace(/\brush(?:ing)?\s+yds\b/gi, "Rushing Yards")
    .replace(/\brec(?:eiving)?\s+yds\b/gi, "Receiving Yards")
    .replace(/\bpass(?:ing)?\s+tds?\b/gi, "Passing Touchdowns")
    .replace(/\brush(?:ing)?\s+tds?\b/gi, "Rushing Touchdowns")
    .replace(/\brec(?:eiving)?\s+tds?\b/gi, "Receiving Touchdowns")
    .replace(/\bpass(?:ing)?\s+comp\b/gi, "Passing Completions")
    .replace(/\brecs\b/gi, "Receptions")
    .replace(/\bpts\s*\+\s*rebs?\s*\+\s*ast\b/gi, "PRA")
    .replace(/\bpts\b/gi, "Points")
    .replace(/\brebs?\b/gi, "Rebounds")
    .replace(/\bast\b/gi, "Assists")
    .replace(/\bsog\b/gi, "Shots on Goal")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanSelectionLabel(value = "") {
  return [
    "Points Scored",
    "Total Rebounds",
    "Total Assists",
    "Total Points",
    "Total Threes",
    "Total Steals",
    "Total Blocks",
    "Receptions Made",
    "Rushing Yards",
    "Receiving Yards",
    "Passing Yards"
  ].reduce((text, phrase) => {
    const repeated = new RegExp(`\\b${phrase}\\s+${phrase}\\b`, "gi");
    return text.replace(repeated, phrase);
  }, value);
}

function stripHtml(value = "") {
  return cleanText(value.replace(/<[^>]+>/g, " "));
}

function normalizeOdds(value) {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") return formatAmericanOdds(value);
  return cleanText(value);
}

function formatAmericanOdds(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return number > 0 ? `+${number}` : `${number}`;
}

function lineNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number}` : "";
}

function signedLine(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return number > 0 ? `+${number}` : `${number}`;
}

function readNextData(html) {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) return null;
  try {
    return JSON.parse(decodeEntities(match[1]));
  } catch {
    return null;
  }
}
