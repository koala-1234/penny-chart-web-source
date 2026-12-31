// Penny Chart screener (3.2.100).
// One engine and one stored condition set: named groups (ALL/ANY) + stacked presets + an optional JSON formula.
// "간편 조건" (chips, TradingView style) and "필터 빌더" (field catalogue and groups) are two views of the SAME conditions:
// switching the view never changes what is searched. Bar interval and coins are limited only when a chosen condition needs it.
import {openResult,embedded} from './embed-bridge.mjs';// first: borrows the main window API when shown inside a sub-tab
import {uiLocale,t as l10n,relocalizeName} from './i18n.mjs';
import {symbolIcon} from './symbol-visual.mjs';   // 3.2.92: round logo in the result rows
// 3.3.41 (user): a small sector icon before the logo, the compass's GICS icons and colours (sector-style.mjs). The sector comes
// from the S&P 500 table, else from the filing / profile `sector` text when the screen loaded it; unknown -> an empty slot.
import {sectorIcon,sectorColor} from './sector-style.mjs';import {sp500Info,SECTOR_NAMES} from './sp500-sectors.mjs';import {sp500SubIndustry,subIndustryKo} from './sp500-industries.mjs';
const SECTOR_ALIAS={'information technology':'IT',technology:'IT','health care':'HC',healthcare:'HC',financials:'FN','financial services':'FN',financial:'FN','consumer discretionary':'CD','consumer cyclical':'CD','consumer staples':'ST','consumer defensive':'ST','communication services':'CS',communications:'CS',industrials:'IN',energy:'EN',materials:'MT','basic materials':'MT',utilities:'UT','real estate':'RE'};
const rowSector=r=>sp500Info(r.symbol)?.sector||SECTOR_ALIAS[String(r.values?.sector??r.financial?.values?.sector??'').trim().toLowerCase()]||null;
// 3.3.41 (user): sector over its sub-industry (GICS sub-industry for the S&P 500, else the filing / profile industry text)
const koUi=()=>/^ko/i.test(uiLocale());
function sectorCell(r){const td=document.createElement('td');td.className='sec-col';const code=rowSector(r),v=r.values||{},fv=r.financial?.values||{};
 const sector=code?SECTOR_NAMES[code]?.[koUi()?0:1]||code:String(v.sector??fv.sector??'').trim(),gics=sp500SubIndustry(r.symbol),sub=gics?(koUi()?subIndustryKo(gics):gics):String(v.subIndustry??fv.subIndustry??v.industry??fv.industry??'').trim();
 if(sector||sub){const wrap=document.createElement('div'),text=document.createElement('div'),a=document.createElement('span'),b=document.createElement('small');wrap.className='sec-wrap';text.className='sec-text';a.textContent=sector;b.textContent=sub;text.append(a,b);wrap.append(sectorSlot(r),text);td.append(wrap);td.title=[sector,sub].filter(Boolean).join(' · ');}return td;}
function sectorSlot(r){const slot=document.createElement('span');slot.className='sec-ic';const code=rowSector(r),icon=code&&sectorIcon(code,14,sectorColor(code).line);if(icon){const name=SECTOR_NAMES[code]?.[/^ko/i.test(uiLocale())?0:1]||code;slot.title=name;slot.setAttribute('aria-label',name);slot.append(icon);}return slot;}
import './backtest-lab-entry.mjs';
import {initLanguage} from './language.mjs';
import {SYMBOL_UNIVERSE,lookupSymbol,DEFAULT_WATCHLIST} from './universe.mjs';
import {TossDataFeed,setFeedSettings} from './toss-feed.mjs';
import {CryptoDataFeed,isCryptoSymbol} from './crypto-feed.mjs';
import {initFilterBuilder} from './screener-filter-ui.mjs';
import {fieldInfo,fieldReady,sourceText,SCREENER_FIELDS} from './screener-fields.mjs';
import {loadFeed,signalValues} from './signal-feed.mjs';
import {normalizeGroups,usedFields} from './screener-filter-model.mjs';
import {fieldValues,rankFields} from './screener-field-values.mjs';
import {initScreenerPresets} from './screener-presets.mjs';
import {SCREEN_VERSION,normalizeLayers,filterSetGroups,evaluateFilterSet,presetLayer,migrateConfig,migratePrefs,screenLimits,simpleEditable,SIMPLE_FIELD_IDS,SIMPLE_OPS} from './screener-builder-model.mjs';
import {normalizeSavedScreens,initScreenLibrary} from './screener-screen-library.mjs';
import {SCREEN_PRESETS} from './screener-preset-catalog.mjs';
import {CLASSIC_FIELDS,metrics,sampleBars} from './screener-model.mjs';
import {formulaTest,parseFormula,barsNeeded,mountAdvancedEditor} from './legacy-screener/advanced-formula.mjs';
import {dataPlan,mergeFinancials,benchmarkValues} from './screener-data-plan.mjs';
import {initPicking} from './screener-pick.mjs';
import {initScreenerChat} from './screener-chat.mjs';
import {initScreenerTags} from './screener-tags.mjs';
import {QUICK_PRESETS} from './screener-quick-presets.mjs';
import {keyOffer} from './key-offer.mjs';
import './symbol-ai.mjs';/* right-click AI presets in this window */

const picking=initPicking();
const $=s=>document.getElementById(s),bridge=window.tossDesk;
const FORM_KEYS=['scope','interval','limit','customSymbols','screenName'];
const prefsKey='desktop.screener.v1',savedKey='desktop.screener.saved.v1';
const NO_SOURCE=l10n("ui.0ba5f1e7b14f");

// 3.2.70: a scan stopped for a missing key shows the key box under the run bar (SEC e-mail and/or FMP key)
function showKeyOffer(kind){
 document.getElementById('screenerKeyOffer')?.remove();if(!kind)return;
 const wrap=document.createElement('div');wrap.id='screenerKeyOffer';
 const done=()=>{wrap.remove();$('status').textContent=l10n('keyOffer.rerun');};
 if(kind==='filings')wrap.append(keyOffer({title:l10n('company.setup.sec'),fields:[{name:'contact',type:'email',placeholder:'name@example.com'}],save:v=>call('secConfigure',v),done}));
 wrap.append(keyOffer({title:l10n('company.setup.fmp'),save:v=>call('fmpConfigure',{apiKey:v.apiKey,enabled:true}),link:'fmpKey',done}));
 $('status').closest('section').after(wrap);
}
async function call(name,arg){const r=await bridge[name](arg);if(!r.ok)throw Error(r.error?.message||l10n("ui.dda04252d0c1"));return r.data;}

// ---------------------------------------------------------------------------------------------------------- state
let ui='simple';                                   // which view is shown; a preference, never part of what is searched
let filterGroups=[],filterLayers=[],groupJoin='and',formulaText='';
let presetReadOnly=false,screenId='',screenFolder='';
let presetUI,screenLibraryUI,formulaUI;
let settingsState,context,results=[],failures=[],exclusions=[],saved=[],extScreens=[];
let busy=false,cancelled=false,view='table',scanHasRun=false,sendingToPanels=false,rsSummary='';
let scanError='';// why the last scan could not run: shown in the results area and in the AI chat

function config(){
 return {v:SCREEN_VERSION,ui,filterGroups:normalizeGroups(filterGroups),filterLayers:normalizeLayers(filterLayers),groupJoin,formulaText,presetReadOnly,screenId,screenFolder,view,
  ...Object.fromEntries(FORM_KEYS.map(k=>[k,$(k).value])),sample:$('sample').checked};
}
function persist(){try{localStorage.setItem(prefsKey,JSON.stringify(config()));}catch{/* storage full: the screen still works for this session */}}
/** Replace the whole screen. `raw` may be any stored, preset or AI config (old shapes are converted). The view stays as it is. */
function apply(raw,{keepView=true}={}){
 const c=migrateConfig(raw);
 filterGroups=c.filterGroups;filterLayers=c.filterLayers;groupJoin=c.groupJoin;formulaText=c.formulaText;
 presetReadOnly=c.presetReadOnly;screenId=c.screenId;screenFolder=c.screenFolder;if(!keepView)ui=c.ui;
 for(const k of FORM_KEYS)if(c[k]!=null)$(k).value=k==='screenName'?relocalizeName(c[k]):c[k];   // 3.2.105: a name that is an app text (e.g. a preset name saved in Korean) shows in the UI language
 if(c.sample!=null)$('sample').checked=!!c.sample;
 if(c.view)view=c.view==='table'?'table':'cards';
 scanHasRun=false;$('customSymbols').hidden=$('scope').value!=='custom';window.screenerTags?.sync?.();
 mountFormula();syncView();render();
}
/** A preset / saved screen / AI request laid over the current form (scope, limit … stay unless the source names them). */
function overlay(source,extra={}){
 const m=migrateConfig(source),current=config();
 return {...current,...Object.fromEntries(Object.entries(m).filter(([,v])=>v!==undefined)),screenFolder:m.screenFolder||current.screenFolder,...extra};
}
function invalidateResults(){scanHasRun=false;results=[];failures=[];exclusions=[];scanError='';rsSummary='';syncView();render();}
/** Every edit of the conditions, from either view, ends here. */
function conditionsChanged(){presetReadOnly=false;persist();invalidateResults();}

// ---------------------------------------------------------------------------------------------------------- views
const CLASSIC_NAME=Object.fromEntries(CLASSIC_FIELDS),SIMPLE_NAME=new Map(SIMPLE_FIELD_IDS.map(([id,classic])=>[id,CLASSIC_NAME[classic]||classic]));
const fieldName=id=>SIMPLE_NAME.get(id)||fieldInfo(id)?.ko||fieldInfo(id)?.label||id;
const isCap=id=>id==='marketCap'||id==='profileMarketCap';
const compact=n=>Math.abs(n)>=1e6?new Intl.NumberFormat(uiLocale(),{notation:'compact',maximumFractionDigits:2}).format(n):n.toLocaleString(uiLocale(),{maximumFractionDigits:2});
const fmt=n=>Number.isFinite(n)?n.toLocaleString(uiLocale(),{maximumFractionDigits:2}):'—';
const signed=n=>Number.isFinite(n)?(n>0?'+':'')+n.toLocaleString(uiLocale(),{maximumFractionDigits:2})+'%':'—';
function valueText(c){
 if(c.op==='exists')return '';
 if(c.other)return fieldName(c.other);
 const f=fieldInfo(c.field),one=v=>{if(Array.isArray(v))return v.join(', ');if(v===true||v==='true')return l10n('ui.a842629afdcd');if(v===false||v==='false')return l10n('ui.cfef357d40fc');const n=Number(v);return f?.type==='number'&&v!==''&&Number.isFinite(n)?compact(n)+(f.unit==='%'?'%':''):String(v??'');};
 return c.op==='between'?one(c.value)+' ~ '+one(c.value2):one(c.value);
}
const OP_TEXT={'>':'>','>=':'≥','<':'<','<=':'≤','=':'=','!=':'≠',between:l10n('ui.f6b7b470d606'),in:l10n('scr.opIn'),not_in:l10n('scr.opNotIn'),contains:l10n('scr.opContains'),not_contains:l10n('scr.opNotContains'),exists:l10n('scr.opExists')};

function switchView(next){
 if(busy||next===ui||!['simple','builder'].includes(next))return;
 closeEditor();ui=next;persist();syncView();
}
const baseHint=$('scanHint').textContent;
function syncView(){
 const builder=ui==='builder',limits=screenLimits({filterGroups,filterLayers});
 document.body.classList.toggle('builder-view',builder);$('screenMode').setAttribute('aria-checked',String(builder));
 $('trendPanel').hidden=!builder;
 for(const el of [$('conditions'),$('addCondition'),$('logic').closest('label'),$('clearConditions')])el.hidden=builder;
 $('saveScreen').textContent=presetReadOnly?l10n("ui.d3ca164d398a"):l10n("ui.dfc417b902e2");
 // limits come from the conditions, not from the view
 const interval=$('interval');interval.disabled=limits.dailyOnly;interval.title=limits.dailyOnly?l10n('scr.dailyFixed')+limits.dailyFields.slice(0,4).join(', ')+(limits.dailyFields.length>4?l10n('scr.andMore',{n:limits.dailyFields.length-4}):''):'';
 if(limits.dailyOnly&&interval.value!=='1d')interval.value='1d';
 for(const o of $('scope').options)if(['binance','upbit'].includes(o.value)){o.disabled=limits.stocksOnly;o.title=limits.stocksOnly?l10n('scr.stocksOnlyTip'):'';}
 if(limits.stocksOnly&&['binance','upbit'].includes($('scope').value))$('scope').value='watch';
 $('logic').value=filterGroups[0]?.logic==='or'?'or':'and';
 $('scanHint').textContent=baseHint+(limits.dailyOnly?l10n('scr.dailyHint'):'')+(limits.stocksOnly?l10n('scr.cryptoExcluded'):'')+(limits.signal||$('scope').value==='signals'?l10n('scr.sig.hint'):'')+rsSummary;
 syncSort();drawChips();trendUI.paint();
}
// result columns and sort keys follow the conditions in use; with none, the classic price/volume set
const DEFAULT_COLUMNS=[{id:'volume',label:l10n("ui.bb90bb9c9ccd"),type:'number'},{id:'relativeVolume',label:l10n("ui.20c5435d4171"),type:'number'},{id:'rsi',label:'RSI',type:'number'},{id:'perf20',label:l10n("ui.af78fbd35ac2"),type:'number',unit:'%'}];
const SKIP_COLUMN=new Set(['symbol','companyName','price','change','classic_price','classic_change']);
function resultColumns(){
 const used=usedFields(filterSetGroups({filterGroups,filterLayers})).filter(id=>!SKIP_COLUMN.has(id)).map(fieldInfo).filter(Boolean).slice(0,8).map(f=>({...f,label:SIMPLE_NAME.get(f.id)?.split(' · ')[0]||f.ko||f.label}));
 return used.length?used:DEFAULT_COLUMNS;
}
function syncSort(){
 const sort=$('sort'),previous=sort.value,options=[['change',l10n("ui.d881ad937404")],['volume',l10n("ui.1c283bbcba8f")],['rsi',l10n("ui.2b46621b254a")],['price',l10n("ui.826c8b425a75")]];
 for(const f of resultColumns())if(f.type==='number'&&!options.some(o=>o[0]===f.id))options.push([f.id,f.label+l10n('scr.highFirst')]);
 if(options.map(o=>o[0]).join()===[...sort.options].map(o=>o.value).join())return;
 sort.replaceChildren(...options.map(([value,label])=>new Option(label,value)));sort.value=options.some(o=>o[0]===previous)?previous:'change';
}
function cellText(f,v){
 if(v==null||v==='')return '—';
 if(f.type==='boolean')return v===true||v==='true'?l10n('ui.a842629afdcd'):l10n('ui.cfef357d40fc');
 if(f.type!=='number'||!Number.isFinite(Number(v)))return String(v);
 return compact(Number(v))+(f.unit==='%'?'%':'');
}

// ---- 간편 view: the first group as chips ("가격 > 3"). Click = edit, x = remove, + = add. Other groups / stacked presets show as one summary chip.
function baseGroup(create=false){
 if(!filterGroups.length&&create)filterGroups=normalizeGroups([{id:crypto.randomUUID(),name:l10n('ui.72f5bef6b41c'),logic:$('logic').value==='or'?'or':'and',conditions:[]}]);
 return filterGroups[0]||null;
}
let editor;function closeEditor(){editor?.remove();editor=null;}
function select(options,value){const s=document.createElement('select');for(const [key,label] of options)s.add(new Option(label,key));s.value=value;return s;}
function fieldSelect(value,first){
 const options=SIMPLE_FIELD_IDS.map(([id])=>[id,fieldName(id)+(isCap(id)?'':'')]);
 if(value&&!options.some(o=>o[0]===value))options.push([value,fieldName(value)]);   // a field picked in the builder stays selectable
 if(!first)for(const f of SCREENER_FIELDS)if(f.source==='signal'&&!options.some(o=>o[0]===f.id))options.push([f.id,f.ko]);
 const s=select(first?[first,...options]:options,value);return s;
}
function editChip(index,anchor){
 closeEditor();const group=baseGroup(),c=group?.conditions[index];if(!c)return;
 if(!simpleEditable(c)){$('status').textContent=l10n('scr.editInBuilder');switchView('builder');return;}
 editor=document.createElement('div');editor.className='chip-editor';editor.setAttribute('role','dialog');editor.setAttribute('aria-label',l10n("ui.5eea0540cf5b"));
 const field=fieldSelect(c.field),op=select(SIMPLE_OPS.map(v=>[v,OP_TEXT[v]]),c.op),other=fieldSelect(c.other||'',['',l10n("ui.93a315364db9")]),value=document.createElement('input'),yes=select([['true',l10n('ui.a842629afdcd')],['false',l10n('ui.cfef357d40fc')]],String(c.value)==='false'?'false':'true'),unit=document.createElement('small');yes.setAttribute('aria-label',l10n("ui.143de1fb20d2"));
 value.type='number';value.step='any';value.setAttribute('aria-label',l10n("ui.143de1fb20d2"));
 const shown=Number(c.value);value.value=Number.isFinite(shown)?(isCap(c.field)?shown/1e9:shown):0;
 const isBool=()=>fieldInfo(field.value)?.type==='boolean';
 const sync=()=>{const bool=isBool();if(bool){op.value='=';other.value='';}op.disabled=other.disabled=bool;value.hidden=bool;yes.hidden=!bool;value.disabled=!!other.value;const f=fieldInfo(field.value);unit.textContent=isCap(field.value)?l10n('scr.unitB'):f?.unit==='%'?l10n('scr.unitPct'):'';};
 other.onchange=sync;field.onchange=sync;
 const row=(label,el)=>{const l=document.createElement('label');l.textContent=label;editor.append(l,el);};
 row(l10n("ui.1e59196785cd"),field);row(l10n("ui.479ab3e8be7b"),op);row(l10n("ui.85ae2e1e00a5"),other);row(l10n("ui.50d055d31163"),value);value.after(yes);sync();editor.append(document.createElement('span'),unit);
 const actions=document.createElement('div');actions.className='row';
 const del=document.createElement('button');del.type='button';del.className='danger';del.textContent=l10n("ui.fc81e222b97c");
 del.onclick=()=>{group.conditions.splice(index,1);closeEditor();conditionsChanged();};
 const ok=document.createElement('button');ok.type='button';ok.className='primary';ok.textContent=l10n("ui.e01dd02f527f");
 ok.onclick=()=>{
  c.field=field.value;c.op=op.value;
  if(isBool()){delete c.other;c.op='=';c.value=yes.value==='true';}else if(other.value){c.other=other.value;delete c.value;}else{delete c.other;const n=Number(value.value)||0;c.value=isCap(field.value)?n*1e9:n;}
  delete c.value2;closeEditor();conditionsChanged();
 };
 actions.append(del,ok);editor.append(actions);document.body.append(editor);
 const r=anchor.getBoundingClientRect(),m=editor.getBoundingClientRect();
 editor.style.left=Math.max(8,Math.min(innerWidth-m.width-8,r.left))+'px';editor.style.top=Math.max(8,Math.min(innerHeight-m.height-8,r.bottom+6))+'px';
 editor.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();closeEditor();anchor.focus();}if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();ok.click();}};field.focus();
}
document.addEventListener('pointerdown',e=>{if(editor&&!editor.contains(e.target)&&!e.target.closest?.('.chip .label'))closeEditor();},true);
function drawChips(){
 const parent=$('conditions');parent.replaceChildren();const group=baseGroup();
 (group?.conditions||[]).forEach((c,i)=>{
  const chip=document.createElement('div');chip.className='chip'+(c.enabled===false?' off':'');chip.setAttribute('role','listitem');
  const label=document.createElement('button');label.type='button';label.className='label';label.title=c.enabled===false?l10n('scr.offTip'):l10n("ui.e62022452f12");
  const lhs=document.createElement('span'),op=document.createElement('span'),rhs=document.createElement('span');
  lhs.textContent=fieldName(c.field).split(' · ')[0];op.className='op';op.textContent=OP_TEXT[c.op]||c.op;rhs.className='rhs';rhs.textContent=valueText(c);
  label.append(lhs,op,rhs);label.onclick=()=>editChip(i,label);
  const x=document.createElement('button');x.type='button';x.className='x';x.textContent='×';x.setAttribute('aria-label',lhs.textContent+l10n("menus.f8e5a6cf51a1"));
  x.onclick=()=>{group.conditions.splice(i,1);closeEditor();conditionsChanged();};
  chip.append(label,x);parent.append(chip);
 });
 const more=filterGroups.length-1,layers=filterLayers.length;
 if(more>0||layers){
  const b=document.createElement('button');b.type='button';b.className='chip more';b.setAttribute('role','listitem');
  b.textContent=[more>0?l10n('scr.otherGroups',{n:more}):'',layers?l10n('scr.layers',{n:layers}):''].filter(Boolean).join(' · ')+' ▸';
  b.title=l10n('scr.moreTip');b.onclick=()=>switchView('builder');parent.append(b);
 }
}

const stackedPresets=()=>[...QUICK_PRESETS,...SCREEN_PRESETS,...saved.filter(c=>!c.formulaText?.trim()).map(c=>({name:c.screenName,config:c}))];
function stackPreset(p){
 if(busy)throw Error(l10n('scr.stackBusy'));
 const c=p.config||p;filterLayers=normalizeLayers([...filterLayers,presetLayer(c,p.name||c.screenName)]);conditionsChanged();
}
const trendUI=initFilterBuilder({getValue:()=>({groups:filterGroups,join:groupJoin,layers:filterLayers}),getPresets:stackedPresets,onStack:stackPreset,bridge,
 getResultCount:()=>scanHasRun&&!busy&&!scanError?results.length:null,
 getChoices:field=>[...new Set(results.map(r=>r.values[field]).filter(v=>typeof v==='string'))],
 onChange:value=>{filterGroups=value.groups;filterLayers=value.layers;groupJoin=value.join;conditionsChanged();},
 onReset:()=>{filterGroups=normalizeGroups([{id:crypto.randomUUID(),name:l10n('scr.baseLiquidity'),logic:'and',conditions:[{field:'price',op:'>',value:5},{field:'avgTurnover20',op:'>=',value:20000000},{field:'adr10',op:'>=',value:2.5}]}]);filterLayers=[];groupJoin='and';conditionsChanged();}});
$('screenMode').onclick=()=>switchView(ui==='builder'?'simple':'builder');
$('classicModeLabel').onclick=()=>switchView('simple');$('trendModeLabel').onclick=()=>switchView('builder');

// ---- 고급: JSON 조건식. Written by the AI screening chat and by extensions; it is one more condition every result must pass.
function mountFormula(){
 formulaUI?.destroy();
 formulaUI=mountAdvancedEditor($('formulaHost'),{value:formulaText,onChange:text=>{if(text===formulaText)return;formulaText=text;conditionsChanged();}});
 formulaUI.root.id='advanced';formulaUI.root.open=!!formulaText.trim();
}

// ---------------------------------------------------------------------------------------------------------- results
function thumbnail(bars){
 if(!bars.length)return `<p class="hint">${l10n("ui.0f78a0ed554b")}</p>`;
 const b=bars.slice(-60),lo=Math.min(...b.map(x=>x.low)),hi=Math.max(...b.map(x=>x.high)),span=Math.max(hi-lo,hi*.002),y=p=>125-(p-lo)/span*105,dx=280/b.length;
 return `<svg viewBox="0 0 300 150" role="img" aria-label="${l10n("ui.0be2b62467ef")}"><path d="M10 20H290M10 55H290M10 90H290M10 125H290" stroke="#2a2a2a"/>`+b.map((r,i)=>{const x=10+(i+.5)*dx,color=r.close>=r.open?'#22b7a1':'#f65b68';return `<path d="M${x} ${y(r.high)}V${y(r.low)}" stroke="${color}"/><rect x="${x-dx*.3}" y="${Math.min(y(r.open),y(r.close))}" width="${dx*.6}" height="${Math.max(1,Math.abs(y(r.open)-y(r.close)))}" fill="${color}"/>`;}).join('')+'</svg>';
}
function spark(bars){
 if(!bars.length)return '—';
 const c=bars.slice(-40).map(b=>b.close),lo=Math.min(...c),hi=Math.max(...c),span=hi-lo||1,pts=c.map((v,i)=>(i/Math.max(1,c.length-1)*88+1).toFixed(1)+','+(24-(v-lo)/span*22).toFixed(1)).join(' ');
 return `<svg class="spark" viewBox="0 0 90 26" role="img" aria-label="${l10n("ui.b085f078f877")}"><polyline fill="none" stroke="`+(c.at(-1)>=c[0]?'#26a69a':'#f23645')+'" stroke-width="1.6" points="'+pts+'"/></svg>';
}
const sourceCell=r=>r.financial?r.financial.source+' '+(r.financial.qEnd||'')+(r.financial.stale?l10n("ui.25e64ea13256"):''):r.financialError?l10n("ui.e247dae84ca6"):r.source;
function shownRows(){
 const q=$('resultSearch').value.toUpperCase(),sort=$('sort').value;
 return results.filter(r=>(r.symbol+' '+r.name).toUpperCase().includes(q)).sort((a,b)=>(Number(b.values[sort])||(b.values[sort]===0?0:-Infinity))-(Number(a.values[sort])||(a.values[sort]===0?0:-Infinity)));
}
function render(){
 trendUI.updateResult();
 $('tableView').setAttribute('aria-pressed',String(view==='table'));$('cardView').setAttribute('aria-pressed',String(view==='cards'));
 const rows=shownRows(),columns=resultColumns(),counted=results.some(r=>r.values.trendTotal>0);
 $('sendToPanels').disabled=busy||sendingToPanels||!rows.length;$('resultCount').textContent=l10n("ui.13817928c04b",{p0:(rows.length),p1:(results.length)});
 const parent=$('results');picking.beforeRender();parent.replaceChildren();parent.className=view==='cards'?'cards':'';
 let table;
 if(view==='table'){
  table=document.createElement('table');const head=document.createElement('thead'),tr=document.createElement('tr');
  for(const label of [l10n("ui.dfa8d7c91e2b"),l10n("ui.628609e0d9e4"),l10n("ui.712ac930a02e"),l10n('scr.sectorCol'),...columns.map(f=>f.label),...(counted?[l10n("ui.da71fa60bf0a")]:[]),l10n("ui.feccdc2efacb"),l10n("ui.fa478a771d6b"),'']){const th=document.createElement('th');th.textContent=label;tr.append(th);}
  head.append(tr);table.append(head,document.createElement('tbody'));parent.append(table);
 }
 for(const r of rows){
  const open=document.createElement('button');open.type='button';open.className='open';open.textContent=l10n("ui.9d5620e372a5");
  open.onclick=async()=>{try{await openResult({symbol:r.symbol,exchange:r.exchange});}catch(e){$('status').textContent=e.message;}};
  if(view==='cards'){
   const card=document.createElement('article');card.className='card';card.dataset.symbol=r.symbol;card.dataset.exchange=r.exchange||'';
   const name=document.createElement('h3');name.textContent=r.symbol+' · '+r.name;
   const line=document.createElement('p');line.className=r.values.change>=0?'up':'down';line.textContent=l10n("ui.f72258c7f516",{p0:(fmt(r.values.price)),p1:(fmt(r.values.change)),p2:(fmt(r.values.volume))});
   const svg=document.createElement('div');svg.innerHTML=thumbnail(r.bars);
   const detail=document.createElement('small');detail.textContent=l10n("ui.8065e8bfcb13",{p0:(r.interval),p1:(fmt(r.values.rsi)),p2:(r.source),p3:(r.bars.length?new Date(r.bars.at(-1).time*1000).toLocaleString(uiLocale()):l10n("ui.216b3224c1e6"))});
   const info=document.createElement('p');info.className='trend-card-info';info.textContent=columns.slice(0,4).map(f=>f.label+' '+cellText(f,r.values[f.id])).join(' · ')+(counted?' · '+r.values.trendPassed+'/'+r.values.trendTotal:'')+(r.financial?' · '+sourceCell(r):'');
   card.append(info,name,line,svg,detail,open);parent.append(card);
  }else{
   const row=document.createElement('tr');row.dataset.symbol=r.symbol;row.dataset.exchange=r.exchange||'';
   const first=document.createElement('td'),sym=document.createElement('div'),badge=document.createElement('span'),nm=document.createElement('span');
   sym.className='sym';badge.className='badge';badge.textContent=r.symbol;nm.className='nm';nm.textContent=r.name&&r.name!==r.symbol?r.name:'';sym.append(symbolIcon(r.symbol,r.name),badge,nm);first.append(sym);row.append(first);
   const cell=(text,cls)=>{const td=document.createElement('td');td.textContent=text;if(cls)td.className=cls;row.append(td);};
   cell(fmt(r.values.price));cell(signed(r.values.change),r.values.change>=0?'up':'down');row.append(sectorCell(r));
   for(const f of columns){const v=r.values[f.id];cell(cellText(f,v),f.id==='rsi'?(v>=70?'down':v<=30?'up':''):f.unit==='%'&&Number.isFinite(v)?(v>=0?'up':'down'):'dim');}
   if(counted)cell(r.values.trendPassed+'/'+r.values.trendTotal,'trend-pass');
   cell(sourceCell(r),'dim');
   const sp=document.createElement('td');sp.innerHTML=spark(r.bars);row.append(sp);const action=document.createElement('td');action.append(open);row.append(action);table.querySelector('tbody').append(row);
  }
 }
 if(!rows.length){
  const empty=document.createElement('div'),failed=!busy&&!!scanError;empty.className='hint empty-state'+(failed?' bad':'');
  empty.textContent=busy?l10n("ui.73148ee576ea"):failed?scanError:results.length?l10n("ui.8fa354d1f63b"):l10n("ui.a32c7fcb4d84");
  if(failed&&scanError===NO_SOURCE){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent=l10n("ui.30c670bf4397");b.onclick=()=>{$('sample').checked=true;persist();void scan();};empty.append(document.createElement('br'),b);}
  parent.append(empty);
 }
 $('errors').replaceChildren(...[...failures,...exclusions].slice(0,2000).map(e=>{const p=document.createElement('p');p.textContent=e;return p;}));
 picking.rendered(rows.map(r=>r.symbol));window.screenerTags?.decorate();
}

// ---------------------------------------------------------------------------------------------------------- scan
let homeSignals=null;   // the lists of Home, read once per scan
const loadSignals=()=>homeSignals||=loadFeed().then(signalValues,()=>{throw Error(l10n('home.offline'));});
async function symbols(c){
 let rows;
 if(c.scope==='custom')rows=c.customSymbols.toUpperCase().split(/[\s,;]+/).filter(Boolean).map(symbol=>({symbol}));
 else if(c.scope==='watch'){const watch=await call('getWatchlist');rows=Array.isArray(watch)?watch:watch.items||DEFAULT_WATCHLIST;}
 else if(c.scope==='signals')rows=(await loadSignals()).symbols.map(symbol=>({symbol}));
 else if(c.scope==='tags')rows=(window.screenerTags?.tagSymbols()||[]).map(symbol=>({symbol}));
 else if(['US','KR'].includes(c.scope))rows=SYMBOL_UNIVERSE.filter(s=>s.market===c.scope);
 else if(['binance','upbit'].includes(c.scope))rows=SYMBOL_UNIVERSE.filter(s=>c.scope==='upbit'?s.symbol.startsWith('KRW-'):s.symbol.endsWith('USDT'));
 else rows=(context.packs.find(p=>p.id===c.scope)?.symbols||[]).map(s=>typeof s==='string'?{symbol:s}:s);
 return [...new Map(rows.map(r=>[r.symbol,r])).values()].filter(r=>/^[0-9A-Z.\-]{1,24}$/.test(r.symbol)).map(r=>({...lookupSymbol(r.symbol),...r,exchange:r.exchange||lookupSymbol(r.symbol)?.exchange||(/^[0-9]{6}$/.test(r.symbol)?'KRX':isCryptoSymbol(r.symbol)?r.symbol.startsWith('KRW-')?'UPBIT':'BINANCE':'US'),name:r.name||lookupSymbol(r.symbol)?.name||r.symbol}));
}
async function loadFinancial(r,plan,c){
 if(c.sample)return {error:l10n("ui.4ca62859afca")};
 if(/^\d/.test(r.symbol))return {error:l10n("ui.de594ac1ac99")};
 const errors=[];let financial=null;
 if(plan.filings)try{financial=await call('financialCompany',{symbol:r.symbol});}catch(e){errors.push(e.message);}
 if(plan.fmp)try{financial=mergeFinancials(financial,await call('fmpProfile',{symbol:r.symbol}));}catch(e){errors.push(e.message);}
 if(financial?.stale)errors.push(l10n("ui.f10e6d17e970"));
 return {financial,error:errors.join(' · ')};
}
function setScanning(on){
 $('scan').disabled=on;$('screenMode').disabled=on;$('stop').disabled=!on;
 for(const el of [$('trendPanel'),document.querySelector('.filters'),$('formulaHost'),document.querySelector('#screenLibrary'),document.querySelector('#presetSearchPanel')])if(el)el.inert=on;
}
const validBar=b=>[b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.close>0&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close);
async function scan(){
 if(busy)return;
 busy=true;cancelled=false;results=[];failures=[];exclusions=[];scanError='';rsSummary='';closeEditor();persist();
 const c=structuredClone(config()),groups=filterSetGroups(c),limits=screenLimits(c);let formula=null;
 try{formula=parseFormula(c.formulaText);}catch(e){scanError=e.message;$('status').textContent=e.message;busy=false;render();scanDone();return;}
 const plan=dataPlan(groups),interval=limits.dailyOnly?'1d':c.interval,candidates=[],benchmarks=new Map();
 // candles are needed for the table, for price conditions and for the formula; a screen made only of filing fields skips them
 plan.prices=plan.prices||!!formula||!plan.financial;
 const need=Math.max(plan.bars,formula?barsNeeded(formula):0,limits.classic||!plan.fields.length?140:0);
 const judge=row=>{
  const checked=evaluateFilterSet(c,row.values);row.values.trendPassed=checked.passed;row.values.trendTotal=checked.total;
  const formulaOk=!formula||row.bars.length>0&&formulaTest(formula,row.bars);
  if(checked.ok&&formulaOk)results.push(row);
  else exclusions.push(row.symbol+' · '+checked.passed+'/'+checked.total+(checked.failed.length?' · '+[...new Set(checked.failed)].join(', '):'')+(checked.ok&&!formulaOk?l10n('scr.formulaMismatch'):'')+(checked.missing.length?l10n("ui.38a20f37e819")+[...new Set(checked.missing)].map(id=>fieldInfo(id)?.label||id).join(', '):''));
 };
 let watch=null;
 if(usedFields(groups).some(id=>fieldInfo(id)?.source==='watch'))try{const w=await call('getWatchlist');watch=new Set((Array.isArray(w)?w:w.items||[]).map(r=>typeof r==='string'?r:r.symbol));}catch(e){failures.push(l10n("ui.d79cd5919795")+e.message);}
 setScanning(true);
 const stock=new TossDataFeed(0,()=>need),coin=new CryptoDataFeed();
 try{
  showKeyOffer();
  homeSignals=null;const signals=limits.signal?await loadSignals():null,all=await symbols(c),target=all.slice(0,c.scope==='signals'?2000:Math.max(1,Math.min(2000,Number(c.limit)||100)));   // the lists of Home are short: always all of them
  if(!target.length)throw Error(l10n("ui.9cd11b297b10"));
  const unavailable=usedFields(groups).map(fieldInfo).filter(f=>!fieldReady(f));
  if(unavailable.length)throw Error(l10n("ui.86ee6e242829")+unavailable.map(f=>f.label+' ('+sourceText(f)+')').join(', '));
  if(plan.financial&&!c.sample&&target.some(r=>!/^\d/.test(r.symbol)&&!isCryptoSymbol(r.symbol))){
   const sec=await call('financialStatus');
   if(plan.fmp&&!(sec.fmp?.configured&&sec.fmp.enabled))throw Object.assign(Error(l10n("ui.42aff192848f")),{keyOffer:"fmp"});
   if(plan.filings&&!sec.sec?.configured&&!(sec.fmp?.configured&&sec.fmp.enabled))throw Object.assign(Error(l10n("ui.957710567bef")),{keyOffer:"filings"});
  }
  if(plan.prices&&!c.sample&&context.provider==='toss'&&target.some(r=>!isCryptoSymbol(r.symbol))&&!(settingsState.hasClientId&&settingsState.hasClientSecret))throw Error(NO_SOURCE);
  $('progress').max=target.length;$('progress').value=0;
  for(let i=0;i<target.length&&!cancelled;i++){
   const r=target[i],crypto=isCryptoSymbol(r.symbol);
   $('status').textContent=l10n("ui.5b53b5ffed90",{p0:(c.sample?l10n("ui.baedc1ea429e"):l10n("ui.5a32efa5f3f6")),p1:(plan.prices?(plan.financial?l10n("ui.01c58add3e8e"):l10n("ui.c52a81647b69")):plan.financial?l10n("ui.951da97d674c"):''),p2:(i+1),p3:(target.length),p4:(all.length),p5:(r.symbol)});
   try{
    if(crypto&&limits.stocksOnly)throw Error(l10n("ui.5d66ed399724"));
    let bars=[];
    if(plan.prices){
     const raw=c.sample?sampleBars(r.symbol,need):await (crypto?coin:stock).getBars({symbol:r.symbol,exchange:r.exchange,interval,countBack:need});
     bars=[...new Map(raw.filter(validBar).map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);
    }
    if(cancelled)break;
    const row={...r,bars,values:bars.length?{...metrics(bars)}:{},interval,source:c.sample?l10n("ui.95b889ef3ac4"):crypto?r.exchange:context.provider};
    let financial=null;
    if(plan.financial){({financial,error:row.financialError}=await loadFinancial(r,plan,c));if(row.financialError)failures.push(r.symbol+' · '+row.financialError);}
    row.financial=financial;row.values=fieldValues(row,groups,{financial,watch});if(signals)Object.assign(row.values,signals.of(r.symbol));
    if(financial?.values?.companyName&&r.name===r.symbol)row.name=financial.values.companyName;
    if(!plan.prices)row.source=financial?.source||l10n("ui.cba05554c914");
    if(plan.benchmark){
     const market=/^\d/.test(r.symbol)?'KR':'US';
     if(!benchmarks.has(market))benchmarks.set(market,(async()=>{const symbol=market==='KR'?'069500':'SPY';return c.sample?sampleBars(symbol,need):stock.getBars({symbol,exchange:market==='KR'?'KRX':'US',interval:'1d',countBack:need});})().catch(e=>{failures.push(l10n("ui.7b4d223efd0f")+market+': '+e.message);return [];}));
     Object.assign(row.values,benchmarkValues(bars,await benchmarks.get(market),plan.fields,market));
    }
    // an RS rank compares every symbol of the scan, so those screens are judged at the end; everything else shows up as it is found
    if(limits.rank)candidates.push(row);else judge(row);
   }catch(e){failures.push(r.symbol+': '+e.message);}
   $('progress').value=i+1;render();await new Promise(r=>setTimeout(r,c.sample?10:50));
  }
  if(limits.rank&&!cancelled){
   rankFields(candidates,groups);for(const row of candidates)judge(row);
   const peers=[...new Set(candidates.map(r=>r.values.rsPeers??r.values.sctrPeers).filter(Number.isFinite))];   // trend-rank-only screens report their peers too
   rsSummary=l10n("ui.811482e788f9")+candidates.length+l10n("en103.lead.symbolsSuffix")+(peers.length?l10n("ui.fcbe8d43ce96")+peers.join(' / ')+l10n("ui.11600c9ada77"):'');
  }
  $('status').textContent=l10n("ui.d664aa886575",{p0:(cancelled?l10n("ui.9cb606b22df4"):l10n("ui.8d8680373c2b")),p1:($('progress').value),p2:(target.length),p3:(results.length),p4:(l10n("ui.490866dd50c2")+exclusions.length),p5:(failures.length),p6:(c.sample?l10n("ui.c9dd484a2aed"):''),p7:(limits.rank&&cancelled?l10n("ui.6a516d4d2d87"):''),p8:(new Date().toLocaleTimeString(uiLocale()))});
 }catch(e){scanError=e.message;$('status').textContent=e.message;showKeyOffer(e.keyOffer);}
 finally{coin.destroy();busy=false;setScanning(false);scanHasRun=!cancelled&&!scanError;syncView();render();scanDone();}
}
// every way a scan ends reports here, so the AI chat never stays on "검색 중"
function scanDone(){window.dispatchEvent(new CustomEvent('screener-scan-done',{detail:{passed:results.length,checked:Number($('progress').value)||0,error:scanError}}));}

// ---------------------------------------------------------------------------------------------------------- controls
$('scan').onclick=scan;$('stop').onclick=()=>{cancelled=true;$('status').textContent=l10n("ui.c4e6bea1257d");};
$('addCondition').onclick=()=>{
 const group=baseGroup(true);if(group.conditions.length>=100)return;
 group.conditions.push({id:crypto.randomUUID(),field:'classic_price',op:'>',value:0,enabled:true});conditionsChanged();
 const labels=$('conditions').querySelectorAll('.chip:not(.more) .label');editChip(group.conditions.length-1,labels[labels.length-1]||$('addCondition'));
};
$('clearConditions').onclick=()=>{closeEditor();filterGroups=[];filterLayers=[];groupJoin='and';conditionsChanged();};
$('logic').addEventListener('change',()=>{const group=baseGroup();if(!group)return;group.logic=$('logic').value==='or'?'or':'and';conditionsChanged();});
for(const k of [...FORM_KEYS,'sample'])$(k).addEventListener('change',()=>{$('customSymbols').hidden=$('scope').value!=='custom';persist();if(k==='interval'||k==='scope')invalidateResults();});
$('tableView').onclick=()=>{view='table';render();persist();};$('cardView').onclick=()=>{view='cards';render();persist();};$('resultSearch').oninput=render;$('sort').onchange=render;

// ---- saved screens (one list for both views) and folders
function replaceSaved(next){
 const normalized=normalizeSavedScreens(next);localStorage.setItem(savedKey,JSON.stringify(normalized));
 const oldCurrent=saved.find(s=>s.screenId===screenId),newCurrent=normalized.find(s=>s.screenId===screenId);
 if(oldCurrent&&newCurrent){if($('screenName').value===oldCurrent.screenName)$('screenName').value=newCurrent.screenName;screenFolder=newCurrent.screenFolder;}else if(oldCurrent&&!newCurrent)screenId='';
 saved=normalized;presetUI?.refresh();screenLibraryUI?.paint();trendUI.paint();persist();
}
function uniqueName(base){let name=base+l10n("ui.efb3367c1aee"),n=2;while(saved.some(s=>s.screenName===name))name=base+l10n("ui.dca6af810f33")+n++;return name;}
$('saveScreen').onclick=()=>{try{
 if(busy)return;
 if(presetReadOnly){presetReadOnly=false;screenId='';$('screenName').value=uniqueName($('screenName').value);}   // a built-in preset is saved as the user's own copy
 const name=$('screenName').value.trim();if(!name)throw Error(l10n('scr.needName'));
 const c={...config(),screenName:name,presetReadOnly:false};let i=screenId?saved.findIndex(x=>x.screenId===screenId):-1;
 if(i<0)i=saved.findIndex(x=>x.screenName===name&&(x.screenFolder||'')===screenFolder);
 const next=saved.slice();c.screenId=i>=0?saved[i].screenId:crypto.randomUUID();
 if(i>=0)next[i]=c;else{if(next.length>=200)throw Error(l10n('scr.maxSaved'));next.push(c);}
 replaceSaved(next);screenId=c.screenId;persist();syncView();$('status').textContent=l10n('scr.savedMsg');
}catch(e){$('status').textContent=e.message;}};
$('removeScreen').onclick=()=>{
 if(busy)return;const index=saved.findIndex(s=>screenId?s.screenId===screenId:s.screenName===$('screenName').value);if(index<0){$('status').textContent=l10n('scr.notSaved');return;}
 replaceSaved(saved.filter((_,i)=>i!==index));screenId='';persist();$('status').textContent=l10n('scr.deleted');
};
screenLibraryUI=initScreenLibrary({getSaved:()=>saved,setSaved:replaceSaved,onLoad:c=>{if(busy)return;apply(overlay(c,{screenId:c.screenId||''}));invalidateResults();persist();},onStack:stackPreset,getFolder:()=>screenFolder,setFolder:id=>{screenFolder=id;persist();}});

$('sendToPanels').onclick=async()=>{
 if(busy||sendingToPanels||!results.length)return;const rows=shownRows();if(!rows.length){$('status').textContent=l10n("ui.06e622cda871");return;}
 sendingToPanels=true;$('sendToPanels').disabled=true;$('sendToPanels').setAttribute('aria-busy','true');$('sendToPanels').textContent=l10n("ui.84ec8bee1a19");
 try{
  const used=usedFields(filterSetGroups({filterGroups,filterLayers}));
  await call('screenerSendPanels',{name:$('screenName').value,rows:rows.map(r=>({symbol:r.symbol,name:r.name,exchange:r.exchange,values:r.values})),fields:used.length?used:['price','change','relativeVolume']});
  $('status').textContent=rows.length+l10n("ui.f068ef27c7cc");
 }catch(e){$('status').textContent=e.message;}
 finally{sendingToPanels=false;$('sendToPanels').removeAttribute('aria-busy');$('sendToPanels').textContent=l10n("ui.c58a615a20cf");render();}
};
$('exportCsv').onclick=()=>{
 const escape=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';   // no spreadsheet formulas from symbol names
 const fields=[['price',l10n("ui.628609e0d9e4")],['change',l10n("ui.712ac930a02e")],...resultColumns().map(f=>[f.id,f.label])];
 const csv='﻿'+[[l10n("ui.e71b2bfb50f3"),l10n("ui.9aa18e507125"),l10n("ui.1cd385d7e042"),l10n("ui.feccdc2efacb"),...fields.map(f=>f[1])],...results.map(r=>[r.symbol,r.name,r.interval,r.source,...fields.map(f=>r.values[f[0]]??'')])].map(row=>row.map(escape).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='penny-screener.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

// ---- presets: built-in list, the user's screens and screens contributed by extensions (JSON formula)
void (async()=>{try{const r=await bridge.extensionsList();if(r.ok){extScreens=r.data.installed.filter(x=>x.ok).flatMap(x=>(x.extension.contributes.screens||[]).map(sc=>({name:x.summary.name+' · '+sc.name,when:sc.when})));presetUI?.refresh();}}catch{/* no extensions */}})();
presetUI=initScreenerPresets({getSaved:()=>saved,
 getExtras:()=>extScreens.map(x=>({group:l10n("ui.9038a343e5c8"),name:x.name,description:l10n("ui.6cc284aa1be2"),config:{screenName:x.name,formulaText:JSON.stringify(x.when,null,1),conditions:[]}})),
 applyPreset:p=>{if(busy)return;apply(overlay(p,{screenId:p.presetReadOnly?'':p.screenId||''}));invalidateResults();persist();},
 duplicate:p=>{if(busy)return;apply(overlay(p,{screenId:'',presetReadOnly:false,screenName:uniqueName(p.screenName||$('screenName').value)}));invalidateResults();$('saveScreen').click();}});

window.screener={scan,config,switchView,stackPreset,applyConfig:c=>{if(busy)return;apply(c,{keepView:false});invalidateResults();persist();},
 get view(){return ui;},get exclusions(){return exclusions;},get results(){return results;},get busy(){return busy;},get failures(){return failures;}};
// AI run_screener: fill the form (usually a JSON formula, no chips) and scan right away.
const applyPreset=async p=>{
 await window.ready;window.dispatchEvent(new CustomEvent('screener-preset-applied',{detail:p}));
 if(busy){cancelled=true;while(busy)await new Promise(r=>setTimeout(r,100));}
 apply(overlay(p,{screenId:'',presetReadOnly:false}));invalidateResults();persist();scan();
};
window.tossDesk.onScreenerApply?.(applyPreset);window.screenerEmbed={apply:applyPreset,embedded};initScreenerTags();initScreenerChat({config});

window.ready=(async()=>{
 await initLanguage();context=await call('screenerContext');const settings=await call('getSettings');settingsState=settings;
 context.provider=['toss','kis','kiwoom','ls','kb'].includes(context.provider)?context.provider:context.provider==='free'&&!(settings.hasClientId&&settings.hasClientSecret)?'free':'toss';/* no Toss keys: the keyless source, as the charts */setFeedSettings({...settings,mockMode:false,dataProvider:context.provider});
 // saved screens and the last screen: old shapes (two modes) are converted once and written back in the new shape
 let stored=[];try{stored=normalizeSavedScreens(JSON.parse(localStorage.getItem(savedKey)||'[]'));}catch{/* unreadable list: start empty, nothing is overwritten until the next save */}
 saved=stored.flatMap(s=>{try{return [{...migrateConfig(s),screenId:s.screenId,screenFolder:s.screenFolder,screenName:s.screenName}];}catch{return [];}});
 try{
  const {current,other}=migratePrefs(JSON.parse(localStorage.getItem(prefsKey)||'null'));
  if(other&&saved.length<200){const name=(other.screenName||l10n('scr.prevName'))+' ('+l10n('scr.prevWord')+' '+(other.ui==='builder'?l10n('scr.modeBuilder'):l10n('scr.modeSimple'))+')';if(!saved.some(s=>s.screenName===name))replaceSaved([...saved,{...other,screenName:name,screenId:crypto.randomUUID(),scope:other.scope||'watch',limit:other.limit||100}]);}
  apply(current||{conditions:[{field:'price',op:'>',value:3},{field:'ema20',op:'>',other:'ema50'}]},{keepView:false});
 }catch{apply({conditions:[]},{keepView:false});}
 presetUI?.refresh();screenLibraryUI?.paint();persist();$('status').textContent=l10n("ui.3dcc2b7fd659");
})().catch(e=>{$('status').textContent=e.message;throw e;});
