import {t as l10n} from "./i18n.mjs";
export function filterTrades(rows,{symbol='',accountId='',from='',to='',demo=false}={}){return rows.filter(r=>!r.superseded&&(demo||!r.demo)&&(!symbol||r.symbol.includes(symbol.toUpperCase()))&&(!accountId||r.accountId===accountId)&&(!from||r.tradeDate>=from)&&(!to||r.tradeDate<=to));}
const ms=t=>typeof t==='number'?(t>1e12?t:t*1000):Date.parse(t);
const barDay=t=>typeof t==='string'&&/^\d{4}-\d\d-\d\d/.test(t)?t.slice(0,10):new Date(ms(t)).toISOString().slice(0,10);
export function markerGroups(rows,bars,interval){
 if(!bars.length)return [];const daily=/^\d+(?:d|w|mo)$/.test(interval),step=/^(\d+)(s|m|h)$/.exec(interval),duration=step?Number(step[1])*({s:1000,m:60000,h:3600000}[step[2]]):86400000;
 const times=bars.map(b=>ms(b.time)),days=daily?bars.map(b=>barDay(b.time)):null,map=new Map();
 for(const r of rows){if(r.precision==='day'&&!daily)continue;const target=daily?r.tradeDate:ms(r.executedAt);if(target==null||typeof target==='number'&&!Number.isFinite(target))continue;const keys=daily?days:times;
  let lo=0,hi=keys.length;while(lo<hi){const m=(lo+hi)>>1;if(keys[m]<=target)lo=m+1;else hi=m;}const i=lo-1;if(i<0)continue;
  if(daily){const bound=i+1<days.length?days[i+1]:barDay(times[i]+(/w$/.test(interval)?7: /mo$/.test(interval)?32:1)*86400000);if(target>=bound)continue;if(/d$/.test(interval)&&target!==days[i])continue;}
  else if(target>=times[i]+duration)continue;
  const key=i+'|'+r.side+'|'+r.currency;let g=map.get(key);if(!g){g={key,time:bars[i].time,bar:bars[i],barIndex:i,side:r.side,currency:r.currency,quantity:0,amount:0,records:[]};map.set(key,g);}g.quantity+=r.quantity;g.amount+=r.quantity*r.price;g.records.push(r);
 }return [...map.values()].map(g=>({...g,price:g.amount/g.quantity}));
}
export function journalCsv(rows){const cell=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s)||/^[\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const header=[l10n("ui.5caa75a8f14a"),l10n("ui.732126931c73"),l10n("ui.dd42ab9cc2e3"),l10n("ui.dda3e012503e"),l10n("ui.ae7cdd57ed72"),l10n("ui.dfa8d7c91e2b"),l10n("ui.eab1e9fde663"),l10n("ui.d57ae1939b02"),l10n("ui.a1c0743f6bdb"),l10n("ui.56704cc8803c"),l10n("ui.9e09f41832bb"),l10n("ui.3b25e1c4c20f"),l10n("ui.34f036ed06c9"),l10n("ui.8f266fdcd9cc"),l10n("ui.8d014ed1b751"),l10n("ui.32d0a9ebf817"),l10n("ui.dbebd390b8fb"),l10n("ui.3d0b1773761c"),l10n("ui.f3ce23c83069")];return '\ufeff'+[header,...rows.map(r=>[r.tradeDate,r.executedAt,r.provider,r.accountLabel,r.demo?l10n("ui.ae7cdd57ed72"):l10n("menus.19aa635d8d8d"),r.symbol,r.name,r.side==='BUY'?l10n("ui.31e4d31e38e4"):l10n("ui.62a65c169fe6"),r.quantity,r.price,r.currency,r.quantity*r.price,r.fee,r.tax,r.precision==='day'?l10n("ui.745220657d38"):l10n("menus.8b60f55b21cb"),r.kind==='aggregate'?l10n("ui.2a328756bd74"):l10n("ui.fdd3d8777ca3"),r.orderId,r.executionId,r.note])].map(r=>r.map(cell).join(',')).join('\r\n');}
export function tradeTotals(rows){const out={};for(const r of rows){const g=out[r.currency]??={buy:0,sell:0,fees:0,taxes:0};g[r.side==='BUY'?'buy':'sell']+=r.price*r.quantity;g.fees+=r.fee||0;g.taxes+=r.tax||0;}return out;}
