// TradingAgents window: twelve agents (4 analysts, bull/bear debate, research manager, trader, 3-way risk debate, portfolio manager)
// run in main (trading-agents:run) and stream their text here as trading-agents:event. This page only shows them.
// Every text from a model or a report file goes through markdown() below, which escapes all HTML before adding its own tags.
import {t,language} from './i18n.mjs';
import {initSymbolPicker} from './ta-symbol.mjs';
import {createInputs,inputSummaryHtml} from './ta-inputs.mjs';
let picker=null,inputs=null;
const $=s=>document.querySelector(s);
const ANALYSTS=['market','social','news','fundamentals'];
const STAGES=[['analysts',ANALYSTS],['debate',['bull','bear']],['research',['researchManager']],['trader',['trader']],['risk',['aggressive','conservative','neutral']],['decision',['portfolioManager']]];
const AGENTS=STAGES.flatMap(([,list])=>list),RATINGS=['Buy','Overweight','Hold','Underweight','Sell'];
const DEBATE=new Set(['bull','bear']),RISK=new Set(['aggressive','conservative','neutral']);
const PREF_KEY='penny.tradingAgents.v1';
const desk=window.tossDesk||{};
async function api(name,payload){if(typeof desk[name]!=='function')throw Error(t('ta.unavailable'));const r=await desk[name](payload);if(r&&r.ok===false)throw Error(r.error?.message||t('ta.unavailable'));return r&&typeof r==='object'&&'ok' in r?r.data:r;}
const readPrefs=()=>{try{return JSON.parse(localStorage.getItem(PREF_KEY)||'{}')||{};}catch{return {};}};
const writePrefs=p=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(p));}catch{}};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};

// ---- safe markdown: escape first, then headings, lists, tables, quotes, bold/italic/code ----
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inline=s=>s.replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g,'$1<em>$2</em>');
const LIST=/^\s*([-*+]|\d+[.)])\s+/,ROW=/^\s*\|.*\|\s*$/,RULE=/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
export function markdown(src){
 const lines=escapeHtml(src).replace(/\r\n?/g,'\n').split('\n'),out=[];let i=0;
 const cells=l=>l.trim().replace(/^\||\|$/g,'').split('|').map(c=>inline(c.trim()));
 while(i<lines.length){const l=lines[i];let m;
  if(!l.trim()){i++;continue;}
  if((m=/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))){const n=Math.min(6,m[1].length+2);out.push(`<h${n}>${inline(m[2])}</h${n}>`);i++;continue;}
  if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){out.push('<hr>');i++;continue;}
  if(ROW.test(l)&&RULE.test(lines[i+1]||'')){const head=cells(l),rows=[];i+=2;while(i<lines.length&&ROW.test(lines[i]))rows.push(cells(lines[i++]));
   out.push('<div class="md-table"><table><thead><tr>'+head.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');continue;}
  if(LIST.test(l)){const tag=/^\s*\d/.test(l)?'ol':'ul',items=[];
   while(i<lines.length&&LIST.test(lines[i])&&/^\s*\d/.test(lines[i])===(tag==='ol')){items.push(inline(lines[i++].replace(LIST,'')));while(i<lines.length&&/^\s{2,}\S/.test(lines[i])&&!LIST.test(lines[i]))items[items.length-1]+=' '+inline(lines[i++].trim());}
   out.push(`<${tag}>`+items.map(x=>'<li>'+x+'</li>').join('')+`</${tag}>`);continue;}
  if(/^\s*&gt;/.test(l)){const q=[];while(i<lines.length&&/^\s*&gt;/.test(lines[i]))q.push(inline(lines[i++].replace(/^\s*&gt;\s?/,'')));out.push('<blockquote>'+q.join('<br>')+'</blockquote>');continue;}
  const para=[inline(lines[i++])];
  while(i<lines.length&&lines[i].trim()&&!/^\s*#{1,6}\s|^\s*&gt;/.test(lines[i])&&!LIST.test(lines[i])&&!ROW.test(lines[i]))para.push(inline(lines[i++]));
  out.push('<p>'+para.join('<br>')+'</p>');}
 return out.join('');
}

// ---- state ----
const S={job:null,running:false,pending:false,queue:[],stage:'',report:null,meta:null,agents:{},debate:[],risk:[],sel:null,follow:false,history:[],models:[],engines:[],ctx:{},picked:new Set(ANALYSTS),agentModels:{},mine:[],saving:false,preset:'',step:1};
const agentName=id=>t('ta.agent.'+id),stageName=id=>t('ta.stage.'+id);
const ratingName=r=>RATINGS.includes(r)?t('ta.rating.'+r):'-';
const stageOf=agent=>STAGES.find(([,list])=>list.includes(agent))?.[0]||'analysts';
function reset(meta){S.agents=Object.fromEntries(AGENTS.map(a=>[a,{status:'wait',text:'',error:''}]));S.debate=[];S.risk=[];S.report=null;S.meta=meta;S.stage='';}
function stageState(id){
 const states=STAGES.find(s=>s[0]===id)[1].map(a=>S.agents[a]?.status||'wait').filter(s=>s!=='skipped');
 if(!states.length)return 'skipped';if(states.includes('error'))return 'error';if(states.includes('run'))return 'run';
 if(states.every(s=>s==='done'))return 'done';return S.running&&(S.stage===id||states.includes('done'))?'run':'wait';
}
const listFor=agent=>DEBATE.has(agent)?S.debate:RISK.has(agent)?S.risk:null;
const lastEntry=agent=>{const list=listFor(agent);if(!list)return null;for(let i=list.length-1;i>=0;i--)if(list[i].agent===agent)return list[i];return null;};
const selFor=agent=>DEBATE.has(agent)||RISK.has(agent)?{kind:'stage',id:stageOf(agent)}:ANALYSTS.includes(agent)?{kind:'agent',id:agent}:{kind:'stage',id:stageOf(agent)};

// ---- the three steps (user, 4.0.17): 1 setup, 2 progress (stages and the agents' text), 3 result (decision, past reports) ----
function go(step,focus=false){S.step=step;if(focus)$('#taTab'+step).focus();schedule();}
function renderSteps(){
 // a hidden step loses its scroll position: keep where the reader was and put it back when the progress step is shown again
 const bodyEl=$('#taBody'),shown=!$('#taStep2').hidden;if(shown&&S.step!==2)S.back={key:bodyEl.dataset.view,top:bodyEl.scrollTop,atEnd:bodyEl.scrollTop+bodyEl.clientHeight>=bodyEl.scrollHeight-40};
 document.body.dataset.step=String(S.step);
 for(const n of [1,2,3]){$('#taStep'+n).hidden=S.step!==n;const b=$('#taTab'+n);b.setAttribute('aria-selected',String(S.step===n));b.tabIndex=S.step===n?0:-1;}
 const list=S.meta?AGENTS.map(a=>S.agents[a].status).filter(s=>s!=='skipped'):[],done=list.filter(s=>s==='done').length,p=$('#taTabProgress'),busy=S.running||S.pending;
 p.hidden=!list.length;p.textContent=list.length?done+'/'+list.length:'';$('#taTab2').dataset.state=busy?'run':'';
 const r=RATINGS.includes(S.meta?.rating)?S.meta.rating:'',c=$('#taTabRating');c.hidden=!r;c.className='ta-chip'+(r?' r-'+r:'');c.textContent=r?ratingName(r):'';
}

// ---- events from main ----
function onEvent(ev){if(!ev||typeof ev!=='object')return;
 // the toolbar icon pressed again while this window is open: a new starting symbol (no job)
 if(ev.type==='context'&&!ev.jobId){const symbol=String(ev.symbol||'').toUpperCase();if(symbol){S.ctx={...S.ctx,symbol,name:String(ev.name||'')};if(!S.running&&!S.pending){$('#taSymbol').value=symbol;void picker?.resolve();}}return;}
 if(S.pending&&!S.job){S.queue.push(ev);return;}if(!S.job||ev.jobId!==S.job)return;apply(ev);}
function apply(ev){
 const a=S.agents[ev.agent];
 if(ev.type==='stage'){S.stage=ev.stage;if(S.follow&&STAGES.some(s=>s[0]===ev.stage))S.sel={kind:'stage',id:ev.stage};}
 else if(ev.type==='agent-start'&&a){a.status='run';a.text='';a.error='';a.engine=String(ev.engine||'');a.model=String(ev.model||'');const list=listFor(ev.agent);if(list)list.push({agent:ev.agent,round:ev.round||list.filter(e=>e.agent===ev.agent).length+1,text:''});if(S.follow)S.sel=selFor(ev.agent);}
 else if(ev.type==='agent-text'&&a){const piece=String(ev.text??'');a.text+=piece;const e=lastEntry(ev.agent);if(e)e.text+=piece;}
 else if(ev.type==='agent-done'&&a){a.status='done';if(typeof ev.text==='string'){a.text=ev.text;const e=lastEntry(ev.agent);if(e)e.text=ev.text;}}
 else if(ev.type==='agent-chart'&&a){a.text=String(ev.text||'');a.chart=validChart(ev.chart);}
 else if(ev.type==='agent-error'&&a){a.status='error';a.error=String(ev.error||'');}
 else if(ev.type==='done'){finish('done');if(ev.report){showReport(ev.report);S.step=3;}setStatus(t('ta.finished',{rating:ratingName(ev.report?.rating)}));void loadHistory();}
 else if(ev.type==='error'){finish('error');setStatus(t('ta.failed',{message:ev.error||''}),true);}
 else if(ev.type==='cancelled'){finish('wait');setStatus(t('ta.cancelled'));}
 schedule();
}
function finish(leftover){S.running=false;S.pending=false;S.job=null;S.queue=[];S.follow=false;for(const a of Object.values(S.agents))if(a.status==='run')a.status=leftover==='done'?'done':leftover;}

// ---- a saved report (done event, history) ----
function showReport(r){
 if(!r||typeof r!=='object')return;
 const picked=Array.isArray(r.analysts)?r.analysts:ANALYSTS;
 reset({id:r.id,symbol:r.symbol,name:r.name,date:r.date,createdAt:r.createdAt,engine:r.engine,model:r.model,rating:r.rating,ratingReason:r.ratingReason,data:r.data||{},userInput:r.userInput||null,warnings:Array.isArray(r.warnings)?r.warnings.map(String):[]});
 for(const id of AGENTS){const src=r.agents?.[id];
  S.agents[id]=src?{status:['done','error','skipped'].includes(src.status)?src.status:'done',text:String(src.text||''),error:String(src.error||''),engine:String(src.engine||''),model:String(src.model||''),chart:validChart(src.chart)}:{status:ANALYSTS.includes(id)&&!picked.includes(id)?'skipped':'wait',text:'',error:''};}
 S.debate=(Array.isArray(r.debate)?r.debate:[]).filter(e=>DEBATE.has(e?.agent)).map(e=>({agent:e.agent,round:+e.round||1,text:String(e.text||'')}));
 S.risk=(Array.isArray(r.risk)?r.risk:[]).filter(e=>RISK.has(e?.agent)).map(e=>({agent:e.agent,round:+e.round||1,text:String(e.text||'')}));
 S.report=r;S.sel={kind:'stage',id:'decision'};schedule();
}

// ---- rendering ----
let raf=0;function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;render();});}
const doc=(id,text,extra='')=>{const a=S.agents[id]||{};return `<article class="ta-doc" data-agent="${id}"><header>${escapeHtml(agentName(id))}<span class="ta-pill" data-state="${a.status}">${escapeHtml(t('ta.status.'+(a.status||'wait')))}</span>${modelTag(a)}</header>${extra}${body(text??a.text,a)}</article>`;};
const engineLabel=id=>S.engines.find(e=>e[0]===id)?.[1]||id,modelLabel=(e,id)=>S.models.find(m=>m.engine===e&&m.id===id)?.name||id;
const modelTag=a=>a?.engine?`<small class="ta-model">${escapeHtml([engineLabel(a.engine),a.model?modelLabel(a.engine,a.model):''].filter(Boolean).join(' · '))}</small>`:'';
// trader chart (user): frames come from the main process with an svg it drew from validated bars and marks; the raw ```chart block is hidden while it streams
const validChart=c=>Array.isArray(c?.frames)&&c.frames.some(f=>typeof f?.svg==='string'&&f.svg.startsWith('<svg'))?{frames:c.frames.filter(f=>typeof f?.svg==='string'&&f.svg.startsWith('<svg'))}:null;
const charts=a=>a?.chart?`<div class="ta-charts">${a.chart.frames.map(f=>`<figure class="tc-fig"><figcaption>${escapeHtml(t(f.tf==='1w'?'ta.chart.weekly':'ta.chart.daily'))}</figcaption>${f.svg}</figure>`).join('')}</div>`:'';
const noChartBlock=text=>String(text||'').replace(/```chart[^\n]*\n[\s\S]*?(```|$)/gi,'').trimEnd();
const body=(text,a={})=>charts(a)+(a.error?`<p class="ta-err">${escapeHtml(a.error)}</p>`:'')+(noChartBlock(text).trim()?`<div class="md">${markdown(noChartBlock(text))}</div>`:a.status==='run'?`<div class="ta-wait"><span class="ta-dot"></span>${escapeHtml(t('ta.status.run'))}</div>`:a.error?'':`<p class="ta-none">${escapeHtml(t('ta.emptyAgent'))}</p>`);
function rounds(list){const out=new Map();for(const e of list){if(!out.has(e.round))out.set(e.round,[]);out.get(e.round).push(e);}return [...out.entries()].sort((x,y)=>x[0]-y[0]);}
function renderBody(){
 const el=$('#taBody');
 if(!S.meta){el.innerHTML=`<p class="ta-empty">${escapeHtml(t('ta.empty'))}</p>`;return;}
 const sel=S.sel||{kind:'stage',id:'decision'};let title,state,html='';
 if(sel.kind==='agent'){const a=S.agents[sel.id];title=agentName(sel.id);state=a.status;html=`<div class="ta-doc">${body(a.text,a)}</div>`;}
 else{title=stageName(sel.id);state=stageState(sel.id);
  if(sel.id==='analysts')html=ANALYSTS.filter(a=>S.agents[a].status!=='skipped').map(a=>doc(a)).join('');
  else if(sel.id==='debate'){const rs=rounds(S.debate);html=rs.length?rs.map(([n,list])=>`<div class="ta-round">${escapeHtml(t('ta.round',{n}))}</div><div class="ta-chat">${list.map(e=>`<div class="ta-bubble ${e.agent}"><header>${escapeHtml(agentName(e.agent))}${modelTag(S.agents[e.agent])}</header>${body(e.text,lastEntry(e.agent)===e?S.agents[e.agent]:{status:'done'})}</div>`).join('')}</div>`).join(''):`<p class="ta-none">${escapeHtml(t('ta.emptyAgent'))}</p>`;}
  else if(sel.id==='risk'){const rs=rounds(S.risk);html=rs.length?rs.map(([n,list])=>`<div class="ta-round">${escapeHtml(t('ta.round',{n}))}</div><div class="ta-cards">${list.map(e=>`<div class="ta-card ${e.agent}"><header>${escapeHtml(agentName(e.agent))}${modelTag(S.agents[e.agent])}</header>${body(e.text,lastEntry(e.agent)===e?S.agents[e.agent]:{status:'done'})}</div>`).join('')}</div>`).join(''):`<p class="ta-none">${escapeHtml(t('ta.emptyAgent'))}</p>`;}
  else{const id=STAGES.find(s=>s[0]===sel.id)[1][0];html=doc(id);}}
 const key=sel.kind+':'+sel.id,back=S.step===2&&S.back?.key===key?S.back:null;if(S.step===2)S.back=null;
 const atEnd=back?back.atEnd:el.scrollTop+el.clientHeight>=el.scrollHeight-40,top=back?back.top:el.scrollTop;
 el.innerHTML=`<div class="ta-body-head"><h1>${escapeHtml(title)}</h1><span class="ta-pill" data-state="${state}">${escapeHtml(t('ta.status.'+state))}</span></div>`+html;
 if(el.dataset.view!==key){el.dataset.view=key;el.scrollTop=S.running&&S.follow?el.scrollHeight:0;}else el.scrollTop=S.running&&S.follow&&atEnd?el.scrollHeight:top;
}
function renderTimeline(){
 const cur=S.sel||{};
 $('#taTimeline').innerHTML=STAGES.map(([id,list],i)=>{const st=S.meta?stageState(id):'wait';
  return `<li class="ta-stage" data-state="${st}"><button type="button" class="ta-stage-btn" data-stage="${id}" data-state="${st}" aria-current="${cur.kind==='stage'&&cur.id===id}"><span class="ta-dot"></span><b>${i+1}</b>${escapeHtml(stageName(id))}</button><ul>${list.map(a=>{const s=S.meta?S.agents[a]?.status||'wait':ANALYSTS.includes(a)&&!S.picked.has(a)?'skipped':'wait';
   return `<li><button type="button" class="ta-agent" data-agent="${a}" data-state="${s}" aria-current="${cur.kind==='agent'&&cur.id===a}"><span class="ta-dot"></span>${escapeHtml(agentName(a))}<small>${escapeHtml(t('ta.status.'+s))}</small></button></li>`;}).join('')}</ul></li>`;}).join('');
}
function renderDecision(){
 const m=S.meta,el=$('#taDecision');
 if(!m){el.innerHTML=`<div class="ta-dec-title">${escapeHtml(t('ta.decision'))}</div><div class="ta-badge">-</div><p class="ta-none">${escapeHtml(t('ta.pending'))}</p>`;return;}
 const r=RATINGS.includes(m.rating)?m.rating:'',idx=RATINGS.indexOf(r),d=m.data||{};
 const price=Number.isFinite(+d.price)&&d.price!==null&&d.price!==''?(+d.price).toLocaleString(language==='en'?'en-US':'ko-KR',{maximumFractionDigits:4})+(Number.isFinite(+d.changePct)&&d.changePct!==null?` <span class="${+d.changePct>=0?'up':'down'}">${+d.changePct>=0?'+':''}${(+d.changePct).toFixed(2)}%</span>`:''):'';
 const when=m.createdAt?new Date(m.createdAt):null,stamp=when&&!isNaN(when)?when.toLocaleString(language==='en'?'en-US':'ko-KR',{dateStyle:'medium',timeStyle:'short'}):'';
 const meta=[[t('ta.date'),escapeHtml(m.date||'')],price&&[t('ta.price'),price],(m.engine||m.model)&&[t('ta.model'),escapeHtml([m.engine,m.model].filter(Boolean).join(' · '))],stamp&&[t('ta.createdAt'),escapeHtml(stamp)],Array.isArray(d.sources)&&d.sources.length&&[t('ta.sources'),d.sources.slice(0,12).map(escapeHtml).join('<br>')],inputSummaryHtml(m.userInput)&&[t('ta.in.title'),inputSummaryHtml(m.userInput)],m.warnings?.length&&[t('ta.in.notes'),m.warnings.map(escapeHtml).join('<br>')]].filter(Boolean);
 el.innerHTML=`<div class="ta-dec-card"><div class="ta-dec-head"><b>${escapeHtml(m.symbol||'')}</b><span>${escapeHtml(m.name&&m.name!==m.symbol?m.name:'')}</span></div>`+
  `<div class="ta-dec-title">${escapeHtml(t('ta.decision'))}</div>`+
  (r?`<div class="ta-badge r-${r}">${escapeHtml(ratingName(r))}</div>`:`<div class="ta-badge">-</div>`)+
  `<div class="ta-scale" aria-hidden="true">${RATINGS.map((x,i)=>`<span class="${i===idx?'on r-'+x:''}"></span>`).join('')}</div><div class="ta-scale-labels">${RATINGS.map((x,i)=>`<span class="${i===idx?'on':''}">${escapeHtml(ratingName(x))}</span>`).join('')}</div>`+
  `<div class="ta-actions"><button type="button" data-act="chart"${m.symbol?'':' disabled'}>${escapeHtml(t('ta.openChart'))}</button><button type="button" data-act="md"${m.id&&!S.running?'':' disabled'}>${escapeHtml(t('ta.saveMd'))}</button><button type="button" data-act="html"${m.id&&!S.running?'':' disabled'}>${escapeHtml(t('ta.saveHtml'))}</button></div></div>`+
  (r&&String(m.ratingReason||'').trim()?`<div class="ta-reason"><div class="ta-dec-title">${escapeHtml(t('ta.reason'))}</div><div class="md">${markdown(m.ratingReason)}</div></div>`:S.running?`<div class="ta-wait"><span class="ta-dot"></span>${escapeHtml(t('ta.pending'))}</div>`:'')+
  `<dl class="ta-meta">${meta.map(([k,v])=>`<dt>${escapeHtml(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
}
// the portfolio manager's whole text under the decision
function renderFinal(){const a=S.agents.portfolioManager;$('#taFinal').innerHTML=S.meta&&!S.running&&a&&(a.text.trim()||a.error)?doc('portfolioManager'):'';}
// Past reports (user): every finished run stays in the list, newest first, with when it ran and on which engine; the list is on the result step.
function renderHistory(){
 const cur=S.meta?.id,el=$('#taHistory'),pad=n=>String(n).padStart(2,'0');
 const when=h=>{const d=new Date(h.createdAt||'');return Number.isNaN(+d)?(h.date||''):`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;};
 const eng=id=>(S.engines.find(e=>e[0]===id)||[])[1]||id||'';
 el.previousElementSibling?.setAttribute('data-count',S.history.length?String(S.history.length):'');
 el.innerHTML=S.history.length?S.history.map(h=>`<li><button type="button" data-report="${escapeHtml(h.id)}" aria-current="${h.id===cur}" title="${escapeHtml([h.symbol,h.name,h.date].filter(Boolean).join(' · '))}"><b>${escapeHtml(h.symbol)}${h.name?` <i>${escapeHtml(h.name)}</i>`:''}</b><span class="ta-chip r-${RATINGS.includes(h.rating)?h.rating:'none'}">${escapeHtml(ratingName(h.rating))}</span><small>${escapeHtml(when(h))}${h.engine?' · '+escapeHtml(eng(h.engine)):''}</small></button></li>`).join(''):`<li class="ta-none">${escapeHtml(t('ta.historyEmpty'))}</li>`;
}
function renderControls(){
 const busy=S.running||S.pending;
 for(const el of document.querySelectorAll('.ta-bar input,.ta-bar select,.ta-toggle,.ta-am select,.ta-am-reset'))el.disabled=busy;
 const n=Object.keys(activeAgentModels()).length,c=$('#taAgentModelsCount');c.hidden=!n;c.textContent=n?String(n):'';
 $('#taRun').disabled=busy;$('#taStop').disabled=!S.running||!S.job;inputs?.setDisabled(busy||S.step!==1);   // a picture pasted or dropped on another step would be added unseen
 for(const b of document.querySelectorAll('.ta-toggle'))b.setAttribute('aria-pressed',String(S.picked.has(b.dataset.analyst)));
 document.body.classList.toggle('ta-running',busy);
}
function render(){renderSteps();renderControls();renderTimeline();renderBody();renderDecision();renderFinal();renderHistory();}
function setStatus(text,bad=false){const el=$('#taStatus');el.textContent=text;el.toggleAttribute('data-bad',!!bad);}

// ---- engine / model pickers (the app's own AI engines: tossDesk.aiModels) ----
function fillModels(){
 const engine=$('#taEngine').value,sel=$('#taModel'),saved=readPrefs().models?.[engine]??'';
 sel.replaceChildren(new Option(t('ta.modelDefault'),''));
 for(const m of S.models.filter(m=>m.engine===engine&&m.available!==false&&m.id))sel.add(new Option(m.name||m.id,m.id));
 sel.value=[...sel.options].some(o=>o.value===saved)?saved:'';
}
async function loadModels(){
 try{const d=await api('aiModels',{refresh:false});S.models=Array.isArray(d?.models)?d.models:[];}catch{S.models=[];}
 const engines=[];for(const m of S.models)if(m.engine&&!engines.some(e=>e[0]===m.engine))engines.push([m.engine,m.provider||m.engine]);S.engines=engines;
 const sel=$('#taEngine'),p=readPrefs();sel.replaceChildren(...engines.map(([id,name])=>new Option(name,id)));
 const want=p.engine||S.models.find(m=>m.engine)?.engine||'';if(engines.some(e=>e[0]===want))sel.value=want;fillModels();renderAgentModels();
}
// ---- per-agent engine/model/reasoning (agentModels): an agent left on "use default" runs on the engine/model picked in the bar ----
const EFFORTS=['minimal','low','medium','high','xhigh','max'];
const variantsOf=(engine,model)=>{const list=S.models.filter(m=>m.engine===engine);const m=list.find(m=>m.id===model)||(!model?list.find(m=>!m.id)||list[0]:null);return (m?.variants||[]).filter(v=>EFFORTS.includes(v));};
function activeAgentModels(){const out={};for(const [id,v] of Object.entries(S.agentModels))if(AGENTS.includes(id)&&v?.engine&&(!S.engines.length||S.engines.some(e=>e[0]===v.engine)))out[id]={engine:v.engine,model:String(v.model||''),...(EFFORTS.includes(v.effort)?{effort:v.effort}:{})};return out;}
// Token presets (user): each fills all twelve agents for the engine picked in the bar, then any agent can still be changed.
//   saver    every agent on the small tier, 1 debate + 1 risk round (fewest tokens)
//   balanced the four analysts small, debate / trader / risk middle, the two judging roles strong
//   max      every agent strong, 2 + 2 rounds (most tokens)
// Tiers by model name where the names tell the size (Claude Haiku / Sonnet / Opus; OpenCode models of the bar's provider: mini, flash ... / pro, opus ...).
// Engines whose names do not (Codex codenames, Grok's one model) keep one model and step its reasoning level instead: low / medium / high (xhigh for max).
// An engine with neither (Grok CLI) keeps its default model; the preset then only sets the rounds.
const JUDGES=new Set(['researchManager','portfolioManager']),SMALL=/haiku|mini|nano|lite|flash|spark|small|fast/i,BIG=/opus|max|pro|ultra|large/i;
const label=m=>m.id+' '+(m.name||'');
function tiers(engine){
 if(!engine)return null;const barModel=$('#taEngine').value===engine?$('#taModel').value:'';
 let list=S.models.filter(m=>m.engine===engine&&m.available!==false&&m.id);
 const provider=engine==='opencode'&&barModel.includes('/')?barModel.split('/')[0]+'/':'';if(provider&&list.some(m=>m.id.startsWith(provider)))list=list.filter(m=>m.id.startsWith(provider));
 if(list.length>=2&&list.some(m=>SMALL.test(label(m)))&&list.some(m=>!SMALL.test(label(m)))){
  const small=list.find(m=>SMALL.test(label(m))),big=list.find(m=>BIG.test(label(m)))||list.find(m=>!SMALL.test(label(m))),mid=list.find(m=>m!==small&&m!==big&&!SMALL.test(label(m))&&!BIG.test(label(m)))||small;
  return {small:{model:small.id},mid:{model:mid.id},big:{model:big.id},max:{model:big.id}};}
 const model=list.some(m=>m.id===barModel)?barModel:'',v=variantsOf(engine,model);
 const lo=v.includes('low')?'low':'',md=v.includes('medium')?'medium':lo,hi=v.includes('high')?'high':md,top=v.includes('xhigh')?'xhigh':hi;
 return {small:{model,effort:lo},mid:{model,effort:md},big:{model,effort:hi},max:{model,effort:top}};
}
const PRESETS={saver:{pick:()=>'small',rounds:1},balanced:{pick:id=>JUDGES.has(id)?'big':ANALYSTS.includes(id)?'small':'mid',rounds:0},max:{pick:()=>'max',rounds:2}};
const pick=(engine,tier)=>({engine,model:tier.model||'',...(tier.effort?{effort:tier.effort}:{})});
function applyPreset(name){const engine=$('#taEngine').value,tier=tiers(engine),p=PRESETS[name];if(!tier||!p)return;
 S.agentModels=Object.fromEntries(AGENTS.map(id=>[id,pick(engine,tier[p.pick(id)])]));
 if(p.rounds){$('#taDebate').value=String(p.rounds);$('#taRisk').value=String(p.rounds);}
 S.preset=name;savePrefs();renderAgentModels();schedule();}
// Saved presets (user): the twelve rows and both round counts as they are now, under a name; up to 12, same name replaces.
const MAX_MINE=12;
function savePreset(name){name=String(name||'').trim().slice(0,24);if(!name)return;
 const entry={name,agentModels:structuredClone(S.agentModels),debateRounds:+$('#taDebate').value||1,riskRounds:+$('#taRisk').value||1};
 S.mine=[...S.mine.filter(p=>p.name!==name),entry].slice(-MAX_MINE);S.preset='mine:'+name;S.saving=false;savePrefs();renderAgentModels();}
function applyMine(name){const p=S.mine.find(p=>p.name===name);if(!p)return;S.agentModels=structuredClone(p.agentModels||{});
 for(const [sel,v] of [['#taDebate',p.debateRounds],['#taRisk',p.riskRounds]])if([1,2,3].includes(v))$(sel).value=String(v);
 S.preset='mine:'+name;savePrefs();renderAgentModels();schedule();}
function deleteMine(name){S.mine=S.mine.filter(p=>p.name!==name);if(S.preset==='mine:'+name)S.preset='';savePrefs();renderAgentModels();}
function renderAgentModels(){
 const host=$('#taAgentModels'),mk=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
 const btn=(cls,text,fn)=>{const b=mk('button',cls,text);b.type='button';b.onclick=fn;return b;};
 const head=mk('div','ta-am-head');head.append(mk('b','',t('ta.am.title')),mk('span','ta-am-hint',t('ta.am.hint')),mk('span','grow'));
 const presets=mk('div','ta-am-presets');presets.setAttribute('role','group');presets.setAttribute('aria-label',t('ta.am.presets'));const can=!!tiers($('#taEngine')?.value);
 for(const name of Object.keys(PRESETS)){const b=btn('ta-am-preset',t('ta.am.preset.'+name),()=>applyPreset(name));b.dataset.preset=name;b.title=t('ta.am.preset.'+name+'Tip');b.disabled=!can;b.setAttribute('aria-pressed',String(S.preset===name));presets.append(b);}
 const reset=btn('ta-am-reset',t('ta.am.reset'),()=>{S.agentModels={};S.preset='';savePrefs();renderAgentModels();schedule();});
 const close=btn('ghost',t('ta.am.close'),()=>toggleAgentModels(false));
 head.append(presets,reset,close);
 // my presets: a row of saved names (click to apply, x to delete) and the save field
 const mine=mk('div','ta-am-mine');mine.append(mk('span','ta-am-mine-label',t('ta.am.mine')));
 for(const p of S.mine){const chip=mk('span','ta-am-chip');const b=btn('ta-am-preset',p.name,()=>applyMine(p.name));b.dataset.mine=p.name;b.setAttribute('aria-pressed',String(S.preset==='mine:'+p.name));
  const x=btn('ta-am-x','×',()=>deleteMine(p.name));x.title=x.ariaLabel=t('ta.am.delete')+' · '+p.name;chip.append(b,x);mine.append(chip);}
 if(!S.mine.length&&!S.saving)mine.append(mk('span','ta-am-hint',t('ta.am.mineEmpty')));
 if(S.saving){const input=mk('input','ta-am-name-in');input.placeholder=t('ta.am.saveName');input.maxLength=24;input.setAttribute('aria-label',t('ta.am.saveName'));
  input.onkeydown=e=>{if(e.key==='Enter')savePreset(input.value);else if(e.key==='Escape'){S.saving=false;renderAgentModels();}};
  mine.append(input,btn('ta-am-save-ok',t('ta.am.saveOk'),()=>savePreset(input.value)),btn('ghost',t('ta.am.cancel'),()=>{S.saving=false;renderAgentModels();}));queueMicrotask(()=>input.focus());}
 else{const save=btn('ta-am-save',t('ta.am.save'),()=>{S.saving=true;renderAgentModels();});save.disabled=!Object.keys(S.agentModels).length;save.title=t('ta.am.saveTip');mine.append(save);}
 const grid=mk('div','ta-am-grid');
 for(const [stage,list] of STAGES){const col=mk('div','ta-am-stage');col.append(mk('div','ta-am-stage-name',stageName(stage)));
  for(const id of list){const cur=S.agentModels[id]||{},row=mk('label','ta-am-row');row.dataset.agent=id;
   const eng=document.createElement('select');eng.setAttribute('aria-label',agentName(id)+' · '+t('ta.engine'));eng.add(new Option(t('ta.am.inherit'),''));for(const [e,name] of S.engines)eng.add(new Option(name,e));eng.value=S.engines.some(e=>e[0]===cur.engine)?cur.engine:'';
   const mod=document.createElement('select');mod.setAttribute('aria-label',agentName(id)+' · '+t('ta.model'));mod.add(new Option(eng.value?t('ta.modelDefault'):'-',''));if(eng.value)for(const m of S.models.filter(m=>m.engine===eng.value&&m.available!==false&&m.id))mod.add(new Option(m.name||m.id,m.id));mod.value=[...mod.options].some(o=>o.value===cur.model)?cur.model:'';mod.disabled=!eng.value;
   const eff=document.createElement('select');eff.className='ta-am-eff';eff.setAttribute('aria-label',agentName(id)+' · '+t('ta.am.effort'));eff.add(new Option(t('ta.am.effortDefault'),''));const vs=eng.value?variantsOf(eng.value,mod.value):[];for(const v of vs)eff.add(new Option(t('ta.am.eff.'+v),v));eff.value=vs.includes(cur.effort)?cur.effort:'';eff.disabled=!vs.length;
   const save=()=>{S.preset='';if(eng.value)S.agentModels[id]={engine:eng.value,model:mod.value,...(eff.value?{effort:eff.value}:{})};else delete S.agentModels[id];savePrefs();schedule();};
   eng.onchange=()=>{S.preset='';S.agentModels[id]={engine:eng.value,model:''};if(!eng.value)delete S.agentModels[id];savePrefs();renderAgentModels();schedule();};
   mod.onchange=()=>{eff.value='';save();renderAgentModels();};eff.onchange=save;
   row.classList.toggle('on',!!eng.value);row.append(mk('span','ta-am-name',agentName(id)),eng,mod,eff);col.append(row);}
  grid.append(col);}
 host.replaceChildren(head,mine,grid);renderControls();
}
function toggleAgentModels(open=$('#taAgentModels').hidden){$('#taAgentModels').hidden=!open;$('#taAgentModelsBtn').setAttribute('aria-expanded',String(open));}
function savePrefs(){const p=readPrefs(),engine=$('#taEngine').value;writePrefs({...p,engine,models:{...(p.models||{}),[engine]:$('#taModel').value},analysts:[...S.picked],debateRounds:+$('#taDebate').value,riskRounds:+$('#taRisk').value,agentModels:S.agentModels,preset:S.preset||'',customPresets:S.mine});}

// ---- actions ----
async function run(){
 if(S.running||S.pending)return;
 const symbol=$('#taSymbol').value.trim().toUpperCase(),analysts=ANALYSTS.filter(a=>S.picked.has(a));
 if(!symbol){S.step=1;render();setStatus(t('ta.needSymbol'),true);$('#taSymbol').focus();return;}
 // a code that is not in the symbol list (likely a typo) runs only after a second press
 await picker?.resolve();const known=picker?.picked?.symbol===symbol?picker.picked:null;
 if(!known&&S.confirmCode!==symbol){S.confirmCode=symbol;S.step=1;render();setStatus(t('ta.symbolConfirm',{symbol}),true);$('#taSymbol').focus();return;}S.confirmCode='';
 if(!analysts.length){setStatus(t('ta.needAnalyst'),true);return;}
 await inputs?.ready();if(S.running||S.pending)return;
 const engine=$('#taEngine').value,model=$('#taModel').value,date=$('#taDate').value||today();
 const agentModels=activeAgentModels(),payload={symbol,name:known?.name||(symbol===String(S.ctx.symbol||'').toUpperCase()?S.ctx.name||'':''),date,analysts,engine,model,agentModels,debateRounds:+$('#taDebate').value||1,riskRounds:+$('#taRisk').value||1,language,...(inputs?.payload()||{})};
 const userInput=inputs?.summary(),grokImg=!!(userInput?.images.length||userInput?.files.some(f=>/\.pdf$/i.test(f.name)))&&[engine,...Object.values(agentModels).map(v=>v.engine)].some(e=>e==='grok'||e==='grok-cli');
 savePrefs();reset({symbol,name:payload.name,date,engine,model,userInput:userInput&&(userInput.notes||userInput.images.length||userInput.files.length)?userInput:null});
 for(const a of ANALYSTS)if(!analysts.includes(a))S.agents[a].status='skipped';
 Object.assign(S,{running:true,pending:true,job:null,queue:[],follow:true,step:2,sel:{kind:'stage',id:'analysts'}});
 setStatus(t('ta.started',{symbol})+(grokImg?' '+t('ta.in.grokWarn'):''));render();
 try{const d=await api('tradingAgentsRun',payload);if(!d?.jobId)throw Error(t('ta.unavailable'));S.job=d.jobId;S.pending=false;const q=S.queue;S.queue=[];for(const ev of q)if(ev.jobId===S.job&&S.job)apply(ev);}
 catch(e){finish('wait');setStatus(t('ta.failed',{message:e.message}),true);}
 schedule();
}
async function stop(){if(!S.job)return;setStatus(t('ta.stopping'));$('#taStop').disabled=true;try{await api('tradingAgentsCancel',{jobId:S.job});}catch(e){setStatus(t('ta.failed',{message:e.message}),true);}}
async function loadHistory(){try{const d=await api('tradingAgentsHistory');S.history=Array.isArray(d)?d.filter(h=>h&&typeof h.id==='string'):[];}catch{S.history=[];}schedule();}
async function openReport(id){if(S.running||S.pending)return;try{showReport(await api('tradingAgentsLoad',{id}));setStatus(t('ta.ready'));}catch(e){setStatus(t('ta.failed',{message:e.message}),true);}}
async function decisionAction(act){
 const m=S.meta;if(!m)return;
 try{if(act==='chart'){await api('tradingAgentsChart',{symbol:m.symbol});return;}
  const d=await api('tradingAgentsExport',{id:m.id,format:act});if(d?.path)setStatus(t('ta.saved',{path:d.path}));}
 catch(e){setStatus(t('ta.failed',{message:e.message}),true);}
}

// ---- wiring ----
function init(){
 inputs=createInputs($('.ta-bar'));
 const p=readPrefs();
 if(Array.isArray(p.analysts)){const keep=p.analysts.filter(a=>ANALYSTS.includes(a));if(keep.length)S.picked=new Set(keep);}
 if(p.agentModels&&typeof p.agentModels==='object')for(const [id,v] of Object.entries(p.agentModels))if(AGENTS.includes(id)&&v&&typeof v.engine==='string'&&v.engine)S.agentModels[id]={engine:v.engine,model:String(v.model||''),...(EFFORTS.includes(v.effort)?{effort:v.effort}:{})};
 S.mine=Array.isArray(p.customPresets)?p.customPresets.filter(x=>x&&typeof x.name==='string'&&x.name.trim()&&x.agentModels&&typeof x.agentModels==='object').slice(-12):[];
 S.preset=['saver','balanced','max'].includes(p.preset)||String(p.preset||'').startsWith('mine:')&&S.mine.some(x=>'mine:'+x.name===p.preset)?p.preset:'';
 for(const [id,v] of [['#taDebate',p.debateRounds],['#taRisk',p.riskRounds]])if([1,2,3].includes(v))$(id).value=String(v);
 $('#taAnalysts').replaceChildren(...ANALYSTS.map(a=>{const b=document.createElement('button');b.type='button';b.className='ta-toggle';b.dataset.analyst=a;b.textContent=agentName(a);b.setAttribute('aria-pressed',String(S.picked.has(a)));
  b.onclick=()=>{if(S.picked.has(a))S.picked.delete(a);else S.picked.add(a);savePrefs();schedule();};return b;}));
 for(const b of document.querySelectorAll('.ta-tab'))b.onclick=()=>go(+b.dataset.step);
 $('.ta-tabs').addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();go((S.step-1+d+3)%3+1,true);});
 $('#taRun').onclick=()=>void run();$('#taAgentModelsBtn').onclick=()=>toggleAgentModels();$('#taStop').onclick=()=>void stop();
 $('#taSymbol').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void run();}});
 $('#taEngine').onchange=()=>{fillModels();savePrefs();renderAgentModels();};$('#taModel').onchange=savePrefs;$('#taDebate').onchange=savePrefs;$('#taRisk').onchange=savePrefs;
 $('#taTimeline').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!S.meta)return;const a=b.dataset.agent;S.follow=false;S.sel=b.dataset.stage?{kind:'stage',id:b.dataset.stage}:DEBATE.has(a)||RISK.has(a)?{kind:'stage',id:stageOf(a)}:{kind:'agent',id:a};schedule();});
 $('#taHistory').addEventListener('click',e=>{const b=e.target.closest('button[data-report]');if(b)void openReport(b.dataset.report);});
 $('#taDecision').addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&!b.disabled)void decisionAction(b.dataset.act);});
 if(typeof desk.onTradingAgentsEvent==='function')desk.onTradingAgentsEvent(onEvent);
 $('#taDate').value=today();render();
}
async function start(){
 init();
 const q=new URLSearchParams(location.search);
 try{S.ctx=await api('tradingAgentsContext')||{};}catch{S.ctx={};}
 const symbol=q.get('symbol')||S.ctx.symbol||'';if(symbol&&!$('#taSymbol').value)$('#taSymbol').value=String(symbol).toUpperCase();if(q.get('name'))S.ctx={...S.ctx,symbol,name:q.get('name')};
 if(/^\d{4}-\d{2}-\d{2}$/.test(S.ctx.date||''))$('#taDate').value=S.ctx.date;
 picker=initSymbolPicker({input:$('#taSymbol'),info:$('#taSymbolName')});void picker.resolve();
 await Promise.all([loadModels(),loadHistory()]);
 if(Object.keys(activeAgentModels()).length)toggleAgentModels(true);
 // both windows reload together (language change): the main window's chart is not there yet, so ask again for a while
 for(let i=0;i<20&&!q.get('symbol')&&!S.ctx.symbol&&!$('#taSymbol').value;i++){await new Promise(r=>setTimeout(r,500));try{const c=await api('tradingAgentsContext');if(c?.symbol&&!$('#taSymbol').value){S.ctx={...S.ctx,symbol:c.symbol,name:c.name};$('#taSymbol').value=c.symbol;void picker.resolve();}}catch{}}
 // reopening the window shows the newest saved report for the symbol it was opened with, so a finished run is not lost from view
 const sym=$('#taSymbol').value.trim().toUpperCase(),last=sym&&S.history.find(h=>h.symbol===sym);if(last&&!S.report&&!S.running)await openReport(last.id);
 if(typeof desk.tradingAgentsRun!=='function')setStatus(t('ta.unavailable'),true);
 render();
}
start().catch(e=>setStatus(t('ta.failed',{message:e.message}),true));
