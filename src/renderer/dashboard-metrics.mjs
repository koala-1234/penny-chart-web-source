// Daily stock statistics for the chart dashboard.
// Ratios always use daily bars, regardless of the chart timeframe. No trading signals.
import {t as l10n} from './i18n.mjs';
export const MARKET_DASH_ROWS=[
 ['adr','dashAdr','ADR%',l10n('dashM.adr'),false],
 ['atr','dashAtr','ATR / ATR%',l10n('dashM.atr'),false],
 ['vol','dashVol','RVol',l10n('dashM.vol'),false],
 ['pvol','dashPvol','PVol',l10n('dashM.pvol'),false],
 ['float','dashFloat','Float / Float%',l10n('dashM.float'),false],
 ['dollar','dashDollar','Avg $ Vol',l10n('dashM.dollar'),false],
 ['cap','dashCap','Market Cap',l10n('dashM.cap'),false],
 ['lod','dashLod','LoD Dist.',l10n('dashM.lod'),false],
 ['hi','dashHi',l10n('dashM.hiLabel'),l10n('dashM.hi'),false],
 ['rs','dashRs','IBD RS Rating',l10n('dashM.rs'),false],
 ['ud','dashUd','Up/Down Volume',l10n('dashM.ud'),false],
 ['liq','dashLiq','Liquidity Cap',l10n('dashM.liq'),false],
 ['sector','dashSector','Sector RS',l10n('dashM.sector'),false]
];
export const MARKET_DASH_SAMPLES={adr:'4.25%',atr:'3.18 / 2.83%',vol:'1.62×',pvol:'12.4M'+l10n('dashM.estimated'),float:'148.2M / 86.4%',dollar:'$842.6M',cap:'$19.3B',lod:'0.82 ATR',hi:l10n('dashM.sampleHi'),rs:l10n('dashM.sampleRs'),ud:'1.74×',liq:l10n('dashM.sampleLiq'),sector:'XLK +4.2%p / +0.8%'};
const finite=v=>typeof v==='number'&&Number.isFinite(v),positive=v=>finite(v)&&v>0;
const mean=a=>a.length&&a.every(finite)?a.reduce((s,x)=>s+x,0)/a.length:null;
export function dailyBars(rows){
 const days=new Map();
 for(const b of rows||[]){
  const raw=b.time??b.timestamp,ms=typeof raw==='number'?(raw<2e10?raw*1000:raw):Date.parse(raw);
  const x={time:ms/1000,date:new Date(Number.isFinite(ms)?ms:0).toISOString().slice(0,10),open:Number(b.open??b.openPrice),high:Number(b.high??b.highPrice),low:Number(b.low??b.lowPrice),close:Number(b.close??b.closePrice),volume:b.volume==null?null:Number(b.volume)};
  if(!Number.isFinite(ms)||![x.open,x.high,x.low,x.close].every(positive)||x.high<x.low)continue;
  const old=days.get(x.date);if(!old||x.time>=old.time)days.set(x.date,x);
 }
 return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function wilderAtr(bars,n=14){
 let sum=0,atr=null;
 for(let i=0;i<bars.length;i++){
  const b=bars[i],prev=bars[i-1]?.close,tr=positive(prev)?Math.max(b.high-b.low,Math.abs(b.high-prev),Math.abs(b.low-prev)):b.high-b.low;
  if(i<n){sum+=tr;if(i===n-1)atr=sum/n;}else atr=(atr*(n-1)+tr)/n;
 }
 return atr;
}
const num=(x,n=2)=>finite(x)?x.toLocaleString('en-US',{maximumFractionDigits:n}):'—';
const pct=x=>finite(x)?(x>0?'+':'')+num(x)+'%':'—';
export const compact=x=>finite(x)?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(x):'—';
const currency=c=>c==='USD'?'$':c==='KRW'?'₩':c?c+' ':'';
// current is a complete-so-far REGULAR session aggregate, never the last intraday candle.
// session = {date,elapsed,duration,estimated}; nowDate is the local exchange date.
export function dashboardMetrics({daily=[],current=null,session=null,nowDate='',asOf='',financial={},currency:ccy='',sectorBars=[],benchmark=[],sectorSymbol='',rsBench=[]}={}){
 let bars=dailyBars(daily).filter(b=>!asOf||b.date<=asOf);
 if(current&&(!asOf||current.date<=asOf))bars=[...bars.filter(b=>b.date!==current.date),current].sort((a,b)=>a.date.localeCompare(b.date));
 const last=bars.at(-1),date=last?.date||'',live=!!(session&&date===session.date&&date===nowDate&&session.elapsed<session.duration);
 const completed=live?bars.slice(0,-1):bars,prior=last?bars.filter(b=>b.date<date):[],price=last?.close;
 const avgVol=prior.length>=50?mean(prior.slice(-50).map(b=>b.volume)):null;
 const atr=wilderAtr(completed),priorAtr=wilderAtr(prior),adr=completed.length>=20?mean(completed.slice(-20).map(b=>(b.high/b.low-1)*100)):null;
 const val={},missing=l10n('dashM.missing'),money=currency(ccy);
 const set=(id,value,text,reason='')=>{val[id]={value:finite(value)?value:null,text,reason};};
 set('adr',adr,finite(adr)?num(adr)+'%':missing);
 set('atr',atr,finite(atr)&&positive(price)?num(atr)+' / '+num(atr/price*100)+'%':missing);
 const rvol=positive(avgVol)&&finite(last?.volume)?last.volume/avgVol:null;
 set('vol',rvol,finite(rvol)?num(rvol)+'×':missing);
 let projected=null,ptext=l10n('dashM.noSession');
 if(last&&date!==nowDate){projected=last.volume;ptext=finite(projected)?compact(projected)+l10n('dashM.confirmed'):missing;}
 else if(last&&session&&date===session.date&&session.elapsed>=session.duration){projected=last.volume;ptext=finite(projected)?compact(projected)+l10n('dashM.confirmed'):missing;}
 else if(last&&session&&date===session.date&&session.elapsed>0&&finite(last.volume)){
  projected=last.volume*session.duration/session.elapsed;ptext=compact(projected)+' · '+l10n(session.estimated?'dashM.estimStar':'dashM.estim');
 }else if(last&&date===nowDate)ptext=l10n('dashM.preOpen');
 set('pvol',projected,ptext,l10n('dashM.pvolNote'));
 // SEC publicFloatValue is money, not float shares; weighted-average diluted shares are not current outstanding shares.
 const fs=financial.floatShares,os=financial.outstandingShares,fp=positive(fs)&&positive(os)&&fs<=os?100*fs/os:null;
 set('float',fs,positive(fs)?compact(fs)+' / '+(finite(fp)?num(fp)+'%':l10n('dashM.noRatio'))+(financial.stale?l10n('dashM.older'):''):l10n('dashM.noFloat'));
 const dollars=prior.length>=50?mean(prior.slice(-50).map(b=>finite(b.volume)?b.close*b.volume:null)):null;
 set('dollar',ccy==='USD'?dollars:null,ccy!=='USD'?l10n('dashM.usdOnly'):finite(dollars)?'$'+compact(dollars):missing);
 const cap=positive(os)&&positive(price)?os*price:positive(financial.marketCap)?financial.marketCap:financial.profileMarketCap;
 set('cap',cap,positive(cap)?money+compact(cap)+(financial.stale?l10n('dashM.older'):''):l10n('dashM.noCap'));
 const lod=positive(priorAtr)&&positive(price)&&positive(last?.low)?(price-last.low)/priorAtr:null;
 set('lod',lod,finite(lod)?num(lod)+' ATR':missing);
 const year=bars.slice(-252),high=year.length===252?Math.max(...year.map(b=>b.high)):null,low=year.length===252?Math.min(...year.map(b=>b.low)):null;
 set('hi',positive(high)&&positive(price)?100*(price/high-1):null,positive(high)&&positive(low)&&positive(price)?l10n('dashM.hiLo',{a:pct(100*(price/high-1)),b:pct(100*(price/low-1))}):l10n('dashM.no252'));
 const rating=financial.ibdRsSource==='IBD'&&Number.isInteger(financial.ibdRsRating)&&financial.ibdRsRating>=1&&financial.ibdRsRating<=99?financial.ibdRsRating:null;
 set('rs',rating,rating==null?l10n('dashM.rsNone'):String(rating));
 let up=0,down=0,ud=null;
 if(completed.length>=51){const w=completed.slice(-51);if(w.slice(1).every(b=>finite(b.volume))){for(let i=1;i<w.length;i++){if(w[i].close>w[i-1].close)up+=w[i].volume;else if(w[i].close<w[i-1].close)down+=w[i].volume;}ud=down>0?up/down:null;}}
 set('ud',ud,finite(ud)?num(ud)+'×':completed.length<51?missing:up>0&&down===0?l10n('dashM.noDown'):completed.slice(-50).every(b=>finite(b.volume))?l10n('dashM.zeroVol'):l10n('dashM.noVol'));
 const shares=positive(avgVol)?avgVol*.01:null;
 set('liq',shares,positive(shares)&&positive(price)?l10n('dashM.shares',{n:compact(shares),m:money+compact(shares*price)}):missing);
 const ref=new Map(dailyBars(benchmark).filter(b=>b.date<=date).map(b=>[b.date,b]));
 const joined=dailyBars(sectorBars).filter(b=>b.date<=date&&ref.has(b.date)).map(b=>({s:b,b:ref.get(b.date)}));
 const end=joined.at(-1),start=joined.at(-64),prev=joined.at(-2);
 const rs=start&&end?100*(end.s.close/start.s.close-end.b.close/start.b.close):null,change=prev&&end?100*(end.s.close/prev.s.close-1):null;
 set('sector',rs,finite(rs)&&finite(change)&&end.s.date===date?sectorSymbol+' '+pct(rs).replace('%','%p')+' / '+pct(change):sectorSymbol?l10n('dashM.noSectorBars'):l10n('dashM.noSector'));
 // 3.3.16 (스윙 데이터 표): RS score = weighted 3/6/9/12-month performance (latest quarter counted twice) of the stock / the same of the
 // market index x 100 (100 = moved with the index). Fewer than 252 shared days: the oldest shared day stands in for the longer periods.
 const rsRef=new Map(dailyBars(rsBench).filter(b=>b.date<=date).map(b=>[b.date,b.close])),rsJoin=bars.filter(b=>rsRef.has(b.date));
 let rsScore=null;
 if(rsJoin.length>=64){const k=rsJoin.length-1,perf=get=>[63,126,189,252].map((n,i)=>(i?0.2:0.4)*get(k)/get(Math.max(0,k-n))).reduce((s,x)=>s+x,0);
  const a=perf(i=>rsJoin[i].close),b=perf(i=>rsRef.get(rsJoin[i].date));rsScore=finite(a)&&positive(b)?100*a/b:null;}
 set('rsScore',rsScore,finite(rsScore)?num(rsScore,1):missing);
 const group=[financial.sector,financial.industry].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());
 set('group',null,group.length?[...new Set(group)].join(' · '):l10n('dashM.noSector'));
 return {date,currency:ccy,rows:val,basis:date?(date+l10n('dashM.daily')+(live?l10n('dashM.intraday'):'')+(financial.asOf?' · '+l10n(financial.stale?'dashM.oldCo':'dashM.co')+financial.asOf:'')):l10n('dashM.noBars')};
}
