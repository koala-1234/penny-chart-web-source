import {savedName,uiLocale} from './i18n.mjs';
import {t as l10n} from './i18n.mjs';
// Backtest lab window controller: pick an indicator's buy / sell alerts, a stock list and rules, run every symbol on its stored daily bars,
// then show per-symbol results, a shared-capital portfolio against equal-weight buy & hold, the trades and the checks (repaint, missing data).
import {LAB_DEFAULTS,toBars,windowFor,simulateSymbol,simulatePortfolio,buyAndHold,combine} from './backtest-lab-engine.mjs';
import {listIndicators,alertTitles,runIndicator,repaintCheck,guessSide} from './backtest-lab-signals.mjs';
import {lookupSymbol} from './universe.mjs';

const $=id=>document.getElementById(id),KEY='backtestLab.settings.v1',DAY=86400,WARMUP=500,LOADERS=4,REPAINT_SAMPLES=3;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pct=(v,d=1)=>v==null||!Number.isFinite(v)?'—':(v>0?'+':'')+(v*100).toFixed(d)+'%';
const pctPlain=(v,d=0)=>v==null||!Number.isFinite(v)?'—':(v*100).toFixed(d)+'%';
const num=(v,d=2)=>v==null?'—':v===Infinity?'∞':Number.isFinite(v)?v.toFixed(d):'—';
const won=v=>Number.isFinite(v)?Math.round(v).toLocaleString(uiLocale()):'—';
const price=v=>!Number.isFinite(v)?'—':v>=1000?v.toLocaleString(uiLocale(),{maximumFractionDigits:0}):v.toFixed(v>=10?2:4);
const tone=v=>v>0?'up':v<0?'down':'';
// daily bars are stamped at the market's midnight (KRX = 15:00 UTC the day before, US = 04:00/05:00 UTC); +12 h lands on the trading day for both
const HALF=43200,date=t=>{const d=new Date((t+HALF)*1000);return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const isKr=s=>/^\d[0-9A-Z]{5}$/.test(s)||s==='KOSPI'||s==='KOSDAQ';
// listing names carry share-class tails ("… - Class A Common Stock"); keep the company part for the table
const nameOf=s=>{const e=lookupSymbol(s),n=e?.name&&e.name!==s?String(e.name):'';return n.replace(/\s+-\s+(Class\s+\w+\s+)?(Common Stock|Ordinary Shares|American Depositary Shares|ADS|Units?|Subordinate Voting Shares).*$/i,'').replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Holdings,? Inc\.?|PLC|Ltd\.?|N\.V\.)$/i,'');};

let ctx={packs:[],groups:null},settings=load(),running=null,last=null,sort={tab:'symbols',key:'totalReturn',asc:false},tab='symbols',titlesCache=new Map();

function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{return {};}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(settings));}catch{}}
function status(t){$('labStatus').textContent=t||'';}

// ---------- settings column ----------
async function initIndicators(){
 const list=listIndicators(),sel=$('labIndicator');
 sel.innerHTML=list.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}${i.lib?l10n('backtestLab.0'):''}</option>`).join('');
 sel.value=list.some(i=>i.id===settings.indicator)?settings.indicator:list[0]?.id||'';
 $('labIndicatorHint').textContent=`${l10n('backtestLab.1')}${list.filter(i=>!i.builtin).length}${l10n('backtestLab.2')}`;
 sel.onchange=()=>{settings.indicator=sel.value;delete settings.entry;delete settings.exit;save();void initSignals();};
 await initSignals();
}
async function initSignals(){
 const id=$('labIndicator').value,entryBox=$('labEntry'),exitBox=$('labExit');
 entryBox.innerHTML=exitBox.innerHTML=l10n('backtestLab.3');
 let titles;try{titles=titlesCache.get(id)||await alertTitles(id);titlesCache.set(id,titles);}catch(e){entryBox.innerHTML=exitBox.innerHTML=`<span class="lab-none">${esc(e.message)}</span>`;return;}
 if(id!==$('labIndicator').value)return;
 if(!titles.length){entryBox.innerHTML=exitBox.innerHTML=l10n('backtestLab.4');return;}
 const pre=side=>{const kept=(settings[side]||[]).filter(t=>titles.includes(t));if(kept.length)return kept;return titles.filter(t=>guessSide(t)===side);};
 const chips=(box,side)=>{const on=new Set(pre(side));box.innerHTML=titles.map(t=>`<label><input type="checkbox" value="${esc(t)}"${on.has(t)?' checked':''}>${esc(t)}</label>`).join('');
  box.onchange=()=>{settings[side]=[...box.querySelectorAll('input:checked')].map(i=>i.value);save();};};
 chips(entryBox,'entry');chips(exitBox,'exit');
}
const checked=box=>[...$(box).querySelectorAll('input:checked')].map(i=>i.value);

// Stock lists add up: index packs, bookmark groups, tags, a list handed over by another window, plus codes typed or dropped in.
const GROUP_LABEL={red:l10n('backtestLab.5'),orange:l10n('backtestLab.6'),yellow:l10n('backtestLab.7'),green:l10n('backtestLab.8'),blue:l10n('backtestLab.9'),purple:l10n('backtestLab.10'),pink:l10n('backtestLab.11'),gray:l10n('backtestLab.12')};
const TAGS_KEY='desktop.symbolTags.v1',CODE=/^[0-9A-Z.\-]{1,24}$/;
const parseCodes=text=>String(text||'').toUpperCase().split(/[\s,;]+/).filter(s=>CODE.test(s));
function sourceCatalog(){
 const out=new Map();
 for(const p of ctx.packs)out.set('pack:'+p.id,{group:l10n('backtestLab.13'),label:l10n('backtestLab.pack.'+p.id),symbols:p.symbols,pack:p});
 const byColor=new Map();for(const i of ctx.groups?.items||[])if(i.symbol)(byColor.get(i.color)||byColor.set(i.color,[]).get(i.color)).push(i.symbol);
 for(const [c,list] of byColor)out.set('group:'+c,{group:l10n('backtestLab.14'),label:l10n('backtestLab.15')+(savedName(ctx.groups.names?.[c])||GROUP_LABEL[c]||c),symbols:[...new Set(list)]});
 let typed={};try{typed=JSON.parse(localStorage.getItem(TAGS_KEY)||'{}')||{};}catch{}
 const byTag=new Map();for(const [s,tags] of Object.entries(typed))for(const t of Array.isArray(tags)?tags.map(savedName):[])(byTag.get(t)||byTag.set(t,[]).get(t)).push(s);
 for(const [t,list] of [...byTag].sort((a,b)=>a[0].localeCompare(b[0],'ko')))out.set('tag:'+t,{group:l10n('backtestLab.16'),label:l10n('backtestLab.17')+t,symbols:list});
 for(const l of settings.lists||[])out.set('list:'+l.id,{group:l10n('backtestLab.18'),label:l.label,symbols:l.symbols});
 return out;
}
function initUniverse(){
 const sel=$('labUniverse'),cat=sourceCatalog(),groups=new Map();
 for(const [k,v] of cat)(groups.get(v.group)||groups.set(v.group,[]).get(v.group)).push(`<option value="${esc(k)}">${esc(v.label)} (${v.symbols.length})</option>`);
 sel.innerHTML=`${l10n('backtestLab.19')}`+[...groups].map(([g,o])=>`<optgroup label="${esc(g)}">${o.join('')}</optgroup>`).join('');
 settings.sources=(settings.sources||['pack:nasdaq100']).filter(k=>cat.has(k));
 $('labSymbols').value=settings.custom||'';
 sel.onchange=()=>{if(sel.value&&!settings.sources.includes(sel.value))settings.sources.push(sel.value);sel.value='';save();paintSources();};
 $('labSymbols').oninput=()=>{settings.custom=$('labSymbols').value;save();universeHint();};
 $('labSources').onclick=e=>{const b=e.target.closest('[data-remove]');if(!b)return;settings.sources=settings.sources.filter(k=>k!==b.dataset.remove);if(b.dataset.remove.startsWith('list:'))settings.lists=(settings.lists||[]).filter(l=>'list:'+l.id!==b.dataset.remove);save();initUniverse();};
 ctx.catalog=cat;paintSources();
}
function paintSources(){
 const cat=ctx.catalog;
 $('labSources').innerHTML=settings.sources.map(k=>{const v=cat.get(k);return v?`<span class="lab-src" title="${esc(v.label)}"><span>${esc(v.label)}</span><small>${v.symbols.length}</small><button type="button" data-remove="${esc(k)}" aria-label="${esc(v.label)}${l10n('backtestLab.20')}`:'';}).join('');
 universeHint();
}
function symbolsNow(){
 const all=[];for(const k of settings.sources||[])all.push(...(ctx.catalog?.get(k)?.symbols||[]));
 return [...new Set([...all,...parseCodes($('labSymbols').value)].map(s=>String(s).toUpperCase()))];
}
function universeHint(){
 const n=symbolsNow().length,packs=(settings.sources||[]).map(k=>ctx.catalog?.get(k)?.pack).filter(Boolean);
 $('labCount').textContent=n?`${n}${l10n('backtestLab.21')}`:'';
 let t=!n?l10n('backtestLab.22'):`${l10n('backtestLab.23')}`;
 if(packs.length)t+=`${l10n('backtestLab.24')}${packs.map(p=>p.asOf||'—').join(', ')}${l10n('backtestLab.25')}`;
 if(n>300)t+=l10n('backtestLab.26');
 $('labUniverseHint').textContent=t;
}
// symbols dragged in from the bookmark list / watch table (any window of the app) or plain text
function initDrop(){
 const box=$('labUniverseBox'),WATCH='application/x-penny-watch-item',ok=e=>{const t=[...(e.dataTransfer?.types||[])];return t.includes(WATCH)||t.includes('text/plain');};
 let depth=0;
 addEventListener('dragenter',e=>{if(!ok(e))return;depth++;box.classList.add('dragging');});
 addEventListener('dragleave',()=>{if(--depth<=0){depth=0;box.classList.remove('dragging');}});
 addEventListener('dragover',e=>{if(ok(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 addEventListener('drop',e=>{if(!ok(e))return;e.preventDefault();depth=0;box.classList.remove('dragging');
  const codes=[];try{const it=JSON.parse(e.dataTransfer.getData(WATCH)||'null');for(const x of Array.isArray(it)?it:it?[it]:[])if(x?.symbol)codes.push(String(x.symbol).toUpperCase());}catch{}
  if(!codes.length)codes.push(...parseCodes(e.dataTransfer.getData('text/plain')));
  addCodes(codes);});
}
function addCodes(codes){
 const have=new Set(parseCodes($('labSymbols').value)),add=codes.filter(c=>CODE.test(c)&&!have.has(c));
 if(add.length){$('labSymbols').value=[...have,...add].join(', ');settings.custom=$('labSymbols').value;save();universeHint();}
 status(add.length?`${add.join(', ')}${l10n('backtestLab.27')}`:codes.length?l10n('backtestLab.28'):l10n('backtestLab.29'));
}
// another window opened the lab with a preset: {indicator:'script:<id>', symbols:[...], label}
async function applyPreset(p){
 if(!p||typeof p!=='object')return;
 if(p.result){const r=p.result;r.notices=new Set(r.notices||[]);r.repaint=r.repaint||[];last=r;showOut();renderAll(r,false);progress(1,1,String(r.summary||''));status(String(r.indicatorName||p.label||'')+' · '+String(r.universe||''));return;}
 if(p.indicator){const sel=$('labIndicator');if(![...sel.options].some(o=>o.value===p.indicator))await initIndicators();if([...sel.options].some(o=>o.value===p.indicator)&&sel.value!==p.indicator){sel.value=p.indicator;sel.onchange();}}
 const list=[...new Set((Array.isArray(p.symbols)?p.symbols:[]).map(s=>String(s).toUpperCase()).filter(s=>CODE.test(s)))].slice(0,3000);
 if(list.length){const id=Date.now().toString(36);settings.lists=[...(settings.lists||[]).slice(-4),{id,label:String(p.label||l10n('backtestLab.18')).slice(0,40),symbols:list}];settings.sources=['list:'+id];save();initUniverse();}
 status(p.label?`${p.label}${l10n('backtestLab.30')}${list.length}${l10n('backtestLab.31')}`:p.indicator?`${$('labIndicator').selectedOptions[0]?.textContent||l10n('backtestLab.33')}${l10n('backtestLab.32')}`:'');
}
function initDates(){
 // a quick period (1·3·5·10년·전체) follows today; dates typed by hand stay as typed
 const now=today(),y=settings.years===undefined&&!settings.from?5:settings.years;
 if(y!=null){$('labTo').value=now;$('labFrom').value=y?shift(now,-y):'1980-01-01';}else{$('labTo').value=settings.to||now;$('labFrom').value=settings.from||shift(now,-5);}
 const mark=()=>{for(const b of $('labQuick').children)b.classList.toggle('on',String(b.dataset.years)===String(settings.years));};
 $('labQuick').onclick=e=>{const b=e.target.closest('button');if(!b)return;const y=+b.dataset.years,to=today();$('labTo').value=to;$('labFrom').value=y?shift(to,-y):'1980-01-01';settings.years=y;settings.from=$('labFrom').value;settings.to=to;save();mark();};
 for(const id of ['labFrom','labTo'])$(id).onchange=()=>{settings.from=$('labFrom').value;settings.to=$('labTo').value;settings.years=null;save();mark();};
 if(settings.years==null&&!settings.from)settings.years=5;mark();
}
const shift=(d,years)=>{const x=new Date(d+'T00:00:00Z');x.setUTCFullYear(x.getUTCFullYear()+years);return x.toISOString().slice(0,10);};
const RULES=[['labFill','fill'],['labFee','feePct'],['labSlip','slippagePct'],['labStop','stopLossPct'],['labTake','takeProfitPct'],['labHold','maxHoldBars'],['labCapital','capital'],['labMaxPos','maxPositions'],['labWeight','weightPct']];
function initRules(){
 const r=settings.rules||{};
 for(const [id,k] of RULES){const el=$(id),v=r[k]??LAB_DEFAULTS[k];el.value=(k==='stopLossPct'||k==='takeProfitPct'||k==='maxHoldBars')&&!v?'':v;el.onchange=()=>{settings.rules=rules();save();};}
 $('labRepaint').checked=settings.repaint!==false;$('labRepaint').onchange=()=>{settings.repaint=$('labRepaint').checked;save();};
}
function rules(){const o={};for(const [id,k] of RULES){const v=$(id).value;o[k]=k==='fill'?v:v===''?0:Math.max(0,+v||0);}if(!o.capital)o.capital=LAB_DEFAULTS.capital;if(!o.maxPositions)o.maxPositions=1;if(!o.weightPct)o.weightPct=LAB_DEFAULTS.weightPct;return o;}

// ---------- run ----------
function progress(done,total,text){$('labProgress').hidden=false;$('labProgress').firstElementChild.style.width=(total?done/total*100:0)+'%';$('labProgressText').textContent=text;}
async function run(){
 if(running)return;
 try{await runJob();}catch(e){console.error(e);$('labProgressText').textContent=l10n('backtestLab.34')+e.message;}
 finally{running=null;$('labRun').disabled=false;$('labStop').disabled=true;}
}
async function runJob(){
 const indicator=$('labIndicator').value,entryT=checked('labEntry'),exitT=checked('labExit'),symbols=symbolsNow(),o=rules();
 const from=Math.floor(Date.parse($('labFrom').value+'T00:00:00Z')/1000),to=Math.floor(Date.parse($('labTo').value+'T23:59:59Z')/1000);
 const problem=!symbols.length?l10n('backtestLab.35'):!entryT.length?l10n('backtestLab.36'):!(from<to)?l10n('backtestLab.37'):!exitT.length&&!o.stopLossPct&&!o.takeProfitPct&&!o.maxHoldBars?l10n('backtestLab.38'):'';
 if(problem){$('labProgressText').textContent=problem;return;}
 const job=running={stop:false};$('labRun').disabled=true;$('labStop').disabled=false;
 const res={indicator,indicatorName:$('labIndicator').selectedOptions[0]?.textContent||indicator,entryT,exitT,o,from,to,symbols,rows:[],missing:[],failed:[],notices:new Set(),repaint:[],started:Date.now(),universe:(settings.sources||[]).map(k=>ctx.catalog?.get(k)?.label).filter(Boolean).concat(parseCodes($('labSymbols').value).length?[l10n('backtestLab.39')]:[]).join(' + ')};
 last=res;showOut();renderAll(res,true);
 let next=0,done=0;const loaded=new Map(),waiters=new Map();
 const deliver=(i,v)=>{loaded.set(i,v);waiters.get(i)?.(v);};
 const loader=async()=>{while(!job.stop&&next<symbols.length){const i=next++,s=symbols[i];
  try{const r=await window.tossDesk.getCachedHistory({symbol:s,interval:'1d',limit:50000});const c=r?.ok===false?null:(r?.data?.candles||r?.candles);deliver(i,{bars:toBars(c||[]),error:r?.ok===false?r.error?.message:null});}
  catch(e){deliver(i,{bars:[],error:e.message});}}};
 const take=i=>loaded.has(i)?Promise.resolve(loaded.get(i)):new Promise(r=>waiters.set(i,r));
 const pool=Array.from({length:Math.min(LOADERS,symbols.length)},loader);
 let samples=0;
 for(let i=0;i<symbols.length&&!job.stop;i++){
  const s=symbols[i];progress(done,symbols.length,`${i+1}/${symbols.length} · ${s}${l10n('backtestLab.40')}`);
  const {bars,error}=await take(i);loaded.delete(i);
  try{
   const w=windowFor(bars,from,to,WARMUP);
   if(error)res.failed.push({symbol:s,error});
   else if(w.end-w.first<20)res.missing.push({symbol:s,have:bars.length?`${date(bars[0].time)} ~ ${date(bars.at(-1).time)}`:l10n('backtestLab.41')});
   else{
    const slice=bars.slice(w.start,w.end),out=await runIndicator(indicator,slice,{symbol:s});
    for(const n of out.notices)res.notices.add(typeof n==='string'?n:n?.message||JSON.stringify(n));
    const entry=combine(out.alerts,entryT,slice.length),exit=combine(out.alerts,exitT,slice.length),qty=(out.alerts||[]).find(q=>q.title==='Position Size')?.series||null,sim=simulateSymbol(slice,entry,exit,o,from,to,qty);   // add-ons / scale-outs of the strategy, same as in Factory
    res.rows.push({...sim.stats,count:sim.stats.trades,symbol:s,name:nameOf(s),bars:slice,trades:sim.trades,curve:sim.curve,excess:sim.stats.buyHold==null?null:sim.stats.totalReturn-sim.stats.buyHold,firstTime:slice[w.first-w.start].time,warm:w.first-w.start});
    if($('labRepaint').checked&&samples<REPAINT_SAMPLES&&!job.stop){samples++;progress(done,symbols.length,`${s}${l10n('backtestLab.42')}`);
     try{const rc=await repaintCheck(indicator,slice,entryT,exitT,{symbol:s,from:w.first-w.start});res.repaint.push({symbol:s,...rc});}catch(e){res.repaint.push({symbol:s,checked:0,changed:[],error:e.message});}}
   }
  }catch(e){res.failed.push({symbol:s,error:e.message});}
  done++;if(done%5===0||done===symbols.length)renderAll(res,true);
 }
 job.stop=true;await Promise.allSettled(pool);
 res.stopped=done<symbols.length;res.done=done;finish(res);
const secs=((Date.now()-res.started)/1000).toFixed(1);
 progress(1,1,`${res.stopped?l10n('backtestLab.46'):''}${res.rows.length}${l10n('backtestLab.43')}${res.missing.length}${l10n('backtestLab.44')}${res.failed.length} · ${secs}${l10n('backtestLab.45')}`);
 status(`${res.indicatorName} · ${res.universe} · ${date(from)} ~ ${date(Math.min(to,Date.now()/1000-HALF))}`);
}
function finish(res){
 res.portfolio=simulatePortfolio(res.rows,res.o,res.from,res.to);
 res.hold=buyAndHold(res.rows,res.o.capital,res.from,res.to);
 res.final=true;renderAll(res,false);

}

// ---------- results ----------
function showOut(){$('labEmpty').hidden=true;$('labOut').hidden=false;}
function renderAll(res,partial){for(const f of [()=>renderWarn(res),()=>renderCards(res,partial),drawChart,renderTab])try{f();}catch(e){console.error(e);if(!partial)throw e;}}
function renderWarn(res){
 const bad=res.repaint.filter(r=>r.changed.length),el=$('labWarn');
 const msgs=[];
 if(bad.length)msgs.push(`${l10n('backtestLab.47')}${res.repaint.length}${l10n('backtestLab.48')}${bad.length}${l10n('backtestLab.49')}`);
 if(res.rows.length&&res.rows.every(r=>!r.trades.length)&&res.final)msgs.push(l10n('backtestLab.50'));
 el.innerHTML=msgs.join('<br>');el.hidden=!msgs.length;
}
function card(label,value,sub,cls='',main=false){return `<div class="lab-card${main?' main':''}"><span>${label}</span><b class="${cls}">${value}</b>${sub?`<small>${sub}</small>`:''}</div>`;}
function renderCards(res,partial){
 const rows=res.rows,p=res.portfolio?.stats,h=res.hold?.stats;
 if(partial||!p){const avg=rows.length?rows.reduce((s,r)=>s+r.totalReturn,0)/rows.length:null;
  $('labCards').innerHTML=card(l10n('backtestLab.51'),`${rows.length+res.missing.length+res.failed.length}/${res.symbols.length}`,l10n('backtestLab.52'))+card(l10n('backtestLab.53'),pct(avg),l10n('backtestLab.54'),tone(avg));return;}
 const tradesAll=rows.reduce((s,r)=>s+r.trades.length,0),beat=rows.filter(r=>r.excess>0).length;
 $('labCards').innerHTML=
  card(l10n('backtestLab.55'),pct(p.totalReturn),`${won(p.start)} → ${won(p.end)}`,tone(p.totalReturn),true)+
  card(l10n('backtestLab.56'),pct(p.cagr),`${num(p.years,1)}${l10n('backtestLab.57')}`,tone(p.cagr))+
  card(l10n('backtestLab.58'),pct(p.maxDrawdown),`${l10n('backtestLab.59')}${pct(h?.maxDrawdown)}`,'down')+
  card(l10n('backtestLab.60'),pct(h?.totalReturn),`${l10n('backtestLab.61')}${pct(h?p.totalReturn-h.totalReturn:null)}`,tone(h?.totalReturn))+
  card(l10n('backtestLab.62'),String(p.trades),`${l10n('backtestLab.63')}${pctPlain(p.winRate)}${l10n('backtestLab.64')}${num(p.profitFactor)}`)+
  card(l10n('backtestLab.65'),String(res.portfolio.skipped),`${l10n('backtestLab.66')}`)+
  card(l10n('backtestLab.67'),String(tradesAll),`${rows.length}${l10n('backtestLab.68')}${beat}`)+
  (res.bench?.stats?card('vs '+esc(res.benchSym),pct(p.totalReturn-res.bench.stats.totalReturn),esc(res.benchSym)+' '+pct(res.bench.stats.totalReturn)+' · '+pct(res.bench.stats.maxDrawdown),tone(p.totalReturn-res.bench.stats.totalReturn)):'');
}

// equity chart: portfolio vs equal-weight buy & hold, hover shows the day
let chartGeom=null;
function drawChart(){
 const cv=$('labChart'),res=last,dpr=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(!W)return;
 cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 const a=res?.portfolio?.curve||[],b=res?.hold?.curve||[],bm=res?.bench?.curve||[];
 if(!a.length){g.fillStyle='#5f5f5f';g.font='12px "Segoe UI","Malgun Gothic"';g.textAlign='center';g.fillText(running?l10n('backtestLab.69'):l10n('backtestLab.70'),W/2,H/2);chartGeom=null;$('labChartNote').textContent='';return;}
 const cap=res.o.capital,vals=[...a,...b,...bm].map(c=>c[1]/cap),lo=Math.min(...vals,1),hi=Math.max(...vals,1),t0=a[0][0],t1=a.at(-1)[0];
 const L=56,R=12,T=8,B=22,x=t=>L+(t-t0)/(t1-t0||1)*(W-L-R),y=v=>T+(1-(v-lo)/(hi-lo||1))*(H-T-B);
 g.font='11px "Segoe UI","Malgun Gothic"';g.fillStyle='#8c8c8c';g.strokeStyle='#262626';g.lineWidth=1;g.textAlign='right';g.textBaseline='middle';
 for(let k=0;k<=4;k++){const v=lo+(hi-lo)*k/4,yy=Math.round(y(v))+.5;g.beginPath();g.moveTo(L,yy);g.lineTo(W-R,yy);g.stroke();g.fillText(pct(v-1,0),L-6,yy);}
 g.strokeStyle='#3a3a3a';g.setLineDash([2,3]);g.beginPath();g.moveTo(L,Math.round(y(1))+.5);g.lineTo(W-R,Math.round(y(1))+.5);g.stroke();g.setLineDash([]);
 g.textAlign='center';g.textBaseline='top';const span=t1-t0,years=span/(365.25*DAY);
 for(let k=0;k<=5;k++){const t=t0+span*k/5;g.fillText(years>2?date(t).slice(0,7):date(t),Math.min(W-R-30,Math.max(L+30,x(t))),H-B+6);}
 const line=(c,color,dash)=>{g.strokeStyle=color;g.lineWidth=dash?1.2:1.6;g.setLineDash(dash?[4,3]:[]);g.beginPath();c.forEach(([t,v],i)=>i?g.lineTo(x(t),y(v/cap)):g.moveTo(x(t),y(v/cap)));g.stroke();g.setLineDash([]);};
 line(b,'#7a7a7a',true);if(bm.length>1)line(bm,'#4c8dff',false);line(a,'#e6e6e6',false);
 chartGeom={a,b,x,y,cap,L,R,W};
 $('labChartNote').textContent=`${date(t0)} ~ ${date(t1)}${l10n('backtestLab.71')}`;
}
function chartHover(e){
 const tip=$('labTip');if(!chartGeom){tip.hidden=true;return;}
 const r=$('labChart').getBoundingClientRect(),px=e.clientX-r.left,{a,b,x,cap}=chartGeom;
 let lo=0,hi=a.length-1;while(lo<hi){const m=(lo+hi)>>1;if(x(a[m][0])<px)lo=m+1;else hi=m;}
 const p=a[lo],h=b.find(c=>c[0]>=p[0])||b.at(-1);
 tip.innerHTML=`${date(p[0])}${l10n('backtestLab.72')}${tone(p[1]/cap-1)}">${pct(p[1]/cap-1)}</b> · ${won(p[1])}${l10n('backtestLab.73')}${tone(h?h[1]/cap-1:0)}">${pct(h?h[1]/cap-1:null)}</span>`;
 tip.hidden=false;const box=$('labChart').parentElement.getBoundingClientRect();
 tip.style.left=Math.min(box.width-tip.offsetWidth-8,px+$('labChart').offsetLeft+14)+'px';tip.style.top=($('labChart').offsetTop+8)+'px';
}

// tables
const SYMBOL_COLS=[['symbol',l10n('backtestLab.31'),'l'],['count',l10n('backtestLab.74')],['winRate',l10n('backtestLab.75')],['totalReturn',l10n('backtestLab.76')],['buyHold',l10n('backtestLab.77')],['excess',l10n('backtestLab.78')],['avgReturn',l10n('backtestLab.79')],['profitFactor',l10n('backtestLab.80')],['maxDrawdown',l10n('backtestLab.58')],['avgBars',l10n('backtestLab.81')],['exposure',l10n('backtestLab.82')],['last',l10n('backtestLab.83')]];
const TRADE_COLS=[['symbol',l10n('backtestLab.31'),'l'],['entryTime',l10n('backtestLab.84'),'l'],['entryPrice',l10n('backtestLab.85')],['exitTime',l10n('backtestLab.86'),'l'],['exitPrice',l10n('backtestLab.87')],['bars',l10n('backtestLab.88')],['ret',l10n('backtestLab.76')],['pnl',l10n('backtestLab.89')],['reason',l10n('backtestLab.90'),'l']];
const symbolCell={symbol:r=>`<td class="sym"><b>${esc(r.symbol)}</b>${r.name?`<small>${esc(r.name)}</small>`:''}<button type="button" class="lab-open" data-open="${esc(r.symbol)}${l10n('backtestLab.91')}`,
 count:r=>`<td>${r.count}</td>`,winRate:r=>`<td>${pctPlain(r.winRate)}</td>`,totalReturn:r=>`<td class="${tone(r.totalReturn)}">${pct(r.totalReturn)}</td>`,
 buyHold:r=>`<td class="${tone(r.buyHold)}">${pct(r.buyHold)}</td>`,excess:r=>`<td class="${tone(r.excess)}">${pct(r.excess)}</td>`,avgReturn:r=>`<td class="${tone(r.avgReturn)}">${pct(r.avgReturn,2)}</td>`,
 profitFactor:r=>`<td>${num(r.profitFactor)}</td>`,maxDrawdown:r=>`<td class="down">${pct(r.maxDrawdown)}</td>`,avgBars:r=>`<td>${num(r.avgBars,1)}</td>`,exposure:r=>`<td>${pctPlain(r.exposure)}</td>`,
 last:r=>{const t=r.trades.at(-1);return t?`<td class="${t.open?'up':''}">${t.open?l10n('backtestLab.92'):''}${date(t.entryTime)}</td>`:'<td class="muted">—</td>';}};
const tradeCell={symbol:t=>`<td class="sym"><b>${esc(t.symbol)}</b><button type="button" class="lab-open" data-open="${esc(t.symbol)}${l10n('backtestLab.91')}`,entryTime:t=>`<td>${date(t.entryTime)}</td>`,entryPrice:t=>`<td>${price(t.entryPrice)}</td>`,
 exitTime:t=>`<td>${t.open?l10n('backtestLab.93'):date(t.exitTime)}</td>`,exitPrice:t=>`<td>${price(t.exitPrice)}</td>`,bars:t=>`<td>${t.bars}</td>`,ret:t=>`<td class="${tone(t.ret)}">${pct(t.ret,2)}</td>`,
 pnl:t=>t.pnl==null?'<td class="muted">—</td>':`<td class="${tone(t.pnl)}">${won(t.pnl)}</td>`,reason:t=>`<td>${esc(t.reason)}</td>`};
const sortVal=(r,k)=>k==='symbol'?r.symbol:k==='last'?(r.trades?.at(-1)?.entryTime??-Infinity):k==='reason'?r.reason:(r[k]??-Infinity);
function sorted(list,cols){const k=sort.key,dir=sort.asc?1:-1;if(!cols.some(c=>c[0]===k))return list;return [...list].sort((a,b)=>{const x=sortVal(a,k),y=sortVal(b,k);return (typeof x==='string'?x.localeCompare(y):x===y?0:x>y?1:-1)*dir;});}
function filtered(list){const q=$('labFilter').value.trim().toUpperCase();return q?list.filter(r=>r.symbol.includes(q)||(r.name||nameOf(r.symbol)).toUpperCase().includes(q)):list;}
// every trade of every symbol (each one as if it had all the money) or only the ones the shared-capital portfolio could take
const allTrades=res=>res.rows.flatMap(r=>r.trades.map(t=>({symbol:r.symbol,...t})));
function tradeRows(){return !last?[]:$('labTradeMode').value==='all'?allTrades(last):last.portfolio?last.portfolio.trades:[];}
function renderTab(){
 const res=last,table=$('labTable'),check=$('labCheck'),ana=$('labAnalysis');if(!res)return;
 for(const b of document.querySelectorAll('.lab-tabs [role=tab]')){b.classList.toggle('on',b.dataset.tab===tab);b.setAttribute('aria-selected',String(b.dataset.tab===tab));}
 const isTable=tab==='symbols'||tab==='trades';$('labFilter').hidden=!isTable;$('labCsv').hidden=tab==='check';$('labTradeMode').hidden=tab!=='trades';
 table.hidden=!isTable;check.hidden=tab!=='check';ana.hidden=tab!=='analysis';
 if(tab==='check'){check.innerHTML=checkHtml(res);return;}
 if(tab==='analysis'){ana.innerHTML=res.final?analysisHtml(res):l10n('backtestLab.94');return;}
 const cols=tab==='symbols'?SYMBOL_COLS:TRADE_COLS,cells=tab==='symbols'?symbolCell:tradeCell,list=filtered(sorted(tab==='symbols'?res.rows:tradeRows(),cols));
 const head=`<thead><tr>${cols.map(([k,l,a])=>`<th data-sort="${k}" class="${a||''}${sort.key===k?' sorted'+(sort.asc?' asc':''):''}">${l}</th>`).join('')}</tr></thead>`;
 const empty=tab==='trades'&&!res.final&&$('labTradeMode').value!=='all'?l10n('backtestLab.95'):l10n('backtestLab.96');
 const rows=list.slice(0,3000).map(r=>`<tr data-symbol="${esc(r.symbol)}">${cols.map(([k])=>cells[k](r)).join('')}</tr>`).join('');
 table.innerHTML=head+`<tbody>${rows||`<tr><td class="muted" colspan="${cols.length}">${empty}</td></tr>`}</tbody>`+(list.length>3000?`<tfoot><tr><td class="muted" colspan="${cols.length}${l10n('backtestLab.97')}`:'');
}

// analysis: the same run seen from several sides
const yearOf=t=>new Date((t+HALF)*1000).getUTCFullYear(),monthOf=t=>new Date((t+HALF)*1000).getUTCMonth();
// period returns of an equity curve: key(t) groups the days, each period runs from the previous period's last value
function periodReturns(curve,key,start){const out=new Map();let prev=start,cur=null,lastV=null;for(const [t,v] of curve){const k=key(t);if(k!==cur){if(cur!==null){out.set(cur,lastV/prev-1);prev=lastV;}cur=k;}lastV=v;}if(cur!==null)out.set(cur,lastV/prev-1);return out;}
function groupStats(trades,keyOf,order){
 const m=new Map();for(const t of trades){const k=keyOf(t);(m.get(k)||m.set(k,[]).get(k)).push(t);}
 const keys=order?order.filter(k=>m.has(k)):[...m.keys()];
 return keys.map(k=>{const a=m.get(k),w=a.filter(t=>t.ret>0),g=w.reduce((s,t)=>s+t.ret,0),l=-a.filter(t=>t.ret<=0).reduce((s,t)=>s+t.ret,0);return {k,n:a.length,win:w.length/a.length,avg:a.reduce((s,t)=>s+t.ret,0)/a.length,pf:l>0?g/l:(g>0?Infinity:null),bars:a.reduce((s,t)=>s+t.bars,0)/a.length};});
}
const panel=(title,sub,body)=>`<section class="lab-panel"><h4>${title}${sub?`<small>${sub}</small>`:''}</h4>${body}</section>`;
const statTable=(head,rows)=>`<table><thead><tr><th class="l">${head}${l10n('backtestLab.98')}${rows.map(r=>`<tr><td>${esc(r.k)}</td><td>${r.n}</td><td>${pctPlain(r.win)}</td><td class="${tone(r.avg)}">${pct(r.avg,2)}</td><td>${num(r.pf)}</td><td>${num(r.bars,1)}</td></tr>`).join('')||l10n('backtestLab.99')}</tbody></table>`;
function analysisHtml(res){
 const cap=res.o.capital,pc=res.portfolio.curve,hc=res.hold.curve,trades=allTrades(res),out=[];
 // 1. year by year against buy & hold
 const py=periodReturns(pc,yearOf,cap),hy=periodReturns(hc,yearOf,cap),ty=groupStats(res.portfolio.trades,t=>yearOf(t.entryTime));
 out.push(panel(l10n('backtestLab.100'),l10n('backtestLab.101'),`${l10n('backtestLab.102')}${[...py].map(([y,v])=>{const h=hy.get(y),t=ty.find(x=>x.k===y);return `<tr><td>${y}</td><td class="${tone(v)}">${pct(v)}</td><td class="${tone(h)}">${pct(h)}</td><td class="${tone(h==null?null:v-h)}">${pct(h==null?null:v-h)}</td><td>${t?.n||0}</td><td>${pctPlain(t?.win)}</td></tr>`;}).join('')}</tbody></table>`));
 // 2. monthly heat map of the portfolio
 const pm=periodReturns(pc,t=>yearOf(t)*12+monthOf(t),cap),years=[...new Set([...pm.keys()].map(k=>Math.floor(k/12)))];
 const heat=v=>{if(v==null)return '';const a=Math.min(1,Math.abs(v)/0.1);return `background:${v>=0?`rgba(38,166,154,${(0.12+a*0.55).toFixed(2)})`:`rgba(242,54,69,${(0.12+a*0.55).toFixed(2)})`}`;};
 out.push(panel(l10n('backtestLab.103'),l10n('backtestLab.104'),`<table class="lab-heat"><thead><tr><th></th>${Array.from({length:12},(_,m)=>`<th>${m+1}${l10n('backtestLab.105')}`).join('')}</tr></thead><tbody>${years.map(y=>`<tr><th>${y}</th>${Array.from({length:12},(_,m)=>{const v=pm.get(y*12+m);return `<td style="${heat(v)}">${v==null?'':(v*100).toFixed(1)}</td>`;}).join('')}</tr>`).join('')}</tbody></table>`));
 // 3. distribution of trade returns (all symbol trades)
 const bins=[[-Infinity,-0.2,l10n('backtestLab.106')],[-0.2,-0.1,'-20 ~ -10%'],[-0.1,-0.05,'-10 ~ -5%'],[-0.05,0,'-5 ~ 0%'],[0,0.05,'0 ~ 5%'],[0.05,0.1,'5 ~ 10%'],[0.1,0.2,'10 ~ 20%'],[0.2,0.5,'20 ~ 50%'],[0.5,Infinity,l10n('backtestLab.107')]];
 const counts=bins.map(([a,b])=>trades.filter(t=>t.ret>a&&t.ret<=b).length),maxC=Math.max(1,...counts);
 out.push(panel(l10n('backtestLab.108'),`${l10n('backtestLab.109')}${trades.length}${l10n('backtestLab.110')}`,`<table class="bars"><tbody>${bins.map(([a,,l],i)=>`<tr><td class="l">${l}</td><td class="bar"><div class="lab-bar"><i class="${a<0?'down':'up'}" style="left:0;width:${(counts[i]/maxC*100).toFixed(1)}%"></i></div></td><td>${counts[i]}</td><td>${trades.length?pctPlain(counts[i]/trades.length):'—'}</td></tr>`).join('')}</tbody></table>`));
 // 4. why trades ended, and 5. how long they were held
 out.push(panel(l10n('backtestLab.111'),l10n('backtestLab.112'),statTable(l10n('backtestLab.90'),groupStats(trades,t=>t.reason))));
 const HOLD=[[1,5,l10n('backtestLab.113')],[6,20,l10n('backtestLab.114')],[21,60,l10n('backtestLab.115')],[61,120,l10n('backtestLab.116')],[121,Infinity,l10n('backtestLab.117')]];
 out.push(panel(l10n('backtestLab.118'),l10n('backtestLab.112'),statTable(l10n('backtestLab.119'),groupStats(trades,t=>HOLD.find(([a,b])=>t.bars>=a&&t.bars<=b)?.[2]||'',HOLD.map(h=>h[2])))));
 // 6. entry year of every trade (does the signal still work lately?)
 out.push(panel(l10n('backtestLab.120'),l10n('backtestLab.112'),statTable(l10n('backtestLab.121'),groupStats(trades,t=>yearOf(t.entryTime),[...new Set(trades.map(t=>yearOf(t.entryTime)))].sort()))));
 // 7. best / worst symbols, and markets when the list mixes them
 const ranked=[...res.rows].filter(r=>r.count).sort((a,b)=>b.totalReturn-a.totalReturn),pick=a=>a.map(r=>`<tr data-symbol="${esc(r.symbol)}"><td class="sym"><b>${esc(r.symbol)}</b>${r.name?`<small>${esc(r.name)}</small>`:''}</td><td>${r.count}</td><td class="${tone(r.totalReturn)}">${pct(r.totalReturn)}</td><td class="${tone(r.excess)}">${pct(r.excess)}</td></tr>`).join('');
 const top=ranked.slice(0,8),bottom=ranked.length>8?ranked.slice(-Math.min(8,ranked.length-8)).reverse():[];
 out.push(panel(l10n('backtestLab.122'),l10n('backtestLab.123'),`${l10n('backtestLab.124')}${pick(top)}${bottom.length?`<tr><td colspan="4" class="muted">…</td></tr>${pick(bottom)}`:''}</tbody></table>`));
 const markets=groupStats(trades,t=>isKr(t.symbol)?l10n('backtestLab.125'):l10n('backtestLab.126'));
 if(markets.length>1)out.push(panel(l10n('backtestLab.127'),l10n('backtestLab.112'),statTable(l10n('backtestLab.128'),markets)));
 return out.join('');
}
function checkHtml(res){
 const li=a=>a.length?`<ul>${a.join('')}</ul>`:l10n('backtestLab.129');
 const rp=res.repaint.map(r=>r.error?`<li class="bad">${esc(r.symbol)}${l10n('backtestLab.130')}${esc(r.error)})</li>`:r.changed.length?`<li class="bad">${esc(r.symbol)}: ${r.checked}${l10n('backtestLab.131')}${new Set(r.changed.map(c=>c.time)).size}${l10n('backtestLab.132')}${r.changed.slice(0,4).map(c=>`${date(c.time)} ${esc(c.title)}${l10n('backtestLab.133')}${c.live?l10n('backtestLab.135'):l10n('backtestLab.136')}${l10n('backtestLab.134')}${c.full?l10n('backtestLab.135'):l10n('backtestLab.136')})`).join(', ')}</li>`:`<li class="ok">${esc(r.symbol)}: ${r.checked}${l10n('backtestLab.137')}`);
 const ofList=(a,f)=>a.slice(0,200).map(f).join('')+(a.length>200?`${l10n('backtestLab.138')}${a.length-200}${l10n('backtestLab.139')}`:'');
 const o=res.o;
 return `${l10n('backtestLab.140')}${res.repaint.length?li(rp):l10n('backtestLab.157')}${l10n('backtestLab.141')}${res.missing.length})</h4>${li([ofList(res.missing,m=>`<li>${esc(m.symbol)} — ${esc(m.have)}</li>`)].filter(Boolean))}
 ${res.missing.length?l10n('backtestLab.158'):''}${l10n('backtestLab.142')}${res.failed.length})</h4>${li([ofList(res.failed,f=>`<li class="bad">${esc(f.symbol)} — ${esc(f.error)}</li>`)].filter(Boolean))}
 ${res.notices.size?`${l10n('backtestLab.159')}${li([...res.notices].slice(0,20).map(n=>`<li>${esc(n)}</li>`))}`:''}${l10n('backtestLab.143')}${esc(res.indicatorName)}${l10n('backtestLab.144')}${res.entryT.map(esc).join(', ')}${l10n('backtestLab.145')}${res.exitT.map(esc).join(', ')||l10n('backtestLab.136')}${l10n('backtestLab.146')}${esc(res.universe)} · ${res.symbols.length}${l10n('backtestLab.147')}${res.rows.length}${l10n('backtestLab.148')}${o.fill==='close'?l10n('backtestLab.160'):l10n('backtestLab.161')}${l10n('backtestLab.149')}${o.feePct}${l10n('backtestLab.150')}${o.slippagePct}${l10n('backtestLab.151')}${o.stopLossPct?`${l10n('backtestLab.162')}${o.stopLossPct}%`:''}${o.takeProfitPct?`${l10n('backtestLab.163')}${o.takeProfitPct}%`:''}${o.maxHoldBars?`${l10n('backtestLab.164')}${o.maxHoldBars}${l10n('backtestLab.165')}`:''}${l10n('backtestLab.152')}${WARMUP}${l10n('backtestLab.153')}${won(o.capital)}${l10n('backtestLab.154')}${o.maxPositions}${l10n('backtestLab.155')}${o.weightPct}${l10n('backtestLab.156')}`;
}
// CSV: the table on screen (symbols / trades), or on 분석 the daily equity of both curves
function csv(){
 if(!last)return;
 const cell=c=>{const s=String(c??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;},write=(name,rows)=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));
  a.download=`${l10n('backtestLab.166')}${name}_${today()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);};
 const p3=v=>v==null||!Number.isFinite(v)?'':+(v*100).toFixed(3);
 const tradeLine=t=>[t.symbol,nameOf(t.symbol),date(t.entryTime),+t.entryPrice.toFixed(4),t.open?'':date(t.exitTime),+t.exitPrice.toFixed(4),t.bars,p3(t.ret),t.pnl==null?'':Math.round(t.pnl),t.reason,t.open?l10n('backtestLab.167'):''];
 const tradeHead=[l10n('backtestLab.31'),l10n('backtestLab.168'),l10n('backtestLab.84'),l10n('backtestLab.85'),l10n('backtestLab.86'),l10n('backtestLab.87'),l10n('backtestLab.88'),l10n('backtestLab.169'),l10n('backtestLab.89'),l10n('backtestLab.90'),l10n('backtestLab.170')];
 if(tab==='symbols'){const list=filtered(sorted(last.rows,SYMBOL_COLS));
  write(l10n('backtestLab.171'),[[l10n('backtestLab.31'),l10n('backtestLab.168'),l10n('backtestLab.74'),l10n('backtestLab.172'),l10n('backtestLab.169'),l10n('backtestLab.173'),l10n('backtestLab.174'),l10n('backtestLab.175'),l10n('backtestLab.80'),l10n('backtestLab.176'),l10n('backtestLab.177'),l10n('backtestLab.178'),l10n('backtestLab.179')],
   ...list.map(r=>[r.symbol,r.name,r.count,p3(r.winRate),p3(r.totalReturn),p3(r.buyHold),p3(r.excess),p3(r.avgReturn),r.profitFactor===Infinity?'inf':r.profitFactor==null?'':+r.profitFactor.toFixed(3),p3(r.maxDrawdown),r.avgBars==null?'':+r.avgBars.toFixed(1),p3(r.exposure),r.trades.at(-1)?date(r.trades.at(-1).entryTime):''])]);}
 else if(tab==='trades')write($('labTradeMode').value==='all'?l10n('backtestLab.180'):l10n('backtestLab.181'),[tradeHead,...filtered(sorted(tradeRows(),TRADE_COLS)).map(tradeLine)]);
 else if(tab==='analysis'&&last.final){const h=new Map(last.hold.curve);write(l10n('backtestLab.182'),[[l10n('backtestLab.183'),l10n('backtestLab.184'),l10n('backtestLab.77')],...last.portfolio.curve.map(([t,v])=>[date(t),Math.round(v),h.has(t)?Math.round(h.get(t)):''])]);}
}
async function openChart(symbol){const r=await window.backtestLab.chart({symbol,...(isKr(symbol)?{exchange:'KRX'}:{})});status(r?.ok?`${symbol}${l10n('backtestLab.185')}`:(r?.error?.message||l10n('backtestLab.186')));}

// ---------- wiring ----------
function bind(){
 $('labRun').onclick=()=>void run();
 $('labStop').onclick=()=>{if(running){running.stop=true;$('labStop').disabled=true;$('labProgressText').textContent=l10n('backtestLab.187');}};
 document.querySelector('.lab-tabs').addEventListener('click',e=>{const b=e.target.closest('[role=tab]');if(!b)return;tab=b.dataset.tab;sort=tab==='trades'?{key:'entryTime',asc:false}:{key:'totalReturn',asc:false};renderTab();});
 $('labFilter').oninput=()=>renderTab();$('labCsv').onclick=csv;$('labTradeMode').onchange=()=>renderTab();
 const rowClick=e=>{
  const th=e.target.closest('th[data-sort]');if(th){const k=th.dataset.sort;sort=sort.key===k?{key:k,asc:!sort.asc}:{key:k,asc:k==='symbol'};renderTab();return;}
  const open=e.target.closest('[data-open]');if(open){void openChart(open.dataset.open);return;}
  const tr=e.target.closest('tr[data-symbol]');if(tr){for(const x of document.querySelectorAll('tr.sel'))x.classList.remove('sel');tr.classList.add('sel');}
 };
 for(const host of [$('labTable'),$('labAnalysis')]){host.addEventListener('click',rowClick);host.addEventListener('dblclick',e=>{const tr=e.target.closest('tr[data-symbol]');if(tr)void openChart(tr.dataset.symbol);});}
 $('labChart').addEventListener('mousemove',chartHover);$('labChart').addEventListener('mouseleave',()=>{$('labTip').hidden=true;});
 new ResizeObserver(()=>drawChart()).observe($('labChart'));
 addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))void run();if(e.key==='Escape'&&running)$('labStop').click();});
 initDrop();
 window.backtestLab.onApply?.(p=>void applyPreset(p));
}
async function start(){
 bind();initDates();initRules();
 try{const r=await window.backtestLab.context();if(r?.ok)ctx={...ctx,...r.data};}catch{}
 initUniverse();status(ctx.version?`Penny Chart ${ctx.version}`:'');
 await initIndicators();
 if(ctx.preset)await applyPreset(ctx.preset);
}
window.backtestLabState=()=>last;window.backtestLabApply=p=>applyPreset(p); // for checks from devtools
void start();
