import {t as l10n,language} from './i18n.mjs';
import {call} from './toss-feed.mjs';
import {openKeyPage} from './key-offer.mjs';
// 3.2.69: the 코인흐름 sub-tab. One coin, the last 7 days hourly, as small charts in a grid that reflows with the panel width
// (same idea as the 지표 cards). Data comes from coin-flow.cjs; cards that need a Coinalyze key say so instead of staying empty.
const KEY='desk.coinFlow.v1',COINS=['BTC','ETH','SOL','XRP','DOGE'];
const CARDS=[['premium','cb'],['cbSpotCvd','cb'],['bnFutCvd','bn'],['bnSpotCvd','bn'],['hlFutCvd','hl'],['hlSpotCvd','hl'],['oi',''],['liq',''],['funding','']];
const LOOK_TEXT={ko:{look:'보기',show:'보일 차트',height:'차트 높이',cols:'한 줄 칸 수',line:'선 굵기',marks:'표시',axis:'위아래 값',zero:'0 기준선',reset:'기본값으로',small:'작게',normal:'보통',large:'크게',huge:'아주 크게',auto:'자동',thin:'얇게',thick:'굵게'},
 en:{look:'View',show:'Charts',height:'Chart height',cols:'Columns',line:'Line width',marks:'Show',axis:'High / low values',zero:'Zero line',reset:'Reset',small:'Small',normal:'Normal',large:'Large',huge:'Extra large',auto:'Auto',thin:'Thin',thick:'Thick'}};
const L=()=>LOOK_TEXT[language==='en'?'en':'ko'];
const STYLE=`
#coinFlowTab{padding:4px 4px 12px}
.cf-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px}
.cf-head h3{margin:0;font-size:13px;font-weight:600;color:#ededed}
.cf-head small{color:#85858b;font-size:11px}
.cf-coins{display:inline-flex;border:1px solid #2e2e2e;border-radius:6px;overflow:hidden}
.cf-coins button{border:0;background:transparent;color:#9a9a9a;font-size:11px;padding:4px 8px;cursor:pointer}
.cf-coins button+button{border-left:1px solid #2e2e2e}
.cf-coins button.on{background:#2a2a2a;color:#f0f0f0}
.cf-sp{flex:1}
.cf-btn{border:1px solid #2e2e2e;border-radius:6px;background:transparent;color:#a1a1a6;font-size:11px;padding:4px 8px;cursor:pointer}
.cf-btn:hover,.cf-coins button:hover{color:#ededed}
.cf-key{margin:0 0 8px;padding:8px 12px;border:1px solid #262626;border-radius:8px;background:#151515;font-size:12px;color:#a1a1a6}
.cf-key p{margin:0 0 8px;line-height:1.5}
.cf-key .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cf-key input{flex:1;min-width:140px;background:#1d1d1f;color:#e4e4e7;border:1px solid rgba(237,237,237,.12);border-radius:6px;padding:4px 8px;font-size:12px}
.cf-key .cf-get{border-color:transparent;color:#7aa7e0}
.cf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:0;border-top:1px solid #222}
.cf-card{position:relative;padding:8px 12px 8px;border-bottom:1px solid #222;border-right:1px solid #222;min-width:0}
.cf-card h4{margin:0 0 4px;font-size:12px;font-weight:500;color:#d4d4d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-card[data-venue=cb] h4{color:#93b4e6}.cf-card[data-venue=bn] h4{color:#8fd3c0}.cf-card[data-venue=hl] h4{color:#e3c27a}
.cf-card .cf-now{float:right;margin-left:8px;font-size:11px;color:#a1a1a6;font-variant-numeric:tabular-nums}
.cf-card svg{display:block;width:100%;height:var(--cf-h,96px);overflow:visible}
.cf-look{margin:0 0 8px;padding:10px 12px;border:1px solid #262626;border-radius:8px;background:#151515;font-size:12px;color:#a1a1a6;display:grid;gap:8px}
.cf-look .row{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap}.cf-look .row>b{min-width:64px;font-weight:500;color:#d4d4d8}
#coinFlowTab .cf-look label{display:inline-flex!important;flex:none!important;width:auto!important;gap:4px;align-items:center;cursor:pointer;white-space:nowrap;margin:0}#coinFlowTab .cf-look input[type=checkbox]{width:auto!important;flex:none!important;margin:0}#coinFlowTab .cf-look select{width:auto!important;flex:none!important}.cf-look select{background:#1d1d1f;color:#e4e4e7;border:1px solid rgba(237,237,237,.12);border-radius:6px;padding:2px 6px;font-size:12px}
.cf-grid.cols-1{grid-template-columns:1fr}.cf-grid.cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.cf-grid.cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.cf-card .cf-src{margin-top:2px;font-size:10.5px;color:#6b6b70;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;height:96px;color:#6b6b70;font-size:11.5px;text-align:center}
.cf-axis{fill:#85858b;font-size:9.5px;font-variant-numeric:tabular-nums}
.cf-grid-line{stroke:#2a2a2a;stroke-width:1}.cf-zero{stroke:#4a4a4a;stroke-dasharray:3 3}
.cf-hover{stroke:#6b6b70;stroke-width:1}
`;
// 3.2.87: 보기 options (the panel's own settings box): which cards, chart height, columns, line width, axis numbers
const LOOK_DEFAULT={hide:[],height:96,cols:'auto',line:1.4,axis:true,zero:true};
let look={...LOOK_DEFAULT};
const ns='http://www.w3.org/2000/svg';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const sv=(tag,attrs={})=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;};
function money(v){if(!Number.isFinite(v))return '—';const a=Math.abs(v),s=v<0?'-':v>0?'+':'';return s+(a>=1e9?(a/1e9).toFixed(2)+'B':a>=1e6?(a/1e6).toFixed(2)+'M':a>=1e3?(a/1e3).toFixed(2)+'K':a.toFixed(0));}
const fmt=(v,unit)=>unit==='%'?(Number.isFinite(v)?v.toFixed(4)+'%':'—'):money(v);
const stamp=t=>{const d=new Date(t);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':00';};
const COLOR={cb:'#7f9fd6',bn:'#7cc4b0',hl:'#d9b56a','':'#8fb8b0'};
// one small chart: max on top, min at the bottom, a dashed zero line when zero is in range, three time labels
function draw(svg,s,venue,from,to,now){svg.replaceChildren();const W=svg.clientWidth||260,Hh=look.height,L=look.axis?48:6,B=16,T=6,w=W-L-4,h=Hh-B-T;svg.setAttribute('viewBox',`0 0 ${W} ${Hh}`);
 const pts=s.points||[],down=s.down||[];if(!pts.length&&!down.length)return;
 const vals=[...pts.map(p=>p.v),...down.map(p=>-p.v)].filter(Number.isFinite);let lo=Math.min(...vals),hi=Math.max(...vals);
 if(s.kind!=='line'){lo=Math.min(lo,0);hi=Math.max(hi,0);}if(s.kind==='liq'){const m=Math.max(Math.abs(lo),Math.abs(hi))||1;lo=-m;hi=m;}if(hi===lo){hi+=1;lo-=1;}
 const x=t=>L+(t-from)/Math.max(1,to-from)*w,y=v=>T+(hi-v)/(hi-lo)*h;
 svg.append(sv('line',{x1:L,x2:L+w,y1:T,y2:T,class:'cf-grid-line'}),sv('line',{x1:L,x2:L+w,y1:T+h,y2:T+h,class:'cf-grid-line'}));
 if(look.zero&&lo<0&&hi>0)svg.append(sv('line',{x1:L,x2:L+w,y1:y(0),y2:y(0),class:'cf-zero'}));
 const label=(v,yy)=>{const t=sv('text',{x:L-4,y:yy+3,'text-anchor':'end',class:'cf-axis'});t.textContent=fmt(v,s.unit);svg.append(t);};if(look.axis){label(hi,T);label(lo,T+h);}
 const tick=w<210?t=>stamp(t).slice(0,5):stamp;for(const[t,a]of[[from,'start'],[(from+to)/2,'middle'],[to,'end']]){const e=sv('text',{x:x(t),y:Hh-3,'text-anchor':a,class:'cf-axis'});e.textContent=tick(t);svg.append(e);}
 const step=Math.max(1,w/Math.max(1,(to-from)/36e5)),bw=Math.max(1,step*.7);
 if(s.kind==='line'){const d=pts.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');svg.append(sv('path',{d,fill:'none',stroke:COLOR[venue],'stroke-width':look.line,'stroke-linejoin':'round'}));}
 else{const bar=(p,v,c)=>{const y0=y(0),y1=y(v);svg.append(sv('rect',{x:(x(p.t)-bw/2).toFixed(1),y:Math.min(y0,y1).toFixed(1),width:bw.toFixed(1),height:Math.max(.5,Math.abs(y1-y0)).toFixed(1),fill:c}));};
  const wide=s.kind==='bar'&&pts.length<60;const bw2=wide?Math.max(2,w/Math.max(1,pts.length)*.6):bw;
  for(const p of pts){const c=s.kind==='liq'?'#6fb59d':p.v>=0?'#6fb59d':'#c06a8a';if(wide){const y0=y(0),y1=y(p.v);svg.append(sv('rect',{x:(x(p.t)-bw2/2).toFixed(1),y:Math.min(y0,y1).toFixed(1),width:bw2.toFixed(1),height:Math.max(.5,Math.abs(y1-y0)).toFixed(1),fill:c}));}else bar(p,p.v,c);}
  for(const p of down)bar(p,-p.v,'#c06a8a');}
 // hover: a thin vertical line and the value at that hour in the card header
 const hover=sv('line',{y1:T,y2:T+h,class:'cf-hover',visibility:'hidden'});svg.append(hover);
 svg.onpointermove=e=>{const r=svg.getBoundingClientRect(),t=from+(e.clientX-r.left-L)/w*(to-from);let best=null;for(const p of pts)if(!best||Math.abs(p.t-t)<Math.abs(best.t-t))best=p;if(!best)return;
  hover.setAttribute('x1',x(best.t));hover.setAttribute('x2',x(best.t));hover.setAttribute('visibility','visible');const dn=down.find(p=>p.t===best.t);now.textContent=stamp(best.t)+' · '+(s.kind==='liq'?'▲'+money(best.v).replace('+','')+' ▼'+money(dn?.v||0).replace('+',''):fmt(best.v,s.unit));};
 svg.onpointerleave=()=>{hover.setAttribute('visibility','hidden');now.textContent=now.dataset.last||'';};}
export function createCoinFlowPanel(parking){
 const style=document.createElement('style');style.textContent=STYLE;document.head.append(style);
 const section=el('section','dock-tool-view');section.id='coinFlowTab';section.hidden=true;section.setAttribute('aria-label',l10n('coinFlow.title'));parking.append(section);
 let state={coin:'BTC'};try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(COINS.includes(v.coin))state.coin=v.coin;if(v.look&&typeof v.look==='object')look={...LOOK_DEFAULT,...v.look,hide:Array.isArray(v.look.hide)?v.look.hide.filter(x=>typeof x==='string'):[]};}catch{}
 state.look=look;
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}};
 const head=el('div','cf-head'),title=el('h3',null,l10n('coinFlow.title')),range=el('small',null,l10n('coinFlow.range')),coins=el('div','cf-coins'),sp=el('span','cf-sp'),when=el('small'),refresh=el('button','cf-btn',l10n('coinFlow.refresh')),keyBtn=el('button','cf-btn');
 refresh.type=keyBtn.type='button';coins.setAttribute('role','group');
 for(const c of COINS){const b=el('button',null,c);b.type='button';b.dataset.coin=c;b.onclick=()=>{state.coin=c;save();paintCoins();void load();};coins.append(b);}
 const lookBtn=el('button','cf-btn',L().look);lookBtn.type='button';lookBtn.setAttribute('aria-expanded','false');
 head.append(title,coins,range,sp,when,refresh,lookBtn,keyBtn);
 const keyBox=el('div','cf-key');keyBox.hidden=true;const hint=el('p',null,l10n('coinFlow.keyHint')),row=el('div','row'),input=el('input'),keySave=el('button','cf-btn',l10n('coinFlow.keySave')),keyDel=el('button','cf-btn',l10n('coinFlow.keyRemove')),link=el('button','cf-btn cf-get',l10n('coinFlow.keyGet')+' ↗'),msg=el('p');
 input.type='password';input.autocomplete='new-password';input.placeholder='API key';keySave.type=keyDel.type='button';link.type='button';link.onclick=()=>openKeyPage('coinalyzeKey').catch(e=>{msg.textContent=e.message;});msg.setAttribute('role','status');msg.style.margin='8px 0 0';
 row.append(input,keySave,keyDel,link);keyBox.append(hint,row,msg);
 const grid=el('div','cf-grid');
 const lookBox=el('div','cf-look');lookBox.hidden=true;
 section.append(head,keyBox,lookBox,grid);
 const cards=new Map();for(const[id,venue]of CARDS){const c=el('div','cf-card'),h=el('h4'),now=el('span','cf-now'),body=el('div'),src=el('div','cf-src');c.dataset.venue=venue;c.dataset.id=id;h.append(now,document.createTextNode(l10n('coinFlow.s.'+id)));c.append(h,body,src);grid.append(c);cards.set(id,{c,now,body,src,venue});}
 // 보기 box: every change is saved with the coin choice and repaints at once (no reload)
 function applyLook(){state.look=look;save();grid.className='cf-grid'+(look.cols!=='auto'?' cols-'+look.cols:'');grid.style.setProperty('--cf-h',look.height+'px');for(const[id,v]of cards)v.c.hidden=look.hide.includes(id);if(last)paint(last);}
 function buildLook(){const t=L();lookBox.replaceChildren();
  const show=el('div','row');show.append(el('b',null,t.show));for(const[id]of CARDS){const lab=el('label'),cb=el('input');cb.type='checkbox';cb.checked=!look.hide.includes(id);cb.onchange=()=>{look.hide=cb.checked?look.hide.filter(x=>x!==id):[...look.hide,id];applyLook();};lab.append(cb,document.createTextNode(l10n('coinFlow.s.'+id)));show.append(lab);}
  const pick=(name,key,opts)=>{const row=el('div','row'),sel=el('select');row.append(el('b',null,name));for(const[v,text]of opts){const o=el('option',null,text);o.value=String(v);sel.append(o);}sel.value=String(look[key]);sel.onchange=()=>{const v=sel.value;look[key]=key==='cols'?v:Number(v);applyLook();};row.append(sel);return row;};
  const tog=(name,key)=>{const lab=el('label'),cb=el('input');cb.type='checkbox';cb.checked=!!look[key];cb.onchange=()=>{look[key]=cb.checked;applyLook();};lab.append(cb,document.createTextNode(name));return lab;};
  const flags=el('div','row');flags.append(el('b',null,t.marks),tog(t.axis,'axis'),tog(t.zero,'zero'));
  const reset=el('button','cf-btn',t.reset);reset.type='button';reset.onclick=()=>{look={...LOOK_DEFAULT,hide:[]};buildLook();applyLook();};
  const foot=el('div','row');foot.append(reset);
  lookBox.append(show,pick(t.height,'height',[[72,t.small],[96,t.normal],[140,t.large],[200,t.huge]]),pick(t.cols,'cols',[['auto',t.auto],['1','1'],['2','2'],['3','3']]),pick(t.line,'line',[[1,t.thin],[1.4,t.normal],[2.2,t.thick]]),flags,foot);}
 lookBtn.onclick=()=>{lookBox.hidden=!lookBox.hidden;lookBtn.setAttribute('aria-expanded',String(!lookBox.hidden));if(!lookBox.hidden)buildLook();};
 const paintCoins=()=>{for(const b of coins.children)b.classList.toggle('on',b.dataset.coin===state.coin);};
 let keyed=false,busy=0,last=null,timer=0;
 const paintKey=()=>{keyBtn.textContent=l10n('coinFlow.key')+' · '+l10n(keyed?'coinFlow.keyOn':'coinFlow.keyOff');};
 keyBtn.onclick=()=>{keyBox.hidden=!keyBox.hidden;if(!keyBox.hidden)input.focus();};
 keySave.onclick=async()=>{try{await call('coinFlowConfigure',{apiKey:input.value});input.value='';msg.textContent=l10n('coinFlow.keyOn');keyed=true;paintKey();void load();}catch(e){msg.textContent=e.message;}};
 keyDel.onclick=async()=>{try{await call('coinFlowRemove');keyed=false;paintKey();msg.textContent=l10n('coinFlow.keyOff');void load();}catch(e){msg.textContent=e.message;}};
 refresh.onclick=()=>void load(true);
 function paint(data){for(const[id,{now,body,src,venue}]of cards){const s=data.series[id];body.replaceChildren();now.textContent='';now.dataset.last='';src.textContent='';
   if(!s)continue;
   if(!s.ok){const box=el('div','cf-empty');if(s.needKey){box.append(el('span',null,l10n('coinFlow.needKey')));const b=el('button','cf-btn',l10n('coinFlow.addKey'));b.type='button';b.onclick=()=>{keyBox.hidden=false;input.focus();};box.append(b);}else box.append(el('span',null,s.error||'—'));body.append(box);continue;}
   const svg=sv('svg');body.append(svg);const lastPt=s.points.at(-1);now.dataset.last=s.kind==='liq'?'':lastPt?fmt(lastPt.v,s.unit):'';now.textContent=now.dataset.last;src.textContent=s.source||'';
   requestAnimationFrame(()=>draw(svg,s,venue,data.from,data.to,now));}
  when.textContent=l10n('coinFlow.updated')+' '+new Date().toLocaleTimeString(language==='en'?'en-US':[], {hour:'2-digit',minute:'2-digit'});}
 async function load(){const id=++busy;when.textContent=l10n('coinFlow.loading');
  try{const st=await call('coinFlowStatus');keyed=!!st.configured;paintKey();const data=await call('coinFlowData',{coin:state.coin});if(id!==busy)return;last=data;paint(data);}
  catch(e){if(id===busy)when.textContent=e.message;}}
 const visible=()=>!section.hidden&&section.isConnected&&section.offsetParent!==null;
 const tick=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(visible())void load();tick();},60e3);};
 let lastWidth=0;new ResizeObserver(()=>{const w=grid.clientWidth;if(!last&&w&&visible())section._dockRefresh();if(last&&Math.abs(w-lastWidth)>4){lastWidth=w;paint(last);}}).observe(grid);
 section._dockRefresh=()=>{if(!last||Date.now()-(section._at||0)>55e3){section._at=Date.now();void load();}};
 paintCoins();paintKey();applyLook();tick();
 return new Map([['coinflow',section]]);
}
// the 코인흐름 tab is new: show it once in layouts saved before it existed (after 지표); after that it follows the user's tab settings
export function coinFlowTabPatch(state){
 const FLAG='desk.coinFlowTab.v1';try{if(localStorage.getItem(FLAG))return null;localStorage.setItem(FLAG,'1');}catch{return null;}
 if(!state||(state.panels||[]).includes('coinflow'))return null;
 const order=[...(state.panelOrder||[])].filter(k=>k!=='coinflow'),at=order.indexOf('macro');order.splice(at<0?order.length:at+1,0,'coinflow');
 return {panels:[...(state.panels||[]),'coinflow'],panelOrder:order,...(Array.isArray(state.panelAddable)?{panelAddable:[...new Set([...state.panelAddable,'coinflow'])]}:{})};
}
