import {t as l10n} from "./i18n.mjs";
import {registeredDrawingTools} from './vendor/openalgo-charts.draw.mjs';
import {registeredChartTypes} from './vendor/openalgo-charts.mjs';
import {drawLabel} from './draw-labels.mjs';
// registeredChartTypes() returns plain ids; the display names live here.
export const CHART_TYPE_LABELS={candlestick:l10n("ui.f51e208df193"),'hollow-candle':l10n("ui.f1f3366e15d0"),'volume-candle':l10n("ui.101c17f95f92"),bar:l10n("ui.728a4a815605"),'high-low':l10n("ui.d289b6128d46"),line:l10n("ui.22dc88963b98"),'line-markers':l10n("ui.fbc03e294c92"),step:l10n("ui.20a8edcf5e33"),area:l10n("ui.b1f8cae0b194"),'hlc-area':l10n("ui.12db7c5c2e36"),baseline:l10n("ui.903f53b8411b"),column:l10n("ui.7f4969b0af35"),histogram:l10n("ui.53574b7f57a9"),'heikin-ashi':l10n('chartType.heikinAshi'),renko:l10n('chartType.renko'),'range-bars':l10n('chartType.rangeBars'),'line-break':l10n('chartType.lineBreak'),'point-figure':l10n('chartType.pointFigure'),kagi:l10n('chartType.kagi')};
// Heikin Ashi, Renko, range bars, line break, point & figure and Kagi are series transforms (vendor transform module), not chart types, and that module registers after this list is built.
// The widget's setChartType accepts it; only the candle look changes, indicators keep the real OHLC.
const TRANSFORM_TYPES=['heikin-ashi','renko','range-bars','line-break','point-figure','kagi'];
const chartTypeIds=()=>{const ids=registeredChartTypes().filter(id=>!TRANSFORM_TYPES.includes(id)),at=ids.indexOf('volume-candle')+1;return [...ids.slice(0,at),...TRANSFORM_TYPES,...ids.slice(at)];};
export const RANGES=[['1d','1D'],['5d','5D'],['1mo','1M'],['3mo','3M'],['6mo','6M'],['ytd','YTD'],['1y','1Y'],['5y','5Y'],['all',l10n("ui.934dd25ec5f7")]];
export const SHORTCUTS=[
 {id:'search',label:l10n("ui.310ec27a2671"),keys:['Q'],allowReserved:['Q']},
 {id:'newTab',label:l10n("ui.ec1dd163e9b4"),keys:['Ctrl+T'],inText:true},
 {id:'closeTab',label:l10n("ui.cca36dd92c3a"),keys:['Ctrl+W']},
 {id:'nextSubTab',label:l10n("ui.afb88de46dd0"),keys:[]},
 {id:'previousSubTab',label:l10n("ui.c803d2ae5be6"),keys:[]},
 // Tab / Shift+Tab are reserved for the big head tabs (symbol tabs) and cannot be given to anything else.
 {id:'nextTab',label:l10n("ui.d1feed398d1d"),keys:['Ctrl+Tab']},
 {id:'previousTab',label:l10n("ui.881d1a4d72eb"),keys:['Ctrl+Shift+Tab']},
 {id:'save',label:l10n("ui.4a1603b09cb9"),keys:['Ctrl+S'],inText:true},
 {id:'maximize',label:l10n("ui.eb75d13048b2"),keys:['Space','Shift+Enter'],allowReserved:['Space']},
 {id:'resetView',label:l10n("ui.9f8af0eb3aa4"),keys:['Shift+R','MouseMiddle']},
 {id:'resetAllViews',label:l10n("ui.32c6e2332627"),keys:[]},
 {id:'fitView',label:l10n("ui.e4b166c4f3c7"),keys:['Ctrl+Shift+R','Shift+MouseMiddle']},
 {id:'fitAllViews',label:l10n("ui.4e0ac850be59"),keys:[]},
 {id:'restore',label:l10n("ui.045eaa1ff5e0"),keys:['Ctrl+Shift+Enter']},
 {id:'rename',label:l10n("ui.faa37c31aaa4"),keys:['F2']},
 {id:'fullscreen',label:l10n("ui.7c68cb9a9188"),keys:['F11'],inText:true},
 {id:'detach',label:l10n("ui.a6003b48d552"),keys:[]},
 {id:'options',label:l10n("ui.46c5bc61e73d"),keys:[]},
 {id:'history',label:l10n("ui.61a25b6e558a"),keys:[]},
 {id:'alerts',label:l10n("ui.6d1602d34ee4"),keys:[]},
 {id:'sidebar',label:l10n("ui.431604e3a52f"),keys:[]},
 ...['1m','3m','5m','15m','30m','1h','4h','1d','1W','1mo'].map(t=>({id:'interval_'+t,label:l10n("ui.f121067c356d")+(t==='1mo'?l10n("ui.d15376f63705"):t),keys:[]})),
 {id:'intervalCustom',label:l10n("ui.9b500b689e80"),keys:[]},
 ...RANGES.map(([id,label])=>({id:'range_'+id,label:l10n("ui.2e28cdb1ed66")+label,keys:[]})),
 ...['1x1','1x2','2x1','1x3','3x1','2x2','2x3','3x2','3x3'].map(t=>({id:'layout_'+t,label:l10n("ui.dc957a28182e")+t,keys:[]})),
 ...chartTypeIds().map(id=>({id:'chart_'+id,label:l10n("ui.5189bd8cdd23")+(CHART_TYPE_LABELS[id]||id),keys:[]})),
 ...([{id:'cursor',name:l10n("ui.08109e412cf7")},...registeredDrawingTools()]).map(t=>({id:'draw_'+t.id,label:l10n("ui.45c6ef3eb4f4")+drawLabel(t),keys:[]})),
 ...[{id:'undo',label:l10n("ui.8bd9b45e7ac9"),keys:[]},{id:'redo',label:l10n("ui.689760632f74"),keys:[]},{id:'screenshot',label:l10n("ui.a8bc5872ac7f"),keys:[]},{id:'screenshotCopy',label:l10n("ui.51708bda425a"),keys:[]},{id:'aiPanel',label:l10n("ui.1855ea2aca34"),keys:[]},{id:'setupBadge',label:l10n("ui.4641bf4a0ab5"),keys:[]},{id:'zoomIn',label:l10n("ui.ebc8410d57f2"),keys:[]},{id:'zoomOut',label:l10n("ui.54238a86f917"),keys:[]},{id:'panLeft',label:l10n("ui.19eda443b4f9"),keys:[]},{id:'panRight',label:l10n("ui.e5899ab97015"),keys:[]}],
 ...Array.from({length:9},(_,i)=>({id:'tab'+(i+1),label:l10n("ui.a221e088d2e6")+(i+1)+l10n("ui.a54d95e464d9"),keys:['Ctrl+'+(i+1)],inText:true}))
];

// Frequently used actions get sensible default keys (Shift+digit = bar interval, Shift+letter = tools; Alt until 4.0.18).
const DEFAULT_KEYS={nextSubTab:['Shift+]'],previousSubTab:['Shift+['],'draw_fib-retracement':['Shift+F'],'draw_parallel-channel':['Shift+P'],interval_1m:['Shift+1'],interval_3m:['Shift+2'],interval_5m:['Shift+3'],interval_15m:['Shift+4'],interval_30m:['Shift+5'],interval_1h:['Shift+6'],interval_4h:['Shift+7'],interval_1d:['Shift+8'],interval_1W:['Shift+9'],interval_1mo:['Shift+0'],intervalCustom:['Shift+C'],
 draw_cursor:['Shift+Q'],'draw_trend-line':['Shift+T'],'draw_horizontal-line':['Shift+H'],draw_rectangle:['Shift+E'],draw_text:['Shift+Y'],
 screenshot:['Shift+S'],screenshotCopy:['Ctrl+Shift+S'],aiPanel:['Shift+A'],sidebar:['Shift+L'],options:['Ctrl+,'],zoomIn:['Shift+='],zoomOut:['Shift+-'],'layout_1x1':['Ctrl+Shift+1'],'layout_1x2':['Ctrl+Shift+2'],'layout_2x2':['Ctrl+Shift+3']};
// 4.0.19 (user): Alt alone opens the radial menu at once, so no default shortcut holds Alt any more. The former keys, to tell where
// each one went (shortcuts-ui.mjs); saved bindings are moved by app_preferences.rs (v7).
export const MOVED_KEYS={'Alt+]':['nextSubTab','Shift+]'],'Alt+[':['previousSubTab','Shift+['],'Alt+Enter':['maximize','Shift+Enter'],'Alt+R':['resetView','Shift+R'],'Alt+Shift+R':['fitView','Ctrl+Shift+R'],'Alt+Shift+Enter':['restore','Ctrl+Shift+Enter'],'Alt+L':['sidebar','Shift+L'],'Alt+1':['interval_1m','Shift+1'],'Alt+2':['interval_3m','Shift+2'],'Alt+3':['interval_5m','Shift+3'],'Alt+4':['interval_15m','Shift+4'],'Alt+5':['interval_30m','Shift+5'],'Alt+6':['interval_1h','Shift+6'],'Alt+7':['interval_4h','Shift+7'],'Alt+8':['interval_1d','Shift+8'],'Alt+9':['interval_1W','Shift+9'],'Alt+0':['interval_1mo','Shift+0'],'Alt+C':['intervalCustom','Shift+C'],'Ctrl+Alt+1':['layout_1x1','Ctrl+Shift+1'],'Ctrl+Alt+2':['layout_1x2','Ctrl+Shift+2'],'Ctrl+Alt+3':['layout_2x2','Ctrl+Shift+3'],'Alt+Q':['draw_cursor','Shift+Q'],'Alt+T':['draw_trend-line','Shift+T'],'Alt+H':['draw_horizontal-line','Shift+H'],'Alt+E':['draw_rectangle','Shift+E'],'Alt+P':['draw_parallel-channel','Shift+P'],'Alt+F':['draw_fib-retracement','Shift+F'],'Alt+Y':['draw_text','Shift+Y'],'Alt+S':['screenshot','Shift+S'],'Alt+Shift+S':['screenshotCopy','Ctrl+Shift+S'],'Alt+A':['aiPanel','Shift+A'],'Alt+=':['zoomIn','Shift+='],'Alt+-':['zoomOut','Shift+-']};
export const NEW_DEFAULT_KEYS=DEFAULT_KEYS;
for(const a of SHORTCUTS)if(DEFAULT_KEYS[a.id]&&!a.keys.length)a.keys=[...DEFAULT_KEYS[a.id]];
const named=new Set(['MouseMiddle','MouseBack','MouseForward','Space','Enter','Escape','Tab','Backspace','Delete','Insert','Home','End','PageUp','PageDown','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','/','-','=','[',']','\\',';',"'",',','.','`']);
export function normalizeChord(value){
 if(typeof value!=='string'||value.length>70)throw Error(l10n("ui.244b17fe3451"));
 const parts=value.split('+').map(s=>s.trim()).filter(Boolean),raw=parts.pop();if(!raw)throw Error(l10n("ui.7c30eb9d3ef9"));
 const key=({Esc:'Escape',Spacebar:'Space'}[raw]||raw),base=/^[a-z]$/i.test(key)?key.toUpperCase():key;
 if(!named.has(base)&&!/^([A-Z]|[0-9]|F([1-9]|1[0-9]|2[0-4]))$/.test(base))throw Error(l10n("ui.c7947c6948ae"));
 if(parts.some(p=>!['Ctrl','Alt','Shift'].includes(p))||new Set(parts).size!==parts.length)throw Error(l10n("ui.4eeb153f1344"));
 const chord=[...['Ctrl','Alt','Shift'].filter(p=>parts.includes(p)),base].join('+');
 if(['Alt+F4','Ctrl+Alt+Delete','Alt+Tab','Alt+Shift+Tab','Ctrl+Escape','Ctrl+Shift+Escape'].includes(chord))throw Error(l10n("ui.7a1e35a024d4"));
 return chord;
}
export function eventChord(e){
 if(e.metaKey||['Control','Alt','Shift','Meta'].includes(e.key))return null;
 const codes={Space:'Space',Slash:'/',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Backquote:'`'};
 let key=e.type?.startsWith('mouse')?({1:'MouseMiddle',3:'MouseBack',4:'MouseForward'}[e.button]):codes[e.code]||(/^Key[A-Z]$/.test(e.code||'')?e.code.slice(3):/^Digit[0-9]$/.test(e.code||'')?e.code.slice(5):e.key);
 if(key===' ')key='Space';
 try{return normalizeChord([e.ctrlKey?'Ctrl':null,e.altKey?'Alt':null,e.shiftKey?'Shift':null,key].filter(Boolean).join('+'));}catch{return null;}
}
// 3.2.45: indicators (ind_<organizer row key>) and toolbar icons that have no fixed entry above (act_<icon id>: screener,
// compass, indicator list, order panel, menus …) get shortcuts too. Their ids are not a fixed list (scripts come and go), so any
// such id is kept; the renderer names them for messages (shortcutNames).
export const isExtraShortcut=id=>/^(ind|act)_[A-Za-z0-9:._-]{1,120}$/.test(id);
export const shortcutNames=new Map();
export const shortcutLabel=id=>SHORTCUTS.find(a=>a.id===id)?.label||shortcutNames.get(id)||(isExtraShortcut(id)?id.replace(/^(ind_[a-z]:(script-)?|act_)/,''):id);
export function defaults(){return Object.fromEntries(SHORTCUTS.map(a=>[a.id,[...a.keys]]));}
// Keys that already mean something everywhere (copy / paste / undo / select all / confirm / tab move); users cannot rebind them.
// Basic keys keep their own job everywhere (typing, confirm, cancel, focus, chart navigation) and can't be shortcuts.
export const RESERVED_KEYS=['Ctrl+Z','Ctrl+Y','Ctrl+Shift+Z','Ctrl+C','Ctrl+V','Ctrl+X','Ctrl+A','Enter','Tab','Shift+Tab','Space','Escape','Backspace','Delete','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Q'];
export const reservedNote=key=>key+l10n("ui.e2cf2e3a5030");
// Drops reserved keys from stored bindings (older versions allowed them) so one stale entry never resets everything.
export function stripReserved(input){if(!input||typeof input!=='object'||Array.isArray(input))return input;return Object.fromEntries(Object.entries(input).map(([id,keys])=>{const action=SHORTCUTS.find(a=>a.id===id);return [id,Array.isArray(keys)?keys.filter(k=>{try{const c=normalizeChord(k);return !RESERVED_KEYS.includes(c)||(action?.allowReserved||[]).includes(c);}catch{return false;}}):keys];}));}
export function validateBindings(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error(l10n("ui.9aa3933c900c"));
 const result=defaults(),used=new Map();
 const extra=Object.keys(input).filter(isExtraShortcut).map(id=>({id,label:shortcutLabel(id),keys:[]}));
 for(const action of [...SHORTCUTS,...extra]){const keys=input[action.id]??action.keys;if(!Array.isArray(keys)||keys.length>2)throw Error(l10n("ui.0f18b5acc375"));result[action.id]=[...new Set(keys.map(normalizeChord))];for(const key of result[action.id]){if(RESERVED_KEYS.includes(key)&&!(action.allowReserved||[]).includes(key))throw Error(reservedNote(key));if(used.has(key))throw Error(key+l10n("ui.80fe8b8116e0")+used.get(key)+l10n("ui.cb7a0bf38519"));used.set(key,action.label);}}
 for(const a of extra)if(!result[a.id].length)delete result[a.id];
 return result;
}
export function findAction(e,bindings,{editable=false}={}){
 if(e.repeat||e.isComposing)return null;const chord=eventChord(e);if(!chord)return null;
 const action=SHORTCUTS.find(a=>(bindings[a.id]||[]).includes(chord))||Object.keys(bindings).filter(isExtraShortcut).map(id=>({id})).find(a=>bindings[a.id].includes(chord));if(!action)return null;
 // Unmodified keys never steal text entry, even if their action normally allows Ctrl shortcuts.
 return editable&&(!action.inText||!e.ctrlKey&&!e.altKey)?null:action.id;
}

// Both shortcut editors use the same transactional reassignment rules.
// 4.0.18 (user): a shortcut may share its key with the radial menu's open key; the editors only say so. radial-menu.mjs installs
// the check (it imports this module, so the reverse import would be a cycle); it returns the note, or '' when the chord is free.
let keyWarning=null;export function setKeyWarning(fn){keyWarning=typeof fn==='function'?fn:null;}
export const shortcutWarning=key=>key&&keyWarning?keyWarning(normalizeChord(key)):'';
export function rebindShortcut(bindings,id,slot,key){
 if(!(SHORTCUTS.some(a=>a.id===id)||isExtraShortcut(id))||![0,1].includes(slot))throw Error(l10n("ui.e0caa8485995"));
 const next=structuredClone(bindings),chord=key?normalizeChord(key):'';
 if(chord)for(const other of new Set([...SHORTCUTS.map(a=>a.id),...Object.keys(next).filter(isExtraShortcut)]))if(other!==id)next[other]=(next[other]||[]).filter(k=>k!==chord);
 const keys=[...(next[id]||[])];keys[slot]=chord;next[id]=[...new Set(keys.filter(Boolean))];
 return validateBindings(next);
}
export function shortcutSection(id){
 if(id.startsWith('ind_'))return l10n("shortcut.indicators");
 if(id.startsWith('draw_'))return l10n("ui.0628fd7c0e7e");
 if(id.startsWith('interval'))return l10n("ui.c2cf7996cbae");
 if(id.startsWith('range_'))return l10n("ui.99882feaa9a6");
 if(id.startsWith('layout_')||id.startsWith('chart_'))return l10n("ui.3a20dab6a97e");
 if(/Tab|^tab\d|^rename$|^save$|^detach$/.test(id))return l10n("ui.11b316dfca4a");
 if(/View|^zoom|^pan|^maximize$|^restore$|^fullscreen$/.test(id))return l10n("ui.dc79d303aa33");
 return l10n("ui.e0ad3f621972");
}
