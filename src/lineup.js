// DraftKings NFL Classic lineup builder. Zero dependencies.
export const CAP = 50000;
const SHAPES = [{ QB: 1, RB: 3, WR: 3, TE: 1, DST: 1 }, { QB: 1, RB: 2, WR: 4, TE: 1, DST: 1 }, { QB: 1, RB: 2, WR: 3, TE: 2, DST: 1 }];
const OPENER_TUESDAY = Date.UTC(2026, 8, 8, 12); // update each season
const WEEK_MS = 7 * 86_400_000;

// Home stadiums [lat, lon, roofed]. Retractable roofs count as roofed.
export const STADIUMS = {
  ARI: [33.53, -112.26, 1], ATL: [33.76, -84.4, 1], BAL: [39.28, -76.62], BUF: [42.77, -78.79], CAR: [35.23, -80.85],
  CHI: [41.86, -87.62], CIN: [39.1, -84.52], CLE: [41.51, -81.7], DAL: [32.75, -97.09, 1], DEN: [39.74, -105.02],
  DET: [42.34, -83.05, 1], GB: [44.5, -88.06], HOU: [29.68, -95.41, 1], IND: [39.76, -86.16, 1], JAX: [30.32, -81.64],
  KC: [39.05, -94.48], LV: [36.09, -115.18, 1], LAC: [33.95, -118.34, 1], LAR: [33.95, -118.34, 1], MIA: [25.96, -80.24],
  MIN: [44.97, -93.26, 1], NE: [42.09, -71.26], NO: [29.95, -90.08, 1], NYG: [40.81, -74.07], NYJ: [40.81, -74.07],
  PHI: [39.9, -75.17], PIT: [40.45, -80.02], SF: [37.4, -121.97], SEA: [47.6, -122.33], TB: [27.98, -82.5],
  TEN: [36.17, -86.77], WAS: [38.91, -76.86]
};

export const nflWeek = (date = Date.now()) => Math.floor((new Date(date) - OPENER_TUESDAY) / WEEK_MS) + 1;
export const nameKey = (name) => `${name}`.toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b|[^a-z]/g, "");

export function weatherFactor(position, w) {
  if (!w) return 1;
  const passing = ["QB", "WR", "TE"].includes(position);
  let f = 1;
  if (w.wind >= 15 && passing) f *= w.wind >= 20 ? 0.85 : 0.92;
  if (w.precip >= 60) f *= passing ? 0.95 : position === "RB" ? 1.02 : 1;
  if (w.temp <= 20 && passing) f *= 0.97;
  if (position === "DST" && (w.wind >= 15 || w.precip >= 60)) f *= 1.05;
  return f;
}

export function injuryFactor(status = "") {
  const s = status.toLowerCase();
  if (/^(o|d|ir|out|doubtful|injured reserve|suspended|pup)$/.test(s)) return 0;
  return /^(q|questionable)$/.test(s) ? 0.9 : 1;
}

export function project(players, { weather = {}, injuries = {} } = {}) {
  return players.map((p) => {
    const reported = injuries[nameKey(p.name)];
    const injury = Math.min(injuryFactor(p.status), injuryFactor(reported));
    const w = weather[p.home];
    return {
      ...p,
      injury: injury === 1 ? "" : reported || p.status,
      weather: w || null,
      projection: Math.round(p.fppg * injury * weatherFactor(p.position, w) * 100) / 100
    };
  }).filter((p) => p.projection > 0 && p.salary > 0);
}

// best[k][s] = top lineup of exactly k players costing s hundred dollars.
function knapsack(players, k, cap) {
  const best = Array.from({ length: k + 1 }, () => new Array(cap + 1).fill(null));
  best[0][0] = { pts: 0, list: [] };
  for (const p of players) {
    const cost = Math.ceil(p.salary / 100);
    for (let n = k; n > 0; n -= 1) {
      for (let s = cap; s >= cost; s -= 1) {
        const prev = best[n - 1][s - cost];
        if (prev && (!best[n][s] || prev.pts + p.projection > best[n][s].pts)) {
          best[n][s] = { pts: prev.pts + p.projection, list: [...prev.list, p] };
        }
      }
    }
  }
  return best[k];
}

function combine(a, b) {
  const out = new Array(a.length).fill(null);
  a.forEach((x, i) => {
    if (!x) return;
    for (let j = 0; i + j < a.length; j += 1) {
      const y = b[j];
      if (y && (!out[i + j] || x.pts + y.pts > out[i + j].pts)) out[i + j] = { pts: x.pts + y.pts, list: [...x.list, ...y.list] };
    }
  });
  return out;
}

export function optimize(players) {
  let top = null;
  for (const shape of SHAPES) {
    const table = Object.entries(shape)
      .map(([pos, k]) => knapsack(players.filter((p) => p.position === pos), k, CAP / 100))
      .reduce(combine);
    for (const entry of table) if (entry && (!top || entry.pts > top.pts)) top = entry;
  }
  // DraftKings requires players from at least two games.
  if (!top || new Set(top.list.map((p) => p.home)).size < 2) return null;
  const order = ["QB", "RB", "WR", "TE", "DST"];
  const used = {};
  const lineup = top.list
    .sort((a, b) => order.indexOf(a.position) - order.indexOf(b.position) || b.salary - a.salary)
    .map((p) => {
      used[p.position] = (used[p.position] || 0) + 1;
      const flex = used[p.position] > SHAPES[1][p.position] - (p.position === "WR" ? 1 : 0);
      return { ...p, slot: flex ? "FLEX" : p.position };
    });
  return { lineup, salary: lineup.reduce((t, p) => t + p.salary, 0), projection: Math.round(top.pts * 100) / 100 };
}
