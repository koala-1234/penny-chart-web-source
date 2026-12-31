import {t as l10n} from "./i18n.mjs";
import {initBackgroundRendering,refreshBackgroundRendering} from './background-render.mjs';
import {SHORTCUTS,RANGES,defaults,eventChord,findAction,validateBindings,rebindShortcut,shortcutWarning,shortcutLabel,MOVED_KEYS,shortcutSection,isExtraShortcut} from './shortcut-model.mjs';
import {openShortcutsPanel} from './vendor/openalgo-charts.widget.mjs';
const $=s=>document.querySelector(s);
const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(e).visibility!=='hidden';};
// Global lookups include pop-out documents. Only a dialog in the input's own
// document should block its chart keys; another OS window has its own focus.
export function modalOpen(owner=document){return [...owner.querySelectorAll('dialog[open],[role="dialog"]')].some(node=>node.ownerDocument===owner&&(node.matches('dialog[open]')||visible(node)));}
// Register before the chart creates its own capturing keymap.
document.addEventListener('keydown',e=>window.shortcutsUI?.handleKey(e),true);
document.addEventListener('mousedown',e=>{if([1,3,4].includes(e.button)&&(document.querySelector('#shortcutsDialog')?.open||(document.querySelector('#optionsDialog')?.open&&window.optionsTabs?.selected==='shortcuts')||e.target.closest?.('#terminal')))window.shortcutsUI?.handleKey(e);},true);
document.addEventListener('auxclick',e=>{if(e.button===1&&e.target.closest?.('#terminal')&&Object.values(window.appPreferences?.shortcuts||{}).some(keys=>keys.includes('MouseMiddle')))e.preventDefault();},true);
export async function initPreferences(){
 const r=await window.tossDesk.getAppPreferences();if(!r.ok)throw Error(r.error.message);window.appPreferences=r.data;
 const apply=p=>{window.appPreferences=p;if($('#compassPrefetch'))$('#compassPrefetch').checked=p.compassPrefetch===true;$('#backgroundOnClose').checked=p.backgroundOnClose;$('#closeChoice').value=p.closeChoice||'ask';$('#closeChoice').disabled=!p.backgroundOnClose;$('#desktopNotifications').checked=p.desktopNotifications;$('#backgroundRenderSleep').checked=p.backgroundRenderSleep;$('#backgroundReleaseGpu').checked=p.backgroundReleaseGpu;refreshBackgroundRendering();for(const c of window.grid?.cells()||[])c.widget.dataController?.setVisible(!document.hidden);window.shortcutsUI?.refreshHints();window.shortcutsUI?.refreshBindings();window.shelfEditor?.refreshKeys?.();};
 window.tossDesk.onAppPreferences(apply);apply(r.data);await initBackgroundRendering();
 for(const id of ['backgroundOnClose','desktopNotifications','backgroundRenderSleep','backgroundReleaseGpu','compassPrefetch'])if($('#'+id))$('#'+id).onchange=async e=>{const result=await window.tossDesk.saveAppPreferences({[id]:e.target.checked});if(!result.ok){apply(window.appPreferences);$('#status').textContent=result.error.message;}};
 $('#closeChoice').onchange=async e=>{const result=await window.tossDesk.saveAppPreferences({closeChoice:e.target.value});if(!result.ok){apply(window.appPreferences);$('#status').textContent=result.error.message;}};
 $('#quitApp').onclick=()=>window.tossDesk.quitApp();
}
export function initShortcuts(actions){
 const dialog=$('#shortcutsDialog'),rows=$('#shortcutRows'),status=$('#shortcutResult');let draft,capturing;const checked=new Set(JSON.parse(localStorage.getItem('desktop.shortcuts.checked')||'[]'));let checkedOnly=false;
 function refreshHints(){const p=window.appPreferences.shortcuts;if(!window.personalization)$('#shortcutHint').textContent=(p.maximize[0]||l10n("ui.5c1a705c22ba"))+l10n("ui.508c887ec098")+(p.search[0]||l10n("ui.5c1a705c22ba"))+l10n("ui.57b618ce108b")+(p.newTab[0]||l10n("ui.5c1a705c22ba"))+l10n("ui.57fd0ee7aa4c");$('#newWorkspace').title=l10n("ui.be315a2f37ca")+(p.newTab.length?' · '+p.newTab.join(' / '):'');$('#workspaceSave').title=l10n("ui.201c5d5f5232")+(p.save.length?' · '+p.save.join(' / '):'');}
 const filter=document.createElement('input');filter.type='search';filter.placeholder=l10n("ui.0922203ebb4d");filter.className='shortcut-filter';filter.oninput=()=>paint();rows.before(filter);
 function paint(){const position=rows.scrollTop;rows.replaceChildren();const groups=new Map();for(const action of SHORTCUTS.filter(a=>(!checkedOnly||checked.has(a.id))&&(!filter.value||a.label.toLowerCase().includes(filter.value.toLowerCase())))){const row=document.createElement('div');row.className='shortcut-row';const label=document.createElement('span');const mark=document.createElement('input');mark.type='checkbox';mark.checked=checked.has(action.id);mark.setAttribute('aria-label',action.label+l10n("menus.22f289954de0"));mark.onchange=()=>{mark.checked?checked.add(action.id):checked.delete(action.id);localStorage.setItem('desktop.shortcuts.checked',JSON.stringify([...checked]));if(checkedOnly)paint();};label.append(mark,document.createTextNode(action.label));row.append(label);for(let slot=0;slot<2;slot++){const button=document.createElement('button');button.type='button';button.dataset.action=action.id;button.dataset.slot=slot;button.textContent=draft[action.id][slot]||l10n("ui.12c186594027");button.title=l10n("ui.f154676fa206");button.setAttribute('aria-label',action.label+l10n("menus.6d9bc91d61d1")+(slot+1));button.onclick=()=>{capturing={id:action.id,slot};paint();rows.querySelector(`[data-action="${action.id}"][data-slot="${slot}"]`).focus();status.textContent=l10n("ui.802f78e9a812");};if(capturing?.id===action.id&&capturing.slot===slot){button.textContent=l10n("ui.79b03eeb4cde");button.classList.add('recording');}row.append(button);}const clear=document.createElement('button');clear.textContent=l10n("ui.a7abea5bbb50");clear.type='button';clear.onclick=()=>{draft[action.id]=[];capturing=null;paint();status.textContent=l10n("ui.d7639927ed4f");};row.append(clear);const name=shortcutSection(action.id);if(!groups.has(name)){const section=document.createElement('section');section.className='shortcut-section';if(name==='그리기 도구')section.classList.add('shortcut-drawing-section');const head=document.createElement('h4');head.textContent=name;section.append(head);groups.set(name,section);rows.append(section);}groups.get(name).append(row);}rows.scrollTop=position;}
 const tools=document.createElement('div');tools.className='shortcut-tools';const only=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.id='checkedShortcutsOnly';toggle.onchange=()=>{checkedOnly=toggle.checked;paint();};only.append(toggle,l10n("ui.ce89aa1c8917"));const disable=document.createElement('button');disable.id='disableAllShortcuts';disable.textContent=l10n("ui.b372ba1e32da");disable.onclick=()=>{draft=Object.fromEntries(SHORTCUTS.map(a=>[a.id,[]]));capturing=null;paint();status.textContent=l10n("ui.032f1f6ab6ec");};tools.append(only,disable);filter.before(tools);
 function prepare(){draft={...Object.fromEntries(SHORTCUTS.map(a=>[a.id,[]])),...structuredClone(window.appPreferences.shortcuts)};capturing=null;status.textContent='';paint();}
 function open(){window.optionsTabs.open('shortcuts');prepare();}
 document.addEventListener('options:tab',e=>{capturing=null;if(e.detail==='shortcuts')prepare();});
 if(window.optionsTabs.selected==='shortcuts')prepare();
 const isOpen=()=>dialog.open||($('#optionsDialog').open&&window.optionsTabs.selected==='shortcuts');
 $('#openShortcuts').onclick=open;$('#closeShortcuts').onclick=()=>{dialog.close();$('#optionsDialog').close();};dialog.onclose=()=>capturing=null;
 $('#resetShortcuts').onclick=()=>{draft=defaults();capturing=null;paint();status.textContent=l10n("ui.9702ba75fc8e");};
 $('#saveShortcuts').onclick=async()=>{capturing=null;try{const shortcuts=validateBindings(draft),r=await window.tossDesk.saveAppPreferences({shortcuts});if(!r.ok)throw Error(r.error.message);window.appPreferences=r.data;refreshHints();status.textContent=l10n("ui.43eb0d9f4269");paint();}catch(e){status.textContent=e.message;paint();}};
 // The native editor loads lazily. Guard app shortcuts during the gap between
 // closing Options and mounting its actual modal (hidden colour pickers do not count).
 let nativeOpening=null;
 $('#nativeShortcuts').onclick=()=>{if(nativeOpening)return;const pending={cancel:null,timer:null,until:Date.now()+10000};nativeOpening=pending;dialog.close();$('#optionsDialog').close();
  try{pending.cancel=openShortcutsPanel(window.grid.active().widget.context);}catch(e){nativeOpening=null;throw e;}
  const mounted=()=>{if(nativeOpening!==pending)return;if([...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some(visible)||Date.now()>=pending.until){nativeOpening=null;return;}pending.timer=setTimeout(mounted,50);};mounted();
 };
 const handleKey=e=>{
  if(e.defaultPrevented)return;
  const owner=e.target?.ownerDocument||e.view?.document||document;
  if(nativeOpening){e.preventDefault();e.stopImmediatePropagation();if(eventChord(e)==='Escape'){clearTimeout(nativeOpening.timer);nativeOpening.cancel?.();nativeOpening=null;}return;}
  if(isOpen()&&capturing&&rows.ownerDocument===owner){e.preventDefault();e.stopImmediatePropagation();if(e.repeat||e.isComposing)return;const key=eventChord(e);if(!key){status.textContent=l10n("ui.187884e39741");return;}const next=structuredClone(draft),{id,slot}=capturing;try{draft=rebindShortcut(next,id,slot,key);capturing=null;status.textContent=[l10n("ui.d0854bcd8950"),shortcutWarning(key)].filter(Boolean).join(' ');paint();}catch(err){status.textContent=err.message;}return;}
  if(window.iconWindowCapturing||modalOpen(owner)||e.isComposing||e.repeat)return;
  const editable=!!e.target.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]')||!!owner.activeElement?.closest?.('input,textarea,select,[contenteditable],[role="textbox"]'),bindings=window.appPreferences.shortcuts;
  // Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z undo and redo the chart's drawings everywhere in the window (they are reserved keys, so they have no entry in the shortcut list);
  // inside a text field the field keeps its own undo
  if(!editable&&!e.altKey){const chord=eventChord(e);if(chord==='Ctrl+Z'||chord==='Ctrl+Y'||chord==='Ctrl+Shift+Z'){const fn=chord==='Ctrl+Z'?actions.undo:actions.redo;if(fn){let r;try{r=fn();}catch{r=false;}if(r!==false){e.preventDefault();e.stopImmediatePropagation();}}return;}}
  const action=findAction(e,bindings,{editable});
  if(action&&isExtraShortcut(action)){e.preventDefault();e.stopImmediatePropagation();const id=action.slice(4);if(action.startsWith('ind_'))void import('./indicator-organizer.mjs').then(m=>m.toggleIndicatorByKey(id));else{window.chromeUI?.run(id,document.querySelector('[data-shelf-action="'+id+'"]')||document.body);window.chromeUI?.apply?.();}return;}
  if(action&&actions[action]){const result=actions[action]();if(result!==false){e.preventDefault();e.stopImmediatePropagation();}return;}
  // A former Alt key: say where it went instead of letting the chart's own key of the same name act (Alt+F, Alt+H ...).
  const moved=!editable&&MOVED_KEYS[eventChord(e)];
  if(moved&&(bindings[moved[0]]||[]).includes(moved[1])){e.preventDefault();e.stopImmediatePropagation();const s=$('#status');if(s)s.textContent=l10n('shortcut.moved',{old:eventChord(e),key:moved[1],name:shortcutLabel(moved[0])});return;}
  // Grid's fixed Alt+Enter must not survive after the app's binding was changed or disabled.
  if(eventChord(e)==='Alt+Enter'&&!bindings.maximize.includes('Alt+Enter')){e.preventDefault();e.stopImmediatePropagation();}
  if(eventChord(e)==='Escape'&&!bindings.restore.includes('Escape')&&window.grid?.maximized()&&!modalOpen(owner)&&![...owner.querySelectorAll('.oac-overlay')].some(n=>n.ownerDocument===owner&&visible(n))){e.preventDefault();e.stopImmediatePropagation();}
 };
 // Options are hosted in a separate document; native keys must reach the app keymap.
 rows.addEventListener('keydown',e=>{if(rows.ownerDocument!==document&&capturing)handleKey(e);},true);
 rows.addEventListener('mousedown',e=>{if(rows.ownerDocument!==document&&capturing&&[1,3,4].includes(e.button))handleKey(e);},true);
 const rangeText=Object.fromEntries(RANGES.map(([id,label])=>[id,label]));
 Object.assign(actions,Object.fromEntries(['1m','3m','5m','15m','30m','1h','4h','1d','1W','1mo'].map(t=>['interval_'+t,()=>window.grid.active().widget.setInterval(t)])),{intervalCustom:()=>window.chromeUI?.customInterval()},Object.fromEntries(RANGES.map(([id])=>['range_'+id,()=>[...document.querySelectorAll('.oac-bottombar__range')].find(b=>b.textContent.trim()===rangeText[id])?.click()])),Object.fromEntries(['1x1','1x2','2x1','1x3','3x1','2x2','2x3','3x2','3x3'].map(t=>['layout_'+t,()=>window.grid.setPreset(t)])),Object.fromEntries(SHORTCUTS.filter(a=>a.id.startsWith('chart_')).map(a=>[a.id,()=>window.grid.active().widget.setChartType(a.id.slice(6))])),Object.fromEntries(SHORTCUTS.filter(a=>a.id.startsWith('draw_')).map(a=>[a.id,()=>window.grid.active().widget.draw.setTool(a.id==='draw_cursor'?null:a.id.slice(5))])),{fitView:()=>window.fitChartView(),fitAllViews:()=>window.fitChartView(true),undo:()=>window.widget.history.undo(),redo:()=>window.widget.history.redo(),screenshot:()=>window.chartCapture?.save(),screenshotCopy:()=>window.chartCapture?.copy(),aiPanel:()=>window.desk.selectTab('ai'),setupBadge:()=>window.setupBadge?.toggle(),zoomIn:()=>zoom(.8),zoomOut:()=>zoom(1.25),panLeft:()=>pan(-.2),panRight:()=>pan(.2)});
 function zoom(f){const c=window.widget.chart,r=c.getVisibleLogicalRange(),mid=(r.from+r.to)/2,half=(r.to-r.from)*f/2;c.setVisibleLogicalRange({from:mid-half,to:mid+half});}
 function pan(f){const c=window.widget.chart,r=c.getVisibleLogicalRange(),d=(r.to-r.from)*f;c.setVisibleLogicalRange({from:r.from+d,to:r.to+d});}
 const ui={open,refreshBindings(){if(isOpen()){prepare();}},refreshHints,handleKey,run(id){if(actions[id])return actions[id]();}};window.shortcutsUI=ui;refreshHints();return ui;
}
