import {t as l10n} from './i18n.mjs';
import {addMacroItems} from './symbol-search.mjs';
// 3.2.9: the 지표 tab. A grid of mini cards (name, value, change, small daily chart) for the macro items the viewer keeps.
// Columns fill the panel width; the card size is 자동 (from the panel width), 작게, 보통 or 크게. Cards can be dragged into another
// order, × removes one, and a click opens the item in the active chart. The US Treasury detail chart stays below, folded.
// 3.2.11: ⚙/＋ open the options: every market-widgets item by group (world and emerging-market indices, FX, commodities, rates,
// volatility, coins — macro-world.json), search, chart period, refresh interval and the item code.
const KEY='desk.macroBoard.v1';
const DEFAULT_IDS=['US10Y','US2Y','US10Y2Y','US30Y','VIX','MOVE','DXY','USDKRW','USDJPY','GOLD','SILVER','OIL','BRENT','COPPER','NATGAS','ES','NQ','RTY','BTC','ETH','KR10Y','JP10Y','GB30Y'];
const SIZES={s:{w:112,h:28},m:{w:150,h:42},l:{w:210,h:66}};
const ORDER=['auto','s','m','l'];
const PERIODS={'1m':22,'3m':66,'6m':130,'1y':260},REFRESH=[30,60,300];
// 4.1.0: FRED cards added to the board when the user saves a FRED key
const ECONOMY_IDS=['USCPI','USCOREPCE','USFEDRATE','USUNEMP','USNFP','USCLAIMS'];
const GROUPS=['economy','rates','us','world','em','fx','emfx','commodity','vol','crypto'];
// groups for the items that were in market-widgets.cjs before macro-world.json (those carry their own g)
const BASE_GROUP={US2Y:'rates',US5Y:'rates',US10Y:'rates',US30Y:'rates',US10Y2Y:'rates',KR5Y:'rates',KR10Y:'rates',KR30Y:'rates',JP5Y:'rates',JP10Y:'rates',JP30Y:'rates',GB30Y:'rates',
 ES:'us',NQ:'us',RTY:'us',YM:'us',NDX:'us',XSP:'us',TA35:'em',DXY:'fx',USDKRW:'fx',USDJPY:'fx',USDTWD:'emfx',
 GOLD:'commodity',SILVER:'commodity',COPPER:'commodity',OIL:'commodity',BRENT:'commodity',NATGAS:'commodity',VIX:'vol',MOVE:'vol',BTC:'crypto',ETH:'crypto',SOL:'crypto'};
const read=()=>{let v={};try{v=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{}
 return {ids:Array.isArray(v.ids)?v.ids.filter(x=>typeof x==='string'):DEFAULT_IDS.slice(),size:ORDER.includes(v.size)?v.size:'auto',period:PERIODS[v.period]?v.period:'3m',refresh:REFRESH.includes(v.refresh)?v.refresh:60,code:v.code!==false};};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const ns='http://www.w3.org/2000/svg';
const pctUnit=u=>u==='%'||u==='%p';
function fmt(v,unit){if(!Number.isFinite(v))return '—';if(unit==='K'||unit==='count')return v.toLocaleString('en-US',{maximumFractionDigits:0})+(unit==='K'?'K':'');const a=Math.abs(v),d=pctUnit(unit)?3:a>=1000?2:a>=10?2:a>=1?4:6;return v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})+(unit==='%'?'%':unit==='%p'?'%p':'');}
function change(q){if(q?.price==null||q.previousClose==null)return null;const p=Number(q?.price),b=Number(q?.previousClose);if(!Number.isFinite(p)||!(Number.isFinite(b)&&b!==0))return null;return {abs:p-b,pct:(p-b)/Math.abs(b)*100};}
function spark(svg,closes,w,h,up){svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('width',w);svg.setAttribute('height',h);
 const v=closes.filter(Number.isFinite);if(v.length<2)return;const lo=Math.min(...v),hi=Math.max(...v),span=hi-lo||1,step=w/(v.length-1);
 const pts=v.map((c,i)=>[i*step,h-2-(c-lo)/span*(h-4)]),d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
 const area=document.createElementNS(ns,'path');area.setAttribute('d',d+` L${w} ${h} L0 ${h} Z`);area.setAttribute('class','mb-area '+(up?'up':'down'));
 const line=document.createElementNS(ns,'path');line.setAttribute('d',d);line.setAttribute('class','mb-line '+(up?'up':'down'));svg.append(area,line);}
export function initMacroBoard(){
 const tab=document.querySelector('#macroTab');if(!tab)return null;
 let state=read(),catalog=new Map(),quotes=new Map(),charts=new Map(),timer=0,dragId=null,lastRefresh=0,dialog=null;
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}};
 const groupOf=id=>catalog.get(id)?.group||BASE_GROUP[id]||'world';
 const root=el('div','macro-board');root.id='macroBoard';
 const head=el('div','mb-head'),title=el('h3','',l10n('macroBoard.title')),sizes=el('div','mb-sizes'),add=el('button','mb-add','＋'),gear=el('button','mb-add mb-gear','⚙');
 add.type=gear.type='button';add.title=l10n('macroBoard.add');gear.title=l10n('macroBoard.options');sizes.setAttribute('role','group');sizes.setAttribute('aria-label',l10n('macroBoard.size'));
 for(const id of ORDER){const b=el('button','',l10n('macroBoard.size.'+id));b.type='button';b.dataset.size=id;b.onclick=()=>{state.size=id;save();layout();syncDialog();};sizes.append(b);}
 head.append(title,sizes,add,gear);
 const grid=el('div','mb-grid'),note=el('p','hint mb-note');root.append(head,grid,note);
 tab.prepend(root);
 // the old Treasury chart: folded under the cards, loaded only when opened
 const legacy=document.createElement('details');legacy.className='mb-legacy';legacy.append(el('summary','',l10n('macroBoard.treasury')));
 for(const node of [...tab.children])if(node!==root)legacy.append(node);tab.append(legacy);
 legacy.addEventListener('toggle',()=>{if(legacy.open)void window.desk?.loadMacro?.();});
 const sizeNow=()=>{if(state.size!=='auto')return state.size;const w=grid.clientWidth||tab.clientWidth||300;return w<340?'s':w<660?'m':'l';};
 function layout(){const s=sizeNow(),z=SIZES[s];root.dataset.size=s;root.classList.toggle('mb-nocode',!state.code);grid.style.setProperty('--mb-w',z.w+'px');
  for(const b of sizes.children)b.classList.toggle('on',b.dataset.size===state.size);
  for(const card of grid.children)paintCard(card);}
 function paintCard(card){const id=card.dataset.id,q=quotes.get(id),info=catalog.get(id)||q,z=SIZES[sizeNow()],c=change(q),up=c?c.abs>=0:true;
  card.querySelector('.mb-name').textContent=info?.name||id;card.querySelector('.mb-id').textContent=id;
  card.querySelector('.mb-value').textContent=q?fmt(q.price==null?NaN:Number(q.price),info?.unit):'…';
  const ch=card.querySelector('.mb-change');ch.className='mb-change '+(c?(c.abs>=0?'up':'down'):'');
  ch.textContent=!q?'':!c?'—':(info?.unit==='K'||info?.unit==='count'?(c.abs>=0?'+':'')+Math.round(c.abs).toLocaleString('en-US'):pctUnit(info?.unit)?(c.abs>=0?'+':'')+c.abs.toFixed(3):(c.pct>=0?'+':'')+c.pct.toFixed(2)+'%');
  card.title=[info?.name||id,q?.source,q?.price==null?q?.error:'',q?.timestamp?l10n('macroBoard.asOf')+' '+String(q.timestamp).replace('T',' ').slice(0,16):'',info?.quote?l10n('macroBoard.quoteOnly'):''].filter(Boolean).join('\n');
  card.toggleAttribute('data-quote',!!info?.quote);if(info?.quote)card.dataset.qtag=l10n('macroBoard.quoteTag');
  const bars=charts.get(id);spark(card.querySelector('svg'),(bars||[]).slice(-PERIODS[state.period]).map(b=>b.close),z.w-16,z.h,up);}
 const open=id=>window.openChartSymbol?.({symbol:id,name:catalog.get(id)?.name||id,market:'MACRO',exchange:'MACRO'});
 function makeCard(id){const card=el('div','mb-card');card.dataset.id=id;card.tabIndex=0;card.draggable=true;
  const top=el('div','mb-top'),name=el('span','mb-name'),x=el('button','mb-x','×');x.type='button';x.title=l10n('macroBoard.remove');
  x.onclick=e=>{e.stopPropagation();state.ids=state.ids.filter(v=>v!==id);save();card.remove();syncDialog();};
  top.append(name,x);const mid=el('div','mb-mid');mid.append(el('span','mb-value'),el('span','mb-change'));
  card.append(top,mid,document.createElementNS(ns,'svg'),el('span','mb-id'));
  // 3.2.11 bug fix: openChartSymbol takes {symbol, market}; a bare id opened the stock of that name (ES → Eversource)
  card.onclick=()=>open(id);card.onkeydown=e=>{if(e.key==='Enter')open(id);};
  card.ondragstart=e=>{dragId=id;e.dataTransfer.effectAllowed='move';card.classList.add('dragging');};
  card.ondragend=()=>{dragId=null;card.classList.remove('dragging');};
  card.ondragover=e=>{if(dragId&&dragId!==id){e.preventDefault();card.classList.add('drop');}};
  card.ondragleave=()=>card.classList.remove('drop');
  card.ondrop=e=>{e.preventDefault();card.classList.remove('drop');if(!dragId||dragId===id)return;const ids=state.ids.filter(v=>v!==dragId);ids.splice(ids.indexOf(id),0,dragId);state.ids=ids;save();build();};
  return card;}
 function build(){grid.replaceChildren(...state.ids.map(makeCard));layout();}
 async function loadCatalog(){if(catalog.size)return;try{const r=await window.tossDesk.macroCatalog?.();for(const x of r?.data||[])catalog.set(x.id,x);addMacroItems([...catalog.values()].filter(x=>x.world));}catch{}}
 // the dock keeps a tab in the page while another tab is in front, so "shown" means laid out (offsetParent), not !hidden
 const shown=()=>!tab.hidden&&tab.offsetParent!==null;
 async function refresh(){if(!shown())return;lastRefresh=Date.now();note.textContent='';await loadCatalog();
  const ids=state.ids.filter(id=>!catalog.size||catalog.has(id));
  try{for(let i=0;i<ids.length;i+=20){const r=await window.tossDesk.widgetQuotes(ids.slice(i,i+20));if(!r?.ok)throw Error(r?.error?.message||'');for(const q of r.data||[])quotes.set(q.id,q);}}
  catch(e){note.textContent=l10n('macroBoard.failed')+(e.message?' · '+e.message:'');}
  for(const card of grid.children)paintCard(card);
  const missing=ids.map(id=>quotes.get(id)).find(q=>q?.price==null&&q?.error&&groupOf(q.id)==='economy');if(missing&&!note.textContent)note.textContent=missing.error;
  const need=ids.filter(id=>!charts.has(id)&&!catalog.get(id)?.quote);let next=0;
  await Promise.all(Array.from({length:4},async()=>{while(next<need.length){const id=need[next++];try{const r=await window.tossDesk.macroChart({symbol:id,interval:'1d'});charts.set(id,r?.ok?(r.data?.bars||[]):[]);}catch{charts.set(id,[]);}const card=grid.querySelector(`.mb-card[data-id="${CSS.escape(id)}"]`);if(card)paintCard(card);}}));}
 function restart(){clearInterval(timer);timer=setInterval(()=>{if(!shown()){clearInterval(timer);return;}void refresh();},state.refresh*1000);}
 // options dialog. 3.2.11 redo: it pops out into its own OS window (popout.mjs) where the app's global label / input / button rules
 // scattered the old checkbox grid, so it uses its own buttons and carries its own <style> (it moves with the node into the popup).
 const MBO_CSS=`
dialog.mb-options{--o-bg:#151618;--o-panel:#1b1c1f;--o-line:#2a2c31;--o-text:#e3e4e7;--o-dim:#8b8f98;--o-faint:#5d616a;--o-hover:#22242a;--o-on:#2b6fe0;--o-on-bg:rgba(43,111,224,.14);--o-tag:#c6973f;
 width:min(820px,calc(100vw - 32px));height:min(720px,calc(100vh - 40px));padding:0;border:1px solid var(--o-line);border-radius:12px;background:var(--o-bg);color:var(--o-text);font:12px/1.4 inherit;overflow:hidden}
:root[data-style="light"] dialog.mb-options{--o-bg:#fff;--o-panel:#f6f7f9;--o-line:#e2e5ea;--o-text:#1a1c20;--o-dim:#6b707a;--o-faint:#a0a5ae;--o-hover:#eef1f5;--o-on:#2563eb;--o-on-bg:rgba(37,99,235,.09);--o-tag:#a86f12}
dialog.mb-options[data-popout]{border:0;border-radius:0}
dialog.mb-options *{box-sizing:border-box}
dialog.mb-options button,dialog.mb-options input{all:unset;box-sizing:border-box;font:inherit;color:inherit}
dialog.mb-options .mbo{display:flex;flex-direction:column;height:100%;min-height:0}
dialog.mb-options .mbo-head{display:flex;align-items:center;gap:10px;padding:16px 20px 12px}
dialog.mb-options .mbo-head h3{margin:0;font-size:15px;font-weight:650;letter-spacing:-.01em}
dialog.mb-options .mbo-count{color:var(--o-dim);font-size:12px}
dialog.mb-options .mbo-x{margin-left:auto;width:28px;height:28px;border:0!important;border-radius:7px;background:transparent!important;box-shadow:none!important;text-align:center;line-height:28px;font-size:16px;color:var(--o-dim)!important;cursor:pointer}
dialog.mb-options .mbo-x:hover{background:var(--o-hover)!important;color:var(--o-text)!important}
dialog.mb-options .mbo-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 22px;padding:0 20px 14px;border-bottom:1px solid var(--o-line)}
dialog.mb-options .mbo-field{display:flex;align-items:center;gap:8px;color:var(--o-dim);white-space:nowrap}
dialog.mb-options .mbo-seg{display:inline-flex;padding:2px;border:1px solid var(--o-line);border-radius:8px;background:var(--o-panel)}
dialog.mb-options .mbo-seg button{padding:3px 10px;border-radius:6px;color:var(--o-dim);cursor:pointer;white-space:nowrap}
dialog.mb-options .mbo-seg button:hover{color:var(--o-text)}
dialog.mb-options .mbo-seg button[aria-pressed=true]{background:var(--o-hover);color:var(--o-text);box-shadow:inset 0 0 0 1px var(--o-line);font-weight:600}
dialog.mb-options .mbo-switch{display:inline-flex;align-items:center;gap:8px;cursor:pointer;color:var(--o-dim)}
dialog.mb-options .mbo-switch i{position:relative;width:28px;height:16px;border-radius:9px;background:var(--o-line);transition:background .15s}
dialog.mb-options .mbo-switch i::after{content:"";position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:transform .15s}
dialog.mb-options .mbo-switch[aria-pressed=true] i{background:var(--o-on)}
dialog.mb-options .mbo-switch[aria-pressed=true] i::after{transform:translateX(12px)}
dialog.mb-options .mbo-find{padding:14px 20px 8px}
dialog.mb-options .mbo-search{display:block;width:100%;height:34px;padding:0 12px;border:1px solid var(--o-line);border-radius:8px;background:var(--o-panel);font-size:13px}
dialog.mb-options .mbo-search:focus{border-color:var(--o-on)}
dialog.mb-options .mbo-search::placeholder{color:var(--o-faint)}
dialog.mb-options .mbo-nav{display:flex;flex-wrap:wrap;gap:6px;padding:4px 20px 10px}
dialog.mb-options .mbo-nav button{padding:4px 10px;border:1px solid var(--o-line);border-radius:999px;color:var(--o-dim);cursor:pointer;white-space:nowrap}
dialog.mb-options .mbo-nav button:hover{color:var(--o-text);background:var(--o-hover)}
dialog.mb-options .mbo-nav button[aria-pressed=true]{border-color:var(--o-on);color:var(--o-text);background:var(--o-on-bg)}
dialog.mb-options .mbo-nav b{margin-left:5px;font-weight:500;color:var(--o-faint)}
dialog.mb-options .mbo-list{flex:1;min-height:0;overflow:auto;padding:4px 20px 16px}
dialog.mb-options .mbo-group{margin:10px 0 16px}
dialog.mb-options .mbo-group[hidden]{display:none}
dialog.mb-options .mbo-group h4{display:flex;gap:8px;align-items:baseline;margin:0 0 8px;font-size:12px;font-weight:650;color:var(--o-text)}
dialog.mb-options .mbo-group h4 span{font-weight:500;color:var(--o-faint)}
dialog.mb-options .mbo-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:6px}
dialog.mb-options .mbo-item{display:flex;align-items:center;gap:8px;min-width:0;height:34px;padding:0 10px;border:1px solid var(--o-line);border-radius:8px;cursor:pointer}
dialog.mb-options .mbo-item[hidden]{display:none}
dialog.mb-options .mbo-item:hover{background:var(--o-hover)}
dialog.mb-options .mbo-item:focus-visible{outline:2px solid var(--o-on);outline-offset:1px}
dialog.mb-options .mbo-item i{flex:none;width:14px;height:14px;border:1.5px solid var(--o-faint);border-radius:4px}
dialog.mb-options .mbo-item[aria-pressed=true]{border-color:var(--o-on);background:var(--o-on-bg)}
dialog.mb-options .mbo-item[aria-pressed=true] i{border-color:var(--o-on);background:var(--o-on) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 6.2 5 8.6 9.6 3.6' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/11px no-repeat}
dialog.mb-options .mbo-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
dialog.mb-options .mbo-code{flex:none;font-size:10.5px;color:var(--o-faint);font-variant-numeric:tabular-nums}
dialog.mb-options .mbo-tag{flex:none;font-size:10px;color:var(--o-tag)}
dialog.mb-options .mbo-empty{padding:30px 0;text-align:center;color:var(--o-faint)}
dialog.mb-options .mbo-foot{display:flex;align-items:center;gap:8px;padding:12px 20px;border-top:1px solid var(--o-line);background:var(--o-panel)}
dialog.mb-options .mbo-foot .mbo-sp{flex:1}
dialog.mb-options .mbo-btn{height:30px;padding:0 14px;line-height:30px;border:1px solid var(--o-line);border-radius:8px;cursor:pointer;color:var(--o-dim)}
dialog.mb-options .mbo-btn:hover{color:var(--o-text);background:var(--o-hover)}
dialog.mb-options .mbo-btn.primary{border-color:var(--o-on)!important;background:var(--o-on)!important;color:#fff!important;font-weight:600}
dialog.mb-options .mbo-btn.primary:hover{filter:brightness(1.1)}
`;
 let navGroup='all';
 const seg=(name,list)=>`<div class="mbo-field"><span data-k="${name}"></span><div class="mbo-seg" data-name="${name}">${list.map(v=>`<button type="button" data-v="${v}"></button>`).join('')}</div></div>`;
 function counts(){if(!dialog)return;dialog.querySelector('.mbo-count').textContent=l10n('macroBoard.count',{p0:state.ids.length});
  for(const b of dialog.querySelectorAll('.mbo-nav button')){const g=b.dataset.g,items=[...catalog.values()].filter(x=>g==='all'||groupOf(x.id)===g);b.querySelector('b').textContent=items.filter(x=>state.ids.includes(x.id)).length+'/'+items.length;}
  for(const sec of dialog.querySelectorAll('.mbo-group')){const rows=[...sec.querySelectorAll('.mbo-item')];sec.querySelector('h4 span').textContent=rows.filter(r=>state.ids.includes(r.dataset.id)).length+' / '+rows.length;}}
 function syncDialog(){if(!dialog?.open)return;
  const pick={size:state.size,period:state.period,refresh:String(state.refresh)};
  for(const s of dialog.querySelectorAll('.mbo-seg'))for(const b of s.children)b.setAttribute('aria-pressed',String(b.dataset.v===pick[s.dataset.name]));
  dialog.querySelector('.mbo-switch').setAttribute('aria-pressed',String(!!state.code));
  for(const b of dialog.querySelectorAll('.mbo-item'))b.setAttribute('aria-pressed',String(state.ids.includes(b.dataset.id)));
  for(const b of dialog.querySelectorAll('.mbo-nav button'))b.setAttribute('aria-pressed',String(b.dataset.g===navGroup));
  counts();}
 function filterDialog(){const q=dialog.querySelector('.mbo-search').value.trim().toLowerCase().replace(/[\s·/._-]/g,'');let shown=0;
  for(const sec of dialog.querySelectorAll('.mbo-group')){let any=0;const inGroup=navGroup==='all'||sec.dataset.g===navGroup;
   for(const row of sec.querySelectorAll('.mbo-item')){const hit=inGroup&&(!q||row.dataset.find.includes(q));row.hidden=!hit;if(hit)any++;}sec.hidden=!any;shown+=any;}
  dialog.querySelector('.mbo-empty').hidden=shown>0;}
 function toggleItem(id,on){if(on){if(!state.ids.includes(id))state.ids.push(id);grid.append(makeCard(id));layout();void refresh();}
  else{state.ids=state.ids.filter(v=>v!==id);grid.querySelector(`.mb-card[data-id="${CSS.escape(id)}"]`)?.remove();}save();}
 // 3.2.85: the look of the signal bubbles is set in the one app-wide 말풍선 · 설명 panel (display-style.mjs); this bar only opens it
 function paintLook(){const box=dialog?.querySelector('.mbo-look');if(!box)return;box.textContent='';
  const b=document.createElement('button');b.type='button';b.className='mbo-btn';b.textContent=l10n('en103.ui.balloonStyleGlobal');b.onclick=()=>window.pennyDisplayStyle?.open(b);box.append(b);}
 async function openOptions(focusSearch){await loadCatalog();
  if(dialog?.open){dialog.showModal();if(focusSearch)dialog.querySelector('.mbo-search').focus();return;}   // already open (maybe minimized): bring it back
  if(!dialog){dialog=document.createElement('dialog');dialog.className='mb-options';
   dialog.innerHTML=`<style>${MBO_CSS}dialog.mb-options .mbo-seg2{display:inline-flex;padding:2px;border:1px solid var(--o-line);border-radius:8px;background:var(--o-panel)}dialog.mb-options .mbo-seg2 button{padding:3px 10px;border-radius:6px;color:var(--o-dim);cursor:pointer;white-space:nowrap}dialog.mb-options .mbo-seg2 button:hover{color:var(--o-text)}dialog.mb-options .mbo-seg2 button[aria-pressed=true]{background:var(--o-hover);color:var(--o-text);box-shadow:inset 0 0 0 1px var(--o-line);font-weight:600}</style><form method="dialog" class="mbo"><header class="mbo-head"><h3></h3><span class="mbo-count"></span><button class="mbo-x" type="button" data-act="x">×</button></header>
    <div class="mbo-bar">${seg('size',ORDER)}${seg('period',Object.keys(PERIODS))}${seg('refresh',REFRESH.map(String))}<button type="button" class="mbo-switch"><i></i><span data-k="code"></span></button></div>
    <div class="mbo-bar mbo-look"></div><div class="mbo-find"><input class="mbo-search" type="search" autocomplete="off"></div><nav class="mbo-nav"></nav><div class="mbo-list"></div>
    <footer class="mbo-foot"><button type="button" class="mbo-btn" data-act="default"></button><button type="button" class="mbo-btn" data-act="clear"></button><span class="mbo-sp"></span><button type="button" class="mbo-btn primary" data-act="done"></button></footer></form>`;
   document.body.append(dialog);paintLook();
   dialog.querySelector('h3').textContent=l10n('macroBoard.options');
   for(const s of dialog.querySelectorAll('[data-k]'))s.textContent=l10n('macroBoard.opt.'+s.dataset.k);
   const label={size:v=>l10n('macroBoard.size.'+v),period:v=>l10n('macroBoard.period.'+v),refresh:v=>l10n('macroBoard.refresh.'+v)};
   for(const s of dialog.querySelectorAll('.mbo-seg'))for(const b of s.children){b.textContent=label[s.dataset.name](b.dataset.v);
    b.onclick=()=>{const v=b.dataset.v,n=s.dataset.name;if(n==='refresh'){state.refresh=Number(v);restart();}else state[n]=v;save();layout();syncDialog();};}
   dialog.querySelector('.mbo-switch').onclick=()=>{state.code=!state.code;save();layout();syncDialog();};
   dialog.querySelector('.mbo-search').placeholder=l10n('macroBoard.search');
   dialog.querySelector('[data-act=default]').textContent=l10n('macroBoard.reset');dialog.querySelector('[data-act=clear]').textContent=l10n('macroBoard.clear');dialog.querySelector('[data-act=done]').textContent=l10n('macroBoard.done');
   dialog.querySelector('.mbo-search').oninput=filterDialog;
   for(const b of dialog.querySelectorAll('[data-act=x],[data-act=done]'))b.onclick=()=>dialog.close();
   dialog.querySelector('[data-act=default]').onclick=()=>{state.ids=DEFAULT_IDS.slice();save();build();void refresh();syncDialog();};
   dialog.querySelector('[data-act=clear]').onclick=()=>{state.ids=[];save();build();syncDialog();};
   dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});}
  const all=[...catalog.values()],nav=dialog.querySelector('.mbo-nav'),list=dialog.querySelector('.mbo-list');nav.replaceChildren();list.replaceChildren();
  const navBtn=(g,text)=>{const b=el('button','',text);b.type='button';b.dataset.g=g;b.append(el('b'));b.onclick=()=>{navGroup=g;syncDialog();filterDialog();list.scrollTop=0;};nav.append(b);};
  navBtn('all',l10n('macroBoard.all'));
  for(const g of GROUPS){const items=all.filter(x=>groupOf(x.id)===g);if(!items.length)continue;navBtn(g,l10n('macroBoard.group.'+g));
   const sec=el('section','mbo-group'),h=el('h4','',l10n('macroBoard.group.'+g)),box=el('div','mbo-items');sec.dataset.g=g;h.append(el('span'));sec.append(h,box);
   for(const x of items){const row=el('button','mbo-item');row.type='button';row.dataset.id=x.id;row.title=x.name+' · '+x.id+(x.quote?'\n'+l10n('macroBoard.quoteOnly'):'');
    row.onclick=()=>{const on=!state.ids.includes(x.id);toggleItem(x.id,on);row.setAttribute('aria-pressed',String(on));counts();};
    row.dataset.find=(x.id+' '+x.name+' '+(x.aka||[]).join(' ')).toLowerCase().replace(/[\s·/._-]/g,'');
    row.append(el('i'),el('span','mbo-name',x.name),el('span','mbo-code',x.id));if(x.quote)row.append(el('span','mbo-tag',l10n('macroBoard.quoteTag')));box.append(row);}
   list.append(sec);}
  list.append(el('div','mbo-empty',l10n('macroBoard.none')));
  dialog.querySelector('.mbo-search').value='';
  // 3.2.11: showModal() also when it is already open: popout.mjs then restores the (possibly minimized) window and brings it forward
  dialog.showModal();syncDialog();filterDialog();if(focusSearch)dialog.querySelector('.mbo-search').focus();}
 add.onclick=()=>void openOptions(true);gear.onclick=()=>void openOptions(false);
 // info/quote let the symbol details panel show the right currency and the previous close for items that are not in the bookmarks
 const api={show(){layout();void refresh();restart();},openOptions,info:id=>catalog.get(id)||null,quote:id=>quotes.get(id)||null};
 // 3.2.10 bug fix: when the app starts with 지표 already open, no tab click calls show(), so the cards stayed empty. Becoming visible
 // (the tab gets a size) now loads them too.
 new ResizeObserver(()=>{if(state.size==='auto')layout();if(shown()&&Date.now()-lastRefresh>state.refresh*1000)api.show();}).observe(tab);
 // 4.1.0: a FRED key was saved or removed (financial-options.mjs): forget the answers without it, and put the main cards on the board
 document.addEventListener('fred:key',e=>void (async()=>{await loadCatalog();for(const id of catalog.keys())if(groupOf(id)==='economy'){quotes.delete(id);charts.delete(id);}
  if(e.detail?.added){const fresh=ECONOMY_IDS.filter(id=>catalog.has(id)&&!state.ids.includes(id));if(!state.ids.some(id=>groupOf(id)==='economy')){state.ids=[...fresh,...state.ids];save();}build();syncDialog();}
  else layout();void refresh();})());
 build();void loadCatalog();
 setTimeout(()=>{if(shown())api.show();},0);
 return api;
}
