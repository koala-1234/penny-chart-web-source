import {language} from './i18n.mjs';
// 3.3.30 옵션 매물대 레벨: a column right of the last bar with the options open interest (OI) or GEX per strike, summed over the
// chosen expiries, as horizontal bars at each strike's price; the call / put wall, max pain and gamma flip are marked inside it.
//   • Strikes are grouped (×1, 2, 5, 10 … of the strike step) so each bar is at least 6 px tall at the current zoom (binRows).
//   • OI view: call OI and put OI stacked per strike. GEX view: + GEX (calls) right of a centre line, − GEX (puts) left of it.
//   • GEX = Γ × OI × 100 × S² × 0.01 (dollars per 1 % move), calls +, puts − (assumed dealer positions); computed in options-chain.cjs.
//   • Data: options-chain.cjs in the main process (Yahoo options chain, cached 6 h), through window.tossDesk.optionsLevels.
//     US symbols only; Korean stocks and coins show "옵션 자료 없음" at the top of the column.
//   • The column is reserved as empty bar slots after the last bar, as the liquidation heatmap's profile does (liquidation-heatmap.mjs).
//   • A real indicator (picker, legend eye / settings / remove, saved with the layout); a canvas over the price pane paints it.
import {registerIndicator} from './vendor/openalgo-charts.mjs';
export const OPT_ID='options-levels';
const ko=()=>language!=='en',HEX=/^#[0-9a-f]{6}$/i,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const DEF={mode:'nearest',count:2,view:'oi',width:16,range:10,showCall:true,showPut:true,showPain:true,showFlip:true,summary:true,showFlow:true,
 callColor:'#ffe14a',putColor:'#b26bff',painColor:'#42a5f5',flipColor:'#f5f5f5'};   // max pain / flip colours kept apart from the usual orange / yellow / purple volume-node lines
// 4.1.0: yellow / purple, so the marks never look like the green / red candles or the last-price line (orange outside regular hours, session-price.mjs). The light style draws the same hues darker.
// A setting still on a default (the green / red of 4.0 too) follows the style; a colour the user picked is drawn as picked.
const LIGHT={callColor:'#8a6d00',putColor:'#7c3aed',painColor:'#1565c0',flipColor:'#374151'},OLD={callColor:['#26a69a','#ffb300'],putColor:['#ef5350']};
const lightUi=()=>typeof document!=='undefined'&&document.documentElement?.dataset?.style==='light';
export const themed=(cfg,isLight=lightUi())=>{const out={...cfg};for(const k of Object.keys(LIGHT)){const v=String(cfg[k]).toLowerCase();if(v===DEF[k]||OLD[k]?.includes(v))out[k]=isLight?LIGHT[k]:DEF[k];}return out;};
const INK={dark:{box:'rgba(16,20,28,.78)',tip:'rgba(16,20,28,.92)',edge:'rgba(255,255,255,.2)',text:'#d8d8d8',head:'#fff',msg:'rgba(230,230,230,.7)',mid:'rgba(200,200,210,.35)',hover:'rgba(255,255,255,.5)'},
 light:{box:'rgba(255,255,255,.9)',tip:'rgba(255,255,255,.96)',edge:'rgba(31,41,55,.25)',text:'#1f2937',head:'#000',msg:'rgba(31,41,55,.8)',mid:'rgba(31,41,55,.3)',hover:'rgba(31,41,55,.5)'}};
const W={
 ko:{name:'옵션 매물대 레벨',mode:'만기 고르기',nearest:'가까운 만기',monthly:'월물 (셋째 금요일)',count:'만기 개수',view:'막대',oi:'미결제약정 (OI)',gex:'감마 노출 (GEX)',
  width:'막대 칸 폭 (화면 %)',range:'행사가 범위 (현재가 ±%)',call:'콜월 표시',put:'풋월 표시',pain:'맥스페인 표시',flip:'감마 플립 표시',summary:'요약 줄 표시',flow:'추정 순프리미엄 표시 (넷플로우 대용)',flowL:'추정 순프리미엄',
  cc:'콜',pc:'풋',mc:'맥스페인',fc:'감마 플립',callWall:'콜월',putWall:'풋월',gexPlus:'+GEX',gexMinus:'−GEX',mp:'MP',flipL:'플립',
  total:'총 GEX',skew:'스큐',iv:'IV',none:'옵션 자료 없음 (미국 종목만)',noOi:'미결제약정(OI) 자료 없음 · Yahoo·Nasdaq 모두 OI를 주지 않음 · 잠시 뒤 다시 받음',skippedL:'OI 없는 만기 {n}개 건너뜀',loading:'옵션 불러오는 중…',fail:'옵션 자료를 받지 못함',stale:'이전 자료',
  src:'출처',widened:'범위 ±{r}%로 넓힘 (행사가 10개)',callOi:'콜 OI',putOi:'풋 OI',note:'Yahoo 지연 · OI 전일 기준'},
 en:{name:'Options levels',mode:'Expiries',nearest:'Nearest',monthly:'Monthly (3rd Friday)',count:'Number of expiries',view:'Bars',oi:'Open interest (OI)',gex:'Gamma exposure (GEX)',
  width:'Column width (% of pane)',range:'Strike range (± % of price)',call:'Show call wall',put:'Show put wall',pain:'Show max pain',flip:'Show gamma flip',summary:'Show summary lines',flow:'Show estimated net premium (net flow proxy)',flowL:'Est. net premium',
  cc:'Calls',pc:'Puts',mc:'Max pain',fc:'Gamma flip',callWall:'Call wall',putWall:'Put wall',gexPlus:'+GEX',gexMinus:'−GEX',mp:'MP',flipL:'Flip',
  total:'Total GEX',skew:'Skew',iv:'IV',none:'No options data (US only)',noOi:'No open interest from Yahoo or Nasdaq · retrying shortly',skippedL:'{n} expiries without OI skipped',loading:'Loading options…',fail:'Options data failed',stale:'old data',
  src:'Source',widened:'Range widened to ±{r}% (10 strikes)',callOi:'Call OI',putOi:'Put OI',note:'Yahoo delayed · OI from previous session'}};
const T=()=>W[ko()?'ko':'en'];
export const settingsOf=(raw={})=>({mode:raw.mode==='monthly'?'monthly':'nearest',count:Math.round(clamp(+raw.count||DEF.count,1,4)),view:raw.view==='gex'?'gex':'oi',
 width:clamp(+raw.width||DEF.width,8,40),range:clamp(Number.isFinite(+raw.range)?+raw.range:DEF.range,0,50),
 showCall:raw.showCall!==false,showPut:raw.showPut!==false,showPain:raw.showPain!==false,showFlip:raw.showFlip!==false,summary:raw.summary!==false,showFlow:raw.showFlow!==false,
 callColor:HEX.test(raw.callColor)?raw.callColor:DEF.callColor,putColor:HEX.test(raw.putColor)?raw.putColor:DEF.putColor,
 painColor:HEX.test(raw.painColor)?raw.painColor:DEF.painColor,flipColor:HEX.test(raw.flipColor)?raw.flipColor:DEF.flipColor});
registerIndicator({
 id:OPT_ID,name:T().name,category:'Volume',placement:'onchart',
 inputs:[
  {key:'view',type:'select',label:T().view,default:DEF.view,options:[{label:T().oi,value:'oi'},{label:T().gex,value:'gex'}]},
  {key:'mode',type:'select',label:T().mode,default:DEF.mode,options:[{label:T().nearest,value:'nearest'},{label:T().monthly,value:'monthly'}]},
  {key:'count',type:'number',label:T().count,default:DEF.count,min:1,max:4,step:1},
  {key:'width',type:'number',label:T().width,default:DEF.width,min:8,max:40,step:1},
  {key:'range',type:'number',label:T().range,default:DEF.range,min:0,max:50,step:1},
  {key:'showCall',type:'boolean',label:T().call,default:true},
  {key:'showPut',type:'boolean',label:T().put,default:true},
  {key:'showPain',type:'boolean',label:T().pain,default:true},
  {key:'showFlip',type:'boolean',label:T().flip,default:true},
  {key:'summary',type:'boolean',label:T().summary,default:true},
  {key:'showFlow',type:'boolean',label:T().flow,default:true},
  {key:'callColor',type:'color',label:T().cc,default:DEF.callColor},
  {key:'putColor',type:'color',label:T().pc,default:DEF.putColor},
  {key:'painColor',type:'color',label:T().mc,default:DEF.painColor},
  {key:'flipColor',type:'color',label:T().fc,default:DEF.flipColor}
 ],
 // the engine needs a plot; the column itself is painted by the overlay below
 plots:[{key:'none',type:'line',title:'OPT',style:{lineWidth:1}}],
 calc:bars=>({none:new Array(bars?.length||0).fill(null)})
});

// ---- pure helpers (tested by tools/qa-options-levels.cjs)
const fmtP=p=>(+(+p).toPrecision(6)).toLocaleString('en-US');
export const fmtGex=v=>{if(!Number.isFinite(v))return '–';const a=Math.abs(v),s=v<0?'−':'+';return s+(a>=1e9?(a/1e9).toFixed(2)+'B':a>=1e6?(a/1e6).toFixed(1)+'M':a>=1e3?(a/1e3).toFixed(0)+'K':a.toFixed(0));};
export const shortDate=d=>{const m=/^\d{4}-(\d\d)-(\d\d)/.exec(d||'');return m?(+m[1])+'/'+(+m[2]):'';};
// the marks inside the column: walls (by OI or by GEX, as the view), max pain per expiry (expiries sharing a strike share a mark), flip
export function markersOf(data,cfg=DEF){
 const t=T(),P=data?.profile,out=[];if(!P)return out;
 const gex=cfg.view==='gex',cw=gex?P.gexCallWall:P.oiCallWall,pw=gex?P.gexPutWall:P.oiPutWall;
 if(cfg.showCall&&Number.isFinite(cw))out.push({kind:'call',price:cw,color:cfg.callColor,text:(gex?t.gexPlus:t.callWall)+' '+fmtP(cw)});
 if(cfg.showPut&&Number.isFinite(pw))out.push({kind:'put',price:pw,color:cfg.putColor,text:(gex?t.gexMinus:t.putWall)+' '+fmtP(pw)});
 if(cfg.showPain){const by=new Map();for(const e of data.expiries||[])if(Number.isFinite(e.maxPain)){const d=by.get(e.maxPain)||[];d.push(shortDate(e.date));by.set(e.maxPain,d);}
  const many=(data.expiries||[]).length>1;for(const [k,d] of by)out.push({kind:'pain',price:k,color:cfg.painColor,text:t.mp+' '+fmtP(k)+(many?' ('+d.join('·')+')':'')});}
 if(cfg.showFlip&&Number.isFinite(P.flip))out.push({kind:'flip',price:P.flip,color:cfg.flipColor,text:t.flipL+' '+fmtP(Math.round(P.flip*10)/10)});
 return out;
}
// 4.1.0: premium traded over the chosen expiries, calls − puts. Not a true net flow: the chain does not say who started each trade.
export function flowOf(data){let c=0,p=0,v=0;for(const e of data?.expiries||[]){c+=+e.callPremium||0;p+=+e.putPremium||0;v+=(+e.callVol||0)+(+e.putVol||0);}return v>0?{call:c,put:p,net:c-p,volume:v}:null;}
const hm=iso=>{const d=new Date(iso||NaN);return Number.isNaN(+d)?'':String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
// the summary lines at the top of the column
export function summaryOf(data,cfg=DEF){
 const t=T(),P=data?.profile,e=data?.expiries?.[0];if(!data)return [];
 const lines=[(cfg.view==='gex'?'GEX':'OI')+' · '+(data.expiries||[]).map(x=>shortDate(x.date)).join('·')+(data.sources?.length?' · '+t.src+' '+data.sources.join('·'):'')+(data.stale?' ('+t.stale+')':'')];
 if(P)lines.push(t.total+' '+fmtGex(P.totalGex)+(Number.isFinite(P.flip)?' · '+t.flipL+' '+fmtP(Math.round(P.flip*10)/10):''));
 const flow=cfg.showFlow!==false?flowOf(data):null;
 if(flow)lines.push(t.flowL+' '+fmtGex(flow.net)+' ('+t.cc+' '+fmtGex(flow.call).slice(1)+' / '+t.pc+' '+fmtGex(flow.put).slice(1)+')'+(hm(data.fetchedAt)?' · '+hm(data.fetchedAt):''));
 if(data.rangeUsed>data.range)lines.push(t.widened.replace('{r}',+(+data.rangeUsed).toFixed(1)));
 if(data.skipped?.length)lines.push(t.skippedL.replace('{n}',data.skipped.length));
 if(e)lines.push(t.skew+' '+(Number.isFinite(e.skew25)?(e.skew25>0?'+':'')+e.skew25.toFixed(1)+'p':'–')+' · '+t.iv+' '+(Number.isFinite(e.atmIv)?e.atmIv.toFixed(1)+'%':'–'));
 return lines;
}
// the bar lengths (0..1) per row for the view: OI → call and put shares of the largest single side (drawn as a tree: puts left, calls right); GEX → signed share of the largest |GEX|
export function barsOf(P,view){
 const rows=P?.rows||[];if(view==='gex'){const m=Math.max(1e-9,...rows.map(r=>Math.abs(r.gex)));return rows.map(r=>({strike:r.strike,v:r.gex/m}));}
 const m=Math.max(1e-9,...rows.map(r=>Math.max(r.callOi,r.putOi)));return rows.map(r=>({strike:r.strike,c:r.callOi/m,p:r.putOi/m}));
}

// strikes grouped so each bar is at least minPx tall: the group size is the strike step × 1, 2, 5, 10, 20, 50 or 100 (the first
// whose height on screen reaches minPx); each group sums its strikes and sits at the middle of them. pxPerPrice: pixels per 1.0 of price.
export function binRows(rows,pxPerPrice,minPx=6){
 if(!rows?.length)return {rows:[],size:0,step:0};
 const ks=rows.map(r=>r.strike),d=[];for(let i=1;i<ks.length;i++){const g=+(ks[i]-ks[i-1]).toFixed(6);if(g>0)d.push(g);}
 d.sort((a,b)=>a-b);const step=d.length?d[Math.floor(d.length/2)]:1;
 let size=step;for(const m of [1,2,5,10,20,50,100]){size=step*m;if(size*pxPerPrice>=minPx)break;}
 if(size===step)return {rows:rows.map(r=>({...r,lo:r.strike,hi:r.strike})),size,step};
 const by=new Map();
 for(const r of rows){const key=+(Math.floor(r.strike/size+1e-9)*size).toFixed(6),b=by.get(key)||{lo:Infinity,hi:-Infinity,callOi:0,putOi:0,callGex:0,putGex:0,gex:0};
  b.lo=Math.min(b.lo,r.strike);b.hi=Math.max(b.hi,r.strike);b.callOi+=r.callOi;b.putOi+=r.putOi;b.callGex+=r.callGex||0;b.putGex+=r.putGex||0;b.gex+=r.gex||0;by.set(key,b);}
 return {rows:[...by.entries()].sort((a,b)=>a[0]-b[0]).map(([key,b])=>({...b,strike:key+(size-step)/2})),size,step};
}

// ---- data: one request per symbol / expiry choice / range, kept 15 min in the renderer (the main process caches 15 min while the US market is open, else 6 h)
const cache=new Map();
function dataFor(symbol,cfg){
 const key=[symbol,cfg.mode,cfg.count,cfg.range].join('|'),hit=cache.get(key);
 if(hit&&(hit.loading||Date.now()-hit.at<15*60e3))return hit;
 const entry={at:Date.now(),loading:true,data:hit?.data||null,error:null};cache.set(key,entry);
 const api=window.tossDesk?.optionsLevels;
 if(!api){entry.loading=false;entry.error={code:'unsupported'};return entry;}
 api({symbol,mode:cfg.mode,count:cfg.count,range:cfg.range}).then(r=>{entry.loading=false;entry.at=Date.now();if(r?.ok){entry.data=r.data;entry.error=null;}else{entry.error=r?.error||{message:'error'};if(entry.error.code!=='unsupported')entry.at=Date.now()-10*60e3;}})
  .catch(e=>{entry.loading=false;entry.error={message:String(e?.message||e)};entry.at=Date.now()-10*60e3;});
 if(cache.size>40)cache.delete(cache.keys().next().value);
 return entry;
}

// ---- the column right of the last bar (same approach as liquidation-heatmap.mjs reserve / unreserve)
function reserve(w,st,cfg,Wp,axis){
 reserveView(w,st,cfg,Wp,axis);
 // after the user lets go (no button held, no wheel for 300 ms): if the latest bars are under the column, move them out.
 // A view that ends well before the last bar (browsing history) is left alone.
 const c=w.chart,n=w.series.getData().length,r=c.getVisibleLogicalRange?.();if(!r||n<5||!(r.to>r.from))return;
 const need=Math.ceil(((Wp-axis)*cfg.width/100+(st.labelW||0))/((Wp-axis)/(r.to-r.from+1)))+1;
 // a new symbol / interval, or new data (first load, more history, a new bar) while the view was at the latest bar:
 // put the latest bar back just left of the column. (SATL 1h: 200 bars, then 400, and the view stayed at 100..220.)
 let sym='',iv='';try{sym=w.symbol?.()||'';iv=w.interval?.()||'';}catch{}
 const key=sym+'|'+iv,lastT=w.series.getData().at(-1)?.time;
 if(st.anchorKey!==key){st.anchorKey=key;st.anchor=true;}
 if(st.seenN!==n||st.seenT!==lastT){if(st.atLatest)st.anchor=true;st.seenN=n;st.seenT=lastT;}
 if(st.down||Date.now()<(st.busyUntil||0)){st.atLatest=r.to>=n-1-need;return;}
 let to=r.to;
 if(st.anchor||(r.to>n-1-need&&r.to<n-1+need-.5))to=n-1+need;
 st.anchor=false;
 if(Math.abs(to-r.to)>=.5)try{c.setVisibleLogicalRange({from:r.from+(to-r.to),to});}catch{}
 st.atLatest=to>=n-1-need;
}
function reserveView(w,st,cfg,Wp,axis){
 const c=w.chart,n=w.series.getData().length,r=c.getVisibleLogicalRange?.();if(!r||n<5||!(r.to>r.from))return;
 const plotW=Wp-axis,sp=plotW/(r.to-r.from+1),need=Math.ceil((plotW*cfg.width/100+(st.labelW||0))/sp)+1;   // the column plus room for the level labels after the last bar
 // every bar off screen to the right (seen when the series shrank from 401 to 201 bars and the range stayed at 298..417):
 // put the last bars back in view with the column after them instead of keeping that gap as the user's own margin
 if(r.from>n-1){const span=r.to-r.from;st.res={need,base:0};st.resN=n;st.pin='';try{c.setVisibleLogicalRange({from:n-1+need-span,to:n-1+need});}catch{}return;}
 let iv='',sym='';try{iv=w.interval?.();sym=w.symbol?.();}catch{}
 const key=[sym,iv,cfg.width].join('|');
 const atLast=Math.abs(r.to-(n-1))<.5,rk=r.from.toFixed(3)+'|'+r.to.toFixed(3),still=atLast&&st.pin===rk;st.pin=atLast?rk:'';
 if(st.resKey===key&&Math.abs((st.res?.need??0)-need)<=1&&!still)return;
 st.resKey=key;if(r.to<n-3){st.res=null;return;}   // looking at older bars: leave the view alone
 const base=st.res&&st.resN===n?st.res.base:Math.max(0,r.to-(n-1)),want=n-1+Math.max(base,need),d=want-r.to;
 st.res={need,base};st.resN=n;if(Math.abs(d)<.5)return;
 try{c.setVisibleLogicalRange({from:r.from+d,to:r.to+d});}catch{}
}
function unreserve(w,st){
 const c=w.chart,n=w.series?.getData?.().length||0,r=c?.getVisibleLogicalRange?.();if(!st.res||!r||!n)return;
 const d=(n-1+st.res.base)-r.to;if(r.to>=n-1+st.res.need-1&&Math.abs(d)>=.5)try{c.setVisibleLogicalRange({from:r.from+d,to:r.to+d});}catch{}
}

// ---- canvas overlay over the price pane
const layers=new Map();
const studiesOf=w=>{try{return w.chart.indicators().filter(i=>i.indicatorId===OPT_ID);}catch{return [];}};
const paneOf=w=>[...(w.root.querySelector('.oac-chart')?.children||[])].find(e=>{const r=e.getBoundingClientRect();return r.width>100&&r.height>100;})||null;
function layerOf(w){
 let st=layers.get(w);if(st?.canvas.isConnected)return st;const stage=w.root.querySelector('.oac-stage');if(!stage)return null;
 const canvas=document.createElement('canvas');canvas.className='penny-rng-layer penny-opt-layer';stage.append(canvas);
 st={canvas,sig:'',mouse:null};
 // the canvas lets the mouse through; the stage tells it where the mouse is, for the strike tooltip
 st.move=e=>{const r=canvas.getBoundingClientRect();st.mouse={x:e.clientX-r.left,y:e.clientY-r.top};};st.leave=()=>{st.mouse=null;};
 // the user dragging or wheeling the chart: the column check in reserve() waits until they let go
 st.pdown=()=>{st.down=true;};st.pup=()=>{if(st.down){st.down=false;st.busyUntil=Date.now()+300;}};st.wheel=()=>{st.busyUntil=Date.now()+300;};
 stage.addEventListener('pointerdown',st.pdown,true);window.addEventListener('pointerup',st.pup,true);stage.addEventListener('wheel',st.wheel,{capture:true,passive:true});
 stage.addEventListener('mousemove',st.move);stage.addEventListener('mouseleave',st.leave);st.stage=stage;
 layers.set(w,st);return st;
}
function drop(w,st){unreserve(w,st);st.stage?.removeEventListener('pointerdown',st.pdown,true);window.removeEventListener('pointerup',st.pup,true);st.stage?.removeEventListener('wheel',st.wheel,{capture:true});st.stage?.removeEventListener('mousemove',st.move);st.stage?.removeEventListener('mouseleave',st.leave);st.canvas.remove();layers.delete(w);}
const FONT='11px "Segoe UI","Malgun Gothic",sans-serif',SMALL='10px "Segoe UI","Malgun Gothic",sans-serif';
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';};
// dark text on a light label (the white flip label), white text otherwise
const light=hex=>{const n=parseInt(String(hex).slice(1),16);return ((n>>16&255)*299+(n>>8&255)*587+(n&255)*114)/1000>170;};
function pill(g,text,x,y,color,align='right'){const tw=g.measureText(text).width,h=14,lx=align==='right'?x-tw-8:x;g.fillStyle=color;g.globalAlpha=.9;g.fillRect(lx,y-h/2,tw+8,h);g.globalAlpha=1;g.fillStyle=light(color)?'#111':'#fff';g.textAlign='left';g.textBaseline='middle';g.fillText(text,lx+4,y+.5);return {x:lx,w:tw+8};}
function draw(w,st,study){
 const pane=paneOf(w),stage=st.canvas.parentElement;if(!pane||!stage)return;const bars=w.series.getData(),n=bars.length;if(n<5)return;
 let symbol='';try{symbol=w.symbol?.()||'';}catch{}
 const isLight=lightUi(),ink=INK[isLight?'light':'dark'],cfg=themed(settingsOf(study.settings()),isLight),entry=dataFor(symbol,cfg),data=entry.data,P=data?.profile;
 const pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect(),dpr=window.devicePixelRatio||1,Wd=Math.round(pr.width),H=Math.round(pr.height),c=w.chart;
 let axis=0;try{axis=(c.priceAxisLayout()||[]).filter(a=>a.side==='right').reduce((s,a)=>s+a.width,0);}catch{}
 reserve(w,st,cfg,Wd,axis);
 const r=c.getVisibleLogicalRange?.(),last=bars[n-1],m=st.mouse;
 const sig=[Wd,H,pr.left-sr.left,pr.top-sr.top,r?.from?.toFixed(2),r?.to?.toFixed(2),n,last.close,c.priceToCoordinate(last.close)?.toFixed(1),JSON.stringify(cfg),isLight,axis,language,symbol,entry.loading,entry.at,m?Math.round(m.x)+','+Math.round(m.y):''].join('|');
 if(sig===st.sig)return;st.sig=sig;
 const cv=st.canvas;Object.assign(cv.style,{left:(pr.left-sr.left)+'px',top:(pr.top-sr.top)+'px',width:Wd+'px',height:H+'px'});if(cv.width!==Wd*dpr||cv.height!==H*dpr){cv.width=Wd*dpr;cv.height=H*dpr;}
 const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,Wd,H);
 const plotW=Wd-axis,x0=Math.round(plotW*(1-cfg.width/100)),x1=plotW-3,colW=x1-x0,Y=p=>c.priceToCoordinate(p),t=T();
 g.save();g.beginPath();g.rect(0,0,plotW,H);g.clip();g.font=FONT;
 g.fillStyle='rgba(128,140,160,.06)';g.fillRect(x0,0,colW+3,H);g.strokeStyle='rgba(128,140,160,.25)';g.lineWidth=1;g.beginPath();g.moveTo(x0+.5,0);g.lineTo(x0+.5,H);g.stroke();
 const msg=data?null:entry.loading?t.loading:entry.error?.code==='unsupported'?t.none:entry.error?.code==='nooi'?t.noOi:t.fail;
 if(msg){st.labelW=0;st.boxes=[];g.font=SMALL;g.fillStyle=ink.msg;g.textAlign='right';g.textBaseline='top';g.fillText(msg,x1,6);g.restore();return;}
 // bars: thickness from the gap to the neighbouring strikes on screen
 const ppp=Math.abs((Y(last.close)??0)-(Y(last.close+1)??0)),bin=binRows(P?.rows||[],ppp),rows=bin.rows;st.bin={size:bin.size,step:bin.step,rows:rows.length};
 // bar lengths scaled to the strikes on screen (a far strike with old OI would leave the visible bars as slivers)
 const ys=rows.map(r=>Y(r.strike)),onScreen=rows.filter((r,i)=>Number.isFinite(ys[i])&&ys[i]>=-10&&ys[i]<=H+10),B=barsOf({rows:onScreen.length?onScreen:rows},cfg.view);
 const Bi=new Map(B.map(b=>[b.strike,b])),Ball=rows.map(r=>Bi.get(r.strike)||{strike:r.strike,c:0,p:0,v:0});
 const barMax=colW-4,gex=cfg.view==='gex',xc=x0+2+barMax/2;
 const half=()=>clamp(bin.size*ppp/2-.75,.5,14);
 // centre line for both views: OI is a tree (put OI left, call OI right), GEX splits − left / + right
 {g.strokeStyle=ink.mid;g.beginPath();g.moveTo(xc+.5,0);g.lineTo(xc+.5,H);g.stroke();}
 Ball.forEach((b,i)=>{const y=ys[i];if(!Number.isFinite(y)||y<-10||y>H+10)return;const h=half(i);
  if(gex){const len=Math.abs(b.v)*barMax/2;g.fillStyle=rgba(b.v>=0?cfg.callColor:cfg.putColor,.75);g.fillRect(b.v>=0?xc:xc-len,y-h,len,2*h);}
  else{const lc=b.c*barMax/2,lp=b.p*barMax/2;g.fillStyle=rgba(cfg.putColor,.75);g.fillRect(xc-lp,y-h,lp,2*h);g.fillStyle=rgba(cfg.callColor,.75);g.fillRect(xc,y-h,lc,2*h);}});
 // marks: a line across the column and a label at its right edge, labels stacked so they never overlap
 // marks off screen are pinned to the top / bottom of the column with an arrow (no line), below the summary box
 const sumH=cfg.summary?summaryOf(data,cfg).length*13+14:4,all=markersOf(data,cfg).map(k=>({...k,y:Y(k.price)})).filter(k=>Number.isFinite(k.y));
 const up=all.filter(k=>k.y<=-2).sort((a,b)=>b.price-a.price),down=all.filter(k=>k.y>=H+2).sort((a,b)=>a.price-b.price);
 up.forEach((k,i)=>{k.pin=true;k.text='↑ '+k.text;k.y=sumH+8+i*15;});down.forEach((k,i)=>{k.pin=true;k.text='↓ '+k.text;k.y=H-10-(down.length-1-i)*15;});
 const marks=[...up,...all.filter(k=>k.y>-2&&k.y<H+2&&!k.pin),...down].sort((a,b)=>a.y-b.y);st.pinned=[...up,...down].map(k=>k.text);
 // labels sit just right of the latest bar when the gap before the column fits them (at the column edge they hide among the OI bars);
 // otherwise (browsing history, narrow gap) at the right edge of the column as before. The lines then start at the labels.
 g.font=SMALL;const lx=c.timeToCoordinate?.(last.time),pw=Math.max(0,...marks.map(k=>g.measureText(k.text).width+8)),ax=(st.labelW=marks.length?pw+16:0,Number.isFinite(lx))&&lx>0&&lx+10+pw<=x0-4?Math.round(lx)+10:null;st.labelX=ax;
 for(const k of marks){if(k.pin)continue;const yy=Math.round(k.y)+.5;g.strokeStyle=k.color;g.lineWidth=k.kind==='call'||k.kind==='put'?1.5:1;g.setLineDash(k.kind==='pain'?[4,3]:k.kind==='flip'?[2,2]:[]);g.beginPath();g.moveTo(ax!=null?ax-6:x0,yy);g.lineTo(x1,yy);g.stroke();}
 g.setLineDash([]);let prev=-Infinity;st.boxes=[];
 for(const k of marks){const ly=Math.max(k.y,prev+15,8);prev=ly;const b=pill(g,k.text,ax??x1,ly,k.color,ax!=null?'left':'right');st.boxes.push({x:b.x,y:ly-7,w:b.w,h:14});}
 // summary at the top of the column, on a dark backing (it may be wider than the column)
 if(cfg.summary){const lines=summaryOf(data,cfg);g.font=SMALL;const tw=Math.max(...lines.map(s=>g.measureText(s).width))+10,bx=x1-tw;
  g.fillStyle=ink.box;g.fillRect(bx,4,tw,lines.length*13+6);g.fillStyle=ink.text;g.textAlign='right';g.textBaseline='top';lines.forEach((s,i)=>g.fillText(s,x1-5,7+i*13));}
 // tooltip for the strike under the mouse, left of the column
 if(m&&m.x>=x0&&m.x<=x1&&rows.length){let bi=-1,bd=Infinity;ys.forEach((y,i)=>{const d=Math.abs(y-m.y);if(Number.isFinite(y)&&d<bd){bd=d;bi=i;}});
  if(bi>=0&&bd<=Math.max(8,bin.size*ppp/2+2)){const row=rows[bi],txt=[row.hi>row.lo?fmtP(row.lo)+'–'+fmtP(row.hi):fmtP(row.lo),t.callOi+' '+row.callOi.toLocaleString('en-US'),t.putOi+' '+row.putOi.toLocaleString('en-US'),'GEX '+fmtGex(row.gex)];
   g.font=FONT;const tw=Math.max(...txt.map(s=>g.measureText(s).width))+12,th=txt.length*15+8,tx=Math.max(4,x0-tw-6),ty=clamp(ys[bi]-th/2,4,H-th-4);
   g.fillStyle=ink.tip;g.fillRect(tx,ty,tw,th);g.strokeStyle=ink.edge;g.strokeRect(tx+.5,ty+.5,tw-1,th-1);
   g.textAlign='left';g.textBaseline='top';txt.forEach((s,i)=>{g.fillStyle=i===0?ink.head:i===1?cfg.callColor:i===2?cfg.putColor:ink.text;g.fillText(s,tx+6,ty+5+i*15);});
   g.strokeStyle=ink.hover;g.beginPath();g.moveTo(x0,Math.round(ys[bi])+.5);g.lineTo(x1,Math.round(ys[bi])+.5);g.stroke();}}
 g.restore();
}
function frame(){
 const seen=new Set();
 for(const cell of window.grid?.cells?.()||[]){const w=cell?.widget;if(!w||w.isDestroyed)continue;seen.add(w);const s=studiesOf(w).find(x=>x.visible?.()!==false),st=layers.get(w);
  if(!s){if(st)drop(w,st);continue;}const layer=layerOf(w);if(layer)try{draw(w,layer,s);}catch{}}
 for(const [w,st] of layers)if(!seen.has(w)){st.canvas.remove();layers.delete(w);}
}
// the numbers for the QA script and the console
// the level labels on screen (pane css px), for other markers to keep clear of
export const labelBoxes=w=>{const st=layers.get(w);return st?.canvas.isConnected?st.boxes||[]:[];};
export function optionsOf(w){const s=studiesOf(w)[0];let sym='';try{sym=w.symbol?.()||'';}catch{}const cfg=settingsOf(s?.settings?.()||{}),e=dataFor(sym,cfg);
 return {loading:e.loading,error:e.error,data:e.data,markers:e.data?markersOf(e.data,cfg).map(k=>k.text):[],summary:e.data?summaryOf(e.data,cfg):[],column:layers.get(w)?.res||null,bin:layers.get(w)?.bin||null,pinned:layers.get(w)?.pinned||[],labelX:layers.get(w)?.labelX??null};}
if(typeof window!=='undefined')window.__optionsLevels={flowOf,optionsOf,labelBoxes,markersOf,summaryOf,barsOf,binRows,fmtGex};
// no rAF outside a browser
if(typeof requestAnimationFrame==='function'){const loop=()=>{requestAnimationFrame(loop);if(document.hidden||window.backgroundRendering?.sleeping)return;frame();};requestAnimationFrame(loop);}
