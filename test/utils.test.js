import test from "node:test";
import assert from "node:assert/strict";
import { decodeEntities } from "../src/utils.js";

test("decodes named, decimal, hex, and astral Unicode HTML entities", () => {
  assert.equal(decodeEntities("A &amp; B &lt;3 &#x2B;1150 &#39;ok&#39;"), "A & B <3 +1150 'ok'");
  assert.equal(decodeEntities("&#x1F3C8;"), "🏈");
  assert.equal(decodeEntities("&#127944;"), "🏈");
  assert.equal(decodeEntities("&#99999999;"), "&#99999999;");
});
