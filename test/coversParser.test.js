import test from "node:test";
import assert from "node:assert/strict";
import { parseCoversMlbPicks, parseCoversPicks } from "../src/coversParser.js";

test("parses Covers MLB pick blocks into games and ranked picks", () => {
  const html = `
    <html><head><title>Free MLB Picks</title></head><body>
      <h1>MLB Picks</h1>
      <p>Get free expert and computer MLB picks for every game on May 30, 2026.</p>
      <div>DET @ CHW Sat, May 30 • 2:10 PM ET</div>
      <div>2 Expert Picks 10 Computer Picks</div>
      <div>Total</div>
      <div>o7.5 (-110)</div>
      <div>Best Odds</div>
      <div>o7.5 -113</div>
      <div>Pick made: 5 hours ago</div>
      <div>Eric Rosales</div>
      <div>Betting Analyst</div>
      <div>Analysis</div>
      <p>The Over has cashed in three of the last four starts.</p>
      <div>Read Full Analysis</div>
      <div>Moneyline</div>
      <div>CHW (+108)</div>
      <div>Best Odds</div>
      <div>+100</div>
      <div>Pick made: 6 minutes ago</div>
      <div>Eric Rosales</div>
      <div>Betting Analyst</div>
      <div>Analysis</div>
      <p>The White Sox have won four of the last six.</p>
      <div>View 12 Picks</div>
      <h2>What are Covers' MLB Free picks and predictions?</h2>
    </body></html>
  `;

  const result = parseCoversMlbPicks(html);

  assert.equal(result.counts.games, 1);
  assert.equal(result.counts.picks, 2);
  assert.equal(result.counts.parsedPicks, 2);
  assert.equal(result.games[0].matchup, "DET @ CHW");
  assert.equal(result.games[0].expertPicks, 2);
  assert.equal(result.games[0].computerPicks, 10);
  assert.equal(result.picks[0].market, "Total");
  assert.equal(result.picks[0].selection, "o7.5 (-110)");
  assert.equal(result.picks[0].analyst, "Eric Rosales");
  assert.equal(result.bestPicks[0].market, "Moneyline");
});

test("filters out picks made days ago", () => {
  const html = `
    <html><head><title>Free MLB Picks</title></head><body>
      <h1>MLB Picks</h1>
      <p>Get free expert and computer MLB picks for every game.</p>
      <div>TB @ NYY Tue, Sep 22 • 1:05 PM ET</div>
      <div>1 Expert Picks 8 Computer Picks</div>
      <div>Moneyline</div>
      <div>TB (+115)</div>
      <div>Best Odds</div>
      <div></div>
      <div>Pick made: 7 days ago</div>
      <div>Aisha Quinones</div>
      <div>Betting Analyst</div>
      <div>Analysis</div>
      <p>Drew Rasmussen vs. the New York Yankees is a mismatch.</p>
      <div>Read Full Analysis</div>
      <h2>What are Covers' MLB Free picks and predictions?</h2>
    </body></html>
  `;

  const result = parseCoversMlbPicks(html);
  assert.equal(result.counts.picks, 0, "stale picks should be filtered out");
  assert.equal(result.counts.parsedPicks, 0, "stale picks should not be parsed as current picks");
  assert.equal(result.counts.games, 0, "game with only stale picks should be dropped");
});

test("filters out picks made weeks or months ago", () => {
  const html = `
    <html><body>
      <h1>MLB Picks</h1>
      <p>Get free expert and computer MLB picks for every game.</p>
      <div>TB @ NYY Tue, Sep 22 • 1:05 PM ET</div>
      <div>2 Expert Picks 8 Computer Picks</div>
      <div>Moneyline</div><div>TB (+115)</div><div>Best Odds</div><div>+110</div>
      <div>Pick made: 3 weeks ago</div><div>Aisha Quinones</div><div>Betting Analyst</div>
      <div>Moneyline</div><div>NYY (-135)</div><div>Best Odds</div><div>-130</div>
      <div>Pick made: 2 months ago</div><div>Alex Smith</div><div>Betting Analyst</div>
      <h2>What are Covers' MLB Free picks and predictions?</h2>
    </body></html>
  `;

  const result = parseCoversMlbPicks(html);
  assert.equal(result.counts.parsedPicks, 0);
});

test("recognizes NFL player-prop market headings in Covers fallback markup", () => {
  const html = `
    <html><body>
      <h1>NFL Picks</h1>
      <p>Get free expert and computer NFL picks for every game.</p>
      <div>BUF @ KC Sun, Sep 13 • 4:25 PM ET</div>
      <div>1 Expert Picks 8 Computer Picks</div>
      <div>Passing Yards</div>
      <div>Josh Allen Over 249.5</div>
      <div>Best Odds</div>
      <div>-110</div>
      <div>Pick made: 6 minutes ago</div>
      <div>Alex Smith</div>
      <div>Betting Analyst</div>
      <div>Analysis</div>
      <p>Allen should be busy through the air.</p>
      <div>Read Full Analysis</div>
      <h2>What are Covers' NFL Free picks and predictions?</h2>
    </body></html>
  `;

  const result = parseCoversPicks(html, { sport: "nfl" });
  assert.equal(result.picks[0].market, "Passing Yards");
  assert.equal(result.picks[0].selection, "Josh Allen Over 249.5");
});

test("parses Covers <article class=\"picks-card\"> markup", () => {
  const html = `
    <article id="379916" class="picks-card mb-3">
      <div class="picks-card-header">
        <img src="/images/nfl/sea.svg" />
        <img src="/images/nfl/phi.svg" />
        <span>Sat, Dec 19 • 5:00 PM ET</span>
      </div>
      <div class="pick-cards-counter-badge">1 Expert Pick</div>
      <a href="/sport/football/nfl/matchup/379916/picks">More</a>
      <div id="7b9ad9c1-3c04-4756-bf41-ff08b3d12b19" data-pick data-pick-types="Moneyline" class="pick-cards-expert-component">
        <div>PHI Moneyline</div>
        <div>Best Odds</div><div>-135</div>
        <div>Pick made: 2 hours ago</div>
        <div class="profile-card"><a href="/author/jane">Jane Analyst</a> Betting Analyst</div>
        <div class="compare-odds-analysis"><p>Eagles at home.</p></div>
      </div>
    </article>
  `;

  const result = parseCoversPicks(html, { sport: "nfl" });
  assert.equal(result.counts.games, 1);
  assert.equal(result.counts.parsedPicks, 1);
  assert.equal(result.games[0].matchup, "SEA @ PHI");
  assert.equal(result.games[0].matchupUrl, "/sport/football/nfl/matchup/379916/picks");
  assert.equal(result.picks[0].selection, "PHI Moneyline");
  assert.equal(result.picks[0].analyst, "Jane Analyst");
  assert.equal(result.picks[0].odds, "-135");
});

test("drops Covers pick cards when unrelated page text leaks into the selection", () => {
  const leakedText = "3 LEG PARLAY WAS +6.5 J.K. Dobbins Score a Touchdown (Yes) Anytime Touchdown Antonio Williams over 48.5 Receiving Yards. " +
    "Pick made: 9 hours ago Jason Logan Senior Betting Analyst Analysis Washington is playing for its postseason life. " +
    "Jaguars enter Week 17 with a long list of injuries. " + "Consensus Picks About Consensus Picks More Consensus Picks ".repeat(12);
  const html = `
    <article id="379916" class="picks-card mb-3">
      <div class="picks-card-header"><img src="/images/nfl/was.svg" /><img src="/images/nfl/jax.svg" /><span>Sat, Jan 2 • 4:30 PM ET</span></div>
      <div id="7b9ad9c1-3c04-4756-bf41-ff08b3d12b19" data-pick data-pick-types="Parlay" class="pick-cards-expert-component">
        <div>${leakedText}</div>
        <div>Best Odds</div><div>+300</div>
        <div>Pick made: 9 hours ago</div>
        <div class="profile-card"><a href="/author/jason">Jason Logan</a> Betting Analyst</div>
      </div>
    </article>
  `;

  const result = parseCoversPicks(html, { sport: "nfl" });
  assert.equal(result.counts.parsedPicks, 0);
  assert.equal(result.picks.length, 0);
});

test("keeps expanded doubleheader matchup pages attached to the matching game URL", () => {
  const makeCard = (id, time, pickText) => `
    <article id="${id}" class="picks-card mb-3">
      <div class="picks-card-header"><span>BOS</span><span>NYY</span><span>${time}</span></div>
      <a href="/sport/baseball/mlb/matchup/${id}/picks">More</a>
      <div id="aaaaaaaa-0000-0000-0000-00000000000${id === "1" ? "1" : "2"}" data-pick data-pick-types="Moneyline" class="pick-cards-expert-component">
        <div>${pickText}</div>
        <div>Best Odds</div><div>-110</div>
        <div>Pick made: 1 hour ago</div>
        <div class="profile-card"><a href="/author/a">Analyst A</a> Betting Analyst</div>
      </div>
    </article>`;
  const wrap = (id, time, pickHtml) => {
    const meta = encodeURIComponent(JSON.stringify({
      away: "BOS",
      home: "NYY",
      matchup: "BOS @ NYY",
      startsAt: time,
      matchupUrl: `/sport/baseball/mlb/matchup/${id}/picks`
    }));
    return `<!-- COVERS_EXPANDED_START ${meta} -->${pickHtml}<!-- COVERS_EXPANDED_END -->`;
  };
  const pickBlock = (uid, sel) => `
    <div id="${uid}" data-pick data-pick-types="Moneyline" class="pick-cards-expert-component">
      <div>${sel}</div><div>Best Odds</div><div>-110</div>
      <div>Pick made: 1 hour ago</div>
      <div class="profile-card"><a href="/author/a">Analyst A</a> Betting Analyst</div>
    </div>`;

  const html = [
    makeCard("1", "Sat, Aug 29 • 1:05 PM ET", "BOS Moneyline"),
    makeCard("2", "Sat, Aug 29 • 7:15 PM ET", "NYY Moneyline"),
    wrap("1", "Sat, Aug 29 • 1:05 PM ET", pickBlock("bbbbbbbb-0000-0000-0000-000000000001", "BOS Game 1") + pickBlock("bbbbbbbb-0000-0000-0000-000000000002", "BOS Game 1 Extra")),
    wrap("2", "Sat, Aug 29 • 7:15 PM ET", pickBlock("cccccccc-0000-0000-0000-000000000001", "NYY Game 2") + pickBlock("cccccccc-0000-0000-0000-000000000002", "NYY Game 2 Extra"))
  ].join("\n");

  const result = parseCoversPicks(html, { sport: "mlb" });
  assert.equal(result.games.length, 2);
  assert.equal(result.games[0].picks[0].selection, "BOS Game 1");
  assert.equal(result.games[1].picks[0].selection, "NYY Game 2");
});
