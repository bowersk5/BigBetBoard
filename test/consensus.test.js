import test from "node:test";
import assert from "node:assert/strict";
import { buildConsensus, normalizePick, sports } from "../src/consensus.js";

// MLB is inactive, but keep fixture coverage for its source-specific markup.
const inactiveMlbConfig = { id: "mlb" };

test("groups normalized picks by matchup, market, and selection", () => {
  const consensus = buildConsensus([
    {
      key: "DET @ CHW|Moneyline|CHW",
      matchup: "DET @ CHW",
      market: "Moneyline",
      selection: "CHW Moneyline",
      sourceId: "covers",
      source: "Covers",
      expert: "Analyst One"
    },
    {
      key: "DET @ CHW|Moneyline|CHW",
      matchup: "DET @ CHW",
      market: "Moneyline",
      selection: "CHW Moneyline",
      sourceId: "pickswise",
      source: "Pickswise",
      expert: "Pickswise"
    },
    {
      key: "DET @ CHW|Total|Under 8",
      matchup: "DET @ CHW",
      market: "Total",
      selection: "Under 8",
      sourceId: "action",
      source: "Action Network",
      expert: "Analyst Two"
    }
  ]);

  assert.equal(consensus[0].selection, "CHW Moneyline");
  assert.equal(consensus[0].sourceCount, 2);
  assert.equal(consensus[0].pickCount, 2);
  assert.equal(consensus[1].sourceCount, 1);
});

test("keeps doubleheader games separate while grouping equivalent start times", (t) => {
  // The "Aug 29" fixtures below have no year, so startTimeMillis() infers one
  // from the current clock. Freeze "now" to a date near Aug 29, 2026 so the
  // inferred year always matches the explicit 2026 ISO fixture, regardless of
  // what day this suite actually runs on.
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-08-29T12:00:00Z") });

  const earlyCovers = normalizePick({
    matchup: "BOS @ NYY",
    startsAt: "Sat, Aug 29 • 1:05 PM ET",
    market: "Moneyline",
    selection: "New York Yankees",
    sport: "mlb"
  });
  const earlyPickswise = normalizePick({
    matchup: "BOS @ NYY",
    startsAt: "2026-08-29T17:05:00Z",
    market: "Moneyline",
    selection: "NYY",
    sport: "mlb"
  });
  const lateCovers = normalizePick({
    matchup: "BOS @ NYY",
    startsAt: "Sat, Aug 29 • 7:15 PM ET",
    market: "Moneyline",
    selection: "New York Yankees",
    sport: "mlb"
  });

  const consensus = buildConsensus([
    { ...earlyCovers, sourceId: "covers", source: "Covers", expert: "A" },
    { ...earlyPickswise, sourceId: "pickswise", source: "Pickswise", expert: "Pickswise" },
    { ...lateCovers, sourceId: "covers", source: "Covers", expert: "B" }
  ], { totalSources: 2 });

  assert.equal(consensus.length, 2);
  assert.equal(consensus[0].sourceCount, 2);
  assert.equal(consensus[0].agreement, "2/2");
  assert.equal(consensus[1].sourceCount, 1);
});

test("uses active-source count for the agreement denominator", () => {
  const consensus = buildConsensus([{
    key: "DET @ CHW|2026-08-30T18:10|Moneyline|CHW",
    matchup: "DET @ CHW",
    market: "Moneyline",
    selection: "CHW Moneyline",
    sourceId: "covers",
    source: "Covers",
    expert: "Analyst"
  }], { totalSources: 3 });

  assert.equal(consensus[0].agreement, "1/3");
});

test("keeps Covers parlay cards as consensus picks", () => {
  const pick = normalizePick({
    matchup: "NY @ SA",
    market: "Moneyline",
    selection: "3 LEG PARLAY SA Moneyline Victor Wembanyama o28.5 Points Scored Points Scored Victor Wembanyama o11.5 Total Rebounds Total Rebounds +400",
    expert: "Jason Logan",
    made: "19 hours ago",
    sport: "mlb"
  });

  assert.ok(pick);
  assert.equal(pick.market, "Parlay");
  assert.equal(
    pick.selection,
    "3 LEG PARLAY SA Moneyline Victor Wembanyama o28.5 Points Scored Victor Wembanyama o11.5 Total Rebounds"
  );
});

test("uses NFL-specific team names when normalizing football picks", () => {
  const pick = normalizePick({
    matchup: "NYJ @ BUF",
    market: "Point Spread",
    selection: "New York Jets +2.5",
    sport: "nfl"
  });

  assert.equal(pick?.matchup, "NYJ @ BUF");
  assert.equal(pick?.market, "Spread");
  assert.equal(pick?.selection, "NYJ +2.5");
  assert.equal(pick?.key, "NYJ @ BUF|Spread|NYJ +2.5");
});

test("normalizes first-five run lines into the Spread market", () => {
  const pick = normalizePick({
    matchup: "KC @ MIN",
    market: "Minnesota Twins F5 -0.5",
    selection: "Minnesota Twins F5 -0.5",
    sport: "mlb"
  });

  assert.equal(pick?.market, "Spread");
  assert.equal(pick?.selection, "MIN -0.5");
  assert.equal(pick?.key, "KC @ MIN|Spread|MIN -0.5");
});

test("puts MLB, NFL, and NHL player markets in the Player Props view", () => {
  const mlb = normalizePick({
    matchup: "BOS @ NYY",
    market: "Pitcher Strikeouts",
    selection: "Garrett Crochet Over 6.5",
    sport: "mlb"
  });
  const nfl = normalizePick({
    matchup: "BUF @ KC",
    market: "Passing Yards",
    selection: "Josh Allen Over 249.5",
    sport: "nfl"
  });
  const nhl = normalizePick({
    matchup: "NYR @ BOS",
    market: "Shots on Goal",
    selection: "Artemi Panarin Over 3.5",
    sport: "nhl"
  });

  assert.equal(mlb?.market, "Player Props");
  assert.equal(mlb?.key, "BOS @ NYY|Player Props|garrett crochet over 6.5");
  assert.equal(nfl?.market, "Player Props");
  assert.equal(nfl?.key, "BUF @ KC|Player Props|josh allen over 249.5");
  assert.equal(nhl?.market, "Player Props");
  assert.equal(nhl?.key, "NYR @ BOS|Player Props|artemi panarin over 3.5");
});

test("keeps game props out of the Player Props view", () => {
  const pick = normalizePick({
    matchup: "BUF @ KC",
    market: "Game Prop",
    selection: "First score will be a touchdown",
    sport: "nfl"
  });

  assert.equal(pick?.market, "Prop");
});

test("configures college football with the active source routes", () => {
  const ncaaf = sports.ncaaf;

  assert.equal(ncaaf.label, "College Football");
  assert.equal(ncaaf.sources.length, 6);
  assert.equal(ncaaf.sources.find((source) => source.id === "covers")?.url, "https://www.covers.com/picks/ncaaf");
  assert.equal(ncaaf.sources.find((source) => source.id === "pickswise")?.url, "https://www.pickswise.com/college-football/picks/");
  assert.equal(ncaaf.sources.find((source) => source.id === "bettingpros")?.url, "https://www.bettingpros.com/");
  assert.equal(ncaaf.sources.find((source) => source.id === "wagertalk")?.url, "https://www.wagertalk.com/free-sports-picks/college-football");
  assert.equal(ncaaf.sources.find((source) => source.id === "boydsbets")?.url, "https://www.boydsbets.com/free-sports-picks/");
});

test("configures college basketball with the active source routes", () => {
  const ncaab = sports.ncaab;

  assert.equal(ncaab.label, "College Basketball");
  assert.equal(ncaab.sources.length, 6);
  assert.equal(ncaab.sources.find((source) => source.id === "covers")?.url, "https://www.covers.com/picks/ncaab");
  assert.equal(ncaab.sources.find((source) => source.id === "pickswise")?.url, "https://www.pickswise.com/college-basketball/picks/");
  assert.equal(ncaab.sources.find((source) => source.id === "action")?.url, "https://www.actionnetwork.com/ncaab/picks/");
  assert.equal(ncaab.sources.find((source) => source.id === "bettingpros")?.url, "https://www.bettingpros.com/");
  assert.equal(ncaab.sources.find((source) => source.id === "wagertalk")?.url, "https://www.wagertalk.com/free-sports-picks/college-basketball");
  assert.equal(ncaab.sources.find((source) => source.id === "boydsbets")?.url, "https://www.boydsbets.com/free-sports-picks/");
});

test("configures NHL with the active source routes", () => {
  const nhl = sports.nhl;

  assert.equal(nhl.label, "NHL");
  assert.equal(nhl.sources.length, 6);
  assert.equal(nhl.sources.find((source) => source.id === "covers")?.url, "https://www.covers.com/picks/nhl");
  assert.equal(nhl.sources.find((source) => source.id === "pickswise")?.url, "https://www.pickswise.com/nhl/picks/");
  assert.equal(nhl.sources.find((source) => source.id === "wagertalk")?.url, "https://www.wagertalk.com/free-sports-picks/nhl");
});

test("configures the requested NFL sources", () => {
  const nfl = sports.nfl;

  assert.equal(nfl.sources.find((source) => source.id === "bettingpros")?.url, "https://www.bettingpros.com/");
  assert.equal(nfl.sources.find((source) => source.id === "wagertalk")?.url, "https://www.wagertalk.com/free-sports-picks/nfl");
  assert.equal(nfl.sources.find((source) => source.id === "boydsbets")?.url, "https://www.boydsbets.com/free-sports-picks/");
  assert.equal(sports.mlb, undefined);
});

test("parses WagerTalk free-pick cards", () => {
  const html = `
    <main>
      <div class="pro-card d-flex flex-column">
        <h2><a href="/profile/teddy">Teddy Covers</a></h2>
        <div class="content-event">(257) Arizona Cardinals at (258) New York Giants: Moneyline</div>
        <div class="content-date">October 4, 2026 1:00 PM EDT</div>
        <div class="content-play">Arizona Cardinals -115</div>
        <p class="article-short-desc"><p>Take Arizona on the moneyline.</p></p>
        <p class="r-date">Released/revised 4 hour(s) ago</p>
      </div>
    </main>
  `;
  const wagertalk = sports.nfl.sources.find((source) => source.id === "wagertalk");
  const picks = wagertalk.parser(html, sports.nfl);

  assert.equal(picks.length, 1);
  assert.equal(picks[0].matchup, "ARI @ NYG");
  assert.equal(picks[0].market, "Moneyline");
  assert.equal(picks[0].selection, "ARI Moneyline");
  assert.equal(picks[0].odds, "-115");
  assert.equal(picks[0].expert, "Teddy Covers");
});

test("parses a Boyd's Bets table row with a named matchup", () => {
  const html = `
    <table><tr>
      <td><a>Jimmy Boyd</a></td><td>NFL</td><td>Seahawks -7 -110</td>
      <td>Seattle Seahawks at Arizona Cardinals: take Seattle to cover.</td>
    </tr></table>
  `;
  const boyds = sports.nfl.sources.find((source) => source.id === "boydsbets");
  const picks = boyds.parser(html, sports.nfl);

  assert.equal(picks.length, 1);
  assert.equal(picks[0].matchup, "SEA @ ARI");
  assert.equal(picks[0].market, "Spread");
  assert.equal(picks[0].selection, "SEA -7");
  assert.equal(picks[0].odds, "-110");
});

test("parses Pickswise streamed pick rows when __NEXT_DATA__ is absent", () => {
  const flight = `42:["$","tbody",null,{"children":[${[
    pickswiseFlightRow("418", "LAD vs CWS", "Run Line - Los Angeles Dodgers -1.5", "-125"),
    pickswiseFlightRow("424", "ARI vs CIN", "Moneyline - Arizona Diamondbacks", "-147")
  ].join(",")}]}]`;
  const html = `<script>self.__next_f.push([1,${JSON.stringify(flight)}])</script>`;
  const pickswise = sports.nfl.sources.find((source) => source.id === "pickswise");
  const picks = pickswise.parser(html, inactiveMlbConfig);

  assert.equal(picks.length, 2);
  assert.equal(picks[0].matchup, "LAD @ CHW");
  assert.equal(picks[0].market, "Spread");
  assert.equal(picks[0].selection, "LAD -1.5");
  assert.equal(picks[0].odds, "-125");
  assert.equal(picks[1].selection, "ARI Moneyline");
});

test("parses Action Network expert profiles from __NEXT_DATA__", () => {
  const nextData = {
    props: {
      pageProps: {
        initialExpertsResponse: {
          response: {
            profiles: [
              {
                name: "Jane Somebody",
                picks: [
                  {
                    game: {
                      teams: [{ id: 1, abbr: "BOS" }, { id: 2, abbr: "NYY" }],
                      away_team_id: 1,
                      home_team_id: 2,
                      start_time: "2026-09-01T23:05:00Z"
                    },
                    starts_at: "2026-09-01T23:05:00Z",
                    type: "moneyline",
                    play: "New York Yankees Moneyline",
                    odds: -135,
                    meta: { note: "Yankees are rolling." }
                  }
                ]
              },
              {
                // No name supplied — the parser should fall back to a default label.
                picks: [
                  {
                    game: {
                      teams: [{ id: 1, abbr: "BOS" }, { id: 2, abbr: "NYY" }],
                      away_team_id: 1,
                      home_team_id: 2,
                      start_time: "2026-09-01T23:05:00Z"
                    },
                    type: "total",
                    play: "Over 8.5",
                    odds: -110,
                    value: 8.5
                  }
                ]
              }
            ]
          }
        }
      }
    }
  };
  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script>`;
  const action = sports.nfl.sources.find((source) => source.id === "action");
  const picks = action.parser(html, inactiveMlbConfig);

  assert.equal(picks.length, 2);
  assert.equal(picks[0].matchup, "BOS @ NYY");
  assert.equal(picks[0].market, "Moneyline");
  assert.equal(picks[0].selection, "NYY Moneyline");
  assert.equal(picks[0].odds, "-135");
  assert.equal(picks[0].expert, "Jane Somebody");
  assert.equal(picks[0].analysis, "Yankees are rolling.");
  assert.equal(picks[1].market, "Total");
  assert.equal(picks[1].selection, "Over 8.5");
  assert.equal(picks[1].expert, "Action expert");
});

test("returns no picks when Action Network markup has no expert profiles", () => {
  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: {} } })}</script>`;
  const action = sports.nfl.sources.find((source) => source.id === "action");

  assert.deepEqual(action.parser(html, inactiveMlbConfig), []);
  assert.deepEqual(action.parser("<html><body>No data here</body></html>", inactiveMlbConfig), []);
});

test("extracts a pick from a standard The Lines article title", () => {
  const html = `
    <html><body>
      <h2 class="entry-title">
        <a href="https://www.thelines.com/picks/mlb/nyy-vs-bos-pick/">NYY vs BOS Pick: Over 8.5 (-110) | MLB Best Bet</a>
      </h2>
    </body></html>
  `;
  const thelines = sports.nfl.sources.find((source) => source.id === "thelines");
  const picks = thelines.parser(html, inactiveMlbConfig);

  assert.equal(picks.length, 1);
  assert.equal(picks[0].matchup, "NYY @ BOS");
  assert.equal(picks[0].market, "Total");
  assert.equal(picks[0].selection, "Over 8.5");
  assert.equal(picks[0].odds, "-110");
  assert.equal(picks[0].expert, "The Lines");
});

test("falls back to scanning plain links when The Lines title markup changes", () => {
  const html = `
    <html><body>
      <a href="https://www.thelines.com/picks/mlb/nyy-vs-bos-pick/" class="td-image-wrap">NYY vs BOS Pick: Over 8.5 (-110) | MLB Best Bet</a>
    </body></html>
  `;
  const thelines = sports.nfl.sources.find((source) => source.id === "thelines");
  const picks = thelines.parser(html, inactiveMlbConfig);

  assert.equal(picks.length, 1);
  assert.equal(picks[0].matchup, "NYY @ BOS");
  assert.equal(picks[0].selection, "Over 8.5");
});

test("returns no picks when The Lines page has no matching article links", () => {
  const html = "<html><body><p>Nothing relevant here.</p></body></html>";
  const thelines = sports.nfl.sources.find((source) => source.id === "thelines");

  assert.deepEqual(thelines.parser(html, inactiveMlbConfig), []);
});

test("merges NHL picks whose start times differ by a few minutes while keeping doubleheaders separate", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-06T12:00:00Z") });

  const action = normalizePick({
    matchup: "SJ @ PIT",
    startsAt: "2026-12-06T20:00:00Z",
    market: "Total",
    selection: "Over 6.5",
    sport: "nhl"
  });
  const wagertalk = normalizePick({
    matchup: "SJ @ PIT",
    startsAt: "December 6, 2026 3:07 PM EST",
    market: "Total",
    selection: "Over 6.5",
    sport: "nhl"
  });

  const consensus = buildConsensus([
    { ...action, sourceId: "action", source: "Action Network", expert: "Analyst" },
    { ...wagertalk, sourceId: "wagertalk", source: "WagerTalk", expert: "Capper" }
  ], { totalSources: 2 });

  assert.equal(consensus.length, 1);
  assert.equal(consensus[0].sourceCount, 2);
  assert.equal(consensus[0].agreement, "2/2");
});

test("classifies bare point spreads into Spread and respects word boundaries", () => {
  const spread = normalizePick({
    matchup: "SF @ NYG",
    market: "",
    selection: "New York Giants +6.5",
    sport: "nfl"
  });
  const coverText = normalizePick({
    matchup: "SF @ NYG",
    market: "",
    selection: "NYG cover -3.5",
    sport: "nfl"
  });
  const knicksMl = normalizePick({
    matchup: "NYK @ BOS",
    market: "Moneyline",
    selection: "Knicks -125",
    sport: "nba"
  });

  assert.equal(spread?.market, "Spread");
  assert.equal(spread?.selection, "NYG +6.5");
  assert.equal(coverText?.market, "Spread");
  assert.equal(knicksMl?.market, "Moneyline");
});

test("classifies Action Network abbreviated player props into Player Props", () => {
  const nflRush = normalizePick({ matchup: "KC @ LAR", market: "", selection: "P.Mahomes o9.5 Rush Yds", sport: "nfl" });
  const nflRecs = normalizePick({ matchup: "WAS @ TEN", market: "", selection: "G.Helm o2.5 Recs", sport: "nfl" });
  const nflTd = normalizePick({ matchup: "KC @ LAR", market: "", selection: "C.Parkinson Anytime TD Scorer Yes", sport: "nfl" });
  const nbaPts = normalizePick({ matchup: "MIL @ UTA", market: "", selection: "A.Bailey o14.5 Pts", sport: "nba" });
  const nbaPra = normalizePick({ matchup: "PHX @ HOU", market: "", selection: "M.Bridges o23.5 Pts+Rebs+Ast", sport: "nba" });
  const nhlSog = normalizePick({ matchup: "SJ @ PIT", market: "", selection: "R.Rakell o2.5 SOG", sport: "nhl" });

  assert.equal(nflRush?.market, "Player Props");
  assert.equal(nflRecs?.market, "Player Props");
  assert.equal(nflTd?.market, "Player Props");
  assert.equal(nbaPts?.market, "Player Props");
  assert.equal(nbaPra?.market, "Player Props");
  assert.equal(nhlSog?.market, "Player Props");
});

test("resolves NHL Kings to LAK instead of SAC", () => {
  const pick = normalizePick({
    matchup: "LAK @ CBJ",
    market: "Moneyline",
    selection: "Kings -105",
    sport: "nhl"
  });
  assert.equal(pick?.selection, "LAK Moneyline");
});

test("parses Boyd's Bets bbb-row card markup with Unicode fractions and ISO start times", () => {
  const html = `
    <article class="bbb-card bbb-row" data-league="NFL" data-at="2026-12-19T20:20:00-05:00">
      <div class="bbb-who"><a href="/andrew-gold/">Andrew Gold</a></div>
      <div class="bbb-what">
        <p class="bbb-kick bbb-muted">NFL · 7:20 PM CT · Bears at Bills</p>
        <p class="bbb-pick">Under 57½ <span>-115</span></p>
      </div>
      <details class="bbb-why"><div class="bbb-writeup"><p>1% play on Under 57½.</p></div></details>
    </article>
    <article class="bbb-card bbb-row" data-league="NHL" data-at="2026-12-19T19:07:00-05:00">
      <div class="bbb-who"><a href="/ray-monohan/">Ray Monohan</a></div>
      <div class="bbb-what">
        <p class="bbb-kick bbb-muted">NHL · 6:07 PM CT · Kings at Blue Jackets</p>
        <p class="bbb-pick">Blue Jackets <span>-105</span></p>
      </div>
    </article>
  `;
  const nflPicks = sports.nfl.sources.find((s) => s.id === "boydsbets").parser(html, sports.nfl);
  assert.equal(nflPicks.length, 1);
  assert.equal(nflPicks[0].matchup, "CHI @ BUF");
  assert.equal(nflPicks[0].market, "Total");
  assert.equal(nflPicks[0].selection, "Under 57.5");
  assert.equal(nflPicks[0].odds, "-115");
  assert.equal(nflPicks[0].startsAt, "2026-12-19T20:20:00-05:00");
  assert.equal(nflPicks[0].expert, "Andrew Gold");

  const nhlPicks = sports.nhl.sources.find((s) => s.id === "boydsbets").parser(html, sports.nhl);
  assert.equal(nhlPicks.length, 1);
  assert.equal(nhlPicks[0].matchup, "LAK @ CBJ");
  assert.equal(nhlPicks[0].market, "Moneyline");
  assert.equal(nhlPicks[0].selection, "CBJ Moneyline");
});

test("uses updated /<sport>/picks/ URLs and parses unquoted The Lines links with sport context", () => {
  assert.equal(sports.nfl.sources.find((s) => s.id === "thelines")?.url, "https://www.thelines.com/nfl/picks/");
  assert.equal(sports.nba.sources.find((s) => s.id === "thelines")?.url, "https://www.thelines.com/nba/picks/");
  assert.equal(sports.nhl.sources.find((s) => s.id === "thelines")?.url, "https://www.thelines.com/nhl/picks/");

  const html = `
    <main>
      <h3><a href=/nhl/picks/canes-vs-knights-pick/>CAR vs VGK Picks and Predictions: Pavel Dorofeyev Anytime Goal</a></h3>
    </main>
  `;
  const picks = sports.nhl.sources.find((s) => s.id === "thelines").parser(html, sports.nhl);
  assert.equal(picks.length, 1);
  assert.equal(picks[0].matchup, "CAR @ VGK");
  assert.equal(picks[0].market, "Player Props");
});

test("matches Pickswise streamed rows with full team names from JSON-LD SportsEvent", () => {
  const flight = `42:["$","tbody",null,{"children":[${pickswiseFlightRow("418", "NYG vs DAL", "Spread - New York Giants +6.5", "-110")}]}]`;
  const ldJson = JSON.stringify({
    "@type": "SportsEvent",
    startDate: "2026-12-20T18:00:00Z",
    awayTeam: { name: "New York Giants" },
    homeTeam: { name: "Dallas Cowboys" }
  });
  const html = `<script type="application/ld+json">${ldJson}</script><script>self.__next_f.push([1,${JSON.stringify(flight)}])</script>`;
  const picks = sports.nfl.sources.find((s) => s.id === "pickswise").parser(html, sports.nfl);

  assert.equal(picks.length, 1);
  assert.equal(picks[0].matchup, "NYG @ DAL");
  assert.equal(picks[0].startsAt, "2026-12-20T18:00:00Z");
});

function pickswiseFlightRow(id, matchup, selection, odds) {
  return [
    `["$","tr","${id}",{"className":"border-t border-border odd:bg-white even:bg-gray-light-bg","children":[`,
    `["$","td",null,{"className":"px-4 py-3","children":[["$","p",null,{"className":"text-body-bold text-primary-blue-dark","children":"${matchup}"}],["$","p",null,{"className":"text-caption text-primary-gray mt-0.5","children":""}]]}],`,
    `["$","td",null,{"className":"px-4 py-3","children":["$","p",null,{"className":"text-body-bold text-primary-blue-dark","children":"${selection}"}]}],`,
    `["$","td",null,{"className":"px-4 py-3 whitespace-nowrap","children":["$","span",null,{"className":"text-body text-yellow-danger","children":"3⭐"}]}],`,
    `["$","td",null,{"className":"px-4 py-3","children":["$","span",null,{"className":"text-body-bold text-primary-green","children":"${odds}"}]}]`,
    "]}]"
  ].join("");
}
