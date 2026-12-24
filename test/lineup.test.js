import test from "node:test";
import assert from "node:assert/strict";
import { CAP, injuryFactor, nflWeek, optimize, weatherFactor } from "../src/lineup.js";

test("builds a legal nine-player lineup", () => {
  const players = ["QB", "RB", "WR", "TE", "DST"].flatMap((position) =>
    Array.from({ length: 6 }, (_, i) => ({ name: `${position}${i}`, position, salary: 4000 + i * 500, projection: 8 + i * 2, home: i % 2 ? "GB" : "KC" })));
  const result = optimize(players);
  assert.equal(result.lineup.length, 9);
  assert.equal(result.lineup.filter((p) => p.slot === "FLEX").length, 1);
  assert.ok(result.salary <= CAP);
});

test("applies injuries, weather and week numbering", () => {
  assert.equal(injuryFactor("Out"), 0);
  assert.equal(injuryFactor("Q"), 0.9);
  assert.ok(weatherFactor("QB", { wind: 22, precip: 0, temp: 50 }) < 1);
  assert.equal(nflWeek("2026-12-24T18:00:00Z"), 16);
});
