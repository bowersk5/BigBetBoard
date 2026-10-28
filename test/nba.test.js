import test from "node:test";
import assert from "node:assert/strict";
import { normalizePick, sports } from "../src/consensus.js";

test("configures NBA with the active source routes", () => {
  const nba = sports.nba;

  assert.equal(nba.label, "NBA");
  assert.equal(nba.sources.length, 6);
  assert.equal(nba.sources.find((source) => source.id === "covers")?.url, "https://www.covers.com/picks/nba");
  assert.equal(nba.sources.find((source) => source.id === "pickswise")?.url, "https://www.pickswise.com/nba/picks/");
  assert.equal(nba.sources.find((source) => source.id === "action")?.url, "https://www.actionnetwork.com/nba/picks/");
  assert.equal(nba.sources.find((source) => source.id === "wagertalk")?.url, "https://www.wagertalk.com/free-sports-picks/nba");
});

test("resolves Charlotte Hornets to CHA rather than the Nets", () => {
  const pick = normalizePick({
    matchup: "MIA @ CHA",
    market: "Moneyline",
    selection: "Charlotte Hornets",
    sport: "nba"
  });

  assert.equal(pick?.selection, "CHA Moneyline");
});

test("normalizes NBA abbreviations used by different sources", () => {
  const warriors = normalizePick({ matchup: "GSW @ NY", market: "Moneyline", selection: "NY", sport: "nba" });
  const spurs = normalizePick({ matchup: "SAS @ DAL", market: "Moneyline", selection: "DAL", sport: "nba" });

  assert.equal(warriors?.matchup, "GS @ NYK");
  assert.equal(spurs?.matchup, "SA @ DAL");
});

test("puts NBA player markets in the Player Props view", () => {
  const rebounds = normalizePick({
    matchup: "LAL @ DEN",
    market: "Total Rebounds",
    selection: "Nikola Jokic Over 12.5",
    sport: "nba"
  });
  const threes = normalizePick({
    matchup: "LAL @ DEN",
    market: "Total",
    selection: "Grayson Allen Over 2.5 Threes",
    sport: "nba"
  });

  assert.equal(rebounds?.market, "Player Props");
  assert.equal(threes?.market, "Player Props");
});

test("keeps NBA game totals and team totals out of Player Props", () => {
  const total = normalizePick({
    matchup: "LAL @ DEN",
    market: "Total",
    selection: "Over 224.5",
    sport: "nba"
  });
  const teamTotal = normalizePick({
    matchup: "LAL @ DEN",
    market: "Total",
    selection: "Lakers Over 112.5 Total Points",
    sport: "nba"
  });

  assert.equal(total?.market, "Total");
  assert.notEqual(teamTotal?.market, "Player Props");
});

test("normalizes NBA spreads", () => {
  const pick = normalizePick({
    matchup: "BOS @ NY",
    market: "Spread",
    selection: "Boston Celtics -4.5",
    sport: "nba"
  });

  assert.equal(pick?.market, "Spread");
  assert.equal(pick?.selection, "BOS -4.5");
});
