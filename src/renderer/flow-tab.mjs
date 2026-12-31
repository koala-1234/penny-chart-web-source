import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// 수급 서브탭: 증권사를 골라 투자자별·프로그램 수급을 봅니다.
// 연결된 증권사를 먼저 보여 주고, 연결 안 된 곳은 "연결 안 됨"으로 표시합니다.
// 칸마다 출처·기준일·잠정 여부·시장 범위를 적고, 값이 없으면 0이 아니라 —로 둡니다.
// 알림은 이 탭에서 증권사마다 켜고 끕니다: 켠 증권사의 새 수급 자료가 도착하면 가격 알림과 같은 Windows 알림·Discord로 보냅니다.
// 보고 있는 증권사가 아니어도 켜 둔 증권사는 뒤에서 1분마다 확인합니다.
import {call} from './toss-feed.mjs';
import {keyOffer} from './key-offer.mjs';
import {renderFlowHistory,mergeFlowRecords,showUnusualFlowPopup,setFlowNameLookup} from './flow-history-ui.mjs';
import {unusualFlow,wonText} from './flow-signal.mjs';
import {lookupSymbol} from './universe.mjs';
import {language} from './i18n.mjs';

const PROVIDER_LABELS={kis:l10n('menus.e0d5b0d362bd'),kiwoom:l10n('menus.44ede0465026'),ls:l10n('menus.d7b8ca5b1613'),meritz:l10n('menus.31e3c8ac23f9'),daishin:l10n('menus.2fa5cc10ab64')};
const FLOW_IDS = ['kis', 'kiwoom', 'ls', 'meritz', 'daishin'];
const ALERT_KEY = 'flow.alertBrokers', OLD_ALERT_KEY = 'flow.alertOn', SENT_KEY = 'flow.alertSent', UNUSUAL_KEY = 'flow.unusualSent';
// 3.2.109: one 특이 수급동향 popup per stock, data day and side (buy / sell), even across restarts
const unusualSent = () => { try { const v = JSON.parse(localStorage.getItem(UNUSUAL_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const markUnusual = id => { try { localStorage.setItem(UNUSUAL_KEY, JSON.stringify([...unusualSent().filter(x => x !== id), id].slice(-300))); } catch {} };
// price and day change of the stock from the chart that shows it (flow comes in shares; amounts are shares × this price)
const KST_DAY = t => { const ms = typeof t === 'number' ? (t < 2e10 ? t * 1000 : t) : Date.parse(t); return Number.isFinite(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 10) : ''; };
function chartQuote(symbol) {
  try {
    const cell = window.grid?.cells?.().find(c => c.widget?.symbol() === symbol) || (window.grid?.active()?.widget?.symbol() === symbol ? window.grid.active() : null);
    const bars = cell?.widget?.series?.getData?.() || [], last = bars.at(-1);
    if (!(last?.close > 0)) return { price: null, change: null };
    const day = KST_DAY(last.time), prior = [...bars].reverse().find(b => b.close > 0 && KST_DAY(b.time) && KST_DAY(b.time) < day);
    return { price: last.close, change: prior ? (last.close / prior.close - 1) * 100 : null };
  } catch { return { price: null, change: null }; }
}
// 한 증권사 · 종목 · 기준일의 수급 알림은 한 번만 보냅니다(잠정치가 바뀌어도, 앱을 다시 켜도). 최근 500건을 기억합니다.
const sentList = () => { try { const v = JSON.parse(localStorage.getItem(SENT_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const markSent = id => { try { localStorage.setItem(SENT_KEY, JSON.stringify([...sentList().filter(x => x !== id), id].slice(-500))); } catch {} };
const POLL_MS = 2000;
const FRESH_MS = 60000;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const fmt = n => (n === null || n === undefined ? '—' : (n > 0 ? '+' : '') + Number(n).toLocaleString(uiLocale()));
const signClass = n => (n === null || n === undefined || n === 0 ? '' : n > 0 ? 'flow-pos' : 'flow-neg');
const cell = n => `<td class="num ${signClass(n)}">${fmt(n)}</td>`;
const badge = provisional => `<span class="flow-badge${provisional ? '' : ' flow-final'}">${provisional ? l10n('fh.prov') : l10n('fh.final')}</span>`;
const table = (head, rowsHtml) =>
  `<table class="flow-table"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>`;
const section = (title, meta, html) => `<section class="flow-sec"><h4>${esc(title)} <small>${esc(meta)}</small></h4>${html}</section>`;
const empty = text => `<p class="hint">${esc(text)}</p>`;

export function initFlowTab() {
  const tab = document.querySelector('#flowTab');
  if (!tab) return;
  const $ = id => tab.querySelector('#' + id);
  let history=[];
  const historyHost=document.createElement('section');historyHost.className='flow-history';historyHost.innerHTML='<h4>'+l10n('fh.received2')+'</h4><p class="hint">'+l10n('fs.historyHint')+'</p><div id="flowHistoryRows"></div>';tab.append(historyHost);
  const paintHistory=()=>renderFlowHistory($('flowHistoryRows'),history);
  setFlowNameLookup(s=>lookupSymbol(s)?.name||'');
  // 3.2.109 (user): ordinary flow only goes into the list below; 특이 수급동향 also pops up
  window.tossDesk.onFlowAlert?.(row=>{history=mergeFlowRecords(history,[row]);paintHistory();if(row.unusual)showUnusualFlowPopup(row);});
  void call('getFlowHistory').then(rows=>{history=mergeFlowRecords(history,rows);paintHistory();}).catch(e=>{$('flowHistoryRows').textContent=e.message;});
  paintHistory();
  let providers = [];
  let generation = 0, busy = false, identity = '', lastFetch = 0;
  const seen = new Map(); // identity → last fingerprint, so the first load only sets the baseline
  // 알림을 켠 증권사 id 목록. 예전 한 칸짜리 설정(켜짐)은 처음 연결된 증권사 하나로 옮깁니다.
  const readAlerts = () => { try { const v = JSON.parse(localStorage.getItem(ALERT_KEY) || 'null'); return new Set(Array.isArray(v) ? v.filter(id => id === 'toss' || FLOW_IDS.includes(id)) : []); } catch { return new Set(); } };
  let alerts = readAlerts(), migrateOld = (() => { try { return localStorage.getItem(ALERT_KEY) === null && localStorage.getItem(OLD_ALERT_KEY) === '1'; } catch { return false; } })();
  const saveAlerts = () => { try { localStorage.setItem(ALERT_KEY, JSON.stringify([...alerts])); localStorage.removeItem(OLD_ALERT_KEY); } catch {} };
  const alertOn = provider => alerts.has(provider) && providers.some(p => p.id === provider && p.configured);
  const lastCheck = new Map(), checking = new Set(); // provider|symbol → last fetch time (alerts and the visible table share it)
  const currentSymbol = () => window.grid?.active()?.widget?.symbol() || '';
  const status = text => { $('flowStatus').textContent = text; };
  const clearBody = () => { $('flowBody').innerHTML = ''; };

  async function loadProviders() {
    const [settings, list] = await Promise.all([call('getSettings').catch(() => null), call('getBrokers').catch(() => null)]);
    const tossConfigured = !!settings && !settings.mockMode && !!settings.hasClientId && !!settings.hasClientSecret;
    const rest = (list?.providers || []).filter(p => FLOW_IDS.includes(p.id)).map(p => ({ id: p.id, name: PROVIDER_LABELS[p.id]||p.name, configured: p.configured === true }));
    providers = [{ id: 'toss', name: l10n("ui.9ebbab33d53c"), configured: tossConfigured }, ...rest]
      .map((p, index) => ({ ...p, index }))
      .sort((a, b) => Number(b.configured) - Number(a.configured) || a.index - b.index); // 연결된 곳 먼저
    const select = $('flowBroker');
    const previous = select.value;
    select.replaceChildren(...providers.map(p => new Option(p.configured ? p.name : p.name + l10n("menus.8779295884bd"), p.id)));
    select.value = providers.some(p => p.id === previous) ? previous : (providers.find(p => p.configured) || providers[0]).id;
    if (migrateOld) { migrateOld = false; const first = providers.find(p => p.configured); if (first) { alerts.add(first.id); saveAlerts(); } }
    paintAlerts();
  }

  function paintAlerts() {
    const host = $('flowAlertList');
    host.replaceChildren(...providers.map(p => {
      const label = document.createElement('label'), box = document.createElement('input');
      label.className = 'check'; box.type = 'checkbox'; box.dataset.provider = p.id; box.checked = alerts.has(p.id); box.disabled = !p.configured;
      box.onchange = () => {
        if (box.checked) alerts.add(p.id); else alerts.delete(p.id);
        saveAlerts();
        for (const k of [...seen.keys()]) if (k.startsWith(p.id + '|')) seen.delete(k); // turning on starts a fresh baseline, so old data does not alert
        if (box.checked) void checkAlerts(p.id);
      };
      label.append(box, document.createTextNode(p.name + (p.configured ? '' : l10n("menus.8779295884bd"))));
      return label;
    }));
  }

  const fetchFlow = (provider, symbol) => provider === 'toss' ? call('getTossFlow', { symbol }) : call('getBrokerFlow', { provider, symbol, mode: 'daily' });

  // 켜 둔 증권사마다 지금 차트 종목을 1분에 한 번 받아 새 자료면 알립니다(화면에 보이는 증권사와 따로).
  async function checkAlerts(now = null) { // now = a provider to check right away (just turned on)
    const symbol = currentSymbol();
    if (!/^\d{6}$/.test(symbol)) return;
    for (const provider of now ? [now] : alerts) {
      const key = provider + '|' + symbol;
      if (!alertOn(provider) || checking.has(key) || (!now && Date.now() - (lastCheck.get(key) || 0) < FRESH_MS)) continue;
      checking.add(key); lastCheck.set(key, Date.now());
      try { notifyIfNew(provider, symbol, await fetchFlow(provider, symbol)); } catch { /* shown when that broker is opened */ } finally { checking.delete(key); }
    }
  }

  function render(provider, data) {
    const body = $('flowBody');
    if (provider === 'toss') {
      const inv = data.investor.rows, pro = data.program.rows;
      body.innerHTML =
        section(l10n("ui.a18369648307"), data.venue.investor + l10n("ui.2f822934f4fe"),
          inv.length ? table([l10n("ui.5caa75a8f14a"), l10n("ui.7a040b64bd4e"), l10n("ui.5bd804b76b11"), l10n("ui.6cdebd3bd929"), ''], inv.map(r =>
            `<tr><td>${esc(r.date)}</td>${cell(r.individual)}${cell(r.foreign)}${cell(r.institution)}<td>${badge(r.provisional)}</td></tr>`).join(''))
            : empty(l10n("ui.a842c85b0a9c"))) +
        section(l10n("ui.0aa3935199b9"), data.venue.program + l10n("ui.2f822934f4fe"),
          pro.length ? table([l10n("ui.5caa75a8f14a"), l10n("ui.5f8617ac352f"), l10n("ui.88afa0f8da45"), l10n("ui.3dcb27eda186"), ''], pro.map(r =>
            `<tr><td>${esc(r.date)}</td>${cell(r.arbitrage)}${cell(r.nonArbitrage)}${cell(r.total)}<td>${badge(r.provisional)}</td></tr>`).join(''))
            : empty(l10n("ui.bad6bc66b132"))) +
        `<p class="hint">${esc(data.note)}</p>`;
    } else {
      body.innerHTML =
        section(l10n("ui.c0b8d9ca5007"), data.venue + l10n("ui.2f822934f4fe"),
          data.rows.length ? table([l10n("ui.5caa75a8f14a"), l10n("ui.7a040b64bd4e"), l10n("ui.5bd804b76b11"), l10n("ui.6cdebd3bd929"), ''], data.rows.map(r =>
            `<tr><td>${esc(r.date)}</td>${cell(r.individual)}${cell(r.foreign)}${cell(r.institution)}<td>${badge(r.estimated)}</td></tr>`).join(''))
            : empty(l10n("ui.f4d473ec5981"))) +
        `<p class="hint">${esc(data.note)}</p>`;
    }
  }

  // 새 자료가 도착하면 알림. 처음 조회한 값은 기준점으로만 씁니다.
  // time = 기준일: 메인 창과 분리 창이 같은 자료를 받아도 메인 프로세스가 같은 알림으로 보고 한 번만 보냅니다.
  function notifyIfNew(provider, symbol, data) {
    const latest = provider === 'toss' ? (data.investor.latest || data.program.latest) : data.latest;
    const fingerprint = provider === 'toss' ? data.fingerprint : [symbol, latest?.date, latest?.individual, latest?.foreign, latest?.institution].join('|');
    const key = provider + '|' + symbol;
    const previous = seen.get(key);
    seen.set(key, fingerprint);
    if (previous === undefined || previous === fingerprint || !alertOn(provider) || !latest) return;
    const once = provider + '|' + symbol + '|' + fingerprint;
    if (sentList().includes(once)) return;
    const name = providers.find(p => p.id === provider)?.name || provider;
    const message = l10n("ui.3a2ceab8f1c1",{p0:(symbol),p1:(latest.date),p2:(fmt(latest.foreign)),p3:(fmt(latest.institution)),p4:(fmt(latest.individual)),p5:(l10n("ui.752244cf84ad"))});
    const program=provider==='toss'?data.program.latest:null;
    const summary=message+(program?l10n('fh.programLine',{n:fmt(program.total),d:program.date}):'');
    // 3.2.109: amounts are estimated with the chart price; 특이 수급동향 = foreign and institution on the same side, ≥ 100억 together
    const quote=chartQuote(symbol), stockName=lookupSymbol(symbol)?.name||'';
    const flow={investor: provider==='toss'?data.investor.latest:latest, program, venue: provider==='toss'?data.venue:{investor:data.venue}, ...(quote.price?{price:quote.price}:{})};
    const hit=unusualFlow(flow,quote.price), hitKey=hit&&[symbol,latest.date,hit.side].join('|'), fresh=hit&&!unusualSent().includes(hitKey);
    const at=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});
    const unusual=fresh?{...hit,change:quote.change,at}:null, lang=language==='en'?'en':'ko', label=stockName?stockName+' ('+symbol+')':symbol;
    const payload=unusual
      ? { title: l10n('fs.alertTitle',{side:l10n(hit.side==='sell'?'fs.pairSell':'fs.pairBuy'),at})+(latest.provisional?l10n('fs.provTail'):''), message: l10n('fs.alertBody',{name:label,change:Number.isFinite(quote.change)?' '+(quote.change>0?'+':'')+quote.change.toFixed(2)+'%':'',f:wonText(hit.foreign,lang),i:wonText(hit.institution,lang),t:wonText(hit.total,lang)}) }
      : { title: l10n("ui.cc7451bcef3d") + name, message: summary, quiet: true };
    void window.tossDesk.notifyAlert({ provider, alertId: 'flow', symbol, interval: 'flow', fingerprint: once, time: latest.date, flow, ...(stockName?{name:stockName}:{}), ...(unusual?{unusual}:{}), ...payload }).then(r=>{if(r.ok){markSent(once);if(unusual)markUnusual(hitKey);}else{seen.set(key,previous);status(r.error?.message||l10n('fh.saveFail'));}}).catch(e=>{seen.set(key,previous);status(e.message);});
  }

  async function refresh(force = false) {
    if (!providers.length) await loadProviders();
    const provider = $('flowBroker').value;
    const symbol = currentSymbol();
    const key = provider + '|' + symbol;
    if (key !== identity) { identity = key; generation++; busy = false; lastFetch = 0; clearBody(); }
    const info = providers.find(p => p.id === provider);
    if (!/^\d{6}$/.test(symbol)) { status(l10n("ui.2984b20382e7")); return; }
    if (!info?.configured) {
      clearBody();
      status(`${info?.name || provider}${l10n("menus.8779295884bd")}`);
      // 3.2.70: 키 넣기 상자를 바로 보여 줍니다. 토스·대신은 넣는 항목이 달라 옵션 › 연결로 보냅니다.
      const name = info?.name || provider, toOptions = { label: l10n('keyOffer.options'), run: () => window.optionsTabs?.open('connections') };
      const again = async () => { await loadProviders(); $('flowBroker').value = provider; void refresh(true); };
      $('flowBody').append(keyOffer(provider === 'toss' ? { title: name, text: l10n('keyOffer.flowToss'), fields: [], link: 'toss', extra: [toOptions] }
        : provider === 'daishin' ? { title: name, text: l10n('ui.937ae97139fd'), fields: [], extra: [toOptions] }
        : { title: name + ' API', text: l10n('keyOffer.flowBroker'), fields: [{ name: 'appKey', type: 'text', placeholder: 'App Key' }, { name: 'appSecret', placeholder: 'App Secret' }],
          save: v => call('saveBroker', { provider, ...v }), link: () => call('openBrokerPortal', { provider, target: 'guide' }), linkLabel: l10n('keyOffer.guide'), done: again, extra: [toOptions] }));
      return;
    }
    if (busy || (!force && Date.now() - lastFetch < FRESH_MS)) return;
    const g = generation;
    busy = true; lastFetch = Date.now(); $('flowRefresh').disabled = true;
    status(l10n("ui.20d8f48212e6"));
    try {
      lastCheck.set(key, Date.now());
      const data = await fetchFlow(provider, symbol);
      if (g !== generation) return;
      render(provider, data);
      status(`${lookupSymbol(symbol)?.name ? lookupSymbol(symbol).name + ' (' + symbol + ')' : symbol} · ${info.name}${l10n("menus.006d9e30b181")}${new Date(data.receivedAt).toLocaleTimeString(uiLocale())}`);
      notifyIfNew(provider, symbol, data);
    } catch (e) {
      if (g === generation) { clearBody(); status(e.message); }
    } finally {
      if (g === generation) { busy = false; $('flowRefresh').disabled = false; }
    }
  }

  $('flowBroker').onchange = () => void refresh(true);
  $('flowRefresh').onclick = () => void refresh(true);
  window.flowPanel = { refresh: async force => { await loadProviders(); await refresh(force); } };
  void loadProviders().then(() => refresh(true));
  // 탭이 보이는 동안 표를, 알림을 켜 둔 증권사는 탭과 상관없이 확인합니다. 값은 1분마다 새로 받습니다.
  setInterval(() => { if (!document.hidden && !tab.hidden) void refresh(); if (alerts.size) void checkAlerts(); }, POLL_MS);
  setInterval(() => void loadProviders().catch(() => {}), 60000);
}
