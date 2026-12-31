import {t as l10n} from "./i18n.mjs";
import {MORE_TEXT} from "./bundle-more.mjs";
// Settings bundle ("penny-bundle/1"): what can be exported / imported, and how "추가" (merge) differs from "덮어쓰기" (replace).
// Pure functions only (no DOM, no storage) so they can be tested in Node. API keys, tokens and passwords are NEVER part of a bundle
// (they only travel through the Android pairing, which is a separate feature).
export const FORMAT='penny-bundle/1';
export const CATEGORIES=[
 ['environment',l10n("ui.c672a0a9635d"),l10n("ui.4e37becab901")],
 ['watchlist',l10n("ui.a447fc3a41fb"),l10n("ui.0ed1784921a8")],
 ['shortcuts',l10n("ui.ba856e2ad309"),l10n("ui.19bf72746636")],
 ['layouts',l10n("ui.d4df7df97b71"),l10n("ui.31b5b95cba52")],
 ['subtabs',l10n("ui.af24186cc3e8"),l10n("ui.801022717953")],
 ['indicators',l10n("ui.0b5a2cf5c56d"),l10n("ui.fe2db766c04e")],
 ['strategies',l10n("ui.913a74b9874c"),l10n("ui.fa231c80d301")],
 ['more',MORE_TEXT.label,MORE_TEXT.detail]
];
export const SETTINGS_IDS=CATEGORIES.map(([id])=>id);
// Read older bundles, but only apply the settings sections still supported.
export function settingsOnly(bundle){return {...bundle,sections:Object.fromEntries(SETTINGS_IDS.filter(id=>Object.hasOwn(bundle.sections||{},id)).map(id=>[id,bundle.sections[id]]))};}
export const MODES={replace:l10n("ui.07043d8d72b9"),merge:l10n("ui.0047352dc9b5")};
const SECRET=/(secret|token|password|passwd|apikey|api_key|clientid|client_id|credential)/i;
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const clone=v=>JSON.parse(JSON.stringify(v));
// every key anywhere in a bundle must be free of secret-looking names; used before saving and after loading
export function hasSecretKeys(value,depth=0){
 if(depth>12||value===null||typeof value!=='object')return false;
 if(Array.isArray(value))return value.some(v=>hasSecretKeys(v,depth+1));
 return Object.keys(value).some(k=>SECRET.test(k)||hasSecretKeys(value[k],depth+1));
}
export function describeBundle(b){
 const s=b?.sections||{},out=[];if(s.financial)out.push({id:'financial',label:l10n("ui.b0382dc98221"),detail:(s.financial.files||[]).length+l10n("ui.db9e6ce0f752")+((s.financial.bytes||0)/1048576).toFixed(1)+' MB'});if(s.dataSources)out.push({id:'dataSources',label:l10n("ui.647d755aaa4d"),detail:l10n("ui.c32f31bc9deb")});
 if(s.environment)out.push({id:'environment',label:l10n("ui.c672a0a9635d"),detail:l10n("ui.4e37becab901")});
 if(s.watchlist)out.push({id:'watchlist',label:l10n("ui.a447fc3a41fb"),detail:(s.watchlist.items||[]).length+l10n("ui.df09d99bf794")});
 if(s.ai)out.push({id:'ai',label:'AI',detail:l10n("ui.a1610fd11a55")+(s.ai.presets||[]).length+l10n("ui.11600c9ada77")});
 if(s.shortcuts)out.push({id:'shortcuts',label:l10n("ui.ba856e2ad309"),detail:Object.values(s.shortcuts.bindings||{}).filter(k=>k.length).length+l10n("ui.03193a9bf171")});
 if(s.layouts)out.push({id:'layouts',label:l10n("ui.d4df7df97b71"),detail:l10n("ui.2d5c63859c25")+(s.layouts.named||[]).length+l10n("ui.11600c9ada77")+(s.layouts.chrome?l10n("ui.e6940b4049d5"):'')+(s.layouts.panels?l10n("ui.cb21ee153a0a"):'')});
 if(s.subtabs)out.push({id:'subtabs',label:l10n("ui.af24186cc3e8"),detail:l10n("ui.ec6c28268bb4")+(s.subtabs.customTabs||[]).length+l10n("ui.eee8197f0390")+(s.subtabs.extensions||[]).length+l10n("ui.11600c9ada77")});
 if(s.indicators)out.push({id:'indicators',label:l10n("ui.0b5a2cf5c56d"),detail:l10n("menus.1e3e49832005")+((s.indicators.template?.indicators)||[]).length+l10n("ui.11600c9ada77")});
 if(s.strategies){const t=s.strategies;out.push({id:'strategies',label:l10n("ui.913a74b9874c"),detail:[t.screener?l10n("ui.72ab4ac78df1")+(t.screener.saved||[]).length+l10n("ui.11600c9ada77"):'',t.setup?l10n("ui.8e77d267f5bf")+((t.setup.extras||[]).length?l10n("ui.bbfcb8005b71")+t.setup.extras.length+l10n("ui.3c593db6dee0"):''):'',t.aiPresets?l10n("ui.63e4292c6836")+t.aiPresets.length+l10n("ui.11600c9ada77"):''].filter(Boolean).join(' · ')||l10n("ui.ed3cbe3283a2")});}
 if(s.more)out.push({id:'more',label:MORE_TEXT.label,detail:Object.keys(s.more.storage||{}).length+' · '+Object.keys(s.more.files||{}).length+' · '+(s.more.pine||[]).length});
 return out;
}
export function validateBundle(b){
 if(!isObj(b)||b.format!==FORMAT)return {ok:false,reason:l10n("ui.3901f3c470b8")};
 if(!isObj(b.sections)||!Object.keys(b.sections).length)return {ok:false,reason:l10n("ui.ac9eb22bc595")};
 if(Object.keys(b.sections).some(k=>!SETTINGS_IDS.includes(k)&&!['financial','dataSources','ai'].includes(k)))return {ok:false,reason:l10n("ui.6b04d623ba4a")};
 if(b.sections.dataSources&&(!isObj(b.sections.dataSources)||!['auto','sec','fmp'].includes(b.sections.dataSources.preferred)))return {ok:false,reason:l10n("ui.c451a135b41b")};
 if(b.sections.watchlist&&!Array.isArray(b.sections.watchlist.items))return {ok:false,reason:l10n("ui.d4c5ec64b1d3")};
 if(b.sections.indicators?.scripts&&!Array.isArray(b.sections.indicators.scripts))return {ok:false,reason:l10n("ui.68515366612b")};
 if(b.sections.more&&(!isObj(b.sections.more)||!isObj(b.sections.more.storage||{})||!isObj(b.sections.more.files||{})||Object.values(b.sections.more.storage||{}).some(v=>typeof v!=='string')))return {ok:false,reason:l10n("ui.3901f3c470b8")};
 if(hasSecretKeys(b))return {ok:false,reason:l10n("ui.23c555877441")};
 if(JSON.stringify(b).length>(b.sections.financial?64:b.sections.more?40:6)*1024*1024)return {ok:false,reason:l10n("ui.a4c87ff01523")};
 return {ok:true};
}
// unique name: "이름" -> "이름 (가져옴)" -> "이름 (가져옴 2)" ...
export function uniqueName(name,taken){const base=String(name).slice(0,52);if(!taken.has(base))return base;let n=1,c;do{c=base+l10n("ui.0c18bf9f4b5e")+(n>1?' '+n:'')+')';n++;}while(taken.has(c));return c;}
// ---- shortcuts: replace = the bundle's bindings; merge = only fill functions that have no key yet, and only with keys nobody uses ----
export function mergeShortcuts(current,incoming){
 const out=clone(current||{}),used=new Set(Object.values(out).flat()),added=[],skipped=[];
 for(const [id,keys] of Object.entries(incoming||{})){
  if(!Array.isArray(keys)||!keys.length)continue;
  if(Array.isArray(out[id])&&out[id].length){skipped.push(id);continue;}
  if(!(id in out)){skipped.push(id);continue;}
  const free=keys.filter(k=>!used.has(k));if(!free.length){skipped.push(id);continue;}
  out[id]=free.slice(0,2);free.slice(0,2).forEach(k=>used.add(k));added.push(id);
 }
 return {value:out,added,skipped};
}
// ---- named lists (layouts, saved screener conditions): merge adds by name, never overwrites; duplicates are renamed ----
export function mergeNamed(current,incoming,{max=30}={}){
 const taken=new Set((current||[]).map(x=>x.name)),add=[];
 for(const item of incoming||[]){if((current||[]).length+add.length>=max)break;const name=uniqueName(item.name,taken);taken.add(name);add.push({...clone(item),name});}
 return {add,dropped:Math.max(0,(incoming||[]).length-add.length)};
}
// ---- sub tabs: merge adds tabs whose id you do not have (a duplicate title is renamed); at most 12 custom tabs exist ----
export function mergeSubtabs(current,incoming,{max=12}={}){
 const have=new Set((current||[]).map(t=>t.id)),titles=new Set((current||[]).map(t=>t.title)),add=[];
 for(const t of incoming||[]){if((current||[]).length+add.length>=max)break;if(have.has(t.id))continue;const title=uniqueName(t.title,titles).slice(0,20);titles.add(title);have.add(t.id);add.push({...clone(t),title});}
 return {add,dropped:Math.max(0,(incoming||[]).filter(t=>!(current||[]).some(c=>c.id===t.id)).length-add.length)};
}
// ---- indicator template: merge keeps your indicators and appends the ones you do not have (same indicator + same settings = same) ----
const indKey=i=>(i.indicatorId||i.id||'')+'|'+JSON.stringify(i.settings||i.params||{});
export function mergeIndicatorTemplate(current,incoming){
 if(!current||!Array.isArray(current.indicators))return {value:clone(incoming),added:(incoming?.indicators||[]).length};
 const have=new Set(current.indicators.map(indKey)),extra=(incoming?.indicators||[]).filter(i=>!have.has(indKey(i)));
 return {value:{...clone(current),indicators:[...clone(current.indicators),...clone(extra)]},added:extra.length};
}
// ---- 자리 판정 settings: merge keeps your weights / thresholds / grades and only appends custom items you do not have (by name) ----
export function mergeSetupConfig(current,incoming,newId){
 const out=clone(current),have=new Set((out.extras||[]).map(x=>x.name));let added=0;
 for(const x of incoming?.extras||[]){if(have.has(x.name)||(out.extras||[]).length>=8)continue;let id=x.id;while((out.extras||[]).some(e=>e.id===id))id=newId();out.extras=[...(out.extras||[]),{...clone(x),id}];have.add(x.name);added++;}
 return {value:out,added};
}
