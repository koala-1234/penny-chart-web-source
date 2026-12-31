import {call} from './toss-feed.mjs';
import {analyzeMarket,regimeSettings} from './market-regime.mjs';
import {loadMarketData,marketToday,KR_COMPASS} from './market-data.mjs';
import {saveMarketSnapshot,SNAPSHOT_PREFIX} from './market-snapshot.mjs';
// 국내 시장 판정: for a Korean stock the 판정 tab reads the saved KOSPI·KOSDAQ daily bars in the background
// and saves the same snapshot Market Compass saves, so SEPA's market part follows the stock's own market.
const FRESH=6*36e5,RETRY=10*6e4;
let packs=null,packsJob=null;const running=new Set(),failedAt=new Map(),packOfSymbol=new Map();
function loadPacks(){
 if(packs||packsJob)return;
 packsJob=call('compassContext').then(c=>{packs=(c?.packs||[]).filter(/* the same pack list Market Compass gets */p=>p.id==='kospi'||p.id==='kosdaq');}).catch(()=>{packs=[];}).finally(()=>{packsJob=null;});
}
// kosdaq when the code is in the 코스닥 pack, otherwise kospi (null until the pack list has loaded)
export function krPackId(symbol){
 if(packOfSymbol.has(symbol))return packOfSymbol.get(symbol);
 loadPacks();if(!packs)return null;
 const id=packs.find(p=>p.id==='kosdaq'&&p.symbols.includes(symbol))?'kosdaq':'kospi';packOfSymbol.set(symbol,id);return id;
}
const savedAt=id=>{try{return JSON.parse(localStorage.getItem(SNAPSHOT_PREFIX+id)||'null')?.savedAt||0;}catch{return 0;}};
export const krMarketBusy=symbol=>running.has(krPackId(symbol));
// start a background reading when the saved state is missing or older than 6 hours; onDone() repaints the tab
export function ensureKrMarket(symbol,onDone=()=>{}){
 if(!KR_COMPASS)return;   // 코스피·코스닥 시장 판정은 막아 둠 (market-data.mjs)
 const id=krPackId(symbol);if(!id||running.has(id)||Date.now()-savedAt(id)<FRESH||Date.now()-(failedAt.get(id)||0)<RETRY)return;
 const p=packs.find(x=>x.id===id);if(!p)return;running.add(id);
 (async()=>{
  const rules=regimeSettings(JSON.parse(localStorage.getItem('desktop.compass.marketRules.v1')||'{}'));
  const {data}=await loadMarketData(call,{universe:{id:p.id,name:p.name,symbols:p.symbols},before:marketToday(p),localOnly:true});
  const result=analyzeMarket({...data,settings:rules,universe:{id:p.id,name:p.name,asOf:p.asOf}});
  if(!saveMarketSnapshot(localStorage,result))failedAt.set(id,Date.now());
 })().catch(()=>failedAt.set(id,Date.now())).finally(()=>{running.delete(id);onDone();});
}
