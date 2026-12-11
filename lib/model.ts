// Token radar, model "radar-3": one sealed snapshot in, one ranked board out.
//
// The board ranks protocols that record no token, by an implied launch
// value the model derives from the snapshot's own figures only:
//
//   multiple   = the category's median market-cap-to-TVL ratio among
//                live-token protocols, shrunk toward the global median:
//                (n x category median + K x global median) / (n + K),
//                K = 4. A category with many live tokens speaks for
//                itself; a category with one or two is mostly the
//                global median with a nudge from its own sample. The
//                raw category median is capped at 1.0x before shrinking,
//                so one wild sample cannot set the multiple. Categories
//                with no live token at all use the global median.
//                The market, not a hardcoded number, sets the multiple.
//   base       = tvl_usd x multiple
//   growth     = clamp(change_7d, -50, 100) per cent, unknown counts as 0
//   growthMult = 1 + 0.35 x growth / 100
//   seasoning  = 0.75 + 0.25 x min(age_days, 1095) / 1095; unknown age 0.85
//                (a protocol that has run longer with no token yet has a
//                longer track record behind its launch value)
//   breadth    = 1 + 0.03 x min(chains - 1, 4)
//                (TVL spread across more chains is worth a little more)
//   implied    = max(1, round(base x growthMult x seasoning x breadth))
//
//   range      = the same product with the multiple replaced by the
//                category's 25th and 75th percentile multiples, expressed
//                as a ratio to the category's own median and applied to
//                the shrunk multiple (the low ratio clamped to 0.05..1,
//                the high ratio to 1..5). The range is the honest spread
//                of what live tokens like this one are worth — a wide
//                range means the category's market disagrees with
//                itself. A category with fewer than two live tokens has
//                no spread of its own to show, so it takes the global
//                spread instead of a zero-width range.
//
// Nothing here names a protocol: the same function scores every row, and
// every multiplier is computed from the snapshot at run time.
//
// The board covers the snapshot's whole watchlist (the floor, never the
// ceiling) and adds pre-token protocols below the floor, ranked by the
// same implied value. Live-token protocols are kept apart and shown with
// the market's own values, never mixed into the ranked board.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  seasoning_floor: number;
  seasoning_range: number;
  seasoning_days: number;
  unknown_age_factor: number;
  breadth_step: number;
  breadth_max_steps: number;
  multiple_floor: number;
  multiple_cap: number;
  shrinkage_prior: number;
  range_low_ratio_min: number;
  range_high_ratio_max: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.35,
  growth_floor: -50,
  growth_cap: 100,
  seasoning_floor: 0.75,
  seasoning_range: 0.25,
  seasoning_days: 1095,
  unknown_age_factor: 0.85,
  breadth_step: 0.03,
  breadth_max_steps: 4,
  multiple_floor: 0.05,
  multiple_cap: 1.0,
  shrinkage_prior: 4,
  range_low_ratio_min: 0.05,
  range_high_ratio_max: 5,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many pre-token protocols below the watchlist floor the early radar carries. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  model: {
    multiple: number;
    multiple_source: string;
    multiple_p25: number;
    multiple_p75: number;
    category_samples: number;
    growth_pct: number;
    growth_multiplier: number;
    seasoning_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  multiple: number;
  multiple_source: string;
  multiple_p25: number;
  multiple_p75: number;
  category_samples: number;
  growth_multiplier: number;
  seasoning_multiplier: number;
  breadth_multiplier: number;
  why: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_to_tvl: number | null;
}

/** One category's multiple table row for the model tab. */
export interface CategoryMultiple {
  category: string;
  samples: number;
  median: number;
  p25: number;
  p75: number;
  multiple: number;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  global_multiple: number;
  global_p25: number;
  global_p75: number;
  category_multiples: Record<string, number>;
  category_table: CategoryMultiple[];
  board_medians: { tvl_usd: number; growth_pct: number; age_days: number; chains: number };
  watchlist: string[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a sorted list of numbers; null when the list is empty. */
function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The q-th quantile of a list of numbers by linear interpolation; null when empty. */
export function quantile(values: number[], q: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Categories the watchlist rule treats as wrapped, staked or bridged products of a token that trades. */
const EXCLUDED_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

/** Exchange names a wrapped or staked product's name must not begin with. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word wrapped, staked or staking anywhere in the name. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/**
 * Whether a protocol is one the board may rank: pre-token, and not a
 * wrapped, staked or bridged product of a token that already trades.
 * This is the watchlist rule, applied to every row so the board's
 * definition of "still to come" matches the house's own.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) return false;
  return true;
}

/** The market multiples: one median mcap/TVL per category, plus the global one. */
export interface Multiples {
  global: number;
  globalLowRatio: number;
  globalHighRatio: number;
  byCategory: Map<string, { multiple: number; n: number; lowRatio: number; highRatio: number }>;
}

/**
 * Shrinkage: (n x value + K x prior) / (n + K). A category with many
 * live tokens keeps its own figure; a thin one is pulled toward the
 * global figure, so one wild sample cannot set the multiple.
 */
function shrink(value: number, prior: number, n: number, k: number): number {
  return (n * value + k * prior) / (n + k);
}

/**
 * A quartile's ratio to its own median, clamped so the low side never
 * exceeds the point value and the high side never exceeds five times it.
 * The ratio carries the category's spread; applying it to the shrunk
 * multiple keeps the range honest and always containing the point value.
 */
function spreadRatios(values: number[], model: ModelConstants): { low: number; high: number } {
  const med = median(values) ?? 0;
  if (med <= 0) return { low: 1, high: 1 };
  const p25 = quantile(values, 0.25) ?? med;
  const p75 = quantile(values, 0.75) ?? med;
  const low = Math.min(1, Math.max(model.range_low_ratio_min, p25 / med));
  const high = Math.min(model.range_high_ratio_max, Math.max(1, p75 / med));
  return { low, high };
}

export function marketMultiples(snapshot: Snapshot, model: ModelConstants = MODEL): Multiples {
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.tvl_usd > 0);
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const globalRaw = median(ratios) ?? 0.2;
  const global = Math.min(model.multiple_cap, Math.max(model.multiple_floor, globalRaw));
  const globalSpread = spreadRatios(ratios, model);
  const perCategory = new Map<string, number[]>();
  for (const p of live) {
    if (p.category === null) continue;
    const list = perCategory.get(p.category) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    perCategory.set(p.category, list);
  }
  const byCategory = new Map<string, { multiple: number; n: number; lowRatio: number; highRatio: number }>();
  for (const [category, values] of perCategory) {
    const n = values.length;
    const catMedian = Math.min(model.multiple_cap, median(values) ?? globalRaw);
    const multiple = Math.min(
      model.multiple_cap,
      Math.max(model.multiple_floor, shrink(catMedian, global, n, model.shrinkage_prior)),
    );
    const spread = n >= 2 ? spreadRatios(values, model) : globalSpread;
    byCategory.set(category, { multiple, n, lowRatio: spread.low, highRatio: spread.high });
  }
  return { global, globalLowRatio: globalSpread.low, globalHighRatio: globalSpread.high, byCategory };
}

/** The multiple one protocol gets, and where it came from. */
export function multipleFor(
  p: SnapshotProtocol,
  multiples: Multiples,
): { multiple: number; source: string; n: number; p25: number; p75: number } {
  if (p.category !== null) {
    const m = multiples.byCategory.get(p.category);
    if (m !== undefined) {
      return {
        multiple: m.multiple,
        source: `${p.category} median, ${m.n} live token${m.n === 1 ? '' : 's'}, shrunk toward the global median`,
        n: m.n,
        p25: m.multiple * m.lowRatio,
        p75: m.multiple * m.highRatio,
      };
    }
  }
  return {
    multiple: multiples.global,
    source: 'all live tokens median',
    n: 0,
    p25: multiples.global * multiples.globalLowRatio,
    p75: multiples.global * multiples.globalHighRatio,
  };
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  multiples: Multiples,
  model: ModelConstants = MODEL,
): {
  implied: number;
  impliedLow: number;
  impliedHigh: number;
  multiple: number;
  multipleSource: string;
  multipleP25: number;
  multipleP75: number;
  categorySamples: number;
  growthPct: number;
  growthMult: number;
  seasoningMult: number;
  breadthMult: number;
  age: number | null;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const { multiple, source, n, p25, p75 } = multipleFor(protocol, multiples);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const seasoningMult =
    age === null
      ? model.unknown_age_factor
      : model.seasoning_floor + (Math.min(Math.max(age, 0), model.seasoning_days) / model.seasoning_days) * model.seasoning_range;
  const breadthMult = 1 + model.breadth_step * Math.min(Math.max(protocol.chains.length - 1, 0), model.breadth_max_steps);
  const rest = growthMult * seasoningMult * breadthMult;
  const base = protocol.tvl_usd * multiple;
  const implied = Math.max(1, Math.round(base * rest));
  const impliedLow = Math.max(1, Math.round(protocol.tvl_usd * p25 * rest));
  const impliedHigh = Math.max(1, Math.round(protocol.tvl_usd * p75 * rest));
  return {
    implied,
    impliedLow,
    impliedHigh,
    multiple,
    multipleSource: source,
    multipleP25: p25,
    multipleP75: p75,
    categorySamples: n,
    growthPct,
    growthMult,
    seasoningMult,
    breadthMult,
    age,
  };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const multiples = marketMultiples(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names is on the board.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: rankable protocols below the floor, by implied value.
  // They are scored by the same model, so the board's tail is the model's
  // own ranking, not a TVL sort.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .map((p) => ({ p, v: impliedValue(p, snapshot.as_of, multiples, model) }))
    .sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0))
    .slice(0, EARLY_ROWS)
    .map((s) => s.p);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, multiples, model);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    implied_low_usd: s.v.impliedLow,
    implied_high_usd: s.v.impliedHigh,
    model: {
      multiple: round4(s.v.multiple),
      multiple_source: s.v.multipleSource,
      multiple_p25: round4(s.v.multipleP25),
      multiple_p75: round4(s.v.multipleP75),
      category_samples: s.v.categorySamples,
      growth_pct: s.v.growthPct,
      growth_multiplier: round4(s.v.growthMult),
      seasoning_multiplier: round4(s.v.seasoningMult),
      breadth_multiplier: round4(s.v.breadthMult),
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
export function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
export function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The gas a farm position costs over its hold: the first transaction, then about $2 a week. */
export function farmGasUsd(capital: number, holdDays: number): number {
  const first = capital >= 150 ? 8 : 4;
  return first + 2 * Math.ceil(holdDays / 7);
}

/** The category's one action, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Lend $${capital} of USDC on ${name} (${chain}) and leave the deposit earning.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Add $${capital} of liquidity to ${name}'s deepest pool on ${chain} and leave it in range.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Post $${capital} of USDC as margin on ${name} and open one small hedged trade.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and take one small position in an open market.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('onchain capital')) return `Deposit $${capital} into a ${name} vault on ${chain} and hold the vault shares.`;
  if (c.includes('stable')) return `Mint or hold $${capital} of the stable asset ${name} issues on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('basis')) return `Deposit $${capital} into ${name}'s basis vault on ${chain} and hold the position.`;
  if (c.includes('options')) return `Deposit $${capital} as collateral on ${name} and write or buy one small option.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains,
 * TVL, age), never from a hand-written list of names. No step promises a
 * token: farming is positioning, not a guarantee of any launch.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Set up a fresh wallet holding only the funds you plan to farm, and store its seed phrase offline, never in a screenshot or a chat.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Do one real action on the protocol each week, such as a deposit, a borrow, a swap or a vote, so the wallet shows steady use.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Keep the position open for at least ${hold} days, so the activity spans more than one of the protocol's snapshots.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own rewards page from its official site and claim only through the link it publishes.`,
      cost: 'free to check, and never pay a fee to claim',
      time: '10 minutes',
    },
    {
      text: `Log the wallet, the dates and every transaction hash, so you can repeat the position, prove the activity or unwind it cleanly.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_to_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** One row's "why this rank": short reasons drawn from its own figures against the board's medians. */
export function whyStrings(
  row: BoardRow,
  medians: { tvl_usd: number; growth_pct: number; age_days: number; chains: number },
  globalMultiple: number,
): string[] {
  const reasons: string[] = [];
  const tvlRatio = row.tvl_usd / medians.tvl_usd;
  const multRatio = row.model.multiple / globalMultiple;
  if (tvlRatio >= 2) {
    reasons.push(`TVL $${Math.round(row.tvl_usd / 1e6)}M is ${tvlRatio.toFixed(1)}x the board median of $${Math.round(medians.tvl_usd / 1e6)}M — the value starts here.`);
  } else if (tvlRatio <= 0.5) {
    reasons.push(`TVL $${Math.round(row.tvl_usd / 1e6)}M is below the board median of $${Math.round(medians.tvl_usd / 1e6)}M — the rank rests on its multiple and growth, not size.`);
  } else {
    reasons.push(`TVL $${Math.round(row.tvl_usd / 1e6)}M is close to the board median of $${Math.round(medians.tvl_usd / 1e6)}M.`);
  }
  if (multRatio >= 1.5) {
    reasons.push(
      `Its multiple ${row.model.multiple.toFixed(2)}x is ${multRatio.toFixed(1)}x the global median of ${globalMultiple.toFixed(2)}x — the market prices ${row.category ?? 'this kind of protocol'} richly.`,
    );
  } else if (multRatio <= 0.6) {
    reasons.push(
      `Its multiple ${row.model.multiple.toFixed(2)}x is below the global median of ${globalMultiple.toFixed(2)}x — a conservative multiple holds the value down.`,
    );
  } else {
    reasons.push(`Its multiple ${row.model.multiple.toFixed(2)}x is near the global median of ${globalMultiple.toFixed(2)}x.`);
  }
  const g = row.model.growth_pct;
  if (g >= 10) {
    reasons.push(`TVL grew +${g.toFixed(1)}% in seven days, against a board median of ${medians.growth_pct.toFixed(1)}%.`);
  } else if (g <= -20) {
    reasons.push(`TVL fell ${g.toFixed(1)}% in seven days, against a board median of ${medians.growth_pct.toFixed(1)}% — the model marks it down.`);
  }
  if (row.age_days !== null && row.age_days >= 730) {
    reasons.push(`Listed ${row.age_days} days ago — a long track record with no token yet.`);
  } else if (row.age_days !== null && row.age_days < 90) {
    reasons.push(`Listed only ${row.age_days} days ago — a young protocol, so the seasoning factor is small.`);
  }
  if (row.chains.length >= 4) {
    reasons.push(`Deployed on ${row.chains.length} chains, wider than most of the board.`);
  }
  return reasons.slice(0, 4);
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow, why: string[]): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    implied_low_usd: row.implied_low_usd,
    implied_high_usd: row.implied_high_usd,
    multiple: row.model.multiple,
    multiple_source: row.model.multiple_source,
    multiple_p25: row.model.multiple_p25,
    multiple_p75: row.model.multiple_p75,
    category_samples: row.model.category_samples,
    growth_multiplier: row.model.growth_multiplier,
    seasoning_multiplier: row.model.seasoning_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    why,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const multiples = marketMultiples(snapshot, model);
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const categoryMultiples: Record<string, number> = {};
  const categoryTable: CategoryMultiple[] = [];
  for (const [k, v] of [...multiples.byCategory.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    categoryMultiples[k] = round4(v.multiple);
  }
  // The multiple table: raw medians and quartiles beside the shrunk multiple the model uses.
  const liveByCat = new Map<string, number[]>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.tvl_usd <= 0 || p.category === null) continue;
    const list = liveByCat.get(p.category) ?? [];
    list.push(p.mcap_usd / p.tvl_usd);
    liveByCat.set(p.category, list);
  }
  for (const [category, values] of [...liveByCat.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const used = multiples.byCategory.get(category);
    categoryTable.push({
      category,
      samples: values.length,
      median: round4(Math.min(model.multiple_cap, median(values) ?? 0)),
      p25: round4(quantile(values, 0.25) ?? 0),
      p75: round4(quantile(values, 0.75) ?? 0),
      multiple: used !== undefined ? round4(used.multiple) : round4(multiples.global),
    });
  }
  const tvls = board.map((r) => r.tvl_usd).sort((a, b) => a - b);
  const growths = board.map((r) => r.model.growth_pct).sort((a, b) => a - b);
  const ages = board.map((r) => r.age_days ?? 0).sort((a, b) => a - b);
  const chainCounts = board.map((r) => r.chains.length).sort((a, b) => a - b);
  const medians = {
    tvl_usd: median(tvls) ?? 0,
    growth_pct: median(growths) ?? 0,
    age_days: median(ages) ?? 0,
    chains: median(chainCounts) ?? 1,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_multiple: round4(multiples.global),
    global_p25: round4(multiples.global * multiples.globalLowRatio),
    global_p75: round4(multiples.global * multiples.globalHighRatio),
    category_multiples: categoryMultiples,
    category_table: categoryTable,
    board_medians: medians,
    watchlist: snapshot.watchlist,
    rows: board.map((r) => radarRow(r, whyStrings(r, medians, multiples.global))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!Number.isSafeInteger(r.implied_low_usd) || r.implied_low_usd <= 0) return `${r.slug} has implied low ${r.implied_low_usd}`;
    if (!Number.isSafeInteger(r.implied_high_usd) || r.implied_high_usd <= 0) return `${r.slug} has implied high ${r.implied_high_usd}`;
    if (r.implied_low_usd > r.implied_value_usd || r.implied_value_usd > r.implied_high_usd) {
      return `${r.slug} has a range that does not contain its implied value`;
    }
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
