import {t as l10n} from './i18n.mjs';
import {getIndicator} from './vendor/openalgo-charts.mjs';
import './ma-bundle.mjs';

// 3.2.42: alarms on the moving average indicators (SMA, EMA ..., 이동평균 묶음, MA Ribbon / Cross / Channel), like the one-click
// alarms of a trend line: per line off / cross up / cross down / both, in the settings window's 알람 tab
// (indicator-settings-sections.mjs shows the group as its own tab).
// The engine's study alert compares a line with a fixed price, so "the close crossed SMA 50" is watched here: every few seconds
// the last bar's close and the line are compared with the bar before, and a cross alarms once per bar through the app's
// alert path (desktop notification, Discord, phones). The settings (__al_<plot>) are saved with the indicator; calc ignores them.
// 3.2.43: Bollinger Bands get the same alarm per band (윗밴드 / 중심선 / 아랫밴드), like the phone's band alerts (Android 2.8.39).
const IDS=['sma','ema','wma','smma','hma','dema','tema','vwma','alma','lsma','zlema','kama','mcginley-dynamic','t3','vidya',
 'ma-bundle','ma-ribbon','ma-cross','ma-channel','bollinger'];
const lines=def=>def.plots.filter(p=>!(def.id==='ma-cross'&&p.key==='cross'));
export const maAlertGroup=()=>l10n('maAlert.group');
// the engine's own moving averages are registered after this module loads: the inputs are added on the first check that finds them
function install(){
 for(const id of IDS){
 let def;try{def=getIndicator(id);}catch{def=null;}
 if(!def||def.__maAlerts)continue;def.__maAlerts=true;def.hasAlerts=true;
 const options=['off','up','down','both'].map(value=>({label:l10n('maAlert.'+value),value})),group=maAlertGroup(),one=lines(def).length===1;
 // 3.2.55: one switch for all of this indicator's alarms, also the bell in its legend row (the line choices are kept while it is off)
 def.inputs.push({key:'__al_on',type:'boolean',default:true,group,label:l10n('maAlert.enabled')});
 for(const p of lines(def))def.inputs.push({key:'__al_'+p.key,type:'select',default:'off',options,group,
  label:one?l10n('maAlert.close',{name:def.name}):id==='ma-bundle'?l10n('maAlert.line',{n:p.key.slice(2)}):id==='bollinger'?l10n('maAlert.bb.'+p.key):p.title});
 }
}
install();
const ID_SET=new Set(IDS);
// the line's name in the alarm text, with its current length: "SMA 50", "EMA 10", "MA #2 (EMA 20)"
function lineName(study,key,s){
 const def=getIndicator(study.indicatorId);
 if(study.indicatorId==='ma-bundle'){const n=key.slice(2);return `${s['type'+n]??'MA'} ${s['length'+n]??''}`.trim();}
 if(study.indicatorId==='ma-ribbon'){const n=key.slice(2);return `${s['ma'+n+'Type']??'MA'} ${s['ma'+n+'Length']??''}`.trim();}
 if(study.indicatorId==='ma-cross')return `MA ${s[key+'Length']??''}`.trim();
 if(study.indicatorId==='bollinger')return `${l10n('maAlert.bb.'+key)} (BB ${s.length??20}, ${s.stdDev??2})`;
 if(study.indicatorId==='ma-channel')return `${def.plots.find(p=>p.key===key)?.title??key} ${s[key+'Length']??''}`.trim();
 return `${def.name} ${s.length??''}`.trim();
}
const lineKeys=s=>Object.keys(s).filter(k=>k.startsWith('__al_')&&k!=='__al_on'&&s[k]&&s[k]!=='off');
// 3.2.55: the legend bell. Every indicator with an alarm gets one: the moving averages / bands here (their 알람 tab), and any
// indicator with a study alert made from its line (right-click > study alert, kept in the chart's alert list).
// 'on' rings, 'off' has alarms that are all switched off, 'none' can take an alarm but has none chosen yet, 'na' has no alarm
const studyAlerts=(w,study)=>{try{return (w.alerts?.list?.()||[]).filter(a=>a?.source?.kind==='indicator'&&a.source.instanceId===study.id);}catch{return [];}};
export function alertState(w,study){
 const s=study.settings(),ma=ID_SET.has(study.indicatorId)&&lineKeys(s).length>0,list=studyAlerts(w,study);
 if(!ma&&!list.length)return ID_SET.has(study.indicatorId)?'none':'na';
 return ma&&s.__al_on!==false||list.some(a=>a.state!=='disabled')?'on':'off';
}
// the bell is drawn crossed out unless something really rings
export function paintBells(w){for(const study of w?.chart?.indicators?.()||[]){const st=alertState(w,study);w.chart.setIndicatorLegendAlert?.(study.id,st!=='na',st==='on');}}
// a bell click switches all of the indicator's alarms on or off together (the chosen lines and alert settings are kept);
// a moving average with no line chosen yet opens its settings window instead
export function toggleAlert(w,study,openSettings){
 const st=alertState(w,study);if(st==='na')return false;if(st==='none'){openSettings?.();return true;}
 const on=st!=='on';
 if(ID_SET.has(study.indicatorId)&&lineKeys(study.settings()).length)study.setSettings({__al_on:on});
 for(const a of studyAlerts(w,study)){try{on?w.alerts.enable(a.id):w.alerts.disable(a.id);}catch{/* alert removed meanwhile */}}
 paintBells(w);try{window.desktopUI?.save?.();}catch{}
 return true;
}
const seen=new Map();   // cell|study|line -> bar time already alarmed (or found already crossed when first seen)
function check(){
 install();
 for(const cell of window.grid?.cells?.()||[]){
  const w=cell.widget;if(!w||w.isDestroyed)continue;
  paintBells(w);
  const bars=w.chart?.primaryBars?.()||[];if(bars.length<2)continue;
  const last=bars.at(-1),before=bars.at(-2);
  for(const study of w.chart.indicators()){
   if(!ID_SET.has(study.indicatorId))continue;
   const s=study.settings(),keys=lineKeys(s);if(!keys.length||s.__al_on===false)continue;
   const values=study.values?.()||{};
   for(const k of keys){
    const plot=k.slice(5),line=values[plot];if(!line||line.length!==bars.length)continue;
    const a=line.at(-1),b=line.at(-2);if(!Number.isFinite(a)||!Number.isFinite(b))continue;
    const up=last.close>a&&before.close<=b,down=last.close<a&&before.close>=b,want=s[k];
    const hit=up&&(want==='up'||want==='both')?'up':down&&(want==='down'||want==='both')?'down':null;
    const key=cell.id+'|'+study.id+'|'+plot,prev=seen.get(key);
    if(prev===undefined){seen.set(key,hit?last.time:null);continue;}   // a cross already on screen when the alarm is switched on does not ring
    if(!hit||prev===last.time)continue;
    seen.set(key,last.time);
    const symbol=w.symbol?.()||'',text=l10n('maAlert.'+(hit==='up'?'crossUp':'crossDown'),{name:lineName(study,plot,s)});
    const payload={provider:'ma-alert',paneId:cell.id,symbol,interval:w.interval?.(),alertId:'ma:'+study.id+':'+plot,time:last.time,price:last.close,
     title:symbol+' · '+text,message:l10n('maAlert.message',{symbol,text,price:Number(last.close).toLocaleString('ko-KR')}),fingerprint:JSON.stringify([study.id,plot,hit])};
    // test mode (set from DevTools): record instead of notifying, so a check never reaches the desktop, Discord or the phones
    if(window.__maAlertDryRun===true){(window.__maAlertLog??=[]).push(payload);continue;}
    void window.tossDesk?.notifyAlert?.(payload)?.catch?.(()=>{});
   }
  }
 }
}
setInterval(()=>{try{check();}catch{/* a chart closing mid-check */}},4000);setTimeout(()=>{try{check();}catch{}},1200);
