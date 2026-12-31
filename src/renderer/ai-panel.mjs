import {t as l10n} from "./i18n.mjs";
import {initAiGuide,aiPlaceholder} from './ai-guide.mjs';
import {readPresets} from './ai-presets.mjs';
import {expandCommand,COMMANDS} from './ai-commands.mjs';
import {initModelPicker} from './ai-model-picker.mjs';
import {initAttachments} from './ai-attach.mjs';
import {readHistory,writeHistory,initAiHistory} from './ai-history.mjs';
// AI analysis panel: asks the locally installed Claude Code / Codex CLI about the current chart.
// The CLI also gets the openalgo MCP tools (candles, quotes, screenshot, open chart…).
const $=s=>document.querySelector(s);
const ENGINE_KEY='desktop.ai.engine';

const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Small markdown subset: headings, bold, inline code, bullets.
const md=text=>esc(text).replace(/^### (.*)$/gm,'<b class="ai-h">$1</b>').replace(/^## (.*)$/gm,'<b class="ai-h">$1</b>').replace(/^# (.*)$/gm,'<b class="ai-h">$1</b>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/^\s*[-*] /gm,'• ');
function contextBlock(){if(window.pennyContext){const d=window.pennyContext;return l10n("ui.eaf97e2bbe1b")+JSON.stringify({symbol:d.symbol,name:d.name,exchange:d.exchange,interval:d.interval,sample:d.sample,paneId:d.paneId})+l10n("ui.896a97610f37")+JSON.stringify(d.bars)+l10n("ui.304cc1b392a4")+JSON.stringify(d.result)+l10n("ui.ba5e90421798");}if(window.desktopWindow?.panelOnly)return l10n("ui.381dcf903b08");
 try{const {provider,sample,chart,bars}=window.agentBridge.chartContext(150);
  const kst=t=>new Date(t*1000+9*3600000).toISOString().slice(0,16).replace('T',' ');
  const csv=bars.map(b=>[kst(b.t),b.o,b.h,b.l,b.c,b.v].join(',')).join('\n');
  return l10n("ui.fe9838583eb8",{p0:(provider),p1:(sample?l10n("ui.9b5b6aa23070"):''),p2:(JSON.stringify(chart)),p3:(bars.length),p4:(l10n("menus.f8f3213b22d4")),p5:(chart.interval),p6:(csv)});
 }catch(e){return l10n("ui.238deeb0590a")+e.message;}
}
function buildPrompt(question,history=[],engine){
 const guidance=engine==='grok-cli'?['현재 차트 자료와 질문에 근거해 분석을 글로 답하세요. 데이터가 부족하면 어느 범위가 필요한지 밝히세요.']:[
  l10n("ui.b32bd19d09bc"),l10n("ui.aec637c1f273"),l10n("ui.e6b79ecfc7b4"),l10n("ui.72639d530ccc")];
 return [l10n("ui.0cce31380b9a"),...guidance,
  contextBlock(),window.aiRange?.scopeText?.()||'',history.length?l10n("ui.dbdf4d202106")+history.map(h=>l10n("ui.87103650a520")+h.q+l10n("ui.b1d27a4531c3")+h.a).join('\n\n'):'',l10n("ui.61f0bdd65adb")+question].filter(Boolean).join('\n\n');
}
export function initAiPanel(){
 const log=$('#aiLog'),input=$('#aiInput'),send=$('#aiSend'),stop=$('#aiStop'),engine=$('#aiEngine');
 // typing "/" lists every slash command (grouped); a click fills it in
 {const menu=document.createElement('div');menu.id='aiSlashMenu';menu.hidden=true;menu.setAttribute('role','listbox');input.closest('.ai-compose-box')?.append(menu);
  const paint=()=>{const v=input.value;if(!/^\/\S*$/.test(v)){menu.hidden=true;return;}const q=v.slice(1);let lastGroup='';menu.replaceChildren();
   for(const [name,c] of Object.entries(COMMANDS)){if(q&&!name.includes(q)&&!c.label.includes(q))continue;if(c.group!==lastGroup){lastGroup=c.group;const h=document.createElement('div');h.className='slash-group';h.textContent=c.group;menu.append(h);}
    const b=document.createElement('button');b.type='button';b.setAttribute('role','option');const n=document.createElement('b');n.textContent='/'+name;const d=document.createElement('span');d.textContent=c.help;b.append(n,d);b.onmousedown=e=>e.preventDefault();b.onclick=()=>{input.value='/'+name+' ';menu.hidden=true;input.focus();};menu.append(b);}
   menu.hidden=!menu.children.length;};
  input.addEventListener('input',paint);input.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){menu.hidden=true;e.stopPropagation();}});input.addEventListener('blur',()=>setTimeout(()=>{menu.hidden=true;},120));}
 let current=null,answer=null,raw='',question='',activity=null,follow=true,contextKey='';const history=[],conversations=new Map();
 // images sent earlier in this conversation: every run is a fresh CLI process that only gets the text history, so they are sent again
 // with each later question (newest kept, up to the 5-file limit). Memory only: they are not saved with the conversation history.
 let images=[];
 const isImage=f=>/^image\//.test(String(f.type||''))||/\.(png|jpe?g|gif|webp)$/i.test(String(f.name||''));
 const sameFile=(a,b)=>a.name===b.name&&a.size===b.size;
 function setContext(d){const key=d.exchange+':'+d.symbol;if(current&&key!==contextKey){$('#aiComposeStatus').textContent=l10n("ui.70506a7694fc");return false;}if(key!==contextKey){if(contextKey)conversations.set(contextKey,{nodes:[...log.childNodes],history:[...history],draft:input.value,images});const saved=conversations.get(key);log.replaceChildren(...(saved?.nodes||[]));history.splice(0,history.length,...(saved?.history||[]));images=saved?.images||[];input.value=saved?.draft||'';contextKey=key;queueMicrotask(()=>window.dispatchEvent(new Event('ai:context')));}window.pennyContext=structuredClone(d);$('#aiChartContext').textContent=d.symbol+' · '+d.interval+l10n("ui.e47968416565");return true;}
 function exportConversation(key=contextKey){const state=key===contextKey?{nodes:[...log.childNodes],history:[...history],draft:input.value}:conversations.get(key);if(!state)return {key,history:[],messages:[],draft:''};return {key,history:state.history,messages:state.nodes.map(n=>({role:n.className||'ai-msg ai-bot',text:n.textContent||''})),draft:state.draft};}
 function importConversation(state){if(!state||typeof state.key!=='string'||!Array.isArray(state.messages)||!Array.isArray(state.history))return false;const nodes=state.messages.slice(-80).map(m=>{const n=document.createElement('div');n.className='ai-msg '+(String(m.role).includes('ai-user')?'ai-user':'ai-bot');n.textContent=String(m.text||'').slice(0,100000);return n;});const next={nodes,history:state.history.slice(-8).map(h=>({q:String(h.q||'').slice(0,20000),a:String(h.a||'').slice(0,14000)})),draft:String(state.draft||'').slice(0,20000)};conversations.set(state.key,next);if(state.key===contextKey&&!current){log.replaceChildren(...nodes);history.splice(0,history.length,...next.history);input.value=next.draft;}return true;}
 // conversations survive restarts: saved per symbol when an answer finishes (viewer: ai-history.mjs), restored here
 function persist(){if(!contextKey)return;const st=exportConversation();const all=readHistory();const messages=st.messages.filter(m=>!String(m.role).includes('ai-activity')&&m.text);if(!messages.length){delete all[contextKey];}else{const c=window.pennyContext||{};all[contextKey]={key:contextKey,updated:Date.now(),messages:messages.slice(-80),history:st.history,ctx:{symbol:c.symbol,exchange:c.exchange,name:c.name,interval:c.interval,paneId:c.paneId}};}writeHistory(all);}
 for(const e of Object.values(readHistory()))importConversation({key:e.key,messages:e.messages,history:e.history,draft:''});
 log.addEventListener('scroll',()=>{follow=log.scrollHeight-log.scrollTop-log.clientHeight<80;});
 const scroll=()=>{if(follow)log.scrollTop=log.scrollHeight;};
 try{engine.value=localStorage.getItem(ENGINE_KEY)||'opencode';}catch{}
 const renderPresets=()=>{ $('#aiPresets').replaceChildren();for(const [label,text] of readPresets()){const b=document.createElement('button');b.type='button';b.textContent=label;b.title=(COMMANDS[text.replace(/^\//,'')]?.help||text);b.onclick=()=>{if(current){$('#aiComposeStatus').textContent=l10n("ui.31448aae1fe7");return;}input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(text.length,text.length);$('#aiComposeStatus').textContent=l10n("ui.315b751e12ff");};$('#aiPresets').append(b);}};renderPresets();window.addEventListener('ai:presets',renderPresets);initAiGuide();
 const add=(cls,html)=>{const el=document.createElement('div');el.className='ai-msg '+cls;el.innerHTML=html;log.append(el);scroll();return el;};
 const att=initAttachments({anchor:$('#aiTab .ai-compose-spacer'),input,host:input.closest('.ai-compose-box'),notify:t=>{$('#aiComposeStatus').textContent=t;}});
 let extraFiles=null;
 const busy=on=>{input.closest('.ai-compose-box')?.classList.toggle('ai-working',on);send.disabled=on;stop.hidden=!on;input.disabled=false;input.placeholder=on?l10n("ui.0920c1eb97e1"):aiPlaceholder();input.setAttribute('aria-busy',String(on));picker.setBusy();};
 async function refreshStatus(){
  const r=await window.tossDesk.aiStatus();if(!r.ok){$('#aiComposeStatus').textContent=r.error.message;return;}
  await picker.update(r.data);
  window.dispatchEvent(new CustomEvent('ai:status',{detail:r.data}));
 }
 const picker=initModelPicker({onChange:refreshStatus,isBusy:()=>!!current});
 void refreshStatus();
 window.tossDesk.onAiSettings(()=>void refreshStatus());
 async function ask(){
  if(current)return;
  const q=input.value.trim()||(extraFiles||att.has()?l10n("ui.d2aa1afdb904"):'');if(!q)return;
  const files=extraFiles||(att.has()?att.take():{payload:[],names:[]});extraFiles=null;
  const runId=crypto.randomUUID();current=runId;window.aiRun={id:runId,at:Date.now(),label:/^\/\S+/.test(q)?q.match(/^\/\S+/)[0]:q.replace(/\s+/g,' ').slice(0,14)};raw='';question=q;follow=true;input.value='';busy(true);
  const expanded=expandCommand(q);const sentImages=files.payload.filter(isImage),others=files.payload.filter(f=>!isImage(f));
  const room=Math.max(0,5-files.payload.length),earlier=room?images.filter(e=>!sentImages.some(f=>sameFile(f,e))).slice(-room).map(f=>({...f,earlier:true})):[];
  images=[...images.filter(e=>!sentImages.some(f=>sameFile(f,e))),...sentImages].slice(-5);
  const thumbs=sentImages.length?'<div class="ai-att-imgs">'+sentImages.map(f=>'<img src="data:'+esc(String(f.type||'image/png'))+';base64,'+f.data+'" alt="'+esc(f.name)+'" title="'+esc(f.name)+'">').join('')+'</div>':'';
  add('ai-user',esc(q)+thumbs+(others.length?`<div class="ai-att-names">${l10n("ui.2b7757ed4820")} `+others.map(f=>esc(f.name)).join(', ')+'</div>':''));activity=add('ai-activity',`<details><summary>${l10n("ui.72ce95910bcf")}</summary><div class="ai-activity-lines"></div></details>`);answer=add('ai-bot','<span class="ai-wait">'+({codex:'Codex',claude:'Claude',opencode:l10n("ui.792f29b079ee"),grok:'Grok API','grok-cli':'Grok CLI'}[engine.value])+` ${l10n("ui.542408ec6b21")}</span>`);
  const r=await window.tossDesk.aiRun({engine:engine.value,runId,prompt:buildPrompt(expanded||q,history.slice(-4),engine.value),attachments:[...files.payload,...earlier]});
  if(!r.ok){answer.innerHTML='<span class="ai-err">'+esc(r.error.message)+'</span>';current=null;busy(false);window.dispatchEvent(new CustomEvent('ai:answer',{detail:{runId,html:answer.innerHTML,done:true}}));}
 }
 window.tossDesk.onAiEvent(({runId,type,text})=>{
  if(runId!==current||!answer)return;const shown=answer;
  if(type==='text'){raw+=text;answer.innerHTML=md(raw);}
  else if(type==='status'){const line=document.createElement('div');line.textContent=text;activity?.querySelector('.ai-activity-lines').append(line);}
  else if(type==='log'){if(!raw)answer.innerHTML=`<span class="ai-wait">${l10n("ui.2b23718c9f6a")} `+esc(text.trim().split(/\r?\n/).pop().slice(0,120))+'</span>';}
  else if(type==='error'){add('ai-sys ai-err',esc(text));}
  else if(type==='meta'){const line=document.createElement('div');line.textContent=text;activity?.querySelector('.ai-activity-lines').append(line);}
  else if(type==='done'){if(!raw&&answer.querySelector('.ai-wait'))answer.innerHTML='<span class="ai-err">'+esc(text||l10n("ui.dbd5b0b3e92a"))+'</span>';else if(text)add('ai-sys',esc(text));if(raw)history.push({q:question,a:raw.slice(-14000)});if(history.length>8)history.shift();current=null;answer=null;window.aiRun=null;busy(false);persist();scroll();}
  scroll();
  // The top AI bar (ai-bar.mjs) mirrors the same answer.
  window.dispatchEvent(new CustomEvent('ai:answer',{detail:{runId,html:shown.innerHTML,done:type==='done'}}));
 });
 send.onclick=ask;stop.onclick=()=>{if(current)void window.tossDesk.aiCancel({runId:current});};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask();}};
 $('#aiClear').onclick=()=>{if(!current){log.replaceChildren();history.length=0;images=[];persist();}};
 // a thumbnail in the chat opens larger on click
 log.addEventListener('click',e=>{const im=e.target.closest?.('.ai-att-imgs img');if(im)im.classList.toggle('big');});
 {const toggle=document.createElement('button');toggle.type='button';toggle.id='aiHistoryToggle';toggle.className='large';toggle.textContent=l10n("ui.4d7051ea3390");toggle.title=l10n("ui.85f68886d374");$('#aiClear').before(toggle);
  initAiHistory({tab:$('#aiTab'),toggle,currentKey:()=>contextKey,openConversation:key=>{const e=readHistory()[key];if(!e?.ctx?.symbol||key===contextKey)return;
   if(current){$('#aiComposeStatus').textContent=l10n("ui.92b99f285979");return;}
   // bars are not stored; the AI fetches fresh candles through its chart tools
   setContext({...e.ctx,bars:[],result:null,sample:false,message:''});window.dispatchEvent(new Event('ai:context'));}});}
 // ask(text) is used by the top AI bar: same run, same history, shown in this tab too. Returns the run id (null when busy).
 return {refreshStatus,picker,setContext,exportConversation,importConversation,getContext:()=>window.pennyContext,ask:(text,files)=>{if(current||!String(text||'').trim())return null;input.value=String(text);extraFiles=files?.payload?.length?files:null;void ask();return current;},stop:()=>{if(current)void window.tossDesk.aiCancel({runId:current});},busy:()=>!!current};
}
