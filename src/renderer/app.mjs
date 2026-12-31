import {initSessionSwitch,paintSessionSwitch} from './session-switch.mjs';
import {uiLocale} from './i18n.mjs';
import {guardDarkChartTheme,IVORY} from './chart-appearance-policy.mjs';
import './backtest-lab-entry.mjs';
import {translateEngine} from './engine-locale.mjs';
import {t as l10n} from "./i18n.mjs";
import {initAppMenu} from './app-menu.mjs';
import './image-drawings.mjs'; // Register the image drawing before restoring any chart state.
import {attachDrawingTools} from './drawing-tools.mjs';
import {attachEasyAlerts} from './draw-alerts.mjs';
import './float-windows.mjs';
import {focusPopout} from './popout.mjs';
import {initDockToolBridge} from './dock-tool-bridge.mjs';
import {initDockWorkspace} from './dock-workspace.mjs';
import {RoutedMacroFeed} from './macro-feed.mjs';
import {initPersonalization} from './personalization.mjs';
// 3.2.45: the separate countdown badge under the price tag is gone; the chart's own countdown sits inside the tag (countdown-default.mjs)
import {initContextReset} from './context-reset.mjs';
import {attachLayoutDefaults} from './layout-defaults.mjs';
import {captureTemplate,savedTemplate,applyTemplate} from './indicator-template.mjs';
import {hookIndicators,initIndicatorScope} from './indicator-scope.mjs';
import {initIndicatorOrganizer} from './indicator-organizer.mjs';
import {initSetupBadge} from './setup-badge.mjs';
import {initLayers} from './layers-ui.mjs';
import {initContextClean} from './context-clean.mjs';
import {initPaneDividers} from './pane-divider.mjs';
import {initPositionLink} from './position-link.mjs';
initLayers();initContextClean();initPaneDividers();window.addEventListener('DOMContentLoaded',()=>initPositionLink());if(document.readyState!=='loading')initPositionLink();
initIndicatorScope();initIndicatorOrganizer();window.addEventListener('DOMContentLoaded',()=>initSetupBadge());if(document.readyState!=='loading')initSetupBadge();
import {initPreferences} from './shortcuts-ui.mjs';
import {attachBackgroundAlerts} from './background-ui.mjs';
import {unifiedSearch} from './universe.mjs';
import {initDesktop} from './desktop-ui.mjs';
import {initOptionsTabs} from './options-tabs.mjs';
import {initAddons} from './addons.mjs';
import {createChartGrid} from './vendor/openalgo-charts.widget.mjs';
import './chart-motion.mjs';
import {initLeverageLink} from './leverage-link.mjs';
import {registerInterval} from './vendor/openalgo-charts.mjs';
// The engine has no built-in month bar; "1mo" buckets by calendar month (the feed aggregates daily bars).
registerInterval({code:'1mo',bucketing:{mode:'calendar',unit:'month',count:1}});
import {FakeDataFeed,generateBars,resolveInterval,getChartType,registerChartType} from './vendor/openalgo-charts.mjs';
import './vendor/openalgo-charts.indicators.mjs';
import './indicator-cache.mjs';// stored indicator values: after the indicators are registered, before any chart exists
import './vendor/openalgo-charts.transform.mjs';
import './vendor/openalgo-charts.profile.mjs';
import './ma-bundle.mjs';// up to ten moving averages in one indicator
import './ma-alerts.mjs';// 3.2.42: cross alarms on the moving average indicators (알람 tab)
import './rs-line.mjs';
import {addCompare} from './compare-line.mjs';
// 3.2.94: '비교' (symbol search button / toolbar action) overlays another symbol on the selected chart
window.chartCompare=symbol=>{const w=window.grid?.active?.()?.widget;const st=document.querySelector('#status');if(!w){if(st)st.textContent='비교할 차트를 먼저 선택하세요.';return null;}const r=addCompare(w,symbol);if(st)st.textContent=r?String(symbol).toUpperCase()+' 비교선을 차트에 겹쳤습니다. 지표 목록에서 지울 수 있습니다.':'비교선을 넣지 못했습니다.';return r;};
import './coin-flow-indicator.mjs';
import './cot-indicator.mjs';// 3.4.3 CFTC COT positions pane
import './volume-profile.mjs';// volume profile of the visible bars (indicator + canvas overlay)
import './liquidation-heatmap.mjs';// 3.3.23 liquidation heatmap (estimate, behind the candles)
import './options-levels.mjs';// 3.3.30 options levels (call / put wall, max pain from the options chain)
// RS line (stock / index): registered before any saved layout is restored
import {CryptoDataFeed,CRYPTO_INTERVALS,isCryptoSymbol,diagnostics as cryptoDiagnostics} from './crypto-feed.mjs';
import {stockTimezone,chartSessionCalendar} from './market-session.mjs';
import {futureAxisOn,applyFutureAxis} from './future-axis.mjs';
import {extendUniverse,lookupSymbol} from './universe.mjs';
const cryptoModes=['crypto_upbit','crypto_binance'];
import {tossYieldState} from './toss-yield.mjs';
import {initRadialMenu} from './radial-menu.mjs';
import {bridge,call,TossDataFeed,setFeedSettings,handleTrade,handleConnection,feedDiagnostics,cachedBars,resyncFeed} from './toss-feed.mjs';
import {initBrokerFlow} from './broker-flow-ui.mjs';
initBrokerFlow();
import {initBrokers} from './broker-ui.mjs';
import {initKorea} from './korea-ui.mjs';
const stockModes=['toss','kis','kiwoom','ls','kb','meritz','daishin','free'];
const providerName=m=>({toss:l10n("menus.15446e04ade3"),kis:l10n("menus.1c96eb6d592c"),kiwoom:l10n("menus.def4ac54ac76"),ls:'LS',kb:'KB',meritz:l10n("menus.c9bc1e372272"),daishin:l10n("menus.de4e0eb20f57"),free:l10n("ui.ea5cc4fbdff4")}[m]||m);
import {initDesk} from './desk.mjs';
import {initHome} from './home-view.mjs';
import {initBrokerOrders} from './broker-order-ui.mjs';
import {initHistoryPanel} from './history-panel.mjs';
import {attachDemandLoading,visibleDemand} from './chart-demand.mjs';
import {attachBodyView,setPriceView,getPriceView,bodyFrame} from './body-view.mjs';
const bodyViews=new WeakMap();
import {installWickRenderers,setWickMode,getWickMode,displayBar} from './wick-display.mjs';
installWickRenderers({getChartType,registerChartType});
import {installGpuRenderer} from './gpu-render.mjs';
installGpuRenderer();
let widget,grid,markets=[],settings={},mode='free',generation=0;const status=document.querySelector('#status');
function syncStockTimezone(widget){
 const symbol=widget.symbol(),exchange=widget.exchange(),stock=!(!symbol||symbol==='SAMPLE'||exchange==='MACRO'||isCryptoSymbol(symbol));
 // 4.0.14 (user): future dates on the time axis follow the stock's sessions (crypto / macro: an even step)
 try{applyFutureAxis(widget,stock?chartSessionCalendar(symbol,()=>settings.sessionMode||'all'):null);}catch{}
 if(!stock)return;
 widget.chart.setTimezone(exchange==='KRX'?'Asia/Seoul':stockTimezone(symbol));
}
addEventListener('penny:futureAxis',()=>{for(const c of grid?.cells()||[])applyFutureAxis(c.widget);});
const viewportRepairs=new WeakMap();
const dialog=document.querySelector('#apiDialog');
const optionsDialog=document.querySelector('#optionsDialog');
initOptionsTabs();initContextReset();
document.querySelector('#openOptions').onclick=()=>{if(!optionsDialog.open)optionsDialog.show();else focusPopout(optionsDialog);const checkbox=document.querySelector('#keepSmooth');checkbox.disabled=true;document.querySelector('#wickDisplay').value=getWickMode();document.querySelector('#priceView').value=getPriceView();document.querySelector('#sessionMode').value=settings.sessionMode||'all';call('getSettings').then(s=>checkbox.checked=s.smoothRendering!==false).catch(e=>status.textContent=e.message).finally(()=>checkbox.disabled=false);};
function repaintWicks(){for(const c of grid?.cells()||[])bodyViews.get(c.widget)?.refresh();for(const c of grid?.cells()||[])c.widget.series.applyOptions({});document.querySelector('#wickBadge').hidden=!stockModes.includes(mode)||getWickMode()==='original';document.querySelector('#wickBadge').textContent=getWickMode()==='hidden'?l10n("ui.3a36cfd9a607"):l10n("ui.77c50e1864f6");}
document.querySelector('#wickDisplay').onchange=async e=>{const previous=getWickMode();try{const s=await call('saveSettings',{wickDisplay:e.target.value});setWickMode(s.wickDisplay);repaintWicks();}catch(error){e.target.value=previous;status.textContent=error.message;}};
document.querySelector('#priceView').onchange=async e=>{try{const s=await call('saveSettings',{priceView:e.target.value});setPriceView(s.priceView);for(const c of grid?.cells()||[])bodyViews.get(c.widget)?.reset();}catch(error){status.textContent=error.message;}};
document.querySelector('#keepSmooth').onchange=async e=>{try{await call('saveSettings',{smoothRendering:e.target.checked});}catch(error){status.textContent=error.message;}};
document.querySelector('#closeOptions').onclick=()=>optionsDialog.close();
// The upstream deterministic generator and streaming feed, with the selected timeframe.
window.addEventListener('history:unavailable',e=>{const w=window.grid?.active()?.widget;if(w?.symbol()===e.detail.symbol&&w.interval()===e.detail.interval)status.textContent=e.detail.symbol+' · '+e.detail.interval+' · '+e.detail.message;});
const sample={async getBars(req){const seconds=resolveInterval(req.interval).bucketing.seconds||86400;return generateBars(Math.floor(Date.now()/1000/seconds)*seconds-499*seconds,500,seconds);},subscribeBars(req,onBar,opts){const seconds=resolveInterval(req.interval).bucketing.seconds||86400;return new FakeDataFeed(seconds).subscribeBars(req,onBar,opts);}};
async function mount(next,{keepHistory=false,workspace}={}){const indicatorTemplate=captureTemplate(grid?.active()?.widget)||savedTemplate();workspace??=window.desktopUI?.beforeMount(next);let restoringWorkspace=!!workspace;const current=++generation;mode=next==='btc'?'crypto_binance':next;document.querySelector('#mode').value=mode;markets.forEach(m=>m.feed.destroy());markets=[];window.dockWorkspace?.beforeDestroy?.();grid?.destroy();
 if(mode!=='toss')await call('setStreamSubscriptions',{symbols:[]});
 if(!keepHistory)await call('setBrokerSubscriptions',{provider:mode==='toss'?'toss':stockModes.includes(mode)?mode:'toss',symbols:[]});
 if(current!==generation)return;
 if(stockModes.includes(mode)){
  settings=await call('getSettings');
  if(current!==generation)return;
  if(mode==='toss'&&(!settings.hasClientId||!settings.hasClientSecret)){status.textContent=l10n("ui.40bd5717cf3c");openSettings();return mount('sample');}
  if(mode==='toss'&&settings.mockMode){settings=await call('saveSettings',{mockMode:false});}
  if(current!==generation)return;
  if(mode!=='toss'&&mode!=='free'){const brokers=await call('getBrokers');if(!brokers.providers.find(p=>p.id===mode)?.configured){status.textContent=l10n("ui.efa3f7ae6cb2");document.querySelector('#brokerProvider').value=mode;document.querySelector('#openBrokers').click();return mount('sample');}}
  setFeedSettings({...settings,mockMode:false,dataProvider:mode},{preserveHistory:keepHistory});status.textContent=providerName(mode)+l10n("ui.6a4b81a2998c");
  paintSession();
  setWickMode(settings.wickDisplay||'soft');setPriceView(settings.priceView||'body');
 }
 if(!stockModes.includes(mode)){settings=await call('getSettings').catch(()=>settings);if(current!==generation)return;setFeedSettings({...settings,mockMode:false,dataProvider:'toss'},{preserveHistory:true});paintSession();}
 const symbol=stockModes.includes(mode)?(mode==='toss'?settings.defaultSymbol||'NVDA':'005930'):cryptoModes.includes(mode)?(mode==='crypto_upbit'?'KRW-BTC':'BTCUSDT'):'SAMPLE';
 grid=createChartGrid('#terminal',{raf:window.backgroundRendering.raf,symbol,exchange:stockModes.includes(mode)?(/^\d[0-9A-Z]{5}$/.test(symbol)?'KRX':'US'):cryptoModes.includes(mode)?(mode==='crypto_upbit'?'UPBIT':'BINANCE'):'DEMO',interval:'1d',typingNavigation:false /* 3.2.106: typing on a chart no longer opens the engine's symbol box (it popped out as a big empty window) */,theme:localStorage.getItem('penny.ui.style.v1')==='light'?'light':'dark',timezone:stockModes.includes(mode)?stockTimezone(symbol):'Asia/Seoul',persist:'openalgo-desktop-'+mode+(window.desktopUI?'-'+window.desktopUI.activeId:''),storage:localStorage,symbolSearch:unifiedSearch,toolbar:true,bottombar:true,onOrder:request=>window.desk?.prepareOrder({...request,symbol:grid.active().widget.symbol()}),tradingCapabilities:request=>({place:!isCryptoSymbol(request.symbol)&&request.symbol!=='SAMPLE',orderTypes:['MARKET','LIMIT']}),locale:uiLocale(),translate:translateEngine,renderer:localStorage.getItem('desktop.renderer')==='canvas2d'?'canvas2d':'auto',presets:['1x1','1x2','2x1','2x2'],preset:['1x1','1x2','2x1','1x3','3x1','2x2','2x3','3x2','3x3'].includes(localStorage.getItem('desktop.preset'))?localStorage.getItem('desktop.preset'):'1x1',compactWidth:0,loading:{pageSize:200,refreshWindowBars:5},links:{crosshair:true,viewport:false,symbol:false,interval:false},feed:()=>new RoutedMacroFeed(stockModes.includes(mode)?new TossDataFeed(0,()=>visibleDemand(undefined,Math.max(80,document.querySelector('#terminal').clientWidth/(localStorage.getItem('desktop.preset')==='2x2'?2:1)/7))):cryptoModes.includes(mode)?new CryptoDataFeed():sample),intervals:cryptoModes.includes(mode)?CRYPTO_INTERVALS:['1m','3m','5m','15m','30m','1h','4h','1d','1W']});
 window.grid=grid;
 window.leverageLinkCleanup?.();
 window.leverageLinkCleanup=initLeverageLink(grid,{stockMode:stockModes.includes(mode),status:text=>{status.textContent=text;}});
 attachLayoutDefaults(grid,'desktop.layout.intervals.'+mode+'.'+(window.desktopUI?.activeId||'main'));
 repaintWicks();
 const wired=new WeakSet();
 const subscribe=()=>call(!stockModes.includes(mode)||mode==='toss'?'setStreamSubscriptions':'setBrokerSubscriptions',{provider:stockModes.includes(mode)?mode:'toss',chartSymbols:grid.cells().filter(c=>c.widget.exchange()!=='MACRO'&&!isCryptoSymbol(c.widget.symbol())&&c.widget.symbol()!=='SAMPLE').map(c=>c.widget.symbol()),symbols:[...new Set([...grid.cells().filter(c=>c.widget.exchange()!=='MACRO'&&!isCryptoSymbol(c.widget.symbol())&&c.widget.symbol()!=='SAMPLE').map(c=>c.widget.symbol()),...(window.desk?.visibleSymbols?.()||[])])].slice(0,10)}).then(s=>{if(s.state==='connected')status.textContent=providerName(mode)+l10n("ui.ecb95d5961f2");}).catch(e=>status.textContent=e.message);
 const attach=()=>{
  if(current!==generation||grid.isDestroyed)return;
  markets=markets.filter(entry=>{if(entry.widget.isDestroyed){entry.feed.destroy();return false;}return true;});
  widget=grid.active().widget;window.widget=widget;
  const layoutSelect=document.querySelector('#layout');if(layoutSelect)layoutSelect.value=grid.layout().preset;
  for(const cell of grid.cells()){
   const w=cell.widget;if(wired.has(w))continue;wired.add(w);
   syncStockTimezone(w);w.on('symbol',()=>syncStockTimezone(w));
   // saved layouts/AI tools can hold '1D' or 'D'; the data feed only knows '1d' and would load just the live bar
   const dayInterval=v=>/^1?d$/i.test(String(v))?'1d':v,setIv=w.setInterval.bind(w);w.setInterval=(v,...rest)=>setIv(dayInterval(v),...rest);if(w.interval()!==dayInterval(w.interval()))w.setInterval('1d');cell.element.addEventListener('contextmenu',()=>grid.setActive(cell.id),true);attachBackgroundAlerts(w,{provider:mode,paneId:cell.id});
   guardDarkChartTheme(w);
   // 3.0.17 black theme (also catches the engine default #0d0e12): chart canvas, grid and axes follow the app palette; candle colors stay as the user set them
   if(localStorage.getItem('penny.ui.style.v1')==='light'&&w.setTheme)w.setTheme({...w._chartTheme,...IVORY});
   else if(w.setTheme&&['#0e0e0e','#0d0e12','#0d0d0d','#f7f8fa','#faf8f1',IVORY.background].includes(w._chartTheme?.background))w.setTheme({...w._chartTheme,background:'#0e0e0e',grid:'#191919',axisText:'#8f8f8f',axisLine:'#242424',paneSeparator:'#1f1f1f',crosshair:'#6a6a6a',lineColor:'#4f8ad6',areaTopColor:'rgba(79,138,214,0.36)',areaBottomColor:'rgba(79,138,214,0.00)',lastPriceText:'#0e0e0e'});
   let viewportKey='';
   const repairInitialViewport=(force=false)=>{if(w.isDestroyed||cell.element.clientWidth<1||w.dataController?.getState().status!=='ready')return;const bars=w.series.getData(),key=w.symbol()+'|'+w.interval();if(!bars.length)return;const range=w.chart.getVisibleLogicalRange();// fewer than 10 real bars on screen (a stale saved range like 199..203) counts as an empty view too
 if(range&&Math.min(range.to,bars.length-1)-Math.max(range.from,0)<10){w.chart.resetScale();const repaired=w.chart.getVisibleLogicalRange();if(!repaired||repaired.from>=bars.length||repaired.to<0||repaired.to-repaired.from<2){const count=Math.max(40,Math.floor((cell.element.clientWidth||600)/7));w.chart.setVisibleLogicalRange({from:Math.max(-2,bars.length-count),to:bars.length+3});}}viewportKey=key;};
   viewportRepairs.set(w,repairInitialViewport);w.on('data',()=>repairInitialViewport());const observer=new ResizeObserver(()=>repairInitialViewport());observer.observe(cell.element);const destroy=w.destroy.bind(w);w.destroy=()=>{observer.disconnect();destroy();};repairInitialViewport();
   if(!restoringWorkspace&&!w.chart.indicators().length){const template=captureTemplate(grid.active()?.widget)||indicatorTemplate;if(template&&template.indicators.length)applyTemplate(w,template);else if(indicatorTemplate)applyTemplate(w,indicatorTemplate);else w.chart.addIndicator('volume',{});}
   w.chart.setBranding(false);attachDrawingTools(w);attachEasyAlerts(w);hookIndicators(w);
   w.series.applyOptions({desktopPriceSeries:true});
   bodyViews.set(w,attachBodyView(w,cell.element,{preserveViewport:restoringWorkspace}));
   if(cryptoModes.includes(mode)){
    attachDemandLoading(w,()=>current===generation,e=>status.textContent=l10n("ui.4265310d0f9c")+e.message);
    w.on('symbol',()=>{void subscribe();});
    w.on('data',e=>{if(e.error)status.textContent=l10n("ui.e5e681014de8")+e.error;});
   }else if(stockModes.includes(mode)){
    w.on('symbol',()=>{void subscribe();});
    attachDemandLoading(w,()=>current===generation,e=>status.textContent=l10n("ui.3493fae88d22",{p0:(providerName(mode)),p1:(e.message)}));
    w.on('data',e=>{if(e.error)status.textContent=l10n("ui.ed439598862d",{p0:(providerName(mode)),p1:(e.error)});});
   }
  }
  if(stockModes.includes(mode)||grid.cells().some(c=>c.widget.exchange()!=='MACRO'&&!isCryptoSymbol(c.widget.symbol())&&c.widget.symbol()!=='SAMPLE'))void subscribe();/* coin tabs too, when they hold stock charts */
 };
 grid.on('active',()=>{if(current!==generation)return;widget=grid.active().widget;window.widget=widget;});
 grid.on('layout',()=>{if(current!==generation)return;attach();localStorage.setItem('desktop.preset',grid.layout().preset||'1x1');});
 await grid.ready;if(current!==generation)return;if(workspace){const restored=applyWorkspaceKeeping(grid,workspace);if(!restored.applied)status.textContent=l10n("ui.14fb0a2ba21c")+restored.reason;else{for(const {widget} of grid.cells())syncStockTimezone(widget);if(restored.dropped?.length)status.textContent=(uiLocale().startsWith('ko')?'없는 지표를 빼고 화면을 복원했습니다: ':'Restored without unknown indicators: ')+restored.dropped.join(', ');}}attach();restoringWorkspace=false;window.desktopUI?.mounted(grid);
 if(mode==='sample')status.textContent=l10n("ui.1b5fb605122d");else if(!stockModes.includes(mode)&&/샘플|준비 중|sample|preparing/i.test(status.textContent))status.textContent=({crypto_upbit:l10n("menus.391b90947905"),crypto_binance:'Binance'}[mode]||providerName(mode))+l10n("ui.36ae0ca455a7")+(grid.cells().some(c=>!isCryptoSymbol(c.widget.symbol())&&c.widget.exchange()!=='MACRO')?l10n("ui.bd2f014fe2e1"):'');
 await Promise.all(grid.cells().map(c=>waitForInitialData(c.widget)));
 if(current===generation&&!grid.isDestroyed){for(const c of grid.cells())viewportRepairs.get(c.widget)?.(true);window.desktopUI?.refresh?.();}
}
function waitForInitialData(w){const controller=w.dataController;if(!controller||['ready','error','stale','unsupported'].includes(controller.getState().status))return Promise.resolve();return new Promise(resolve=>{let stop;const timer=setTimeout(()=>{stop?.();resolve();},12000);stop=controller.subscribe(s=>{if(['ready','error','stale','unsupported'].includes(s.status)){clearTimeout(timer);stop?.();resolve();}});});}
document.querySelector('#layout')?.addEventListener('change',e=>grid.setPreset(e.target.value));
bridge.onStream(p=>{if(p.type==='state'&&(p.provider||'toss')==='toss')tossYieldState(p.state);if((p.provider||'toss')!==(stockModes.includes(mode)?mode:'toss'))return;handleTrade(p);if(p.type==='state')handleConnection(p.state);if(p.type==='resync')resyncFeed();if(p.type==='state')status.textContent=p.error?`${providerName(mode)}${l10n("ui.3ffd18510f70")}${p.error}`:providerName(mode)+' '+({connected:l10n("ui.3897b9655863"),polling:mode==='free'?l10n("ui.7fd28db12375")+(p.delay>0?l10n("ui.5877b73d5e9a")+p.delay+l10n("ui.0b877b721418"):l10n("ui.33abc5605f94")):l10n("ui.014e674d2939"),connecting:l10n("ui.1ed5386f9375"),disconnected:l10n("ui.8acc3102c789"),error:l10n("ui.47cd03447344"),idle:l10n("ui.d9d13c23950d")}[p.state]||p.state);if(p.type==='error')status.textContent=`${providerName(mode)}${l10n("ui.3ca5cf42ee65")}${p.error?.message||p.error||l10n("ui.47cd03447344")}`;});
async function openSettings(){optionsDialog.close();settings=await call('getSettings');document.querySelector('#savedKeys').textContent=settings.hasClientId&&settings.hasClientSecret?l10n("ui.febcd51816d1"):l10n("ui.399e3b8c55ae");document.querySelector('#symbol').value=settings.defaultSymbol||'NVDA';document.querySelector('#settingResult').textContent='';dialog.showModal();}
document.querySelector('#settings').onclick=()=>openSettings();document.querySelector('#closeSettings').onclick=()=>dialog.close();
document.querySelector('#apiForm').onsubmit=async e=>{e.preventDefault();const button=document.querySelector('#saveSettings');button.disabled=true;const result=document.querySelector('#settingResult');try{const id=document.querySelector('#clientId').value.trim(),secret=document.querySelector('#clientSecret').value.trim(),symbol=document.querySelector('#symbol').value.trim().toUpperCase();if(!/^[0-9A-Z.\-]{1,20}$/.test(symbol))throw Error(l10n("ui.5b82b8d45349"));if(!(id||settings.hasClientId)||!(secret||settings.hasClientSecret))throw Error(l10n("ui.150ee0e122cb"));const patch={mockMode:false,defaultSymbol:symbol};if(id)patch.clientId=id;if(secret)patch.clientSecret=secret;await call('saveSettings',patch);document.querySelector('#clientId').value='';document.querySelector('#clientSecret').value='';result.textContent=l10n("ui.924e1afd098c");await call('testConnection',{});await call('saveBroker',{activeProvider:'toss'});dialog.close();window.ready=mount('toss');await window.ready;}catch(e){result.textContent=e.message;}finally{button.disabled=false;}};
window.selectMode=mount;
window.ready=(async()=>{await initPreferences();await initAddons();window.desktopWindow=(await call('getWindowContext'));try{initHome({getMode:()=>mode});}catch(e){console.error(e);}initHistoryPanel();await initDesk();await initBrokerOrders();try{initRadialMenu();}catch(e){console.error(e);}const brokers=await initBrokers({mount,openTossSettings:openSettings});window.openChartSymbol=async s=>{if(window.desktopWindow?.panelOnly)return bridge.panelOpenSymbol(s);window.homeView?.hide();grid.setLinks({symbol:false});if(s.market==='MACRO'||(!s.market&&/^(VIX|(US|JP|KR)(5|10|30)Y)$/.test(s.symbol))){grid.setLinks({interval:false});const w=grid.active().widget;w.setInterval('1d');w.setSymbol(s.symbol,'MACRO');if(/^(US|JP|KR)(5|10|30)Y$/.test(s.symbol)){/* rates draw as a line; leaving for any other symbol (search, watch list, link) brings the previous chart type back */const prev=w.chart.seriesType(w.series),rate=x=>/^(US|JP|KR)(5|10|30)Y$/.test(x);if(prev!=='line'&&!w._rateOff){w._rateOff=w.on('symbol',()=>{if(rate(w.symbol()))return;w._rateOff?.();w._rateOff=null;if(w.chart.seriesType(w.series)==='line')try{w.setChartType(prev);}catch{}});}w.chart.setSeriesType(w.series,'line');}return;}if(s.market==='CRYPTO'||isCryptoSymbol(s.symbol)){const next=s.symbol.startsWith('KRW-')?'crypto_upbit':'crypto_binance';grid.active().widget.setSymbol(s.symbol,s.symbol.startsWith('KRW-')?'UPBIT':'BINANCE');return;}if(!stockModes.includes(mode)&&(!settings.hasClientId||!settings.hasClientSecret)){openSettings();throw Error(l10n("ui.2a921b3f68eb"));}/* a Korean stock carries one name however it is opened: by code it was KRX:005930, from the list KOSPI:005930 */grid.active().widget.setSymbol(s.symbol,(/^\d[0-9A-Z]{5}$/.test(s.symbol)?lookupSymbol(s.symbol)?.exchange:null)||s.exchange||(/^\d[0-9A-Z]{5}$/.test(s.symbol)?'KRX':'US'));};initKorea({openSymbol:window.openChartSymbol});settings=await call('getSettings');setPriceView(settings.priceView||'body');setWickMode(settings.wickDisplay||'soft');await mount('free');if(window.desktopWindow.detached){/* Restored below using the detached tab's provider. */}else if((await bridge.layoutGet()).data?.current||localStorage.getItem('desktop.workspaces.v1')){/* initDesktop restores the saved provider directly. */}else if(brokers.activeProvider!=='toss'&&brokers.providers.find(p=>p.id===brokers.activeProvider)?.configured)await mount(brokers.activeProvider);else if(settings.hasClientId&&settings.hasClientSecret&&!settings.mockMode)await mount('toss');await initDesktop({mount,getMode:()=>mode});await window.pennyMixAuto?.().catch(()=>{});await initPersonalization();initDockToolBridge();initDockWorkspace();window.appMenu=initAppMenu();window.homeView?.start();void bridge.cryptoMarkets().then(r=>{if(r.ok)extendUniverse(r.data);}).catch(()=>{});void bridge.usSymbolDirectory?.({}).then(r=>{if(r?.ok)window.usSymbolsAdded=extendUniverse((r.data?.rows||[]).map(x=>({...x,market:'US'})));}).catch(()=>{});})();
document.querySelector('#mode').addEventListener('change',e=>{window.ready=(async()=>{if(stockModes.includes(e.target.value))await call('saveBroker',{activeProvider:e.target.value});await mount(e.target.value);})().catch(e=>{status.textContent=e.message;});});





window.liveDiagnostics=feedDiagnostics;
window.cryptoDiagnostics=cryptoDiagnostics;
// stock charts in a coin tab get Toss live trades too (the stream is shared with the toss mode)
function subscribeStocksInCoinTab(){const symbols=[...new Set(grid.cells().filter(c=>c.widget.exchange()!=='MACRO'&&!isCryptoSymbol(c.widget.symbol())&&c.widget.symbol()!=='SAMPLE').map(c=>c.widget.symbol()))].slice(0,10);if(!symbols.length)return;return call('setStreamSubscriptions',{provider:'toss',chartSymbols:symbols,symbols}).catch(e=>status.textContent=e.message);}
window.cachedBars=cachedBars;
window.wickDisplay={displayBar,getWickMode,repaint:repaintWicks};
window.bodyView={bodyFrame,getPriceView,diagnostics:()=>grid.cells().map(c=>({symbol:c.widget.symbol(),interval:c.widget.interval(),...bodyViews.get(c.widget)?.diagnostics()})),restore:views=>{for(const v of views||[]){const c=grid.cells().find(c=>c.id===v.paneId);if(c&&v.userView)bodyViews.get(c.widget)?.restoreManual(v.range);}},snapshots:()=>grid.cells().map(c=>({paneId:c.id,...bodyViews.get(c.widget)?.diagnostics()})),reset:()=>grid.cells().forEach(c=>bodyViews.get(c.widget)?.reset())};


setInterval(()=>{if(window.backgroundRendering?.sleeping)return;const d=feedDiagnostics(),age=d.lastTradeAt?Math.max(0,Math.floor((Date.now()-d.lastTradeAt)/1000)):null;const text=stockModes.includes(mode)?(age===null?l10n("ui.d9d13c23950d"):(l10n("ui.8ac4af7c84ff")+age+l10n("ui.f0a23a55c6e9")+d.received+l10n("ui.d202b4d78c60"))):'';const cd=cryptoDiagnostics();const cryptoText=cryptoModes.includes(mode)?(l10n("ui.6e3713546c44")+cd.received+l10n("menus.0edda82c8f1e")+(cd.lastAt?Math.floor((Date.now()-cd.lastAt)/1000)+l10n("ui.6ed77088fd06"):l10n("ui.1ed5386f9375"))):'';document.querySelector('#streamStats').textContent=cryptoText||text;document.querySelector('#openOptions').title=l10n("ui.3c7dbce65d69")+(text?' · '+text:'');},1000);


// Session mode changes how stock bars are bucketed. widget.reload() of an unchanged request only merges fresh bars into the old ones
// (extended-hours bars would stay), so mark the loaded request stale first: reload() then clears the series and loads it again.
// The grid itself stays as it is - layout, maximized chart, drawings and indicators are untouched.
function reloadStockCharts(){const jobs=[];for(const c of grid?.cells?.()||[]){const w=c.widget,s=w?.symbol?.()||'';if(!w||w.isDestroyed||isCryptoSymbol(s)||s==='SAMPLE'||w.exchange?.()==='MACRO'||w.exchange?.()==='DEMO')continue;try{const state=w.dataController?.getState?.();if(state?.request)state.request={...state.request,interval:'session-reload'};jobs.push(Promise.resolve(w.reload?.()).catch(()=>{}));}catch{}}return Promise.all(jobs);}
// Badge, options select and toolbar icon all follow the saved mode, in every chart mode.
function paintSession(){paintSessionSwitch(settings.sessionMode||'all');const regular=settings.sessionMode==='regular';document.querySelector('#sessionBadge').textContent=regular?l10n("ui.7da6d0e3a87a"):l10n("ui.a194be1c6633");document.querySelector('#sessionMode').value=regular?'regular':'all';}
async function changeSession(value){const previous=settings.sessionMode||'all';paintSessionSwitch(previous,true);document.querySelector('#sessionBadge').disabled=true;document.querySelector('#sessionMode').disabled=true;try{settings=await call('saveSettings',{sessionMode:value});setFeedSettings({...settings,mockMode:false,dataProvider:stockModes.includes(mode)?mode:'toss'},{preserveHistory:true});await reloadStockCharts();paintSession();window.desktopUI?.save?.();}catch(error){status.textContent=error.message;document.querySelector('#sessionMode').value=previous;}finally{paintSessionSwitch(settings.sessionMode||previous);document.querySelector('#sessionBadge').disabled=false;document.querySelector('#sessionMode').disabled=false;}}
document.querySelector('#sessionMode').onchange=e=>changeSession(e.target.value);
document.querySelector('#sessionBadge').onclick=()=>changeSession(settings.sessionMode==='regular'?'all':'regular');
initSessionSwitch({getMode:()=>settings.sessionMode||'all',setMode:changeSession});
window.sessionView={getMode:()=>settings.sessionMode||'all',setMode:changeSession,reloadStocks:reloadStockCharts};
window.subscribeVisible=()=>{if(!grid||grid.isDestroyed||mode==='sample')return;if(!stockModes.includes(mode))return subscribeStocksInCoinTab();return call(mode==='toss'?'setStreamSubscriptions':'setBrokerSubscriptions',{provider:mode,chartSymbols:grid.cells().filter(c=>c.widget.exchange()!=='MACRO'&&!isCryptoSymbol(c.widget.symbol())&&c.widget.symbol()!=='SAMPLE').map(c=>c.widget.symbol()),symbols:[...new Set([...grid.cells().filter(c=>c.widget.exchange()!=='MACRO'&&!isCryptoSymbol(c.widget.symbol())&&c.widget.symbol()!=='SAMPLE').map(c=>c.widget.symbol()),...(window.desk?.visibleSymbols?.()||[])])].slice(0,10)}).catch(e=>status.textContent=e.message);};
const connectionObserver=new MutationObserver(()=>{window.dispatchEvent(new Event('desk-status'));});/* the status line is worded by personalization.mjs (연결 중 / 연결 안 됨) */connectionObserver.observe(status,{childList:true,subtree:true});

window.resetChartView=(all=false)=>{const targets=all?grid?.cells()||[]:[grid?.active()].filter(Boolean);for(const c of targets){const w=c.widget,bars=w.series.getData();w.chart.resetScale();if(bars.length){const visible=Math.max(40,Math.min(220,Math.floor((c.element.clientWidth||600)/7)));w.chart.setVisibleLogicalRange({from:Math.max(-2,bars.length-visible),to:bars.length+4});}bodyViews.get(w)?.refresh();}window.desktopUI?.save();return targets.length>0;};

window.fitChartView=(all=false)=>{const targets=all?grid?.cells()||[]:[grid?.active()].filter(Boolean);for(const c of targets)bodyViews.get(c.widget)?.reset(true);window.desktopUI?.save();return targets.length>0;};

document.querySelector('#creatorLink').onclick=()=>call('openLink',{id:'creator'});

window.repairEmptyChartViews=()=>{for(const c of grid?.cells()||[])viewportRepairs.get(c.widget)?.(true);};

// 3.2.95: the chart engine refuses a whole workspace when one chart holds a study it does not know (a renamed or removed
// indicator, a script not loaded). Before, the app then started from the default charts and saved them over the user's
// layout. Now only that study is left out and every chart, symbol and other indicator is restored.
function applyWorkspaceKeeping(grid,workspace){
 let ws=workspace,r=grid.applyWorkspace(ws);const dropped=[];
 for(let n=0;n<20&&!r.applied;n++){const m=/unavailable study (.+)$/.exec(String(r.reason||''));if(!m)break;const id=m[1].trim();if(dropped.includes(id))break;dropped.push(id);
  ws=structuredClone(ws);for(const p of ws.panes||[])if(Array.isArray(p.chart?.indicators))p.chart.indicators=p.chart.indicators.filter(i=>i.indicatorId!==id);
  r=grid.applyWorkspace(ws);}
 return {...r,dropped};
}
