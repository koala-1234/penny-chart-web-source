import ko from './locales/ko.mjs';
import en from './locales/en.mjs';
import LIGHT_SHEETS from './light/index.mjs';
import {lightCss} from './light-transform.mjs';
export const LANGUAGE_KEY='penny.ui.language.v1';
export const STYLE_KEY='penny.ui.style.v1';
export const SETUP_KEY='penny.ui.setup.v1';
const read=(key,fallback)=>{try{return localStorage.getItem(key)||fallback;}catch{return fallback;}};
// 3.2.100: English and the light style are open. ENGLISH_READY stays as the one switch (here and in main-locale.cjs).
export const ENGLISH_READY=true;
export let language=ENGLISH_READY&&read(LANGUAGE_KEY,'ko')==='en'?'en':'ko';
export let startMode=read('penny.ui.startMode.v1','basic')==='starter'?'starter':'basic';
export let style=read(STYLE_KEY,'dark')==='light'?'light':'dark';
export function t(key,values={}){const text=(language==='en'?en[key]:ko[key])??ko[key];if(text===undefined)throw Error('Unknown UI translation key: '+key);return text.replace(/\{(\w+)\}/g,(match,name)=>Object.hasOwn(values,name)?String(values[name]):match);}
export function applyStyle(){if(typeof document==='undefined')return;document.documentElement.dataset.style=style;document.documentElement.lang=language;document.documentElement.style.colorScheme=style;document.body?.classList.toggle('light',style==='light');}
export function bindStatic(root=document){for(const el of root.querySelectorAll('[data-locale-bind]')){const binding=JSON.parse(el.dataset.localeBind);for(const [index,key,before,after]of binding.text){const node=el.childNodes[index];if(node?.nodeType===3)node.nodeValue=before+t(key)+after;}for(const [attr,key]of binding.attrs)el.setAttribute(attr,t(key));}}
// Light mode: next to every stylesheet this page links (also ones added later), load its light counterpart light/<name>.css.
const LIGHT=new Set(LIGHT_SHEETS);
function lightSheets(){
 const add=link=>{const name=(link.getAttribute('href')||'').split(/[?#]/)[0].split('/').pop();if(!LIGHT.has(name)||link.dataset.lightFor||document.querySelector('link[data-light-for="'+name+'"]'))return;const l=document.createElement('link');l.rel='stylesheet';l.dataset.lightFor=name;l.href=new URL('./light/'+name,import.meta.url).href;link.after(l);};
 // <style> blocks that modules add themselves get the same treatment, converted here (light-transform.mjs)
 const inline=el=>{if(el.dataset.lightOf||el.dataset.lightDone)return;el.dataset.lightDone='1';const css=lightCss(el.textContent);if(!css)return;const l=document.createElement('style');l.dataset.lightOf='1';l.textContent=css;el.after(l);};
 const visit=n=>{if(n.nodeType!==1)return;if(n.tagName==='LINK'&&n.rel==='stylesheet')add(n);else if(n.tagName==='STYLE')inline(n);};
 for(const el of document.querySelectorAll('link[rel=stylesheet],style'))visit(el);
 new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes){visit(n);if(n.nodeType===1&&n.querySelector)for(const el of n.querySelectorAll('style'))inline(el);}}).observe(document.documentElement,{childList:true,subtree:true});}
// Names the app saved in one language (default group names, macro symbol names, screener preset names) are shown in the
// current one where they are read. Only these known defaults are mapped, in both directions; anything the user typed stays as typed.
const SAVED_DEFAULTS=["ui.a447fc3a41fb","ui.013ec9131436","ui.adde156cc30b","ui.0f4913ab685f","ui.5ed07479ecc4","ui.47576cd9781e","ui.4e982834d5a3","menus.78a94f56e31d","ui.b95dce44aeb0","ui.e6ebeebe7d67","ui.3c1db0337a4f","menus.4c480199ca63","ui.13468aa80bcb","ui.7679d0e2e6fd","menus.7f43f859f32f","ui.cf5632c7ab52","ui.7db01cfb1164","ui.7c587c6685f8","ui.b4a1d9e6e276","menus.1502db92b02b","menus.7d7ac2fbbb2c","ui.5bd185a2a9c4","ui.ac5bafa5ae58","ui.e613eaa3bb51","ui.17d21ee3827f","ui.38d20ff5c827","ui.ea96cf7a3355","ui.b9dd29ee2a33","ui.4c0174d38048","menus.0bba2194c24e"];
let savedMap;
export function savedName(value){if(typeof value!=='string')return value;savedMap??=new Map([['관심종목','ui.a447fc3a41fb'],...SAVED_DEFAULTS.flatMap(k=>[[ko[k],k],[en[k],k]])]);   /* '관심종목' is the old Korean default group name (now 북마크) */const k=savedMap.get(value.trim());return k?t(k):value;}
let started=false;
// nextMode 'keep' (settings default) leaves the current layout and bookmarks alone; only an explicit basic / starter rearranges them.
export async function saveChoices(nextLanguage,nextStyle,nextMode='keep'){if(!['ko','en'].includes(nextLanguage)||!['dark','light'].includes(nextStyle))throw Error('Invalid UI preference');
 if(nextLanguage==='en'&&!ENGLISH_READY)throw Error(t('preferences.englishUnavailable'));
 if(!['keep','basic','starter'].includes(nextMode))throw Error('Invalid start mode');const keep=nextMode==='keep';if(keep)nextMode=startMode;
 if(window.tossDesk?.saveAppPreferences){const result=await window.tossDesk.saveAppPreferences({language:nextLanguage,style:nextStyle,startMode:nextMode,uiSetupVersion:1});if(!result.ok)throw Error(result.error?.message||'Unable to save preferences');}
 window.PennyNative?.setUiPreferences?.(nextLanguage,nextStyle,nextMode);
 if(!keep)localStorage.setItem('penny.ui.pendingMode',nextMode);localStorage.setItem('penny.ui.startMode.v1',nextMode);
 localStorage.setItem(LANGUAGE_KEY,nextLanguage);localStorage.setItem(STYLE_KEY,nextStyle);localStorage.setItem(SETUP_KEY,'1');location.reload();
}
export function preferencesPanel(firstRun=false){const section=document.createElement(firstRun?'dialog':'section');if(firstRun)section.setAttribute('data-modal','');section.className=firstRun?'penny-ui-setup':'op-sec settings-group';
 section.innerHTML=`<h2 class="preferences-heading">${t(firstRun?'preferences.first':'preferences.title')}</h2>
 <div class="preferences-fields">
  <label><span>${t('preferences.language')}</span> <select data-ui-language>
   <option value="ko">한국어</option>
   <option value="en"${ENGLISH_READY?'':' disabled'}>${ENGLISH_READY?'English':t('preferences.englishDevelopment')}</option>
  </select></label>
  <label><span>${t('preferences.style')}</span> <select data-ui-style>
   <option value="dark">${t('preferences.dark')}</option>
   <option value="light">${t('preferences.light')}</option>
  </select></label>
  <label><span>${t('preferences.workspace')}</span> <select data-ui-mode>
   ${firstRun?'':'<option value="keep">'+t('preferences.keepLayout')+'</option>'}
   <option value="basic">${t('preferences.basic')}</option>
   <option value="starter">${t('preferences.starter')}</option>
  </select></label>
 </div>
 <div class="preferences-footer">
  <p>${t('preferences.keep')}</p>
  <button type="button" data-ui-save>${t('preferences.save')}</button>
 </div>
 <p class="preferences-feedback" role="status" data-ui-error></p>`;
 section.querySelector('[data-ui-language]').value=language;section.querySelector('[data-ui-style]').value=style;section.querySelector('[data-ui-mode]').value=firstRun?startMode:'keep';
 section.querySelector('[data-ui-save]').onclick=async()=>{const button=section.querySelector('button');button.disabled=true;try{await saveChoices(section.querySelector('[data-ui-language]').value,section.querySelector('[data-ui-style]').value,section.querySelector('[data-ui-mode]').value);}catch(e){section.querySelector('[data-ui-error]').textContent=e.message;button.disabled=false;}};
 if(firstRun){section.addEventListener('cancel',e=>e.preventDefault());document.body.append(section);section.showModal();}return section;
}
export async function boot(){if(started)return;started=true;
 if(window.tossDesk?.getAppPreferences){try{const result=await window.tossDesk.getAppPreferences();if(result.ok){const p=result.data;startMode=p.startMode==='starter'?'starter':'basic';localStorage.setItem('penny.ui.startMode.v1',startMode);if(p.setupId&&p.setupId!==read('penny.ui.appliedModeToken','')){localStorage.setItem('penny.ui.pendingMode',startMode);localStorage.setItem('penny.ui.modeToken',p.setupId);}language=ENGLISH_READY&&p.language==='en'?'en':'ko';style=p.style==='light'?'light':'dark';localStorage.setItem(LANGUAGE_KEY,language);localStorage.setItem(STYLE_KEY,style);if(p.uiSetupVersion===1)localStorage.setItem(SETUP_KEY,'1');}}catch{}}
 else if(window.PennyNative?.getUiPreferences){try{const p=JSON.parse(window.PennyNative.getUiPreferences());if(p.configured){startMode=p.startMode==='starter'?'starter':'basic';localStorage.setItem('penny.ui.startMode.v1',startMode);language=ENGLISH_READY&&p.language==='en'?'en':'ko';style=p.style==='light'?'light':'dark';localStorage.setItem(LANGUAGE_KEY,language);localStorage.setItem(STYLE_KEY,style);localStorage.setItem(SETUP_KEY,'1');}}catch{}}
 if(!window.tossDesk&&!read(SETUP_KEY,'')&&!read('penny.ui.hadDataBeforeSetup',''))localStorage.setItem('penny.ui.hadDataBeforeSetup',localStorage.getItem('penny.android.v1')?'1':'0');
 applyStyle();bindStatic();const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./appearance.css',import.meta.url).href;document.head.append(link);if(style==='light')lightSheets();
 window.appLanguage={get value(){return language;},t};
 if(window.tossDesk?.onAppPreferences)window.tossDesk.onAppPreferences(p=>{if((ENGLISH_READY&&p.language==='en'?'en':'ko')!==language||(p.style==='light'?'light':'dark')!==style)location.reload();});
 window.addEventListener('storage',event=>{if([LANGUAGE_KEY,STYLE_KEY].includes(event.key))location.reload();});
 // Only the main page owns onboarding. Utility and detached windows share preferences.
 const main=/\/(index\.html)?$/.test(location.pathname);if(main&&!window.tossDesk?.testMode&&!read(SETUP_KEY,''))setTimeout(()=>preferencesPanel(true),150);
 if(main&&document.querySelector('#settingsView'))document.querySelector('#settingsView').prepend(preferencesPanel());
}
applyStyle();


export async function applyStartMode(){
 const mode=localStorage.getItem('penny.ui.pendingMode');if(!['basic','starter'].includes(mode))return;
 if(window.tossDesk){
  if(!window.dockWorkspace||!window.desktopUI||!window.grid||!window.desk)throw Error('Workspace is not ready');
  window.desktopUI.save();localStorage.setItem('penny.ui.workspaceBackup',JSON.stringify(window.desktopUI.getState()));const backup=await window.tossDesk.layoutPut({name:'Before setup '+new Date().toISOString(),state:window.desktopUI.getState()});if(!backup.ok)console.warn('Named backup unavailable; local workspace backup preserved.');
  const leaf=tabs=>({id:crypto.randomUUID(),tabs,active:tabs[0]});const chart='chart:'+window.grid.cells()[0].id;
  const tree=mode==='basic'?leaf([chart]):{id:crypto.randomUUID(),axis:'x',ratio:.72,a:leaf([chart]),b:{id:crypto.randomUUID(),axis:'y',ratio:.5,a:leaf(['watch']),b:leaf(['ai'])}};
  const hidden=()=>({group:leaf([]),width:280,visible:false});window.dockWorkspace.restore({tree,floating:[],sides:{left:hidden(),right:hidden()},tabsHidden:mode==='basic'});
  if(mode==='starter'){for(const symbol of ['005930','000660','AAPL','MSFT','NVDA','SPY','QQQ'])if(!window.desk.hasWatch(symbol))await window.desk.addWatch(symbol,{interactive:false,color:'red'});}
  window.desktopUI.save();
 }else{
  const key='penny.android.v1',raw=localStorage.getItem(key),state=JSON.parse(raw||'{}');if(raw)localStorage.setItem('penny.ui.beforeSetup.'+Date.now(),raw);
  // Reinstallation changes the starting view and adds examples without deleting personal lists.
  if((!raw||read('penny.ui.hadDataBeforeSetup','')==='0')&&mode==='basic'){state.watch=[];state.indicatorSettings=[{id:'volume',settings:{}}];}
  if(mode==='starter'){state.watch=state.watch||[];for(const [symbol,name,provider]of [['KRW-BTC','비트코인','upbit'],['KRW-ETH','이더리움','upbit'],['KRW-SOL','솔라나','upbit'],['BTCUSDT','비트코인','binance'],['ETHUSDT','이더리움','binance']])if(!state.watch.some(i=>i.symbol===symbol&&i.provider===provider))state.watch.push({symbol,name,provider,tags:[]});if(!raw)state.indicatorSettings=[{id:'ema',settings:{length:20}},{id:'volume',settings:{}}];}
  state.view=mode==='basic'?'chart':'watch';localStorage.setItem(key,JSON.stringify(state));
 }
 localStorage.setItem('penny.ui.hadDataBeforeSetup','1');localStorage.removeItem('penny.ui.pendingMode');localStorage.setItem('penny.ui.appliedModeToken',localStorage.getItem('penny.ui.modeToken')||'manual');
}


export const uiLocale=()=>language==='en'?'en-US':'ko-KR';
// 3.2.103: text the app computed and saved in one language (Market compass snapshots) is shown in the current one.
// Exact table texts and templates with {placeholders} are mapped back to their key; anything else stays as saved.
let relocal;
function relocalTables(){
 if(relocal)return relocal;const exact=new Map(),templates=[];
 const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 for(const table of [ko,en])for(const [k,v] of Object.entries(table)){if(typeof v!=='string'||v.length<2||!v.replace(/\{\w+\}/g,'').trim())continue;/* a text that is only a placeholder matches everything, without end */
  if(!/\{\w+\}/.test(v)){if(!exact.has(v))exact.set(v,k);continue;}
  const names=[];const re=new RegExp('^'+esc(v).replace(/\\\{(\w+)\\\}/g,(_m,n)=>{names.push(n);return '(.+?)';})+'$');templates.push({re,names,k,lead:v.split('{')[0]});}
 return relocal={exact,templates};}
export function relocalizeText(value){
 if(typeof value!=='string'||!value)return value;const {exact,templates}=relocalTables();
 const k=exact.get(value);if(k)return t(k);
 for(const tp of templates){if(tp.lead&&!value.startsWith(tp.lead))continue;const m=value.match(tp.re);if(m){const vals={};tp.names.forEach((n,i)=>vals[n]=relocalizeText(m[i+1]));return t(tp.k,vals);}}
 return value;}
export function relocalizeDeep(value){
 if(typeof value==='string')return relocalizeText(value);
 if(Array.isArray(value))return value.map(relocalizeDeep);
 if(value&&typeof value==='object'){const out={};for(const [k,v] of Object.entries(value))out[k]=relocalizeDeep(v);return out;}
 return value;}
// 3.2.105: a user-given name (saved screen, folder, group) shows in the UI language only when it is exactly an app text
// (e.g. a preset name saved while the app was Korean); no template matching, so free-form names are never half translated.
export function relocalizeName(value){if(typeof value!=='string'||!value)return value;const k=relocalTables().exact.get(value);return k?t(k):value;}
