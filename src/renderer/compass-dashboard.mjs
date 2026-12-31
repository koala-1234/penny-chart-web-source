import {summarizeCompass,dailyMove} from './compass-summary.mjs';
import {createHeatmap} from './compass-heatmap.mjs';
const call=(...args)=>import('./toss-feed.mjs').then(module=>module.call(...args));
import {t,language} from './i18n.mjs';
import {sp500Info,SECTOR_NAMES,SP500_AS_OF} from './sp500-sectors.mjs';
import {sp500Industry,industryKo} from './gics-industries.mjs';
// 3.3.23 (user): sector label 정보기술 (Information Technology) in Korean, English only in English
const isKo=()=>String(language||'ko').startsWith('ko');
const sectorLabel=c=>SECTOR_NAMES[c]?(isKo()?SECTOR_NAMES[c][0]+' ('+SECTOR_NAMES[c][1]+')':SECTOR_NAMES[c][1]):c;
const HEAT_GROUP='desktop.compass.heatGroup.v1';
const sectorName=c=>SECTOR_NAMES[c]?.[String(language||'ko').startsWith('ko')?0:1]||c;
const KEY='desktop.compass.dashboard.v1';
export function dashboardStyles(){if(document.querySelector('#compassDashboardStyle'))return;const link=document.createElement('link');link.id='compassDashboardStyle';link.rel='stylesheet';link.href=new URL('./compass-dashboard.css',import.meta.url).href;document.head.append(link);}
// 3.3.4 (user): the heatmap is prepared ahead too. The saved copy keeps each stock's last two bars up to the verdict date,
// which is all the heatmap and the summary need; the background preparation stores it after every pass.
const hasStocks=v=>Object.values(v?.data?.stocks||{}).some(a=>Array.isArray(a)&&a.length>1);
const compact=v=>{const cut=a=>(a||[]).filter(p=>!v.result?.asOf||p.date<=v.result.asOf).slice(-2);return {...v,data:{...v.data,stocks:Object.fromEntries(Object.entries(v.data?.stocks||{}).map(([s,a])=>[s,cut(a)])),indices:Object.fromEntries(Object.entries(v.data?.indices||{}).map(([s,a])=>[s,cut(a)]))}};};
export function storeCompassDashboard(values,storage=globalThis.localStorage){const keep=values.filter(hasStocks);if(!keep.length)return false;try{let old=[];try{old=JSON.parse(storage.getItem(KEY))?.values||[];}catch{}const ids=new Set(keep.map(v=>v.data?.universe?.id||'sp500'));storage.setItem(KEY,JSON.stringify({values:[...old.filter(v=>!ids.has(v.data?.universe?.id||'sp500')),...keep.map(compact)],savedAt:Date.now()}));return true;}catch{return false;}}
export function heatmapRows(data={},asOf,metadata={}){
 // 3.3.4: a symbol whose last bar is older than the verdict day (delisted, merged, not updated) is left out instead of showing an old move
 const rows=(data.symbols||[]).flatMap(symbol=>{const v=dailyMove(data.stocks?.[symbol],asOf);if(!v||asOf&&v.date<asOf)return [];const m=metadata[symbol]||{},ref=sp500Info(symbol),cap=Number.isFinite(m.marketCap)&&m.marketCap>0?m.marketCap:Number.isFinite(m.shares)&&m.shares>0?m.shares*v.close:null;const industry=sp500Industry(symbol);return [{symbol,name:m.name||symbol,sector:ref?sectorName(ref.sector):m.sector||t('compass.dash.unclassified'),sectorCode:ref?.sector||null,sectorLabel:ref?sectorLabel(ref.sector):null,industry,industryLabel:industry?(isKo()?industryKo(industry):industry):null,cap,ref:ref?.weight,...v}];});
 // 3.2.87: the bundled S&P 500 index weights size the boxes when every symbol has one (one consistent source); saved caps otherwise
 // a few symbols outside the bundled list (index changes) get the smallest bundled weight instead of dropping the whole map to equal sizes
 const known=rows.filter(p=>p.ref>0),floor=known.length?Math.min(...known.map(p=>p.ref)):0;if(known.length>=rows.length*0.9)for(const p of rows)if(!(p.ref>0))p.ref=floor;
 const indexed=rows.length>0&&rows.every(p=>p.ref>0),weighted=indexed||rows.length>0&&rows.every(p=>Number.isFinite(p.cap)&&p.cap>0);return {weighted,indexed,rows:rows.map(p=>({...p,weight:indexed?p.ref:weighted?p.cap:1}))};
}
// 3.2.93 (user): summary = verdict + key numbers (tone colours) + what to watch; the explanation paragraphs fold under "자세히".
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
let detailOpen=false;
export function overviewNodes(v){
 const o=v.overview||{},out=[];
 if(o.state){const head=make('div','cmp-verdict');head.append(make('span','cmp-state',o.state));if(o.reason)head.append(make('span','cmp-reason',o.reason));out.push(head);}
 if(o.tiles?.length){const grid=make('div','cmp-tiles');for(const t of o.tiles){const c=make('div','cmp-tile '+(t.tone||'mixed'));c.append(make('span','cmp-tl',t.label),make('span','cmp-tv',t.value));if(t.hint)c.append(make('span','cmp-th',t.hint));grid.append(c);}out.push(grid);}
 if(o.watch?.length){const w=make('div','cmp-watch');w.append(make('b','',t('cmpD.watch')));const ul=make('ul');for(const x of o.watch)ul.append(make('li','',x));w.append(ul);out.push(w);}
 if(v.sections?.length){const d=make('details','cmp-detail');d.open=detailOpen;d.ontoggle=()=>{detailOpen=d.open;};d.append(make('summary','',t('cmpD.more')));for(const {head,text} of v.sections){const p=make('p'),h=make('b','',head);p.append(h,document.createTextNode(text));d.append(p);}out.push(d);}
 if(v.foot)out.push(make('small','cmp-summary-foot',v.foot));
 return out;
}
export function createCompassDashboard(host,{full=false}={}){
 dashboardStyles();host.classList.add('cmp-dashboard');const summary=document.createElement('section'),title=document.createElement('strong'),lines=document.createElement('div'),map=document.createElement('section'),head=document.createElement('div'),select=document.createElement('select'),caption=document.createElement('small'),plot=document.createElement('div');summary.className='cmp-summary';title.textContent=t('compass.dash.summary');summary.append(title,lines);head.className='cmp-map-head';const mapTitle=document.createElement('strong');mapTitle.textContent=t('compass.dash.heatmap');select.setAttribute('aria-label',t('compass.dash.market'));// 3.3.23 (user): the Compass window drops the 시장 히트맵 title and shows the grouping switch instead
 const groupBox=document.createElement('div');groupBox.className='cmp-group-toggle';groupBox.setAttribute('role','group');groupBox.setAttribute('aria-label',t('cmpD.groupLabel'));let grouping='industry';try{grouping=localStorage.getItem(HEAT_GROUP)||'industry';}catch{}
 const groupButtons=[['sector',t('cmpD.groupSector')],['industry',t('cmpD.groupIndustry')]].map(([id,label])=>{const b=document.createElement('button');b.type='button';b.dataset.group=id;b.textContent=label;b.onclick=()=>{grouping=id;try{localStorage.setItem(HEAT_GROUP,id);}catch{}for(const x of groupButtons)x.setAttribute('aria-pressed',String(x.dataset.group===grouping));heat?.setIndustries(grouping==='industry');};b.setAttribute('aria-pressed',String(id===grouping));return b;});groupBox.append(...groupButtons);
 if(full)head.append(groupBox,select);else head.append(mapTitle,select);map.className='cmp-map';plot.className='cmp-map-plot';map.append(head,plot,caption);host.append(summary,map);if(!full)map.hidden=true;
 const heat=createHeatmap(plot,{industries:full&&grouping==='industry',onSelect:p=>void call('panelOpenSymbol',{symbol:p.symbol,name:p.name}).catch(()=>{})});const logoAsked=new Set();let snapshots=new Map(),metadata={},last=null,metadataKey='',metadataAt=0,metadataPending=false;
 if(!full){const open=document.createElement('button');open.textContent=t('compass.dash.open');open.onclick=()=>void (window.openCompassTab||window.tossDesk.openCompass)();const heatmap=document.createElement('button');heatmap.textContent=t('compass.dash.heatmap');heatmap.onclick=()=>void (window.openCompassTab||window.tossDesk.openCompass)({page:'heatmap'});host.append(open,heatmap);}
 function paint(value){if(!value)return;last=value;const {result,data,freshness}=value,summaryValue=summarizeCompass({result,data,freshness,locale:language});summary.dataset.tone=summaryValue.tone;lines.replaceChildren(...overviewNodes(summaryValue));const hm=heatmapRows(data,result?.asOf,metadata);heat.update(hm.rows);if(full){const want=hm.rows.map(p=>p.symbol).filter(s=>!logoAsked.has(s));if(want.length){for(const s of want)logoAsked.add(s);void call('compassLogos',{symbols:want}).then(m=>heat.setLogos(m)).catch(()=>{});}}caption.textContent=(data?.universe?.name||data?.universe?.id||'S&P500')+' / '+(hm.rows.length?hm.rows.length+' / ':'')+(hm.indexed?t('cmpD.sp500Cap',{d:SP500_AS_OF}):t(hm.weighted?'compass.dash.cap':'compass.dash.equal'))+' / '+t('compass.dash.daily',{d:result?.asOf||hm.rows[0]?.date||''})+(hm.rows.length?'':' / '+t('compass.dash.empty'));}
 select.onchange=()=>paint(snapshots.get(select.value));
 function update(value,{publish=false}={}){const key=value.data?.universe?.id||'sp500',prev=snapshots.get(key);if(!hasStocks(value)&&hasStocks(prev))value={...value,data:prev.data};snapshots.set(key,value);let option=[...select.options].find(o=>o.value===key);if(!option){option=new Option(value.data?.universe?.name||key,key);select.add(option);}select.value=key;select.hidden=snapshots.size<2;paint(value);if(publish&&hasStocks(value))storeCompassDashboard([...snapshots.values()]);
 const symbols=value.data?.symbols||[],signature=symbols.join('|');if(!metadataPending&&(signature!==metadataKey||Date.now()-metadataAt>300000)){metadataPending=true;metadataKey=signature;metadataAt=Date.now();void call('compassMetadata',{symbols}).then(m=>{metadata={...metadata,...m};paint(last);}).catch(()=>{}).finally(()=>{metadataPending=false;});}}
 function restore(){try{const saved=JSON.parse(localStorage.getItem(KEY));for(const v of saved?.values||[])update({...v,freshness:{...v.freshness,saved:true}});}catch{}}
 const storage=e=>{if(e.key===KEY)restore();};if(!full){restore();addEventListener('storage',storage);}return {summary,map,update,restore,hasData:()=>!!last,destroy:()=>{heat.destroy();removeEventListener('storage',storage);}};
}
