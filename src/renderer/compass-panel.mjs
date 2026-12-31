import {readMarketSnapshot,saveMarketSnapshot} from './market-snapshot.mjs';
import {createCompassDashboard,storeCompassDashboard} from './compass-dashboard.mjs';
import {call} from './toss-feed.mjs';
import {onCompassFilterChange} from './compass-filter.mjs';
import {loadMarketData,compassPacksShown,marketToday} from './market-data.mjs';
import {withSectorPacks} from './compass-filter.mjs';
import {loadRotationData} from './sector-rotation-model.mjs';
import {analyzeMarket} from './market-regime.mjs';
import {REGIME_DEFAULTS,regimeSettings} from './market-regime.mjs';
function compassRules(){try{return regimeSettings(JSON.parse(localStorage.getItem('desktop.compass.marketRules.v1')||'{}'));}catch{return {...REGIME_DEFAULTS};}}
import {compassFreshness} from './compass-freshness.mjs';
import {initSectorRotation} from './sector-rotation.mjs';
import {t as l10n,language} from './i18n.mjs';
export function createCompassPanel(parking){
 const host=document.createElement('section');host.id='compassTab';host.hidden=true;parking.append(host);const dashboard=createCompassDashboard(host);let busy=false,loadedAt=0;
 // 3.2.101 (user): the US sector rotation chart of the Market Compass window, under the dashboard. Built on first view only
 // (it loads 12 sector ETFs); the table, playback and settings stay in the Compass window.
 const rotationHost=document.createElement('div');rotationHost.className='compass-dock-rotation';host.append(rotationHost);let rotation=null,provider='free';
 const showRotation=()=>{if(!rotation){rotation=initSectorRotation({request:call,host:rotationHost,standalone:true,provider:()=>provider});const h=rotationHost.querySelector('.campus-heading h2');if(h)h.textContent=l10n('ui.9781d28e0db1');/* 3.2.101 (user): the side tab's trail is fixed at 2 days */const tail=rotationHost.querySelector('.rotation-tail');if(tail)tail.value='2';const period=rotationHost.querySelector('.rotation-period');if(period)period.value='daily';}rotation.activate();};
 host._dockRefresh=async()=>{if(busy||Date.now()-loadedAt<300000)return;busy=true;try{const context=await call('compassContext');provider=context.provider||'free';showRotation();const packs=compassPacksShown(context.packs),universe=packs.find(p=>p.id==='sp500')||packs[0];if(!universe)return;const before=marketToday(universe);const response=await loadMarketData(call,{provider:context.provider,universe,before,localOnly:true});const data=response.data,rules=compassRules(),saved=readMarketSnapshot(localStorage,{universe:universe.id,settings:rules,asOf:data.asOf}),result=saved?.result||analyzeMarket({...data,asOf:data.asOf,settings:rules});dashboard.update({data,result,freshness:{...compassFreshness({asOf:result.asOf,rows:data.indices?.[data.indexSymbols[0]],before,saved:!!saved}),saved:!!saved}});loadedAt=Date.now();}catch(e){host.title=e.message;}finally{busy=false;}};
 // 4.0.10 (user): 옵션 › 실행 · 알림 › 나침반 "앱을 켜면 백그라운드에서 미리 받기" (compassPrefetch, off by default).
 // On: 20 s after start-up, then every 30 minutes, what Market Compass shows is prepared one step at a time, each step only
 // once mouse and keyboard have been quiet for 4 s: the default pack (S&P 500: dailies read, missing days downloaded, verdict
 // saved for the window and this tab), the sector rotation ETFs, names and logos of the heatmap, then every other pack of the
 // window (other indices, the S&P 500 sectors) with its saved verdict. The main process dedupes requests already running.
 // Off: nothing runs in the background (the window and this tab load when opened); turning it off stops a running pass.
 let warming=false,warmJob=0,warmAgain=false,lastPrewarm=null,lastInput=0;
 const prewarmOn=async()=>{if(window.appPreferences)return window.appPreferences.compassPrefetch===true;try{const r=await window.tossDesk?.getAppPreferences?.();return !!(r?.ok&&r.data.compassPrefetch===true);}catch{return false;}};
 for(const type of ['pointerdown','pointermove','keydown','wheel'])addEventListener(type,()=>{lastInput=Date.now();},{capture:true,passive:true});
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 const idle=async job=>{while(job===warmJob&&Date.now()-lastInput<4000)await pause(1000);if(job!==warmJob)return false;await new Promise(r=>(globalThis.requestIdleCallback||(f=>setTimeout(f,0)))(r,{timeout:5000}));return job===warmJob;};
 const warm=async()=>{if(warming||busy)return;if(!(await prewarmOn()))return;warming=true;const job=++warmJob,active=()=>job===warmJob&&lastPrewarm!==false,packsDone=[];let errors=0;
  const steps=[],state=o=>{if(o.phase&&steps.at(-1)!==o.phase)steps.push(o.phase);window.compassPrewarmState={...(window.compassPrewarmState||{}),...o,steps:[...steps],mode:'full',at:Date.now()};};
  try{const context=await call('compassContext'),provider=context.provider,all=withSectorPacks(compassPacksShown(context.packs),language),main=all.find(p=>p.id==='sp500')||all[0];
   state({done:false,packs:all.length,packsDone});
   const pack=async(universe,isMain)=>{if(!(await idle(job)))return false;const r=await loadMarketData(call,{provider,universe,before:marketToday(universe),localBatch:4,active,onProgress:p=>state({...p,pack:universe.id})});if(r.cancelled)return false;errors+=r.errors.length;
    // 3.3.3 (user): the Compass window must open ready - the verdict of this pass is the saved verdict it shows at once
    try{const data=r.data,res=analyzeMarket({...data,asOf:data.asOf,settings:compassRules(),universe:{id:universe.id,name:universe.name,asOf:universe.asOf}});if(res.ready){const saved=saveMarketSnapshot(localStorage,res);if(isMain){storeCompassDashboard([{result:res,data,freshness:{saved:false}}]);state({savedVerdict:saved});}}}catch{}
    packsDone.push(universe.id);state({packsDone:[...packsDone]});return true;};
   if(main&&!(await pack(main,true)))return;
   // the sector rotation chart of the market page (SPY and the 11 sector ETFs)
   if(!(await idle(job)))return;state({phase:'rotation'});await loadRotationData(call,provider,{before:new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),count:500,refresh:false}).catch(()=>{});
   // names and logos of the heatmap (both cached by the main process), 50 at a time
   if(main){const symbols=main.symbols||[];if(!(await idle(job)))return;state({phase:'metadata'});await call('compassMetadata',{symbols}).catch(()=>{});for(let i=0;i<symbols.length;i+=50){if(!(await idle(job)))return;state({phase:'logos',logos:Math.min(symbols.length,i+50)+'/'+symbols.length});await call('compassLogos',{symbols:symbols.slice(i,i+50)}).catch(()=>{});}}
   for(const p of all){if(p===main)continue;if(!(await pack(p,false)))return;await pause(1500);}
   state({phase:'complete',done:true,errors});}
  catch(e){window.compassPrewarmState={error:e.message,at:Date.now()};}
  finally{warming=false;if(warmAgain){warmAgain=false;setTimeout(()=>void warm(),3000);}}};
 const warmStart=setTimeout(()=>void warm(),Number(globalThis.PENNY_QA_WARM_MS)||20000),warmTimer=setInterval(()=>void warm(),1800000);
 // only a change of this option acts (every saved preference arrives here); turned on while a cancelled run is still stopping: start again after it
 const offPrefs=window.tossDesk?.onAppPreferences?.(p=>{const on=p.compassPrefetch===true,was=lastPrewarm;lastPrewarm=on;if(was===null||on===was)return;if(on){if(warming)warmAgain=true;else setTimeout(()=>void warm(),3000);}else{warmAgain=false;warmJob++;}});
 void prewarmOn().then(on=>{if(lastPrewarm===null)lastPrewarm=on;});
 addEventListener('beforeunload',()=>{clearTimeout(warmStart);clearInterval(warmTimer);warmJob++;if(typeof offPrefs==='function')offPrefs();},{once:true});
 // 3.3.7 (user): the compass filter changed (here or in the Compass window): the saved verdict is gone, so prepare it again
 // from the new stock list (same pass as start-up) and redraw the dock tab.
 const offFilter=onCompassFilterChange(()=>{loadedAt=0;warmJob++;if(warming)warmAgain=true;else setTimeout(()=>void warm(),1500);if(host.isConnected&&!host.hidden)setTimeout(()=>void host._dockRefresh(),800);});addEventListener('beforeunload',()=>offFilter(),{once:true});
 const timer=setInterval(()=>{if(host.isConnected&&!host.hidden&&host.getClientRects().length)void host._dockRefresh();},60000);addEventListener('beforeunload',()=>{clearInterval(timer);dashboard.destroy();},{once:true});return [['compass',host]];
}
export function compassTabPatch(state){if((state.panelOrder||[]).includes('compass'))return null;return {panelOrder:[...(state.panelOrder||[]),'compass'],...(Array.isArray(state.panelAddable)?{panelAddable:[...state.panelAddable,'compass']}:{})};}
