import {t as l10n} from "./i18n.mjs";
import {evaluate,validate} from './formula.mjs';
import {registerIndicator} from './vendor/openalgo-charts.mjs';
import {lookupSymbol} from './universe.mjs';
import {BacktestMarkers} from './backtest-markers.mjs';
import {initBacktestPanel} from './backtest-panel.mjs';
const STUDIES='desktop.backtest.studies';
function registerLines(lines){const ids=[];for(const pane of ['price','pane']){const list=lines.filter(l=>l.pane===pane);if(!list.length)continue;const id='backtest-'+pane+'-'+Array.from(JSON.stringify(list)).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))|0,0).toString().replace('-','n');registerIndicator({id,name:l10n("ui.f2e07500e035")+list.map(l=>l.name).join(' / '),category:'Backtest',placement:pane==='price'?'onchart':'pane',inputs:[],plots:list.map((l,i)=>({key:'p'+i,type:'line',title:l.name,colorKey:null,style:{color:l.color,lineWidth:2}})),calc:bars=>Object.fromEntries(list.map((l,i)=>['p'+i,evaluate(l.node,bars,'value').map(v=>Number.isFinite(v)?v:null)]))});ids.push(id);}return ids;}
try{for(const lines of JSON.parse(localStorage.getItem(STUDIES)||'[]'))registerLines(lines);}catch{}

const MARKERS='desktop.backtest.markers.v1',LAYER_OPTIONS='desktop.backtest.layer-options.v1';
const stamp=w=>{const b=w.series.getData();return JSON.stringify([b.length,b[0]?.time,b.at(-1)?.time,b.at(-1)?.close]);};
const key=(workspace,pane,symbol,interval)=>[workspace,pane,symbol,interval].join(':');
export function initAnalysisTools(){
 if(window.desktopWindow?.panelOnly)return;
 let saved={};try{saved=JSON.parse(localStorage.getItem(MARKERS)||'{}');}catch{}
 let layerOptions={};try{layerOptions=JSON.parse(localStorage.getItem(LAYER_OPTIONS)||'{}');}catch{}
 const layers=new Map();
 function persistLayers(){localStorage.setItem(MARKERS,JSON.stringify(saved));localStorage.setItem(LAYER_OPTIONS,JSON.stringify(layerOptions));window.drawLayers?.refresh();}
 function syncMarkers(){const current=new Set();for(const c of window.grid?.cells()||[]){const chart=c.widget.chart,k=key(window.desktopUI?.activeId,c.id,c.widget.symbol(),c.widget.interval()),markers=saved[k]||[],visible=layerOptions[k]?.visible!==false,signature=JSON.stringify([k,visible,markers]);current.add(chart);let old=layers.get(chart);if(old?.signature===signature)continue;if(old)chart.removePrimitive(old.primitive);const primitive=new BacktestMarkers(markers,visible);chart.addPrimitive(primitive,{anchor:'primary-pane'});layers.set(chart,{primitive,signature,key:k});}for(const [chart,l]of layers)if(!current.has(chart)){try{chart.removePrimitive(l.primitive);}catch{}layers.delete(chart);}}
 setInterval(syncMarkers,400);
 function layerState(request={}){if(request.workspace&&request.workspace!==window.desktopUI?.activeId)return null;const c=request.pane?window.grid?.cells().find(c=>c.id===request.pane):window.grid?.active();if(!c||(request.symbol&&c.widget.symbol()!==request.symbol)||(request.interval&&c.widget.interval()!==request.interval))return null;const k=key(window.desktopUI?.activeId,c.id,c.widget.symbol(),c.widget.interval());if(!Object.hasOwn(saved,k))return null;return {id:'backtest-layer:'+k,key:k,type:'backtest-layer',name:l10n("ui.4345770e7c9a"),count:saved[k].length,visible:layerOptions[k]?.visible!==false};}
 window.backtestUI={layerState,layerAction:({key:k,action})=>{if(!['toggle','remove'].includes(action)||!window.grid.cells().some(c=>key(window.desktopUI.activeId,c.id,c.widget.symbol(),c.widget.interval())===k)||!Object.hasOwn(saved,k))throw Error(l10n("ui.458e8aeee3fb"));if(action==='remove'){delete saved[k];delete layerOptions[k];}else layerOptions[k]={visible:layerOptions[k]?.visible===false};persistLayers();syncMarkers();window.desktopUI.save();return true;},snapshot:async request=>{
  let c=request?.pane?window.grid.cells().find(c=>c.id===request.pane):window.grid.active();if(!c)throw Error(l10n("ui.5b29ca538fef"));
  if(request?.pane)window.grid.setActive(c.id);
  if(request?.symbol||request?.interval)throw Error(l10n("ui.e968e259d4e3"));
  const w=c.widget;const end=Date.now()+10000;while(w.dataController?.getState().status==='loading'&&Date.now()<end)await new Promise(r=>setTimeout(r,100));if(w.dataController?.getState().status==='loading')throw Error(l10n("ui.1a89a6f66ddd"));if(w.dataController?.getState().status==='error')throw Error(l10n("ui.744457f50592"));const symbol=w.symbol(),interval=w.interval(),sample=document.querySelector('#mode').value==='sample';
  return {workspace:window.desktopUI?.activeId,pane:c.id,symbol,name:lookupSymbol(symbol)?.name||symbol,exchange:w.exchange(),interval,sample,dataStamp:stamp(w),charts:window.grid.cells().map(c=>({pane:c.id,symbol:c.widget.symbol(),name:lookupSymbol(c.widget.symbol())?.name||c.widget.symbol(),interval:c.widget.interval()})),bars:w.series.getData().map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume}))};
 },apply:async p=>{
  const c=window.grid.cells().find(c=>c.id===p.pane);if(!c||window.desktopUI.activeId!==p.workspace||c.widget.symbol()!==p.symbol||c.widget.interval()!==p.interval||stamp(c.widget)!==p.dataStamp)throw Error(l10n("ui.afd7581593f9"));
  if(!Array.isArray(p.trades)||p.trades.length>5000)throw Error(l10n("ui.726846b01ee7"));
  const lines=p.lines||[];if(lines.length>30||lines.some(l=>validate(l.node,'value').length))throw Error(l10n("ui.9f4dd8b7751a"));
  const markers=[];for(const t of [...p.trades,...(p.openTrade?[p.openTrade]:[])])for(const [time,price,buy]of [[t.entryTime,t.entryPrice,true],[t.exitTime,t.exitPrice,false]])if(Number.isFinite(time)&&Number.isFinite(price))markers.push({time,price,buy});
  const w=c.widget;for(const d of w.draw.drawings().filter(d=>d.props?.source==='backtest'))w.draw.remove(d.id);
  const ids=registerLines(lines);let studies=JSON.parse(localStorage.getItem(STUDIES)||'[]');if(!studies.some(l=>JSON.stringify(l)===JSON.stringify(lines)))studies.push(lines);localStorage.setItem(STUDIES,JSON.stringify(studies.slice(-40)));
  for(const study of w.chart.indicators().filter(i=>i.indicatorId.startsWith('backtest-')))w.chart.removeIndicator(study.id);
  for(const indicatorId of ids)await window.agentBridge.run('add_indicator',{pane:c.id,indicatorId});
  const k=key(p.workspace,p.pane,p.symbol,p.interval);delete saved[k];saved[k]=markers;saved=Object.fromEntries(Object.entries(saved).slice(-24));layerOptions=Object.fromEntries(Object.entries(layerOptions).filter(([k])=>Object.hasOwn(saved,k)));persistLayers();syncMarkers();window.desktopUI.save();return {markers:markers.length,indicators:ids.length};
 },markers:()=>[...layers.values()].map(l=>({key:l.key,count:l.primitive.markers.length,visible:l.primitive.visible,positions:l.primitive.positions}))};
 initBacktestPanel();

}
