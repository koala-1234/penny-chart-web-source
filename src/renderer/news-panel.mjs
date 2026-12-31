import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// Right-panel news tab: one list from many public RSS sources, narrowed by a tag-style filter.
// The "Filter" button opens a dialog with rows of chips: country · sector · symbol · breaking · words to include · words to exclude · sources.
// Chips in one row are OR, rows are AND (한국 + 반도체 + 긴급만). The active conditions stay above the list as chips with ×.
// Kept in localStorage (filter, saved filters, sources), so the settings export carries them. Text comes from the ko/en keys only.
import {URGENT} from './news-merge.mjs';
import {COUNTRIES,SECTORS,classify,counts,isCountry,isSector,shortName,symbolMatcher} from './news-classify.mjs';
import {searchUniverse} from './universe.mjs';
const KEY='desktop.news.filter.v1',PRESETS='desktop.news.presets.v1',SOURCES_KEY='desktop.news.sources.v1';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const read=(k,fallback)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??fallback;}catch{return fallback;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const countryName=k=>k==='other'?l10n('newsView.other'):l10n('newsView.country.'+k),sectorName=k=>k==='other'?l10n('newsView.other'):l10n('newsView.sector.'+k);
const nameOf=symbol=>{try{return searchUniverse(symbol,20).find(i=>i.symbol===symbol)?.name||'';}catch{return '';}};
const isCrypto=s=>/^KRW-|USDT$|-USD$/.test(s);
const words=a=>Array.isArray(a)?[...new Set(a.map(w=>String(w).trim().slice(0,40)).filter(Boolean))].slice(0,20):[];
function clean(v){
 v=v&&typeof v==='object'?v:{};const s=v.symbols&&typeof v.symbols==='object'?v.symbols:{};
 const list=(Array.isArray(s.list)?s.list:[]).filter(i=>i&&typeof i.symbol==='string').map(i=>({symbol:i.symbol.slice(0,40),name:String(i.name||'').slice(0,80)})).slice(0,20);
 return {countries:[...new Set((v.countries||[]).filter(isCountry))],sectors:[...new Set((v.sectors||[]).filter(isSector))],symbols:{chart:!!s.chart,watch:!!s.watch,held:!!s.held,list},urgent:!!v.urgent,include:words(v.include),exclude:words(v.exclude)};
}
// 3.2.1 first draft kept a view tab (desktop.news.view.v1), 3.2.0 only a market: both become filter conditions once
function readFilter(){
 const saved=read(KEY,null);if(saved)return clean(saved);
 const v=read('desktop.news.view.v1',null),f=clean({});
 if(v){if(v.tab==='country'||v.tab==='sector'){f.countries=clean(v).countries;f.sectors=clean(v).sectors;}if(v.tab==='urgent')f.urgent=true;if(v.tab==='symbol'){if(v.pick?.symbol)f.symbols.list=clean({symbols:{list:[v.pick]}}).symbols.list;else f.symbols.chart=true;}}
 else{const old=localStorage.getItem('desktop.news.market');if(old==='KR'||old==='US')f.countries=[old];}
 try{localStorage.removeItem('desktop.news.view.v1');localStorage.removeItem('desktop.news.market');}catch{}
 write(KEY,f);return f;
}
export function initNewsPanel(){
 let filter=readFilter(),presets=(read(PRESETS,[])||[]).filter(p=>p&&typeof p.name==='string').map(p=>({name:p.name.slice(0,40),filter:clean(p.filter)})).slice(0,20);
 let sources=[],sourceOn=read(SOURCES_KEY,null),chartSymbol='',generation=0,base=[],baseAt=0,failed=0,stale=false;
 const root=document.querySelector('#newsTab'),status=document.querySelector('#newsStatus'),items=document.querySelector('#newsItems');
 const save=()=>write(KEY,filter);
 const enabled=()=>sources.filter(s=>sourceOn?sourceOn.includes(s.id):s.on);
 const sourcesDefault=()=>!sourceOn||sources.length&&sources.every(s=>s.on===sourceOn.includes(s.id));
 // ---- panel head: filter button + active chips (built here; index.html keeps the old empty holder) ----
 const holder=root.querySelector('.news-markets')||root.querySelector('.news-views');
 const active=el('div','news-active');active.setAttribute('aria-live','polite');holder.replaceWith(active);
 const filterButton=el('button','news-filter-button');filterButton.type='button';filterButton.title=l10n('newsFilter.buttonTip');
 filterButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/></svg>';filterButton.append(el('span',null,l10n('newsFilter.button')),el('b','news-filter-count'));
 const refreshButton=document.querySelector('#refreshNews');refreshButton.before(filterButton);filterButton.onclick=()=>openDialog();
 // ---- symbol targets ----
 const watchItems=()=>{const seen=new Set();return (window.desk?.getWatch?.()?.items||[]).filter(i=>i?.symbol&&!seen.has(i.symbol)&&seen.add(i.symbol)).map(i=>({symbol:i.symbol,name:i.name&&i.name!==i.symbol?i.name:nameOf(i.symbol)}));};
 const heldItems=()=>{try{return window.accountPanel?.heldSymbols?.()||[];}catch{return [];}};
 const chartTarget=()=>chartSymbol?{symbol:chartSymbol,name:nameOf(chartSymbol)}:null;
 function targets(){const s=filter.symbols,out=[];if(s.chart&&chartTarget())out.push(chartTarget());if(s.watch)out.push(...watchItems());if(s.held)out.push(...heldItems());out.push(...s.list);const seen=new Set();return out.filter(t=>!seen.has(t.symbol)&&seen.add(t.symbol));}
 const symbolActive=()=>{const s=filter.symbols;return s.chart||s.watch||s.held||s.list.length>0;};
 // Google News search only for the chart symbol and symbols added by hand (a watchlist of 50 would be 50 requests)
 const searched=new Map(),matchers=new Map();
 const searchTargets=()=>[...(filter.symbols.chart&&chartTarget()?[chartTarget()]:[]),...filter.symbols.list].slice(0,6);
 async function loadSearches(force=false){
  const todo=searchTargets().filter(t=>{const had=searched.get(t.symbol+'|'+t.name);return force||!had||Date.now()-had.at>300000;});if(!todo.length)return;
  await Promise.all(todo.map(async t=>{const kr=/^\d{6}$/.test(t.symbol),query=shortName(t.symbol,t.name)||t.symbol,lang=kr||/[가-힣]/.test(query)?'ko':'en';
   const r=await window.tossDesk.stockNews({market:'SYM',query,lang,force}).catch(()=>null);
   if(r?.ok)searched.set(t.symbol+'|'+t.name,{at:Date.now(),items:r.data.items.map(i=>classify({title:i.title,url:i.url,source:i.source,home:kr?'KR':isCrypto(t.symbol)?'none':'US',time:Date.parse(i.published)||0,urgent:URGENT.test(i.title)}))});}));
  paint();
 }
 const matcher=t=>{const k=t.symbol+'|'+t.name;if(!matchers.has(k))matchers.set(k,symbolMatcher(t.symbol,t.name));return matchers.get(k);};
 // ---- filtering: OR inside a row, AND across rows ----
 const lower=s=>String(s).toLowerCase();
 function shown(){
  const f=filter,ts=symbolActive()?targets():null,tests=ts?ts.map(matcher):null;
  let pool=base;
  if(ts){const seen=new Set(base.map(n=>n.key)),extra=[];for(const t of searchTargets())for(const n of searched.get(t.symbol+'|'+t.name)?.items||[]){const key=keyOf(n.title);if(!seen.has(key)){seen.add(key);extra.push({...n,key,fromSearch:true});}}pool=[...base,...extra];}
  const inc=f.include.map(lower),exc=f.exclude.map(lower);
  return pool.filter(n=>{
   if(f.countries.length&&!n.countries.some(c=>f.countries.includes(c)))return false;
   if(f.sectors.length&&!n.sectors.some(c=>f.sectors.includes(c)))return false;
   if(f.urgent&&!n.urgent)return false;
   const t=lower(n.title);if(inc.length&&!inc.some(w=>t.includes(w)))return false;if(exc.some(w=>t.includes(w)))return false;
   if(tests&&!n.fromSearch&&!tests.some(m=>m(n.title)))return false;
   return true;
  }).sort((a,b)=>b.time-a.time);
 }
 // ---- active chips above the list ----
 function activeChips(){
  const f=filter,out=[];
  const add=(label,off,cls='')=>out.push({label,off,cls});
  for(const c of f.countries)add(countryName(c),()=>{f.countries=f.countries.filter(x=>x!==c);},'country');
  for(const s of f.sectors)add(sectorName(s),()=>{f.sectors=f.sectors.filter(x=>x!==s);},'sector');
  if(f.symbols.chart)add(chartSymbol?l10n('newsFilter.sym.chart',{name:shortName(chartSymbol,nameOf(chartSymbol))}):l10n('newsFilter.sym.chartNone'),()=>{f.symbols.chart=false;},'symbol');
  if(f.symbols.watch)add(l10n('newsFilter.sym.watch'),()=>{f.symbols.watch=false;},'symbol');
  if(f.symbols.held)add(l10n('newsFilter.sym.held'),()=>{f.symbols.held=false;},'symbol');
  for(const s of f.symbols.list)add(shortName(s.symbol,s.name)||s.symbol,()=>{f.symbols.list=f.symbols.list.filter(x=>x.symbol!==s.symbol);},'symbol');
  if(f.urgent)add(l10n('newsFilter.urgentOnly'),()=>{f.urgent=false;},'urgent');
  for(const w of f.include)add(l10n('newsFilter.include',{word:w}),()=>{f.include=f.include.filter(x=>x!==w);},'word');
  for(const w of f.exclude)add(l10n('newsFilter.exclude',{word:w}),()=>{f.exclude=f.exclude.filter(x=>x!==w);},'word not');
  return out;
 }
 function paintActive(){
  const chips=activeChips();active.replaceChildren();
  filterButton.classList.toggle('on',chips.length>0);filterButton.querySelector('.news-filter-count').textContent=chips.length?String(chips.length):'';
  for(const c of chips){const b=el('button','news-active-chip '+c.cls);b.type='button';b.title=l10n('newsFilter.remove',{label:c.label});b.setAttribute('aria-label',b.title);b.append(el('span',null,c.label),el('i',null,'×'));b.onclick=()=>{c.off();save();paint();};active.append(b);}
  if(sources.length&&!sourcesDefault()){const b=el('button','news-active-chip source');b.type='button';const label=l10n('newsFilter.srcCount',{on:enabled().length,all:sources.length});b.title=l10n('newsFilter.remove',{label});b.append(el('span',null,label),el('i',null,'×'));b.onclick=()=>{sourceOn=null;try{localStorage.removeItem(SOURCES_KEY);}catch{}void refresh();};active.append(b);}
  if(!active.children.length)active.append(el('span','news-active-none',l10n('newsFilter.noneActive')));
  if(presets.length){const sel=el('select','news-preset-pick');sel.setAttribute('aria-label',l10n('newsFilter.presetPick'));sel.append(new Option(l10n('newsFilter.presetPick'),''));for(const [i,p] of presets.entries())sel.append(new Option(p.name,String(i)));sel.onchange=()=>{const p=presets[+sel.value];if(p){filter=clean(structuredClone(p.filter));save();paint();void loadSearches();}};active.append(sel);}
 }
 // ---- list ----
 const ago=t=>{if(!t)return '';const m=Math.round((Date.now()-t)/60000);if(m<1)return l10n("menus.aec5ef394a22");if(m<60)return m+l10n("menus.e08617f2861c");const h=Math.round(m/60);if(h<24)return h+l10n("menus.92ea78bd9efd");return Math.round(h/24)+l10n("menus.a3aff1dfc0bd");};
 function row(n){
  const article=el('article',n.urgent?'urgent':''),a=el('button','news-link',n.title),meta=el('small','news-meta');
  a.type='button';a.title=l10n("menus.b567b4cd8fd4")+n.source;a.onclick=()=>{if(n.url)void window.tossDesk.stockNewsOpen(n.url);};
  if(n.urgent)meta.append(el('b','news-tag urgent',l10n("ui.1838bf1eb03c")));
  for(const c of n.countries.filter(c=>c!=='other').slice(0,2))meta.append(el('b','news-tag country',countryName(c)));
  for(const s of n.sectors.filter(s=>s!=='other').slice(0,2))meta.append(el('b','news-tag sector',sectorName(s)));
  meta.append(el('span','news-src',[n.source,ago(n.time)].filter(Boolean).join(' · ')));
  if(n.time)meta.title=new Date(n.time).toLocaleString(uiLocale());
  article.append(a,meta);return article;
 }
 let lastShown=[];
 function paint(){
  paintActive();lastShown=shown();
  items.replaceChildren(...lastShown.slice(0,200).map(row));
  if(!lastShown.length&&baseAt)items.append(el('p','news-empty',l10n('newsView.empty')));
  if(baseAt)status.textContent=(stale?l10n("menus.1acace3066e6"):'')+l10n('newsView.count',{count:lastShown.length})+' · '+new Date(baseAt).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})+(failed?' · '+l10n('newsFilter.failed',{count:failed}):'');
  if(dialog?.open)paintDialog();
 }
 // ---- data ----
 const keyOf=t=>String(t).toLowerCase().replace(/^financialjuice:\s*/,'').replace(/[^0-9a-z가-힣]+/g,'');
 async function loadSources(){if(sources.length)return;const r=await window.tossDesk.stockNews({list:true}).catch(()=>null);if(r?.ok)sources=r.data.sources||[];}
 async function refresh(force=false){
  const gen=++generation;if(!base.length)status.textContent=l10n("ui.cb5dd8798fe3");
  await loadSources();if(gen!==generation)return;
  const list=enabled(),got=await Promise.all(list.map(s=>window.tossDesk.stockNews({source:s.id,force}).then(r=>r.ok?{s,d:r.data}:{s,err:r.error?.message},()=>({s,err:'ipc'}))));
  if(gen!==generation)return;
  const seen=new Set(),out=[];failed=0;stale=false;
  for(const g of got){if(!g.d){failed++;continue;}if(g.d.stale)stale=true;
   for(const i of g.d.items){const key=keyOf(i.title);if(!key||seen.has(key))continue;seen.add(key);
    out.push(classify({title:String(i.title).replace(/^FinancialJuice:\s*/i,''),url:i.url,source:i.source||g.d.source,sourceId:g.s.id,home:g.s.home||'none',time:Date.parse(i.published)||0,urgent:g.s.urgent||URGENT.test(i.title),key}));}}
  base=out;baseAt=Date.now();
  if(!list.length){items.replaceChildren();status.textContent=l10n('newsFilter.srcCount',{on:0,all:sources.length});paintActive();return;}
  if(!out.length&&failed){status.textContent=l10n("menus.b3005d6f185c");items.replaceChildren();paintActive();return;}
  paint();if(symbolActive())void loadSearches(force);
 }
 // ---- filter dialog ----
 let dialog=null,body=null,shownLine=null;
 function openDialog(){
  if(!dialog){
   dialog=el('dialog','news-filter-dialog');dialog.setAttribute('aria-label',l10n('newsFilter.title'));
   const head=el('header');const close=el('button','news-filter-x','×');close.type='button';close.title=l10n('newsFilter.close');close.setAttribute('aria-label',close.title);close.onclick=()=>dialog.close();
   head.append(el('h3',null,l10n('newsFilter.title')),el('p',null,l10n('newsFilter.rule')),close);
   body=el('div','news-filter-body');
   const foot=el('footer');shownLine=el('span','news-filter-shown');const clear=el('button',null,l10n('newsFilter.clear'));clear.type='button';clear.onclick=()=>{filter=clean({});save();paint();};
   const done=el('button','primary',l10n('newsFilter.close'));done.type='button';done.onclick=()=>dialog.close();
   foot.append(shownLine,clear,done);dialog.append(head,body,foot);document.body.append(dialog);
   dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();}); // click on the backdrop
  }
  paintDialog();dialog.showModal();
  void loadSources().then(()=>paintDialog());
 }
 function chip(label,on,click,{count,cls='',title}={}){const b=el('button','news-chip'+(on?' on':'')+(cls?' '+cls:''));b.type='button';b.setAttribute('aria-pressed',String(on));b.append(el('span',null,label));if(count!==undefined)b.append(el('small',null,String(count)));if(title)b.title=title;b.onclick=click;return b;}
 const change=()=>{save();paint();};
 function groupRow(label,...children){const r=el('div','news-filter-row'),cell=el('div','news-filter-chips');r.append(el('span','news-filter-label',label),cell);cell.append(...children.flat());body.append(r);return cell;}
 function wordInput(list,placeholder){const i=el('input','news-filter-input');i.type='text';i.placeholder=placeholder;i.setAttribute('aria-label',placeholder);i.maxLength=40;i.onkeydown=e=>{if(e.key!=='Enter')return;const w=i.value.trim();if(!w)return;if(!list().some(x=>lower(x)===lower(w)))list().push(w);i.value='';change();body.querySelector('.news-filter-input[data-k="'+i.dataset.k+'"]')?.focus();};return i;}
 function toggleIn(arr,k){const i=arr.indexOf(k);if(i>=0)arr.splice(i,1);else arr.push(k);change();}
 function paintDialog(){
  if(!body)return;const focus=document.activeElement?.dataset?.k;body.replaceChildren();const f=filter;
  const cc=counts(base,'countries'),sc=counts(base,'sectors');
  groupRow(l10n('newsFilter.group.country'),[...COUNTRIES.map(c=>c[0]),'other'].filter(k=>cc.get(k)||f.countries.includes(k)).map(k=>chip(countryName(k),f.countries.includes(k),()=>toggleIn(f.countries,k),{count:cc.get(k)||0,cls:k==='other'?'other':''})));
  groupRow(l10n('newsFilter.group.sector'),[...SECTORS.map(c=>c[0]),'other'].filter(k=>sc.get(k)||f.sectors.includes(k)).map(k=>chip(sectorName(k),f.sectors.includes(k),()=>toggleIn(f.sectors,k),{count:sc.get(k)||0,cls:k==='other'?'other':''})));
  const held=heldItems(),watch=watchItems(),sym=groupRow(l10n('newsFilter.group.symbol'),
   chip(chartSymbol?l10n('newsFilter.sym.chart',{name:shortName(chartSymbol,nameOf(chartSymbol))}):l10n('newsFilter.sym.chartNone'),f.symbols.chart,()=>{f.symbols.chart=!f.symbols.chart;change();void loadSearches();}),
   chip(l10n('newsFilter.sym.watch'),f.symbols.watch,()=>{f.symbols.watch=!f.symbols.watch;change();},{count:watch.length}),
   chip(l10n('newsFilter.sym.held'),f.symbols.held,()=>{f.symbols.held=!f.symbols.held;change();},{count:held.length,title:held.length?undefined:l10n('newsFilter.sym.heldNone'),cls:held.length?'':'dim'}),
   f.symbols.list.map(s=>chip(shortName(s.symbol,s.name)||s.symbol,true,()=>{f.symbols.list=f.symbols.list.filter(x=>x.symbol!==s.symbol);change();},{title:s.symbol,cls:'removable'})));
  const si=el('input','news-filter-input');si.type='search';si.dataset.k='sym';si.placeholder=l10n('newsFilter.symSearch');si.setAttribute('aria-label',si.placeholder);
  si.onkeydown=e=>{if(e.key!=='Enter')return;const q=si.value.trim();if(!q)return;const hit=searchUniverse(q,5)[0];if(!hit){si.value='';si.placeholder=l10n('newsView.notFound',{q});return;}if(!f.symbols.list.some(x=>x.symbol===hit.symbol))f.symbols.list.push({symbol:hit.symbol,name:hit.name||''});change();void loadSearches();body.querySelector('[data-k="sym"]')?.focus();};
  sym.append(si);
  groupRow(l10n('newsFilter.group.urgent'),chip(l10n('newsFilter.urgentOnly'),f.urgent,()=>{f.urgent=!f.urgent;change();},{count:base.filter(n=>n.urgent).length,cls:'urgent'}));
  const inc=groupRow(l10n('newsFilter.group.include'),f.include.map(w=>chip(w,true,()=>{f.include=f.include.filter(x=>x!==w);change();},{cls:'removable'})));const ii=wordInput(()=>f.include,l10n('newsFilter.wordInput'));ii.dataset.k='inc';inc.append(ii);
  const exc=groupRow(l10n('newsFilter.group.exclude'),f.exclude.map(w=>chip(w,true,()=>{f.exclude=f.exclude.filter(x=>x!==w);change();},{cls:'removable not'})));const ei=wordInput(()=>f.exclude,l10n('newsFilter.wordInput'));ei.dataset.k='exc';exc.append(ei);
  // sources: what is downloaded at all (not an AND row); counts are the headlines each one gave
  const per=new Map();for(const n of base)per.set(n.sourceId,(per.get(n.sourceId)||0)+1);
  const srcChip=s=>{const on=enabled().includes(s);return chip(s.name,on,()=>{const ids=enabled().map(x=>x.id);sourceOn=on?ids.filter(i=>i!==s.id):[...ids,s.id];write(SOURCES_KEY,sourceOn);void refresh();},{count:on?per.get(s.id)||0:undefined,cls:'source'});};
  const src=el('div','news-filter-sources');
  for(const [label,list] of [[l10n('newsFilter.src.kr'),sources.filter(s=>s.home==='KR')],[l10n('newsFilter.src.world'),sources.filter(s=>s.home!=='KR')]]){const line=el('div','news-filter-subrow');line.append(el('em',null,label),...list.map(srcChip));src.append(line);}
  const tools=el('div','news-filter-subrow');const allOn=el('button','news-filter-small',l10n('newsFilter.src.allOn'));allOn.type='button';allOn.onclick=()=>{sourceOn=sources.map(s=>s.id);write(SOURCES_KEY,sourceOn);void refresh();};
  const defaults=el('button','news-filter-small',l10n('newsFilter.src.defaults'));defaults.type='button';defaults.onclick=()=>{sourceOn=null;try{localStorage.removeItem(SOURCES_KEY);}catch{}void refresh();};tools.append(allOn,defaults);src.append(tools);
  groupRow(l10n('newsFilter.group.sources'),src);
  // saved filters (small): click to apply, × to delete, name + save
  const pr=groupRow(l10n('newsFilter.group.presets'),presets.length?presets.map((p,i)=>{const b=chip(p.name,false,()=>{filter=clean(structuredClone(p.filter));change();void loadSearches();},{cls:'preset'});const x=el('i','news-preset-x','×');x.title=l10n('newsFilter.remove',{label:p.name});x.onclick=e=>{e.stopPropagation();presets.splice(i,1);write(PRESETS,presets);paint();paintDialog();};b.append(x);return b;}):[el('span','news-filter-none',l10n('newsFilter.presetNone'))]);
  const pn=el('input','news-filter-input');pn.type='text';pn.dataset.k='preset';pn.maxLength=40;pn.placeholder=l10n('newsFilter.presetName');pn.setAttribute('aria-label',pn.placeholder);
  const ps=el('button','news-filter-small',l10n('newsFilter.presetSave'));ps.type='button';
  const savePreset=()=>{const name=pn.value.trim();if(!name)return pn.focus();const at=presets.findIndex(p=>p.name===name),p={name,filter:structuredClone(filter)};if(at>=0)presets[at]=p;else presets.push(p);presets=presets.slice(-20);write(PRESETS,presets);paint();paintDialog();};
  ps.onclick=savePreset;pn.onkeydown=e=>{if(e.key==='Enter')savePreset();};pr.append(pn,ps);
  shownLine.textContent=l10n('newsFilter.shown',{count:lastShown.length});
  if(focus)body.querySelector('[data-k="'+focus+'"]')?.focus();
 }
 refreshButton.onclick=()=>refresh(true);
 paintActive();
 // a layout restored with the news tab already open never "activates" it: load once when the panel first gets a size
 const firstShow=new ResizeObserver(()=>{if(generation){firstShow.disconnect();return;}if(root.offsetWidth&&!root.hidden){firstShow.disconnect();void refresh();}});firstShow.observe(root);
 setInterval(()=>{if(!root.hidden&&!window.backgroundRendering?.sleeping)void refresh();},300000);
 return {refresh,setChartSymbol(symbol){if(!symbol||symbol===chartSymbol)return;chartSymbol=symbol;if(filter.symbols.chart){paint();if(!root.hidden)void loadSearches();}}};
}
