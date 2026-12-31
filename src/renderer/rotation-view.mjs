import {t as l10n} from "./i18n.mjs";
import {SECTORS,dailyCloses,rotationValues} from './sector-rotation-model.mjs';
export function monday(date){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);}
export function periodCloses(rows,{period='daily',before}={}){
 const data=dailyCloses(rows,{before});if(period==='daily')return data;if(period!=='weekly')throw Error(l10n("ui.62484755e757"));
 let cutoff=before?monday(before):null;if(before&&[0,6].includes(new Date(before+'T00:00:00Z').getUTCDay())){const next=new Date(cutoff+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+7);cutoff=next.toISOString().slice(0,10);}const weeks=new Map();for(const p of data){const week=monday(p.date);if(!cutoff||week<cutoff)weeks.set(week,p);}return [...weeks.values()];
}
export function rotationView(result,{period='daily',tail=12,endDate,range=252,hidden=[]}={}){
 if(!Number.isInteger(tail)||tail<1||tail>60)throw Error(l10n("ui.d433ef321685"));
 const data={};for(const s of ['SPY',...SECTORS.map(([s])=>s)])data[s]=periodCloses(result?.data?.[s],{period,before:result?.before});
 const spy=data.SPY,limit=period==='weekly'?Math.round(range/252*52):range,timeline=spy.slice(24).slice(-limit).map(p=>p.date);let index=endDate?timeline.findLastIndex(d=>d<=endDate):timeline.length-1;if(index<0&&timeline.length)index=0;
 const asOf=timeline[index]||null,excluded=new Set(hidden),rows=SECTORS.map(([symbol,name])=>{const allValues=rotationValues(data[symbol],spy),values=allValues.filter(p=>asOf&&p.date<=asOf),trail=values.slice(-tail),last=trail.at(-1),stale=!!asOf&&last?.date!==asOf;const end=spy.findIndex(p=>p.date===asOf),startDate=spy[Math.max(0,end-tail)]?.date,base=data[symbol].find(p=>p.date===startDate);return {symbol,name,values,allValues,trail,stale,visible:!!last&&!stale&&!excluded.has(symbol),close:last?.etfClose,change:last&&base?100*(last.etfClose/base.close-1):null};});
 return {period,tail,range,asOf,index,timeline,data,rows,benchmark:spy.slice(-limit),startDate:spy[Math.max(0,spy.findIndex(p=>p.date===asOf)-tail+1)]?.date||null};
}
export function rotationBounds(points,{center=true}={}){
 const xs=points.map(p=>p.x).filter(Number.isFinite),ys=points.map(p=>p.y).filter(Number.isFinite);if(!xs.length||!ys.length)return {xmin:98,xmax:102,ymin:98,ymax:102};
 if(center){const dx=Math.max(.25,...xs.map(x=>Math.abs(x-100)))*1.18,dy=Math.max(.25,...ys.map(y=>Math.abs(y-100)))*1.18;return {xmin:100-dx,xmax:100+dx,ymin:100-dy,ymax:100+dy};}
 const padded=arr=>{const min=Math.min(...arr),max=Math.max(...arr),pad=Math.max(.15,(max-min)*.12);return [min-pad,max+pad];};const [xmin,xmax]=padded(xs),[ymin,ymax]=padded(ys);return {xmin,xmax,ymin,ymax};
}
export function zoomRotationBounds(bounds,factor,anchor={x:(bounds.xmin+bounds.xmax)/2,y:(bounds.ymin+bounds.ymax)/2}){
 const width=Math.max(.02,Math.min(2000,(bounds.xmax-bounds.xmin)*factor)),height=Math.max(.02,Math.min(2000,(bounds.ymax-bounds.ymin)*factor)),rx=(anchor.x-bounds.xmin)/(bounds.xmax-bounds.xmin),ry=(anchor.y-bounds.ymin)/(bounds.ymax-bounds.ymin);return {xmin:anchor.x-width*rx,xmax:anchor.x+width*(1-rx),ymin:anchor.y-height*ry,ymax:anchor.y+height*(1-ry)};
}
