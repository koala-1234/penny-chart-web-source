import {t as l10n} from './i18n.mjs';
import {fieldInfo} from './screener-fields.mjs';
import {normalizeGroups, usedFields, evaluateGroups, groupsFromTrend} from './screener-filter-model.mjs';
export const MAX_LAYERS=8;
const uid=()=>crypto.randomUUID();
export function normalizeLayers(layers=[],depth=0,count={n:0}){
 if(Array.isArray(layers)&&!layers.length)return [];
 if(depth>3)throw Error(l10n('bm.depth'));
 count.n+=layers?.length||0;if(count.n>40)throw Error(l10n('bm.tooMany'));
 if(!Array.isArray(layers)||layers.length>MAX_LAYERS)throw Error(l10n('bm.maxLayers'));
 return layers.map((l,i)=>({id:String(l.id||'layer-'+i),name:String(l.name||l10n('bm.preset')).slice(0,80),join:l.join==='or'?'or':'and',groups:normalizeGroups(l.groups),children:normalizeLayers(l.children||[],depth+1,count)}));
}
export function filterSetGroups({filterGroups=[],filterLayers=[]}={}){
 // Data planning needs the union of fields, not a flattened interpretation of the Boolean expression.
 const walk=ls=>ls.flatMap(l=>[...l.groups,...walk(l.children)]);
 const groups=[...normalizeGroups(filterGroups),...walk(normalizeLayers(filterLayers))];
 const fields=[...new Set(groups.flatMap(g=>usedFields([g])))],out=[];
 for(let i=0;i<fields.length;i+=100)out.push({id:'data-'+i,logic:'and',conditions:fields.slice(i,i+100).map(field=>({field,op:'exists',enabled:true}))});
 return out;
}
export function evaluateFilterSet(c,values){
 const base=evaluateGroups(c.filterGroups||[],values,c.groupJoin||'and');
 const layers=normalizeLayers(c.filterLayers).map(l=>({...evaluateFilterSet({filterGroups:l.groups,groupJoin:l.join,filterLayers:l.children},values),name:l.name}));
 const parts=[base,...layers];
 return {ok:parts.every(p=>p.ok),passed:parts.reduce((n,p)=>n+p.passed,0),total:parts.reduce((n,p)=>n+p.total,0),missing:[...new Set(parts.flatMap(p=>p.missing))],failed:parts.flatMap(p=>p.failed),groups:base.groups,layers};
}
export function moveGroup(input,id,beforeId=null){
 const groups=normalizeGroups(input),from=groups.findIndex(g=>g.id===id);
 if(from<0||id===beforeId)return groups;
 if(beforeId!==null&&!groups.some(g=>g.id===beforeId))return groups;
 const [group]=groups.splice(from,1),to=beforeId===null?groups.length:groups.findIndex(g=>g.id===beforeId);groups.splice(to,0,group);return groups;
}
export function moveCondition(input,fromId,conditionId,toId,beforeId=null){
 const groups=normalizeGroups(input),from=groups.find(g=>g.id===fromId),to=groups.find(g=>g.id===toId);
 if(!from||!to)return groups;const index=from.conditions.findIndex(c=>c.id===conditionId);if(index<0)return groups;
 if(from===to&&conditionId===beforeId)return groups;
 if(beforeId!==null&&!to.conditions.some(c=>c.id===beforeId))return groups;
 if(from!==to&&to.conditions.length>=100)throw Error(l10n('bm.maxCond'));
 const [condition]=from.conditions.splice(index,1),at=beforeId===null?to.conditions.length:to.conditions.findIndex(c=>c.id===beforeId);to.conditions.splice(at,0,condition);return groups;
}
export function cloneGroups(groups){return normalizeGroups(groups).map(g=>({...g,id:uid(),conditions:g.conditions.map(c=>({...c,id:uid()}))}));}
const ALIASES={...Object.fromEntries(['price','change','volume','avgVolume','relativeVolume','turnover','ema10','ema20','ema50','rsi','adr','perf5','perf20','bbUpper','bbLower'].map(id=>[id,'classic_'+id])),marketCapB:'marketCap'};
// ---------------------------------------------------------------------------------------------------------------------
// 3.2.100: one screener. A screen is always {v:2, filterGroups, filterLayers, groupJoin, formulaText, interval, ...}.
// "간편 조건" and "필터 빌더" are two views of that same condition set (ui:'simple'|'builder'), not two engines.
// Everything older (classic chips, the 기업·실적·추세 mode, per-mode stored configs) is converted here, once.
export const SCREEN_VERSION=2;
/** Classic chip conditions -> one builder group. The classic_* fields keep the original calculations. */
export function classicGroup(conditions=[],logic='and',name=l10n('ui.72f5bef6b41c')){
 return {id:uid(),name:String(name).slice(0,80),logic:logic==='or'?'or':'and',conditions:(Array.isArray(conditions)?conditions:[]).slice(0,100).map(c=>{
  const field=ALIASES[c?.field]||c?.field,other=c?.other?(ALIASES[c.other]||c.other):undefined;
  if(!fieldInfo(field)||other&&!fieldInfo(other))throw Error(l10n('bm.unsupported')+(c?.field||c?.other));
  return {id:uid(),field,op:c.op,enabled:c.enabled!==false,...(other?{other}:{value:c.field==='marketCapB'?Number(c.value)*1e9:c.value})};
 })};
}
const hasConditions=groups=>Array.isArray(groups)&&groups.some(g=>g?.conditions?.length);
/** Any stored / preset / AI config -> the one current shape. Keys the input does not carry stay undefined (the caller keeps its own). */
export function migrateConfig(input){
 const c=input&&typeof input==='object'?input:{};
 const shared={scope:c.scope,limit:c.limit,customSymbols:c.customSymbols,screenName:c.screenName,sample:c.sample,view:c.view,presetReadOnly:c.presetReadOnly===true,screenId:String(c.screenId||''),screenFolder:String(c.screenFolder||'')};
 if(c.v===SCREEN_VERSION)return {...shared,v:SCREEN_VERSION,ui:c.ui==='builder'?'builder':'simple',interval:c.interval,filterGroups:normalizeGroups(c.filterGroups||[]),filterLayers:normalizeLayers(c.filterLayers),groupJoin:c.groupJoin==='or'?'or':'and',formulaText:String(c.formulaText||'')};
 if(c.mode==='minervini'||c.mode!=='classic'&&(c.filterGroups||c.trend))   // the former 기업·실적·추세 / 필터 빌더 mode: daily, no formula
  return {...shared,v:SCREEN_VERSION,ui:'builder',interval:'1d',filterGroups:normalizeGroups(c.filterGroups||groupsFromTrend(c.trend)),filterLayers:normalizeLayers(c.filterLayers),groupJoin:c.groupJoin==='or'?'or':'and',formulaText:''};
 const list=Array.isArray(c.conditions)?c.conditions:[];   // the former 간편 조건 / classic mode: chips + optional JSON formula, any interval
 return {...shared,v:SCREEN_VERSION,ui:'simple',interval:c.interval,filterGroups:list.length?normalizeGroups([classicGroup(list,c.logic,c.screenName||l10n('ui.72f5bef6b41c'))]):[],filterLayers:[],groupJoin:'and',formulaText:String(c.formulaText||'')};
}
/** Old preferences kept one config per mode. The active one becomes the screen; the other is returned so it can be kept as a saved screen. */
export function migratePrefs(prefs){
 if(!prefs||typeof prefs!=='object')return {current:null,other:null};
 if(prefs.v===SCREEN_VERSION||!prefs.modes||typeof prefs.modes!=='object')return {current:migrateConfig(prefs),other:null};
 const active=prefs.mode==='minervini'?'minervini':'classic',rest=prefs.modes[active==='minervini'?'classic':'minervini'];let other=null;
 try{if(rest&&typeof rest==='object'){const m=migrateConfig({...rest,mode:active==='minervini'?'classic':'minervini',screenId:''});if(hasConditions(m.filterGroups)||m.filterLayers.length||m.formulaText.trim())other=m;}}catch{/* an unreadable leftover is dropped */}
 return {current:migrateConfig(prefs),other};
}
// Fields the 간편 view offers in its chip editor (the TradingView-style short list). [builder field id, classic id]
export const SIMPLE_FIELD_IDS=[...Object.entries(ALIASES).filter(([k])=>k!=='marketCapB').map(([classic,id])=>[id,classic]),...['epsQGrowth1','salesQGrowth1','epsYGrowth1','epsY3CAGR','returnOnEquity','netMargin','marketCap','below52High','localRS126'].map(id=>[id,id==='marketCap'?'marketCapB':id])];
export const SIMPLE_OPS=['>','>=','<','<=','='];
/** A condition the chip editor can show and change without losing anything. */
export const simpleEditable=c=>!!c&&SIMPLE_OPS.includes(c.op)&&!Array.isArray(c.value)&&(fieldInfo(c.field)?.type==='number'||fieldInfo(c.field)?.type==='boolean'&&c.op==='='&&!c.other);
// Fields whose value means the same thing on an intraday bar. Everything else (52 weeks, N-day windows, filings, RS rank) is daily.
const INTRADAY_OK=new Set([...Object.values(ALIASES).filter(id=>id.startsWith('classic_')),'symbol','companyName','exchange','currency','price','open','high','low','volume','change','changeAmount','gapPct','gapAmount','dcr','turnover','inWatchlist','watchTags']);
/** Which constraints the chosen conditions put on the scan. */
export function screenLimits(c){
 const fields=usedFields(filterSetGroups(c)).map(fieldInfo).filter(Boolean);
 const financial=fields.some(f=>['sec','derivedSec','fmp'].includes(f.source)),benchmark=fields.some(f=>f.source==='benchmark');
 const dailyOnly=fields.filter(f=>!INTRADAY_OK.has(f.id));
 return {dailyOnly:dailyOnly.length>0,dailyFields:dailyOnly.map(f=>f.label),stocksOnly:financial||benchmark,financial,benchmark,rank:fields.some(f=>f.rank),signal:fields.some(f=>f.source==='signal'),classic:fields.some(f=>f.calc==='cachedMetric')};
}
export function presetLayer(config,name=config.screenName||l10n('bm.preset')){
 const m=migrateConfig(config);
 if(m.formulaText.trim())throw Error(l10n('bm.noFormula'));
 return {id:uid(),name:String(name).slice(0,80),join:m.groupJoin,groups:cloneGroups(m.filterGroups),children:m.filterLayers};
}
export const FILTER_CHOICES={exchange:['NASDAQ','NYSE','NYSE American','NYSE Arca','KRX','KOSPI','KOSDAQ'],currency:['USD','KRW'],country:['US','KR','CA','GB','CN','JP','IL'],securityType:['Common Stock','American Depositary Receipt Common Stock','ETF','REIT','Preferred Stock'],sector:['Technology','Healthcare','Financial Services','Consumer Cyclical','Industrials','Communication Services','Consumer Defensive','Energy','Basic Materials','Real Estate','Utilities']};
