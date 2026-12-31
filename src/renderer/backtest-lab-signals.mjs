import {t as l10n} from './i18n.mjs';
// Indicators the backtest lab can trade: saved Pine scripts that declare alertcondition().
// Each runs headless in the same sandboxed runner the chart uses (script-js.mjs); its alertcondition series are the buy / sell signals.
import {runJs} from './script-js.mjs';
import {compilePine} from './pine/index.mjs';
import {toBars,dailySecurity} from './backtest-lab-engine.mjs';
// 3.2.84: other symbols' daily bars for request.security (RS.HI / RS.BO's benchmark), read once per symbol from the stored history
const secBars=new Map();
const securityFrom=dailySecurity(s=>{if(!secBars.has(s))secBars.set(s,window.tossDesk.getCachedHistory({symbol:s,interval:'1d',limit:50000}).then(r=>toBars(r?.ok===false?[]:(r?.data?.candles||r?.candles||[]))).catch(()=>[]));return secBars.get(s);});

const SCRIPTS_KEY='desktop.scripts.v1';
// alert titles that read as a buy / a sell; used to pre-tick the boxes, the user can change them
// (long only: a take-profit / stop of a long closes it; a short's take-profit or cover is left unticked)
// 3.2.84c: broader title patterns so "New High", "Cross Above", "Oversold", "Trend Flip Up" etc. classify without a manual pick
const BUY=/(entry|buy|long|bull|매수|진입|롱|break\s*up|breakout|start|cross\s*up|zero\s*cross\s*up|cross(?:ed)?\s*above|cross(?:ed)?\s*over|flip\s*up|new\s*(?:\d+\s*week\s*)?high|신고가|accumulation|extension\s*up|resolved\s*up|spring\s*detect)/i;
const SELL=/(exit|sell|short|bear|매도|청산|숏|break\s*down|cross\s*down|zero\s*cross\s*down|cross(?:ed)?\s*below|cross(?:ed)?\s*under|flip\s*down|new\s*(?:\d+\s*week\s*)?low|신저가|distribution|extension\s*down|resolved\s*down|target\s*reached|invalidat)/i;
const CLOSE=/(take.?profit|\btp\b|stop|exit|close|cover|청산|익절|손절)/i,SHORT=/(short|bear|sell|매도|숏)/i;
// mean-reversion band edges beat the generic "cross below/above" rules (below lower band = buy, above upper = sell)
const MR_BUY=/(?:cross(?:ed|under)?\s*(?:below\s+)?lower|lower\s*band\s*cross|oversold|과매도)/i;
const MR_SELL=/(?:cross(?:ed|over)?\s*(?:above\s+)?upper|upper\s*band\s*cross|overbought|과매수)/i;
export const guessSide=title=>{const t=String(title||'');if(CLOSE.test(t))return SHORT.test(t)?null:'exit';// oscillator thresholds: cross below -100 / oversold-ish = buy; cross above +100 = sell (before generic cross above/below)
if(/(?:cross(?:ed)?\s*(?:below|under)\s*-?\s*100|below\s*-100)/i.test(t))return'entry';if(/(?:cross(?:ed)?\s*(?:above|over)\s*\+?\s*100|above\s*\+?100)/i.test(t))return'exit';if(MR_BUY.test(t))return'entry';if(MR_SELL.test(t))return'exit';if(SELL.test(t))return'exit';if(BUY.test(t))return'entry';return null;};

export function listIndicators(){
 let saved=[];try{saved=JSON.parse(localStorage.getItem(SCRIPTS_KEY)||'[]');}catch{}
 const usable=saved.filter(s=>s&&s.lang==='pine'&&typeof s.code==='string'&&/alertcondition\s*\(/.test(s.code)).map(s=>({id:'script:'+s.id,name:s.name||s.id,lib:!!s.lib}));
 usable.sort((a,b)=>Number(a.lib)-Number(b.lib)||a.name.localeCompare(b.name));
 return usable;
}
const programs=new Map();
// the converted JS program of an indicator (compiled once per window)
export function programOf(id){
 if(programs.has(id))return programs.get(id);
 let program;
 const saved=JSON.parse(localStorage.getItem(SCRIPTS_KEY)||'[]').find(s=>'script:'+s.id===id);if(!saved)throw Error(l10n('backtestLab.205'));
 const r=compilePine(saved.code);if(!r.ok)throw Error(l10n('backtestLab.206')+(r.diagnostics?.[0]?.message||l10n('backtestLab.207')));program=r.js;
 programs.set(id,program);return program;
}
// one headless run: the alertcondition series ({title, series[]}) plus notices
export async function runIndicator(id,bars,{symbol,inputs}={}){
 const r=await runJs(null,bars,{pine:programOf(id),symbol,inputs:inputs||{},background:true,noFetch:true,securityFrom});
 return {alerts:(r.objects?.alerts||[]).map(a=>({title:String(a.title||'Alert'),series:a.series||[]})),notices:r.notices||[],securityMissing:r.securityMissing||[]};
}
// alert titles of an indicator, read from a short synthetic run (no market data needed)
export async function alertTitles(id){
 const bars=Array.from({length:400},(_,i)=>{const c=100+Math.sin(i/9)*12+Math.sin(i/31)*20+i*0.05;return {time:1600000000+i*86400,open:c-0.6,high:c+1.8,low:c-1.8,close:c,volume:100000+(i%11)*5000};});
 const r=await runIndicator(id,bars,{symbol:'SAMPLE'});return [...new Set(r.alerts.map(a=>a.title))];
}
// Repaint check: a signal must already be there when its bar closes. Re-run on the history cut right after chosen bars and
// compare that last bar with the full run. Cuts sit on bars where the full run has a signal (most likely to move) plus a few others.
export async function repaintCheck(id,bars,entryTitles,exitTitles,{symbol,cuts=6,from=0}={}){
 const full=await runIndicator(id,bars,{symbol}),titles=[...entryTitles,...exitTitles];
 const sig=i=>full.alerts.some(a=>titles.includes(a.title)&&a.series[i]);
 const lo=Math.max(60,from),hits=[];for(let i=bars.length-2;i>=lo&&hits.length<cuts;i--)if(sig(i))hits.push(i);
 const quiet=[];for(let k=1;k<=Math.max(2,cuts-hits.length);k++){const i=Math.floor(lo+(bars.length-2-lo)*k/(Math.max(2,cuts-hits.length)+1));if(i>=lo&&!hits.includes(i))quiet.push(i);}
 const checked=[],changed=[];
 for(const i of [...hits.slice(0,Math.ceil(cuts*2/3)),...quiet].slice(0,cuts)){
  const part=await runIndicator(id,bars.slice(0,i+1),{symbol});
  for(const t of titles){const a=full.alerts.find(x=>x.title===t)?.series[i]||false,b=part.alerts.find(x=>x.title===t)?.series[i]||false;if(a!==b)changed.push({time:bars[i].time,title:t,full:!!a,live:!!b});}
  checked.push(bars[i].time);
 }
 return {checked:checked.length,changed};
}
