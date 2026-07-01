import { useEffect, useRef, useState } from 'react';
import { DICT, MONTHS, MONTHS_FULL } from './lib/i18n.js';
import {
  defaultIncome, defaultPlan, defaultGoals, defaultDebts, defaultAssets,
  defaultSinking, DEFAULT_ALLOC, DEFAULT_RETURN_RATE,
} from './lib/defaults.js';
import {
  loc as locOf, money as moneyOf, sumGroup, payoffN, simulate,
  SEASON_MONTHS, SEASON_HEX, SEASON_TINT, MONTH_SEASON, tintOf, GROUP_PALETTE,
} from './lib/compute.js';
import { loadState, saveSlice, askHelper } from './lib/api.js';
import { css } from './lib/css.js';

const newId = (p) => p + Date.now();

export default function App() {
  // Persisted slices (null → fall back to a default seed, exactly like the design).
  const [lang, setLangState] = useState('en');
  const [income, setIncomeState] = useState(null);
  const [plan, setPlanState] = useState(null);
  const [goals, setGoalsState] = useState(null);
  const [debts, setDebtsState] = useState(null);
  const [assets, setAssetsState] = useState(null);
  const [sinking, setSinkingState] = useState(null);
  const [alloc, setAllocState] = useState(null);
  const [actuals, setActualsState] = useState({});
  const [returnRate, setReturnRate] = useState(DEFAULT_RETURN_RATE);
  const [messages, setMessagesState] = useState([]);

  // Ephemeral UI state.
  const [scope, setScope] = useState('month');
  const [monthIdx, setMonthIdx] = useState(new Date().getMonth());
  const [season, setSeason] = useState('summer');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const threadRef = useRef(null);
  const lastSig = useRef('');

  // ---- load persisted state once ----
  useEffect(() => {
    loadState().then((s) => {
      if (s.lang === 'fr' || s.lang === 'en') setLangState(s.lang);
      if (Array.isArray(s.messages)) setMessagesState(s.messages);
      if (s.income) setIncomeState(s.income);
      if (s.plan) setPlanState(s.plan);
      if (s.goals) setGoalsState(s.goals);
      if (s.debts) setDebtsState(s.debts);
      if (s.assets) setAssetsState(s.assets);
      if (s.sinking) setSinkingState(s.sinking);
      if (s.alloc) setAllocState(s.alloc);
      if (s.actuals) setActualsState(s.actuals);
      if (s.returnRate != null) setReturnRate(Number(s.returnRate) || DEFAULT_RETURN_RATE);
    }).catch(() => {});
  }, []);

  // ---- auto-scroll chat thread ----
  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    const sig = messages.length + ':' + busy;
    if (sig !== lastSig.current) { lastSig.current = sig; el.scrollTop = el.scrollHeight; }
  }, [messages.length, busy]);

  // ---- getters with default fallback ----
  const getIncome = () => income || defaultIncome();
  const getPlan = () => plan || defaultPlan();
  const getGoals = () => goals || defaultGoals();
  const getDebts = () => debts || defaultDebts();
  const getAssets = () => assets || defaultAssets();
  const getSinking = () => sinking || defaultSinking();
  const getAlloc = () => alloc || DEFAULT_ALLOC;

  const money = (n) => moneyOf(n, lang);
  const L = (v) => locOf(v, lang);
  const t = DICT[lang] || DICT.en;

  // ---- persisting setters ----
  const setLang = (l) => { setLangState(l); saveSlice('lang', l); };
  const setIncome = (i) => { setIncomeState(i); saveSlice('income', i); };
  const setPlan = (p) => { setPlanState(p); saveSlice('plan', p); };
  const setGoals = (g) => { setGoalsState(g); saveSlice('goals', g); };
  const setDebts = (d) => { setDebtsState(d); saveSlice('debts', d); };
  const setAssets = (a) => { setAssetsState(a); saveSlice('assets', a); };
  const setSinking = (s) => { setSinkingState(s); saveSlice('sinking', s); };
  const saveMessages = (m) => { setMessagesState(m); saveSlice('messages', m); };

  // ---- income handlers ----
  const cloneIncome = () => getIncome().map((it) => it.slice());
  const editIncome = (ii, field, val) => { const i = cloneIncome(); if (field === 'name') i[ii][0] = val; else i[ii][1] = Math.max(0, Math.round(Number(val) || 0)); setIncome(i); };
  const addIncome = () => { const i = cloneIncome(); i.push([t.newIncome, 0]); setIncome(i); };
  const removeIncome = (ii) => { const i = cloneIncome(); i.splice(ii, 1); setIncome(i); };

  // ---- plan (expense group) handlers ----
  const clonePlan = () => getPlan().map((g) => ({ group: g.group, color: g.color, items: g.items.map((it) => it.slice()) }));
  const editCat = (gi, ii, field, val) => { const p = clonePlan(); if (field === 'name') p[gi].items[ii][0] = val; else p[gi].items[ii][1] = Math.max(0, Math.round(Number(val) || 0)); setPlan(p); };
  const addCat = (gi) => { const p = clonePlan(); p[gi].items.push([t.newItem, 0]); setPlan(p); };
  const removeCat = (gi, ii) => { const p = clonePlan(); p[gi].items.splice(ii, 1); setPlan(p); };
  const editGroupName = (gi, val) => { const p = clonePlan(); p[gi].group = val; setPlan(p); };
  const addGroup = () => { const p = clonePlan(); const c = GROUP_PALETTE[p.length % GROUP_PALETTE.length]; p.push({ group: t.newCategory, color: c, items: [[t.newItem, 0]] }); setPlan(p); };
  const removeGroup = (gi) => { const p = clonePlan(); p.splice(gi, 1); setPlan(p); };

  // ---- goals handlers ----
  const editGoal = (id, field, val) => {
    const gs = getGoals().map((g) => ({ ...g })); const g = gs.find((x) => x.id === id); if (!g) return;
    if (field === 'name' || field === 'note') g[field] = val;
    else if (field === 'priority') g.priority = !g.priority;
    else g[field] = Math.max(0, Math.round(Number(val) || 0));
    setGoals(gs);
  };
  const addGoal = () => { const gs = getGoals().map((g) => ({ ...g })); gs.push({ id: newId('g'), name: t.newGoal, kind: 'save', priority: false, monthly: 0, target: 1000, saved: 0, color: '#8B5CF6', note: '' }); setGoals(gs); };
  const removeGoal = (id) => setGoals(getGoals().filter((g) => g.id !== id));

  // ---- debt handlers ----
  const cloneDebts = () => getDebts().map((d) => ({ ...d }));
  const editDebt = (id, field, val) => { const ds = cloneDebts(); const d = ds.find((x) => x.id === id); if (!d) return; if (field === 'name') d.name = val; else if (field === 'apr') d.apr = Math.max(0, Number(val) || 0); else d[field] = Math.max(0, Math.round(Number(val) || 0)); setDebts(ds); };
  const addDebt = () => { const ds = cloneDebts(); ds.push({ id: newId('d'), name: t.newDebt, balance: 1000, apr: 19.99, minPayment: 25, payment: 50, color: '#6366F1' }); setDebts(ds); };
  const removeDebt = (id) => setDebts(getDebts().filter((d) => d.id !== id));

  // ---- assets handlers ----
  const cloneAssets = () => getAssets().map((a) => ({ ...a }));
  const editAsset = (i, field, val) => { const a = cloneAssets(); if (field === 'name') a[i].name = val; else if (field === 'invest') a[i].invest = !a[i].invest; else a[i].amt = Math.max(0, Math.round(Number(val) || 0)); setAssets(a); };
  const addAsset = () => { const a = cloneAssets(); a.push({ name: t.newAsset, amt: 0, color: '#14B8A6', invest: true }); setAssets(a); };
  const removeAsset = (i) => { const a = cloneAssets(); a.splice(i, 1); setAssets(a); };

  // ---- sinking funds handlers ----
  const cloneSinking = () => getSinking().map((s) => ({ ...s }));
  const editSink = (i, field, val) => { const s = cloneSinking(); if (field === 'name') s[i].name = val; else s[i].annual = Math.max(0, Math.round(Number(val) || 0)); setSinking(s); };
  const addSink = () => { const s = cloneSinking(); s.push({ name: t.newSink, annual: 0 }); setSinking(s); };
  const removeSink = (i) => { const s = cloneSinking(); s.splice(i, 1); setSinking(s); };

  // ---- actuals handlers ----
  const setActual = (idx, field, val) => {
    const a = JSON.parse(JSON.stringify(actuals));
    const v = (val === '' || val == null) ? null : Math.max(0, Math.round(Number(val) || 0));
    a[idx] = a[idx] || {};
    if (v == null) delete a[idx][field]; else a[idx][field] = v;
    if (a[idx] && a[idx].inc == null && a[idx].exp == null) delete a[idx];
    setActualsState(a); saveSlice('actuals', a);
  };
  const clearActual = (idx) => { const a = JSON.parse(JSON.stringify(actuals)); delete a[idx]; setActualsState(a); saveSlice('actuals', a); };

  // ---- allocation handlers ----
  const setAllocField = (field, val) => { const a = { ...getAlloc() }; a[field] = Math.max(0, Math.round(Number(val) || 0)); setAllocState(a); saveSlice('alloc', a); };

  // ---- totals ----
  const totalIncome = () => getIncome().reduce((a, it) => a + it[1], 0);
  const totalExpense = () => getPlan().reduce((a, g) => a + sumGroup(g), 0) + getDebts().reduce((a, d) => a + d.payment, 0);

  // ---- chat context (ported verbatim) ----
  const buildContext = () => {
    const M = money; const out = [];
    const langLine = lang === 'fr' ? 'IMPORTANT: Reply in French (Québec).' : 'IMPORTANT: Reply in English.';
    const inc = totalIncome(), exp = totalExpense(), net = inc - exp;
    out.push('You are a warm, practical budget helper for LA & Marie, a Québec couple budgeting together. CAD, monthly. Planning model: advise only, never move money. Answer in 2–4 sentences, cite exact figures, do the math, be encouraging but honest. ' + langLine);
    out.push('\nMONTHLY INCOME (' + M(inc) + '): ' + getIncome().map(([n, v]) => L(n) + ' ' + M(v)).join('; ') + '.');
    out.push('\nMONTHLY EXPENSES (' + M(exp) + '):');
    getPlan().forEach((g) => { out.push('- ' + L(g.group) + ' ' + M(sumGroup(g)) + ': ' + g.items.map(([n, v]) => L(n) + ' ' + M(v)).join('; ') + '.'); });
    out.push('\nNET ' + M(net) + '/mo (' + (net >= 0 ? 'surplus' : 'deficit') + '). Annual: income ' + M(inc * 12) + ', expenses ' + M(exp * 12) + ', net ' + M(net * 12) + '.');
    out.push('\nGOALS:');
    getGoals().forEach((g) => { out.push('- ' + L(g.name) + ' (' + g.kind + (g.priority ? ', priority' : '') + '): ' + M(g.saved) + ' of ' + M(g.target) + ', ' + M(g.monthly) + '/mo.'); });
    out.push('\nDEBTS (use an AGGRESSIVE avalanche — pay minimums on all, throw every spare dollar at the HIGHEST-APR debt, then roll its payment into the next):');
    getDebts().forEach((d) => { out.push('- ' + L(d.name) + ': balance ' + M(d.balance) + ', APR ' + d.apr + '%, min ' + M(d.minPayment) + ', paying ' + M(d.payment) + '/mo, interest bleed ' + M(d.balance * d.apr / 1200) + '/mo.'); });
    out.push('Total debt ' + M(getDebts().reduce((a, d) => a + d.balance, 0)) + ', total interest bleed ' + M(getDebts().reduce((a, d) => a + d.balance * d.apr / 1200, 0)) + '/mo. Once each debt clears, redirect its freed payment into savings/investments to build wealth. Be direct about which debt to attack first and the cost of carrying balances.');
    const taSum = getAssets().reduce((s, a) => s + a.amt, 0);
    out.push('\nASSETS: ' + getAssets().map((a) => L(a.name) + ' ' + M(a.amt) + (a.invest ? ' (invested)' : '')).join('; ') + '. Total assets ' + M(taSum) + ', NET WORTH ' + M(taSum - getDebts().reduce((s, d) => s + d.balance, 0)) + '.');
    out.push('SINKING FUNDS (irregular bills set aside monthly): ' + getSinking().map((s) => L(s.name) + ' ' + M(s.annual) + '/yr').join('; ') + ', total ' + M(getSinking().reduce((a, s) => a + (s.annual || 0) / 12, 0)) + '/mo.');
    out.push('SURPLUS PLAN: monthly surplus ' + M(inc - exp) + '; after sinking funds, split across attacking debt, emergency fund, and investing to grow wealth.');
    return out.join('\n');
  };

  const ask = async (q) => {
    const text = (q || '').trim();
    if (!text || busy) return;
    const msgs = messages.concat([{ role: 'user', content: text }]);
    saveMessages(msgs); setInput(''); setBusy(true);
    const reply = await askHelper({ system: buildContext(), messages: msgs, lang });
    const next = msgs.concat([{ role: 'assistant', content: reply || '…' }]);
    setMessagesState(next); setBusy(false); saveSlice('messages', next);
  };
  const clearChat = () => saveMessages([]);

  // ======================= DERIVED VIEW (renderVals) =======================
  const inc = totalIncome(), exp = totalExpense(), net = inc - exp;

  // surplus → sinking funds → allocation
  const sinkArr = getSinking();
  const sinkMonthly = sinkArr.reduce((a, s) => a + (s.annual || 0) / 12, 0);
  const surplus = inc - exp;
  const allocatable = Math.max(0, surplus - sinkMonthly);
  const AL = getAlloc();
  const sumPct = Math.max(1, (AL.debt || 0) + (AL.emerg || 0) + (AL.invest || 0));
  const allocDebt = Math.round(allocatable * (AL.debt || 0) / sumPct);
  const allocEmerg = Math.round(allocatable * (AL.emerg || 0) / sumPct);
  const allocInvest = Math.round(allocatable * (AL.invest || 0) / sumPct);
  const extra = allocDebt;

  const seasonNameMap = { winter: t.seasonWinter, spring: t.seasonSpring, summer: t.seasonSummer, fall: t.seasonFall };
  let highlight = null;
  if (scope === 'month') highlight = new Set([monthIdx]);
  else if (scope === 'season') highlight = new Set(SEASON_MONTHS[season]);
  let periodWord;
  if (scope === 'month') periodWord = MONTHS_FULL[lang][monthIdx];
  else if (scope === 'season') { const a = SEASON_MONTHS[season]; periodWord = seasonNameMap[season] + ' · ' + MONTHS[lang][a[0]] + '–' + MONTHS[lang][a[2]]; }
  else periodWord = t.perYear;

  // actuals override plan per month
  const acts = actuals || {};
  const mInc = (i) => { const a = acts[i]; return a && a.inc != null ? a.inc : inc; };
  const mExp = (i) => { const a = acts[i]; return a && a.exp != null ? a.exp : exp; };
  const mIsActual = (i) => { const a = acts[i]; return !!(a && (a.inc != null || a.exp != null)); };
  const scopeMonths = scope === 'month' ? [monthIdx] : scope === 'season' ? SEASON_MONTHS[season] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const dispInc = scopeMonths.reduce((s, i) => s + mInc(i), 0);
  const dispExp = scopeMonths.reduce((s, i) => s + mExp(i), 0);
  const dispNet = dispInc - dispExp;
  const yrInc = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].reduce((s, i) => s + mInc(i), 0);
  const yrExp = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].reduce((s, i) => s + mExp(i), 0);

  let maxV = 1;
  for (let i = 0; i < 12; i++) maxV = Math.max(maxV, mInc(i), mExp(i));
  const yearBars = MONTHS[lang].map((label, i) => {
    const onHL = !highlight || highlight.has(i);
    return {
      label, incH: (mInc(i) / maxV * 96).toFixed(0) + 'px', expH: (mExp(i) / maxV * 96).toFixed(0) + 'px',
      opacity: onHL ? '1' : '0.32', labelColor: mIsActual(i) ? '#0E9E6E' : (onHL ? '#16172B' : '#B7BCCB'), seasonHex: SEASON_HEX[MONTH_SEASON[i]],
      onClick: () => { setScope('month'); setMonthIdx(i); },
    };
  });

  const curAct = acts[monthIdx] || {};
  const actIncVal = curAct.inc != null ? curAct.inc : '';
  const actExpVal = curAct.exp != null ? curAct.exp : '';
  const monthIsActual = mIsActual(monthIdx);

  const monthChips = MONTHS[lang].map((label, i) => {
    const active = scope === 'month' && monthIdx === i;
    return { label, onClick: () => { setScope('month'); setMonthIdx(i); }, bg: active ? '#0E9E6E' : '#fff', color: active ? '#fff' : '#16172B', border: active ? '#0E9E6E' : '#E7E8F1' };
  });
  const seasonChips = ['winter', 'spring', 'summer', 'fall'].map((k) => {
    const active = scope === 'season' && season === k;
    return { label: seasonNameMap[k], dot: SEASON_HEX[k], onClick: () => { setScope('season'); setSeason(k); }, bg: active ? SEASON_TINT[k] : '#fff', border: active ? SEASON_HEX[k] : '#E7E8F1', color: '#16172B' };
  });

  const incomeEdit = getIncome().map(([name, amt], ii) => ({ name: L(name), amt, onName: (e) => editIncome(ii, 'name', e.target.value), onAmt: (e) => editIncome(ii, 'amt', e.target.value), onRemove: () => removeIncome(ii) }));

  // expense breakdown
  const breakdownSrc = getPlan().map((g) => ({ name: L(g.group), color: g.color, amt: sumGroup(g) }));
  const debtPayTotal0 = getDebts().reduce((a, d) => a + d.payment, 0);
  if (debtPayTotal0 > 0) breakdownSrc.push({ name: t.debtStrategy, color: '#E04A3C', amt: debtPayTotal0 });
  const expBreakdown = breakdownSrc.map((s) => { const pc = exp ? s.amt / exp * 100 : 0; return { name: s.name, color: s.color, totalStr: money(s.amt), pctStr: Math.round(pc) + '%', width: pc.toFixed(2) + '%' }; });
  let accE = 0; const expSegs = breakdownSrc.map((s) => { const pc = exp ? s.amt / exp * 100 : 0; const st = accE, en = accE + pc; accE = en; return s.color + ' ' + st.toFixed(2) + '% ' + en.toFixed(2) + '%'; });
  const expDonut = 'conic-gradient(' + expSegs.join(', ') + ')';

  const groupsEdit = getPlan().map((g, gi) => ({
    group: L(g.group), color: g.color, tint: tintOf(g.color), totalStr: money(sumGroup(g)), onAdd: () => addCat(gi), onGroupName: (e) => editGroupName(gi, e.target.value), onRemoveGroup: () => removeGroup(gi),
    items: g.items.map(([name, amt], ii) => ({ name: L(name), amt, onName: (e) => editCat(gi, ii, 'name', e.target.value), onAmt: (e) => editCat(gi, ii, 'amt', e.target.value), onRemove: () => removeCat(gi, ii) })),
  }));

  const kindLabel = { payoff: t.kPayoff, save: t.kSave, reserve: t.kReserve };
  let committed = 0;
  const goalsView = getGoals().map((g) => {
    committed += g.monthly;
    const pct = g.target > 0 ? Math.min(100, g.saved / g.target * 100) : 0;
    return {
      id: g.id, name: L(g.name), color: g.color, kindLabel: kindLabel[g.kind] || t.kSave, note: L(g.note),
      saved: g.saved, target: g.target, monthly: g.monthly, savedStr: money(g.saved), targetStr: money(g.target), pct: Math.round(pct) + '%',
      ring: 'conic-gradient(' + g.color + ' ' + Math.round(pct) + '%, #EEF0F6 ' + Math.round(pct) + '% 100%)',
      priority: g.priority, priorityLabel: g.priority ? t.priority : t.setPriority, priorityBg: g.priority ? '#FFE3DF' : '#F1F2F8', priorityColor: g.priority ? '#E04A3C' : '#9AA0B6',
      onName: (e) => editGoal(g.id, 'name', e.target.value),
      onTarget: (e) => editGoal(g.id, 'target', e.target.value),
      onMonthly: (e) => editGoal(g.id, 'monthly', e.target.value),
      onSaved: (e) => editGoal(g.id, 'saved', e.target.value),
      togglePriority: () => editGoal(g.id, 'priority'),
      onRemove: () => removeGoal(g.id),
    };
  });

  // debts — rich detail + aggressive avalanche
  const localeStr = lang === 'fr' ? 'fr-CA' : 'en-CA';
  const fmtDate = (n) => { if (!isFinite(n)) return '∞'; const dt = new Date(); dt.setMonth(dt.getMonth() + n); return dt.toLocaleDateString(localeStr, { month: 'short', year: 'numeric' }); };
  const debtList = getDebts();
  const totalDebt = debtList.reduce((a, d) => a + d.balance, 0);
  const debtPay = debtList.reduce((a, d) => a + d.payment, 0);
  const monthlyIntTotal = debtList.reduce((a, d) => a + d.balance * d.apr / 1200, 0);
  const moW = lang === 'fr' ? 'mois' : 'mo';
  const attackId = debtList.length ? debtList.slice().sort((a, b) => b.apr - a.apr)[0].id : null;
  const debtsView = debtList.slice().sort((a, b) => b.apr - a.apr).map((d) => {
    const mInt = d.balance * d.apr / 1200;
    const n = payoffN(d.balance, d.apr, d.payment);
    const tot = isFinite(n) ? Math.max(0, d.payment * n - d.balance) : Infinity;
    const attack = d.id === attackId;
    return {
      id: d.id, color: d.color, name: L(d.name), balance: d.balance, apr: d.apr, payment: d.payment,
      monthlyIntStr: money(mInt),
      payoffStr: isFinite(n) ? (n + ' ' + moW + ' · ' + fmtDate(n)) : (lang === 'fr' ? 'jamais' : 'never'),
      totIntStr: isFinite(tot) ? money(tot) : '∞',
      badge: attack ? t.attackFirst : t.payMinimum, badgeBg: attack ? '#FF6B5E' : '#F1F2F8', badgeColor: attack ? '#fff' : '#9AA0B6',
      onName: (e) => editDebt(d.id, 'name', e.target.value),
      onBalance: (e) => editDebt(d.id, 'balance', e.target.value),
      onApr: (e) => editDebt(d.id, 'apr', e.target.value),
      onPayment: (e) => editDebt(d.id, 'payment', e.target.value),
      onRemove: () => removeDebt(d.id),
    };
  });
  let baseInfinite = false;
  const baseMonths = debtList.reduce((m, d) => { const n = payoffN(d.balance, d.apr, d.payment); if (!isFinite(n)) baseInfinite = true; return Math.max(m, isFinite(n) ? n : 0); }, 0);
  const baseInterest = debtList.reduce((a, d) => { const n = payoffN(d.balance, d.apr, d.payment); return a + (isFinite(n) ? Math.max(0, d.payment * n - d.balance) : 0); }, 0);
  const agg = simulate(debtList, extra);
  const savedInterest = Math.max(0, baseInterest - agg.interest);
  const moSign = '/' + moW;
  const debtHeadline = totalDebt > 0 ? (t.youOwe + ' ' + money(totalDebt) + ' — ' + t.interestCosting + ' ' + money(monthlyIntTotal) + moSign) : (lang === 'fr' ? 'Aucune dette — bravo!' : 'No debt — well done!');
  const debtFreeBaseStr = totalDebt <= 0 ? '—' : (baseInfinite ? '∞' : fmtDate(baseMonths));
  const debtFreeAggStr = totalDebt <= 0 ? '—' : (isFinite(agg.months) ? fmtDate(agg.months) : '∞');
  const debtSavedStr = money(savedInterest);
  const debtFreeUpStr = t.freeUp + ' ' + money(debtPay + extra) + ' ' + t.toInvest;
  const extraStr = money(extra);

  // net worth
  const totalAssets = getAssets().reduce((a, x) => a + x.amt, 0);
  const netWorth = totalAssets - totalDebt;
  const nwAssetW = (totalAssets + totalDebt) > 0 ? (totalAssets / (totalAssets + totalDebt) * 100) : 0;
  const assetsView = getAssets().map((a, i) => ({ name: L(a.name), amt: a.amt, color: a.color, invest: a.invest, onName: (e) => editAsset(i, 'name', e.target.value), onAmt: (e) => editAsset(i, 'amt', e.target.value), onRemove: () => removeAsset(i) }));

  const sinkingView = sinkArr.map((s, i) => ({ name: L(s.name), annual: s.annual, monthlyStr: money((s.annual || 0) / 12), onName: (e) => editSink(i, 'name', e.target.value), onAnnual: (e) => editSink(i, 'annual', e.target.value), onRemove: () => removeSink(i) }));

  // wealth projection
  const investStart = getAssets().filter((a) => a.invest).reduce((s, a) => s + a.amt, 0);
  const rr = returnRate || 6;
  const rM = rr / 100 / 12;
  const project = (years) => { let bal = investStart; const months = years * 12; for (let m = 1; m <= months; m++) { bal *= (1 + rM); let c = allocInvest; if (isFinite(agg.months) && m >= agg.months) c += debtPay + extra; bal += c; } return bal; };
  const proj5Str = money(project(5)); const proj10Str = money(project(10));
  const surplusStr = money(surplus), allocatableStr = money(allocatable), sinkMonthlyStr = money(sinkMonthly);
  const allocDebtStr = money(allocDebt), allocEmergStr = money(allocEmerg), allocInvestStr = money(allocInvest);

  const msgs = messages.map((mm) => mm.role === 'user'
    ? { content: mm.content, justify: 'flex-end', bg: '#0E9E6E', color: '#FFFFFF', border: '#0E9E6E' }
    : { content: mm.content, justify: 'flex-start', bg: '#F3F4F9', color: '#2A2D3E', border: '#EAEBF2' });
  const suggestions = [t.s1, t.s2, t.s3, t.s4].map((l) => ({ label: l, onClick: () => ask(l) }));
  const ready = input.trim().length > 0 && !busy;
  const on = '#0E9E6E';

  const netColor = dispNet >= 0 ? '#0E9E6E' : '#E04A3C';
  const netDot = dispNet >= 0 ? '#0FAE78' : '#FF6B5E';
  const netLabel = dispNet >= 0 ? t.surplus : t.deficit;

  const numInput = 'width:84px; text-align:right; border:1px solid #E2E4EE; border-radius:8px; padding:6px 8px; font-size:13px; color:#16172B; font-variant-numeric:tabular-nums;';
  const nameInput = 'flex:1; min-width:0; border:1px solid transparent; background:transparent; border-radius:8px; padding:6px 8px; font-size:13.5px; color:#2A2D3E;';

  // ================================ RENDER ================================
  return (
    <div data-screen-label="Household budget" style={css("min-height:100vh; background:#F4F5FA; padding:28px 26px; font-family:'Plus Jakarta Sans',sans-serif; color:#16172B;")}>
      <div style={css('max-width:1480px; margin:0 auto;')}>

        {/* header */}
        <div style={css('display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;')}>
          <div style={css('display:flex; align-items:center; gap:13px;')}>
            <div style={css('width:44px; height:44px; border-radius:13px; background:#0E9E6E; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:18px; box-shadow:0 8px 18px -8px rgba(14,158,110,.7);')}>⌂</div>
            <div>
              <div style={css('font-size:18px; font-weight:800; color:#16172B; line-height:1.1; letter-spacing:-.01em;')}>{t.appTitle}</div>
              <div style={css('font-size:12.5px; color:#7A8099; margin-top:2px;')}>{t.appSub}</div>
            </div>
          </div>
          <div style={css('display:flex; align-items:center; gap:12px; flex-wrap:wrap;')}>
            <div style={css('display:flex; gap:3px; background:#FFFFFF; padding:4px; border-radius:999px; border:1px solid #E7E8F1; box-shadow:0 1px 2px rgba(20,22,40,.04);')}>
              <button onClick={() => setLang('en')} style={css(`border:none; cursor:pointer; font-weight:800; font-size:12.5px; padding:7px 13px; border-radius:999px; background:${lang === 'en' ? on : 'transparent'}; color:${lang === 'en' ? '#fff' : '#6A6F87'};`)}>EN</button>
              <button onClick={() => setLang('fr')} style={css(`border:none; cursor:pointer; font-weight:800; font-size:12.5px; padding:7px 13px; border-radius:999px; background:${lang === 'fr' ? on : 'transparent'}; color:${lang === 'fr' ? '#fff' : '#6A6F87'};`)}>FR</button>
            </div>
          </div>
        </div>

        {/* shell */}
        <div style={css('display:flex; flex-wrap:wrap; gap:18px; align-items:flex-start; margin-top:20px;')}>
          <div style={css('flex:1 1 680px; min-width:0; display:flex; flex-direction:column; gap:16px;')}>

            {/* period control */}
            <div style={css('background:#fff; border-radius:16px; padding:13px 16px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 14px 28px -24px rgba(20,22,40,.2); display:flex; align-items:center; gap:14px; flex-wrap:wrap;')}>
              <div style={css('display:flex; gap:3px; background:#F1F2F8; padding:4px; border-radius:999px;')}>
                <button onClick={() => setScope('month')} style={css(`border:none; cursor:pointer; font-weight:700; font-size:12.5px; padding:7px 15px; border-radius:999px; background:${scope === 'month' ? on : 'transparent'}; color:${scope === 'month' ? '#fff' : '#6A6F87'};`)}>{t.scopeMonth}</button>
                <button onClick={() => setScope('season')} style={css(`border:none; cursor:pointer; font-weight:700; font-size:12.5px; padding:7px 15px; border-radius:999px; background:${scope === 'season' ? on : 'transparent'}; color:${scope === 'season' ? '#fff' : '#6A6F87'};`)}>{t.scopeSeason}</button>
                <button onClick={() => setScope('year')} style={css(`border:none; cursor:pointer; font-weight:700; font-size:12.5px; padding:7px 15px; border-radius:999px; background:${scope === 'year' ? on : 'transparent'}; color:${scope === 'year' ? '#fff' : '#6A6F87'};`)}>{t.scopeYear}</button>
              </div>
              <div style={css('width:1px; height:26px; background:#ECEDF4;')} />
              {scope === 'month' && (
                <div style={css('display:flex; gap:5px; flex-wrap:wrap; flex:1;')}>
                  {monthChips.map((c, i) => (
                    <button key={i} onClick={c.onClick} style={css(`border:1px solid ${c.border}; cursor:pointer; font-weight:700; font-size:12px; padding:6px 11px; border-radius:9px; background:${c.bg}; color:${c.color};`)}>{c.label}</button>
                  ))}
                </div>
              )}
              {scope === 'season' && (
                <div style={css('display:flex; gap:6px; flex-wrap:wrap; flex:1;')}>
                  {seasonChips.map((c, i) => (
                    <button key={i} onClick={c.onClick} style={css(`display:inline-flex; align-items:center; gap:7px; border:1px solid ${c.border}; cursor:pointer; font-weight:700; font-size:12.5px; padding:6px 14px; border-radius:9px; background:${c.bg}; color:${c.color};`)}><span style={css(`width:8px; height:8px; border-radius:50%; background:${c.dot};`)} />{c.label}</button>
                  ))}
                </div>
              )}
              {scope === 'year' && (
                <div style={css('font-size:13px; color:#7A8099; font-weight:700; flex:1;')}>{t.fullYear}</div>
              )}
            </div>

            {/* glimpse */}
            <div style={css('display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:16px;')}>
              <div style={css('background:linear-gradient(135deg,#10B981 0%,#0B8A60 100%); border-radius:18px; padding:22px 24px; color:#fff; position:relative; overflow:hidden; box-shadow:0 1px 2px rgba(14,158,110,.12), 0 20px 40px -24px rgba(14,158,110,.55);')}>
                <div style={css('position:absolute; top:-50px; right:-40px; width:150px; height:150px; border-radius:50%; background:rgba(255,255,255,.13);')} />
                <div style={css('position:absolute; bottom:-60px; right:30px; width:120px; height:120px; border-radius:50%; background:rgba(255,255,255,.07);')} />
                <div style={css('position:relative;')}>
                  <div style={css('font-size:12.5px; color:rgba(255,255,255,.85); font-weight:600;')}>{t.income} · {periodWord}</div>
                  <div style={css('font-size:38px; font-weight:800; letter-spacing:-.02em; margin-top:6px; font-variant-numeric:tabular-nums;')}>{money(dispInc)}</div>
                </div>
              </div>
              <div style={css('background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
                <div style={css('display:flex; align-items:center; gap:7px; font-size:12.5px; color:#7A8099; font-weight:600;')}><span style={css('width:8px; height:8px; border-radius:50%; background:#FF6B5E;')} />{t.expenses} · {periodWord}</div>
                <div style={css('font-size:38px; font-weight:800; letter-spacing:-.02em; color:#16172B; margin-top:6px; font-variant-numeric:tabular-nums;')}>{money(dispExp)}</div>
              </div>
              <div style={css('background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
                <div style={css('display:flex; align-items:center; gap:7px; font-size:12.5px; color:#7A8099; font-weight:600;')}><span style={css(`width:8px; height:8px; border-radius:50%; background:${netDot};`)} />{netLabel} · {periodWord}</div>
                <div style={css(`font-size:38px; font-weight:800; letter-spacing:-.02em; color:${netColor}; margin-top:6px; font-variant-numeric:tabular-nums;`)}>{money(dispNet)}</div>
              </div>
            </div>

            {/* 12-month glimpse */}
            <div style={css('background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
              <div style={css('display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:18px;')}>
                <div>
                  <div style={css('font-size:13.5px; font-weight:800; color:#16172B;')}>{t.yearTitle}</div>
                  <div style={css('font-size:12px; color:#9AA0B6; margin-top:2px;')}>{t.yearSub}</div>
                </div>
                <div style={css('display:flex; gap:20px;')}>
                  <div style={css('text-align:right;')}>
                    <div style={css('font-size:10.5px; color:#7A8099; font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.incomeYr}</div>
                    <div style={css('font-size:15px; font-weight:800; color:#0E9E6E; font-variant-numeric:tabular-nums;')}>{money(yrInc)}</div>
                  </div>
                  <div style={css('text-align:right;')}>
                    <div style={css('font-size:10.5px; color:#7A8099; font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.expensesYr}</div>
                    <div style={css('font-size:15px; font-weight:800; color:#E04A3C; font-variant-numeric:tabular-nums;')}>{money(yrExp)}</div>
                  </div>
                  <div style={css('text-align:right;')}>
                    <div style={css('font-size:10.5px; color:#7A8099; font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.savedYr}</div>
                    <div style={css(`font-size:15px; font-weight:800; color:${netColor}; font-variant-numeric:tabular-nums;`)}>{money(yrInc - yrExp)}</div>
                  </div>
                </div>
              </div>
              <div style={css('display:flex; gap:6px; align-items:flex-end;')}>
                {yearBars.map((b, i) => (
                  <div key={i} onClick={b.onClick} style={css(`flex:1; min-width:0; display:flex; flex-direction:column; align-items:center; gap:6px; cursor:pointer; opacity:${b.opacity};`)}>
                    <div style={css('height:96px; width:100%; display:flex; align-items:flex-end; justify-content:center; gap:3px;')}>
                      <div style={css(`width:36%; border-radius:3px 3px 0 0; background:#0FAE78; height:${b.incH};`)} />
                      <div style={css(`width:36%; border-radius:3px 3px 0 0; background:#FF8A7E; height:${b.expH};`)} />
                    </div>
                    <div style={css(`font-size:10.5px; color:${b.labelColor}; font-weight:700;`)}>{b.label}</div>
                    <div style={css(`width:18px; height:3px; border-radius:2px; background:${b.seasonHex};`)} />
                  </div>
                ))}
              </div>
              <div style={css('display:flex; gap:18px; margin-top:14px;')}>
                <span style={css('display:inline-flex; align-items:center; gap:6px; font-size:11.5px; color:#7A8099; font-weight:600;')}><span style={css('width:9px; height:9px; border-radius:2px; background:#0FAE78;')} />{t.income}</span>
                <span style={css('display:inline-flex; align-items:center; gap:6px; font-size:11.5px; color:#7A8099; font-weight:600;')}><span style={css('width:9px; height:9px; border-radius:2px; background:#FF8A7E;')} />{t.expenses}</span>
              </div>
            </div>

            {/* actuals logger (month scope) */}
            {scope === 'month' && (
              <div style={css('background:#fff; border-radius:18px; padding:18px 22px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22); display:flex; align-items:center; gap:16px; flex-wrap:wrap;')}>
                <div style={css('flex:1; min-width:160px;')}>
                  <div style={css('display:flex; align-items:center; gap:9px;')}>
                    <span style={css('font-size:14px; font-weight:800; color:#16172B;')}>{t.logTitle} {periodWord}</span>
                    {monthIsActual
                      ? <span style={css('font-size:10px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; color:#0E9E6E; background:#E2F6EF; padding:3px 8px; border-radius:999px;')}>{t.usingActual}</span>
                      : <span style={css('font-size:10px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; color:#9AA0B6; background:#F1F2F8; padding:3px 8px; border-radius:999px;')}>{t.usingPlan}</span>}
                  </div>
                  <div style={css('font-size:11.5px; color:#9AA0B6; margin-top:3px;')}>{t.logHint}</div>
                </div>
                <label style={css('font-size:11px; color:#7A8099; font-weight:600;')}>{t.actualIncomeL}
                  <div style={css('display:flex; align-items:center; gap:3px; margin-top:4px;')}><span style={css('font-size:12px; color:#9AA0B6;')}>$</span><input type="number" value={actIncVal} onChange={(e) => setActual(monthIdx, 'inc', e.target.value)} placeholder="—" style={css('width:96px; border:1px solid #E2E4EE; border-radius:9px; padding:8px 10px; font-size:13px; text-align:right; color:#16172B;')} /></div>
                </label>
                <label style={css('font-size:11px; color:#7A8099; font-weight:600;')}>{t.actualSpendingL}
                  <div style={css('display:flex; align-items:center; gap:3px; margin-top:4px;')}><span style={css('font-size:12px; color:#9AA0B6;')}>$</span><input type="number" value={actExpVal} onChange={(e) => setActual(monthIdx, 'exp', e.target.value)} placeholder="—" style={css('width:96px; border:1px solid #E2E4EE; border-radius:9px; padding:8px 10px; font-size:13px; text-align:right; color:#16172B;')} /></div>
                </label>
                {monthIsActual && (
                  <button onClick={() => clearActual(monthIdx)} style={css('border:none; background:#F1F2F8; color:#7A8099; font-size:11.5px; font-weight:700; padding:8px 13px; border-radius:999px; cursor:pointer; align-self:flex-end;')}>{t.resetToPlan}</button>
                )}
              </div>
            )}

            {/* income */}
            <div style={css('background:#fff; border-radius:18px; padding:20px 22px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
              <div style={css('display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;')}>
                <div style={css('display:flex; align-items:center; gap:9px;')}><span style={css('width:11px; height:11px; border-radius:4px; background:#0FAE78;')} /><span style={css('font-size:14.5px; font-weight:800; color:#16172B;')}>{t.incomeTitle}</span></div>
                <span style={css('font-size:14px; font-weight:800; color:#0E9E6E; font-variant-numeric:tabular-nums;')}>{money(inc)}</span>
              </div>
              {incomeEdit.map((item, ii) => (
                <div key={ii} style={css('display:flex; align-items:center; gap:8px; padding:5px 0; border-bottom:1px solid #F3F4F8;')}>
                  <input type="text" value={item.name} onChange={item.onName} style={css(nameInput)} />
                  <span style={css('font-size:13px; color:#9AA0B6;')}>$</span>
                  <input type="number" value={item.amt} onChange={item.onAmt} style={css(numInput)} />
                  <button onClick={item.onRemove} style={css('border:none; background:none; cursor:pointer; color:#C2C6D8; font-size:16px; line-height:1; padding:2px 4px;')}>×</button>
                </div>
              ))}
              <button onClick={addIncome} style={css('margin-top:10px; border:1px dashed #C7E6D8; background:#F6FDFA; color:#0E9E6E; cursor:pointer; font-size:12.5px; font-weight:700; padding:8px 12px; border-radius:10px; width:100%;')}>{t.addIncome}</button>
            </div>

            {/* expense breakdown */}
            <div style={css('background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
              <div style={css('display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;')}>
                <div style={css('font-size:13.5px; font-weight:800; color:#16172B;')}>{t.expensesTitle}</div>
                <div style={css('font-size:13px; color:#7A8099; font-weight:600;')}>{money(exp)} · {t.perMonth}</div>
              </div>
              <div style={css('display:flex; align-items:center; gap:26px; flex-wrap:wrap;')}>
                <div style={css(`width:130px; height:130px; border-radius:50%; background:${expDonut}; position:relative; flex-shrink:0; box-shadow:0 8px 22px -10px rgba(20,22,40,.25);`)}>
                  <div style={css('position:absolute; inset:17px; background:#fff; border-radius:50%; display:flex; flex-direction:column; align-items:center; justify-content:center;')}>
                    <div style={css('font-size:18px; font-weight:800; color:#16172B;')}>{money(exp)}</div>
                    <div style={css('font-size:10px; color:#9AA0B6;')}>{t.perMonth}</div>
                  </div>
                </div>
                <div style={css('flex:1; min-width:220px;')}>
                  <div style={css('display:flex; height:14px; border-radius:7px; overflow:hidden; margin-bottom:16px; box-shadow:inset 0 0 0 1px rgba(20,22,40,.04);')}>
                    {expBreakdown.map((e, i) => (<div key={i} style={css(`width:${e.width}; background:${e.color};`)} />))}
                  </div>
                  <div style={css('display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:6px 18px;')}>
                    {expBreakdown.map((e, i) => (
                      <div key={i} style={css('display:flex; align-items:center; gap:9px; padding:3px 0;')}>
                        <span style={css(`width:10px; height:10px; border-radius:3px; background:${e.color}; flex-shrink:0;`)} />
                        <span style={css('font-size:12.5px; color:#4A4F66; flex:1;')}>{e.name}</span>
                        <span style={css('font-size:12.5px; color:#16172B; font-weight:700; font-variant-numeric:tabular-nums;')}>{e.totalStr}</span>
                        <span style={css('font-size:11px; color:#9AA0B6; min-width:32px; text-align:right;')}>{e.pctStr}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* expenses */}
            <div>
              <div style={css('display:flex; justify-content:space-between; align-items:center; margin:4px 2px 12px; gap:12px; flex-wrap:wrap;')}>
                <div style={css('font-size:15px; font-weight:800; color:#16172B;')}>{t.expensesTitle}</div>
                <div style={css('font-size:12px; color:#9AA0B6;')}>{t.editHint}</div>
              </div>
              <div style={css('display:grid; grid-template-columns:repeat(auto-fit,minmax(330px,1fr)); gap:16px;')}>
                {groupsEdit.map((grp, gi) => (
                  <div key={gi} style={css('background:#fff; border-radius:18px; padding:20px 22px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
                    <div style={css(`height:4px; background:${grp.color}; margin:-20px -22px 16px; border-radius:18px 18px 0 0;`)} />
                    <div style={css('display:flex; align-items:center; gap:10px; margin-bottom:12px;')}>
                      <span style={css(`width:30px; height:30px; border-radius:9px; background:${grp.tint}; display:flex; align-items:center; justify-content:center; flex-shrink:0;`)}><span style={css(`width:11px; height:11px; border-radius:4px; background:${grp.color};`)} /></span>
                      <input type="text" value={grp.group} onChange={grp.onGroupName} style={css('flex:1; min-width:0; border:1px solid transparent; background:transparent; border-radius:8px; padding:4px 7px; font-size:14.5px; font-weight:800; color:#16172B;')} />
                      <span style={css('font-size:14px; font-weight:800; color:#16172B; font-variant-numeric:tabular-nums;')}>{grp.totalStr}</span>
                      <button onClick={grp.onRemoveGroup} title="Remove category" style={css('border:none; background:none; cursor:pointer; color:#CBCFDB; font-size:17px; line-height:1; padding:2px 3px; flex-shrink:0;')}>×</button>
                    </div>
                    {grp.items.map((item, ii) => (
                      <div key={ii} style={css('display:flex; align-items:center; gap:8px; padding:5px 0; border-bottom:1px solid #F3F4F8;')}>
                        <input type="text" value={item.name} onChange={item.onName} style={css(nameInput)} />
                        <span style={css('font-size:13px; color:#9AA0B6;')}>$</span>
                        <input type="number" value={item.amt} onChange={item.onAmt} style={css('width:78px; text-align:right; border:1px solid #E2E4EE; border-radius:8px; padding:6px 8px; font-size:13px; color:#16172B; font-variant-numeric:tabular-nums;')} />
                        <button onClick={item.onRemove} style={css('border:none; background:none; cursor:pointer; color:#C2C6D8; font-size:16px; line-height:1; padding:2px 4px;')}>×</button>
                      </div>
                    ))}
                    <button onClick={grp.onAdd} style={css('margin-top:10px; border:1px dashed #DDE0EC; background:#FAFAFE; color:#6A6F87; cursor:pointer; font-size:12.5px; font-weight:700; padding:8px 12px; border-radius:10px; width:100%;')}>{t.addItem}</button>
                  </div>
                ))}
              </div>
            </div>

            <button onClick={addGroup} style={css('border:1px dashed #C7CBD8; background:#FBFBFE; color:#4A4F66; cursor:pointer; font-size:13px; font-weight:700; padding:13px; border-radius:14px; width:100%;')}>{t.addCategory}</button>

            {/* debt strategy */}
            <div style={css('display:flex; flex-direction:column; gap:14px;')}>
              <div style={css('background:linear-gradient(135deg,#1B2430 0%,#2C1822 100%); border-radius:18px; padding:24px 26px; color:#fff; position:relative; overflow:hidden; box-shadow:0 1px 2px rgba(20,22,40,.1), 0 22px 44px -26px rgba(20,22,40,.5);')}>
                <div style={css('position:absolute; top:-50px; right:-30px; width:170px; height:170px; border-radius:50%; background:rgba(255,107,94,.16);')} />
                <div style={css('position:relative;')}>
                  <div style={css('display:flex; align-items:center; gap:9px;')}>
                    <span style={css('width:10px; height:10px; border-radius:3px; background:#FF6B5E;')} />
                    <span style={css('font-size:12px; font-weight:800; letter-spacing:.05em; text-transform:uppercase; color:#FFB4AB;')}>{t.debtStrategy}</span>
                  </div>
                  <div style={css('font-size:21px; font-weight:800; margin-top:11px; letter-spacing:-.01em; max-width:46ch;')}>{debtHeadline}</div>
                  <div style={css('display:flex; gap:24px; flex-wrap:wrap; margin-top:20px;')}>
                    <div>
                      <div style={css('font-size:11px; color:rgba(255,255,255,.6); font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.withCurrent}</div>
                      <div style={css('font-size:18px; font-weight:800; margin-top:5px;')}>{debtFreeBaseStr}</div>
                    </div>
                    <div style={css('width:1px; background:rgba(255,255,255,.15);')} />
                    <div>
                      <div style={css('font-size:11px; color:#86EFAC; font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.aggressive}</div>
                      <div style={css('font-size:18px; font-weight:800; margin-top:5px; color:#86EFAC;')}>{debtFreeAggStr}</div>
                    </div>
                    <div style={css('width:1px; background:rgba(255,255,255,.15);')} />
                    <div>
                      <div style={css('font-size:11px; color:rgba(255,255,255,.6); font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.interestSaved}</div>
                      <div style={css('font-size:18px; font-weight:800; margin-top:5px; color:#FFD27A;')}>{debtSavedStr}</div>
                    </div>
                  </div>
                  <div style={css('display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-top:20px; padding-top:18px; border-top:1px solid rgba(255,255,255,.12);')}>
                    <span style={css('font-size:15px; color:#86EFAC; font-weight:800;')}>+{extraStr}/mo</span>
                    <span style={css('font-size:12.5px; color:rgba(255,255,255,.6);')}>{t.extraToDebt}</span>
                    <span style={css('font-size:12.5px; color:rgba(255,255,255,.5); flex:1; min-width:180px; text-align:right;')}>{debtFreeUpStr}</span>
                  </div>
                </div>
              </div>

              <div style={css('display:grid; grid-template-columns:repeat(auto-fit,minmax(330px,1fr)); gap:14px;')}>
                {debtsView.map((d) => (
                  <div key={d.id} style={css('background:#fff; border-radius:16px; padding:18px 20px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 16px 32px -24px rgba(20,22,40,.2);')}>
                    <div style={css('display:flex; align-items:center; gap:9px; margin-bottom:14px;')}>
                      <span style={css(`width:10px; height:10px; border-radius:3px; background:${d.color}; flex-shrink:0;`)} />
                      <input type="text" value={d.name} onChange={d.onName} style={css('flex:1; min-width:0; border:1px solid transparent; background:transparent; border-radius:8px; padding:4px 7px; font-size:14.5px; font-weight:800; color:#16172B;')} />
                      <span style={css(`font-size:10px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; padding:4px 9px; border-radius:999px; background:${d.badgeBg}; color:${d.badgeColor}; white-space:nowrap;`)}>{d.badge}</span>
                      <button onClick={d.onRemove} style={css('border:none; background:none; cursor:pointer; color:#CBCFDB; font-size:16px; line-height:1; padding:2px 3px; flex-shrink:0;')}>×</button>
                    </div>
                    <div style={css('display:grid; grid-template-columns:1fr 1fr; gap:11px;')}>
                      <label style={css('font-size:11px; color:#7A8099; font-weight:600;')}>{t.balance}
                        <div style={css('display:flex; align-items:center; gap:3px; margin-top:4px;')}><span style={css('font-size:12px; color:#9AA0B6;')}>$</span><input type="number" value={d.balance} onChange={d.onBalance} style={css('width:100%; min-width:0; border:1px solid #E2E4EE; border-radius:8px; padding:7px 8px; font-size:13px; text-align:right; color:#16172B;')} /></div>
                      </label>
                      <label style={css('font-size:11px; color:#7A8099; font-weight:600;')}>{t.apr}
                        <div style={css('display:flex; align-items:center; gap:3px; margin-top:4px;')}><input type="number" value={d.apr} onChange={d.onApr} style={css('width:100%; min-width:0; border:1px solid #E2E4EE; border-radius:8px; padding:7px 8px; font-size:13px; text-align:right; color:#16172B;')} /><span style={css('font-size:12px; color:#9AA0B6;')}>%</span></div>
                      </label>
                      <label style={css('font-size:11px; color:#7A8099; font-weight:600;')}>{t.payment}
                        <div style={css('display:flex; align-items:center; gap:3px; margin-top:4px;')}><span style={css('font-size:12px; color:#9AA0B6;')}>$</span><input type="number" value={d.payment} onChange={d.onPayment} style={css('width:100%; min-width:0; border:1px solid #E2E4EE; border-radius:8px; padding:7px 8px; font-size:13px; text-align:right; color:#16172B;')} /></div>
                      </label>
                      <div style={css('font-size:11px; color:#7A8099; font-weight:600;')}>{t.monthlyInterestL}
                        <div style={css('margin-top:9px; font-size:14px; font-weight:800; color:#E04A3C;')}>{d.monthlyIntStr}</div>
                      </div>
                    </div>
                    <div style={css('display:flex; justify-content:space-between; align-items:center; margin-top:14px; padding-top:12px; border-top:1px solid #F0F1F6;')}>
                      <span style={css('font-size:12px; color:#7A8099;')}>{t.payoff}</span>
                      <span style={css('font-size:12.5px; font-weight:700; color:#16172B;')}>{d.payoffStr}</span>
                    </div>
                    <div style={css('display:flex; justify-content:space-between; align-items:center; margin-top:6px;')}>
                      <span style={css('font-size:12px; color:#7A8099;')}>{t.totalInterestL}</span>
                      <span style={css('font-size:12.5px; font-weight:700; color:#E04A3C;')}>{d.totIntStr}</span>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={addDebt} style={css('border:1px dashed #F1C0BA; background:#FFFAFA; color:#C0392B; cursor:pointer; font-size:13px; font-weight:700; padding:13px; border-radius:14px; width:100%;')}>{t.addDebt}</button>
            </div>

            {/* surplus plan */}
            <div style={css('background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
              <div style={css('display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:10px; margin-bottom:6px;')}>
                <div style={css('font-size:15px; font-weight:800; color:#16172B;')}>{t.surplusPlan}</div>
                <div style={css('font-size:12.5px; color:#7A8099;')}>{t.monthlySurplus} {surplusStr} − {t.sinkingFunds} {sinkMonthlyStr} = <span style={css('color:#0E9E6E; font-weight:800;')}>{allocatableStr}</span> {t.toAllocate}</div>
              </div>
              {surplus < 0 && (
                <div style={css('background:#FFE9E6; color:#B2382B; font-size:12.5px; font-weight:600; padding:10px 14px; border-radius:10px; margin-top:8px;')}>{t.overspendWarn}</div>
              )}
              <div style={css('display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:14px; margin-top:14px;')}>
                <div style={css('background:#FFF4F2; border-radius:14px; padding:16px 18px;')}>
                  <div style={css('display:flex; align-items:center; gap:7px; font-size:12px; color:#B2382B; font-weight:700;')}><span style={css('width:8px; height:8px; border-radius:50%; background:#FF6B5E;')} />{t.allocDebtL}</div>
                  <div style={css('font-size:24px; font-weight:800; color:#16172B; margin-top:8px; font-variant-numeric:tabular-nums;')}>{allocDebtStr}</div>
                  <div style={css('display:flex; align-items:center; gap:4px; margin-top:8px;')}><input type="number" value={AL.debt} onChange={(e) => setAllocField('debt', e.target.value)} style={css('width:54px; border:1px solid #E2E4EE; border-radius:8px; padding:5px 7px; font-size:12.5px; text-align:right;')} /><span style={css('font-size:12px; color:#9AA0B6;')}>%</span></div>
                </div>
                <div style={css('background:#E4F0F3; border-radius:14px; padding:16px 18px;')}>
                  <div style={css('display:flex; align-items:center; gap:7px; font-size:12px; color:#1098B5; font-weight:700;')}><span style={css('width:8px; height:8px; border-radius:50%; background:#18B6D8;')} />{t.allocEmergL}</div>
                  <div style={css('font-size:24px; font-weight:800; color:#16172B; margin-top:8px; font-variant-numeric:tabular-nums;')}>{allocEmergStr}</div>
                  <div style={css('display:flex; align-items:center; gap:4px; margin-top:8px;')}><input type="number" value={AL.emerg} onChange={(e) => setAllocField('emerg', e.target.value)} style={css('width:54px; border:1px solid #E2E4EE; border-radius:8px; padding:5px 7px; font-size:12.5px; text-align:right;')} /><span style={css('font-size:12px; color:#9AA0B6;')}>%</span></div>
                </div>
                <div style={css('background:#ECEBFD; border-radius:14px; padding:16px 18px;')}>
                  <div style={css('display:flex; align-items:center; gap:7px; font-size:12px; color:#4F46E5; font-weight:700;')}><span style={css('width:8px; height:8px; border-radius:50%; background:#8B5CF6;')} />{t.allocInvestL}</div>
                  <div style={css('font-size:24px; font-weight:800; color:#16172B; margin-top:8px; font-variant-numeric:tabular-nums;')}>{allocInvestStr}</div>
                  <div style={css('display:flex; align-items:center; gap:4px; margin-top:8px;')}><input type="number" value={AL.invest} onChange={(e) => setAllocField('invest', e.target.value)} style={css('width:54px; border:1px solid #E2E4EE; border-radius:8px; padding:5px 7px; font-size:12.5px; text-align:right;')} /><span style={css('font-size:12px; color:#9AA0B6;')}>%</span></div>
                </div>
              </div>
            </div>

            {/* sinking funds */}
            <div style={css('background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
              <div style={css('display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:8px; margin-bottom:12px;')}>
                <div>
                  <div style={css('font-size:15px; font-weight:800; color:#16172B;')}>{t.sinkingFunds}</div>
                  <div style={css('font-size:12px; color:#9AA0B6; margin-top:2px;')}>{t.sinkingSub}</div>
                </div>
                <div style={css('text-align:right;')}>
                  <div style={css('font-size:11px; color:#7A8099; font-weight:700; text-transform:uppercase; letter-spacing:.04em;')}>{t.setAsideMo}</div>
                  <div style={css('font-size:18px; font-weight:800; color:#0E9E6E; font-variant-numeric:tabular-nums;')}>{sinkMonthlyStr}</div>
                </div>
              </div>
              {sinkingView.map((s, i) => (
                <div key={i} style={css('display:flex; align-items:center; gap:10px; padding:6px 0; border-bottom:1px solid #F3F4F8;')}>
                  <input type="text" value={s.name} onChange={s.onName} style={css(nameInput)} />
                  <span style={css('font-size:11px; color:#9AA0B6;')}>{t.annualL}</span>
                  <span style={css('font-size:12px; color:#9AA0B6;')}>$</span>
                  <input type="number" value={s.annual} onChange={s.onAnnual} style={css('width:78px; text-align:right; border:1px solid #E2E4EE; border-radius:8px; padding:6px 8px; font-size:13px;')} />
                  <span style={css('font-size:12.5px; color:#16172B; font-weight:700; min-width:62px; text-align:right;')}>{s.monthlyStr}/mo</span>
                  <button onClick={s.onRemove} style={css('border:none; background:none; cursor:pointer; color:#C2C6D8; font-size:16px; padding:2px 4px;')}>×</button>
                </div>
              ))}
              <button onClick={addSink} style={css('margin-top:10px; border:1px dashed #DDE0EC; background:#FAFAFE; color:#6A6F87; cursor:pointer; font-size:12.5px; font-weight:700; padding:8px 12px; border-radius:10px; width:100%;')}>{t.addSink}</button>
            </div>

            {/* goals */}
            <div>
              <div style={css('display:flex; justify-content:space-between; align-items:center; margin:8px 2px 12px; gap:12px; flex-wrap:wrap;')}>
                <div>
                  <div style={css('font-size:15px; font-weight:800; color:#16172B;')}>{t.goalsTitle}</div>
                  <div style={css('font-size:12.5px; color:#7A8099; margin-top:2px;')}>{money(committed)} {t.setAside}</div>
                </div>
                <button onClick={addGoal} style={css('border:none; cursor:pointer; background:#0E9E6E; color:#fff; font-weight:700; font-size:13px; padding:10px 16px; border-radius:12px;')}>{t.addGoal}</button>
              </div>
              <div style={css('display:grid; grid-template-columns:repeat(auto-fit,minmax(330px,1fr)); gap:16px;')}>
                {goalsView.map((g) => (
                  <div key={g.id} style={css('background:#fff; border-radius:18px; padding:22px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
                    <div style={css('display:flex; align-items:center; gap:10px;')}>
                      <span style={css(`width:12px; height:12px; border-radius:4px; background:${g.color}; flex-shrink:0;`)} />
                      <input type="text" value={g.name} onChange={g.onName} style={css('flex:1; min-width:0; border:1px solid transparent; background:transparent; border-radius:8px; padding:5px 7px; font-size:15.5px; font-weight:800; color:#16172B;')} />
                      <button onClick={g.togglePriority} style={css(`border:none; cursor:pointer; font-size:10px; font-weight:800; letter-spacing:.05em; text-transform:uppercase; padding:4px 9px; border-radius:999px; background:${g.priorityBg}; color:${g.priorityColor};`)}>{g.priorityLabel}</button>
                    </div>
                    <div style={css('font-size:11px; font-weight:700; letter-spacing:.04em; text-transform:uppercase; color:#7A8099; margin:4px 0 0 22px;')}>{g.kindLabel}</div>
                    <div style={css('display:flex; align-items:center; gap:16px; margin-top:16px;')}>
                      <div style={css(`width:66px; height:66px; border-radius:50%; background:${g.ring}; flex-shrink:0; display:flex; align-items:center; justify-content:center;`)}>
                        <div style={css('width:48px; height:48px; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; font-size:13.5px; font-weight:800; color:#16172B;')}>{g.pct}</div>
                      </div>
                      <div style={css('flex:1; min-width:0;')}>
                        <div style={css('font-size:15px; color:#16172B; font-weight:800; font-variant-numeric:tabular-nums;')}>{g.savedStr}</div>
                        <div style={css('font-size:12px; color:#9AA0B6; margin-top:2px;')}>{t.of} {g.targetStr}</div>
                      </div>
                    </div>
                    <div style={css('display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;')}>
                      <label style={css('flex:1 1 90px; font-size:11px; color:#7A8099; font-weight:600;')}>{t.saved}
                        <input type="number" value={g.saved} onChange={g.onSaved} style={css('display:block; width:100%; margin-top:4px; border:1px solid #E2E4EE; border-radius:9px; padding:8px 10px; font-size:13px; color:#16172B; text-align:right;')} />
                      </label>
                      <label style={css('flex:1 1 90px; font-size:11px; color:#7A8099; font-weight:600;')}>{t.target}
                        <input type="number" value={g.target} onChange={g.onTarget} style={css('display:block; width:100%; margin-top:4px; border:1px solid #E2E4EE; border-radius:9px; padding:8px 10px; font-size:13px; color:#16172B; text-align:right;')} />
                      </label>
                      <label style={css('flex:1 1 90px; font-size:11px; color:#7A8099; font-weight:600;')}>{t.perMonthField}
                        <input type="number" value={g.monthly} onChange={g.onMonthly} style={css('display:block; width:100%; margin-top:4px; border:1px solid #E2E4EE; border-radius:9px; padding:8px 10px; font-size:13px; color:#16172B; text-align:right;')} />
                      </label>
                    </div>
                    <div style={css('display:flex; justify-content:space-between; align-items:flex-end; gap:12px; margin-top:14px;')}>
                      <div style={css('font-size:12px; color:#868BA3; line-height:1.5; flex:1;')}>{g.note}</div>
                      <button onClick={g.onRemove} style={css('border:none; background:none; cursor:pointer; color:#C2C6D8; font-size:12px; font-weight:700; flex-shrink:0;')}>{t.remove}</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* net worth + wealth */}
            <div style={css('display:flex; flex-wrap:wrap; gap:16px;')}>
              <div style={css('flex:1.3 1 360px; min-width:0; background:#fff; border-radius:18px; padding:22px 24px; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 18px 36px -24px rgba(20,22,40,.22);')}>
                <div style={css('display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:14px;')}>
                  <div>
                    <div style={css('font-size:13px; color:#7A8099; font-weight:700;')}>{t.netWorth}</div>
                    <div style={css('font-size:34px; font-weight:800; color:#16172B; margin-top:3px; letter-spacing:-.02em; font-variant-numeric:tabular-nums;')}>{money(netWorth)}</div>
                  </div>
                  <button onClick={addAsset} style={css('border:none; cursor:pointer; background:#F1F2F8; color:#4A4F66; font-weight:700; font-size:12px; padding:7px 12px; border-radius:999px;')}>{t.addAsset}</button>
                </div>
                <div style={css('display:flex; height:12px; border-radius:7px; overflow:hidden; margin-bottom:7px;')}>
                  <div style={css(`width:${nwAssetW.toFixed(1)}%; background:#0FAE78;`)} />
                  <div style={css('flex:1; background:#FF6B5E;')} />
                </div>
                <div style={css('display:flex; justify-content:space-between; font-size:11.5px; color:#7A8099; font-weight:600; margin-bottom:14px;')}><span>{t.assets} {money(totalAssets)}</span><span>{t.debtStrategy} {money(totalDebt)}</span></div>
                {assetsView.map((a, i) => (
                  <div key={i} style={css('display:flex; align-items:center; gap:9px; padding:5px 0; border-bottom:1px solid #F3F4F8;')}>
                    <span style={css(`width:9px; height:9px; border-radius:3px; background:${a.color}; flex-shrink:0;`)} />
                    <input type="text" value={a.name} onChange={a.onName} style={css(nameInput)} />
                    <span style={css('font-size:12px; color:#9AA0B6;')}>$</span>
                    <input type="number" value={a.amt} onChange={a.onAmt} style={css('width:84px; text-align:right; border:1px solid #E2E4EE; border-radius:8px; padding:6px 8px; font-size:13px;')} />
                    <button onClick={a.onRemove} style={css('border:none; background:none; cursor:pointer; color:#C2C6D8; font-size:16px; padding:2px 4px;')}>×</button>
                  </div>
                ))}
              </div>
              <div style={css('flex:1 1 280px; min-width:0; background:linear-gradient(135deg,#4F46E5 0%,#6D28D9 100%); border-radius:18px; padding:24px; color:#fff; position:relative; overflow:hidden; box-shadow:0 1px 2px rgba(79,70,229,.12), 0 22px 44px -26px rgba(79,70,229,.55);')}>
                <div style={css('position:absolute; top:-50px; right:-30px; width:150px; height:150px; border-radius:50%; background:rgba(255,255,255,.1);')} />
                <div style={css('position:relative;')}>
                  <div style={css('font-size:12px; font-weight:800; letter-spacing:.05em; text-transform:uppercase; color:#C7C4F5;')}>{t.wealth}</div>
                  <div style={css('font-size:12.5px; color:rgba(255,255,255,.8); margin-top:8px; line-height:1.5;')}>{t.wealthSub} {rr + '%'}</div>
                  <div style={css('display:flex; gap:22px; flex-wrap:wrap; margin-top:18px;')}>
                    <div>
                      <div style={css('font-size:11px; color:rgba(255,255,255,.65); font-weight:700; text-transform:uppercase;')}>{t.proj5}</div>
                      <div style={css('font-size:25px; font-weight:800; margin-top:4px; font-variant-numeric:tabular-nums;')}>{proj5Str}</div>
                    </div>
                    <div>
                      <div style={css('font-size:11px; color:#A7F3D0; font-weight:700; text-transform:uppercase;')}>{t.proj10}</div>
                      <div style={css('font-size:25px; font-weight:800; margin-top:4px; color:#A7F3D0; font-variant-numeric:tabular-nums;')}>{proj10Str}</div>
                    </div>
                  </div>
                  <div style={css('font-size:11.5px; color:rgba(255,255,255,.6); margin-top:16px; line-height:1.5;')}>{t.investingNow} {money(investStart)} · +{allocInvestStr}/mo</div>
                </div>
              </div>
            </div>

            <div style={css('font-size:11px; color:#9AA0B6; line-height:1.5; margin-top:4px;')}>{t.footer}</div>
          </div>

          {/* CHAT RAIL */}
          <div style={css('flex:1 1 330px; max-width:388px; min-width:0; position:sticky; top:24px; align-self:flex-start;')}>
            <div style={css('background:#fff; border-radius:20px; overflow:hidden; box-shadow:0 1px 2px rgba(20,22,40,.04), 0 22px 44px -26px rgba(20,22,40,.28);')}>
              <div style={css('display:flex; align-items:center; gap:11px; padding:18px 20px; border-bottom:1px solid #F0F1F6;')}>
                <div style={css('width:36px; height:36px; border-radius:11px; background:#E2F6EF; color:#0E9E6E; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:12px;')}>AI</div>
                <div style={css('flex:1; min-width:0;')}>
                  <div style={css('font-size:14px; font-weight:800; color:#16172B;')}>{t.helper}</div>
                  <div style={css('font-size:11.5px; color:#868BA3; margin-top:1px;')}>{t.helperSub}</div>
                </div>
                {messages.length > 0 && (
                  <button onClick={clearChat} style={css('border:none; background:#F1F2F8; color:#7A8099; font-size:11px; font-weight:700; padding:6px 11px; border-radius:999px; cursor:pointer;')}>{t.clear}</button>
                )}
              </div>
              <div ref={threadRef} style={css('padding:18px 20px; display:flex; flex-direction:column; gap:11px; max-height:calc(100vh - 300px); min-height:320px; overflow-y:auto;')}>
                {messages.length === 0 && (
                  <div>
                    <div style={css('font-size:12.5px; color:#868BA3; margin-bottom:11px;')}>{t.tryAsking}</div>
                    <div style={css('display:flex; flex-direction:column; gap:8px; align-items:flex-start;')}>
                      {suggestions.map((s, i) => (
                        <button key={i} onClick={s.onClick} style={css('border:1px solid #C7E6D8; background:#F4FBF8; color:#0E9E6E; font-size:12.5px; font-weight:600; padding:9px 13px; border-radius:12px; cursor:pointer; text-align:left; width:100%;')}>{s.label}</button>
                      ))}
                    </div>
                  </div>
                )}
                {msgs.map((msg, i) => (
                  <div key={i} style={css(`display:flex; justify-content:${msg.justify};`)}>
                    <div style={css(`max-width:86%; font-size:13.5px; line-height:1.55; padding:10px 14px; border-radius:15px; white-space:pre-wrap; background:${msg.bg}; color:${msg.color}; border:1px solid ${msg.border};`)}>{msg.content}</div>
                  </div>
                ))}
                {busy && (
                  <div style={css('display:flex; justify-content:flex-start;')}>
                    <div style={css('display:inline-flex; align-items:center; gap:5px; padding:12px 15px; border-radius:15px; background:#F3F4F9; border:1px solid #EAEBF2;')}>
                      <span style={{ ...css('width:6px; height:6px; border-radius:50%; background:#A7ADC4;'), animation: 'blink 1.2s infinite 0s' }} />
                      <span style={{ ...css('width:6px; height:6px; border-radius:50%; background:#A7ADC4;'), animation: 'blink 1.2s infinite .2s' }} />
                      <span style={{ ...css('width:6px; height:6px; border-radius:50%; background:#A7ADC4;'), animation: 'blink 1.2s infinite .4s' }} />
                    </div>
                  </div>
                )}
              </div>
              <div style={css('display:flex; gap:9px; padding:14px 16px; border-top:1px solid #F0F1F6; align-items:flex-end;')}>
                <textarea
                  value={input}
                  onChange={(e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'; setInput(e.target.value); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input); } }}
                  placeholder={t.chatPlaceholder}
                  rows={1}
                  style={css('flex:1; min-width:0; resize:none; border:1px solid #E2E4EE; border-radius:13px; padding:11px 14px; font-size:13.5px; color:#16172B; outline:none; max-height:120px; line-height:1.4; background:#FBFBFE;')}
                />
                <button onClick={() => ask(input)} style={css(`border:none; background:${ready ? on : '#C5C8DA'}; color:#fff; font-weight:700; font-size:13px; padding:11px 18px; border-radius:13px; cursor:${ready ? 'pointer' : 'default'};`)}>{t.send}</button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
