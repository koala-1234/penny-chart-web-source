import {t as l10n} from "./i18n.mjs";
// AI screening as a conversation (right-hand column of the screener window): pick the company (engine) and model, then
// talk - "나스닥100 중 거래량 터진 종목", then "그 중에 20일선 위만", "주봉으로 다시". Each turn goes to the main window's
// AI with the recent conversation and the current screener state, the AI writes / adjusts the formula and run_screener
// fills this window and scans. Empty chat shows the ready-made requests.
import {SCREEN_PRESETS} from './screener-ai.mjs';
const $=id=>document.getElementById(id);
const ENGINES=[['opencode',l10n("ui.eeff721b59f5")],['claude','Claude'],['codex','Codex (ChatGPT)'],['grok','Grok (xAI)']];
const ENGINE_KEY='desktop.screener.aiEngine',MODEL_KEY='desktop.screener.aiModel';
const get=(k,d)=>{try{return localStorage.getItem(k)||d;}catch{return d;}},put=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function initScreenerChat({config}){
 const box=document.createElement('aside');box.id='aiChat';box.className='ai-chat';box.setAttribute('aria-label',l10n("ui.4bf34ea5567e"));
 box.innerHTML=`<header class="ac-head"><strong>${l10n("ui.02d509e772e9")}</strong><button type="button" class="ac-fold" title="${l10n("ui.2f83c3fac35f")}" aria-label="${l10n("ui.2f83c3fac35f")}">⟨</button></header><button type="button" class="ac-rail" aria-label="${l10n("ui.406d1d903872")}" title="${l10n("ui.02d509e772e9")}"><span>✦</span></button>`+
  `<div class="ac-pick"><label>${l10n("ui.ea129229f7bd")}<select id="acEngine"></select></label><label>${l10n("ui.3317f8c6d767")}<select id="acModel"><option value="">${l10n("ui.75ff8c3867f8")}</option></select></label></div>`+
  '<div class="ac-log" id="acLog" aria-live="polite"></div>'+
  `<div class="ac-compose"><select id="acPreset" aria-label="${l10n("ui.da2a7461a36d")}"></select><textarea id="acInput" rows="3" placeholder="${l10n("ui.c6d01a85d124")}" aria-label="${l10n("ui.f75f682c3d2a")}"></textarea>`+
  `<div class="ac-actions"><button type="button" id="acNew">${l10n("ui.b69c6bc2cb03")}</button><button type="button" id="acSend" class="primary">${l10n("ui.f4cba30a775a")}</button><button type="button" id="acStop" hidden>${l10n("ui.9cb606b22df4")}</button></div></div>`;
 document.body.append(box);document.body.classList.add('with-chat');
 // 2.6.18: starts folded to a slim rail; opening it is one click on the rail
 const fold=on=>{box.classList.toggle('folded',on);document.body.classList.toggle('chat-folded',on);if(!on)setTimeout(()=>input.focus(),0);};
 const log=$('acLog'),input=$('acInput'),engineSel=$('acEngine'),modelSel=$('acModel');
 for(const [id,label] of ENGINES)engineSel.add(new Option(label,id));engineSel.value=get(ENGINE_KEY,get('desktop.ai.engine','opencode'));if(!engineSel.value)engineSel.value='opencode';
 let models=[],turns=[],busy=false,current=null;
 async function loadModels(){try{const r=await window.tossDesk.aiModels({refresh:false});models=r.ok?r.data.models||[]:[];}catch{models=[];}fillModels();}
 function fillModels(){const engine=engineSel.value,saved=get(MODEL_KEY+'.'+engine,'');modelSel.replaceChildren(new Option(l10n("ui.75ff8c3867f8"),''));
  for(const m of models.filter(m=>m.engine===engine&&m.available!==false&&(engine!=='opencode'||m.free||m.tools))){const o=new Option(m.name+(m.costLabel?' · '+m.costLabel:''),m.id);modelSel.add(o);}
  modelSel.value=[...modelSel.options].some(o=>o.value===saved)?saved:'';}
 engineSel.onchange=()=>{put(ENGINE_KEY,engineSel.value);fillModels();};modelSel.onchange=()=>put(MODEL_KEY+'.'+engineSel.value,modelSel.value);
 void loadModels();
 // ---- conversation ----
 function bubble(kind,html){const b=document.createElement('div');b.className='ac-msg '+kind;b.innerHTML=html;log.append(b);log.scrollTop=log.scrollHeight;return b;}
 const presetSel=$('acPreset');presetSel.add(new Option(l10n("ui.5abcf746c973"),''));for(const [g,items] of SCREEN_PRESETS){const og=document.createElement('optgroup');og.label=g;for(const t of items)og.append(new Option(t,t));presetSel.append(og);}
 presetSel.onchange=()=>{if(!presetSel.value)return;input.value=presetSel.value;presetSel.value='';input.focus();input.setSelectionRange(input.value.length,input.value.length);};
 function examples(){const wrap=document.createElement('div');wrap.className='ac-examples';wrap.innerHTML=`<p class="ac-hint">${l10n("ui.8efe1746fa65")}</p>`;return wrap;}
 function reset(){turns=[];log.replaceChildren(examples());}
 reset();
 $('acNew').onclick=()=>{if(!busy)reset();};
 box.querySelector('.ac-fold').onclick=()=>fold(!box.classList.contains('folded'));box.querySelector('.ac-rail').onclick=()=>fold(false);fold(true);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send();}});
 $('acSend').onclick=send;
 $('acStop').onclick=()=>{if(!current)return;const partial=String(current.a||'').trim();void window.tossDesk.screenerAiStop?.();finish((partial?esc(partial).replace(/\n/g,'<br>')+'<br>':'')+`<span class="bad">${l10n("ui.5df5e6bd2381")}</span>`);};
 function contextText(){const c=config();const recent=turns.slice(-4).map(t=>l10n("ui.87103650a520")+t.q+'\nAI: '+String(t.a||'').slice(0,500)).join('\n');
  return [recent&&l10n("ui.b6784968d26b")+recent,l10n("ui.1b1c8d4232ed")+(c.screenName||'')+l10n("ui.f8a8b1975b5c")+c.scope+(c.scope==='custom'?' ('+String(c.customSymbols||'').slice(0,300)+')':'')+l10n("ui.4696b9529808")+c.interval+l10n("ui.3bfac7818b67")+(c.formulaText||l10n("ui.04917bcf89f4"))].filter(Boolean).join('\n\n');}
 async function send(){
  const text=input.value.trim();if(!text||busy)return;log.querySelector('.ac-examples')?.remove();
  bubble('user',esc(text));input.value='';busy=true;$('acSend').disabled=true;$('acStop').hidden=false;
  current={q:text,a:'',bubble:bubble('ai thinking',`<span class="ac-think ai-wait">${l10n("ui.55b50b1f4717")}</span><div class="ac-steps"></div>`)};turns.push(current);
  const r=await window.tossDesk.screenerAi({text,engine:engineSel.value,model:modelSel.value,context:contextText()}).catch(e=>({ok:false,error:{message:e.message}}));
  if(!r?.ok)finish('<span class="bad">'+esc(r?.error?.message||l10n("ui.71182ebd6892"))+'</span>');
 }
 function finish(html){if(current){current.bubble.classList.remove('thinking');current.bubble.innerHTML=html;}busy=false;$('acSend').disabled=false;$('acStop').hidden=true;current=null;log.scrollTop=log.scrollHeight;input.focus();}
 window.tossDesk?.onScreenerAiEvent?.(ev=>{
  if(!current)return;
  if(ev.type==='status'){const s=current.bubble.querySelector('.ac-steps');if(s){const d=document.createElement('div');d.textContent=ev.text;s.append(d);while(s.children.length>4)s.firstChild.remove();}}
  else if(ev.type==='error'){current.a+=ev.text;}
  else if(ev.type==='done'){const answer=String(ev.raw||'').trim()||current.a||l10n("ui.8d8680373c2b");current.a=answer;finish(esc(answer).replace(/\n/g,'<br>'));}
  log.scrollTop=log.scrollHeight;
 });
 // run_screener filled the form → note it, then the result count when the scan ends
 let pending=null,pendingName='';
 window.addEventListener('screener-preset-applied',e=>{if(current)fold(false);bubble('ready',l10n("ui.3d358edec358"));pendingName=e.detail?.screenName||l10n("ui.02d509e772e9");pending=bubble('system',`${l10n("ui.824253dbb12e")} <b>`+esc(pendingName)+`</b> → <span class="ai-wait">${l10n("ui.e390683d5773")}</span>`);for(const el of [document.getElementById('advanced'),document.getElementById('screenName')]){if(!el)continue;el.classList.remove('formula-flash');void el.offsetWidth;el.classList.add('formula-flash');setTimeout(()=>el.classList.remove('formula-flash'),2600);}document.getElementById('advanced')?.setAttribute('open','');scrollTo({top:0,behavior:'smooth'});});
 // the scan says how it ended: passed / checked, or why it could not run (no API, bad formula …)
 window.addEventListener('screener-scan-done',e=>{if(!pending)return;const d=e.detail||{};pending.innerHTML=`${l10n("ui.824253dbb12e")} <b>`+esc(pendingName)+'</b> → '+(d.error?`<span class="bad">${l10n("ui.9cfb2d3923d1")} `+esc(d.error)+'</span>':`<span class="ac-count">${l10n("ui.66409b627261")} `+d.passed+l10n("ui.1d950a8a75df")+d.checked+'</span>');pending=null;log.scrollTop=log.scrollHeight;});
 return {send:t=>{input.value=t;return send();}};
}
