import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// 주문 탭: 「주문 증권사」 선택. 토스는 기존 흐름(desk.mjs) 그대로, 한국투자 · 키움 · LS는 이 모듈이 처리합니다.
// The main process does every safety check (real-order switch, confirmation dialog, duplicate intent, amount limit);
// this file only shows the state and passes the form values on.
import { call } from './toss-feed.mjs';
import { setPaperActive, submit as paperSubmit, initPaperTrading } from './paper-trading.mjs';

const $ = s => document.querySelector(s);
const KEY = 'desktop.orderBroker';
const NAMES = { paper: l10n('paper.broker'), toss: l10n("ui.2652bbefafe8"), kis: l10n("menus.e0d5b0d362bd"), kiwoom: l10n("menus.44ede0465026"), ls: l10n("menus.d7b8ca5b1613") };
let provider = 'toss', accounts = [], busy = false;

const read = () => { try { return localStorage.getItem(KEY) || 'toss'; } catch { return 'toss'; } };
const remember = v => { try { localStorage.setItem(KEY, v); } catch { /* private window */ } };
const say = text => { const el = $('#orderResult'); if (el) el.textContent = text; };
const current = () => accounts.find(a => a.provider === provider);
const tossOnly = () => [$('#orderAccount')?.closest('.row'), $('#liveOrders')?.closest('label'), $('#orderMode'), $('#orderHistory')?.closest('.row'), $('#orderRows'), $('#orderBracket')].filter(Boolean);

function referencePrice(symbol) {
  const w = window.grid?.active()?.widget;
  if (!w || w.symbol?.() !== symbol) return null;
  const last = w.series?.getData?.().at(-1)?.close;
  return Number.isFinite(last) && last > 0 ? last : null;
}

function paintSelect() {
  const select = $('#orderBroker');
  const rows = accounts.slice().sort((a, b) => Number(b.ready) - Number(a.ready));
  // 4.0.14 (user): 모의투자 (paper account inside the app) right after Toss
  const paper = new Option(NAMES.paper, 'paper'); paper.title = l10n('paper.hint');
  select.replaceChildren(new Option(l10n("ui.0287e8c3c6cb"), 'toss'), paper);
  for (const a of rows) {
    const o = new Option(a.ready ? NAMES[a.provider] + (a.demo ? l10n("ui.0dc1d57fdb1c") : '') : NAMES[a.provider] + ' · ' + (a.configured ? l10n("ui.a9685449026a") : l10n("ui.172d48009787")), a.provider);
    o.disabled = !a.ready; if (!a.ready) o.title = a.error || '';
    select.append(o);
  }
  if (provider !== 'paper' && !rows.some(a => a.provider === provider && a.ready)) provider = 'toss';
  select.value = provider;
}

function sync() {
  const paper = provider === 'paper', broker = provider !== 'toss' && !paper, a = current();
  for (const el of tossOnly()) el.hidden = broker || paper;
  if (paper && $('#orderBracket')) $('#orderBracket').hidden = false;
  $('#brokerOrderBox').hidden = !broker;
  $('#brokerOpenBox').hidden = !broker;
  setPaperActive(paper);
  $('#orderTitle').textContent = paper ? l10n('paper.title') : broker ? NAMES[provider] + l10n("ui.57eb24fa5403") : l10n("ui.98d0193930fe");
  $('#orderIntro').textContent = paper ? l10n('paper.intro') : broker
    ? l10n("ui.d50f5a7f8f0a")
    : l10n("ui.1bbf858c9d7d");
  $('#submitOrder').textContent = paper ? l10n('paper.submit') : l10n("ui.ad0dc971fc83");
  if (paper) { $('#submitOrder').disabled = busy; return; }
  if (!broker || !a) return;
  $('#brokerOrderAccount').textContent = l10n("ui.81677e183e79") + a.label;
  const live = $('#brokerLiveOrders');
  live.checked = !!a.live; live.disabled = a.demo;
  live.nextElementSibling.textContent = NAMES[provider] + l10n("ui.ea89203208ba");
  $('#brokerOrderLimit').value = a.limitKrw;
  $('#brokerOrderMode').textContent = a.demo ? l10n("ui.79403f385a87")
    : a.live ? l10n("ui.e61fcb3f593b") : l10n("ui.3c20b557e6ee");
  $('#submitOrder').disabled = busy || (!a.demo && !a.live);
}

async function reload() {
  const [list, brokers] = await Promise.all([call('getBrokerOrderAccounts'), call('getBrokers').catch(() => ({ providers: [] }))]);
  accounts = list.map(a => ({ ...a, configured: !!brokers.providers?.find(p => p.id === a.provider)?.configured }));
  paintSelect(); sync();
}

async function refreshOpen() {
  if (provider === 'toss' || provider === 'paper') return;
  const rows = $('#brokerOrderRows'), button = $('#brokerOrderRefresh');
  button.disabled = true;
  try {
    const { orders } = await call('getBrokerOpenOrders', { provider });
    rows.replaceChildren();
    if (!orders.length) { rows.textContent = l10n("ui.bf50813f811e"); return; }
    for (const o of orders) {
      const row = document.createElement('div'); row.className = 'order-row';
      const info = document.createElement('div');
      info.textContent = l10n("ui.170de6f5b174",{p0:(o.symbol),p1:(o.name ? ' ' + o.name : ''),p2:(o.side === 'BUY' ? l10n("ui.31e4d31e38e4") : o.side === 'SELL' ? l10n("ui.62a65c169fe6") : ''),p3:(o.quantity ?? '?'),p4:(o.remaining ?? '?'),p5:(o.price ? o.price.toLocaleString(uiLocale()) + l10n("ui.21ba070b23b6") : l10n("ui.b1fd715c0691")),p6:(o.orderNo)});
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = l10n("ui.7f7c5aa8aceb");
      cancel.onclick = async () => {
        if (busy) return; busy = true; cancel.disabled = true;
        try { const r = await call('cancelBrokerOrder', { provider, orderNo: o.orderNo }); say(r.status === 'SENT' ? l10n("ui.8713c54e32e3") : l10n("ui.5c5d7eb99576")); await refreshOpen(); }
        catch (e) { say(e.message); } finally { busy = false; cancel.disabled = false; }
      };
      row.append(info, cancel); rows.append(row);
    }
  } catch (e) { rows.textContent = ''; say(e.message); } finally { button.disabled = false; }
}

async function submit(e) {
  if (provider === 'toss') return; // desk.mjs handles Toss
  e.preventDefault(); e.stopImmediatePropagation();
  if (provider === 'paper') { await paperSubmit(); return; }
  if (busy) return;
  busy = true; $('#submitOrder').disabled = true;
  try {
    const symbol = $('#orderSymbol').value.trim().toUpperCase();
    const r = await call('placeBrokerOrder', {
      provider, intentId: crypto.randomUUID(), symbol, side: $('#orderSide').value, orderType: $('#orderType').value,
      quantity: $('#orderQty').value, price: $('#orderPrice').value, referencePrice: referencePrice(symbol)
    });
    say(r.status === 'CANCELLED' ? l10n("ui.a8e34f185e39")
      : (r.status === 'DEMO_SENT' ? l10n("ui.120739557390") : l10n("ui.c590515e2b17")) + (r.orderNo ? l10n("ui.b92a08061464") + r.orderNo : '') + l10n("ui.c1d3dcb6c164"));
    if (r.status !== 'CANCELLED') await refreshOpen();
  } catch (err) { say(err.message); } finally { busy = false; sync(); }
}

export async function initBrokerOrders() {
  const tab = $('#orderTab');
  if (!tab || !window.tossDesk?.getBrokerOrderAccounts) return;
  provider = read();
  tab.addEventListener('submit', submit, true); // capture: runs before desk.mjs's Toss handler
  $('#orderBroker').onchange = async e => {
    provider = e.target.value; remember(provider); say(''); sync();
    if (provider === 'paper') window.desk?.useActive?.();
    else if (provider !== 'toss') { $('#orderCurrency').textContent = 'KRW'; await refreshOpen(); }
    else window.desk?.loadAccounts?.();
  };
  $('#brokerLiveOrders').onchange = async e => {
    const box = e.target; box.disabled = true;
    try { await call('saveBroker', { provider, liveOrders: box.checked }); await reload(); say(box.checked ? NAMES[provider] + l10n("ui.9fc4a6f526e6") : NAMES[provider] + l10n("ui.e1103bc5736e")); }
    catch (err) { box.checked = !box.checked; say(err.message); } finally { sync(); }
  };
  $('#brokerOrderLimit').onchange = async e => {
    try { await call('saveBroker', { provider, maxOrderKrw: Number(e.target.value) }); await reload(); say(l10n("ui.673812482fe1") + Number(e.target.value).toLocaleString(uiLocale()) + l10n("ui.ff24d34fd35f")); }
    catch (err) { say(err.message); sync(); }
  };
  $('#brokerOrderRefresh').onclick = () => refreshOpen();
  initPaperTrading();
  try { await reload(); } catch { accounts = []; paintSelect(); sync(); }
  window.brokerOrderUI = { active: () => provider !== 'toss', paper: () => provider === 'paper', sync, async refresh() { await reload().catch(() => {}); await refreshOpen(); if (provider === 'paper') await window.paperTrading?.refresh(); } };
}
