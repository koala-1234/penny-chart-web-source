import {initDataDiagnostics} from './data-diagnostics.mjs';
import {mountCompassFilter} from './compass-filter-ui.mjs';
import {t as l10n} from "./i18n.mjs";
import {initFinancialOptions} from './financial-options.mjs';
import {simplifyConnections} from './connections-simple.mjs';
import {initOptionsMove} from './options-move.mjs';
import {initOptionsWindow} from './options-window.mjs';
import {initQuickActionOptions} from './quick-actions.mjs';
import {initExtensionsUI} from './extensions-ui.mjs';
import {initAddonOptions} from './addons-ui.mjs';
import {initSecurityOptions} from './security-ui.mjs';
import {initUpdateOptions} from './update-ui.mjs';
import {initTabCard} from './panel-tab-settings.mjs';
import {initPresentationOptions} from './presentation-ui.mjs';
import {organizeAIOptions} from './ai-options-layout.mjs';
import {initChartOptions} from './chart-options.mjs';
import {drawAlertOption} from './draw-alerts.mjs';
import {tradeMarksOption} from './trade-marks.mjs';
import {sessionPriceOption} from './session-price.mjs';
import {rangeExtremesOption} from './range-extremes.mjs';
import {initDataTransferUI} from './data-transfer-ui.mjs';
import {initAiOutputOptions} from './ai-output-options.mjs';
import {initLanguage} from './language.mjs';
import {startScreenOption} from './home-view.mjs';
import {initDiscordUI} from './discord-ui.mjs';
import {initPresetEditor} from './ai-presets.mjs';
import {initSetupOptions} from './setup-options.mjs';
import {initErrorReport} from './error-report.mjs';
import {renderPanel as renderDisplayStyle} from './display-style.mjs';
const $=s=>document.querySelector(s);
export function initOptionsTabs(){
 const dialog=$('#optionsDialog');initOptionsMove(dialog);initOptionsWindow(dialog);const controls=dialog.querySelector('.option-controls'),trading=controls.querySelector('#aiTradingSettings');
 // Keep old entry points for setup links and MCP.
 const tabs=[['connections',l10n("ui.52b7ec5f7656")],['preferences',l10n('options.preferences')],['models',l10n("ui.a1f281d97f70")],['presets',l10n("ui.cd91f7e28903")],['chart',l10n('options.chartBehavior')],['display',l10n('options.chartLook')],['toolbars',l10n("ui.1418ddff7b43")],['subtabs',l10n('options.subtabs')],['addons',l10n('options.addons')],['setup',l10n("ui.e62a8e642e4a")],['shortcuts',l10n("ui.ba856e2ad309")],['data',l10n("ui.0c6de345da4b")],['compass',l10n('compass.filter.tab')],['about',l10n("ui.032e3f1f2bad")]],ALIAS={orders:'models',extensions:'subtabs',sync:'connections',security:'connections',system:'preferences',presentation:'toolbars'},GROUP_START={connections:l10n('options.general'),models:'AI',chart:l10n("ui.43c786f1c1ef"),data:l10n("ui.44650a9694ba")};
 const layout=document.createElement('div');layout.className='options-layout';
 const nav=document.createElement('nav');nav.className='options-nav';nav.setAttribute('role','tablist');nav.setAttribute('aria-label',l10n("ui.86aa3f4c7dfc"));nav.setAttribute('aria-orientation','vertical');
 const content=document.createElement('div');content.className='options-content';
 const panels=new Map();for(const [id,label] of tabs){const panel=document.createElement('section');panel.id='options-'+id;panel.className='options-tab-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','options-tab-'+id);panel.hidden=true;panels.set(id,panel);content.append(panel);const b=document.createElement('button');b.id='options-tab-'+id;b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);b.dataset.optionsTab=id;b.textContent=label;b.onclick=()=>select(id);if(GROUP_START[id]){const g=document.createElement('div');g.className='nav-group';g.textContent=GROUP_START[id];g.setAttribute('role','presentation');nav.append(g);}nav.append(b);}
 // Alerts live inside the preferences tab; the wrapper keeps the #options-system styles. initLanguage fills the tab, then alerts go last.
 const system=document.createElement('div');system.id='options-system';system.className='options-tab-panel';panels.get('preferences').append(system);
 const groups={[l10n("ui.52b7ec5f7656")]:'connections',[l10n("ui.7e0877400630")]:'models',[l10n("ui.06c8ed229746")]:'chart',[l10n("ui.47fca35b93ed")]:'data',[l10n("ui.02ca509686be")]:'system',[l10n("ui.032e3f1f2bad")]:'about','AI 모델':'models'};
 for(const section of [...controls.children])if(section.classList.contains('op-sec')){const id=groups[section.querySelector('h3')?.textContent]||'about';(id==='system'?system:panels.get(id)).append(section);}
 trading.open=true;
 const status=controls.querySelector('.op-status');if(status)panels.get('connections').append(status);
 const inlineConnect=document.querySelector('#connectDialog');for(const el of [...inlineConnect.children])if(!el.classList.contains('hd-head'))panels.get('connections').append(el);panels.get('connections').querySelector('#openConnect').closest('.op-row').hidden=true;
 const dataPanel=panels.get('data'),coinRow=dataPanel.querySelector('#openUpbitCrypto')?.closest('.op-row');if(coinRow){const hint=coinRow.nextElementSibling;panels.get('connections').append(coinRow);if(hint?.matches('p.hint'))panels.get('connections').append(hint);}
 const stored=dataPanel.querySelector('.op-sec');if(stored){stored.classList.add('chart-storage-settings');const note=document.createElement('p');note.className='hint';note.textContent=l10n("ui.27c2d6638194");stored.querySelector('h3').after(note);}
 layout.append(nav,content);controls.replaceWith(layout);
 dialog.querySelector(':scope > p.hint')?.remove();
 initPresetEditor(panels.get('presets'));initAiOutputOptions(panels.get('presets'));initDiscordUI(system);
 const shortcutDialog=$('#shortcutsDialog');for(const el of [...shortcutDialog.children])if(!el.classList.contains('hd-head'))panels.get('shortcuts').append(el);const shortcutRow=system.querySelector('#openShortcuts')?.closest('.op-row');if(shortcutRow)shortcutRow.hidden=true;
 let editScroll=0;content.addEventListener('pointerdown',()=>editScroll=content.scrollTop,true);content.addEventListener('change',()=>{const keep=content.scrollTop||editScroll;requestAnimationFrame(()=>content.scrollTop=keep);},true);const trail=[];let navigating=false;const back=document.createElement('button');back.id='optionsBack';back.type='button';back.textContent=l10n("ui.f787eb535042");dialog.querySelector('.hd-head').prepend(back);back.onclick=()=>{if(trail.length){navigating=true;select(trail.pop());navigating=false;}else dialog.close();};
 for(const child of document.querySelectorAll('dialog'))if(child!==dialog){const button=document.createElement('button');button.type='button';button.className='options-return';button.textContent=l10n("ui.b17832f75cf8");button.onclick=()=>{child.close();dialog.showModal();};child.querySelector('.hd-head')?.prepend(button);}
 document.addEventListener('click',e=>{if(dialog.open&&e.target.closest('#openConnect,#openBrokers,#settings,#openShortcuts')){const target=e.target.closest('button').id;const ids={openConnect:'connectDialog',openBrokers:'brokerDialog',settings:'apiDialog',openShortcuts:'shortcutsDialog'};const child=document.getElementById(ids[target]);if(child)child.addEventListener('close',()=>{if(!dialog.open)dialog.showModal();},{once:true});}},true);
 const positions=new Map();let lastScrollTab=null;let selected='connections';try{const saved=localStorage.getItem('desktop.options.tab');if(panels.has(ALIAS[saved]||saved))selected=ALIAS[saved]||saved;}catch{}
 const scrollToSection=section=>content.ownerDocument.defaultView.requestAnimationFrame(()=>{if(!section?.getClientRects().length)return;content.scrollTop+=section.getBoundingClientRect().top-content.getBoundingClientRect().top;});
 function select(id){id=ALIAS[id]||id;if(!panels.has(id))return;if(id!==selected&&!navigating)trail.push(selected);selected=id;for(const [key,panel] of panels)panel.hidden=key!==id;for(const b of nav.querySelectorAll('button')){const on=b.dataset.optionsTab===id;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}if(id!==lastScrollTab){if(lastScrollTab)positions.set(lastScrollTab,content.scrollTop);content.scrollTop=positions.get(id)||0;lastScrollTab=id;}try{localStorage.setItem('desktop.options.tab',id);}catch{}document.dispatchEvent(new CustomEvent('options:tab',{detail:id}));for(const [old,real] of Object.entries(ALIAS))if(real===id)document.dispatchEvent(new CustomEvent('options:tab',{detail:old}));}
 nav.onkeydown=e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const i=tabs.findIndex(t=>t[0]===selected),n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowDown'?1:-1)+tabs.length)%tabs.length;select(tabs[n][0]);nav.querySelectorAll('button')[n].focus();};
 const open=id=>{$('#openOptions').click();select(id);if(id==='extensions'){const creation=$('#subtabCreation');creation.open=true;scrollToSection(creation);}};
 for(const hint of content.querySelectorAll('p.hint')){const text=hint.textContent||'';if(text.length>110&&!hint.querySelector('code')){hint.classList.add('hint-clamp');hint.title=l10n("ui.3db82ee9442c");hint.addEventListener('click',()=>hint.classList.toggle('open'));}}
 window.optionsTabs={select,open,get selected(){return selected;}};organizeAIOptions(panels.get('models'));initUpdateOptions(panels.get('about'));initQuickActionOptions(panels.get('toolbars'));initPresentationOptions(null);const subtabHost=document.createElement('section');subtabHost.className='op-sec standalone-subtabs';panels.get('subtabs').append(subtabHost);initExtensionsUI(subtabHost);const subtabSettings=initTabCard(subtabHost);document.addEventListener('options:tab',e=>{if(e.detail==='subtabs')void subtabSettings.load();});void subtabSettings.load();initAddonOptions(panels.get('addons'));initSetupOptions(panels.get('setup'));initErrorReport(panels.get('about'));initChartOptions(panels.get('chart'));{const sec=document.createElement('section');sec.className='op-sec pds-options';sec.innerHTML='<h3></h3><div></div>';sec.querySelector('h3').textContent=l10n('options.signalLook');panels.get('display').append(sec);renderDisplayStyle(sec.querySelector('div'));}drawAlertOption(system);tradeMarksOption(panels.get('display'));sessionPriceOption(panels.get('display'));rangeExtremesOption(panels.get('display'));
 // 3.2.87: 차트 동작 (how the chart works) vs 차트 모양 (what it looks like). The look tab: 캔들·축·색, 매매 표시, 정규장·시간외 가격, then the bubble · card · dashboard panel.
 {const look=panels.get('display'),detail=panels.get('chart').querySelector(':scope > .inline-chart-settings'),bubbles=look.querySelector(':scope > .pds-options');if(detail)look.prepend(detail);if(bubbles)look.append(bubbles);}{/* 3.3.7 (user): Market Compass filter, the same panel as the Compass window's 거르기 */const sec=document.createElement('section');sec.className='op-sec';const h=document.createElement('h3');h.textContent=l10n('compass.filter.title');sec.append(h);panels.get('compass').append(sec);mountCompassFilter(sec);}initDataTransferUI(panels.get('data'));initDataDiagnostics(panels.get('data'));initFinancialOptions(panels.get('connections'));simplifyConnections(panels.get('connections'));const syncHost=document.createElement('section');syncHost.id='options-sync';const connections=panels.get('connections');connections.append(syncHost);initSecurityOptions(connections);
 initLanguage(panels.get('preferences'))?.querySelector('.preferences-fields')?.append(startScreenOption());panels.get('preferences').append(system);select(selected);return window.optionsTabs;
}

