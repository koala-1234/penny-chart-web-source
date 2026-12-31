import {t as l10n} from "./i18n.mjs";
export const FIELDS=[['price',l10n("ui.628609e0d9e4")],['change',l10n("ui.acd87ab6fbb9")],['volume',l10n("ui.bb90bb9c9ccd")],['avgVolume',l10n("ui.0838a112a3f9")],['relativeVolume',l10n("ui.20c5435d4171")],['turnover',l10n("ui.ee76240c2ff5")],['ema10','EMA 10'],['ema20','EMA 20'],['ema50','EMA 50'],['rsi','RSI 14'],['adr',l10n("ui.48a9cbb6f559")],['perf5',l10n("ui.137717aa2408")],['perf20',l10n("ui.fa988449d942")],['bbUpper',l10n("ui.64c9be4abcc3")],['bbLower',l10n("ui.3934cead0af7")]];
// 2.6.9: earnings / company fields for classic chips. Their values come from the filter-mode data path
// (SEC/FMP filings, 252-bar highs, universe RS rank), not from metrics(); US stocks on daily bars only.
export const EXTRA_FIELDS=[['epsQGrowth1',l10n("ui.b1396477f990")],['salesQGrowth1',l10n("ui.76d8b5bf7d15")],['epsYGrowth1',l10n("ui.4d9c8043ed32")],['epsY3CAGR',l10n("ui.24a0df474f90")],['returnOnEquity','ROE %'],['netMargin',l10n("ui.b428ed3fb69e")],['marketCapB',l10n("ui.54a8a26b0c93")],['below52High',l10n("ui.a610f86eba80")],['localRS126',l10n("ui.980b21a0aae7")]];
export const CLASSIC_FIELDS=[...FIELDS,...EXTRA_FIELDS];
export function metrics(bars){
 if(!Array.isArray(bars)||bars.length<60)throw Error(l10n("ui.c9f4a4b3acb6"));
 const b=bars.at(-1),closes=bars.map(b=>b.close),avg=a=>a.reduce((s,x)=>s+x,0)/a.length,ema=n=>closes.slice(1).reduce((s,c)=>s+(c-s)*2/(n+1),closes[0]);
 let gain=0,loss=0;for(let i=1;i<15;i++){const d=closes[i]-closes[i-1];gain+=Math.max(d,0)/14;loss+=Math.max(-d,0)/14;}for(let i=15;i<closes.length;i++){const d=closes[i]-closes[i-1];gain=(gain*13+Math.max(d,0))/14;loss=(loss*13+Math.max(-d,0))/14;}
 const mean=avg(closes.slice(-20)),dev=Math.sqrt(avg(closes.slice(-20).map(x=>(x-mean)**2))),av=avg(bars.slice(-60).map(x=>x.volume||0));
 return {price:b.close,change:(b.close/closes.at(-2)-1)*100,volume:b.volume,avgVolume:av,relativeVolume:av?b.volume/av:null,turnover:b.close*b.volume,ema10:ema(10),ema20:ema(20),ema50:ema(50),rsi:loss?100-100/(1+gain/loss):gain?100:50,adr:avg(bars.slice(-20).map(x=>(x.high-x.low)/x.close*100)),perf5:(b.close/closes.at(-6)-1)*100,perf20:(b.close/closes.at(-21)-1)*100,bbUpper:mean+2*dev,bbLower:mean-2*dev};
}
export function matches(values,conditions,logic='and'){
 const valid=new Set(CLASSIC_FIELDS.map(x=>x[0]));if(!['and','or'].includes(logic)||!Array.isArray(conditions)||conditions.length>30)throw Error(l10n("ui.2a18312efc1c"));
 const results=conditions.map(c=>{if(!valid.has(c.field)||!['>','>=','<','<=','='].includes(c.op)||c.other&&!valid.has(c.other))throw Error(l10n("ui.2a18312efc1c"));const a=values[c.field],b=c.other?values[c.other]:Number(c.value);if(!Number.isFinite(a)||!Number.isFinite(b))return false;return ({'>':()=>a>b,'>=':()=>a>=b,'<':()=>a<b,'<=':()=>a<=b,'=':()=>a===b}[c.op])();});
 return !results.length|| (logic==='and'?results.every(Boolean):results.some(Boolean));
}
export function sampleBars(symbol,count=140){let seed=[...symbol].reduce((s,c)=>s+c.charCodeAt(0),1),price=30+seed%150;const rows=[];const start=Math.floor(Date.now()/86400000)*86400-count*86400;for(let i=0;i<count;i++){seed=(seed*1664525+1013904223)>>>0;const open=price;price=Math.max(1,price*(1+(seed/4294967296-.48)*.035));rows.push({time:start+i*86400,open,high:Math.max(open,price)*1.008,low:Math.min(open,price)*.992,close:price,volume:100000+seed%1500000});}return rows;}
