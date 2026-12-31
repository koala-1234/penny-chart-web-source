// 4.1.0: the top of the company tab: the price large with its change, a few key figures under it, and two small bar charts
// (revenue, EPS) above the quarterly table. The bars read oldest to newest; the table under them keeps every number.
import {t as l10n,language,uiLocale} from './i18n.mjs';
const node=(t,c='',s)=>{const e=document.createElement(t);if(c)e.className=c;if(s!==undefined)e.textContent=s;return e;};
const num=v=>v.toLocaleString(uiLocale(),{maximumFractionDigits:2});
const signed=v=>Number.isFinite(v)?(v>0?'+':'')+num(v)+'%':'—';
const put=(el,text)=>{if(el&&el.textContent!==text)el.textContent=text;};
// also called on every live tick
export function paintHero(hero,{price,change}={}){
 if(!hero)return;put(hero.querySelector('.company-now-price'),Number.isFinite(price)?num(price):'—');
 const c=hero.querySelector('.company-now-change');put(c,signed(change));c.hidden=!Number.isFinite(change);
 c.classList.toggle('positive',change>0);c.classList.toggle('negative',change<0);
}
// stats: [label, text]; a figure the source does not have is left out instead of showing a dash
export function companyHero(live,stats=[]){
 const el=node('section','company-now'),line=node('div','company-now-line'),change=node('span','company-now-change');change.title=l10n('ui.1c9ab331ee9d');
 line.append(node('strong','company-now-price'),change);el.append(line);
 const shown=stats.filter(([,text])=>text&&text!=='—');
 if(shown.length){const grid=node('div','company-stats');for(const [label,text]of shown){const s=node('div','company-stat');s.append(node('span','',label),node('strong','',text));grid.append(s);}el.append(grid);}
 paintHero(el,live);return el;
}
// values and dates come newest first, as in the table. Nothing is drawn for fewer than two known quarters.
export function quarterBars(label,values,dates,format){
 const rows=values.map((v,i)=>({v,date:dates[i]||''})).reverse(),known=rows.filter(r=>Number.isFinite(r.v));if(known.length<2)return null;
 const max=Math.max(0,...known.map(r=>r.v)),min=Math.min(0,...known.map(r=>r.v)),span=max-min||1,last=known.at(-1),short=d=>/^\d{4}-\d\d/.test(d)?d.slice(2,7).replace('-','.'):'';
 const box=node('div','qbars'),head=node('div','qbars-head'),plot=node('div','qbars-plot');head.append(node('span','',label),node('strong','',format(last.v)));if(short(last.date))head.append(node('small','',short(last.date)));
 plot.setAttribute('role','img');plot.setAttribute('aria-label',label+': '+known.map(r=>(short(r.date)+' '+format(r.v)).trim()).join(', '));
 for(const r of rows){const col=node('div','qbars-col'),area=node('div','qbars-area'),ok=Number.isFinite(r.v);
  col.title=(r.date?r.date+' · ':'')+label+' '+(ok?format(r.v):language==='en'?'no data':'자료 없음');
  if(ok){const bar=node('i',(r===last?'latest':'')+(r.v<0?' minus':''));bar.style.height=Math.max(1.5,Math.abs(r.v)/span*100)+'%';bar.style.bottom=((r.v<0?r.v-min:-min)/span*100)+'%';area.append(bar);}
  const zero=node('u');zero.style.bottom=(-min/span*100)+'%';area.append(zero);col.append(area,node('small','',short(r.date)));plot.append(col);}
 box.append(head,plot);return box;
}
