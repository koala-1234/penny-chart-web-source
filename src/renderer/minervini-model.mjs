import {t as l10n} from "./i18n.mjs";
// Daily trend-template checks; RS is a percentile of the fetched peer universe,
// not the proprietary IBD RS / AS ratings. Rank BEFORE filtering trends.
export const TREND_RULES=[
 ['priceLong',l10n("ui.742b9edfd848"),l10n("ui.b98c0291e5a4")],['stackLong',l10n("ui.9b4705cd3489"),l10n("ui.b98c0291e5a4")],
 ['rising200',l10n("ui.7fb1627d7430"),l10n("ui.b98c0291e5a4")],['stack50',l10n("ui.638a88ee4e3f"),l10n("ui.b98c0291e5a4")],['price50',l10n("ui.f14cab66921a"),l10n("ui.b98c0291e5a4")],
 ['aboveLow',l10n("ui.09720f6ffd5c"),l10n("ui.f2bb488afc97")],['nearHigh',l10n("ui.8a098bc68f02"),l10n("ui.f2bb488afc97")],['rs',l10n("ui.eb6f34551caf"),l10n("ui.f2bb488afc97")],
 ['adr',l10n("ui.d7f58965d57c"),l10n("ui.71cf32b81267")],['volume',l10n("ui.f1e2a0623adf"),l10n("ui.71cf32b81267")]
];
export const TREND_FIELDS=[['rsRank',l10n("ui.eb6f34551caf")],['rsPeers',l10n("ui.c480b38a32d7")],['sma50',l10n("ui.e53e1f02d83e")],['sma150',l10n("ui.98fe42bf136f")],['sma200',l10n("ui.60f7131874be")],['ma200Growth',l10n("ui.b886f9d72d7c")],['above52Low',l10n("ui.58e4fa0988e3")],['below52High',l10n("ui.a610f86eba80")],['perf252',l10n("ui.c35a6156227d")],['adr10',l10n("ui.7758c8f20fc5")],['avgVolume20',l10n("ui.0c29ef55ae45")],['trendPassed',l10n("ui.da71fa60bf0a")],['trendTotal',l10n("ui.a83334124456")]];
export const DEFAULT_TREND={checks:Object.fromEntries(TREND_RULES.map(([key],i)=>[key,i<8])),riseBars:21,minLow:25,maxHigh:25,minRS:70,minADR:2.5,minVolume:300000};
export function normalizeTrend(value={}){
 value=value&&typeof value==='object'?value:{};const out={checks:{...DEFAULT_TREND.checks}};
 for(const [key] of TREND_RULES)if(typeof value.checks?.[key]==='boolean')out.checks[key]=value.checks[key];
 for(const [key,min,max] of [['riseBars',1,126],['minLow',0,1000],['maxHigh',0,100],['minRS',1,99],['minADR',0,100],['minVolume',0,1e12]]){const n=Number(value[key]);out[key]=Number.isFinite(n)?Math.max(min,Math.min(max,n)):DEFAULT_TREND[key];}
 out.riseBars=Math.round(out.riseBars);return out;
}
export const trendBarsNeeded=options=>Math.max(300,200+normalizeTrend(options).riseBars);
export function trendMetrics(bars,options){
 const c=normalizeTrend(options),need=Math.max(253,200+c.riseBars);
 if(!Array.isArray(bars)||bars.length<need)throw Error(l10n("ui.83ef0f3e9856",{p0:(l10n("ui.7f076534f066")),p1:(need),p2:(bars?.length||0),p3:(l10n("ui.11600c9ada77"))}));
 if(bars.some((b,i)=>![b.time,b.close,b.high,b.low,b.volume].every(Number.isFinite)||b.close<=0||b.low<=0||b.high<b.low||(i&&b.time<=bars[i-1].time)))throw Error(l10n("ui.fac018561067"));
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,closes=bars.map(b=>b.close),price=closes.at(-1),ma=n=>mean(closes.slice(-n)),previous=mean(closes.slice(-200-c.riseBars,-c.riseBars));
 const year=bars.slice(-252),low=Math.min(...year.map(b=>b.low)),high=Math.max(...year.map(b=>b.high));
 return {sma50:ma(50),sma150:ma(150),sma200:ma(200),sma200Previous:previous,ma200Growth:(ma(200)/previous-1)*100,above52Low:(price/low-1)*100,below52High:(price/high-1)*100,perf252:(price/closes.at(-253)-1)*100,adr10:mean(bars.slice(-10).map(b=>(b.high/b.low-1)*100)),avgVolume20:mean(bars.slice(-20).map(b=>b.volume)),rsRank:null,rsPeers:0};
}
export function peerMarket(row){const s=row.symbol||'';return s.startsWith('KRW-')?'UPBIT':s.endsWith('USDT')?'BINANCE':row.exchange==='KRX'||/^\d[0-9A-Z]{5}$/.test(s)?'KR':'US';}
export function rankTrendUniverse(rows){
 const groups=new Map();for(const row of rows){const key=peerMarket(row);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
 for(const peers of groups.values())for(const row of peers){const score=row.values.perf252;const valid=peers.filter(r=>Number.isFinite(r.values.perf252));row.values.rsPeers=valid.length;
  if(!Number.isFinite(score)||valid.length<2){row.values.rsRank=null;continue;}
  const below=valid.filter(r=>r.values.perf252<score).length,tied=valid.filter(r=>r.values.perf252===score).length;
  row.values.rsRank=1+98*(below+(tied-1)/2)/(valid.length-1);
 }return rows;
}
export function evaluateTrend(v,options){
 const c=normalizeTrend(options),tests={priceLong:v.price>v.sma150&&v.price>v.sma200,stackLong:v.sma150>v.sma200,rising200:v.sma200>v.sma200Previous,stack50:v.sma50>v.sma150&&v.sma50>v.sma200,price50:v.price>v.sma50,aboveLow:Number.isFinite(v.above52Low)&&v.above52Low+1e-9>=c.minLow,nearHigh:Number.isFinite(v.below52High)&&v.below52High+1e-9>=-c.maxHigh,rs:Number.isFinite(v.rsRank)&&v.rsRank+1e-9>=c.minRS,adr:Number.isFinite(v.adr10)&&v.adr10>=c.minADR,volume:Number.isFinite(v.avgVolume20)&&v.avgVolume20>=c.minVolume};
 const used=TREND_RULES.filter(([k])=>c.checks[k]),failed=used.filter(([k])=>!tests[k]).map(([k,label])=>k==='rs'&&v.rsRank==null?l10n("ui.96feb4772ac3"):label);
 return {ok:failed.length===0,passed:used.length-failed.length,total:used.length,failed,tests};
}
export const TREND_PRESETS=[
 {id:'minervini',name:l10n("ui.3907f1b2dd6f"),description:l10n("ui.b83f7eec60b6"),trend:normalizeTrend()},
 {id:'leaders',name:l10n("ui.08c429ecb970"),description:l10n("ui.cb3c7fcdfbc9"),trend:normalizeTrend({...DEFAULT_TREND,checks:{...DEFAULT_TREND.checks,adr:true,volume:true},minLow:30,maxHigh:15,minRS:90,minVolume:500000})},
 {id:'near-high',name:l10n("ui.e814415c265e"),description:l10n("ui.e459dee8cc47"),trend:normalizeTrend({...DEFAULT_TREND,maxHigh:5,minRS:80})}
];
