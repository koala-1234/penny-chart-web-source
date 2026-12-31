import {t as l10n} from "./i18n.mjs";
// Floating AI: a small translucent button that floats over the whole app (drag it anywhere; the spot is remembered).
// Click (or Ctrl+J) → it turns solid and opens a panel with three modes:
//   질문·지시   - the AI tab's own run (same engine, history and chart tools); the answer streams here and stays in the AI tab
//   종목 찾기   - runAiTask('search'): the AI lists symbols (show_symbols) → click one to open its chart
//   스크리닝    - runAiTask('screen'): the AI writes a formula and starts the screener window
// Typing a single word also lists matching symbols (pick one with ↑↓ and Enter); "/" lists the AI slash commands.
import {searchUniverse} from './universe.mjs';
import {COMMANDS} from './ai-commands.mjs';
import {runAiTask,engineName,taskEngine} from './ai-tasks.mjs';
const POS_KEY='desktop.aiFloat.pos',MODE_KEY='desktop.aiFloat.mode';
const MODES=[['ask',l10n("ui.a36597648fba"),l10n("ui.33e5aaf64113")],['search',l10n("ui.b5ca4b325a68"),l10n("ui.989e8f2a1253")],['screen',l10n("ui.097fae0e7ef6"),l10n("ui.a5fc068c97da")]];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
export function initAiBar(aiPanel){
 if(document.querySelector('#aiFloat')||window.desktopWindow?.panelOnly)return null;
 const root=document.createElement('div');root.id='aiFloat';root.className='collapsed';
 root.innerHTML=`<button type="button" class="af-orb" title="${l10n("ui.69f6600c220a")}" aria-label="${l10n("ui.56a927219dd8")}"><img src="./assets/penny-ai.png" alt="" draggable="false"></button>`+
  '<section class="af-panel" hidden role="dialog" aria-label="AI"><header class="af-head"><div class="af-modes" role="tablist">'+MODES.map(([id,label])=>'<button type="button" data-mode="'+id+'" role="tab">'+label+'</button>').join('')+`</div><button type="button" class="af-min" title="${l10n("ui.f3ed19f65806")}" aria-label="${l10n("ui.0d2c2495e11a")}">—</button></header>`+
  '<div class="af-body" aria-live="polite"></div><div class="af-suggest" hidden role="listbox"></div>'+
  `<div class="af-input"><input type="text" autocomplete="off" spellcheck="false" aria-label="${l10n("ui.407b5928d409")}"><button type="button" class="af-send" title="${l10n("ui.bb93922dcb8c")}">↑</button></div>`+
  `<footer class="af-foot"><span class="af-engine"></span><button type="button" data-act="stop" hidden>${l10n("ui.9cb606b22df4")}</button><button type="button" data-act="tab">${l10n("ui.093f172ab4d8")}</button></footer></section>`;
 document.body.append(root);
 const orb=root.querySelector('.af-orb'),panel=root.querySelector('.af-panel'),body=root.querySelector('.af-body'),suggestBox=root.querySelector('.af-suggest'),input=root.querySelector('input'),stopBtn=root.querySelector('[data-act="stop"]');
 let mode=load(MODE_KEY,'ask'),items=[],pick=-1,askRun=null,task=null,taskState=null;
 if(!MODES.some(m=>m[0]===mode))mode='ask';
 // ---- position: the orb's top-left corner, kept inside the window; the panel opens toward the roomier side ----
 const place=(x,y)=>{const w=innerWidth,h=innerHeight;x=Math.max(6,Math.min(w-94,x));y=Math.max(44,Math.min(h-94,y));root.style.left=x+'px';root.style.top=y+'px';
  root.classList.toggle('open-left',x>w/2);root.classList.toggle('open-up',y>h/2);return {x,y};};
 let pos=load(POS_KEY,null);pos=place(pos?.x??innerWidth-130,pos?.y??innerHeight-160);
 addEventListener('resize',()=>{pos=place(pos.x,pos.y);});
 let drag=null;
 orb.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={sx:e.clientX,sy:e.clientY,x:pos.x,y:pos.y,moved:false};orb.setPointerCapture(e.pointerId);});
 orb.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;if(!drag.moved&&Math.hypot(dx,dy)<5)return;drag.moved=true;root.classList.add('dragging');pos=place(drag.x+dx,drag.y+dy);});
 orb.addEventListener('pointerup',()=>{if(!drag)return;const moved=drag.moved;drag=null;root.classList.remove('dragging');if(moved)save(POS_KEY,pos);else toggle();});
 // ---- open / close ----
 const isOpen=()=>!panel.hidden;
 function open(){panel.hidden=false;root.classList.remove('collapsed');paintModes();if(!body.childElementCount)hint();input.focus();}
 function close(){panel.hidden=true;root.classList.add('collapsed');items=[];paintSuggest();}
 function toggle(){isOpen()?close():open();}
 root.querySelector('.af-min').onclick=close;
 function paintModes(){for(const b of root.querySelectorAll('[data-mode]')){const on=b.dataset.mode===mode;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));}
  input.placeholder=MODES.find(m=>m[0]===mode)[2];root.querySelector('.af-engine').textContent=mode==='ask'?l10n("ui.43d6a292ba18"):engineName(taskEngine());}
 root.querySelector('.af-modes').onclick=e=>{const b=e.target.closest('[data-mode]');if(!b)return;mode=b.dataset.mode;save(MODE_KEY,mode);paintModes();if(!askRun&&taskState?.status!=='running')hint();input.focus();suggest();};
 function hint(){body.innerHTML='<p class="af-hint">'+{ask:l10n("ui.bdb3555c2177"),search:l10n("ui.fcbb508ad0e4"),screen:l10n("ui.f506d3f45133")}[mode]+'</p>';}
 // ---- suggestions while typing: symbols for a single word, slash commands in 질문·지시 ----
 function suggest(){
  const q=input.value.trim();items=[];
  if(q.startsWith('/')&&mode==='ask'){const w=q.slice(1).split(/\s/)[0];for(const [name,c] of Object.entries(COMMANDS))if(name.startsWith(w)||c.label?.includes(w))items.push({kind:'command',text:'/'+name,label:'/'+name,help:c.help||c.label||''});items=items.slice(0,7);}
  else if(q&&!/\s/.test(q)&&mode!=='screen')items=searchUniverse(q,5).map(h=>({kind:'symbol',entry:h,label:h.name&&h.name!==h.symbol?h.name:h.symbol,help:h.symbol+(h.exchange?' · '+h.exchange:'')}));
  pick=-1;paintSuggest();}
 function paintSuggest(){suggestBox.innerHTML=items.map((it,i)=>'<button type="button" class="af-item'+(i===pick?' active':'')+'" data-i="'+i+'"><b>'+(it.kind==='symbol'?l10n("ui.06c8ed229746"):l10n("ui.38f783238ee7"))+'</b><span>'+esc(it.label)+'</span><small>'+esc(it.help)+'</small></button>').join('');suggestBox.hidden=!items.length;}
 suggestBox.addEventListener('mousedown',e=>e.preventDefault());
 suggestBox.onclick=e=>{const b=e.target.closest('[data-i]');if(b)useItem(items[Number(b.dataset.i)]);};
 function useItem(it){if(!it)return;if(it.kind==='symbol'){void window.openChartSymbol?.(it.entry);input.value='';suggest();return;}input.value=it.text+' ';suggest();input.focus();}
 // ---- send ----
 function send(){const text=input.value.trim();if(pick>=0&&items[pick]){useItem(items[pick]);return;}if(!text)return;
  input.value='';suggest();
  if(mode==='ask'){askNow(text);return;}
  if(task&&taskState?.status==='running')task.cancel();
  body.replaceChildren();taskState={kind:mode,text,status:'running',lines:[],items:null,message:''};const state=taskState;
  try{task=runAiTask(mode,text,ev=>{if(taskState!==state)return;if(ev.type==='status')state.lines.push(ev.text);else if(ev.type==='error')state.message=ev.text;else if(ev.type==='done'){state.status='done';if(!state.items&&!state.screened&&!state.message)state.message=(ev.raw||'').trim().slice(0,600)||l10n("ui.82f7889e0152");}paintTask();});}
  catch(e){state.status='done';state.message=e.message;}
  paintTask();}
 // 질문·지시 keeps a running thread in this window (same conversation as the AI tab), so follow-ups read naturally
 function askNow(text,{title}={}){
  const id=aiPanel.ask?.(text);if(!id){const p=document.createElement('p');p.className='af-err';p.textContent=l10n("ui.8a5c8d95032d");body.append(p);body.scrollTop=body.scrollHeight;return false;}
  if(!body.querySelector('.af-turn'))body.replaceChildren();askRun=id;const turn=document.createElement('div');turn.className='af-turn';turn.innerHTML=`<div class="af-q"></div><div class="af-answer"><span class="ai-wait">${l10n("ui.1f7196daa954")}</span></div>`;turn.querySelector('.af-q').textContent=title||text;
  body.append(turn);while(body.querySelectorAll('.af-turn').length>12)body.querySelector('.af-turn').remove();body.scrollTop=body.scrollHeight;stopBtn.hidden=false;return true;}
 function paintTask(){const s=taskState;if(!s)return;const running=s.status==='running';stopBtn.hidden=!running&&!askRun;
  let html='<div class="af-q">'+esc(s.text)+'</div>';
  if(s.items)html+=`<div class="af-caption">${l10n("ui.ae8c376c9a48")} `+s.items.length+l10n("ui.e5021f73f33d")+esc(s.title)+'</div><div class="af-symbols">'+s.items.map((x,i)=>'<button type="button" class="af-sym" data-sym="'+i+'"><b>'+esc(x.name)+'</b><small>'+esc(x.symbol)+'</small><span>'+esc(x.reason)+'</span></button>').join('')+'</div>';
  else html+='<div class="af-answer">'+(running?'<span class="ai-wait">'+(s.kind==='search'?l10n("ui.caec5edff1ce"):l10n("ui.bbbe65c95e3d"))+'</span>':'')+s.lines.slice(-3).map(l=>'<div class="af-line">'+esc(l)+'</div>').join('')+(s.message?'<div class="af-msg">'+esc(s.message)+'</div>':'')+'</div>';
  body.innerHTML=html;}
 body.addEventListener('click',e=>{const b=e.target.closest('[data-sym]');if(b&&taskState?.items){const x=taskState.items[Number(b.dataset.sym)];void window.openChartSymbol?.({symbol:x.symbol,name:x.name,exchange:x.exchange,market:x.market});}});
 window.addEventListener('ai:symbols',e=>{if(taskState?.kind!=='search'||taskState.status!=='running')return;taskState.items=e.detail.items;taskState.title=e.detail.title;paintTask();});
 window.addEventListener('ai:screener',e=>{if(taskState?.kind!=='screen'||taskState.status!=='running')return;taskState.screened=true;taskState.message=l10n("ui.04b33e3814b4")+e.detail.title+l10n("ui.ec865360f0a1")+e.detail.described;paintTask();});
 window.addEventListener('ai:answer',e=>{const d=e.detail;if(!askRun||d.runId!==askRun)return;const all=body.querySelectorAll('.af-answer'),a=all[all.length-1];if(a)a.innerHTML=d.html;body.scrollTop=body.scrollHeight;if(d.done){askRun=null;stopBtn.hidden=taskState?.status!=='running';}});
 stopBtn.onclick=()=>{if(askRun)aiPanel.stop?.();if(task&&taskState?.status==='running')task.cancel();};
 root.querySelector('[data-act="tab"]').onclick=()=>void window.desk?.selectTab?.('ai');
 root.querySelector('.af-send').onclick=send;
 input.addEventListener('input',suggest);
 input.addEventListener('keydown',e=>{if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();if(items.length){items=[];paintSuggest();}else close();return;}
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&items.length){e.preventDefault();const n=items.length+1;pick=(pick+1+(e.key==='ArrowDown'?1:-1)+n)%n-1;paintSuggest();return;}// -1 = the typed text itself
  if(e.key==='Enter'){e.preventDefault();send();}});
 document.addEventListener('keydown',e=>{if(e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.key==='j'||e.key==='J')&&!document.querySelector('dialog[open]')){e.preventDefault();if(isOpen()&&document.activeElement===input)close();else open();}});
 paintModes();
 // used by the symbol right-click menu (symbol-ai.mjs): ask in 질문·지시 mode, roomier window for a longer conversation
 const toAsk=()=>{mode='ask';save(MODE_KEY,mode);paintModes();open();root.classList.add('roomy');};
 const ask=(text,opts)=>{toAsk();return askNow(text,opts);};
 const prefill=text=>{toAsk();input.value=text;input.focus();input.setSelectionRange(text.length,text.length);suggest();};
 return {open,close,toggle,isOpen,ask,prefill,element:root};
}
