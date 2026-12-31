// Web version of the PC app's chart-replay.mjs (build.cjs stops when the PC file changes). Differences: Space and the arrow keys work
// (the page's own shortcuts took Space first), a slider to jump, more speeds, a random start, play again after the end, one row where it fits.
// 3.3.2: bar replay for the selected chart. The engine already has the replay itself (ReplayController: cut the series at a bar,
// step, play, grow a bar from finer bars) and the widget already locks orders, holds autosave and blocks layouts while it runs.
// This module only adds the button, picking the start bar, the control bar, and the saved finer bars that make a bar grow.
import {t as l10n,language} from './i18n.mjs';
import {ReplayController} from './vendor/openalgo-charts.mjs';
import {candleToBar} from './toss-feed.mjs';
import {inRegularSession,isKorea} from './market-session.mjs';

import {intervalSeconds,subSourceFor,startIndexAt,prepareSubBars,stepMs,formatReplayTime} from './replay-core.mjs';
const SPEEDS=[0.5,1,2,5,10,20],W=language==='en'?{speed:'Speed (1× is about one bar a second)',seek:'Jump to a bar',random:'Random start',next:'Next bar (→)',back:'Previous bar (←)',again:'Play again from the start (Space)'}:{speed:'재생 속도 (1×는 1초에 한 봉)',seek:'원하는 봉으로 이동',random:'무작위로 시작',next:'다음 봉 (→)',back:'이전 봉 (←)',again:'시작 봉부터 다시 재생 (Space)'};
export {SPEEDS,intervalSeconds,subSourceFor,startIndexAt,prepareSubBars,stepMs,formatReplayTime};

async function loadSubBars(symbol,interval,bars,startIndex){const source=subSourceFor(interval),desk=window.tossDesk;if(!source||!desk)return [];const from=bars[startIndex+1]?.time,to=bars.at(-1)?.time;if(!Number.isFinite(from))return [];if(window.pennyWeb)return window.pennyWeb.finerBars(symbol,source,from,to+intervalSeconds(interval));
 const span=(to-from)/(source==='15m'?900:60)+(source==='15m'?120:2000),limit=Math.min(source==='15m'?20000:50000,Math.max(200,Math.ceil(span)));
 try{if(source==='15m'){const r=await desk.getRollup({symbol,interval:'15m',adjusted:true,limit});const rows=r?.ok===false?[]:(r?.data??r??[]);const regular=!isKorea(symbol);
   return (Array.isArray(rows)?rows:[]).filter(x=>!regular||inRegularSession(x[0],symbol)).map(x=>({time:x[0],open:x[1],high:x[2],low:x[3],close:x[4],volume:x[5]}));}
  const r=await desk.getCachedHistory({symbol,interval:'1m',adjusted:true,limit});const rows=r?.ok===false?[]:(r?.data?.candles||r?.candles||[]);return rows.map(c=>candleToBar(c,'1m')).filter(Boolean);}catch{return [];}}

// 3.3.4: on a narrow chart (a phone, a small grid cell) the bar wraps to two rows so 리플레이 종료 is never cut off.
// 3.3.4: the bar stands out (amber frame, larger buttons, 리플레이 badge) and the chart gets an amber frame while replaying;
// ending has its own labelled red button.
const CSS=`.replay-bar{position:absolute;left:50%;bottom:40px;transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:4px;padding:5px 6px;border-radius:10px;width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;flex-wrap:wrap;justify-content:center;row-gap:4px;background:#1d1a12;color:#f3f4f6;border:2px solid #f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.18),0 8px 24px rgba(0,0,0,.55);font-size:13px;font-weight:600;white-space:nowrap;user-select:none}
.replay-bar>*{flex:none}.replay-bar .replay-badge{display:inline-flex;align-items:center;gap:6px;padding:0 8px;height:28px;border-radius:6px;background:#f59e0b;color:#1a1306;font-weight:700}
.replay-bar .replay-badge::before{content:'';width:8px;height:8px;border-radius:50%;background:#dc2626;animation:replayDot 1.4s ease-in-out infinite}
@keyframes replayDot{50%{opacity:.25}}
.replay-bar button{all:unset;cursor:pointer;min-width:28px;height:28px;padding:0 5px;border-radius:6px;text-align:center;line-height:28px;font-size:14px}
.replay-bar .replay-stop{background:#dc2626;color:#fff;font-size:12px;font-weight:700;padding:0 10px;margin-left:2px}.replay-bar .replay-stop:hover{background:#b91c1c}
.replay-active::after,.oac-grid__cell.replay-active::after{content:''!important;position:absolute!important;inset:0!important;display:block!important;border:2px solid #f59e0b!important;border-radius:2px;pointer-events:none!important;z-index:41!important;opacity:1!important}
.replay-bar button:not(.replay-stop):hover{background:rgba(245,158,11,.22)}.replay-bar button:disabled{opacity:.4;cursor:default}
.replay-bar .replay-time{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;padding:0 4px;font-variant-numeric:tabular-nums;color:#fde68a}.replay-bar .replay-note{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;opacity:.75;padding:0 4px;font-weight:500;font-size:12px}
.replay-bar .replay-seek{flex:1 1 120px;min-width:90px;max-width:220px;height:28px;margin:0 4px;accent-color:#f59e0b;cursor:pointer}
.replay-bar .replay-speed{height:28px;padding:0 4px;border:1px solid #6b5a2c;border-radius:6px;background:#1d1a12;color:#f3f4f6;font:inherit;cursor:pointer}
.replay-bar button:focus-visible,.replay-bar .replay-speed:focus-visible,.replay-bar .replay-seek:focus-visible{outline:2px solid #fde68a;outline-offset:1px}
.replay-hint button{margin-left:10px;padding:4px 10px;border:0;border-radius:5px;background:#fff;color:#1d4ed8;font:600 12px/1.3 inherit;cursor:pointer;pointer-events:auto}
.replay-hint{position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:40;padding:6px 12px;border-radius:7px;background:var(--accent,#3b82f6);color:#fff;font-size:12px;pointer-events:none;white-space:nowrap}
.replay-picking .oac-stage,.replay-picking canvas{cursor:crosshair!important}
#fixedReplay.selected{color:var(--accent,#3b82f6)}`;
const PLAY='▶',PAUSE='❚❚';

export function initChartReplay(){
 if(window.chartReplay)return window.chartReplay;
 const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
 let subsCount=0,mode='idle',cell=null,widget=null,ctrl=null,bar=null,hint=null,offs=[],gate=null,speedIndex=1,startAt=0,ended=false,listeners=new Set();
 const notify=()=>{for(const f of listeners)try{f(mode);}catch{}};
 const active=()=>{const c=window.grid?.active?.();return c?.widget?.series?c:null;};
 const clear=()=>{for(const f of offs)try{f?.();}catch{}offs=[];hint?.remove();hint=null;bar?.remove();bar=null;cell?.element?.classList.remove('replay-picking','replay-active');window.removeEventListener('keydown',onKey,true);};
 // only the replay may write the main series while it runs: a live tick or a history refresh would put today's bars back
 const lockSeries=series=>{const own={setData:Object.hasOwn(series,'setData'),update:Object.hasOwn(series,'update')},setData=series.setData,update=series.update;let open=0;
  series.setData=function(...a){return open?setData.apply(this,a):this;};series.update=function(...a){return open?update.apply(this,a):this;};
  return {run(fn){open++;try{return fn();}finally{open--;}},release(){if(own.setData)series.setData=setData;else delete series.setData;if(own.update)series.update=update;else delete series.update;}};};
 const say=(text)=>{const n=bar?.querySelector('.replay-note');if(n)n.textContent=text||'';};
 // 3.3.4: keep the replay bar on screen. The cut chart kept whatever view it had, and on a long real chart that could be
 // an empty stretch past the last bar (no candles, no time labels). Moves the view only when the bar is outside it.
 const follow=i=>{try{const c=widget?.chart,r=c?.getVisibleLogicalRange?.();if(!r||!Number.isFinite(i))return;const width=Math.max(20,r.to-r.from);if(i>=r.from+1&&i<=r.to-1)return;const right=Math.max(2,Math.round(width*0.15));c.setVisibleLogicalRange({from:i+right-width,to:i+right});}catch{}};
 const paint=()=>{if(!bar||!ctrl)return;const s=ctrl.state(),q=x=>bar.querySelector(x);follow(s.index);q('.replay-play').textContent=s.playing?PAUSE:PLAY;const label=ended?W.again:l10n(s.playing?'replay.pause':'replay.play');q('.replay-play').title=label;q('.replay-play').setAttribute('aria-label',label);const seek=q('.replay-seek');seek.max=String(Math.max(0,s.total-1));seek.value=String(s.index);seek.setAttribute('aria-valuetext',formatReplayTime(s.bar?.time,widget.interval()));
  q('.replay-time').textContent=formatReplayTime(s.bar?.time,widget.interval())+(s.subSteps>1&&s.subIndex<s.subSteps-1?` · ${s.subIndex+1}/${s.subSteps}`:'');q('.replay-speed').value=String(speedIndex);
  q('.replay-back').disabled=s.index<=0&&s.subIndex===0;q('.replay-next').disabled=ended;};
 function stop(){if(mode==='idle')return;try{gate?.run(()=>ctrl?.stop());}catch{}gate?.release();gate=null;const w=widget;ctrl=null;clear();mode='idle';cell=null;widget=null;ended=false;
  // bars that arrived while the replay ran were held back: read the chart again
  try{w?.dataController?.refresh?.();}catch{}notify();}
 function onKey(e){if(e.key==='Escape'&&mode==='picking'){e.preventDefault();e.stopImmediatePropagation();stop();return;}if(mode!=='playing'||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target?.closest?.('input:not(.replay-seek),textarea,select,[contenteditable]'))return;
  const act=e.key===' '?togglePlay:e.key==='ArrowRight'?nextBar:e.key==='ArrowLeft'?prevBar:null;if(!act)return;e.preventDefault();e.stopImmediatePropagation();if(act!==togglePlay||!e.repeat)act();}
 const run=fn=>{try{return gate.run(fn);}catch(err){say(err?.message||String(err));}};
 function togglePlay(){if(!ctrl)return;const s=ctrl.state();if(s.playing)run(()=>ctrl.pause());else{if(ended){ended=false;say('');run(()=>ctrl.seek(startAt));}run(()=>ctrl.play({speed:SPEEDS[speedIndex]}));}paint();}
 function nextBar(){if(!ctrl||ended)return;const s=ctrl.state();run(()=>s.subSteps>1&&s.subIndex<s.subSteps-1?ctrl.seek(s.index):ctrl.seek(s.index+1));paint();}
 function prevBar(){if(!ctrl)return;const s=ctrl.state();ended=false;say('');run(()=>ctrl.pause());run(()=>ctrl.seek(Math.max(0,s.index-1)));paint();}
 function seekTo(i){if(!ctrl)return;ended=false;say('');run(()=>ctrl.pause());run(()=>ctrl.seek(i));paint();}
 function setSpeed(i){speedIndex=i;if(ctrl?.state().playing)run(()=>ctrl.play({speed:SPEEDS[speedIndex]}));paint();}
 const cycleSpeed=()=>setSpeed((speedIndex+1)%SPEEDS.length);
 function makeBar(){const b=document.createElement('div');b.className='replay-bar';b.setAttribute('role','toolbar');b.setAttribute('aria-label',l10n('replay.title'));
  const btn=(cls,text,title,fn)=>{const x=document.createElement('button');x.type='button';x.className=cls;x.textContent=text;x.title=title;x.setAttribute('aria-label',title);x.onclick=e=>{e.stopPropagation();fn();};return x;};
  const time=document.createElement('span'),note=document.createElement('span');time.className='replay-time';note.className='replay-note';
  const speed=document.createElement('select'),seek=document.createElement('input');speed.className='replay-speed';speed.title=W.speed;speed.setAttribute('aria-label',W.speed);SPEEDS.forEach((v,i)=>speed.add(new Option(v+'×',String(i))));speed.onchange=()=>{setSpeed(Number(speed.value));speed.blur();};
  seek.type='range';seek.min='0';seek.step='1';seek.className='replay-seek';seek.title=W.seek;seek.setAttribute('aria-label',W.seek);seek.oninput=()=>seekTo(Number(seek.value));
  const badge=document.createElement('span');badge.className='replay-badge';badge.textContent=l10n('replay.title');
  b.append(badge,btn('replay-back','⏮',W.back,prevBar),btn('replay-play',PLAY,l10n('replay.play'),togglePlay),btn('replay-next','⏭',W.next,nextBar),speed,seek,time,note,btn('replay-pick','⌖',l10n('replay.pickAgain'),pickAgain),btn('replay-stop','■ '+l10n('replay.end'),l10n('replay.stop'),stop));
  for(const ev of ['pointerdown','mousedown','dblclick','wheel'])b.addEventListener(ev,e=>e.stopPropagation());return b;}
 function host(c){const el=c?.element;if(el&&getComputedStyle(el).position==='static')el.style.position='relative';return el;}
 function pick(c){clear();mode='picking';cell=c;widget=c.widget;ended=false;const el=host(c);hint=document.createElement('div');hint.className='replay-hint';hint.textContent=l10n('replay.pickHint');{const r=document.createElement('button');r.type='button';r.textContent=W.random;for(const ev of ['pointerdown','mousedown'])r.addEventListener(ev,e=>e.stopPropagation());r.onclick=e=>{e.stopPropagation();const list=widget?.series.getData()||[];if(mode==='picking'&&list.length>20)void begin(list[Math.floor(list.length*(0.3+Math.random()*0.5))].time);};hint.append(r);}el?.append(hint);el?.classList.add('replay-picking');window.addEventListener('keydown',onKey,true);
  const off=widget.chart.on('click',e=>{if(mode!=='picking'||!Number.isFinite(e?.time))return;void begin(e.time);});offs.push(off);
  const leave=()=>stop();for(const ev of ['symbol','interval'])try{offs.push(widget.on(ev,leave));}catch{}try{offs.push(widget.chart.on('destroy',leave));}catch{}notify();}
 function pickAgain(){const c=cell;if(!c)return;try{gate?.run(()=>ctrl?.stop());}catch{}gate?.release();gate=null;ctrl=null;pick(c);}
 async function begin(time){const w=widget,c=cell,series=w.series,bars=series.getData(),index=startIndexAt(bars,time);
  if(index<0||index>=bars.length-1){if(hint)hint.textContent=l10n('replay.pickEarlier');return;}
  mode='loading';startAt=index;if(hint)hint.textContent=l10n('replay.loading');const subs=prepareSubBars(bars,await loadSubBars(w.symbol(),w.interval(),bars,index),index);subsCount=subs.length;
  if(mode!=='loading'||widget!==w)return;   // stopped or another chart picked while the finer bars were read
  hint?.remove();hint=null;c.element?.classList.remove('replay-picking');gate=lockSeries(series);
  const scheduler=(fn,ms)=>{const id=setInterval(()=>gate?.run(fn),Math.max(1,ms));return ()=>clearInterval(id);};   // repeating, like the engine's own
  // the engine applies the start bar inside its constructor, so build it with the series open to it
  try{gate.run(()=>{ctrl=new ReplayController(w.chart,{series,startIndex:index,subBars:subs,barMs:stepMs(bars,subs,index),speed:SPEEDS[speedIndex],scheduler,onFrame:()=>paint()});ctrl.seek(index);});}
  catch(err){gate.release();gate=null;ctrl=null;mode='picking';hint=document.createElement('div');hint.className='replay-hint';hint.textContent=err?.message||String(err);host(c)?.append(hint);return;}
  mode='playing';bar=makeBar();host(c)?.append(bar);c.element?.classList.add('replay-active');say(subs.length?'':subSourceFor(w.interval())?l10n('replay.noFiner'):'');
  offs.push(w.chart.on('replay:end',()=>{ended=true;say(l10n('replay.ended'));paint();}));offs.push(w.chart.on('replay:pause',paint),w.chart.on('replay:play',paint));
  // 3.3.4: a refresh or live update outside the replay can still move the view to the full chart's last bars, which the cut
  // chart does not have. Only an empty view is brought back, so looking back through earlier bars is left alone.
  {const id=setInterval(()=>{try{const r=w.chart.getVisibleLogicalRange?.(),i=ctrl?.state().index;if(r&&Number.isFinite(i)&&r.from>i)follow(i);}catch{}},400);offs.push(()=>clearInterval(id));}paint();notify();}
 function toggle(){if(mode!=='idle'){stop();return;}const c=active();if(!c)return;pick(c);}
 const api={toggle,stop,state:()=>({mode,playing:!!ctrl?.state().playing,ended,index:ctrl?.state().index??null,total:ctrl?.state().total??null,subSteps:ctrl?.state().subSteps??null,subIndex:ctrl?.state().subIndex??null,speed:SPEEDS[speedIndex],subBars:subsCount,pane:cell?.id??null}),
  start:async(time,pane)=>{const c=pane?[...(window.grid?.cells?.()||[])].find(x=>x.id===pane):active();if(!c)throw Error('no chart');if(mode!=='idle')stop();pick(c);await begin(time);return api.state();},
  play:togglePlay,next:nextBar,back:prevBar,speed:cycleSpeed,onChange:f=>{listeners.add(f);return ()=>listeners.delete(f);}};
 window.chartReplay=api;return api;
}
