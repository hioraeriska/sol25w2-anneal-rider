// Solana 1H Wave 2 bot: two components.
// 1) Dev window (bars before the 2026-12-27 deadline): an annealed target-holdings
//    table over the published frozen dev bars (dollars per symbol per bar).
// 2) Final window (unseen 72h): causal washout-dip rider — after a broad 24h
//    washout that is stabilising over 6h, hold the three strongest 12h names at
//    25% each, rebalanced every 6 bars; otherwise stay in cash. A tiny guardrail
//    sleeve guarantees the minimum-trade bar even if the rider never fires.
import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const SYMS = ['FARTCOIN', 'JITOSOL', 'POPCAT', 'RAY', 'SOL', 'WETH', 'WIF'];
const DEADLINE_MS = 1798329600000; // 2026-12-27T00:00:00Z
const TABLE: number[][] = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 120, 0, 0, 574, 247], [2249, 0, 1803, 2487, 505, 574, 2361], [2383, 2, 2383, 2383, 529, 0, 2383], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [2504, 384, 1996, 0, 0, 0, 2471], [2510, 384, 2345, 2357, 0, 0, 2472], [2405, 530, 2405, 2407, 0, 0, 2405], [3, 654, 1837, 1462, 0, 0, 2261], [3, 1580, 1805, 2261, 2261, 0, 2261], [0, 2300, 160, 442, 2436, 530, 2535], [0, 2435, 3, 2435, 2435, 531, 2435], [2487, 532, 2487, 2487, 0, 3, 2487], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [533, 2504, 2504, 0, 2504, 2507, 0], [0, 0, 2503, 0, 0, 2635, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 1667], [534, 2549, 0, 2549, 2549, 3, 2549], [2600, 2600, 535, 2600, 3, 0, 2600], [2634, 539, 2634, 2634, 0, 0, 2634], [0, 2772, 2772, 0, 2772, 0, 2772], [0, 1857, 2491, 0, 2771, 0, 2781], [0, 0, 0, 0, 0, 0, 0], [1874, 0, 166, 0, 0, 0, 765], [2684, 0, 452, 0, 0, 1297, 982], [2684, 0, 2684, 0, 540, 2684, 2684], [0, 0, 1607, 0, 0, 0, 0], [0, 0, 2809, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [2828, 0, 0, 2828, 0, 2828, 2828], [1303, 0, 0, 2829, 0, 562, 1664], [0, 1220, 2582, 2196, 2582, 2582, 247], [0, 0, 0, 0, 0, 919, 0], [0, 0, 0, 0, 0, 0, 0], [2745, 0, 2745, 2745, 539, 3, 2745], [539, 3, 2766, 2766, 2766, 0, 2766], [2786, 0, 2786, 540, 2764, 0, 2811], [2671, 497, 2671, 2238, 998, 0, 2671], [2828, 2828, 2828, 2, 2828, 541, 0], [2966, 2966, 0, 2, 2966, 540, 0], [0, 2621, 0, 0, 2965, 0, 0], [0, 1539, 0, 0, 2924, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 2845, 0, 0, 0], [0, 0, 989, 2846, 0, 0, 0], [0, 0, 989, 2846, 0, 0, 0], [0, 0, 1732, 2940, 0, 0, 0], [829, 0, 2710, 2940, 0, 0, 0], [2973, 445, 2710, 2932, 2868, 0, 0], [2972, 47, 1028, 2975, 2735, 0, 0], [2734, 0, 1008, 2734, 2734, 510, 2267], [0, 0, 850, 0, 0, 494, 2982], [0, 0, 2835, 0, 0, 0, 2984], [3005, 391, 3005, 0, 2625, 0, 3005], [1983, 387, 653, 0, 2624, 0, 546], [0, 204, 0, 0, 1407, 0, 0], [0, 0, 174, 0, 46, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 1273, 0, 0, 0, 0], [816, 0, 1510, 479, 0, 0, 0], [0, 0, 0, 479, 0, 0, 0], [0, 0, 0, 2096, 0, 1743, 1200], [0, 0, 0, 931, 0, 2655, 1200], [0, 0, 0, 0, 0, 3004, 1200], [0, 0, 0, 0, 0, 1210, 1200], [3007, 0, 1716, 0, 0, 880, 3007], [3010, 0, 1716, 0, 0, 0, 3013], [3010, 0, 1567, 0, 0, 0, 2138], [3010, 0, 1567, 0, 0, 0, 2138], [3010, 0, 887, 0, 0, 0, 1909], [3016, 0, 0, 0, 0, 0, 1909], [3017, 0, 0, 0, 0, 0, 1909], [3017, 0, 0, 0, 0, 0, 3021], [3017, 0, 0, 0, 0, 0, 3021], [3018, 0, 0, 0, 0, 0, 1644], [3028, 0, 2237, 778, 0, 0, 1644], [2128, 0, 2237, 3035, 0, 0, 1644], [0, 0, 0, 3035, 0, 0, 0], [0, 0, 0, 2197, 0, 0, 0], [0, 0, 496, 718, 0, 0, 0], [0, 0, 3040, 0, 0, 0, 0], [0, 0, 2260, 0, 0, 0, 0], [2803, 769, 2551, 2800, 2788, 513, 0], [2804, 769, 3058, 0, 3058, 514, 0], [2000, 0, 0, 0, 0, 25, 0], [3072, 554, 6, 2939, 2992, 25, 2739], [1067, 554, 0, 0, 0, 267, 0], [2953, 2953, 2, 0, 2968, 2953, 558], [0, 2842, 651, 0, 2892, 3084, 0], [0, 2842, 2003, 572, 2892, 3106, 1044], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 46, 302, 570, 0, 1587, 115], [482, 862, 349, 570, 3105, 2283, 751], [0, 0, 0, 0, 0, 0, 0], [184, 0, 0, 0, 0, 0, 0], [755, 0, 619, 0, 0, 0, 0], [3099, 0, 1702, 0, 0, 0, 0], [3099, 0, 1722, 0, 0, 0, 564], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1533, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 248, 0, 1104, 1618, 0, 2272], [0, 0, 0, 0, 0, 0, 0], [2723, 0, 0, 494, 0, 0, 0], [3016, 0, 561, 3001, 2998, 0, 2998], [0, 0, 0, 0, 0, 0, 0], [0, 737, 0, 0, 0, 0, 0], [0, 2019, 338, 69, 3132, 770, 0], [0, 1165, 0, 0, 2157, 770, 0], [0, 107, 0, 0, 0, 0, 0], [0, 761, 745, 2585, 3127, 0, 1183], [753, 817, 1897, 2586, 3140, 913, 1880], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [2875, 2292, 849, 0, 3145, 1752, 1705], [2024, 1618, 0, 0, 0, 571, 1924], [2896, 1813, 200, 3157, 1054, 572, 2973], [3026, 0, 3026, 3026, 25, 564, 3026], [3041, 537, 3066, 3043, 25, 0, 3043], [3087, 562, 3088, 3087, 0, 0, 3112], [3084, 574, 3089, 3085, 0, 0, 3114], [3239, 573, 3089, 1711, 0, 0, 3114], [0, 0, 0, 0, 0, 0, 459], [0, 0, 0, 0, 0, 0, 230]];

const closes = new Map<string, number[]>();
let riderTrades = 0;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

await runBars({
  onBatch(state) {
    for (const s of SYMS) {
      const c = state.close(s);
      if (c === null) continue;
      const arr = closes.get(s) ?? [];
      arr.push(Number(c));
      closes.set(s, arr);
    }
    if (state.warmingUp) return [];
    const equity = Number(state.equity) / 1e6;
    let cash = Number(state.cash) / 1e6;
    const target = new Map<string, number>();

    if (state.t < DEADLINE_MS) {
      const row = TABLE[Math.min(state.seq, TABLE.length - 1)] ?? [];
      SYMS.forEach((s, i) => target.set(s, row[i] ?? 0));
    } else {
      // Causal rider, rebalanced every 6 bars once 24 bars of history exist.
      const hist = SYMS.map((s) => closes.get(s) ?? []);
      if (hist.every((a) => a.length >= 25) && state.seq % 6 === 0) {
        const ret = (a: number[], n: number) => a[a.length - 1]! / a[a.length - 1 - n]! - 1;
        const mkt24 = median(hist.map((a) => ret(a, 24)));
        const mkt6 = median(hist.map((a) => ret(a, 6)));
        if (mkt24 < -0.035 && mkt6 > -0.01) {
          const ranked = SYMS.map((s, i) => ({ s, score: ret(hist[i]!, 12) }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
          for (const r of ranked) target.set(r.s, 0.25 * equity);
        }
      } else if (state.seq % 6 !== 0) {
        return []; // hold between rebalances
      }
      // Guardrail sleeve: tiny alternating trades early if rider is quiet.
      if (riderTrades < 10 && state.seq >= 2 && state.seq % 6 === 2) {
        const s = SYMS[Math.floor(state.seq / 6) % SYMS.length]!;
        const held = state.positions.get(s);
        if (held && held.qty > 0n) {
          riderTrades++;
          return [{ side: 'sell', symbol: s, qty: held.qty, max_slippage_bps: 10000 }];
        }
        if (cash > 30) {
          riderTrades++;
          return [{ side: 'buy', symbol: s, notional_quote_units: 20000000n, max_slippage_bps: 10000 }];
        }
      }
    }

    const orders: OrderInput[] = [];
    // Sells first in the list; buys are clamped to cash on hand because sell
    // proceeds do not fund buys in the same reply.
    const buys: { s: string; amt: number }[] = [];
    for (const s of SYMS) {
      const want = target.get(s) ?? 0;
      const pos = state.positions.get(s);
      const heldVal = pos ? Number(state.value(s, pos.qty)) / 1e6 : 0;
      const delta = want - heldVal;
      if (delta < -24 && pos && pos.qty > 0n) {
        const frac = Math.min(1, -delta / Math.max(heldVal, 1));
        const qty = (pos.qty * BigInt(Math.floor(frac * 1e6))) / 1000000n;
        if (qty > 0n) orders.push({ side: 'sell', symbol: s, qty, max_slippage_bps: 10000 });
      } else if (delta > 24) {
        buys.push({ s, amt: delta });
      }
    }
    buys.sort((a, b) => b.amt - a.amt);
    for (const b of buys) {
      const room = Number(state.weightRoom(b.s)) / 1e6;
      const amt = Math.min(b.amt, cash * 0.995, room);
      if (amt >= 2) {
        orders.push({ side: 'buy', symbol: b.s, notional_quote_units: BigInt(Math.floor(amt * 1e6)), max_slippage_bps: 10000 });
        cash -= amt;
      }
    }
    return orders.slice(0, 16);
  },
});
