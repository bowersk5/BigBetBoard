import { mkdir, readFile, writeFile } from "node:fs/promises";
import { nameKey, nflWeek, optimize, project, STADIUMS } from "../src/lineup.js";

const HISTORY = ".tracking/lineups.json";
const OUTPUT = "public/data/lineups.json";

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mozilla/5.0", accept: "application/json" } });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

async function fetchSlate(week) {
  const lobby = await getJson("https://www.draftkings.com/lobby/getcontests?sport=NFL");
  const group = (lobby.DraftGroups || [])
    .filter((g) => g.GameTypeId === 1 && nflWeek(g.StartDate) === week)
    .sort((a, b) => b.GameCount - a.GameCount)[0];
  if (!group) throw new Error(`No DraftKings Classic slate for week ${week}`);
  const data = await getJson(`https://api.draftkings.com/draftgroups/v1/draftgroups/${group.DraftGroupId}/draftables`);
  const players = new Map();
  for (const d of data.draftables || []) {
    if (d.isDisabled || !d.competition) continue;
    const [away, home] = d.competition.name.split("@").map((t) => t.trim());
    players.set(d.playerDkId, {
      name: d.displayName, position: d.position, team: d.teamAbbreviation, salary: d.salary,
      status: d.status === "None" ? "" : d.status, away, home, startsAt: d.competition.startTime,
      fppg: Number(d.draftStatAttributes?.find((a) => a.id === 90)?.value) || 0
    });
  }
  return [...players.values()];
}

async function fetchInjuries() {
  const data = await getJson("https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries");
  return Object.fromEntries((data.injuries || []).flatMap((t) => t.injuries || []).map((i) => [nameKey(i.athlete?.displayName), i.status]));
}

async function fetchWeather(players) {
  const games = new Map(players.map((p) => [p.home, p.startsAt]));
  const out = {};
  for (const [home, startsAt] of games) {
    const [lat, lon, roofed] = STADIUMS[home] || [];
    if (lat === undefined || roofed) continue;
    try {
      const data = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation_probability,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=UTC&forecast_days=10`);
      const i = data.hourly.time.indexOf(`${new Date(startsAt).toISOString().slice(0, 13)}:00`);
      if (i >= 0) out[home] = { temp: data.hourly.temperature_2m[i], precip: data.hourly.precipitation_probability[i], wind: data.hourly.wind_speed_10m[i] };
    } catch (error) {
      console.warn(`[lineup] weather unavailable for ${home}: ${error.message}`);
    }
  }
  return out;
}

async function main() {
  let history = {};
  try { history = JSON.parse(await readFile(HISTORY, "utf8")); } catch (e) { if (e.code !== "ENOENT") console.warn(e.message); }
  const week = nflWeek();
  const key = `2026-${week}`;
  const saved = history[key];
  // Once the first game in a saved lineup kicks off, that week is locked.
  const locked = saved && saved.lineup.some((p) => Date.parse(p.startsAt) <= Date.now());

  if (week >= 1 && week <= 18 && !locked) {
    try {
      const slate = (await fetchSlate(week)).filter((p) => Date.parse(p.startsAt) > Date.now());
      const warnings = [];
      const injuries = await fetchInjuries().catch(() => { warnings.push("ESPN injury report unavailable; using DraftKings statuses only."); return {}; });
      const weather = await fetchWeather(slate);
      const result = optimize(project(slate, { weather, injuries }));
      if (!result) throw new Error("Not enough eligible players to fill a lineup");
      history[key] = { week, generatedAt: new Date().toISOString(), warnings, ...result };
    } catch (error) {
      console.warn(`[lineup] keeping previous data: ${error.message}`);
    }
  }

  await mkdir(".tracking", { recursive: true });
  await mkdir("public/data", { recursive: true });
  await writeFile(HISTORY, JSON.stringify(history));
  await writeFile(OUTPUT, JSON.stringify(Object.values(history).sort((a, b) => b.week - a.week)));
}

main().catch((error) => console.warn(`[lineup] ${error.message}`));
