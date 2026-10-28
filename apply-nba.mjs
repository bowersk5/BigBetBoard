#!/usr/bin/env node
// Adds NBA as a supported sport to BigBetBoard.
//
// Run from the repo root:   node apply-nba.mjs
//
// Every edit is an exact-text anchor replacement. The script checks that each
// anchor appears exactly once, and writes NOTHING unless every anchor matches,
// so a repo that has drifted from what this was written against fails loudly
// instead of being half-patched. Files that already contain the NBA changes are
// skipped, so it is safe to run twice.

import { readFileSync, writeFileSync, existsSync } from "node:fs";

// ---------------------------------------------------------------- consensus.js

const NBA_SPORT = String.raw`  nba: {
    id: "nba",
    label: "NBA",
    minExpectedPicks: 0,
    sources: [
      { id: "covers",    name: "Covers",         url: "https://www.covers.com/picks/nba",          parser: parseCoversSource },
      { id: "pickswise", name: "Pickswise",      url: "https://www.pickswise.com/nba/picks/",      parser: parsePickswiseSource },
      { id: "action",    name: "Action Network", url: "https://www.actionnetwork.com/nba/picks/",  parser: parseActionSource },
      { id: "thelines",  name: "The Lines",      url: "https://www.thelines.com/picks/nba/",       parser: parseTheLinesSource, minExpectedPicks: 0 },
      { id: "wagertalk", name: "WagerTalk",      url: "https://www.wagertalk.com/free-sports-picks/nba", parser: parseWagerTalkSource, minExpectedPicks: 0 },
      { id: "boydsbets", name: "Boyd's Bets",    url: "https://www.boydsbets.com/free-sports-picks/", parser: parseBoydsBetsSource, minExpectedPicks: 0 }
    ]
  },
`;

const NBA_ABBR_ALIASES = String.raw`  nba: { NY: "NYK", NO: "NOP", NOR: "NOP", NOH: "NOP", GSW: "GS", SAS: "SA", UTAH: "UTA", CHO: "CHA" },`;

// "hornets" must come before "nets": names are matched by substring, and
// "Charlotte Hornets" contains "nets".
const NBA_TEAM_NAMES = String.raw`  nba: [
    ["hornets", "CHA"], ["nets", "BRK"], ["hawks", "ATL"], ["celtics", "BOS"],
    ["bulls", "CHI"], ["cavaliers", "CLE"], ["mavericks", "DAL"], ["nuggets", "DEN"],
    ["pistons", "DET"], ["warriors", "GS"], ["rockets", "HOU"], ["pacers", "IND"],
    ["clippers", "LAC"], ["lakers", "LAL"], ["grizzlies", "MEM"], ["heat", "MIA"],
    ["bucks", "MIL"], ["timberwolves", "MIN"], ["pelicans", "NOP"], ["knicks", "NYK"],
    ["thunder", "OKC"], ["magic", "ORL"], ["76ers", "PHI"], ["sixers", "PHI"],
    ["suns", "PHX"], ["trail blazers", "POR"], ["blazers", "POR"], ["kings", "SAC"],
    ["spurs", "SA"], ["raptors", "TOR"], ["jazz", "UTA"], ["wizards", "WAS"]
  ],`;

const NBA_STAT_BRANCH = String.raw`      : sport === "nba"
        ? /\b(?:points?|total points|rebounds?|total rebounds|assists?|total assists|threes?|three-pointers?|3-pointers?|steals?|blocks?|turnovers?|pra|double[- ]double|triple[- ]double)\b/i
        : /\b(?:goals?|assists?|points?|shots?(?: on goal)?|saves?|power play points?|blocked shots?|hits?|faceoffs? won|penalty minutes)\b/i;`;

const NBA_PROP_GUARD = String.raw`  if (sport === "nba") {
    // Game totals such as "Lakers Over 220.5 Total Points" or "Over 224.5 Total Points"
    // contain stat words, but they are not player props.
    const lower = selectionText.toLowerCase();
    if (sportTeamNameAliases.nba.some(([name]) => new RegExp("\\b" + name + "\\b").test(lower))) return false;
    const nameText = selectionText.replace(/\b(?:total|team|scored|points?|rebounds?|assists?|threes?|steals?|blocks?|turnovers?)\b/gi, " ");
    return playerStat.test(selectionText) && /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/.test(nameText);
  }
  return playerStat.test(selectionText) && /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/.test(selectionText);`;

const consensusEdits = [
  [
    String.raw`  ncaaf: {
    id: "ncaaf",`,
    NBA_SPORT + String.raw`  ncaaf: {
    id: "ncaaf",`
  ],
  [
    String.raw`  nfl: { ARZ: "ARI", JAC: "JAX", LA: "LAR", WSH: "WAS" },`,
    String.raw`  nfl: { ARZ: "ARI", JAC: "JAX", LA: "LAR", WSH: "WAS" },` + "\n" + NBA_ABBR_ALIASES
  ],
  [
    "const sportTeamNameAliases = {",
    "const sportTeamNameAliases = {\n" + NBA_TEAM_NAMES
  ],
  [
    String.raw`!/^(?:mlb|nfl|nhl)$/.test(sport)`,
    String.raw`!/^(?:mlb|nfl|nhl|nba)$/.test(sport)`
  ],
  [
    String.raw`      : /\b(?:goals?|assists?|points?|shots?(?: on goal)?|saves?|power play points?|blocked shots?|hits?|faceoffs? won|penalty minutes)\b/i;`,
    NBA_STAT_BRANCH
  ],
  [
    String.raw`  return playerStat.test(selectionText) && /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/.test(selectionText);`,
    NBA_PROP_GUARD
  ],
  [
    String.raw`    nhl: ["NHL"],`,
    String.raw`    nhl: ["NHL"],` + "\n" + String.raw`    nba: ["NBA"],`
  ],
  [
    String.raw`nfl: ["nfl", "football"]`,
    String.raw`nfl: ["nfl", "football"],` + "\n      " + String.raw`nba: ["nba", "basketball"]`
  ]
];

// -------------------------------------------------------------------- the rest

const readmeEdits = [
  [
    "highlights agreement between sources for MLB, NFL, NHL, and college football.",
    "highlights agreement between sources for MLB, NFL, NBA, NHL, and college football."
  ],
  [
    "- Separate MLB, NFL, NHL, and college-football pages.",
    "- Separate MLB, NFL, NBA, NHL, and college-football pages."
  ],
  [
    "MLB, NFL, and NHL player props have their own view",
    "MLB, NFL, NBA, and NHL player props have their own view"
  ],
  [
    "### NHL\n",
    [
      "### NBA",
      "",
      "- [Covers](https://www.covers.com/picks/nba)",
      "- [Pickswise](https://www.pickswise.com/nba/picks/)",
      "- [Action Network](https://www.actionnetwork.com/nba/picks/)",
      "- [The Lines](https://www.thelines.com/picks/nba/)",
      "- [WagerTalk](https://www.wagertalk.com/free-sports-picks/nba)",
      "- [Boyd's Bets](https://www.boydsbets.com/free-sports-picks/)",
      "",
      "### NHL",
      ""
    ].join("\n")
  ],
  [
    "| `/nhl/` | NHL dashboard |",
    "| `/nba/` | NBA dashboard |\n| `/nhl/` | NHL dashboard |"
  ],
  [
    "| `/api/picks?sport=nhl` | Live Covers NHL payload |",
    "| `/api/picks?sport=nba` | Live Covers NBA payload |\n| `/api/picks?sport=nhl` | Live Covers NHL payload |"
  ],
  [
    "| `/api/consensus?sport=nhl` | Live multi-source NHL consensus |",
    "| `/api/consensus?sport=nba` | Live multi-source NBA consensus |\n| `/api/consensus?sport=nhl` | Live multi-source NHL consensus |"
  ],
  [
    "public/nfl/index.html\n",
    "public/nfl/index.html\npublic/data/nba/picks.json\npublic/data/nba/consensus.json\npublic/nba/index.html\n"
  ]
];

const agentsEdits = [
  [
    "MLB, NFL, NHL, and college football (NCAAF)",
    "MLB, NFL, NBA, NHL, and college football (NCAAF)"
  ],
  [
    "Note that the current `.gitignore` and `eslint.config.js` ignore lists do not mention `nhl` or still reference a stale `world-cup` path; check them if you see generated NHL output showing up in diffs or lint.",
    "Keep the `.gitignore` and `eslint.config.js` ignore lists in sync with every generated sport path (`public/<sport>/` and `public/data/<sport>/`) whenever a sport is added."
  ]
];

const plan = [
  { file: "src/consensus.js", skipIf: 'id: "nba"', edits: consensusEdits },
  {
    file: "public/app.js",
    skipIf: 'nba: { label',
    edits: [[
      'nhl: { label: "NHL", sourceUrl: "https://www.covers.com/picks/nhl" },',
      'nba: { label: "NBA", sourceUrl: "https://www.covers.com/picks/nba" },\n  nhl: { label: "NHL", sourceUrl: "https://www.covers.com/picks/nhl" },'
    ]]
  },
  {
    file: "public/index.html",
    skipIf: 'data-sport-link="nba"',
    edits: [[
      '<a class="sport-tab" href="nhl/" data-sport-link="nhl">NHL</a>',
      '<a class="sport-tab" href="nba/" data-sport-link="nba">NBA</a>\n              <a class="sport-tab" href="nhl/" data-sport-link="nhl">NHL</a>'
    ]]
  },
  {
    file: ".gitignore",
    skipIf: "public/nba/",
    edits: [
      ["public/data/world-cup/", "public/data/nba/\npublic/data/nhl/"],
      ["public/world-cup/", "public/nba/\npublic/nhl/"]
    ]
  },
  {
    file: "eslint.config.js",
    skipIf: "public/nba/**",
    edits: [[
      '"public/ncaaf/**", ".tracking/**"',
      '"public/ncaaf/**", "public/nba/**", "public/nhl/**", ".tracking/**"'
    ]]
  },
  { file: "README.md", skipIf: "### NBA", edits: readmeEdits },
  { file: "AGENTS.md", skipIf: "MLB, NFL, NBA, NHL", edits: agentsEdits }
];

// ---------------------------------------------------------------------- engine

const errors = [];
const writes = [];

for (const { file, skipIf, edits } of plan) {
  if (!existsSync(file)) {
    errors.push(`${file}: file not found (run this from the repo root)`);
    continue;
  }

  let text = readFileSync(file, "utf8");
  if (text.includes(skipIf)) {
    console.log(`skip     ${file} (already has NBA changes)`);
    continue;
  }

  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const fix = (s) => (eol === "\r\n" ? s.replace(/\n/g, "\r\n") : s);

  let ok = true;
  for (const [oldText, newText] of edits) {
    const anchor = fix(oldText);
    const count = text.split(anchor).length - 1;
    if (count !== 1) {
      ok = false;
      const preview = oldText.split("\n")[0].slice(0, 70);
      errors.push(`${file}: expected 1 match, found ${count} for: ${preview}`);
      continue;
    }
    text = text.replace(anchor, () => fix(newText));
  }
  if (ok) writes.push({ file, text });
}

if (errors.length) {
  console.error("\nNothing was changed. Problems found:\n");
  for (const message of errors) console.error(`  - ${message}`);
  process.exit(1);
}

for (const { file, text } of writes) {
  writeFileSync(file, text);
  console.log(`patched  ${file}`);
}

console.log("\nDone. Next:");
console.log("  1. copy nba.test.js into test/");
console.log("  2. npm test && npm run lint");
console.log("  3. npm run build:pages   (then check public/data/nba/consensus.json)");
console.log("  4. if NHL files were already tracked: git rm -r --cached public/nhl public/data/nhl");
