import ko from './locales/ko.mjs';
import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const BROKER={kis:l10n("menus.e0d5b0d362bd"),kiwoom:l10n("menus.44ede0465026"),ls:l10n("menus.d7b8ca5b1613"),meritz:l10n("menus.31e3c8ac23f9"),daishin:l10n("menus.2fa5cc10ab64"),kb:l10n("ui.8a491c34bbb3"),toss:l10n("ui.2652bbefafe8")};
const money=(v,c)=>v==null?l10n("ui.6a335d30a24d"):Number(v).toLocaleString(uiLocale(),{maximumFractionDigits:c==='KRW'?0:2})+' '+c;
export function paintAggregate(root,data){
 root.append(el('h4',l10n("menus.c2f006e83c9b")),el('p',l10n("menus.2a6f6db06769")));
 if(!data){root.append(el('p',l10n("ui.9ee275fca039")));return;}
 root.append(el('p',data.note===ko['accounts.valuationNote']?l10n('accounts.valuationNote'):data.note));
 for(const f of data.failures)root.append(el('p',(BROKER[f.provider]||f.provider)+' · '+f.error));
 if(!data.accounts.length)root.append(el('p',l10n("menus.2d8d745397dd")));
 for(const g of data.totals){const s=el('section');s.className='account-currency';s.append(el('h5',g.currency+l10n("menus.9c6ed75a80be")));const grid=el('div');grid.className='account-metrics';for(const [k,label]of [['purchaseAmount',l10n("ui.3853d9c036b6")],['marketValue',l10n("ui.02137cfb7921")],['profitLoss',l10n("ui.44acd676e780")],['cash',l10n("ui.1e0f8bf06678")]]){const m=g[k],card=el('div');card.className='account-metric';card.append(el('span',label),el('strong',money(m.amount,g.currency)),el('small',m.missing?l10n("ui.45f2df80523b")+m.known+l10n("ui.55fa4f7e9f4f")+m.missing+l10n("ui.966fa047282b"):l10n("ui.40b1a5582dcd")));grid.append(card);}s.append(grid,el('p',l10n("ui.9b65565e07eb")+(g.returnRate==null?l10n("ui.d6bde3983165"):(g.returnRate*100).toFixed(2)+'%')+(data.failures.length?l10n("ui.c81d5dacb147"):'')));root.append(s);}
 const table=el('table');table.className='account-aggregate-table';const head=el('tr');for(const name of [l10n("ui.dfa8d7c91e2b"),l10n("ui.9e09f41832bb"),l10n("menus.0c9482874155"),l10n("ui.3853d9c036b6"),l10n("ui.02137cfb7921"),l10n("ui.44acd676e780"),l10n("menus.b1b939581e8e")])head.append(el('th',name));table.append(head);for(const h of data.holdings){const row=el('tr');for(const v of [h.name+' ('+h.symbol+')',h.currency,h.quantity==null?l10n("ui.6a335d30a24d"):h.quantity.toLocaleString(uiLocale()),money(h.purchaseAmount,h.currency),money(h.marketValue,h.currency),money(h.profitLoss,h.currency),new Set(h.accounts).size])row.append(el('td',v));table.append(row);}const wrap=el('div');wrap.className='account-aggregate-scroll';wrap.append(table);root.append(wrap);
 const details=el('details');details.append(el('summary',l10n("menus.4e1e1a5a76a8")));for(const a of data.accounts)details.append(el('p',a.label+' · '+a.scope+' · '+a.note));root.append(details);
}
