// The settings kinds of account sync: toolbars and panel tabs, shortcuts, theme and options.
// Kept on each device: language, window places and sizes, notifications and tray, data sources, order and AI settings, pictures.
// A setting nobody has touched is not sent: a new PC takes the account's toolbars instead of asking about its own defaults.
import {language,style} from './i18n.mjs';
import * as M from './account-sync-model.mjs';
import {SHORTCUTS,defaults,isExtraShortcut,stripReserved,validateBindings} from './shortcut-model.mjs';
import {defaultShelves} from './shelf-defaults.mjs';
import {hasSecretKeys} from './bundle-merge.mjs';
import {STYLE,pending,setPending} from './account-sync-pending.mjs';

// only what is listed here leaves the device
export const OPTIONS={
 look:[STYLE,'penny.dashStyle','penny.slPartBorderColor','penny.tagLookAll','penny.calloutLabels','penny.ui.startScreen.v1','desk.watchLook.v1','desktop.radialMenu.v1','desktop.screenSimplify.v1','desktop.camera.mode','desktop.camera.scope'],
 chart:['desktop.chart.events.v1','desktop.chart.futureAxis.v1','desktop.chart.motion.v1','desktop.chart.speed.v1','desktop.chart.rangeExtremes.v1','desktop.chart.sessionPrice.v1','desktop.chart.tradeMarks.v1','desktop.chart.tradeMarks.style.v1','desktop.chart.paperMarks.v1','desktop.drawAlerts.button.v2','desktop.link.defaults.v1','penny.leverageEtfMap.v2'],
 compass:['desktop.compass.filters.v1','desktop.compass.heatGroup.v1','desktop.compass.sectorPeriod.v1','desktop.compass.breadthMin.v1','desktop.compass.smoothing.v1','desktop.compass.rotationHidden.v1','desktop.compass.marketRules.v1','desktop.compass.autoSync.v1','desktop.breadth.universe.v1'],
 judge:['desk.setupConfig.v1','desk.setupBadge','desktop.judge.view','desktop.judge.askStudies','desktop.judge.lens','desktop.judge.facts'],
 boards:['desk.macroBoard.v1','desk.coinFlow.v1','desk.social.v1','desktop.news.filter.v1','desktop.news.presets.v1','desktop.news.sources.v1'],
 screener:['desktop.screener.saved.v1','desktop.screener.folders.v1']
};
// written by the app itself on the first start: not a choice of the user
const FIRST={'desktop.screenSimplify.v1':{hidden:false,items:['panelTabs','auxTools']},'desk.coinFlow.v1':{coin:'BTC',look:{hide:[],height:96,cols:'auto',line:1.4,axis:true,zero:true}},
 'desk.social.v1':{sources:[],minutes:5,mute:'',view:'feed',fontSize:12,trTo:language},'desktop.news.filter.v1':{countries:[],sectors:[],symbols:{chart:false,watch:false,held:false,list:[]},urgent:false,include:[],exclude:[]}};
const KEYS=Object.values(OPTIONS).flat();
export const optionGroup=key=>Object.keys(OPTIONS).find(g=>OPTIONS[g].includes(key))||'look';

const ABSENT=[]; // panels this edition cannot fill (web: build.cjs); they stay in the account
const TABS=['watch','order','ai','news','account','layers','flow'],ADDED=['verdict','coinflow','social'], // the app adds these itself on its first start
 TICKER={bottomTicker:true,topTicker:true,marquee:true,tickers:['VIX','GOLD','SILVER','OIL','US10Y']};
const CHROME=['shelves','shelfVisible','shelfLabels','leftClassic','leftTop','rightOff','leftHidden','rightHidden','quickActions'];
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!==undefined).map(k=>[k,o[k]]));
const eq=(a,b)=>M.canon(a)===M.canon(b);
const noUid=shelves=>Object.fromEntries(Object.entries(shelves||{}).map(([side,list])=>[side,(list||[]).map(({uid,...e})=>e)]));
const plainChrome=c=>eq(noUid(c.shelves),noUid(defaultShelves()))&&Object.values(c.shelfVisible||{}).every(v=>v!==false)&&Object.values(c.shelfLabels||{}).every(v=>v!==true);
const plainTabs=t=>(eq(t.panels,TABS)||eq(t.panels,[...TABS,...ADDED]))&&!t.customTabs.length&&!Object.keys(t.tabStyles).length;
// a tab that belongs to an add-on or a module of this PC means nothing elsewhere
const ownTab=t=>!!(t?.module||t?.addon);

// bindings another version made: ids it does not know stay out, and a key used twice goes to the first one
export function safeBindings(e){
 const used=new Set(),out={},src=stripReserved(e||{}),fresh=defaults(),ids=[...SHORTCUTS.map(a=>a.id),...Object.keys(src).filter(isExtraShortcut)];
 for(const id of [...ids.filter(i=>Array.isArray(src[i])),...ids.filter(i=>!Array.isArray(src[i]))])out[id]=(src[id]??fresh[id]??[]).slice(0,2).filter(k=>!used.has(k)&&used.add(k));
 return validateBindings(out);
}
const parse=raw=>{if(raw===null||raw===undefined)return undefined;try{const v=JSON.parse(raw);return v&&typeof v==='object'?v:raw;}catch{return raw;}};
const rawOf=v=>v===undefined?null:typeof v==='string'?v:JSON.stringify(v);

export function settingsKinds({api,base}){
 const known=(kind,k)=>Object.hasOwn(base(kind),k);
 const part=async(name,fn)=>{try{await fn();}catch(e){console.warn('account sync: settings',name,e?.message);}}; // the rest still goes on; the value is kept by `echo`
 async function tabsOf(p){
  const own=new Set((p.customTabs||[]).filter(ownTab).map(t=>t.id)),keep=l=>(l||[]).filter(id=>!own.has(id));
  return {panels:keep(p.panels),panelOrder:keep(p.panelOrder),customTabs:(p.customTabs||[]).filter(t=>!ownTab(t)),tabStyles:Object.fromEntries(Object.entries(p.tabStyles||{}).filter(([id])=>!own.has(id)))};
 }
 return {
  toolbar:{
   read:async()=>{
    const p=await api('presentationGet'),e={},chrome=pick(p.chrome,CHROME),tabs=await tabsOf(p),ticker=pick(p,Object.keys(TICKER));
    if(known('toolbar','tools')||!plainChrome(chrome))e.tools=chrome;
    if(known('toolbar','tabs')||!plainTabs(tabs))e.tabs=tabs;
    if(known('toolbar','ticker')||!eq(ticker,TICKER))e.ticker=ticker;
    return e;
   },
   write:async e=>{
    const p=await api('presentationGet');
    if(e.tools&&!eq(e.tools,pick(p.chrome,CHROME)))await part('tools',()=>api('presentationSave',{chrome:{...p.chrome,...e.tools}}));
    const now=await tabsOf(p);
    if(e.tabs&&!eq(e.tabs,now))await part('tabs',()=>{
     const own=(p.customTabs||[]).filter(ownTab),custom=[...e.tabs.customTabs.slice(0,12-own.length),...own],ids=custom.map(t=>t.id),add=[...new Set([...(p.panelAddable||[]),...ids])];
     const fit=(cur,mine,next)=>M.keepLost(cur||[],mine,next||[]).filter(id=>add.includes(id)&&(!ABSENT.includes(id)||cur?.includes(id))),panels=fit(p.panels,now.panels,e.tabs.panels);
     return api('presentationSave',{customTabs:custom,...(ids.some(id=>!p.panelAddable?.includes(id))?{panelAddable:add}:{}),panels,panelOrder:fit(p.panelOrder,now.panelOrder,e.tabs.panelOrder),
      tabStyles:Object.fromEntries(Object.entries({...p.tabStyles,...e.tabs.tabStyles}).filter(([id])=>panels.includes(id)&&(Object.hasOwn(e.tabs.tabStyles||{},id)||own.some(t=>t.id===id))))});
    });
    if(e.ticker&&!eq(e.ticker,pick(p,Object.keys(TICKER))))await part('ticker',()=>api('presentationSave',pick(e.ticker,Object.keys(TICKER))));
   }
  },
  keys:{
   // one entry per changed shortcut: the defaults differ (a browser keeps Ctrl+T for itself, a Mac has Cmd), so they stay with each device
   read:async()=>changedKeys((await api('getAppPreferences')).shortcuts),
   write:async e=>{const next=safeBindings(e),{shortcuts}=await api('getAppPreferences');if(!eq(next,shortcuts))await api('saveAppPreferences',{shortcuts:next});}
  },
  options:{
   read:()=>{
    const e={},wait=pending();
    for(const k of KEYS){
     let raw=k===STYLE?style:localStorage.getItem(k)??null;if(wait[k]&&wait[k].from===raw)raw=wait[k].to;
     if(k===STYLE&&raw==='dark'&&!known('options',k))continue;
     const v=parse(raw);if(FIRST[k]&&!known('options',k)&&eq(v,FIRST[k]))continue;if(v!==undefined&&!hasSecretKeys(v))e[k]=v;
    }
    return e;
   },
   write:e=>{
    const wait=pending();
    for(const k of KEYS){
     if(e[k]===undefined&&!known('options',k)){delete wait[k];continue;} // nothing agreed on yet: the app's own first value stays
     const from=k===STYLE?style:localStorage.getItem(k)??null,to=k===STYLE?(e[k]==='light'?'light':'dark'):rawOf(e[k]);
     if(eq(parse(from),parse(to)))delete wait[k];else if(to===null&&hasSecretKeys(parse(from)))continue;else wait[k]={from,to};
    }
    setPending(wait);
   }
  }
 };
}
export const waiting=()=>Object.keys(pending()).length;
export function changedKeys(b){
 const d=defaults(),ids=Object.keys({...d,...b}).filter(k=>!eq(b[k]||[],d[k]||[])),out=Object.fromEntries(ids.map(k=>[k,b[k]||[]]));
 // a default that only gave its key to another shortcut was not changed by anyone
 for(const k of ids){const now=out[k],lost=(d[k]||[]).filter(c=>!now.includes(c));if(now.every(c=>d[k]?.includes(c))&&lost.every(c=>ids.some(o=>o!==k&&(b[o]||[]).includes(c))))delete out[k];}
 return out;
}
