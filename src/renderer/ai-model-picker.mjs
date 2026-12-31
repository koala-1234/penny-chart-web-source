import {t as l10n} from "./i18n.mjs";
const $=s=>document.querySelector(s);
const names={codex:'Codex',claude:'Claude Code',opencode:'OpenCode',grok:'Grok API','grok-cli':'Grok CLI'};
const icons={codex:'openai',claude:'anthropic',opencode:'opencode',grok:'xai','grok-cli':'xai'};
const labels={'':l10n("ui.7f1d8c413d3d"),minimal:'Minimal',low:'Low',medium:'Medium',high:'High',xhigh:'XHigh',max:'Max',ultra:'Ultra'};
export function initModelPicker({onChange,isBusy}){
 const engine=$('#aiEngine'),model=$('#aiComposerModel'),reasoning=$('#aiComposerReasoning'),note=$('#aiComposeStatus'),provider=$('#aiProviderButton'),menu=$('#aiProviderMenu');
 let catalog=null,status=null,saving=false,pending=null;
 const key=()=>({codex:'codexReasoning',claude:'claudeReasoning',grok:'grokReasoning',opencode:'opencodeVariant'}[engine.value]);
 const modelKey=()=>({codex:'codexModel',claude:'claudeModel',grok:'grokModel',opencode:'opencodeModel'}[engine.value]);
 const selectedId=()=>status?.settings[modelKey()]||'';
 const options=()=>catalog?.models.filter(m=>m.engine===engine.value&&m.available&&m.tools!==false)||[];
 const variants=()=>{const id=selectedId()||(engine.value==='codex'?status?.configured.model:'');return options().find(m=>m.id===id)?.variants||[];};
 function render(){
  if(status?.settings.aiEngine){engine.value=status.settings.aiEngine;try{localStorage.setItem('desktop.ai.engine',engine.value);}catch{}} // 4.0.0: the AI search / screener / help follow the chosen engine (they read this key)
  provider.querySelector('img').src='./assets/ai/'+icons[engine.value]+'.svg';provider.title=names[engine.value];provider.setAttribute('aria-label',l10n("menus.a2d3e846028e")+names[engine.value]);
  model.replaceChildren();
  if(engine.value==='codex')model.add(new Option((status?.configured.model||l10n("ui.deae96b3f935"))+l10n("ui.870f3333157c"),''));
  for(const m of options())model.add(new Option(m.name+(m.engine==='opencode'?(m.free?l10n("ui.2b6fe674bdf9"):l10n("ui.75a5971fe7af")):''),m.id));
  const id=selectedId();if(![...model.options].some(o=>o.value===id))model.add(new Option(id||l10n("ui.c7de481481dd"),id));model.value=id;model.title=model.selectedOptions[0]?.textContent||l10n("ui.3317f8c6d767");
  const values=variants(),value=status?.settings[key()]||'';reasoning.replaceChildren();
  const implicit=engine.value==='codex'?status?.configured.reasoning:engine.value==='grok'?'high':'';
  for(const v of ['',...values])reasoning.add(new Option(!v&&implicit?(labels[implicit]||implicit)+l10n("ui.870f3333157c"):labels[v]||v,v));
  if(value&&!values.includes(value))reasoning.add(new Option((labels[value]||value)+l10n("ui.3794c2beba40"),value));reasoning.value=value;
  engine.disabled=saving;provider.disabled=saving;model.disabled=saving||engine.value==='grok-cli';reasoning.disabled=saving||!values.length;
  note.textContent=engine.value==='grok-cli'?l10n('ai.grokCli.'+(status?.grokCli?.state||'unknown')):engine.value==='grok'?(status?.grok.connected?l10n("ui.600e57281856"):l10n("ui.b2b38e2702a2")):engine.value==='claude'?({authenticated:l10n("ui.cbd515d49b0c"),signedOut:l10n("ui.313aaebb1791"),missing:l10n("ui.4d38c722a95e")}[status?.claudeAuth?.state]||l10n("ui.603ee97197a1")):engine.value==='opencode'?(status?.settings.opencodeFreeOnly?l10n("menus.5648ec02059a"):l10n("ui.19578fce80d1")):(status?.codex?l10n("ui.12a4aaa7e539"):l10n("ui.0705ae925bdc"));
  for(const b of menu.querySelectorAll('[data-engine]'))b.setAttribute('aria-selected',String(b.dataset.engine===engine.value));
 }
 async function load(refresh=false){if(pending)return pending;pending=(async()=>{const r=await window.tossDesk.aiModels({refresh});if(!r.ok)throw Error(r.error.message);catalog=r.data;return catalog;})();try{return await pending;}finally{pending=null;}}
 async function save(patch){saving=true;render();try{const r=await window.tossDesk.aiSaveSettings(patch);if(!r.ok)throw Error(r.error.message);if(status)status.settings=r.data;await onChange();}catch(e){note.textContent=e.message;}finally{saving=false;render();}}
 function close(){menu.hidden=true;provider.setAttribute('aria-expanded','false');}
 provider.onclick=()=>{const open=menu.hidden;menu.hidden=!open;provider.setAttribute('aria-expanded',String(open));if(open)(menu.querySelector('[aria-selected=true]')||menu.querySelector('button'))?.focus();};
 for(const b of menu.querySelectorAll('[data-engine]'))b.onclick=()=>{engine.value=b.dataset.engine;close();provider.focus();engine.dispatchEvent(new Event('change'));};
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.ai-provider'))close();});
 menu.onkeydown=e=>{const buttons=[...menu.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close();provider.focus();}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();}};
 engine.onchange=()=>{if(!saving)void save({aiEngine:engine.value});};
 model.onchange=()=>{if(saving||engine.value==='grok-cli')return;const m=options().find(m=>m.id===model.value),current=status?.settings[key()]||'';void save({[modelKey()]:model.value,[key()]:(m?.variants||[]).includes(current)?current:'',...(engine.value==='opencode'?{opencodeFreeOnly:m?.free!==false}:{})});};
 reasoning.onchange=()=>{if(!saving&&(!reasoning.value||variants().includes(reasoning.value)))void save({[key()]:reasoning.value});};
 async function update(data){status=data;try{if(!catalog)await load();render();}catch(e){note.textContent=e.message;}}
 return {open:()=>window.optionsTabs.open('models'),load,update,setBusy:()=>{},get catalog(){return catalog;}};
}
