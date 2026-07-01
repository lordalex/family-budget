// Pure helpers ported from the design's logic (money/loc formatting, debt
// simulation and payoff math, season maps, palettes).

export function loc(v, lang) {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v[lang] != null ? v[lang] : v.en)
    : v;
}

export function money(n, lang) {
  const l = lang === 'fr' ? 'fr-CA' : 'en-CA';
  try {
    return new Intl.NumberFormat(l, { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(n);
  } catch {
    return '$' + Math.round(n);
  }
}

export function sumGroup(g) {
  return g.items.reduce((a, it) => a + it[1], 0);
}

// Months to pay off a single balance at a fixed monthly payment.
export function payoffN(b, apr, p) {
  const r = apr / 1200;
  if (b <= 0) return 0;
  if (r === 0) return p > 0 ? Math.ceil(b / p) : Infinity;
  if (p <= b * r) return Infinity;
  return Math.ceil(-Math.log(1 - (b * r) / p) / Math.log(1 + r));
}

// Avalanche simulation: pay minimums on all, throw `extra` (plus freed payments)
// at the highest-APR balance first. Returns total months + total interest.
export function simulate(debts, extra) {
  let ds = debts.map((d) => ({ bal: d.balance, apr: d.apr, pay: d.payment }));
  let month = 0, interest = 0;
  while (ds.some((d) => d.bal > 0.01) && month < 600) {
    month++;
    ds.forEach((d) => { if (d.bal > 0) { const i = d.bal * d.apr / 1200; d.bal += i; interest += i; } });
    let pool = extra;
    ds.forEach((d) => { if (d.bal > 0) { const pay = Math.min(d.pay, d.bal); d.bal -= pay; } else { pool += d.pay; } });
    const order = ds.filter((d) => d.bal > 0).sort((a, b) => b.apr - a.apr);
    for (const d of order) { if (pool <= 0.01) break; const pay = Math.min(pool, d.bal); d.bal -= pay; pool -= pay; }
  }
  return { months: ds.some((d) => d.bal > 0.01) ? Infinity : month, interest };
}

export const SEASON_MONTHS = { winter: [11, 0, 1], spring: [2, 3, 4], summer: [5, 6, 7], fall: [8, 9, 10] };
export const SEASON_HEX = { winter: '#60A5FA', spring: '#34D399', summer: '#FBBF24', fall: '#FB923C' };
export const SEASON_TINT = { winter: '#E8F1FE', spring: '#E6F8F0', summer: '#FEF6E0', fall: '#FDEEE2' };

export const MONTH_SEASON = (() => {
  const m = {};
  Object.keys(SEASON_MONTHS).forEach((k) => SEASON_MONTHS[k].forEach((mm) => { m[mm] = k; }));
  return m;
})();

export const COLOR_TINT = { '#0FAE78': '#E6F8F0', '#18B6D8': '#E0F5FA', '#4F46E5': '#ECEBFD', '#16A34A': '#E7F6EC', '#8B5CF6': '#F1ECFD', '#F59E0B': '#FEF3DC', '#FF6B5E': '#FFE9E6' };
export const tintOf = (c) => COLOR_TINT[c] || '#F1F2F8';

export const GROUP_PALETTE = ['#0FAE78', '#18B6D8', '#4F46E5', '#8B5CF6', '#F59E0B', '#FF6B5E', '#EC4899', '#14B8A6', '#F97316', '#6366F1'];
