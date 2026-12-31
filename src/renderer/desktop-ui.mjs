import {parseSpread,spreadName} from './spread-feed.mjs';
import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
import {initWindowHeader} from './window-header.mjs';
import {iconHtml} from './icons.mjs';
const SAVE_ICON={saved:'check-circle',failed:'alert',idle:'save'};
function saveState(state,message){const b=document.querySelector('#workspaceSave');if(!b)return;b.dataset.state=state;b.title=message;b.setAttribute('aria-label',message);b.innerHTML=iconHtml(SAVE_ICON[state]||'save');}
import {captureTemplate} from './indicator-template.mjs';
import {initShortcuts,modalOpen} from './shortcuts-ui.mjs';
import {TAB_KEY,MAX_TABS,readTabs,singlePaneWorkspace} from './workspace-tabs.mjs';
import {searchUniverse,lookupSymbol} from './universe.mjs';
import {initSymbolSearch} from './symbol-search.mjs';
import {renderSymbolDetails,changeFor} from './symbol-details.mjs';
import './agent-bridge.mjs';
import {initAiPanel} from './ai-panel.mjs';

import {keepNotePairs} from './ai-drawings.mjs';
import {initChartExtras} from './chart-extras.mjs';
import {initPennyAssistant as initAiBar} from './penny-assistant.mjs';
import {initFixedButtons} from './fixed-buttons.mjs';
import {initScreenRecord} from './screen-record.mjs';
import {initBackgroundButton} from './background-button.mjs';
import {initCloseDialog} from './close-dialog.mjs';
import {initFlowTab} from './flow-tab.mjs';
import {initWelcomeTour} from './welcome-tour.mjs';
import {initChartCapture} from './chart-capture.mjs';
import {initUpdateUI} from './update-ui.mjs';
import {initScriptUI} from './script-ui.mjs';
import {initAnalysisTools} from './analysis-tools.mjs';
import {initBookmarkStars} from './bookmark-star.mjs';
import {symbolIcon} from './symbol-visual.mjs';
import './layout-picker.mjs';
import './symbol-ai.mjs';
import './countdown-default.mjs';
import {initAiOptions} from './ai-options.mjs';
import {initConnect} from './connect-ui.mjs';
// a failure is shown by the main process (safe-load.cjs); #status is the market-data line and its words decide the connection badge
document.querySelector('#openScreener').onclick=async()=>{const r=await window.tossDesk.openScreener();if(!r.ok)console.warn('screener:',r.error?.message);};
const $=s=>document.querySelector(s);
const providerNames={sample:l10n("ui.baedc1ea429e"),toss:l10n("menus.15446e04ade3"),kis:l10n("menus.1c96eb6d592c"),kiwoom:l10n("menus.def4ac54ac76"),ls:'LS',kb:'KB',meritz:l10n("menus.c9bc1e372272"),daishin:l10n("menus.de4e0eb20f57"),free:l10n("ui.ea5cc4fbdff4"),btc:l10n("ui.13468aa80bcb"),crypto_upbit:l10n("menus.391b90947905"),crypto_binance:'Binance'};
const symbolNames=new Map();function symbolName(symbol){if(!/^\d[0-9A-Z]{5}$/.test(symbol))return symbol;if(!symbolNames.has(symbol))symbolNames.set(symbol,searchUniverse(symbol).find(s=>s.symbol===symbol)?.name||symbol);return symbolNames.get(symbol);}
const fullName=symbol=>{const sp=parseSpread(symbol);if(sp)return spreadName(sp);const n=lookupSymbol(symbol)?.name;return n&&n!==symbol?n:symbol;};   // 3.2.94: SPY/QQQ -> 'SPY ÷ QQQ'
// 3.3.36: the company logo before the name in the chart's top-left caption (TradingView style), the initial on a grey circle
// when there is none (indexes, futures); none for spreads. Only the text is replaced on repaint; the logo when the symbol changes.
const captionName=(caption,w)=>{const sym=w.symbol(),name=fullName(sym);let text=caption.querySelector('.pane-caption-text');
 if(!text){caption.textContent='';text=document.createElement('span');text.className='pane-caption-text';caption.append(text);}
 if(caption.dataset.logoFor!==sym){caption.dataset.logoFor=sym;caption.querySelector('.sv-icon')?.remove();if(!parseSpread(sym)){let ex='';try{ex=w.exchange();}catch{/* none */}caption.prepend(symbolIcon(sym,name,{macro:ex==='MACRO',market:lookupSymbol(sym)?.market||''}));}}
 if(text.textContent!==name)text.textContent=name;};
const priceText=(v,symbol)=>v.toLocaleString(uiLocale(),{maximumFractionDigits:/^\d[0-9A-Z]{5}$/.test(symbol)?0:2,minimumFractionDigits:/^\d[0-9A-Z]{5}$/.test(symbol)?0:2});
export async function initDesktop({mount,getMode}){
 const search=initSymbolSearch({openSymbol:s=>window.openChartSymbol(s),addWatch:s=>window.desk.addWatch(s),hasWatch:s=>window.desk?.hasWatch?.(s)});window.symbolSearch=search;const aiPanel=initAiPanel();const connect=initConnect();
 window.aiPanel=aiPanel;window.aiBar=initAiBar(aiPanel);initFixedButtons();initScreenRecord();initChartExtras();initBackgroundButton();initCloseDialog();initFlowTab();initChartCapture();initWindowHeader();initUpdateUI();initWelcomeTour();initScriptUI();initBookmarkStars();window.aiOptions=initAiOptions(aiPanel);
 initAnalysisTools();
 const toolbarBars=new WeakMap();
 const context=window.desktopWindow||{},tabKey=context.detached?TAB_KEY+'.'+context.id:TAB_KEY;
 const disk=context.detached?null:await window.tossDesk.layoutGet();
 let state=context.panelOnly?null:context.initialState||(disk?.ok&&disk.data.current)||readTabs(localStorage,tabKey),loaded=!!state,busy=false,mountedId=null,currentGrid=null,offs=[],widgetOffs=[],saveTimer,paintTimer,dragId=null,renderedSignature,suspended=false;
 if(!state){const id=crypto.randomUUID();state={version:1,active:id,tabs:[{id,title:'',mode:getMode(),workspace:window.grid.getWorkspace()}]};}
 const active=()=>state.tabs.find(t=>t.id===state.active);
 const persist=()=>{if(context.panelOnly)return;try{localStorage.setItem(tabKey,JSON.stringify(state));if(context.detached)void window.tossDesk.saveWindowState({tabs:state.tabs}).catch(()=>{});else{const r=window.tossDesk.layoutSaveSync({state});if(!r.ok)throw Error(r.error.message);}saveState('saved',l10n("ui.be8373be9f75"));}catch(e){saveState('failed',l10n("ui.7629f67866d5")+e.message);}};
 const capture=()=>{if(suspended||context.panelOnly)return;if(currentGrid&&!currentGrid.isDestroyed&&mountedId===state.active){const t=active();t.workspace=currentGrid.getWorkspace();t.mode=getMode();t.maximized=currentGrid.maximized();t.chartViews=currentGrid.cells().map(c=>{const range=c.widget.chart.getVisibleLogicalRange(),old=t.chartViews?.find(v=>v.paneId===c.id);return {paneId:c.id,range:range.to-range.from>2?range:old?.range};}).filter(v=>v.range);t.priceViews=window.bodyView?.snapshots?.().filter(v=>v.userView).map(({paneId,userView,range})=>({paneId,userView,range}));captureTemplate(currentGrid.active().widget);}state.view={dockState:window.dockWorkspace?.getState?.(),sidebarHidden:$('#deskPanel').hidden,sidebarWidth:$('#deskPanel').getBoundingClientRect().width||Number(localStorage.getItem('desktop.sidebar.width'))||350,sidebarTab:document.querySelector('.desk-tabs .selected')?.dataset.tab||'watch',watchFilter:$('#watchFilter').value};persist();render();};
 const schedule=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(capture,650);};
 function label(t){const p=t.workspace?.panes?.find(p=>p.id===t.workspace.activePaneId)||t.workspace?.panes?.[0];return t.title||symbolName(p?.symbol||l10n("ui.ec1dd163e9b4"));}
 function render(){const signature=JSON.stringify([state.active,busy,state.tabs.map(t=>[t.id,label(t),t.mode])]);if(signature===renderedSignature)return;renderedSignature=signature;const host=$('#workspaceTabs');host.replaceChildren();state.tabs.forEach((t,index)=>{
  const row=document.createElement('div');row.className='workspace-tab'+(t.id===state.active?' active':'');row.dataset.tabId=t.id;row.draggable=true;
  const button=document.createElement('button');button.className='workspace-tab-open';button.setAttribute('role','tab');button.setAttribute('aria-selected',String(t.id===state.active));button.tabIndex=t.id===state.active?0:-1;button.textContent=label(t);button.title=label(t)+' · '+providerNames[t.mode]+l10n("menus.6bfcda10e07d");button.onclick=()=>switchTab(t.id);button.ondblclick=()=>rename(t.id);
  // tabs show the symbol only: no price / change and no data-source label (the source is in the tooltip)
  const close=document.createElement('button');close.className='workspace-tab-close';close.textContent='×';close.setAttribute('aria-label',label(t)+l10n("menus.e4a946b2abe6"));close.disabled=state.tabs.length===1;close.onclick=()=>closeTab(t.id);row.append(button,close);
  row.addEventListener('dragstart',e=>{dragId=t.id;e.dataTransfer.setData('text/plain',t.id);e.dataTransfer.effectAllowed='move';});row.addEventListener('dragover',e=>{if(dragId)e.preventDefault();});row.addEventListener('drop',e=>{e.preventDefault();if(!dragId||dragId===t.id||busy)return;const from=state.tabs.findIndex(t=>t.id===dragId),to=state.tabs.findIndex(x=>x.id===t.id);if(from>=0){state.tabs.splice(to,0,state.tabs.splice(from,1)[0]);persist();render();}dragId=null;});row.addEventListener('dragend',e=>{const id=dragId;dragId=null;if(id&&e.dataTransfer.dropEffect==='none'&&(e.clientY>90||e.clientY<0||e.clientX<0||e.clientX>innerWidth))void detach(id);});host.append(row);
 });$('#newWorkspace').disabled=busy||state.tabs.length>=MAX_TABS;host.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});}
 async function switchTab(id){window.homeView?.hide();if(busy||id===state.active)return;capture();state.active=id;render();await restoreActive();}
 // The dock sidebar can still be sizing the cells after a restore; the chart keeps bar spacing on resize,
 // so without re-applying, each restart showed fewer bars (698px -> 430px cell: about 40% fewer each time).
 function holdRange(cell,range){const el=cell.element,w=cell.widget;let width=el.clientWidth;const stop=()=>{ro.disconnect();clearTimeout(t);for(const e of ['wheel','pointerdown','keydown'])el.removeEventListener(e,stop,true);};const ro=new ResizeObserver(()=>{if(w.isDestroyed)return stop();if(el.clientWidth!==width&&el.clientWidth>0){width=el.clientWidth;w.chart.setVisibleLogicalRange(range);}});ro.observe(el);const t=setTimeout(stop,2500);for(const e of ['wheel','pointerdown','keydown'])el.addEventListener(e,stop,true);}
 async function restoreActive(){busy=true;render();try{const t=active(),priceViews=structuredClone(t.priceViews||[]),chartViews=structuredClone(t.chartViews||[]),desiredView=structuredClone(state.view||{});window.ready=mount(t.mode,{keepHistory:getMode()===t.mode,workspace:window.pennyAddons?.adopt(t.workspace,t.id)??t.workspace});await window.ready;window.bodyView?.restore?.(priceViews);if(desiredView.sidebarTab&&!$('#deskPanel').hidden)await window.desk.selectTab(desiredView.sidebarTab);if(t.maximized&&window.grid.cells().some(c=>c.id===t.maximized))window.grid.maximize(t.maximized);await new Promise(r=>{let done=false;const finish=()=>{if(done)return;done=true;r();};setTimeout(finish,250);requestAnimationFrame(()=>requestAnimationFrame(finish));});for(const v of chartViews){const cell=window.grid.cells().find(c=>c.id===v.paneId);if(cell&&v.range&&v.range.to-v.range.from>10){cell.widget.chart.setVisibleLogicalRange(v.range);holdRange(cell,v.range);}}window.bodyView?.restore?.(priceViews);window.repairEmptyChartViews?.();}catch(e){$('#status').textContent=e.message;}finally{busy=false;capture();render();}}
 async function newTab(duplicate=false){if(busy||state.tabs.length>=MAX_TABS)return;window.homeView?.hide();capture();const old=active(),id=crypto.randomUUID();state.tabs.push({id,title:duplicate?label(old)+l10n("ui.efb3367c1aee"):'',mode:old.mode,workspace:duplicate?structuredClone(old.workspace):singlePaneWorkspace(old.workspace)});state.active=id;await restoreActive();}
 async function closeTab(id){if(busy||state.tabs.length===1)return;capture();const index=state.tabs.findIndex(t=>t.id===id);if(index<0)return;const closed=state.tabs.splice(index,1)[0];if(state.active===id){state.active=state.tabs[Math.min(index,state.tabs.length-1)].id;await restoreActive();}else{persist();render();}forgetTab(closed);}
 let renameId;function rename(id=state.active){renameId=id;const t=state.tabs.find(t=>t.id===id);$('#workspaceName').value=t.title||label(t);$('#workspaceNameDialog').showModal();$('#workspaceName').select();}
 $('#workspaceNameForm').onsubmit=e=>{e.preventDefault();const t=state.tabs.find(t=>t.id===renameId);if(t)t.title=$('#workspaceName').value.trim().slice(0,60);$('#workspaceNameDialog').close();persist();render();};$('#closeWorkspaceName').onclick=()=>$('#workspaceNameDialog').close();
 function dock(grid){
  clearTimeout(paintTimer);paintTimer=null;for(const off of offs.splice(0))off();for(const off of widgetOffs.splice(0))off();
  currentGrid=grid;mountedId=state.active;
  const nativeBar=grid.root.querySelector('.oac-grid__bar');if(nativeBar)$('#gridControls').replaceChildren(nativeBar);$('#chartControls').classList.add('oac-widget');
  const bind=()=>{for(const off of widgetOffs.splice(0))off();const bars=[];for(const cell of grid.cells()){
   const w=cell.widget,bar=toolbarBars.get(w)||w.root.querySelector('.oac-topbar');if(bar){const input=bar.querySelector('.oac-sym__input');if(input){input.placeholder=l10n("ui.b250e4219bfc");input.title=l10n("ui.4552e79eee7e");input.setAttribute('aria-label',l10n("menus.30af6c36c646"));}toolbarBars.set(w,bar);bar.dataset.paneId=cell.id;bars.push(bar);}
   let caption=cell.element.querySelector('.pane-caption');if(!caption){caption=document.createElement('button');caption.className='pane-caption';captionName(caption,w);caption.title=w.exchange()+':'+w.symbol()+l10n("menus.f920cdcc30b4");caption.setAttribute('aria-label',fullName(w.symbol())+l10n("menus.d61efb2d5605"));caption.type='button';caption.onclick=e=>{e.preventDefault();e.stopPropagation();grid.setActive(cell.id,{focus:false});window.symbolSearch.open(w.symbol(),{anchor:caption});document.querySelector("#symbolSearchInput")?.select();};caption.ondblclick=e=>{e.preventDefault();e.stopPropagation();};cell.element.append(caption);}
   const legend=w.root.querySelector('.oac-statusline');if(legend&&caption.parentElement!==legend)legend.prepend(caption);
   for(const event of ['layout','symbol','interval','chartType','draw:add','draw:update','draw:remove','objects:change','alert:created','alert:updated','alert:removed'])widgetOffs.push(w.on(event,()=>{paint();schedule();}));widgetOffs.push(keepNotePairs(w));
   widgetOffs.push(w.on('data',()=>{if(!window.backgroundRendering?.sleeping&&!paintTimer)paintTimer=setTimeout(()=>{paintTimer=null;paint();},100);}));
   widgetOffs.push(w.chart.on('view:change',schedule));
  }$('#chartControls').replaceChildren(...bars);paint();};
  const paint=()=>{if(grid.isDestroyed)return;const cell=grid.active();for(const bar of $('#chartControls').children)bar.hidden=bar.dataset.paneId!==cell.id;if(window.backgroundRendering?.sleeping)return;
   for(const c of grid.cells()){const w=c.widget,b=w.series.getData().at(-1),caption=c.element.querySelector('.pane-caption');if(caption){const legend=w.root.querySelector('.oac-statusline');if(legend&&caption.parentElement!==legend)legend.prepend(caption);captionName(caption,w);caption.setAttribute('aria-label',fullName(w.symbol())+l10n("menus.d61efb2d5605"));caption.title=w.exchange()+':'+w.symbol()+l10n("menus.f920cdcc30b4");caption.classList.toggle('selected',c.id===cell.id);}}
   const w=cell.widget,b=w.series.getData().at(-1);$('#chartControls').style.cssText=w.root.style.cssText;$('#chartControls').dataset.theme=w.root.dataset.theme;$('#activeQuote').textContent=b?w.symbol()+'  '+b.close.toLocaleString(uiLocale(),{maximumFractionDigits:4}):w.symbol();$('#sourceBadge').textContent=getMode()==='free'?l10n("ui.7fce83bf9f6b"):providerNames[getMode()]||getMode();$('#sourceBadge').classList.toggle('sample',getMode()==='sample');if($('#workspaceSave').dataset.state!=='failed')$('#workspaceSave').title=l10n("ui.05e91b744d3e");render();window.desk?.updateActive?.(w.symbol());pushPriority();const tq=$('#workspaceTabs .workspace-tab.active .workspace-tab-quote');if(tq){const d=b&&changeFor(w.symbol(),b.close);if(b)tq.textContent=priceText(b.close,w.symbol())+(d?' '+(d.change>0?'+':'')+d.percent.toFixed(2)+'%':'');tq.classList.toggle('up',!!d&&d.change>0);tq.classList.toggle('down',!!d&&d.change<0);}renderSymbolDetails(w);
  };
  offs.push(grid.on('active',()=>{paint();schedule();}),grid.on('layout',()=>{bind();schedule();}),grid.on('links',schedule),grid.on('theme',schedule));bind();
  ui.refresh=paint;active().mode=getMode();active().workspace=grid.getWorkspace();persist();render();
 }
 // The only tab leaves for its own window: a stand-in with the same symbol takes its place here. It closes again when the tab
 // comes home, unless it was used meanwhile (another symbol, interval, chart type or name, more charts or indicators, something drawn on it).
 const standInMark=t=>JSON.stringify([t.mode,t.title||'',(t.workspace?.panes||[]).map(p=>[p.symbol,p.interval,p.chartType,p.comparisons?.length||0,...['indicators','drawings','alerts'].map(k=>{const v=p.chart?.[k];return (Array.isArray(v)?v:v?.[k])?.length||0;})])]);
 const forgetTab=t=>{const prefix='oac-widget:openalgo-desktop-'+t.mode+'-'+t.id+':';for(const key of Object.keys(localStorage))if(key.startsWith(prefix))localStorage.removeItem(key);};
 async function detach(id=state.active){if(busy)return;capture();const t=state.tabs.find(t=>t.id===id);if(!t)return;busy=true;try{const r=await window.tossDesk.detachTab({tab:{...structuredClone(t),standIn:undefined}});if(!r.ok)throw Error(r.error.message);busy=false;if(state.tabs.length===1){await newTab();const s=active();if(s.id!==id)s.standIn=standInMark(s);}await closeTab(id);}catch(e){$('#status').textContent=e.message;}finally{busy=false;render();}}
 async function receive(tabs){if(busy){setTimeout(()=>receive(tabs),250);return;}window.homeView?.hide();capture();const spare=tabs.length?state.tabs.filter(t=>t.standIn&&t.standIn===standInMark(t)&&!tabs.some(x=>x.id===t.id)):[];for(const t of tabs){const old=state.tabs.find(x=>x.id===t.id);if(old)Object.assign(old,t);else state.tabs.push(t);}state.tabs=state.tabs.filter(t=>!spare.includes(t));state.active=tabs.at(-1)?.id||state.active;await restoreActive();spare.forEach(forgetTab);}
 const ui={applyState:async next=>{if(busy)return;window.homeView?.hide();capture();state=structuredClone(next);const requestedTab=state.view?.sidebarTab;if(state.view){size(state.view.sidebarWidth);panel.hidden=state.view.sidebarHidden;$('#watchFilter').value=state.view.watchFilter||'all';$('#watchFilter').dispatchEvent(new Event('change'));}await restoreActive();if(!panel.hidden)await window.desk.selectTab(requestedTab||'watch');capture();},detach,receive,get activeId(){return state.active;},beforeMount(next){capture();const t=active();if(t.mode===next)return t.workspace;t.mode=next;t.workspace=null;return null;},mounted:dock,save:capture,newTab,closeTab,switchTab,rename,duplicate:()=>newTab(true),getState:()=>structuredClone(state),resumePersistence(){suspended=false;},suspendPersistence(){suspended=true;clearTimeout(saveTimer);}};
 window.desktopUI=ui;window.backgroundRendering?.onChange(sleeping=>{if(!sleeping)ui.refresh?.();});
 // Tell the history downloader what the user looks at: open charts, all tabs, watchlist, recent searches.
 let priorityTimer,lastPriority='';
 const pushPriority=()=>{clearTimeout(priorityTimer);priorityTimer=setTimeout(()=>{try{
  const list=[];const add=s=>{s=String(s||'').toUpperCase();if(s&&!list.includes(s))list.push(s);};
  for(const c of window.grid?.cells()||[])add(c.widget.symbol());
  for(const t of state.tabs)for(const p of t.workspace?.panes||[])add(p.symbol);
  for(const i of window.desk?.getWatch?.().items||[])add(i.symbol);
  try{for(const s of JSON.parse(localStorage.getItem('desktop.symbolSearch.recent')||'[]'))add(s);}catch{}
  const key=list.join(',');if(key!==lastPriority){lastPriority=key;void window.tossDesk.setDownloadPriority?.({symbols:list.slice(0,300)});}
 }catch{}},1500);};
 setInterval(pushPriority,30000);
 $('#newWorkspace').onclick=()=>newTab();$('#workspaceSave').onclick=()=>{capture();saveState('saved',l10n("ui.95a8c96a0d4f"));};
 $('#workspaceTabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const index=state.tabs.findIndex(t=>t.id===state.active),next=e.key==='Home'?0:e.key==='End'?state.tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+state.tabs.length)%state.tabs.length;void switchTab(state.tabs[next].id).then(()=>$('#workspaceTabs [aria-selected="true"]')?.focus());});
 $('#renameWorkspace').onclick=()=>{closeMore();rename();};$('#detachWorkspace').onclick=()=>{closeMore();void detach();};$('#reattachWorkspace').hidden=!context.detached;$('#mergeBack').hidden=!context.detached;$('#mergeBack').onclick=()=>$('#reattachWorkspace').click();$('#reattachAll').hidden=!!context.detached;$('#reattachAll').onclick=async()=>{const r=await window.tossDesk.reattachAll();$('#status').textContent=r.ok?(r.data.count?l10n("ui.0c201d65d3e9")+r.data.count+l10n("ui.96b90c64926a"):l10n("ui.4f640f5ca9dd")):r.error.message;$('#connectionStatus').textContent=$('#status').textContent;};$('#reattachWorkspace').onclick=async()=>{capture();const result=await window.tossDesk.reattachTabs({tabs:state.tabs});if(!result.ok)$('#status').textContent=result.error.message;};window.tossDesk.onReturnedTabs(tabs=>void receive(tabs));
 // Data folder: path shown in the history dialog, opened in Explorer from the dialog or the options.
 const folder=async open=>{const r=await window.tossDesk.historyFolder({open});if(!r.ok){$('#status').textContent=r.error.message;return;}$('#historyFolderLink').textContent=l10n("ui.1d028daa25c5");$('#historyFolderLink').title=r.data.path+l10n("menus.207813b736bd");};
 const gb=b=>b>=1073741824?(b/1073741824).toFixed(1)+' GB':(b/1048576).toFixed(0)+' MB';
 const location=async()=>{const r=await window.tossDesk.historyLocation();const el=$('#historyLocationInfo');if(!el)return;if(!r.ok){el.textContent=r.error.message;return;}el.textContent=r.data.path+l10n("ui.dea4875b0205")+gb(r.data.bytes)+l10n("hist.elsewhere")+r.data.default;el.title=r.data.path;};
 void location();$('#openOptions')?.addEventListener('click',()=>void location());
 $('#changeHistoryLocation').onclick=async()=>{const r=await window.tossDesk.historyLocationSet();if(!r.ok)$('#historyLocationInfo').textContent=r.error.message;else void location();};
 // 3.3.15: chart history storage level (1 standard, 2 longer, 3 longest). Lowering asks first; the app then folds older bars right away.
 {const sel=$('#historyRetention'),info=$('#historyRetentionInfo');let ret=null;
  const words=level=>{const r=ret.levels[level];return {q:r.quarterMonths/12,m:Math.round(r.krMinuteDays/30.4),size:gb(ret.estimate.bytes[level])};};
  const paint=()=>{if(!ret)return;sel.value=String(ret.level);info.textContent=l10n(ret.estimate.bytes[ret.level]?'hr.hint':'hr.hintNoSize',words(ret.level));};
  const load=async()=>{if(!sel||!window.tossDesk.historyRetention)return;const r=await window.tossDesk.historyRetention();if(!r.ok){info.textContent=r.error.message;return;}ret=r.data;paint();};
  if(sel){void load();$('#openOptions')?.addEventListener('click',()=>void load());
   sel.onchange=async()=>{if(!ret)return;const level=Number(sel.value);if(level===ret.level)return;
    if(level<ret.level&&!confirm(l10n('hr.lower',{...words(level),size:gb(Math.max(0,ret.estimate.bytes[ret.level]-ret.estimate.bytes[level]))}))){paint();return;}
    const r=await window.tossDesk.historyRetentionSet({level});if(!r.ok){info.textContent=r.error.message;paint();return;}ret.level=r.data.level;paint();};}}
 void folder(false);$('#historyFolderLink').onclick=e=>{e.preventDefault();void folder(true);};$('#openHistoryFolder').onclick=()=>void folder(true);
 $('#duplicateWorkspace').onclick=()=>{closeMore();newTab(true);};
 const pill=e=>{const input=e.target.closest?.('.oac-sym');if(!input)return;e.preventDefault();e.stopPropagation();e.target.blur?.();search.open();};$('#chartControls').addEventListener('pointerdown',pill,true);$('#chartControls').addEventListener('focusin',e=>{if(e.target.matches?.('.oac-sym__input')){e.target.blur();search.open();}},true);
 $('#openTrade').onclick=()=>window.desk.selectTab('order');$('#watchAdd').onclick=()=>search.open('',{purpose:'watch',anchor:$('#watchAdd')});
 const more=$('#systemMenu');function closeMore(){more.hidden=true;$('#openSystemMenu').setAttribute('aria-expanded','false');}$('#openSystemMenu').onclick=()=>{more.hidden=!more.hidden;$('#openSystemMenu').setAttribute('aria-expanded',String(!more.hidden));};document.addEventListener('pointerdown',e=>{if(!e.target.closest('#systemMenu,#openSystemMenu'))closeMore();});
 more.addEventListener('click',e=>{if(e.target.closest('button'))closeMore();});
 const widget=()=>window.grid?.active()?.widget;
 $('#toolbarUndo').onclick=()=>widget()?.history.undo();$('#toolbarRedo').onclick=()=>widget()?.history.redo();$('#toolbarCapture').onclick=e=>window.chartCapture?.save(e);$('#toolbarCaptureCopy').onclick=e=>window.chartCapture?.copy(e);$('#toolbarReset').onclick=()=>window.resetChartView?.();$('#toolbarResetAll').onclick=()=>window.resetChartView?.(true);$('#toolbarMaximize').onclick=()=>window.grid?.maximized()?window.grid.restore():window.grid?.maximize();
 $('#toolbarAlerts').onclick=()=>widget()?.openAlerts();$('#toolbarObjects').onclick=()=>widget()?.openObjects();$('#toolbarData').onclick=()=>widget()?.openDataWindow();$('#toolbarFullscreen').onclick=()=>window.tossDesk.toggleFullscreen();
 document.querySelectorAll('[data-rail]').forEach(b=>b.onclick=async()=>{const action=b.dataset.rail;if(['watch','order','macro','ai'].includes(action)){if(!$('#deskPanel').hidden&&document.querySelector('[data-tab="'+action+'"]').classList.contains('selected'))$('#deskPanel').hidden=true;else{await window.desk.selectTab(action);if(action==='ai'){void aiPanel.refreshStatus();$('#aiInput').focus();}}}else widget()?.[{alerts:'openAlerts',objects:'openObjects',data:'openDataWindow'}[action]]?.();});
 function initLayouts(){
  const dialog=$('#layoutDialog'),note=text=>$('#layoutResult').textContent=text;
  async function renderLayouts(){const r=await window.tossDesk.layoutGet();if(!r.ok){note(r.error.message);return;}const rows=$('#savedLayoutRows');rows.replaceChildren();for(const item of r.data.named){const row=document.createElement('div');row.className='saved-layout-row';const name=document.createElement('span');name.textContent=item.name+' · '+item.state.tabs.length+l10n("ui.2e873b9bf7ae");const load=document.createElement('button');load.textContent=l10n("ui.f01a5a522927");load.onclick=async()=>{dialog.close();await window.desktopUI.applyState(item.state);};const remove=document.createElement('button');remove.textContent=l10n("ui.fc81e222b97c");remove.onclick=async()=>{const x=await window.tossDesk.layoutRemove({id:item.id});if(!x.ok)note(x.error.message);await renderLayouts();};const exp=document.createElement('button');exp.textContent=l10n("ui.c3a6ac356a63");exp.onclick=async()=>{const r=await window.tossDesk.layoutExport({id:item.id});note(r.ok?(r.data.cancelled?l10n("ui.72a564eab4ea"):l10n("ui.88667a21db19")):r.error.message);};row.append(name,load,exp,remove);rows.append(row);}if(!r.data.named.length)rows.textContent=l10n("ui.e43c49554efb");}
  $('#importLayoutPreset').onclick=async()=>{const r=await window.tossDesk.layoutImport();note(r.ok?(r.data.cancelled?l10n("ui.72a564eab4ea"):l10n("ui.396a8f91ae2f")):r.error.message);await renderLayouts();};$('#openLayouts').onclick=()=>{capture();dialog.showModal();void renderLayouts();};$('#closeLayouts').onclick=()=>dialog.close();$('#saveNamedLayout').onclick=async()=>{capture();const r=await window.tossDesk.layoutPut({name:$('#layoutName').value,state});note(r.ok?l10n("ui.87154ab061c3"):r.error.message);await renderLayouts();};
 }
 const panel=$('#deskPanel'),width=()=>Math.min(560,Math.max(270,innerWidth-420));function size(value){const v=Math.min(width(),Math.max(270,Number(value)||350));panel.style.width=v+'px';panel.style.flexBasis=v+'px';localStorage.setItem('desktop.sidebar.width',v);}
 size(state.view?.sidebarWidth||localStorage.getItem('desktop.sidebar.width')||350);panel.hidden=state.view?state.view.sidebarHidden:localStorage.getItem('desktop.sidebar.hidden')==='true';
 if(state.view?.watchFilter){$('#watchFilter').value=state.view.watchFilter;$('#watchFilter').dispatchEvent(new Event('change'));}
 const syncRail=()=>{localStorage.setItem('desktop.sidebar.hidden',String(panel.hidden));const chosen=document.querySelector('.desk-tabs .selected')?.dataset.tab;document.querySelectorAll('[data-rail]').forEach(b=>{const on=!panel.hidden&&b.dataset.rail===chosen;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});};const observer=new MutationObserver(syncRail);observer.observe(panel,{attributes:true,attributeFilter:['hidden']});observer.observe($('.desk-tabs'),{subtree:true,attributes:true,attributeFilter:['class']});syncRail();
 const grip=$('#sidebarResize');let resize;grip.onpointerdown=e=>{resize={x:e.clientX,width:panel.getBoundingClientRect().width};grip.setPointerCapture(e.pointerId);e.preventDefault();};grip.onpointermove=e=>{if(resize)size(resize.width+resize.x-e.clientX);};grip.onpointerup=grip.onpointercancel=()=>resize=null;grip.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();size(panel.getBoundingClientRect().width+(e.key==='ArrowLeft'?20:-20));}};
 // Ctrl+Tab / Ctrl+Shift+Tab move the head tabs of the main window only. In a detached window the key is left alone (returns false).
 const headTabsOnly=run=>window.desktopWindow?.detached?false:run();
 initShortcuts({nextSubTab:()=>window.personalization?.cyclePanel(1),previousSubTab:()=>window.personalization?.cyclePanel(-1),search:()=>search.open(),newTab:()=>newTab(),closeTab:()=>closeTab(state.active),nextTab:()=>headTabsOnly(()=>switchTab(state.tabs[(state.tabs.findIndex(t=>t.id===state.active)+1)%state.tabs.length].id)),previousTab:()=>headTabsOnly(()=>switchTab(state.tabs[(state.tabs.findIndex(t=>t.id===state.active)+state.tabs.length-1)%state.tabs.length].id)),save:capture,resetView:()=>window.resetChartView?.(),resetAllViews:()=>window.resetChartView?.(true),maximize:()=>{if(!window.grid||window.grid.isDestroyed)return false;if(window.grid.maximized())window.grid.restore();else window.grid.maximize();},restore:()=>{if(!more.hidden){closeMore();return;}if(!window.grid?.maximized())return false;window.grid.restore();},rename:()=>rename(),fullscreen:()=>window.tossDesk.toggleFullscreen(),detach:()=>detach(),options:()=>$('#openOptions').click(),history:()=>$('#openHistory').click(),alerts:()=>widget()?.openAlerts(),sidebar:()=>$('#deskPanel').hidden=!$('#deskPanel').hidden,...Object.fromEntries(Array.from({length:9},(_,i)=>['tab'+(i+1),()=>{const t=state.tabs[i];if(t)void switchTab(t.id);}]))});
 window.addEventListener('beforeunload',capture);document.addEventListener('visibilitychange',()=>{if(document.hidden)capture();});
 if(loaded)await restoreActive();else dock(window.grid);
 if(!panel.hidden&&!context.panelOnly)await window.desk.selectTab(state.view?.sidebarTab||localStorage.getItem('desktop.sidebar.tab')||'watch');
 initLayouts();
 return ui;
}

