// 4.2.0: bookmarks, memos, drawings ... kept in step through the member's Penny Chart account (Options > Sync, first block).
// The app needs no account; without one nothing here runs. Requests go through the main process (account_sync.rs), which holds
// the session; the password stays in this page and only a proof made from it is sent, as in the web version.
// Rules for joining two copies: account-sync-model.mjs. Never sent: API keys, broker accounts, orders, the built-in private indicators.
import {uiLocale,t as l10n} from './i18n.mjs';
import * as M from './account-sync-model.mjs';
import * as ENGINE from './vendor/openalgo-charts.indicators.mjs';
import {exportSavedScripts,importSavedScripts} from './script-ui.mjs';
import {scriptIndicatorId} from './script-engine.mjs';
import {loadPresets,savePresets} from './draw-presets.mjs';
import {savedTemplate,applyTemplate} from './indicator-template.mjs';
import {hasSecretKeys} from './bundle-merge.mjs';
import {settingsKinds,waiting} from './account-sync-settings.mjs';

const bridge=window.tossDesk,LIMIT=512*1024,PULL_MS=5*60000,KINDS=['watch','memos','tags','marks','drawings','alerts','indicators','presets','layout-pc','toolbar','keys','options','scripts'],SETTINGS=['toolbar','keys','options'],OFF_KEY='penny.account.off.v1';
const api=async(name,p)=>{const r=await bridge[name](p);if(!r.ok)throw Error(r.error?.message||'server');return r.data;};
const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}};
// the page's own modules listen to 'storage' (it normally fires only in other windows)
function put(key,value){const next=typeof value==='string'?value:JSON.stringify(value),old=localStorage.getItem(key);if(old===next)return;localStorage.setItem(key,next);dispatchEvent(new StorageEvent('storage',{key,oldValue:old,newValue:next,storageArea:localStorage}));}
const offList=()=>new Set(jget(OFF_KEY,['scripts']));

let acct={signedIn:false},store=null,busy=false,again=false,state={mode:'off'},conflicts=[],failures=0,nextTry=0,lastPull=0,saveTimer=0;
const changed=()=>document.dispatchEvent(new Event('account-sync'));
const say=(mode,code='')=>{state={mode,code,at:store?.at||0};changed();};
const blank=uid=>({v:1,uid,device:crypto.randomUUID().slice(0,8),seq:0,rev:{},base:{},far:{},echo:{},want:null,gone:{},own:{}});
const persist=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(()=>{if(store)void bridge.accountSaveBase(store);},1200);};

// ---------- which indicators may leave this PC: the engine's own, the public built-ins and the user's saved scripts ----------
const engineIds=new Set(Object.values(ENGINE).filter(x=>x&&typeof x==='object'&&typeof x.id==='string').map(x=>x.id));
const okIndicator=id=>engineIds.has(id)||id==='penny-swing-stats'||id==='penny-stage-zones'||id==='coin-flow'||id==='coin-flow-layer'||id==='cftc-cot'||exportSavedScripts().some(s=>scriptIndicatorId(s.id)===id);

// ---------- charts: drawings and alerts live in each chart, so `store.want` holds what the account and this PC agree on ----------
const CHARTS=['drawings','alerts'],seen=new WeakMap();
const instOf=w=>(String(w.exchange?.()||'')+':'+w.symbol()).toUpperCase();
const mayDraw=d=>d&&d.tool!=='penny-image'&&!String(d.id).startsWith('penny-plan-')&&!d.paneIndex&&d.policy?.persistent!==false;
const mayAlert=a=>a?.source&&a.source.kind!=='indicator'&&!a.source.input&&a.scope;
const scopeOf=a=>(String(a.scope.exchange||'')+':'+a.scope.symbol).toUpperCase();
// a layout keeps its hidden panes alive: only the ones on screen count, or a drawing would land where nobody sees it
const cells=()=>{try{return (window.grid?.cells?.()||[]).filter(c=>c.widget&&!c.widget.isDestroyed&&c.element?.offsetHeight>0);}catch{return [];}};
function haveOf(kind,w,inst,want){
 const out={},ids=new Map(),keys=new Map();
 for(const d of w.draw.drawings())if(mayDraw(d)){const k=M.drawingKey(d);keys.set(d.id,k);if(kind==='drawings'){out[k]=M.drawingValue(d);ids.set(k,d.id);}}
 if(kind==='alerts')for(const a of w.alerts?.list?.()||[]){
  if(!mayAlert(a)||scopeOf(a)!==inst||a.source.kind==='drawing'&&!keys.has(a.source.drawingId))continue;
  const k=M.alertKey(a,id=>keys.get(id));if(a.state!=='armed'&&!Object.hasOwn(want,k))continue; // one that already rang is not handed on
  out[k]=M.alertValue(a,id=>keys.get(id));ids.set(k,a.id);
 }
 return {out,ids,keys};
}
// what is saved on this PC: [{other, inst, map}] ; `other` = it belongs to a tab that is not on screen now
function savedCharts(kind){
 const list=[],ws=jget('desktop.workspaces.v1',{}),rest=(ws.tabs||[]).filter(t=>t.id!==window.desktopUI?.activeId);
 if(kind==='drawings')for(const key of Object.keys(localStorage)){
  if(!/^oac-widget:openalgo-desktop-.+:grid-drawings$/.test(key))continue;
  for(const insts of Object.values(jget(key,{}).charts||{}))for(const [inst,doc] of Object.entries(insts||{}))list.push({other:rest.some(t=>key.includes('-'+t.id+':')),inst:decodeURIComponent(inst).toUpperCase(),map:Object.fromEntries((doc?.drawings||[]).filter(mayDraw).map(d=>[M.drawingKey(d),M.drawingValue(d)]))});
 }else{
  for(const t of rest)for(const p of t.workspace?.panes||[]){
   const keys=new Map(Object.values(p.chart?.drawings?.drawings||[]).map(d=>[d.id,M.drawingKey(d)]));
   for(const a of p.chart?.alerts?.alerts||[]){if(!mayAlert(a)||a.state!=='armed'||a.source.kind==='drawing'&&!keys.has(a.source.drawingId))continue;list.push({other:true,inst:scopeOf(a),map:{[M.alertKey(a,id=>keys.get(id))]:M.alertValue(a,id=>keys.get(id))}});}
  }
 }
 return list;
}
function seedCharts(){
 store.want={drawings:{},alerts:{}};
 for(const kind of CHARTS){
  for(const s of savedCharts(kind))for(const [k,v] of Object.entries(s.map))store.want[kind][s.inst+'|'+k]??=v;
  for(const c of cells()){const inst=instOf(c.widget);for(const [k,v] of Object.entries(haveOf(kind,c.widget,inst,{}).out))store.want[kind][inst+'|'+k]=v;}
 }
}
const slice=(m,inst)=>{const p=inst+'|',out={};for(const [k,v] of Object.entries(m))if(k.startsWith(p))out[k.slice(p.length)]=v;return out;};
function act(kind,w,op,k,v,have){
 try{
  if(op==='drop')return kind==='drawings'?w.draw.untracked(()=>w.draw.remove(have.ids.get(k))):w.alerts.remove(have.ids.get(k));
  if(kind==='drawings'){if(op==='add')w.draw.untracked(()=>w.draw.add({...structuredClone(v),id:'s'+k}));else{const {tool,...patch}=structuredClone(v);w.draw.untracked(()=>w.draw.update(have.ids.get(k),patch));}return;}
  if(op==='set')w.alerts.remove(have.ids.get(k));
  const {interval,...alert}=structuredClone(v);if(interval!==w.interval())return;
  if(alert.source.kind==='drawing'){const id=[...have.keys].find(([,key])=>key===alert.source.drawingId)?.[0];if(!id)return;alert.source.drawingId=id;}
  w.alerts.add(alert);
 }catch(e){console.warn('account sync: chart',kind,op,e?.message);}
}
// every 2 s and right before a sync: what the user drew or removed goes to `want`, what another PC changed goes to the chart.
// Signed out it only takes notes: `want` also holds symbols this PC never opened, so it is kept, and a drawing counts as deleted
// only when a chart here showed it and then lost it. Nothing is put on or taken off the charts until the next sign-in.
function watchCharts(){
 if(!store?.want||!window.grid)return;
 const live=cells(),off=offList();
 for(const kind of CHARTS){
  if(off.has(kind))continue;
  const saved=savedCharts(kind).filter(x=>x.other);let dirty=false;
  for(const c of live){
   const w=c.widget,inst=instOf(w);let s=seen.get(w);if(!s||s.inst!==inst){s={inst,since:Date.now()};seen.set(w,s);}
   if(Date.now()-s.since<3000)continue; // a chart that has just opened a symbol is still loading its own drawings
   const want=slice(store.want[kind],inst),have=haveOf(kind,w,inst,want),now=M.canon(have.out);
   if(s[kind+'Now']!==now){s[kind+'Now']=now;if(s[kind])continue;} // mid-change (dragging, a restore): look again when it is still
   const others=k=>live.some(o=>o!==c&&instOf(o.widget)===inst&&Object.hasOwn(haveOf(kind,o.widget,inst,want).out,k))||saved.some(x=>x.inst===inst&&Object.hasOwn(x.map,k));
   const prefix=inst+'|',gone=(store.gone[kind]||[]).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length));
   const r=M.reconcile(kind,want,gone,s[kind]||null,have.out,others);
   if(acct.signedIn)for(const op of ['drop','set','add'])for(const k of r[op])act(kind,w,op,k,r.want[k],have);
   s[kind]=M.look(kind,haveOf(kind,w,inst,r.want).out,r.want);if(!acct.signedIn)for(const k of r.set)s[kind][k][1]=''; // still to be put on the chart
   s[kind+'Now']=M.canon(haveOf(kind,w,inst,r.want).out);
   if(!M.sameMap(kind,want,r.want)||r.gone.length!==gone.length){
    for(const k of Object.keys(want))delete store.want[kind][prefix+k];for(const [k,v] of Object.entries(r.want))store.want[kind][prefix+k]=v;
    store.gone[kind]=[...(store.gone[kind]||[]).filter(k=>!k.startsWith(prefix)),...r.gone.map(k=>prefix+k)].slice(-2000);dirty=true;
   }
  }
  if(dirty){persist();soon();}
 }
}

// ---------- the other kinds: read them as a map, write a map back ----------
const deviceName=()=>'PC-'+store.device.slice(0,4).toUpperCase();
// this PC's own template / screen, offered to the other PCs; refreshed at most every ten minutes
function ownCopy(name,make){const o=store.own[name];if(o&&Date.now()-o.checked<600000)return o.v;const v=make(),at=o&&M.canon(o.v.body)===M.canon(v)?o.v.at:Date.now();store.own[name]={checked:Date.now(),v:{device:deviceName(),at,body:v}};return store.own[name].v;}
const NOISE=new Set(['viewport','barSpacing','drawings','alerts']);
const othersOf=(name,e)=>Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('_dev|')&&k!=='_dev|'+store.device));
const ORG=['assign','colors','hidden','tags','indicatorNames'],ORG_KEY='penny.indicators.org.v1';
const onlyKeys=(m,test)=>Object.fromEntries(Object.entries(m||{}).filter(([k])=>test(k)));
const kinds={
 watch:{read:async()=>M.watchMap(await api('getWatchlist')),write:async e=>{await api('saveWatchlist',M.mapWatch(e,await api('getWatchlist')));}},
 memos:{read:()=>jget('desk.companyMemos.v1',{}),write:e=>put('desk.companyMemos.v1',e)},
 tags:{read:()=>M.tagMap(jget('desktop.symbolTags.v1',{}),jget('desktop.symbolTagCatalog.v1',[]),jget('desktop.symbolTagOrder.v1',[])),
  write:e=>{const t=M.mapTags(e);put('desktop.symbolTagCatalog.v1',t.catalog);put('desktop.symbolTags.v1',t.tags);put('desktop.symbolTagOrder.v1',t.order);}},
 marks:{read:()=>{const {_order,...e}=M.listMap(jget('desk.social.bookmarks.v1',[]),m=>m.key);return e;},write:e=>put('desk.social.bookmarks.v1',Object.values(e).sort((a,b)=>(b.markedAt||0)-(a.markedAt||0)))},
 // 스타일 번호는 PC마다 임의로 붙으므로 올리지 않고, 받을 때는 이 PC의 번호를 그대로 쓴다
 presets:{read:()=>M.listMap(loadPresets().map(({id,...p})=>p),p=>p.name+'|'+p.tool),write:e=>{const own=new Map(loadPresets().map(p=>[p.name+'|'+p.tool,p.id]));savePresets(M.mapList(e).map(p=>({...p,id:own.get(p.name+'|'+p.tool)})));}},
 drawings:{read:()=>({...store.want.drawings}),write:e=>chartWrite('drawings',e)},
 alerts:{read:()=>({...Object.fromEntries(Object.entries(jget('desktop.breadth.alerts.v1',{})).map(([k,v])=>['b|'+k,!!v])),...(localStorage.getItem('penny.signals.alert.v1')?{signals:localStorage.getItem('penny.signals.alert.v1')}:{}),...Object.fromEntries(Object.entries(store.want.alerts).map(([k,v])=>['c|'+k,v]))}),
  write:e=>{const b=Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('b|')).map(([k,v])=>[k.slice(2),v]));if(Object.keys(b).length||localStorage.getItem('desktop.breadth.alerts.v1'))put('desktop.breadth.alerts.v1',b);if(e.signals)put('penny.signals.alert.v1',e.signals);chartWrite('alerts',Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('c|')).map(([k,v])=>[k.slice(2),v])));}},
 indicators:{read:()=>{const org=jget(ORG_KEY,null),t=savedTemplate(),e={...othersOf('indicators',store.base.indicators||{})};
   if(t?.indicators?.length)e['_dev|'+store.device]=ownCopy('indicators',()=>M.onlyIndicators(t,okIndicator));
   if(org){e._folders={folders:org.folders||[],folderNames:org.folderNames||{}};for(const m of ORG)for(const [k,v] of Object.entries(org[m]||{}))if(okIndicator(k))e['o|'+m+'|'+k]=v;}return e;},
  write:e=>{const old=jget(ORG_KEY,null),next={...(old||{}),...(e._folders||{})};let any=!!old||!!e._folders;
   for(const m of ORG){next[m]={...onlyKeys(old?.[m],k=>!okIndicator(k))};for(const [k,v] of Object.entries(e))if(k.startsWith('o|'+m+'|')){next[m][k.slice(m.length+3)]=v;any=true;}}
   if(any)put(ORG_KEY,next);}},
 scripts:{read:()=>M.listMap(exportSavedScripts(),s=>s.id),write:e=>{importSavedScripts(M.mapList(e),'replace');}},
 'layout-pc':{read:async()=>{const l=await api('layoutGet'),e={...othersOf('layout-pc',store.base['layout-pc']||{})};
   for(const n of l.named||[])e['l|'+n.name]=M.onlyIndicators(n.state,okIndicator);
   const cur=window.desktopUI?.getState?.()||l.current;if(cur)e['_dev|'+store.device]=ownCopy('layout-pc',()=>M.without(M.onlyIndicators(cur,okIndicator),NOISE));return e;},
  write:async e=>{const l=await api('layoutGet'),have=new Map((l.named||[]).map(n=>[n.name,n]));
   for(const [k,v] of Object.entries(e))if(k.startsWith('l|')){const name=k.slice(2),old=have.get(name);if(old&&M.canon(M.onlyIndicators(old.state,okIndicator))===M.canon(v))continue;await api('layoutPut',{name,state:M.keepRefused(v,old?.state,okIndicator)});}
   for(const [name,n] of have)if(!Object.hasOwn(e,'l|'+name))await api('layoutRemove',{id:n.id});}},
 ...settingsKinds({api,base:kind=>store.base[kind]||{}})
};
function chartWrite(kind,e){const old=store.want[kind];store.gone[kind]=[...(store.gone[kind]||[]).filter(k=>!Object.hasOwn(e,k)),...Object.keys(old).filter(k=>!Object.hasOwn(e,k))].slice(-2000);store.want[kind]={...e};}
const collect=async kind=>(SETTINGS.includes(kind)?M.fullMap:M.trueMap)(kind,await kinds[kind].read(),store.echo[kind]);
async function writeBack(kind,e){
 await kinds[kind].write(e);
 // other PCs' own copies are kept in `base`, not in the app
 const back=await kinds[kind].read();for(const k of Object.keys(e))if(k.startsWith('_dev|')&&e[k])back[k]=e[k];
 store.echo[kind]=M.echoOf(kind,e,back);
}

// ---------- one round ----------
async function sync(){
 if(!acct.signedIn||!store||busy){again=busy;return;}
 if(window.desktopWindow?.locked)return;
 busy=true;say('busy');const uid=store.uid;
 try{
  if(!store.want)seedCharts();watchCharts();
  let tries=0,rest;
  do{
   rest=[];const got=await api('accountPull',store.seq),off=offList(),send={},ready={},found=[],big=[];
   if(store.uid!==uid||got.uid!==uid)throw Error('server');
   for(const kind of KINDS){
    if(off.has(kind))continue;try{
    const item=got.items[kind],far=item?item.data?.e||{}:store.far[kind]||store.base[kind]||{},local=await collect(kind);
    if(item)store.rev[kind]=item.rev;
    const m=M.merge(kind,store.base[kind]||null,local,far);
    if(!M.sameMap(kind,m.local,local))await writeBack(kind,m.local);
    for(const c of m.conflicts)found.push({kind,...c});
    const keep=()=>{store.base[kind]=m.base;if(m.conflicts.length)store.far[kind]=m.remote;else delete store.far[kind];};
    if(M.sameMap(kind,m.remote,far)){keep();continue;}
    const data={v:1,e:m.remote};
    if(new TextEncoder().encode(JSON.stringify(data)).length>LIMIT||hasSecretKeys(data)){big.push(kind);continue;}
    send[kind]={base:store.rev[kind]||0,data};ready[kind]=keep;
    }catch(e){console.warn('account sync',kind,e?.message);big.push(kind);}
   }
   let seq=got.rev;
   if(Object.keys(send).length){
    const r=await api('accountPush',send);
    const revs=Object.entries(r.saved);for(const [kind,rev] of revs){store.rev[kind]=rev;ready[kind]();}
    // nobody wrote in between: our own rows need not come back
    if(!r.stale.length&&Math.max(...revs.map(x=>x[1]))===got.rev+revs.length)seq=got.rev+revs.length;
    rest=r.stale;
   }
   if(!rest.length&&!big.length)store.seq=seq;
   conflicts=found;store.big=big;
  }while(rest.length&&++tries<4);
  store.at=Date.now();lastPull=Date.now();failures=0;clearTimeout(saveTimer);await bridge.accountSaveBase(store); // at once: a PC switched off now must not bring back what was deleted
  say(store.big.length?'big':conflicts.length?'ask':'ok');
 }catch(e){
  failures++;nextTry=Date.now()+Math.min(30,2**failures)*60000;persist();
  if(e.message==='not_signed_in'){acct=await api('accountStatus').catch(()=>acct);say('out',e.message);}else say('error',e.message);
 }finally{busy=false;if(again){again=false;soon();}}
}
let soonTimer=0;const soon=()=>{clearTimeout(soonTimer);soonTimer=setTimeout(()=>void sync(),4000);};
let layoutLook=0;
async function check(){ // did something change on this PC?
 if(!acct.signedIn||!store?.want||busy||Date.now()<nextTry)return;
 if(Date.now()-lastPull>(document.hidden?6:1)*PULL_MS){void sync();return;}
 const off=offList();
 for(const kind of KINDS){
  if(off.has(kind))continue;if(kind==='layout-pc'){if(Date.now()-layoutLook<60000)continue;layoutLook=Date.now();}
  if(store.big?.includes(kind))continue;
  const l=await collect(kind).catch(()=>null);if(!l||busy)continue;
  const b=store.base[kind]||{},asked=new Set(conflicts.filter(c=>c.kind===kind).map(c=>c.key)),cut=m=>onlyKeys(m,k=>!asked.has(k));
  if(!M.sameMap(kind,cut(l),cut(b))){soon();return;}
 }
}

// ---------- sign in / out ----------
export async function proofOf(id,password){
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('penny-web-v1:'+id.toLowerCase()),iterations:600000},key,256);
 return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
async function openStore(){const saved=store||await api('accountBase').catch(()=>null);store=saved?.v===1&&saved.uid===acct.uid?saved:blank(acct.uid);for(const k of ['rev','base','far','echo','gone','own'])store[k]||={};if(store.want)for(const k of CHARTS)store.want[k]||={};}
async function login(id,password){
 if(!/^[A-Za-z]{4,20}$/.test(id))throw Error('invalid_id');const n=[...password].length;if(n<8||n>128)throw Error('bad_credentials');
 const s=await api('accountLogin',{id,proof:await proofOf(id,password)});acct=s;await openStore();
 nextTry=0;changed();void sync();return s; // signed in is signed in: the first round goes on behind it
}
async function logout(){acct=await api('accountLogout');conflicts=[];if(store)await bridge.accountSaveBase(store);say('off');} // the store stays: see watchCharts
async function settle(picks){for(const {kind,key,pick} of picks){const c=conflicts.find(x=>x.kind===kind&&x.key===key);if(c)store.base[kind]=M.settle(store.base[kind],c,pick);}conflicts=[];await sync();}
// another PC's chart template or screen, on request only
const devices=name=>Object.values(othersOf(name,store?.base[name]||{})).sort((a,b)=>b.at-a.at);
async function take(name,device){
 const d=devices(name).find(x=>x.device===device);if(!d)return false;
 if(name==='indicators'){const w=window.grid?.active?.()?.widget;return !!w&&applyTemplate(w,M.keepRefused(d.body,savedTemplate(),okIndicator));}
 await api('layoutPut',{name:l10n('acct.screenOf',{p0:d.device}),state:d.body});return true;
}
window.pennyAccountSync={status:()=>({acct,state,conflicts,big:store?.big||[],waiting:acct.signedIn?waiting():0,at:store?.at||0}),login,logout,sync,settle,take,devices,off:offList,setOff:list=>{localStorage.setItem(OFF_KEY,JSON.stringify(list));soon();},when:t=>new Date(t).toLocaleString(uiLocale(),{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}),KINDS,store:()=>store};

// ---------- start: only the main window ----------
await window.ready;
if(!window.desktopWindow?.panelOnly&&!window.desktopWindow?.detached){
 acct=await api('accountStatus').catch(()=>acct);if(acct.signedIn){await openStore();setTimeout(()=>void sync(),6000);}
 else{const saved=await api('accountBase').catch(()=>null);if(saved?.v===1&&saved.want){acct={...acct,uid:saved.uid};await openStore();}}
 setInterval(watchCharts,2000);setInterval(()=>void check(),15000);
 addEventListener('focus',()=>{if(acct.signedIn&&Date.now()-lastPull>60000&&Date.now()>nextTry)void sync();});
 addEventListener('pagehide',()=>{if(store)void bridge.accountSaveBase(store);});
 changed();await import('./account-sync-ui.mjs');
}
