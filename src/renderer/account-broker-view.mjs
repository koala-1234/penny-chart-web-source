import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// 계좌 탭 › one broker account (한국투자 · 키움 · LS · 메리츠 · 대신): 요약 · 보유종목 · 주문내역(미체결).
// data = {accounts:[{label,items,totals,note,scope}], orders:[...]|null, ordersError}. Read-only; orders are placed and cancelled in the 주문 tab.
import { accountNumber } from './account-panel.mjs';

const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const tone = v => (Number(v) > 0 ? 'up' : Number(v) < 0 ? 'down' : '');
const rate = (p, c) => (Number(c) > 0 && Number.isFinite(Number(p)) ? (Number(p) / Number(c) * 100).toLocaleString(uiLocale(), { maximumFractionDigits: 2 }) + '%' : '—');
function metric(label, value, note, cls) { const c = el('div', undefined, 'account-metric'); c.append(el('span', label), el('strong', value, cls), el('small', note)); return c; }

export function paintBroker(root, view, data) {
  if (!data) { root.append(el('p', l10n("ui.e7c6673f089d"), 'account-empty')); return; }
  const accounts = data.accounts || [];
  if (view === 'summary') {
    root.append(el('h4', l10n("ui.18766325f0ee")));
    if (!accounts.length) root.append(el('p', l10n("ui.5d57d3676b10"), 'account-empty'));
    for (const a of accounts) {
      root.append(el('p', a.label + ' · ' + (a.scope || ''), 'account-help'));
      for (const t of a.totals || []) {
        const box = el('section', undefined, 'account-currency'), grid = el('div', undefined, 'account-metrics');
        box.append(el('h5', t.currency === 'KRW' ? l10n("ui.d4bb528ab042") : t.currency + l10n("menus.204efe11f9fb")));
        grid.append(
          metric(l10n("ui.3853d9c036b6"), accountNumber(t.purchaseAmount, t.currency), l10n("ui.d36cda981c5e")),
          metric(l10n("ui.02137cfb7921"), accountNumber(t.marketValue, t.currency), l10n("ui.690c28d27d78")),
          metric(l10n("ui.44acd676e780"), accountNumber(t.profitLoss, t.currency), l10n("menus.bcebe9a74ca4") + rate(t.profitLoss, t.purchaseAmount), tone(t.profitLoss)),
          metric(l10n("menus.6102409b7f77"), t.cash == null ? l10n("ui.6a335d30a24d") : accountNumber(t.cash, t.currency), l10n("ui.0a5ba11dfe20")));
        box.append(grid); root.append(box);
      }
      if (a.note) root.append(el('p', a.note, 'account-help'));
    }
  }
  if (view === 'holdings') {
    root.append(el('h4', l10n("ui.cae4214fd252")));
    const items = accounts.flatMap(a => (a.items || []).map(i => ({ ...i, account: a.label })));
    if (!items.length) root.append(el('p', l10n("ui.6964d29a8881"), 'account-empty'));
    for (const i of items) {
      const card = el('article', undefined, 'holding-card'), head = el('div', undefined, 'holding-head'), grid = el('div', undefined, 'account-key-grid');
      head.append(el('strong', i.name || i.symbol), el('small', i.symbol + ' · ' + i.currency + (accounts.length > 1 ? ' · ' + i.account : '')));
      for (const [label, text, cls] of [[l10n("ui.3f6fa4536eaf"), accountNumber(i.quantity) + l10n("ui.752244cf84ad")], [l10n("ui.3853d9c036b6"), accountNumber(i.purchaseAmount, i.currency)], [l10n("ui.02137cfb7921"), accountNumber(i.marketValue, i.currency)], [l10n("ui.44acd676e780"), accountNumber(i.profitLoss, i.currency) + ' · ' + rate(i.profitLoss, i.purchaseAmount), tone(i.profitLoss)]]) {
        const cell = el('div'); cell.append(el('span', label), el('b', text, cls)); grid.append(cell);
      }
      card.append(head, grid); root.append(card);
    }
  }
  if (view === 'orders') {
    root.append(el('h4', l10n("ui.cf44bcdccad4")), el('p', l10n("ui.a459b1714929"), 'account-help'));
    if (data.ordersError) root.append(el('p', data.ordersError, 'account-empty'));
    else if (!data.orders) root.append(el('p', l10n("ui.79bcf0f9714b"), 'account-empty'));
    else if (!data.orders.length) root.append(el('p', l10n("ui.bf50813f811e"), 'account-empty'));
    else for (const o of data.orders) {
      const card = el('article', undefined, 'holding-card'), head = el('div', undefined, 'holding-head'), grid = el('div', undefined, 'account-key-grid');
      head.append(el('strong', (o.name || o.symbol) + ' · ' + (o.side === 'BUY' ? l10n("ui.31e4d31e38e4") : o.side === 'SELL' ? l10n("ui.62a65c169fe6") : '')), el('small', o.symbol + l10n("ui.b92a08061464") + o.orderNo));
      for (const [label, text] of [[l10n("ui.1462030defac"), accountNumber(o.quantity) + l10n("ui.752244cf84ad")], [l10n("ui.fbc16456681a"), accountNumber(o.remaining) + l10n("ui.752244cf84ad")], [l10n("ui.c8fc4c00499f"), o.price ? accountNumber(o.price, 'KRW') : l10n("ui.b1fd715c0691")]]) {
        const cell = el('div'); cell.append(el('span', label), el('b', text)); grid.append(cell);
      }
      card.append(head, grid); root.append(card);
    }
  }
}
