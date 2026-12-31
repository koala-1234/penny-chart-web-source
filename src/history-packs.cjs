// history-packs.json with its names and source notes in the app language (the JSON keeps the Korean originals).
// Changing the language restarts the app, so the list is built once.
const {t:L}=require('./main-locale.cjs');
const ASOF={'앱 내장 종목표':'historyPacks.asOf.builtIn'},SOURCE={'KRX 상장종목':'historyPacks.source.krx','토스 시장지표':'historyPacks.source.toss','미국 상장 ETF':'historyPacks.source.usEtf'};
const asOf=v=>{if(ASOF[v])return L(ASOF[v]);const m=/^(\d{4}-\d{2}-\d{2}) 조회$/.exec(v||'');return m?L('historyPacks.asOf.retrieved',{date:m[1]}):v;};
const packs=require('./history-packs.json').map(p=>({...p,name:L('backtestLab.pack.'+p.id),asOf:asOf(p.asOf),source:SOURCE[p.source]?L(SOURCE[p.source]):p.source}));
// A download job saved by an earlier run keeps the names it was started with; show them in the current language.
Object.defineProperty(packs,'relabel',{value:state=>{if(!Array.isArray(state?.sources)||!state.sources.length)return state;const byId=new Map(packs.map(p=>[p.id,p]));if(!state.sources.every(s=>byId.has(s.id)))return state;
 const sources=state.sources.map(s=>{const{symbols,...p}=byId.get(s.id);return p;});return {...state,sources,label:sources.map(p=>p.name).join(' + ')};}});
module.exports=packs;
