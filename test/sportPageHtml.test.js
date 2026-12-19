import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { patchSportPageHtml } from "../src/sportPageHtml.js";
import { sports } from "../src/consensus.js";

test("patches NFL index.html into a sport subdirectory page", async () => {
  const rootHtml = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const patched = patchSportPageHtml(rootHtml, sports.nba, sports);

  assert.match(patched, /<title>Daily Expert NBA Board<\/title>/);
  assert.match(patched, /Expert NBA Board/);
  assert.match(patched, /href="\.\.\/styles\.css"/);
  assert.match(patched, /src="\.\.\/app\.js"/);
  assert.match(patched, /href="https:\/\/www\.covers\.com\/picks\/nba"/);
  assert.match(patched, /href="\.\.\/"/);
  assert.match(patched, /href="\.\.\/nhl\/"/);
});
