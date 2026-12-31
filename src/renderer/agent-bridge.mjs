import {t as l10n} from "./i18n.mjs";
// Tool implementations for the MCP server (Claude Code / Codex) and context for the AI panel.
// Chart operations only here; trading is checked by the main process.
import {registeredIndicators,getIndicator,indicatorDefaults} from './vendor/openalgo-charts.mjs';
import {settingsPatch} from './indicator-settings.mjs';
import {searchUniverse,lookupSymbol} from './universe.mjs';
import {macroLookup} from './symbol-search.mjs';
import {call,candleToBar,aggregateBars} from './toss-feed.mjs';
import {drawingTools} from './ai-drawings.mjs';
import {detailsOf} from './symbol-details.mjs';
import {evaluate,describe,validate,FIELDS,INDICATORS,FUNCTIONS,LIMITS} from './formula.mjs';
import {backtest,DEFAULTS as BACKTEST_DEFAULTS} from './backtest.mjs';
import {openUi,highlightUi,listUiTargets} from './ui-guide.mjs';
import {aiEditTools} from './ai-edit-tools.mjs';
import {evaluate as evaluateSetup,PRESETS as SETUP_PRESETS} from './setup-engine.mjs';
import {load as loadSetupConfig,save as saveSetupConfig,engineOptions as setupOptions,weightsOf as setupWeights,newExtraId} from './setup-config.mjs';
const INTERVALS=['1m','3m','5m','15m','30m','1h','2h','4h','1d','1w','1W','1mo'];
const STOCK_MODES=['toss','kis','kiwoom','ls','kb','free'];
const mode=()=>document.querySelector('#mode').value;
const isCryptoMode=()=>['crypto_upbit','crypto_binance'].includes(mode());
const active=()=>{const w=window.grid?.active()?.widget;if(!w)throw Error(l10n('agb.noChart'));return w;};
const target=pane=>{if(!pane)return active();const w=window.grid?.cells().find(c=>c.id===pane)?.widget;if(!w)throw Error(l10n('agb.noPane'));return w;};
function isolated(pane,patch,fn){if(!pane)return fn();const previous=window.grid.active().id;window.grid.setActive(pane);try{window.grid.setLinks(patch);return fn();}finally{window.grid.setActive(previous);}}
const studyInfo=i=>({instanceId:i.id,indicatorId:i.indicatorId,name:i.name,paneIndex:i.paneIndex,settings:i.settings(),visible:i.visible()});
function descriptor(id){if(typeof id!=='string'||!registeredIndicators().some(d=>d.id===id)||window.pennyAddons?.usable(id)===false)throw Error(l10n('agb.noIndicator'));return getIndicator(id);}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function resolveSymbol(query){
 const q=String(query||'').trim();if(!q)throw Error(l10n("ui.fcaf65095f69"));
 {const m=macroLookup(q,s=>!!lookupSymbol(s));if(m)return {symbol:m.symbol,name:m.name,market:'MACRO',exchange:'MACRO'};}
 const code=q.toUpperCase(),exact=lookupSymbol(code);if(exact)return exact;
 const hit=searchUniverse(q,5)[0];if(hit)return hit;
 if(/^[0-9A-Z.\-]{1,20}$/.test(code))return {symbol:code,name:code,market:/^\d[0-9A-Z]{5}$/.test(code)?'KR':'US',exchange:/^\d[0-9A-Z]{5}$/.test(code)?'KRX':'US'};
 throw Error(l10n('agb.noSymbol')+q);
}
async function waitForBars(w,symbol,ms=10000){const end=Date.now()+ms;while(Date.now()<end){if(w.symbol()===symbol&&w.series.getData().length)return;await sleep(150);}}
const bar=b=>({t:b.time,o:b.open,h:b.high,l:b.low,c:b.close,v:b.volume});
export function chartContext(count=150){
 const w=active(),d=detailsOf(w),bars=w.series.getData().slice(-count).map(bar);
 return {provider:mode(),sample:mode()==='sample',chart:d,bars};
}
const tools={
 ...drawingTools(target),
 async list_indicators({query='',indicatorId,limit=30}){
  const list=indicatorId?[descriptor(indicatorId)]:registeredIndicators().filter(d=>window.pennyAddons?.usable(d.id)!==false&&(d.id+' '+d.name+' '+d.category).toLowerCase().includes(String(query).toLowerCase())).slice(0,Math.max(1,Math.min(120,Number(limit)||30)));
  return list.map(d=>({indicatorId:d.id,name:d.name,placement:d.placement,category:d.category,inputs:d.inputs}));
 },
 async get_indicators({pane}){const w=target(pane);return {symbol:w.symbol(),interval:w.interval(),indicators:w.chart.indicators().map(studyInfo)};},
 async add_indicator({indicatorId,settings={},pane,allowDuplicate=false}){
  const w=target(pane),d=descriptor(indicatorId),notes=[],patch=settingsPatch(d,settings,notes),defaults={...indicatorDefaults(d),...patch};
  const existing=!allowDuplicate&&w.chart.indicators().find(i=>i.indicatorId===indicatorId&&Object.entries(defaults).every(([k,v])=>d.inputs.some(x=>x.key===k&&x.type==='color')&&!Object.hasOwn(patch,k)||i.settings()[k]===v));
  if(existing)return {added:false,alreadyPresent:true,...studyInfo(existing)};
  if(w.chart.indicators().length>=50)throw Error(l10n('agb.max50'));
  const study=w.chart.addIndicator(indicatorId,patch);window.desktopUI.save();return {added:true,...studyInfo(study),...(notes.length?{adjusted:notes}:{})};
 },
 async update_indicator({instanceId,settings={},visible,pane}){
  const w=target(pane),i=w.chart.indicators().find(i=>i.id===instanceId);if(!i)throw Error(l10n('agb.noInstance'));
  const notes=[],patch=settingsPatch(descriptor(i.indicatorId),settings,notes);if(Object.keys(patch).length&&!i.setSettings(patch))throw Error(l10n("ui.e49400a93711"));
  if(visible!==undefined){if(typeof visible!=='boolean')throw Error(l10n('agb.visBool'));i.setVisible(visible);}
  window.desktopUI.save();return {...studyInfo(i),...(notes.length?{adjusted:notes}:{})};
 },
 async remove_indicator({instanceId,pane}){const w=target(pane),removed=w.chart.removeIndicator(instanceId);if(removed)window.desktopUI.save();return {removed,instanceId};},
 async get_app_state(){
  const ui=window.desktopUI?.getState?.(),w=active(),watch=window.desk?.getWatch?.();
  const layout=window.grid.layout();
  return {provider:mode(),sampleData:mode()==='sample',layout:layout.preset,activePane:window.grid.active().id,activeChart:detailsOf(w),
   charts:window.grid.cells().map((c,i)=>{const row=c.row??Math.floor(i/layout.columns),column=c.column??i%layout.columns;return {pane:c.id,index:i+1,row:row+1,column:column+1,position:layout.preset==='2x2'?['top-left','top-right','bottom-left','bottom-right'][row*2+column]:String(i+1),symbol:c.widget.symbol(),interval:c.widget.interval(),active:c.id===window.grid.active().id,bars:c.widget.series.getData().length,viewport:c.widget.chart.getVisibleLogicalRange(),dataStatus:c.widget.dataController?.getState().status};}),
   tabs:(ui?.tabs||[]).map(t=>({id:t.id,title:t.title,provider:t.mode,active:t.id===ui.active,panes:(t.workspace?.panes||[]).map(p=>({symbol:p.symbol,interval:p.interval}))})),
   watchlist:(watch?.items||[]).map(i=>({symbol:i.symbol,name:i.name,color:i.color}))};
 },
 async select_chart({pane}){target(pane);if(!pane)throw Error(l10n('agb.needPane'));window.grid.setActive(pane);window.desktopUI.save();return {pane,chart:detailsOf(active())};},
 async switch_tab({tabId}){if(!window.desktopUI.getState().tabs.some(t=>t.id===tabId))throw Error(l10n('agb.noTab'));await window.desktopUI.switchTab(tabId);return tools.get_app_state();},
 async reset_chart_view({pane,all=false}){if(all&&pane)throw Error(l10n('agb.allOrOne'));if(pane)target(pane);isolated(pane,{viewport:false},()=>window.resetChartView(all));return tools.get_app_state();},
 async open_chart({symbol,interval,pane}){
  if(interval&&!INTERVALS.includes(interval))throw Error(l10n('agb.badInterval')+interval);
  const s=resolveSymbol(symbol);let w;
  if(pane){w=target(pane);if((s.market==='CRYPTO')!==isCryptoMode()&&mode()!=='sample')throw Error(l10n('agb.otherMarket'));isolated(pane,{symbol:false},()=>w.setSymbol(s.symbol,s.exchange));}
  else {await window.openChartSymbol(s);w=active();}
  if(interval)isolated(pane,{interval:false},()=>w.setInterval(interval==='1w'?'1W':interval));
  await waitForBars(w,s.symbol);window.desktopUI.save();return {pane:pane||window.grid.active().id,opened:s.symbol,name:s.name,interval:w.interval(),chart:detailsOf(w)};
 },
 async get_formula_spec(){return {format:'penny-formula/1',note:'조건식은 이 JSON 트리로만 만듭니다. 지원하지 않는 데이터가 필요하면 식을 만들지 말고 사용자에게 필요한 것을 알려주세요.',
  value:{number:'숫자 리터럴',field:{field:FIELDS,back:'N봉 전 (선택)'},ind:{names:INDICATORS,params:'{ind,period,of?,back?,mult?(볼린저),fast/slow/signal(MACD)}'},fn:{names:FUNCTIONS,params:'{fn,of:<값>,bars:N}'},math:'{math:"+"|"-"|"*"|"/",left,right}'},
  boolean:{compare:['>','<','>=','<=','==','!='],cross:['crossAbove','crossBelow'],logic:'{op:"and"|"or",args:[...]} , {op:"not",arg}',events:'{op:"consecutive"|"within",arg:<조건>,bars:N}'},limits:LIMITS,backtestDefaults:BACKTEST_DEFAULTS,
  examples:[{op:'crossAbove',left:{ind:'ema',period:20},right:{ind:'ema',period:50}},{op:'and',args:[{op:'<',left:{ind:'rsi',period:14},right:30},{op:'>',left:{field:'volume'},right:{math:'*',left:{fn:'avg',of:{field:'volume'},bars:20},right:1.5}}]}]};},
 async check_formula({formula,pane}){const w=target(pane),bars=w.series.getData(),errs=validate(formula,'bool');if(errs.length)return {valid:false,errors:errs};const s=evaluate(formula,bars),hits=[];s.forEach((v,i)=>{if(v)hits.push(bars[i].time);});return {valid:true,symbol:w.symbol(),interval:w.interval(),bars:bars.length,trueNow:!!s.at(-1),hitCount:hits.length,lastHits:hits.slice(-10),described:describe(formula)};},
 // Daily / weekly / monthly backtests read the whole saved daily history (decades for US symbols) instead of the bars
 // loaded on screen; from/to (YYYY-MM-DD) narrow the period. Intraday intervals, or source:'chart', use the chart's bars.
 async run_backtest({symbol,interval,pane,entry,exit,from,to,source,...opt}){
  const errs=[...validate(entry,'bool'),...(exit?validate(exit,'bool'):[])];if(errs.length)return {valid:false,errors:errs};
  const want=String(interval||'').replace(/^1w$/,'1W').replace(/^1mo$/,'1M'),dailyWanted=['1d','1W','1M'].includes(want);
  let bars=null,dataNote='',sym=null,iv=null;
  if(source!=='chart'&&(dailyWanted||!interval&&!symbol&&['1d','1W','1M'].includes(target(pane).interval()))){
   sym=String(symbol?(lookupSymbol(String(symbol).toUpperCase())?.symbol||searchUniverse(String(symbol),1)[0]?.symbol||String(symbol).toUpperCase()):target(pane).symbol());iv=dailyWanted?want:target(pane).interval();
   const stored=await call('getCachedHistory',{symbol:sym,interval:'1d',limit:50000,adjusted:true}).catch(()=>null);
   let rows=(stored?.candles||[]).map(c=>candleToBar(c,'1d')).filter(b=>Number.isFinite(b.time)).sort((a,b)=>a.time-b.time);
   const a=from?Date.parse(String(from).slice(0,10)+'T00:00:00Z')/1000:-Infinity,b=to?Date.parse(String(to).slice(0,10)+'T23:59:59Z')/1000:Infinity;rows=rows.filter(x=>x.time>=a&&x.time<=b);
   if(iv!=='1d')rows=aggregateBars(rows,iv,sym);
   if(rows.length>=30){bars=rows.map(x=>({time:x.time,open:x.open,high:x.high,low:x.low,close:x.close,volume:x.volume}));const d=t=>new Date(t*1000).toISOString().slice(0,10);dataNote=l10n('agb.savedNote',{unit:iv==='1d'?l10n("ui.7f076534f066"):iv==='1W'?l10n("ui.4c4659501396"):l10n("ui.4670096530ea"),n:bars.length,from:d(bars[0].time),to:d(bars.at(-1).time)});}
  }
  if(!bars){if(symbol)await tools.open_chart({symbol,interval,pane});const w=target(pane);sym=w.symbol();iv=w.interval();bars=w.series.getData().map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume}));
   dataNote=l10n('agb.chartNote',{n:bars.length})+(['1d','1W','1M'].includes(iv)?l10n('agb.dailyShort'):l10n('agb.intraNote'));}
  const r=backtest(bars,{entry,exit,...opt}),step=Math.max(1,Math.ceil(r.equity.length/100));
  return {valid:true,symbol:sym,interval:iv,dataNote,...r,trades:r.trades.slice(-40),tradesShown:Math.min(40,r.trades.length),equity:r.equity.filter((_,i)=>i%step===0||i===r.equity.length-1)};
 },
 // 자리 판정: score / grade / state / volume profile / trend template are computed here from the chart's bars, never by the AI.
 async get_setup({pane,preset,weights}){const w=target(pane),bars=w.series.getData();if(preset&&!SETUP_PRESETS[preset])throw Error(l10n('agb.presetOne',{list:Object.keys(SETUP_PRESETS).join(', ')}));const cfg=loadSetupConfig(),p=preset||cfg.preset,base=setupOptions(cfg,p),r=evaluateSetup(bars,{...base,weights:{...setupWeights(cfg,p),...(weights||{})}});return {symbol:w.symbol(),interval:w.interval(),presets:Object.fromEntries(Object.entries(SETUP_PRESETS).map(([k,v])=>[k,v.name])),dataNote:l10n('agb.chartNote',{n:bars.length}),...r};},
 // Custom 자리 판정 score items: a Penny-formula condition, scored by the share of the last N bars that satisfy it. Weight 0 unless given.
 async add_setup_item({name,formula,lookback=1,weight=0}){
  const errs=validate(formula,'bool');if(errs.length)return {valid:false,errors:errs};
  const nm=String(name||'').trim().slice(0,24);if(!nm)throw Error(l10n('agb.needItemName'));
  const cfg=loadSetupConfig();if((cfg.extras||[]).length>=8)throw Error(l10n('agb.max8'));if(cfg.extras.some(x=>x.name===nm))throw Error(l10n('agb.dupItem'));
  const k=Math.max(1,Math.min(20,Math.round(Number(lookback))||1)),id=newExtraId(cfg);cfg.extras.push({id,name:nm,lookback:k,formula});
  if(weight>0){const w=setupWeights(cfg,cfg.preset),room=100-Object.values(w).reduce((a,b)=>a+b,0);if(weight>room)throw Error(l10n('agb.budget',{room}));cfg.weights[cfg.preset]={...w,[id]:Math.round(weight)};}
  saveSetupConfig(cfg);return {valid:true,id,name:nm,lookback:k,weight:Math.round(weight)||0,described:describe(formula),note:weight>0?'':l10n('agb.weight0')};
 },
 async remove_setup_item({id}){const cfg=loadSetupConfig(),n=cfg.extras.length;cfg.extras=cfg.extras.filter(x=>x.id!==id);if(cfg.extras.length===n)throw Error(l10n('agb.noCustom'));saveSetupConfig(cfg);return {removed:id};},
 // sub tabs / extensions: the LLM reads the spec, produces one JSON, the app validates it into the inbox, the user confirms the install
 async get_extension_spec(){const r=await window.tossDesk.extensionsSpec();if(!r.ok)throw Error(r.error.message);return r.data;},
 async get_script_spec(){const {PNIX_SPEC}=await import('./script-ui.mjs');return {text:PNIX_SPEC};},

 async add_script_indicator({name,code,lang,addToChart=true}){const {storeScript}=await import('./script-ui.mjs');let r;try{r=await storeScript({name,code,lang});}catch(e){return {valid:false,error:e.message};}let added=null;if(addToChart!==false){try{added=await window.agentBridge.run('add_indicator',{indicatorId:r.indicatorId});}catch(e){added={error:e.message};}}return {valid:true,name:r.item.name,indicatorId:r.indicatorId,plots:r.info.plots,placement:r.info.placement,added};},
 async get_module_spec(){const r=await window.tossDesk.modulesSpec();if(!r.ok)throw Error(r.error.message);return r.data;},
 async propose_module({module}){const r=await window.tossDesk.modulesPropose({module});if(!r.ok)throw Error(r.error.message);if(!r.data.valid)return r.data;await window.pennyModules?.refresh();window.pennyModules?.notify();return {...r.data,next:l10n('agb.queued')};},
 async list_modules(){const r=await window.tossDesk.modulesList();if(!r.ok)throw Error(r.error.message);return r.data;},
 async propose_extension({extension}){const r=await window.tossDesk.extensionsPropose({extension});if(!r.ok)throw Error(r.error.message);if(!r.data.valid)return r.data;const ext=typeof extension==='string'?JSON.parse(extension):extension,ui=window.extensionsUI;
  if(ui?.autoOn()&&ui.panelOnly(ext)){await ui.installByName(r.data.name);return {...r.data,installed:true,next:l10n('agb.autoInstalled')};}
  return {...r.data,installed:false,next:l10n('agb.pending')};},
 async get_ui_targets(){return listUiTargets();},
 async open_ui({target:ui}){return openUi(ui);},
 async highlight_ui({target:ui,message,seconds}){return highlightUi(ui,message,seconds);},
 async set_interval({interval,pane}){if(!INTERVALS.includes(interval))throw Error(l10n('agb.badInterval')+interval);const w=target(pane);isolated(pane,{interval:false},()=>w.setInterval(interval==='1w'?'1W':interval));await sleep(600);window.desktopUI.save();return {pane:pane||window.grid.active().id,symbol:w.symbol(),interval:w.interval(),intervalLinkDisabled:!!pane};},
 async set_layout({preset}){if(!['1x1','1x2','2x1','1x3','3x1','2x2','2x3','3x2','3x3'].includes(preset))throw Error(l10n('agb.layouts'));window.grid.setPreset(preset);return {layout:window.grid.layout().preset,charts:window.grid.cells().length};},
 async get_candles({symbol,interval,count=300,pane}){
  count=Math.max(1,Math.min(2000,Number(count)||300));const w=target(pane);
  if(!symbol||resolveSymbol(symbol).symbol===w.symbol()){const bars=w.series.getData();return {symbol:w.symbol(),interval:w.interval(),source:'chart',provider:mode(),count:Math.min(count,bars.length),bars:bars.slice(-count).map(bar)};}
  const s=resolveSymbol(symbol).symbol,iv=interval==='1d'?'1d':'1m',p=mode();
  if(!STOCK_MODES.includes(p))throw Error(l10n('agb.noStored'));
  const data=await call(p==='toss'?'getCachedHistory':'getBrokerHistory',{symbol:s,interval:iv,limit:count,count,adjusted:true,background:true,provider:p});
  const bars=(data.candles||[]).slice(-count).map(c=>({t:Math.floor(Date.parse(c.timestamp)/1000),o:+c.openPrice,h:+c.highPrice,l:+c.lowPrice,c:+c.closePrice,v:+c.volume}));
  return {symbol:s,interval:iv,source:data.source||'store',provider:p,count:bars.length,bars};
 },
 async get_quotes({symbols}){
  const list=[...new Set((symbols||[]).map(s=>resolveSymbol(s).symbol))].slice(0,50);if(!list.length)throw Error(l10n("ui.fcaf65095f69"));
  let live=[];if(mode()==='toss')try{live=await call('getQuotes',{symbols:list.filter(s=>!s.startsWith('KRW-')&&!s.endsWith('USDT'))});}catch{}
  const coins=list.filter(s=>s.startsWith('KRW-')||s.endsWith('USDT'));if(coins.length){const r=await window.tossDesk.cryptoQuotes({symbols:coins});if(!r.ok)throw Error(r.error.message);live.push(...r.data);}
  return list.map(symbol=>{const q=window.desk?.quoteFor?.(symbol)||{},l=live.find(x=>x.symbol===symbol),price=l?Number(l.lastPrice):q.price,prev=l?.previousClose??q.previousClose;
   return {symbol,name:lookupSymbol(symbol)?.name||'',price:Number.isFinite(price)?price:null,previousClose:Number.isFinite(prev)?prev:null,changePercent:Number.isFinite(price)&&prev>0?(price-prev)/prev*100:null,time:l?.timestamp||q.time||null};});
 },
 // Results for the symbol search box / floating AI: only symbols the app knows (or plain tickers/codes) are shown.
 async show_symbols({title,symbols}){if(!Array.isArray(symbols)||!symbols.length)throw Error(l10n('agb.needSymbols'));const items=[];for(const x of symbols.slice(0,30)){const code=String(x?.symbol||x||'').trim().toUpperCase();if(!/^[0-9A-Z.-]{1,20}$/.test(code))continue;const e=lookupSymbol(code)||searchUniverse(code,1).find(s=>s.symbol===code);items.push({symbol:e?.symbol||code,name:e?.name||code,exchange:e?.exchange||(/^\d/.test(code)?'KRX':'US'),market:e?.market,reason:String(x?.reason||'').slice(0,60)});}
  if(!items.length)throw Error(l10n('agb.noShow'));window.dispatchEvent(new CustomEvent('ai:symbols',{detail:{title:String(title||l10n('agb.aiFound')).slice(0,80),items}}));return {shown:items.length};},
 async run_screener({title,formula,scope,symbols,interval='1d',limit}){const errs=validate(formula,'bool');if(errs.length)return {valid:false,errors:errs};
  const preset={screenName:String(title||l10n("ui.02d509e772e9")).slice(0,40),formulaText:JSON.stringify(formula),scope:scope||'watch',interval:['1d','1h','15m'].includes(interval)?interval:'1d',...(Array.isArray(symbols)&&symbols.length?{scope:'custom',customSymbols:symbols.slice(0,300).join(',')}:{}),...(limit?{limit:String(Math.min(2000,Number(limit)||100))}:{})};
  const r=await window.tossDesk.openScreener(preset);if(!r.ok)throw Error(r.error.message);window.dispatchEvent(new CustomEvent('ai:screener',{detail:{title:preset.screenName,described:describe(formula)}}));return {opened:true,running:true,described:describe(formula)};},
 async search_symbols({query,limit=20}){return searchUniverse(query,Math.max(1,Math.min(50,Number(limit)||20))).map(s=>({symbol:s.symbol,name:s.name,market:s.market,exchange:s.exchange}));},
 async watchlist_get(){const w=window.desk.getWatch();return {groups:w.names,items:w.items.map(i=>({symbol:i.symbol,name:i.name,color:i.color,quote:window.desk.quoteFor?.(i.symbol)||null}))};},
 // 3.2.7 bug fix: ES1! resolved to the macro id ES, and addWatch('ES') then saved the Eversource stock, because a bare id that is
 // also a stock ticker (ES, BTC) means the stock there. A macro hit is now passed on with the typed ticker, so addWatch finds the same item.
 // The list keeps one entry per id, so an existing stock with that id is reported instead of being taken for the macro item.
 async watchlist_add({symbol,color,label}){const r=resolveSymbol(symbol),s=r.symbol,macro=r.market==='MACRO';
 if(macro&&window.desk.hasWatch(s)){const item=(await window.tossDesk.getWatchlist())?.data?.items?.find(i=>i.symbol===s);if(item&&item.market!=='MACRO')return {added:false,inList:false,conflict:s+' is already in the bookmarks as the stock '+(item.name||s)+'. Remove it first to add '+r.name+'.'};}
 if(!window.desk.hasWatch(s))await window.desk.addWatch(macro?symbol:s,{interactive:false,label,color});if(color)await window.desk.setWatchColor(s,color);return {added:s,inList:window.desk.hasWatch(s)};},
 async watchlist_remove({symbol}){const s=resolveSymbol(symbol).symbol;return {removed:await window.desk.removeWatch(s),symbol:s};},
 async new_tab({symbol}={}){await window.desktopUI.newTab();if(symbol)return tools.open_chart({symbol});return {tabs:window.desktopUI.getState().tabs.length};},
};
Object.assign(tools,aiEditTools);
window.agentBridge={async run(name,args){const fn=tools[name];if(!fn)throw Error(l10n('agb.unknownTool')+name);await window.ready;return fn(args||{});},chartContext};
