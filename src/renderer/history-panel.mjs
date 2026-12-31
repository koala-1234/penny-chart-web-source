import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
import {call,feedDiagnostics} from './toss-feed.mjs';
import {initRangeDownload} from './range-ui.mjs';
import {downloadDisplay,backgroundJobs,collectionPercent} from './download-display.mjs';
import {createBoard,paintBoard} from './data-board.mjs';
const $=s=>document.querySelector(s);
const number=n=>Number(n||0).toLocaleString(uiLocale());
const GROUPS=[['us',l10n("ui.956443cbac08")],['kr',l10n("ui.c06870520f35")],['macro',l10n("menus.92a737c41db2")]];
export function initHistoryPanel(){
 initRangeDownload();
 const dialog=$('#historyManager');let seenJob=false,busy=false,choices=null,dirty=false,actionError=null;
 // 3.2.87: compact board on top (market x bar size); the long cards, hint and errors fold away below it.
 const board=createBoard();dialog.classList.add('has-board');dialog.querySelector('h3')?.after(board);
 const act=dialog.querySelector('.download-activity');if(act)board.querySelector('.dlb-head').append(act);
 const statline=dialog.querySelector('.hd-statline');if(statline)board.querySelector('.dlb-foot').append(statline);
 const errBox=document.createElement('details');errBox.className='dlb-errors';errBox.hidden=true;errBox.append(document.createElement('summary'),$('#downloadErrors'));board.after(errBox);
 const onSource=(key,on)=>run(()=>key==='facts'?call('refreshFacts'):key==='yahoo'?call('yahooDailyConfigure',{enabled:!on}):call('downloadSource',{source:key,action:on?'pause':'resume'}));
 const visible=()=>$('#optionsDialog').open&&window.optionsTabs?.selected==='data';
 const refresh=()=>{if(!dirty)void renderChoices();void update();};
 const open=()=>{window.optionsTabs.open('data');dialog.scrollIntoView({block:'start',behavior:'smooth'});refresh();};
 $('#openHistory').onclick=open;$('#downloadBadge').onclick=open;
 document.addEventListener('options:tab',e=>{if(e.detail==='data')refresh();});
 const run=async fn=>{try{actionError=null;await fn();await update();}catch(e){actionError={message:e.message,at:Date.now()};$('#downloadErrors').textContent=e.message;}};
 // ---- Checkbox groups (everything is checked by default; the choice is saved in the app data folder) ----
 const checked=()=>({packs:[...dialog.querySelectorAll('[data-pack]:checked')].map(b=>b.dataset.pack),intervals:[...dialog.querySelectorAll('[data-interval]:checked')].map(b=>b.dataset.interval),macro:$('#dlMacro')?.checked!==false});
 function summarize(){if(!choices)return;const sel=checked(),count=choices.packs.filter(p=>sel.packs.includes(p.id)).reduce((n,p)=>n+p.count,0);
  $('#downloadSelectionInfo').textContent=`${l10n("ui.08109e412cf7")} ${sel.packs.length}${l10n("menus.ccd290e0ad4f")}${number(count)}${l10n("menus.a553eb38ce09")}${sel.intervals.map(i=>i==='1d'?l10n("ui.7f076534f066"):l10n("ui.ca1f8a00af21")).join('+')||l10n('hp.noBars')}${sel.macro?l10n("menus.83b0c77a40dc"):''}${dirty?' · '+l10n('hp.notApplied'):''}`;
  $('#applyDownload').disabled=!sel.intervals.length&&sel.packs.length>0;}
 const box=(label,attrs,checkedOn,count,title)=>{const l=document.createElement('label');l.className='dl-check';if(title)l.title=title;const i=document.createElement('input');i.type='checkbox';for(const [k,v] of Object.entries(attrs))i.setAttribute(k,v);i.checked=checkedOn;i.onchange=()=>{dirty=true;summarize();};const t=document.createElement('span');t.textContent=label;l.append(i,t);if(count!==undefined){const c=document.createElement('small');c.textContent=count;l.append(c);}return l;};
 async function renderChoices(){
  try{choices=await call('getDownloadSelection');}catch(e){$('#downloadGroups').textContent=e.message;return;}
  const sel=choices.selection,host=$('#downloadGroups');host.replaceChildren();dirty=false;
  for(const [group,title] of GROUPS){const set=document.createElement('fieldset');set.className='dl-group';const legend=document.createElement('legend');legend.textContent=title;set.append(legend);
   const all=document.createElement('button');all.type='button';all.className='dl-all';all.textContent=l10n("ui.934dd25ec5f7");all.onclick=()=>{const boxes=[...set.querySelectorAll('input')],on=!boxes.every(b=>b.checked);boxes.forEach(b=>b.checked=on);dirty=true;summarize();};legend.append(all);
   for(const p of choices.packs.filter(p=>p.group===group))set.append(box(l10n('backtestLab.pack.'+p.id),{'data-pack':p.id},sel.packs.includes(p.id),number(p.count)+l10n("en103.lead.symbolsSuffix"),[p.asOf,p.source].filter(Boolean).join(' · ')));
   if(group==='macro'){const series=Object.values(choices.macro.series);set.append(box(l10n("menus.3c9f03e7833b"),{id:'dlMacro'},sel.macro,series.length+l10n("menus.5e0369681a5e"),series.join(', ')+l10n("menus.d18ea7979ca2")));}
   host.append(set);}
  const bars=document.createElement('fieldset');bars.className='dl-group dl-bars';const lg=document.createElement('legend');lg.textContent=l10n("ui.17548b0f5beb");bars.append(lg,box(l10n("menus.b92e0a7ffd03"),{'data-interval':'1d'},sel.intervals.includes('1d')),box(l10n("menus.d58b79839326"),{'data-interval':'1m'},sel.intervals.includes('1m')));host.append(bars);
  summarize();
 }
 $('#applyDownload').onclick=()=>run(async()=>{await call('applyDownloadSelection',checked());dirty=false;summarize();});
 // ---- Advanced (legacy) controls ----
 const intervals=()=>$('#downloadIntervals').value==='both'?['1d','1m']:[$('#downloadIntervals').value];
 const symbols=()=>$('#prefetchSymbols').value.split(/[\s,;]+/).filter(Boolean);
 $('#prefetchWatch').onclick=()=>run(async()=>{const watch=await call('getWatchlist');$('#prefetchSymbols').value=watch.items.map(i=>i.symbol).join(', ');});
 $('#startDownload').onclick=()=>run(()=>call('startDownload',{symbols:symbols(),intervals:intervals()}));
 for(const [id,list]of [['packAll',['sp500','nasdaq100']],['packSp',['sp500']],['packNasdaq',['nasdaq100']]])$( '#'+id).onclick=()=>run(()=>call('startDownload',{packs:list,intervals:intervals()}));
 $('#pauseDownload').onclick=()=>run(()=>call('pauseDownload'));
 $('#resumeDownload').onclick=()=>run(()=>call('startDownload',{resume:true}));
 $('#clearHistory').onclick=()=>run(async()=>{if(!confirm(l10n("ui.41753511f7e1")))return;const result=await call('clearHistory');if(result.cleared)location.reload();});
 $('#startPrefetch').onclick=()=>run(async()=>{const [interval,pages]=$('#prefetchRange').value.split(':');await call('startPrefetch',{symbols:symbols(),interval,pages:Number(pages)});});
 $('#stopPrefetch').onclick=()=>run(()=>call('stopPrefetch'));
 async function update(){if(busy)return;busy=true;try{
  const s=await call('getDownloadState'),display=downloadDisplay(s),tossActive=['running','waiting','stopping'].includes(s.status);let alp=null;try{alp=await call('alpacaStatus');}catch{}
  const alpActive=['running','waiting','stopping'].includes(alp?.status),jobs=backgroundJobs({...s,alpaca:alp||s.alpaca}),active=jobs.length>0;
  $('#downloadBadge').textContent=active?l10n('hp.collecting')+jobs.map(j=>j.split(' ')[0]).join(' + '):l10n('hp.saved');
  $('#downloadBadge').title=jobs.join(' · ')||l10n('hp.badgeTip');
  $('#downloadBadge').classList.toggle('downloading',active);
  // 3.2.87: a light runs around the card of the source that is fetching right now (data-page.css .dl-live)
  $('#downloadSummary')?.closest('.download-source')?.classList.toggle('dl-live',tossActive);$('#alpacaBlock')?.classList.toggle('dl-live',alpActive);
$('#alpacaBlock').hidden=!alp?.configured;dialog.classList.toggle('single-source',!alp?.configured);
  if(active&&!seenJob)seenJob=true;
  if(!visible())return;
  paintBoard(board,{s,alp,macro:choices?.macro,mode:$('#mode')?.value},onSource);
  {const pct=collectionPercent({...s,alpaca:alp||s.alpaca}),done=pct!==null&&pct>=99.9;board.classList.toggle('dl-live',active&&!done);board.classList.toggle('dl-done',done);const t=board.querySelector('.dlb-total');if(pct!==null){t.textContent=done?l10n('hp.doneLive'):(Math.floor(pct*10)/10).toFixed(1)+'%'+(t.textContent?' · '+t.textContent:'');t.classList.toggle('done',done);}}
  const [stats,legacy]=await Promise.all([call('getHistoryStats'),call('getPrefetchState')]);
  $('#historyStats').textContent=`${l10n("menus.e3d87b2c49a7")}${number(stats.candles)}${l10n("menus.f8f3213b22d4")}${stats.bytes>=1073741824?(stats.bytes/1073741824).toFixed(2)+' GB':(stats.bytes/1048576).toFixed(1)+' MB'}${stats.freeBytes!==null?l10n("menus.f6f95aa0a09d")+(stats.freeBytes/1073741824).toFixed(1)+' GB':''}`;
  $('#downloadSummary').textContent=display.summary;
  $('#downloadProgress').value=display.percent;
  $('#downloadDetails').textContent=s.symbols?l10n("ui.82b0802f9c96",{p0:(display.detail),p1:(number(s.rows)),p2:(s.symbol||'—'),p3:(s.interval==='1m'?l10n("ui.ca1f8a00af21"):s.interval==='1d'?l10n("ui.7f076534f066"):''),p4:(s.oldest?new Date(s.oldest).toLocaleDateString(uiLocale()):'—'),p5:(s.skipped?l10n("ui.25dfe2aa0874")+s.skipped+l10n("ui.11600c9ada77"):''),p6:(s.retryAt?l10n("ui.f5eca5129f90")+new Date(s.retryAt).toLocaleTimeString(uiLocale()):'')}):'';
  const m=choices?.macro?.status;$('#macroDownloadState').textContent=m?.running?l10n("ui.5ffa3da63df2"):m?.series?`${l10n("ui.b7666fbb6769")} ${m.series.length}${l10n("menus.32c6d08573b9")}${new Date(m.at).toLocaleTimeString(uiLocale())} ${l10n("ui.2d2accedeb62")}${m.failed?.length?l10n("ui.c857c9f514d5")+m.failed.length:''}`:'';
  if(m?.running)void call('getDownloadSelection').then(c=>{if(choices)choices.macro=c.macro;}).catch(()=>{});
  if(alp?.configured&&alp.total){const st={running:l10n("ui.afe668a460fe"),waiting:l10n("ui.45ccb757e8b0"),stopping:l10n("ui.27d4e5ef57c7"),paused:l10n("ui.3b69928d3bd0"),interrupted:l10n("ui.d7e1eb03743b"),complete:l10n("ui.6ad977d0ec94"),error:l10n("ui.55b2cdc0c257"),idle:l10n("ui.df72a8753dcf"),watching:l10n("ui.230478739efd")};
   $('#alpacaSummary').textContent=l10n("ui.ecd4ba06aa5c",{p0:(st[alp.status]||alp.status),p1:(alp.percent),p2:(number(alp.completed)),p3:(number(alp.total)),p4:(alp.skipped?l10n("ui.33eeca120308")+number(alp.skipped)+l10n("en103.lead.symbolsSuffix"):'')});$('#alpacaProgress').value=alp.percent;
   $('#alpacaDetails').textContent=l10n("ui.35eeb1ab5a7f",{p0:(number(alp.rows)),p1:(alp.depthYears),p2:(l10n("menus.cdb4230f4113")),p3:(alp.symbol&&alp.status==='running'?l10n("ui.0075911cb5a0")+alp.symbol+(alp.oldest?' ('+new Date(alp.oldest).toLocaleDateString(uiLocale())+l10n("ui.f1b2c5fadd17"):''):''),p4:(alp.status==='error'?' · '+(alp.errors?.at(-1)?.message||''):'')});}
  // 3.2.87: an old error stays in the job file while it is paused; show errors only while the job is working or failed,
  // and say why a Toss token stopped working (another app or PC took a new token with the same key).
  const ko=uiLocale().startsWith('ko'),replaced=m=>/대체되어|replaced|newly issued/i.test(m||'');
  const why=e=>replaced(e.message)?(ko?'같은 토스 키로 다른 곳(다른 PC나 앱)이 새 토큰을 받아 이 토큰이 무효가 됐습니다. 자동으로 다시 시도합니다. 두 PC를 같은 키로 동시에 켜 두면 반복됩니다.':'Another app or PC took a new Toss token with the same key, so this one stopped working. Retrying automatically; running two PCs on one key repeats this.'):e.message;
  // A button's own failure (e.g. no Toss key) stays for 15 s so the 2 s refresh does not erase it at once.
  const recent=actionError&&Date.now()-actionError.at<15000?actionError.message:'';
  $('#downloadErrors').textContent=recent||(['running','waiting','error','interrupted'].includes(s.status)?(s.errors||[]).slice(-3).map(e=>`${e.symbol||''} ${e.interval||''}: ${why(e)}`).join('\n'):'');
  {const t=$('#downloadErrors').textContent.trim(),k=t?t.split('\n').length:0;errBox.hidden=!k;errBox.querySelector('summary').textContent=(ko?'오류 ':'Errors ')+k+(ko?'건':'');}
  // Each card pauses / resumes its own source; the shared button below still stops everything.
  const cardButton=(id,after)=>{let b=document.getElementById(id);const host=$(after);if(!b&&host){b=document.createElement('button');b.type='button';b.id=id;b.className='dl-card-toggle';host.after(b);}return b;};
  const tb=cardButton('tossToggle','#downloadDetails');if(tb){tb.hidden=!tossActive&&!s.canResume;tb.textContent=tossActive?(ko?'토스 일시정지':'Pause Toss'):(ko?'토스 재개':'Resume Toss');tb.onclick=()=>run(()=>call('downloadSource',{source:'toss',action:tossActive?'pause':'resume'}));}
  // 'watching' (keeping the newest minutes, 최신 유지 중) is still a working job: offer pause, not resume.
  const alpOn=alpActive||alp?.status==='watching';
  const ab=cardButton('alpacaToggle','#alpacaDetails');if(ab){ab.hidden=!alp?.configured||(!alpOn&&!(alp.total>0));ab.textContent=alpOn?(ko?'알파카 일시정지':'Pause Alpaca'):(ko?'알파카 재개':'Resume Alpaca');ab.onclick=()=>run(()=>call('downloadSource',{source:'alpaca',action:alpOn?'pause':'resume'}));}
  $('#pauseDownload').hidden=!active;$('#resumeDownload').hidden=active||(!s.canResume&&!(alp?.configured&&alp.percent<100)&&s.yahoo?.enabled!==false);
  for(const id of ['startDownload','packAll','packSp','packNasdaq','startPrefetch'])$('#'+id).disabled=active||['running','stopping'].includes(legacy.status);
  $('#prefetchStatus').textContent=legacy.total?l10n("ui.57f580267e5e",{p0:(legacy.status),p1:(legacy.completed),p2:(legacy.total),p3:(l10n("menus.a553eb38ce09")),p4:(legacy.pages)}):'';
  $('#stopPrefetch').disabled=!['running','stopping'].includes(legacy.status);
 }catch(e){$('#downloadErrors').textContent=e.message;}finally{busy=false;}}
 setInterval(()=>{if(window.backgroundRendering?.sleeping)return;const metrics=feedDiagnostics();$('#cacheBadge').hidden=!metrics.cacheError;$('#cacheBadge').textContent=metrics.cacheError;void update();if($('#optionsDialog').open)$('#cacheHint').textContent=metrics.cacheError||l10n("ui.b720e56518e3",{p0:(metrics.diskLoads),p1:(metrics.cacheHits),p2:(metrics.cacheWriteFailures?l10n("ui.ac0b787efc00")+metrics.cacheWriteFailures+l10n("ui.2fc05c02be34"):'')});},2000);
 if(visible())void renderChoices();void update();
}
