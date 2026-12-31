import {t as l10n} from "./i18n.mjs";
import {maAlertGroup} from "./ma-alerts.mjs";
// Reparent original controls only; the engine still owns changes, validation and Cancel.
// The native style tab is on screen when the pane holds plot style rows (colour / opacity of a plot).
const isStylePane=pane=>!!pane?.querySelector('.oac-row[data-key$=":opacity"],.oac-row[data-key$=":color"]');
// 3.2.39: opacity, line width and transparency numbers get a slider next to the number box (the number box stays for typing)
const SLIDER_KEY=/(:opacity|:width)$|^__op_|^__tagTransparency$|^__tagFont$|LineWidth$|LineW$/;
function addSliders(pane){
 for(const row of pane.querySelectorAll('.oac-row[data-key]')){
  const num=row.querySelector('.oac-row__ctl>input[type="number"]');if(!num||!SLIDER_KEY.test(row.dataset.key))continue;
  const old=row.querySelector('input.penny-slider');if(old){if(num.value!==''&&old.value!==num.value)old.value=num.value;continue;}
  // a line width without its own limits slides over 1-10; the number box still takes any value
  const width=/(:width|LineWidth|LineW)$/.test(row.dataset.key),min=num.min!==''?Number(num.min):width?1:NaN,max=num.max!==''?Number(num.max):width?10:NaN;
  if(!(max>min))continue;
  const range=row.ownerDocument.createElement('input');range.type='range';range.className='penny-slider';range.min=String(min);range.max=String(max);range.step=num.step||(width?'1':'any');
  range.setAttribute('aria-label',row.querySelector('label')?.textContent||row.dataset.key);range.value=num.value===''?String(min):num.value;
  // the engine listens to the number box: moving the slider types into it
  range.addEventListener('input',()=>{num.value=range.value;for(const type of ['input','change'])num.dispatchEvent(new row.ownerDocument.defaultView.Event(type,{bubbles:true}));});
  const sync=()=>{if(num.value!==''&&range.value!==num.value)range.value=num.value;};num.addEventListener('input',sync);num.addEventListener('change',sync);
  num.before(range);row.classList.add('penny-slider-row');
 }
}
// 3.2.40: a drawn part (a style group with a painting opacity __op_<group>) takes one line: its show switch moves into the
// opacity row, which is named after the part; the switch's own row stays hidden in the DOM. Extra rows (bubble transparency) follow indented.
// The parts gather in two cards instead of a card each.
function compactParts(pane,doc){
 const parts=[...pane.querySelectorAll('.penny-option-section:not([data-parts-host])')].filter(card=>card.querySelector('.oac-row[data-key^="__op_"]'));
 for(const card of parts){
  const head=card.querySelector('.penny-option-section__title'),title=head?.textContent.trim()||'',content=card.querySelector('.penny-option-section__content');
  const op=card.querySelector('.oac-row[data-key^="__op_"]'),rows=[...content.querySelectorAll('.oac-row[data-key]')];
  const show=rows.find(row=>row!==op&&row.querySelector(':scope>input.oac-row__sw[type="checkbox"]')),check=show?.querySelector(':scope>input.oac-row__sw');
  const slot=op.querySelector(':scope>span.oac-row__sw');
  if(check&&slot){slot.replaceWith(check);check.setAttribute('aria-label',title+l10n('indset.partVisible'));show.classList.add("penny-part-hidden");}
  const label=op.querySelector('.oac-row__label');if(label)label.textContent=title;
  op.classList.add('penny-part-row');for(const row of rows)if(row!==op&&row!==show)row.classList.add('penny-part-sub');
  const kind='main';
  let host=pane.querySelector(`.penny-option-section[data-parts-host="${kind}"]`);
  if(!host){const s=section(doc,l10n('indset.groupSignals'));host=s.card;host.dataset.partsHost=kind;if(card.dataset.sectionOrder)host.dataset.sectionOrder=card.dataset.sectionOrder;card.before(host);}
  if(head)head.classList.add("penny-part-hidden");   // kept: rows may be labelled by their group head (a class: the engine resets `hidden` when it refreshes rows)
  host.querySelector('.penny-option-section__content').append(...(head?[head]:[]),...content.childNodes);card.remove();
 }
}
// 3.2.40 (with compacted parts only): the plot cards (EMA 14 ... target line) named each line twice, as card title and row.
// They become one card: per line the switch, name and colour, the width indented under it; the plot opacity folds away with line style / type.
function compactPlots(pane,doc){
 if(!pane.querySelector('[data-parts-host]'))return;
 for(const card of [...pane.querySelectorAll('.penny-option-section:not([data-parts-host])')]){
  const content=card.querySelector('.penny-option-section__content'),rows=[...content.querySelectorAll('.oac-row[data-key]')];
  if(!rows.some(row=>row.dataset.key.endsWith(':color'))||rows.some(row=>row.dataset.key.startsWith('__op_')))continue;
  for(const row of rows){const key=row.dataset.key;if(/:(width)$/.test(key))row.classList.add('penny-part-sub');else if(/:opacity$/.test(key))row.classList.add('penny-part-sub','penny-fold-row');}
  let host=pane.querySelector('.penny-option-section[data-parts-host="lines"]');
  if(!host){const s=section(doc,l10n('indset.groupLines'));host=s.card;host.dataset.partsHost='lines';if(card.dataset.sectionOrder)host.dataset.sectionOrder=card.dataset.sectionOrder;card.before(host);}
  const head=card.querySelector('.penny-option-section__title');if(head)head.classList.add("penny-part-hidden");
  host.querySelector('.penny-option-section__content').append(...(head?[head]:[]),...content.childNodes);card.remove();
 }
}
// 3.2.40: plot line style and plot type rows are rarely changed: folded behind one button, remembered per viewer
const PLOT_EXTRA='penny.indset.plotExtra';
function plotExtraToggle(pane,doc){
 if(!pane.querySelector('.oac-row[data-key$=":lineStyle"],.oac-row[data-key$=":type"]'))return;
 let open=false;try{open=doc.defaultView.localStorage.getItem(PLOT_EXTRA)==='1';}catch{}
 pane.classList.toggle('penny-plot-extra-hidden',!open);
 let button=pane.querySelector(':scope>.penny-plot-extra');
 if(!button){
  button=doc.createElement('button');button.type='button';button.className='oac-btn penny-plot-extra';
  button.addEventListener('click',()=>{const next=pane.classList.contains('penny-plot-extra-hidden');try{doc.defaultView.localStorage.setItem(PLOT_EXTRA,next?'1':'0');}catch{}plotExtraToggle(pane,doc);});
  (pane.querySelector(':scope>.penny-option-style-help')||pane.firstChild)?.after(button);
 }
 button.textContent=l10n(open?'indset.plotExtraHide':'indset.plotExtraShow');button.setAttribute('aria-expanded',String(open));
}
function section(doc,title,kind='calculation'){
 const card=doc.createElement('section');card.className='penny-option-section';card.dataset.kind=kind;card.setAttribute('aria-label',title);
 const h=doc.createElement('h3');h.className='penny-option-section__title';h.textContent=title;
 const content=doc.createElement('div');content.className='penny-option-section__content';card.append(h,content);return {card,content};
}
export function arrangeIndicatorSettings(panel){
 if(!panel.matches('.oac-indset'))return;
 const doc=panel.ownerDocument,pane=panel.querySelector('.oac-indset__pane'),tabs=panel.querySelector('.oac-tabs');if(!pane||!tabs)return;
 let state=panel.__sectionState;
 if(!state){
  state=panel.__sectionState={mode:panel.querySelector('[data-tab="style"][aria-selected="true"]')?'style':'calculation',switching:false};
  const strategy=doc.createElement('button');strategy.type='button';strategy.className='oac-tab';strategy.dataset.pennyTab='strategy';strategy.setAttribute('role','tab');strategy.textContent=l10n('ui.913a74b9874c');strategy.hidden=true;
  tabs.querySelector('[data-tab="inputs"]')?.before(strategy);
  const button=doc.createElement('button');button.type='button';button.className='oac-tab';button.dataset.pennyTab='display';button.setAttribute('role','tab');button.textContent=l10n("ui.ab7294317262");
  tabs.querySelector('[data-tab="inputs"]')?.after(button);
  // 3.2.42: 알람 tab (moving average alarms, ma-alerts.mjs): the inputs pane's alarm card, shown only for indicators that have one
  const alarm=doc.createElement('button');alarm.type='button';alarm.className='oac-tab';alarm.dataset.pennyTab='alarm';alarm.setAttribute('role','tab');alarm.textContent=l10n('maAlert.tab');alarm.hidden=true;
  (tabs.querySelector('[data-tab="style"]')||button).after(alarm);
  panel.addEventListener('click',event=>{
   const tab=event.target.closest?.('[data-tab],[data-penny-tab]');if(!tab||!tabs.contains(tab)||state.switching)return;
   if(tab.dataset.pennyTab){
    event.preventDefault();event.stopImmediatePropagation();state.mode=tab.dataset.pennyTab;
    if(isStylePane(panel.querySelector('.oac-indset__pane'))){
     state.switching=true;tabs.querySelector('[data-tab="inputs"]')?.click();state.switching=false;
    }
   }else state.mode=tab.dataset.tab==='style'?'style':'calculation';
   queueMicrotask(()=>{arrangeIndicatorSettings(panel);pane.scrollTop=0;panel.__fitWindow?.();});
  },true);
  // Native roving-tab controls do not know about the added tab; handle the complete list.
  tabs.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const buttons=[...tabs.querySelectorAll('[role="tab"]')];const index=buttons.indexOf(event.target.closest('[role="tab"]'));if(index<0)return;
   event.preventDefault();event.stopImmediatePropagation();
   const target=event.key==='Home'?buttons[0]:event.key==='End'?buttons.at(-1):buttons[(index+(event.key==='ArrowRight'?1:buttons.length-1))%buttons.length];target.click();target.focus();
  },true);
 }
 pane.classList.add('penny-option-grid');
 if(!pane.querySelector('.penny-option-section')){
  const children=[...pane.children];
  let current=null;
  for(const node of children){
   if(node.classList.contains('oac-head')){
    const title=node.textContent.trim(),kind=title===maAlertGroup()?'alarm':/패턴 표시|Display/i.test(title)?'display':'calculation';
    current=section(doc,title,kind);current.card.dataset.originalTitle=title;pane.append(current.card);
    // Preserve group aria-labelledby targets.
    current.card.querySelector('h3').replaceWith(node);node.classList.add('penny-option-section__title');
   }else{
    if(!current){current=section(doc,l10n("ui.91314335174f"));pane.append(current.card);}
    current.content.append(node);
   }
  }
 }
 const nativeStyle=panel.querySelector('[data-tab="style"]');
 const inputs=panel.querySelector('[data-tab="inputs"]');
 const nativeLabel=(button,text)=>{const label=button?.querySelector('.oac-tab__label');if(label&&label.textContent!==text)label.textContent=text;};
 const ps=state.hasStrategy||!!pane.querySelector('.penny-option-section[data-kind="strategy"]');
 nativeLabel(inputs,l10n("ui.4af4fbea841b"));nativeLabel(nativeStyle,ps?l10n('iset.display'):l10n("ui.e3e65c8a1e4b"));if(inputs)inputs.hidden=ps;
 const displayTab=panel.querySelector('[data-penny-tab="display"]');
 // known only from the inputs pane; until then the tab shows (the three tabs sit side by side). Hidden only for an indicator without display options.
 if(!isStylePane(pane)){state.hasStrategy=!!pane.querySelector('.penny-option-section[data-kind="strategy"]');state.hasDisplay=!!pane.querySelector('.penny-option-section[data-kind="display"]');state.hasAlarm=!!pane.querySelector('.penny-option-section[data-kind="alarm"]');}
 if(state.mode==='alarm'&&state.hasAlarm===false)state.mode='calculation';
 if(state.mode==='strategy'&&state.hasStrategy===false)state.mode='calculation';
 if(state.hasStrategy&&(state.mode==='calculation'||state.mode==='display'))state.mode='strategy';
 const strategyTab=panel.querySelector('[data-penny-tab="strategy"]');if(strategyTab)strategyTab.hidden=state.hasStrategy!==true;
 const alarmTab=panel.querySelector('[data-penny-tab="alarm"]');if(alarmTab)alarmTab.hidden=state.hasAlarm!==true;
 if(state.mode==='display'&&state.hasDisplay===false)state.mode='calculation';
 displayTab.hidden=state.hasDisplay===false||state.hasStrategy===true;
 for(const button of tabs.querySelectorAll('[role="tab"]')){
  const selected=button.dataset.pennyTab?state.mode===button.dataset.pennyTab:button.dataset.tab==='style'?state.mode==='style':state.mode==='calculation';
  const value=String(selected);if(button.getAttribute('aria-selected')!==value)button.setAttribute('aria-selected',value);button.tabIndex=selected?0:-1;
 }
 // 3.2.42: the 이동평균 묶음 alarm rows say which line they watch (its type and length from the 계산 tab rows, "꺼짐" when the line is off)
 for(const row of pane.querySelectorAll('.oac-row[data-key^="__al_ma"]')){
  const n=/^__al_ma(\d+)$/.exec(row.dataset.key)?.[1],type=n&&pane.querySelector(`.oac-row[data-key="type${n}"] select`),len=n&&pane.querySelector(`.oac-row[data-key="length${n}"] input`);
  const label=row.querySelector('.oac-row__label');if(!type||!len||!label)continue;
  const on=pane.querySelector(`.oac-row[data-key="show${n}"] input[type="checkbox"]`)?.checked!==false;
  const text=l10n('maAlert.line',{n})+' · '+type.value+' '+len.value+(on?'':' ('+l10n('maAlert.lineOff')+')');if(label.textContent!==text)label.textContent=text;
 }
 for(const card of pane.querySelectorAll('.penny-option-section'))card.hidden=state.mode==='style'?false:card.dataset.kind!==(['display','alarm','strategy'].includes(state.mode)?state.mode:'calculation');
 if(state.mode==='style'&&!pane.querySelector('.penny-option-style-help')){
  const help=doc.createElement('p');help.className='penny-option-help penny-option-style-help';help.textContent=state.hasStrategy?l10n('iset.styleHelp'):l10n("ui.78a2dd9f25ac");pane.prepend(help);
 }
 if(state.mode==='style'){
  state.opacityMemory??=new Map();
  for(const row of pane.querySelectorAll('.oac-row[data-key$=":opacity"]')){
   const key=row.dataset.key.slice(0,-8),opacity=row.querySelector('input[type="number"]');
   const color=[...pane.querySelectorAll('.oac-row')].find(r=>r.dataset.key===key+':color');
   const slot=color?.querySelector('span.oac-row__sw');if(!slot||!opacity)continue;
   const check=doc.createElement('input');check.type='checkbox';check.className='oac-row__sw penny-plot-visible';check.dataset.plotKey=key;
   const name=color.querySelector('label')?.textContent||key;check.setAttribute('aria-label',name+l10n("ui.ee01a47043b7"));check.title=name+l10n("ui.6c5d062ae70c");
   const sync=()=>{const value=Number(opacity.value);check.checked=value>0;if(value>0)state.opacityMemory.set(key,value);};sync();
   check.addEventListener('change',()=>{
    if(Number(opacity.value)>0)state.opacityMemory.set(key,Number(opacity.value));
    opacity.value=String(check.checked?(state.opacityMemory.get(key)||100):0);
    for(const type of ['input','change'])opacity.dispatchEvent(new doc.defaultView.Event(type,{bubbles:true}));sync();
   });
   opacity.addEventListener('input',sync);opacity.addEventListener('change',sync);slot.replaceWith(check);
  }
  compactParts(pane,doc);compactPlots(pane,doc);
  plotExtraToggle(pane,doc);
 }
 addSliders(pane);
 // Column count follows the free width (CSS): same-shaped cards (MA line 1..8) tile in a grid, mixed cards flow in balanced columns.
 // Also when the engine rebuilt the form (기본값, a select that re-renders): the new cards sit loose in the pane and would fall to one column.
 if(state.renderedMode!==state.mode||state.pane!==pane||pane.querySelector(':scope>.penny-option-section')||!pane.querySelector(':scope>.penny-option-cards')){
  const cards=[...pane.querySelectorAll('.penny-option-section')];
  cards.forEach((card,i)=>{if(!card.dataset.sectionOrder)card.dataset.sectionOrder=String(i+1);});
  cards.sort((a,b)=>Number(a.dataset.sectionOrder)-Number(b.dataset.sectionOrder));
  // one wrapper: columns inside a fixed-height scroll box would spill sideways, inside the wrapper they grow downward
  let box=pane.querySelector(':scope>.penny-option-cards');if(!box){box=doc.createElement('div');box.className='penny-option-cards';}
  box.append(...cards);pane.append(box);
  const shape=card=>[...card.querySelectorAll('.oac-row[data-key]')].map(row=>row.dataset.key.replace(/\d+/g,'#')).join(',');
  const shown=cards.filter(card=>!card.hidden),first=shown[0]&&shape(shown[0]);
  pane.dataset.cardLayout=shown.length>=3&&first&&shown.every(card=>shape(card)===first)?'tiles':'flow';
  state.cards=shown.length;state.tiles=pane.dataset.cardLayout==='tiles'?shown.length:0;
  state.renderedMode=state.mode;
  fitTiles(pane,state);
 }
 // The panel moves into a pop-out window after this runs: watch the pane from whichever window holds it (popout.mjs calls refit).
 state.pane=pane;   // the engine may replace the pane element: always watch the current one
 state.refit??=()=>{const cur=state.pane,view=cur.ownerDocument.defaultView;if((state.resizeView!==view||state.resizePane!==cur)&&view?.ResizeObserver){state.resize?.disconnect();state.resize=new view.ResizeObserver(()=>fitTiles(state.pane,state));state.resize.observe(cur);state.resizeView=view;state.resizePane=cur;}fitTiles(cur,state);};
 state.refit();
}
// Tiles: as many columns as the width allows; keep that row count and use the fewest columns for it (8 cards with room for 5: 4+4, not 5+3).
// Flow: as many 270px columns as fit, never more than there are cards (2 cards in a wide window: two wide columns, no empty third).
const TILE_MIN=172,TILE_GAP=8,FLOW_MIN=270;
function fitTiles(pane,state){
 if(!pane.clientWidth)return;
 if(!state.tiles){const cols=String(Math.max(1,Math.min(state.cards||1,Math.floor((pane.clientWidth+TILE_GAP)/(FLOW_MIN+TILE_GAP)))));if(pane.style.getPropertyValue('--penny-flow-cols')!==cols)pane.style.setProperty('--penny-flow-cols',cols);return;}
 const width=pane.clientWidth-4,fit=Math.max(1,Math.floor((width+TILE_GAP)/(TILE_MIN+TILE_GAP))),n=state.tiles;
 const rows=Math.ceil(n/Math.min(fit,n)),best=Math.ceil(n/rows);   // same row count, cards spread evenly over the rows
 if(pane.style.getPropertyValue('--penny-tile-cols')!==String(best))pane.style.setProperty('--penny-tile-cols',String(best));
}
