// 4.0.14 (user): Korean stocks in the 기업 tab without an OpenDART key — name, key numbers, quarterly results and the
// investor trend (외국인 / 기관 / 개인 순매수) from Naver Finance's public mobile API (host channel naver:kr-stock, no key).
// parseNaverKr(raw) turns the host's raw parts into the same `data.values` fields the company view already reads;
// mergeNaverKr(data, parsed) only fills what OpenDART left empty, so a configured DART key still wins.

const EOK = 1e8, JO = 1e12;

// "149,200" "13.87배" "34.57%" "+145,929" "10,869원" -> number; "-", "", "N/A" -> null
export function naverNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v ?? '').replace(/[,\s원배%]/g, '');
  if (!s || s === '-' || s === '+' || /^N\/?A$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// "23조 9,142억" / "9,142억" / "1조" -> KRW
export function naverMoney(v) {
  const s = String(v ?? '').replace(/[,\s원]/g, '');
  if (!s || s === '-') return null;
  const jo = /([\d.]+)조/.exec(s), eok = /([\d.]+)억/.exec(s);
  if (!jo && !eok) return naverNumber(s);
  return (jo ? Number(jo[1]) * JO : 0) + (eok ? Number(eok[1]) * EOK : 0);
}

// finance/quarter|annual -> [{key, end:'2026-09', consensus, rows:{매출액: n, ...}}] newest first, consensus columns dropped
function periods(part) {
  const info = part?.financeInfo;
  if (!info?.trTitleList?.length || !info.rowList?.length) return [];
  return info.trTitleList
    .filter(t => t.isConsensus !== 'Y')
    .map(t => ({
      key: t.key,
      end: String(t.title || t.key).replace(/\.$/, '').replace('.', '-'),
      rows: Object.fromEntries(info.rowList.map(r => [r.title, naverNumber(r.columns?.[t.key]?.value)])),
    }))
    .sort((a, b) => String(b.key).localeCompare(String(a.key)));
}

const growth = (now, before) => Number.isFinite(now) && Number.isFinite(before) && before > 0 ? (now / before - 1) * 100 : null;
// 4.0.16 (review): a % from a zero or negative base means nothing, so growth stays null there (screens and the verdict
// read the number) and the company tab shows the turn in words instead: 흑자전환 / 적자전환 / 적자지속.
const growthNote = (now, before) => !Number.isFinite(now) || !Number.isFinite(before) || before > 0 ? null : now > 0 ? 'turnaround' : before < 0 ? 'lossCont' : now < 0 ? 'toLoss' : null;
const day = s => /^\d{8}$/.test(String(s)) ? String(s).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') : String(s || '');

export function parseNaverKr(raw) {
  const it = raw?.integration;
  if (!it?.stockName) return null;
  const info = Object.fromEntries((it.totalInfos || []).map(x => [x.code, x.value]));
  const q = periods(raw.quarter), y = periods(raw.annual);
  const values = {
    companyName: String(it.stockName),
    country: 'KR',
    marketCap: naverMoney(info.marketValue),
    pe: naverNumber(info.per),
    eps: naverNumber(info.eps),
    pb: naverNumber(info.pbr),
    dividendYield: naverNumber(info.dividendYieldRatio),
    foreignRate: naverNumber(info.foreignRate),
    high52: naverNumber(info.highPriceOf52Weeks),
    low52: naverNumber(info.lowPriceOf52Weeks),
  };
  // Q1 = latest reported quarter; growth = same quarter a year before (Q1 vs Q5)
  q.slice(0, 6).forEach((p, i) => {
    const n = i + 1, ago = q[i + 4];
    const sales = Number.isFinite(p.rows['매출액']) ? p.rows['매출액'] * EOK : null;
    values['epsQ' + n] = p.rows.EPS;
    values['salesQ' + n] = sales;
    values['epsQGrowth' + n] = ago ? growth(p.rows.EPS, ago.rows.EPS) : null;
    values['salesQGrowth' + n] = ago ? growth(p.rows['매출액'], ago.rows['매출액']) : null;
    values['epsQGrowthNote' + n] = ago ? growthNote(p.rows.EPS, ago.rows.EPS) : null;
  });
  if (y[0]) {
    values.epsY1 = y[0].rows.EPS;
    values.salesY1 = Number.isFinite(y[0].rows['매출액']) ? y[0].rows['매출액'] * EOK : null;
    values.epsYGrowth1 = y[1] ? growth(y[0].rows.EPS, y[1].rows.EPS) : null;
    values.epsYGrowthNote1 = y[1] ? growthNote(y[0].rows.EPS, y[1].rows.EPS) : null;
    values.returnOnEquity = y[0].rows.ROE;
    values.netMargin = y[0].rows['순이익률'];
  }
  const flow = (Array.isArray(raw.trend) ? raw.trend : []).map(r => ({
    date: day(r.bizdate),
    foreign: naverNumber(r.foreignerPureBuyQuant),
    organ: naverNumber(r.organPureBuyQuant),
    individual: naverNumber(r.individualPureBuyQuant),
    foreignHold: naverNumber(r.foreignerHoldRatio),
    close: naverNumber(r.closePrice),
  })).filter(r => r.date && [r.foreign, r.organ, r.individual].some(Number.isFinite));
  return {
    name: values.companyName,
    values,
    quarterEnds: q.slice(0, 6).map(p => p.end),
    qEnd: q[0]?.end || '',
    flow,
    asOf: flow[0]?.date || '',
    at: raw.at || Date.now(),
  };
}

// Fill the company data with Naver's numbers where OpenDART had none.
export function mergeNaverKr(data, nv) {
  if (!nv) return data;
  if (!data) return {values: {...nv.values}, quarterEnds: nv.quarterEnds, qEnd: nv.qEnd, currency: 'KRW', source: 'Naver Finance', asOf: nv.asOf, naver: nv};
  const values = {...(data.values || {})};
  const ownQuarters = !!data.quarterEnds?.length;
  for (const [k, v] of Object.entries(nv.values)) if (!(ownQuarters && /Q(Growth)?\d$/.test(k)) && (values[k] === null || values[k] === undefined || values[k] === '') && v !== null && v !== undefined) values[k] = v;
  return {...data, values, quarterEnds: data.quarterEnds?.length ? data.quarterEnds : nv.quarterEnds, qEnd: data.qEnd || nv.qEnd, source: data.source ? data.source + ' · Naver Finance' : 'Naver Finance', naver: nv};
}
