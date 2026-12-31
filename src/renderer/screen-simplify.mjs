import {t as l10n} from "./i18n.mjs";
export const SIMPLIFY_ITEMS=[['topToolbar',l10n("menus.27a6abfa1b60")],['leftToolbar',l10n("menus.06260bf82373")],['rightToolbar',l10n("menus.b061df8e0174")],['headerTools',l10n("menus.797ce0af93b1")],['workspaceTabs',l10n("menus.be868a09278c")],['panelTabs',l10n("menus.c9688928df5c")],['auxTools',l10n("menus.bd9055294094")],['statusBar',l10n("menus.a9c340ed1336")],['sidePanels',l10n('simplify.sidePanels')]];
const KEY='desktop.screenSimplify.v1',DEFAULT_ITEMS=['panelTabs','auxTools'];
export function normalizeSimplify(value,fallback={hidden:false,items:DEFAULT_ITEMS}){
 return {hidden:typeof value?.hidden==='boolean'?value.hidden:fallback.hidden,items:Array.isArray(value?.items)?[...new Set(value.items.filter(k=>SIMPLIFY_ITEMS.some(([id])=>id===k)))]:[...fallback.items]};
}
export function initScreenSimplify(head){
 if(window.screenSimplify)return window.screenSimplify;
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./screen-simplify.css',import.meta.url).href;document.head.append(style);
 let state,menu=null;
 try{state=normalizeSimplify(JSON.parse(localStorage.getItem(KEY)),{hidden:localStorage.getItem('desktop.editTools.hidden')==='true',items:DEFAULT_ITEMS});}catch{state=normalizeSimplify(null);}
 if(window.desktopWindow?.screenSimplify)state=normalizeSimplify(window.desktopWindow.screenSimplify,state);
 const button=document.createElement('button');button.id='dockTabsToggle';button.type='button';button.className='simplify-toggle';button.textContent=l10n("ui.65575a7c846c");button.title=l10n("ui.41785d25300f");button.setAttribute('aria-label',button.title);button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');const first=head.querySelector('#openLayouts');if(first)first.before(button);else head.append(button);
 // 4.0.12 (user): 양옆 보조탭. CSS hides every node without a chart cell; here the chart nodes that stood beside one share the
 // freed space in their old proportions. The dock re-renders its DOM, so this runs again on every change while active.
 const CELL='.oac-grid__cell';let fillObs=null,fillQueued=false;
 function fit(){fillQueued=false;const root=document.getElementById('dockWorkspace');if(!root)return;
  for(const e of root.querySelectorAll('[data-simp-fill]')){delete e.dataset.simpFill;e.style.removeProperty('--simp-grow');}
  if(!document.body.classList.contains('simplify-sidePanels'))return;
  for(const box of [root,...root.querySelectorAll('.dock-split')]){const kids=[...box.children].filter(c=>c.matches('.dock-group,.dock-split'));
   const keep=kids.filter(c=>c.querySelector(CELL));if(!keep.length||keep.length===kids.length)continue;
   const grow=keep.map(c=>parseFloat(c.style.flexGrow)>0?parseFloat(c.style.flexGrow):1),sum=grow.reduce((a,b)=>a+b,0);
   keep.forEach((c,i)=>{c.dataset.simpFill='';c.style.setProperty('--simp-grow',String(grow[i]/sum));});}
  dispatchEvent(new Event('resize'));}
 function watchFill(on){const root=document.getElementById('dockWorkspace');
  if(on&&!fillObs&&root){fillObs=new MutationObserver(m=>{if(m.every(r=>r.type==='attributes'&&r.attributeName==='data-simp-fill'||r.attributeName==='style'&&r.target.dataset?.simpFill!==undefined))return;if(!fillQueued){fillQueued=true;requestAnimationFrame(fit);}});fillObs.observe(root,{childList:true,subtree:true});}
  if(!on&&fillObs){fillObs.disconnect();fillObs=null;}fit();}
 function apply(next,persist=true){
  state=normalizeSimplify(next,state);document.body.classList.remove('edit-tools-hidden');
  for(const [id]of SIMPLIFY_ITEMS)document.body.classList.toggle('simplify-'+id,state.hidden&&state.items.includes(id));
  button.setAttribute('aria-pressed',String(state.hidden));
  watchFill(state.hidden&&state.items.includes('sidePanels'));
  if(persist){localStorage.setItem(KEY,JSON.stringify(state));localStorage.setItem('desktop.editTools.hidden',String(state.hidden));}
  window.dispatchEvent(new CustomEvent('edit-tools:changed',{detail:structuredClone(state)}));paint();
 }
 async function set(next){apply(next);const r=await window.tossDesk.editTools(structuredClone(state));if(!r.ok&&menu)menu.querySelector('.simplify-note').textContent=r.error.message;return r;}
 function close(focus=false){const open=!!menu;menu?.remove();menu=null;button.setAttribute('aria-expanded','false');if(open&&focus)button.focus();}
 function paint(){if(!menu)return;for(const input of menu.querySelectorAll('[data-simplify-item]'))input.checked=state.items.includes(input.dataset.simplifyItem);menu.querySelector('.simplify-state').textContent=state.hidden?l10n("menus.6c9fa5997b7f"):l10n("menus.c31d8df8af67");}
 function open(){
  if(menu){close();return;}
  window.layoutPicker?.close?.();document.querySelector('#cameraModeMenu')?.remove();
  menu=document.createElement('div');menu.id='screenSimplifyMenu';menu.setAttribute('role','dialog');menu.setAttribute('aria-label',l10n("menus.b909e6eff708"));button.setAttribute('aria-controls',menu.id);button.setAttribute('aria-expanded','true');
  const title=document.createElement('div');title.className='simplify-heading';title.innerHTML=`<strong>${l10n("ui.65575a7c846c")}</strong><span class="simplify-state"></span>`;menu.append(title);
  const note=document.createElement('p');note.className='simplify-note';note.textContent=l10n("ui.20a385bd9720");menu.append(note);
  const list=document.createElement('div');list.className='simplify-items';
  for(const [id,label]of SIMPLIFY_ITEMS){const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.simplifyItem=id;input.onchange=()=>{const selected=[...menu.querySelectorAll('[data-simplify-item]:checked')].map(i=>i.dataset.simplifyItem);void set({...state,items:selected});};row.append(input,document.createTextNode(label));list.append(row);}
  menu.append(list);const hint=document.createElement('p');hint.className='simplify-hint';hint.textContent=l10n("ui.7bcff9e62675");menu.append(hint);
  document.body.append(menu);paint();
  const r=button.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,r.bottom+6))+'px';menu.querySelector('input').focus();
 }
 button.onclick=()=>{close();void set({...state,hidden:!state.hidden});};button.oncontextmenu=e=>{e.preventDefault();open();};
 document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)&&!button.contains(e.target))close();},true);
 addEventListener('keydown',e=>{if(e.key==='Escape'&&menu){e.preventDefault();close(true);}});addEventListener('resize',()=>close());
 window.tossDesk.onEditTools?.(next=>apply(next,false));
 
 const api={state:()=>structuredClone(state),isHidden:id=>state.hidden&&state.items.includes(id),set,toggle:()=>set({...state,hidden:!state.hidden}),open,close};window.screenSimplify=api;apply(state);return api;
}
