import {createCompassDashboard} from './compass-dashboard.mjs';
import {embedded} from './embed-bridge.mjs';
import {createBreadthPanel} from './breadth-panel.mjs';
// inside the main window's tab the page is a frame: it has to be as tall as its content while a picture is taken
const hostTab=embedded?window.parent.compassTab:null;
const grow=async()=>{if(!hostTab)return;for(let i=0;i<2;i++){hostTab.capture(Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)+40);await nextFrame();}};
import {createBreadthPage} from './compass-breadth.mjs';
import {createSectorComparePage} from './compass-sector-compare.mjs';
import {sentimentReference,selectedCompassDate} from './compass-freshness.mjs';
import {compassPacksShown} from './market-data.mjs';
import {compassFilterButton} from './compass-filter-ui.mjs';
import {t as l10n,language} from "./i18n.mjs";
import {withSectorPacks} from './compass-filter.mjs';
import {call} from './toss-feed.mjs';import {observeTones} from './market-tone.mjs';import {initSectorRotation} from './sector-rotation.mjs';import {initMarketState} from './market-state-ui.mjs';
const RATING={'extreme fear':l10n("ui.1831b8a51c91"),fear:l10n("ui.904b7f38255f"),neutral:l10n("ui.6640f095550b"),greed:l10n("ui.a58e2086b61c"),'extreme greed':l10n("ui.838a57c3f1cf")};
function sentimentRow(label,value,note){const row=document.createElement('div');row.className='market-stat';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;row.append(a,b);if(note){const c=document.createElement('small');c.textContent=note;row.append(c);}return row;}
// 변동성·시장 심리 카드에 CNN 공포·탐욕 지수 한 줄과 AAII 링크를 붙인다. 카드가 다시 그려져도 같은 줄을 되돌려 놓는다.
function sentimentExtras(strip){
 const box=strip.querySelector('.market-vix');if(!box)return null;
 let fear=sentimentRow(l10n("ui.b6f375d50433"),l10n("ui.c78656b44510"));
 const link=document.createElement('button');link.type='button';link.className='market-link';link.textContent=l10n("ui.578c71bbb54c");link.title=l10n("ui.2076a9a49cca");link.onclick=()=>void call('openLink',{id:'aaii'}).catch(()=>{});
 const place=()=>{if(fear.parentElement!==box)box.append(fear);if(link.previousElementSibling!==box)box.after(link);};
 new MutationObserver(place).observe(box,{childList:true});place();
 let latest=null,loadError='';
 const paintFear=()=>{const f=latest,asOf=document.querySelector('#marketView')?.dataset.asOf||window.lastCompassDate,ref=sentimentReference(f,asOf);
  const next=f?sentimentRow(l10n("ui.b6f375d50433")+(ref.mismatch?' ('+l10n('en103.verdict.refMismatch')+')':''),String(Math.round(f.score)),(RATING[f.rating.toLowerCase()]||f.rating)+' · '+(f.stale?l10n('en103.verdict.savedValue')+' · ':'CNN · ')+ref.note+' · '+l10n("ui.52fff499e002")+Math.round(f.previousClose)+l10n("ui.2ce699b9a163")+Math.round(f.week)+l10n("ui.503a805a59eb")+Math.round(f.month)):sentimentRow(l10n("ui.b6f375d50433"),'—',loadError||l10n("ui.f7ef9d44b1b3"));fear.replaceWith(next);fear=next;place();};
 document.addEventListener('compass:market',paintFear);
 const load=async force=>{try{const {fearGreed,errors={}}=await call('marketSentiment',{force});latest=fearGreed;loadError=errors.fearGreed||'';}catch(e){latest=null;loadError=e.message;}paintFear();};
 void load(false);return {reload:()=>load(true)};
}
// ---- 캡처 · AI 분석 ----------------------------------------------------------------
const CAMERA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h4l2-2h4l2 2h4v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>';
let toastTimer=0;
function toast(message){let el=document.querySelector('.compass-toast');if(!el){el=document.createElement('div');el.className='compass-toast';el.setAttribute('role','status');document.body.append(el);}el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},5000);}
const nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
// 4.0.14 (user): every picture says what it shows and when — a line on top (나침반 · 탭 · 팩/유니버스 · 묶음 · 필터)
// and one at the bottom (기준일, 캡처 시각 with the time zone, Penny Chart), like TradingView's heatmap shots.
function stampTime(d=new Date()){const p=n=>String(Math.abs(n)).padStart(2,'0'),o=-d.getTimezoneOffset();return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds())+' GMT'+(o<0?'-':'+')+p(Math.trunc(o/60))+':'+p(o%60);}
function stampText(page){
 const q=s=>document.querySelector(s),txt=e=>(e?.textContent||'').replace(/\s+/g,' ').trim();
 const top=[l10n('compass.stampTitle'),txt(q('[data-page="'+page+'"]'))];
 if(page==='heatmap'){top.push(txt(q('.cmp-map select')?.selectedOptions?.[0]));const g=q('.cmp-group-toggle button[aria-pressed="true"]');if(g)top.push(txt(g));}
 else{const pack=txt(q('.market-pack')?.selectedOptions?.[0]);if(pack)top.push(pack);}
 const f=q('.market-filter.is-on');if(f)top.push(f.title||txt(f));
 const asOf=q('#marketView')?.dataset.asOf||window.lastCompassDate||'';
 const bottom=[asOf?l10n('compass.stampAsOf',{date:asOf}):'',l10n('compass.stampAt',{time:stampTime()}),'Penny Chart'].filter(Boolean);
 return {top:top.filter(Boolean).join(' · '),bottom:bottom.join(' · ')};
}
function addStamps(page,before,after){
 const s=stampText(page),mk=(cls,text)=>{const d=document.createElement('div');d.className='compass-stamp '+cls;d.textContent=text;return d;};
 const head=mk('is-head',s.top),foot=mk('is-foot',s.bottom);before.before(head);after.after(foot);
 return {head,foot,remove:()=>{head.remove();foot.remove();}};
}
// 현재 판정부터 섹터 흐름까지(자세히 보기·설정은 제외)를 한 장으로. 스크롤되는 영역은 잠시 펼쳐서 찍는다.
async function withCaptureRect(work){
 const root=document.documentElement;root.classList.add('capturing');let stamps=null;
 try{window.scrollTo(0,0);document.querySelector('.compass-pages')?.scrollTo(0,0);await nextFrame();
  const warning=document.querySelector('.market-freshness'),first=warning&&!warning.hidden?warning:document.querySelector('.market-overview');
  stamps=addStamps('market',first,document.querySelector('.rotation-stage'));await nextFrame();await grow();
  const a=stamps.head.getBoundingClientRect(),b=stamps.foot.getBoundingClientRect(),pad=14;
  const rect={x:0,y:Math.max(0,a.top-pad),width:root.clientWidth,height:Math.ceil(b.bottom-a.top+pad*2),};
  return await work({...rect,});
 }finally{stamps?.remove();root.classList.remove('capturing');hostTab?.capture(0);}
}
async function captureImage(mode){
 try{
  const out=await withCaptureRect(rect=>call('captureChart',{kind:mode,rect,beyond:true,name:'market-compass',dir:'desktop'}));
  toast(mode==='copy'?l10n("ui.e9f0535fbbb1")+out.width+'×'+out.height+')':l10n("ui.cf4d7b02254d")+out.file);
 }catch(e){toast(l10n("ui.daee48dd5fa7")+e.message);}
}
// 4.0.14 (user): "전체 캡처" — a new folder on the Desktop with 5 pictures: 시장 판정, 히트맵 x2 (섹터 › 종목, 섹터 › 산업 › 종목),
// 마켓 브레드스, 섹터 비교. Each page is shown in turn and taken whole (past the window edge); the page and the heatmap
// grouping the user had are put back afterwards.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function pageRect(id){
 const root=document.documentElement;window.scrollTo(0,0);document.querySelector('.compass-pages')?.scrollTo(0,0);await nextFrame();
 await grow();const el=document.getElementById(id),r=el.getBoundingClientRect(),pad=12,top=Math.max(0,r.top);
 return {x:0,y:top,width:root.clientWidth,height:Math.ceil(Math.max(r.height,el.scrollHeight)+pad)};
}
async function captureAll(){
 const pad=n=>String(n).padStart(2,'0'),d=new Date(),folder=l10n('compass.allFolder')+' '+d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+'-'+pad(d.getMinutes())+'-'+pad(d.getSeconds());
 const page=document.body.dataset.compassPage||'market',groups=[...document.querySelectorAll('.cmp-group-toggle button[data-group]')],group0=groups.find(b=>b.getAttribute('aria-pressed')==='true');
 const shots=[['market','1-market-verdict'],...(groups.length?groups.slice(0,2).map((b,i)=>['heatmap',(2+i)+'-heatmap-'+(b.dataset.group||i),b]):[['heatmap','2-heatmap']]),['breadth','4-breadth'],['sectors','5-sector-compare']];
 let saved=0,file='';toast(l10n('compass.allBusy'));
 try{
  for(const [p,name,groupBtn] of shots){
   window.setCompassPage(p);if(groupBtn)groupBtn.click();await nextFrame();await wait(p==='heatmap'?900:600);
   const root=document.documentElement;root.classList.add('capturing');
   let stamps=null;
   try{if(p!=='market'){const el=document.getElementById({heatmap:'compassHeatmapPage',breadth:'compassBreadthPage',sectors:'compassSectorsPage'}[p]);el.classList.add('has-stamp');stamps=addStamps(p,el.firstElementChild,el.lastElementChild);await wait(p==='heatmap'?500:150);}
    const rect=p==='market'?null:await pageRect({market:'compassMarketPage',heatmap:'compassHeatmapPage',breadth:'compassBreadthPage',sectors:'compassSectorsPage'}[p]);
    const out=p==='market'?await withCaptureRect(r=>call('captureChart',{kind:'save',rect:r,beyond:true,name,dir:'desktop',folder})):await call('captureChart',{kind:'save',rect,beyond:true,name,dir:'desktop',folder});
    file=out.file;saved++;}
   finally{stamps?.remove();document.querySelectorAll('.has-stamp').forEach(e=>e.classList.remove('has-stamp'));root.classList.remove('capturing');hostTab?.capture(0);}
  }
  toast(l10n('compass.allDone',{n:saved,folder:file.replace(/[\\/][^\\/]*$/,'')}));
 }catch(e){toast(l10n("ui.daee48dd5fa7")+e.message+(saved?' ('+saved+'/'+shots.length+')':''));}
 finally{if(group0&&group0.getAttribute('aria-pressed')!=='true')group0.click();window.setCompassPage(page);}
}
const cellText=el=>(el?.innerText||'').replace(/\s+/g,' ').trim();
function statLines(root){return [...root.querySelectorAll('.market-stat')].map(r=>{const [l,v,n]=[...r.children].map(cellText);return '- '+l+': '+v+(n?' ('+n+')':'');});}
function compassSummary(){
 const q=s=>document.querySelector(s),lines=[];
 lines.push(l10n("ui.16968d23981d")+cellText(q('.market-state'))+' — '+cellText(q('.market-reason')),cellText(q('.market-coverage')),cellText(q('.market-freshness')),'',...statLines(q('.market-glance')));
 for(const sec of document.querySelectorAll('.compass-market-strip>section')){lines.push('','['+cellText(sec.querySelector('h3'))+']',...statLines(sec));}
 const rows=[...document.querySelectorAll('#campusTab tbody tr')].map(tr=>[...tr.children].slice(1).map(cellText).join(' | '));
 lines.push('',l10n("ui.45e4ddc2cc3f")+cellText(q('.rotation-status')),l10n("ui.5b70a9f5e0ad"),...rows);
 return lines.join('\n');
}
async function sendToAi(button){
 button.disabled=true;const label=button.textContent;button.textContent=l10n("ui.68b31b7d25c5");
 try{
  const summary=compassSummary();
  const text=l10n("ui.6018b89b0297")+'\n'
   +l10n("ui.88c7597a05a2")+l10n("ui.76d06aa394a4")+l10n("ui.8ec7f1b4046f")+'\n'
   +l10n("ui.4405209b5775")+'\n\n'+summary;
  let image=null;try{image=(await withCaptureRect(rect=>call('captureData',{rect,beyond:true}))).base64;}catch{}
  await call('compassSendAi',{text,image,name:'market-compass.png'});if(hostTab)window.parent.homeView?.hide();
  toast(l10n("ui.ecbe7bc67fa7")+(image?'':l10n("ui.69c52cd468a7")));
 }catch(e){toast(l10n("ui.61d48269762c")+e.message);}
 finally{button.disabled=false;button.textContent=label;}
}
function captureMenu(anchor){
 document.querySelector('.compass-menu')?.remove();
 const menu=document.createElement('div');menu.className='compass-menu';menu.setAttribute('role','menu');
 const close=()=>{menu.remove();document.removeEventListener('pointerdown',away,true);document.removeEventListener('keydown',esc,true);};
 const away=e=>{if(!menu.contains(e.target)&&!anchor.contains(e.target))close();},esc=e=>{if(e.key==='Escape'){e.preventDefault();close();anchor.focus();}};
 for(const [mode,label] of [['copy',l10n("ui.c751699257f7")],['save',l10n("ui.94ab6d0e2786")],['all',l10n('compass.all')]]){const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;if(mode==='all')b.title=l10n('compass.allHint');b.onclick=()=>{close();void(mode==='all'?captureAll():captureImage(mode));};menu.append(b);}
 document.body.append(menu);const r=anchor.getBoundingClientRect();menu.style.top=(r.bottom+6)+'px';menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';
 document.addEventListener('pointerdown',away,true);document.addEventListener('keydown',esc,true);menu.querySelector('button').focus();
}
function addActionButtons(){
 const update=document.querySelector('.market-update');if(!update)return;
 const ai=document.createElement('button');ai.type='button';ai.className='market-ai';ai.textContent=l10n("ui.f0cdeb7fc13d");ai.title=l10n("ui.303633c8592a");ai.onclick=()=>void sendToAi(ai);
 const shot=document.createElement('button');shot.type='button';shot.className='market-capture';shot.innerHTML=CAMERA;shot.title=l10n("ui.d940bd13e9e5");shot.setAttribute('aria-label',l10n("ui.62fd523905a3"));const openMenu=e=>{e.preventDefault();e.stopPropagation();captureMenu(shot);};shot.onclick=openMenu;shot.oncontextmenu=openMenu;
 // 3.3.7 (user): sector / stock filter
 const filter=compassFilterButton();
 update.before(filter,ai,shot);
 const pack=document.querySelector('.market-pack'),progress=document.querySelector('.market-progress');if(pack&&progress)pack.after(progress);
}
export function arrangeCompass(){const q=s=>document.querySelector(s),market=q('#marketView'),details=q('.compass-market-detail-body');const strip=document.createElement('div');strip.className='compass-market-strip';market.querySelector('.market-overview').after(strip);const indexCard=market.querySelector('.market-index-card');if(indexCard)strip.append(indexCard);const metricGrid=market.querySelector('.market-metric-grid');if(metricGrid){strip.append(...metricGrid.children);metricGrid.remove();}strip.addEventListener('mouseover',e=>{const s=e.target.closest?.('small');if(s&&!s.title)s.title=s.textContent;});window.compassSentiment=sentimentExtras(strip);const notes=market.querySelector('.market-notes');if(notes)details.append(notes);const rule=market.querySelector('.market-rule-form');if(rule)q('.compass-rule-settings').append(rule);const oldRules=market.querySelector('.market-settings');if(oldRules)oldRules.remove();const controls=q('#campusTab .rotation-controls');if(controls){q('.compass-visual-settings').append(controls);q('#campusTab .compass-settings').hidden=true;}const exportButton=market.querySelector('.market-export');if(exportButton){exportButton.hidden=false;q('.compass-visual-settings').append(exportButton);}}
const dashboard=createCompassDashboard(document.querySelector('#compassDashboard'),{full:true});
const heatmapPage=document.querySelector('#compassHeatmapPage');heatmapPage.classList.add('cmp-dashboard');heatmapPage.append(dashboard.map);dashboard.restore();
const PAGE_KEY='desktop.compass.page.v1',pageIds={market:'compassMarketPage',heatmap:'compassHeatmapPage',breadth:'compassBreadthPage',sectors:'compassSectorsPage'};
// 3.3.23 (user): 마켓 브레드스 tab, computed from the same compass:market data
window.compassBreadthPage=createBreadthPage(document.querySelector('#compassBreadthPage'));
{const b=createBreadthPanel(document.querySelector('#compassBreadthPage'),{alerts:false}).get('breadth');b.hidden=false;b.className='brd-signals';} // 4.2.0 (user): the breadth signals of the side tab
window.compassSectorPage=createSectorComparePage(document.querySelector('#compassSectorsPage'));
window.setCompassPage=page=>{if(page==='summary')page='market';if(!Object.hasOwn(pageIds,page))return;for(const [key,id]of Object.entries(pageIds))document.getElementById(id).hidden=key!==page;for(const tab of document.querySelectorAll('[data-page]')){const active=tab.dataset.page===page;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}document.body.dataset.compassPage=page;try{localStorage.setItem(PAGE_KEY,page);}catch{}};
const tabs=[...document.querySelectorAll('[data-page]')];tabs.forEach((tab,i)=>{tab.onclick=()=>window.setCompassPage(tab.dataset.page);tab.onkeydown=e=>{const next=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:null;if(next!==null){e.preventDefault();tabs[next].click();tabs[next].focus();}};});
let savedPage;try{savedPage=localStorage.getItem(PAGE_KEY);}catch{}
const requestedPage=window.__compassPage||new URLSearchParams(location.search).get('page');window.setCompassPage(Object.hasOwn(pageIds,requestedPage)?requestedPage:Object.hasOwn(pageIds,savedPage)?savedPage:'market');
let dashboardTimer,latestDashboard;document.addEventListener('compass:market',e=>{latestDashboard=e.detail;if(!dashboardTimer)dashboardTimer=setTimeout(()=>{dashboardTimer=null;dashboard.update(latestDashboard,{publish:true});},180);});
window.ready=(async()=>{const context=await call('compassContext');window.desktopWindow=await call('getWindowContext');const provider=context.provider||'free';window.compass=initSectorRotation({host:document.querySelector('#rotationView'),standalone:true,provider});document.querySelector('#campusTab .campus-heading h2').textContent=l10n("ui.9781d28e0db1");window.marketState=initMarketState(document.querySelector('#marketView'),{provider,packs:withSectorPacks(compassPacksShown(context.packs),language)});document.querySelector('#rotationView').addEventListener('compass:date',e=>{window.lastCompassDate=e.detail.date;window.marketState.setDate(selectedCompassDate(e.detail),{historical:e.detail.historical});});arrangeCompass();addActionButtons();{/* 3.3.9 (user): the pack list and buttons sit in the window header, so the heatmap page shows them too */const header=document.querySelector('.compass-app-header'),actions=document.querySelector('.market-actions');if(header&&actions)header.append(actions);if(embedded&&actions){const b=document.createElement('button');b.type='button';b.className='compass-popout';b.textContent=l10n('compass.popout');b.title=l10n('compass.popoutHint');b.onclick=()=>void window.tossDesk.openCompass({page:document.body.dataset.compassPage});actions.append(b);}}observeTones(document.querySelector('#marketView'));document.querySelector('.market-update').addEventListener('click',()=>{void window.compass.refresh(true);window.compassSentiment?.reload();});window.compass.activate();window.marketState.activate();document.querySelector('.compass-window-version').textContent=context.version||'';})();
// 3.2.101: the loading screen stays until the window is set up and the market page has drawn something (at most 12 s),
// so the first thing people see is not a half-built page.
// 3.2.101 (user): the verdict needs every stock of the pack, so the cover stays until the local daily read reaches N/N
// (market-state-ui sends compass-local-progress). 4.0.14 (user): no N/M count, only the loading text and the moving bar. No read within 4 s of ready: hide.
{const cover=document.querySelector('#compassLoading');if(cover){let gone=false,seen=false;const hide=()=>{if(gone)return;gone=true;setTimeout(()=>{cover.classList.add('is-done');setTimeout(()=>cover.remove(),400);},Math.max(0,700-performance.now()));};
 // 3.3.3 (user): open at once. When the market page can show the last saved verdict, the cover goes now and the
 // local read goes on behind it (the page says it is the saved verdict until the read finishes and replaces it).
 document.addEventListener('compass:market',e=>{if(!gone&&e.detail?.freshness?.saved&&e.detail?.result?.ready)requestAnimationFrame(hide);});
 addEventListener('compass-local-progress',e=>{if(gone)return;seen=true;const d=e.detail||{};if(d.done||(d.total&&d.checked>=d.total))return requestAnimationFrame(hide);});
 setTimeout(hide,180000);window.ready.then(()=>setTimeout(()=>{if(!seen)hide();},4000),hide);}}
