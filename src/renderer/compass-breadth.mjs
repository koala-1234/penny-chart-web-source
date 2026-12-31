// 3.3.23 (user): 나침반 "마켓 브레드스" tab, after the StageAnalysis.net breadth tools.
// Everything is computed from the daily bars the compass already read for the chosen pack (compass:market event):
//  - sub-industry bell curve: % of each GICS sub-industry's stocks above the 150-day (30-week) SMA, stacked in 5% columns
//  - sector breadth: the same % per GICS sector, strongest first (bars + table)
//  - market line: % of the whole pack above the 50-, 150- and 200-day SMA over the last sessions
// Sub-industries come from the bundled S&P 500 table (sp500-industries.mjs); symbols outside it are "미분류".
import {t,language} from './i18n.mjs';
import {sp500Info,SECTOR_NAMES} from './sp500-sectors.mjs';
import {sp500SubIndustry,subIndustryKo,SP500_SUB_AS_OF} from './sp500-industries.mjs';
import {sectorColor,sectorIcon,SECTOR_ORDER} from './sector-style.mjs';
const call=(...args)=>import('./toss-feed.mjs').then(m=>m.call(...args));
// stage colours used across the app
export const STAGE_COLORS={1:'#1aa3e8',2:'#2eb84f',3:'#f59a1b',4:'#e53935'};
export const ZONE_LOW=40,ZONE_HIGH=60,LOOKBACK=20,LINE_DAYS=120,LENGTHS=[50,150,200];
const ko=()=>String(language||'ko').startsWith('ko');
// 3.3.23 (user): 10% columns so the blocks are wide enough to read; Korean short names in Korean
export const COL_STEP=10,COLS=100/COL_STEP;
const subLabel=name=>ko()?subIndustryKo(name):name;
const sectorName=c=>SECTOR_NAMES[c]?.[ko()?0:1]||c;
// stage 4 below 40 %, stage 2 from 60 %; in between the group is neutral: rising over 20 sessions = stage 1 (basing), falling = stage 3 (topping)
export function zoneOf(pct,prior){if(!Number.isFinite(pct))return null;if(pct<ZONE_LOW)return 4;if(pct>=ZONE_HIGH)return 2;return Number.isFinite(prior)&&pct<prior?3:1;}
// one stock: closes up to asOf with prefix sums, so any SMA on any date is O(1)
function prepare(rows,asOf){const bars=(rows||[]).filter(p=>Number.isFinite(p?.close)&&(!asOf||p.date<=asOf));const sums=[0];for(const p of bars)sums.push(sums.at(-1)+p.close);return {bars,sums,index:new Map(bars.map((p,i)=>[p.date,i]))};}
const above=(s,i,n)=>i>=n-1&&i<s.bars.length?s.bars[i].close>(s.sums[i+1]-s.sums[i+1-n])/n:null;
const smaAt=(s,i,n)=>i>=n-1?(s.sums[i+1]-s.sums[i+1-n])/n:null;
const pctOf=(list,key)=>{const v=list.filter(x=>x[key]!==null);return v.length?{pct:100*v.filter(x=>x[key]).length/v.length,n:v.length}:{pct:null,n:0};};
export function computeBreadth(data={},asOf,{minMembers=1}={}){
 const ref=data.indices?.[data.indexSymbols?.[0]]||[],dates=ref.map(p=>p.date).filter(d=>!asOf||d<=asOf),day=asOf||dates.at(-1)||null,priorDay=dates.at(-1-LOOKBACK)||null;
 const stocks=[];let stale=0,short=0;
 for(const symbol of data.symbols||[]){const s=prepare(data.stocks?.[symbol],day),i=s.bars.length-1;if(i<0||day&&s.bars[i].date<day){stale++;continue;}
  const info=sp500Info(symbol),j=priorDay?s.index.get(priorDay):undefined,sma150=smaAt(s,i,150);if(sma150===null)short++;
  stocks.push({symbol,s,close:s.bars[i].close,sectorCode:info?.sector||null,sector:info?sectorName(info.sector):t('brd.unclassified'),sub:sp500SubIndustry(symbol)||t('brd.unclassified'),a50:above(s,i,50),a150:above(s,i,150),a200:above(s,i,200),p150:j===undefined?null:above(s,j,150),dist150:sma150?100*(s.bars[i].close/sma150-1):null});}
 const group=key=>{const m=new Map();for(const x of stocks){if(!m.has(x[key]))m.set(x[key],[]);m.get(x[key]).push(x);}return [...m].map(([name,members])=>{const now=pctOf(members,'a150'),prior=pctOf(members,'p150');const codes=new Map();for(const x of members)codes.set(x.sectorCode,(codes.get(x.sectorCode)||0)+1);const sectorCode=[...codes].sort((a,b)=>b[1]-a[1])[0]?.[0]||null;return {name,sectorCode,sector:members.find(x=>x.sectorCode===sectorCode)?.sector||'',members,n:now.n,pct:now.pct,prior:prior.pct,change:now.pct!==null&&prior.pct!==null?now.pct-prior.pct:null,p50:pctOf(members,'a50').pct,p200:pctOf(members,'a200').pct,zone:zoneOf(now.pct,prior.pct)};}).filter(g=>g.pct!==null);};
 const unc=t('brd.unclassified'),allSubs=group('sub').filter(g=>g.name!==unc),subs=allSubs.filter(g=>g.n>=minMembers),sectors=group('sector').sort((a,b)=>b.pct-a.pct||b.n-a.n);
 const zones={1:0,2:0,3:0,4:0};for(const g of subs)zones[g.zone]++;
 const average=subs.length?subs.reduce((a,g)=>a+g.pct,0)/subs.length:null;
 // market line: % of the pack above each SMA on every one of the last LINE_DAYS benchmark dates
 const line=dates.slice(-LINE_DAYS).map(d=>{const out={date:d};for(const n of LENGTHS){let up=0,c=0;for(const x of stocks){const i=x.s.index.get(d);if(i===undefined)continue;const a=above(x.s,i,n);if(a===null)continue;c++;if(a)up++;}out['p'+n]=c?100*up/c:null;out['n'+n]=c;}return out;});
 const whole={};for(const n of LENGTHS)whole['p'+n]=pctOf(stocks,'a'+n).pct;
 return {asOf:day,priorDay,count:(data.symbols||[]).length,used:stocks.length,stale,short,unclassified:stocks.filter(x=>x.sub===unc).length,subs,smallGroups:allSubs.length-subs.length,minMembers,sectors,zones,average,line,whole,stocks};
}
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const fmt=(v,d=0)=>Number.isFinite(v)?v.toFixed(d)+'%':'-';
const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(0)+'%p':'-';
const SVG='http://www.w3.org/2000/svg',svgEl=(tag,attrs={})=>{const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
const LINE_COLORS={50:'#60a5fa',150:'#facc15',200:'#c084fc'};
export function createBreadthPage(host){
 host.classList.add('brd-page');
 const head=make('div','brd-head'),title=make('div','brd-title'),pack=make('select','brd-pack'),meta=make('small','brd-meta');
 title.append(make('span','compass-kicker','MARKET BREADTH'),make('h2','',t('brd.title')),make('p','',t('brd.intro')));pack.setAttribute('aria-label',t('brd.pack'));head.append(title,pack);
 const empty=make('div','brd-empty');
 const bell=make('section','brd-card brd-bell'),bellHead=make('div','brd-card-head'),stats=make('div','brd-stats'),plot=make('div','brd-plot'),axis=make('div','brd-axis'),legend=make('div','brd-legend');
 const minSel=make('select','brd-min');minSel.setAttribute('aria-label',t('brd.minLabel'));for(const n of [1,2,3,5])minSel.add(new Option(t('brd.minOption',{n}),String(n)));const MIN_KEY='desktop.compass.breadthMin.v1';minSel.value=(()=>{try{return localStorage.getItem(MIN_KEY)||'3';}catch{return '3';}})();if(!minSel.value)minSel.value='3';minSel.onchange=()=>{try{localStorage.setItem(MIN_KEY,minSel.value);}catch{}dirty=true;paint();};
 bellHead.append(make('h3','',t('brd.bellTitle')),make('small','',t('brd.bellNote')),minSel);const hint=make('p','brd-hint',t('brd.bellHint'));const hover=make('div','brd-hover');hover.hidden=true;const sectorLegend=make('div','brd-sector-legend');bell.append(bellHead,hint,stats,sectorLegend,plot,axis,legend,hover);
 const sector=make('section','brd-card brd-sector'),sectorHead=make('div','brd-card-head'),table=make('table','brd-table');sectorHead.append(make('h3','',t('brd.sectorTitle')),make('small','',t('brd.sectorNote')));sector.append(sectorHead,table);
 const market=make('section','brd-card brd-line'),marketHead=make('div','brd-card-head'),lineNow=make('div','brd-line-now'),chart=make('div','brd-chart');marketHead.append(make('h3','',t('brd.lineTitle')),make('small','',t('brd.lineNote',{n:LINE_DAYS})));market.append(marketHead,lineNow,chart);
 const drill=make('section','brd-card brd-drill');drill.hidden=true;
 const grid=make('div','brd-grid');grid.append(bell,sector);
 host.append(head,meta,empty,market,grid,drill);
 let latest=null,dirty=false,value=null,openGroup=null,names={};
 // the pack list mirrors the market page's pack select; choosing here chooses there (the market page reads it and sends new data)
 const source=()=>document.querySelector('.market-pack');
 const syncPack=()=>{const s=source();if(!s)return;const sig=[...s.options].map(o=>o.value).join('|');if(pack.dataset.sig!==sig){pack.replaceChildren(...[...s.options].map(o=>new Option(o.text,o.value)));pack.dataset.sig=sig;}pack.value=s.value;pack.hidden=s.options.length<2;};
 pack.onchange=()=>{const s=source();if(!s||s.value===pack.value)return;s.value=pack.value;s.dispatchEvent(new Event('change',{bubbles:true}));empty.textContent=t('brd.loading');empty.hidden=false;};
 const zoneName=z=>({1:t('brd.zone1'),2:t('brd.zone2'),3:t('brd.zone3'),4:t('brd.zone4')})[z];
 function showHover(g,b){const box=bell.getBoundingClientRect(),r=b.getBoundingClientRect();hover.replaceChildren();const title=make('strong','',subLabel(g.name));hover.append(title);if(ko())hover.append(make('small','brd-en',g.name));const sec=make('div','brd-hsec');sec.style.setProperty('--sl',sectorColor(g.sectorCode).line);const si=sectorIcon(g.sectorCode,12);if(si)sec.append(si);sec.append(document.createTextNode(g.sector||''));hover.append(sec);
  for(const [k,v] of [[t('brd.col150'),fmt(g.pct)+' ('+t('brd.metaUsed',{used:Math.round(g.pct*g.n/100),count:g.n})+')'],[t('brd.change20'),signed(g.change)],[t('brd.col50'),fmt(g.p50)],[t('brd.col200'),fmt(g.p200)]]){const row=make('div','brd-hrow');row.append(make('span','',k),make('b','',v));hover.append(row);}
  const z=make('div','brd-hzone z'+g.zone,zoneName(g.zone));hover.append(z,make('small','brd-hclick',t('brd.clickMembers')));
  hover.hidden=false;const w=hover.offsetWidth,h=hover.offsetHeight;let x=r.right-box.left+8;if(x+w>box.width-4)x=r.left-box.left-w-8;let y=r.top-box.top+r.height/2-h/2;y=Math.max(4,Math.min(box.height-h-4,y));hover.style.left=x+'px';hover.style.top=y+'px';}
 function block(g,kind){const b=make('button','brd-block z'+g.zone+(ko()?' two':''));b.type='button';b.dataset.name=g.name;b.style.setProperty('--sc',sectorColor(g.sectorCode).block);b.setAttribute('aria-label',subLabel(g.name)+' '+fmt(g.pct));const top=make('span','brd-btop'),icon=sectorIcon(g.sectorCode,12,'#fff');if(icon)top.append(icon);top.append(make('span','brd-bn',subLabel(g.name)),make('span','brd-bp',fmt(g.pct)));b.append(top);if(ko())b.append(make('span','brd-ben',g.name));b.onclick=()=>showDrill(g,kind);b.onpointerenter=()=>showHover(g,b);b.onfocus=()=>showHover(g,b);b.onpointerleave=b.onblur=()=>{hover.hidden=true;};return b;}
 function paintBell(v){
  const cols=Array.from({length:COLS},()=>[]);for(const g of v.subs)cols[Math.min(COLS-1,Math.floor(g.pct/COL_STEP))].push(g);
  for(const c of cols)c.sort((a,b)=>a.pct-b.pct||b.n-a.n);
  const avgCol=Number.isFinite(v.average)?Math.min(COLS-1,Math.floor(v.average/COL_STEP)):-1;hover.hidden=true;
  plot.replaceChildren(...cols.map((c,i)=>{const col=make('div','brd-col'+(i===avgCol?' is-avg':''));col.title=(i*COL_STEP)+'–'+(i*COL_STEP+COL_STEP)+'% · '+t('brd.groups',{n:c.length});col.append(...c.map(g=>block(g,'sub')));return col;}));
  axis.replaceChildren(...Array.from({length:COLS},(_,i)=>make('span','',(i*COL_STEP)+'–'+(i*COL_STEP+COL_STEP)+'%')));
  const total=v.subs.length||1,tile=(zone,label)=>{const d=make('div','brd-stat z'+zone);d.append(make('span','',label),make('strong','',String(v.zones[zone])),make('small','',fmt(100*v.zones[zone]/total)));return d;};
  const avg=make('div','brd-stat is-avg');avg.append(make('span','',t('brd.average')),make('strong','',fmt(v.average,1)),make('small','',t('brd.groups',{n:v.subs.length})+(v.smallGroups?' · '+t('brd.smallLeft',{n:v.smallGroups,m:v.minMembers}):'')));
  stats.replaceChildren(avg,tile(2,t('brd.zone2')),tile(1,t('brd.zone1')),tile(3,t('brd.zone3')),tile(4,t('brd.zone4')));
  const present=SECTOR_ORDER.filter(c=>v.subs.some(g=>g.sectorCode===c));sectorLegend.replaceChildren(...present.map(c=>{const g=v.subs.find(x=>x.sectorCode===c),s=make('span','brd-sl');s.style.setProperty('--sc',sectorColor(c).block);s.style.setProperty('--sl',sectorColor(c).line);const ic=sectorIcon(c,12,'#fff');if(ic)s.append(ic);s.append(document.createTextNode(g.sector));return s;}));
  legend.replaceChildren(make('b','brd-legend-title',t('brd.stripe')),...[[2,t('brd.legend2',{h:ZONE_HIGH})],[1,t('brd.legend1',{l:ZONE_LOW,h:ZONE_HIGH,d:LOOKBACK})],[3,t('brd.legend3',{l:ZONE_LOW,h:ZONE_HIGH,d:LOOKBACK})],[4,t('brd.legend4',{l:ZONE_LOW})]].map(([z,text])=>{const s=make('span','z'+z);s.append(make('i'),document.createTextNode(text));return s;}));
 }
 function paintSectors(v){
  const headRow=make('tr');for(const h of [t('brd.colSector'),t('brd.colN'),t('brd.col150'),t('brd.change20'),t('brd.col50'),t('brd.col200')])headRow.append(make('th','',h));
  const body=make('tbody');for(const g of v.sectors){const r=make('tr','z'+g.zone);r.tabIndex=0;r.onclick=()=>showDrill(g,'sector');r.onkeydown=e=>{if(e.key==='Enter')showDrill(g,'sector');};
   const bar=make('td','brd-barcell'),track=make('div','brd-bar'),fill=make('i');fill.style.width=Math.max(0,Math.min(100,g.pct))+'%';track.append(fill,make('b','',fmt(g.pct)));bar.append(track);
   r.append(make('td','brd-name',g.name),make('td','num',String(g.n)),bar,make('td','num '+(g.change>0?'up':g.change<0?'down':''),signed(g.change)),make('td','num',fmt(g.p50)),make('td','num',fmt(g.p200)));body.append(r);}
  const thead=make('thead');thead.append(headRow);table.replaceChildren(thead,body);
 }
 function paintLine(v){
  lineNow.replaceChildren(...LENGTHS.map(n=>{const d=make('div','brd-now');d.style.setProperty('--c',LINE_COLORS[n]);d.append(make('span','',t('brd.aboveN',{n})),make('strong','',fmt(v.whole['p'+n],1)));return d;}));
  const W=1000,H=230,L=34,R=8,T=10,B=24,rows=v.line,x=i=>L+(rows.length>1?i*(W-L-R)/(rows.length-1):0),y=p=>T+(100-p)*(H-T-B)/100;
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,class:'brd-svg',role:'img','aria-label':t('brd.lineTitle')});
  for(const p of [0,20,40,60,80,100]){svg.append(svgEl('line',{x1:L,x2:W-R,y1:y(p),y2:y(p),class:p===ZONE_LOW||p===ZONE_HIGH?'zone':'grid'}));const tx=svgEl('text',{x:L-6,y:y(p)+4,'text-anchor':'end'});tx.textContent=p+'%';svg.append(tx);}
  const step=Math.max(1,Math.ceil(rows.length/6));rows.forEach((r,i)=>{if(i%step&&i!==rows.length-1)return;const tx=svgEl('text',{x:x(i),y:H-6,'text-anchor':i===rows.length-1?'end':'middle'});tx.textContent=r.date.slice(5);svg.append(tx);});
  for(const n of LENGTHS){let d='';rows.forEach((r,i)=>{const p=r['p'+n];if(!Number.isFinite(p)){return;}d+=(d&&Number.isFinite(rows[i-1]?.['p'+n])?'L':'M')+x(i).toFixed(1)+' '+y(p).toFixed(1);});if(d)svg.append(svgEl('path',{d,fill:'none',stroke:LINE_COLORS[n],'stroke-width':n===150?2.4:1.6,'data-n':n}));}
  const tip=make('div','brd-tip');tip.hidden=true;
  svg.onpointermove=e=>{const box=svg.getBoundingClientRect(),px=(e.clientX-box.left)*W/box.width,i=Math.max(0,Math.min(rows.length-1,Math.round((px-L)/((W-L-R)/Math.max(1,rows.length-1))))),r=rows[i];if(!r)return;tip.hidden=false;tip.textContent=r.date+'  '+LENGTHS.map(n=>n+(ko()?'일 ':'d ')+fmt(r['p'+n],0)).join(' · ');};
  svg.onpointerleave=()=>{tip.hidden=true;};
  chart.replaceChildren(svg,tip);
 }
 function showDrill(g,kind){
  openGroup={name:g.name,kind};drill.hidden=false;
  const top=make('div','brd-card-head'),close=make('button','brd-close','×');close.type='button';close.title=t('brd.close');close.onclick=()=>{openGroup=null;drill.hidden=true;};
  top.append(make('h3','',(kind==='sub'?t('brd.subLabel'):t('brd.sectorLabel'))+' · '+(kind==='sub'&&ko()?subIndustryKo(g.name)+' ('+g.name+')':g.name)),make('small','',t('brd.drillNote',{p:fmt(g.pct),n:g.n})),close);
  const list=make('table','brd-table brd-members'),hr=make('tr');for(const h of [t('brd.colSymbol'),t('brd.colName'),t('brd.colClose'),t('brd.colDist'),'50','150','200'])hr.append(make('th','',h));const thead=make('thead');thead.append(hr);
  const body=make('tbody'),mark=a=>make('td','num '+(a===true?'up':a===false?'down':''),a===true?'●':a===false?'○':'-');
  for(const x of [...g.members].sort((a,b)=>(b.dist150??-1e9)-(a.dist150??-1e9))){const r=make('tr');r.tabIndex=0;r.title=t('brd.openChart');const open=()=>void call('panelOpenSymbol',{symbol:x.symbol,name:names[x.symbol]||x.symbol}).catch(()=>{});r.onclick=open;r.onkeydown=e=>{if(e.key==='Enter')open();};
   r.append(make('td','brd-sym',x.symbol),make('td','brd-name',names[x.symbol]||''),make('td','num',x.close.toLocaleString(undefined,{maximumFractionDigits:2})),make('td','num '+(x.dist150>0?'up':x.dist150<0?'down':''),Number.isFinite(x.dist150)?(x.dist150>0?'+':'')+x.dist150.toFixed(1)+'%':'-'),mark(x.a50),mark(x.a150),mark(x.a200));body.append(r);}
  list.append(thead,body);drill.replaceChildren(top,list);drill.scrollIntoView({block:'nearest',behavior:'smooth'});
  const want=g.members.map(x=>x.symbol).filter(s=>!(s in names));if(want.length)void call('compassMetadata',{symbols:want}).then(m=>{let got=false;for(const [s,v] of Object.entries(m||{}))if(v?.name&&v.name!==s){names[s]=v.name;got=true;}else names[s]=names[s]||'';if(got&&openGroup?.name===g.name)showDrill(g,kind);}).catch(()=>{});
 }
 function paint(){if(!latest?.busy)host.style.minHeight='';
  if(!latest||host.hidden){return;}dirty=false;syncPack();
  const {data,result}=latest,v=computeBreadth(data,result?.asOf,{minMembers:Number(minSel.value)||1});value=v;window.compassBreadth=v;
  const ready=v.subs.length>0||v.sectors.length>0;empty.hidden=ready;if(!ready)empty.textContent=v.count?t('brd.notReady',{used:v.used-v.short,count:v.count}):t('brd.loading');
  for(const c of [bell,sector,market])c.hidden=!ready;
  meta.textContent=[(data?.universe?.name||data?.universe?.id||''),t('brd.metaDay',{d:v.asOf||'-'}),t('brd.metaUsed',{used:v.used,count:v.count}),v.short?t('brd.metaShort',{n:v.short}):'',v.unclassified?t('brd.metaUnc',{n:v.unclassified}):'',t('brd.metaSource',{d:SP500_SUB_AS_OF})].filter(Boolean).join(' · ');
  if(!ready){drill.hidden=true;return;}
  paintLine(v);paintBell(v);paintSectors(v);
  if(openGroup){const g=(openGroup.kind==='sub'?v.subs:v.sectors).find(x=>x.name===openGroup.name);if(g)showDrill(g,openGroup.kind);else{openGroup=null;drill.hidden=true;}}
 }
 // 3.3.26: while the compass is still reading, repaint at most every 2 s and keep the page's height, so it does not jump on every batch
 let timer=null,drawn=false;const schedule=()=>{dirty=true;if(timer||host.hidden)return;const busy=!!latest?.busy;timer=setTimeout(()=>{timer=null;if(latest?.busy&&drawn)host.style.minHeight=host.offsetHeight+'px';else host.style.minHeight='';paint();drawn=true;},busy&&drawn?2000:250);};
 document.addEventListener('compass:market',e=>{if(e.detail?.data)latest=e.detail;schedule();});
 new MutationObserver(()=>{if(!host.hidden&&dirty)schedule();else if(!host.hidden)syncPack();}).observe(host,{attributes:true,attributeFilter:['hidden']});
 empty.textContent=t('brd.loading');for(const c of [bell,sector,market])c.hidden=true;
 return {paint:()=>{dirty=true;paint();},value:()=>value};
}
