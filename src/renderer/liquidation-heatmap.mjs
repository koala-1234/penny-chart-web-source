import {language} from './i18n.mjs';
// 3.3.23 청산 히트맵 (추정): where leveraged positions opened on each bar would be liquidated, as bands behind the candles.
//   • An ESTIMATE from the chart's own candles, not exchange data: the candles carry no taker split, so each bar's volume is split
//     into buy / sell by where the close sits in the bar's range, valued at the bar's hlc3, and spread over leverage tiers.
//   • A tier L puts long liquidations at entry × (1 − 1/L + mm) and short liquidations at entry × (1 + 1/L − mm) (mm = maintenance margin).
//     The amount adds to that price bin; a bin is cleared (its band ends) on the first later bar whose high-low range touches it.
//   • Bands are painted below the candles on an engine primitive (zOrder 'bottom', like script-objects.mjs); the colour legend,
//     the open-levels side profile and the "estimate" note are painted on a canvas over the price pane (like volume-profile.mjs).
import {registerIndicator} from './vendor/openalgo-charts.mjs';
export const LIQ_ID='liquidation-heatmap';
const ko=()=>language!=='en';
const TIERS=[5,10,25,50,100],TIER_W={5:.15,10:.3,25:.25,50:.18,100:.12};
const DEF={leverage:'all',bins:200,lookback:1000,mm:0.5,color:'classic',mode:'heatmap',profile:true,profileWidth:14};
const W={
 ko:{name:'청산 히트맵 (추정)',lev:'레버리지',all:'전체 (5·10·25·50·100x)',bins:'가격 칸 수',lookback:'되돌아볼 봉 수',mm:'유지증거금 (%)',color:'색',classic:'Classic',smooth:'Smooth',
  mode:'표시',heat:'히트맵',levels:'레벨',both:'둘 다',profile:'열린 레벨 막대 표시',pw:'막대 최대 폭 (화면 %)',legend:'청산 유동성 (추정)',
  note:'봉 거래량·레버리지로 추정 · 거래소 자료 아님',notCoin:'코인 차트용 추정입니다 (이 종목은 레버리지 거래가 없을 수 있음)',open:'열린 레벨',above:'위',below:'아래',noVol:'거래량이 없어 추정할 수 없습니다.'},
 en:{name:'Liquidation heatmap (estimate)',lev:'Leverage',all:'All (5·10·25·50·100x)',bins:'Price bins',lookback:'Lookback bars',mm:'Maintenance margin (%)',color:'Colour',classic:'Classic',smooth:'Smooth',
  mode:'Show',heat:'Heatmap',levels:'Levels',both:'Both',profile:'Show open-levels profile',pw:'Profile max width (% of pane)',legend:'Liquidity (estimate)',
  note:'Estimated from bar volume and leverage · not exchange data',notCoin:'Meant for coin charts (this symbol may have no leveraged trading)',open:'Open levels',above:'Above',below:'Below',noVol:'No volume to estimate from.'}};
const T=()=>W[ko()?'ko':'en'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const settingsOf=(raw={})=>({
 leverage:['all',...TIERS.map(String)].includes(String(raw.leverage))?String(raw.leverage):DEF.leverage,
 bins:Math.round(clamp(+raw.bins||DEF.bins,30,300)),lookback:Math.round(clamp(+raw.lookback||DEF.lookback,100,5000)),
 mm:clamp(Number.isFinite(+raw.mm)?+raw.mm:DEF.mm,0,5),color:raw.color==='smooth'?'smooth':'classic',
 mode:['heatmap','levels','both'].includes(raw.mode)?raw.mode:DEF.mode,profile:raw.profile!==false,profileWidth:clamp(+raw.profileWidth||DEF.profileWidth,5,40)});
registerIndicator({
 id:LIQ_ID,name:T().name,category:'Volume',placement:'onchart',
 inputs:[
  {key:'leverage',type:'select',label:T().lev,default:'all',options:[{label:T().all,value:'all'},...TIERS.map(L=>({label:L+'x',value:String(L)}))]},
  {key:'bins',type:'number',label:T().bins,default:DEF.bins,min:30,max:300,step:10},
  {key:'lookback',type:'number',label:T().lookback,default:DEF.lookback,min:100,max:5000,step:100},
  {key:'mm',type:'number',label:T().mm,default:DEF.mm,min:0,max:5,step:0.1},
  {key:'color',type:'select',label:T().color,default:'classic',options:[{label:T().classic,value:'classic'},{label:T().smooth,value:'smooth'}]},
  {key:'mode',type:'select',label:T().mode,default:'heatmap',options:[{label:T().heat,value:'heatmap'},{label:T().levels,value:'levels'},{label:T().both,value:'both'}]},
  {key:'profile',type:'boolean',label:T().profile,default:true},
  {key:'profileWidth',type:'number',label:T().pw,default:DEF.profileWidth,min:5,max:40,step:1}
 ],
 // the engine needs a plot; the heatmap itself is painted by the layers below
 plots:[{key:'none',type:'line',title:'LIQ',style:{lineWidth:1}}],
 calc:bars=>({none:new Array(bars?.length||0).fill(null)})
});

// ---- the estimate: grid[i*bins+k] = liquidity still open in bin k at the close of bar i (bars from `start` on)
export function computeHeatmap(bars,cfg=DEF){
 const n=bars.length;if(n<5)return null;const start=Math.max(0,n-cfg.lookback),B=cfg.bins,mm=cfg.mm/100;
 const tiers=cfg.leverage==='all'?TIERS.map(L=>[L,TIER_W[L]]):[[+cfg.leverage,1]];
 let lo=Infinity,hi=-Infinity,vol=0;
 for(let i=start;i<n;i++){const b=bars[i];if(!(b.high>0&&b.low>0))continue;lo=Math.min(lo,b.low);hi=Math.max(hi,b.high);vol+=+b.volume||0;}
 if(!(hi>lo))return null;if(!vol)return {empty:true};
 const minL=Math.min(...tiers.map(t=>t[0]));lo*=1-1/minL+mm;hi*=1+1/minL-mm;   // room for the widest tier's levels
 const step=(hi-lo)/B,cols=n-start,grid=new Float32Array(cols*B),cur=new Float64Array(B),born=new Int32Array(B).fill(-1),binOf=p=>Math.floor((p-lo)/step);
 for(let i=start;i<n;i++){
  const b=bars[i],c=i-start;
  if(b.high>0&&b.low>0){
   // the bar's range clears every bin it touches (a band ends where price trades through it)
   const a=clamp(binOf(b.low),0,B-1),z=clamp(binOf(b.high),0,B-1);for(let k=a;k<=z;k++){cur[k]=0;born[k]=-1;}
   const v=+b.volume||0,rng=b.high-b.low;
   if(v>0){
    const entry=(b.high+b.low+b.close)/3,usd=v*entry,buy=clamp(rng>0?(b.close-b.low)/rng:.5,.1,.9);
    for(const [L,wt] of tiers){
     const kl=binOf(entry*(1-1/L+mm)),ks=binOf(entry*(1+1/L-mm));
     if(kl>=0&&kl<B&&(kl<a||kl>z)){cur[kl]+=usd*buy*wt;if(born[kl]<0)born[kl]=i;}
     if(ks>=0&&ks<B&&(ks<a||ks>z)){cur[ks]+=usd*(1-buy)*wt;if(born[ks]<0)born[ks]=i;}
    }
   }
  }
  grid.set(cur,c*B);
 }
 const last=bars[n-1].close;let above=0,below=0;for(let k=0;k<B;k++){if(lo+step*(k+.5)>=last)above+=cur[k];else below+=cur[k];}
 return {lo,hi,step,bins:B,start,cols,grid,open:Float64Array.from(cur),born:Int32Array.from(born),above,below,last};
}
// smooth colouring spreads each bin over its neighbours (1-2-1, twice)
function smoothCol(src,B){let a=Float64Array.from(src);for(let r=0;r<2;r++){const b=new Float64Array(B);for(let k=0;k<B;k++)b[k]=(a[Math.max(0,k-1)]+2*a[k]+a[Math.min(B-1,k+1)])/4;a=b;}return a;}
// purple -> blue -> teal -> green -> yellow (viridis stops)
const STOPS=[[68,1,84],[59,82,139],[33,145,140],[94,201,98],[253,231,37]];
function colorAt(t){t=clamp(t,0,1)*(STOPS.length-1);const i=Math.min(STOPS.length-2,Math.floor(t)),f=t-i,a=STOPS[i],b=STOPS[i+1];return [0,1,2].map(j=>Math.round(a[j]+(b[j]-a[j])*f));}
const css=(t,alpha)=>{const c=colorAt(t);return 'rgba('+c[0]+','+c[1]+','+c[2]+','+alpha+')';};
export const fmtMoney=v=>{const a=Math.abs(v);return a>=1e12?(v/1e12).toFixed(2)+'T':a>=1e9?(v/1e9).toFixed(2)+'B':a>=1e6?(v/1e6).toFixed(2)+'M':a>=1e3?(v/1e3).toFixed(1)+'K':v.toFixed(0);};

// ---- below-candle layer (engine primitive)
class UnderLayer{
 constructor(){this.ops=[];this.host=null;}
 zOrder(){return 'bottom';}attached(h){this.host=h;}detached(){this.host=null;}autoscaleInfo(){return null;}hitTest(){return null;}
 set(ops){this.ops=ops;this.host?.requestUpdate?.();}
 draw(ctx,t){if(!this.ops.length)return;const dpr=t.dpr,Wd=t.plotWidth*dpr,H=t.plotHeight*dpr;if(!(Wd>0&&H>0))return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,Wd,H);ctx.clip();ctx.scale(dpr,dpr);
  for(const o of this.ops){if(o.line){ctx.strokeStyle=o.c;ctx.lineWidth=o.w;ctx.beginPath();ctx.moveTo(o.line[0],o.line[1]);ctx.lineTo(o.line[2],o.line[1]);ctx.stroke();}else{ctx.fillStyle=o.c;ctx.fillRect(o.r[0],o.r[1],o.r[2],o.r[3]);}}
  ctx.restore();}
}
const states=new WeakMap();   // widget -> {under, canvas, sig, calcSig, model}
const studiesOf=w=>{try{return w.chart.indicators().filter(i=>i.indicatorId===LIQ_ID);}catch{return [];}};
const paneOf=w=>[...(w.root.querySelector('.oac-chart')?.children||[])].find(e=>{const r=e.getBoundingClientRect();return r.width>100&&r.height>100;})||null;
function stateOf(w){
 let st=states.get(w);if(!st){st={sig:'',calcSig:'',model:null};states.set(w,st);}
 if(!st.under?.host){const host=w.chart.tradeHost?.();if(host){st.under=new UnderLayer();try{host.addPrimitive(st.under);}catch{st.under=null;}}}
 if(!st.canvas?.isConnected){const stage=w.root.querySelector('.oac-stage');if(stage){const cv=document.createElement('canvas');cv.className='penny-rng-layer penny-liq-layer';stage.append(cv);st.canvas=cv;}}
 return st;
}
function drop(w){const st=states.get(w);if(!st)return;unreserve(w,st);try{if(st.under)w.chart.tradeHost?.()?.removePrimitive(st.under);}catch{}st.canvas?.remove();states.delete(w);}
const isCoin=s=>/(USDT|USDC|FDUSD|BUSD|USD|PERP)$|^KRW-|^BINANCE:|^BYBIT:|^OKX:|^UPBIT:|^BITHUMB:/i.test(String(s||''));

// 3.3.23: the open-levels profile gets its own column right of the last bar. When the chart shows the latest bars, the visible
// logical range is pushed so that 'need' empty bar slots follow the last bar (the zoom stays: from and to move together). This runs
// once per symbol / interval / profile width (and when the zoom changes the slots needed), so the user can still scroll freely.
function reserve(w,st,cfg,Wp,axis){
 const c=w.chart,n=w.series.getData().length,r=c.getVisibleLogicalRange?.();if(!r||n<5||!(r.to>r.from))return;
 const plotW=Wp-axis,sp=plotW/(r.to-r.from+1),need=cfg.profile?Math.ceil(plotW*cfg.profileWidth/100/sp)+1:0;
 let iv='',sym='';try{iv=w.interval?.();sym=w.symbol?.();}catch{}
 const key=[sym,iv,cfg.profile,cfg.profileWidth].join('|');
 // the view was put back on the last bar (fit, 'go to latest') and has stood still for a frame: reserve the column again
 const atLast=need>0&&Math.abs(r.to-(n-1))<.5,rk=r.from.toFixed(3)+'|'+r.to.toFixed(3),still=atLast&&st.pin===rk;st.pin=atLast?rk:'';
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
function peaksOf(open,B,yMid,{min=0,gap=8,limit=12,yMin=-Infinity,yMax=Infinity}={}){
 const cand=[];for(let k=0;k<B;k++){const v=open[k];if(!(v>min))continue;let peak=true;for(let j=Math.max(0,k-2);j<=Math.min(B-1,k+2);j++)if(j!==k&&(open[j]>v||(open[j]===v&&j<k))){peak=false;break;}if(peak)cand.push([v,k]);}
 cand.sort((a,b)=>b[0]-a[0]);const out=[];
 for(const [v,k] of cand){const y=yMid(k);if(!Number.isFinite(y)||y<yMin||y>yMax)continue;if(out.some(o=>Math.abs(o.y-y)<gap))continue;out.push({k,v,y});if(out.length>=limit)break;}
 return out;
}
function draw(w,st,study){
 const pane=paneOf(w),stage=st.canvas?.parentElement;if(!pane||!stage)return;const bars=w.series.getData(),n=bars.length;if(n<5)return;
 const c=w.chart,cfg=settingsOf(study.settings?.()||{}),last=bars[n-1];
 const calcSig=[n,bars[0].time,last.time,last.high,last.low,last.close,last.volume,cfg.leverage,cfg.bins,cfg.lookback,cfg.mm].join('|');
 if(calcSig!==st.calcSig){st.calcSig=calcSig;st.model=computeHeatmap(bars,cfg);st.sig='';}
 const M=st.model,pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect(),dpr=window.devicePixelRatio||1,Wp=Math.round(pr.width),H=Math.round(pr.height);
 let axis=0;try{axis=(c.priceAxisLayout()||[]).filter(a=>a.side==='right').reduce((s,a)=>s+a.width,0);}catch{}
 reserve(w,st,cfg,Wp,axis);
 const r=c.getVisibleLogicalRange?.(),from=Math.max(0,Math.floor(r?.from??0)),to=Math.min(n-1,Math.ceil(r?.to??n-1));
 let sym='';try{sym=w.symbol?.();}catch{}
 const sig=[calcSig,Wp,H,pr.left-sr.left,pr.top-sr.top,from,to,c.priceToCoordinate(last.close)?.toFixed(1),c.priceToCoordinate(M?.lo??last.low)?.toFixed(1),c.timeToCoordinate(bars[from].time)?.toFixed(1),cfg.color,cfg.mode,cfg.profile,cfg.profileWidth,axis,language,sym].join('|');
 if(sig===st.sig)return;st.sig=sig;
 const cv=st.canvas;Object.assign(cv.style,{left:(pr.left-sr.left)+'px',top:(pr.top-sr.top)+'px',width:Wp+'px',height:H+'px'});if(cv.width!==Wp*dpr||cv.height!==H*dpr){cv.width=Wp*dpr;cv.height=H*dpr;}
 const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,Wp,H);
 const ops=[],plotW=Wp-axis,font=s=>s+'px "Segoe UI","Malgun Gothic",sans-serif';
 const note=(lines)=>{g.font=font(11);let y=H-10;g.textAlign='left';for(const [txt,col] of lines.reverse()){g.fillStyle='rgba(0,0,0,.55)';const tw=g.measureText(txt).width;g.fillRect(6,y-12,tw+10,16);g.fillStyle=col;g.fillText(txt,11,y);y-=18;}};
 if(!M||M.empty){st.under?.set([]);note([[M?.empty?T().noVol:T().note,'#f0c040']]);return;}
 const Y=p=>c.priceToCoordinate(p),X=i=>c.timeToCoordinate(bars[i].time),B=M.bins;
 // column width from the bar spacing on screen
 const xa=X(from),xb=X(to),sp=to>from&&Number.isFinite(xa)&&Number.isFinite(xb)?(xb-xa)/(to-from):6;
 const c0=Math.max(from,M.start),c1=to;
 // scale: the largest value on screen (columns in view and the open levels)
 const col=i=>{const a=M.grid.subarray((i-M.start)*B,(i-M.start+1)*B);return cfg.color==='smooth'?smoothCol(a,B):a;};
 let max=0;const cols=[];for(let i=c0;i<=c1;i++){const a=col(i);cols.push(a);for(let k=0;k<B;k++)if(a[k]>max)max=a[k];}
 const openC=cfg.color==='smooth'?smoothCol(M.open,B):M.open;for(let k=0;k<B;k++)if(openC[k]>max)max=openC[k];
 if(!(max>0)){st.under?.set([]);note([[T().note,'#9aa4b2']]);return;}
 const tOf=v=>Math.pow(v/max,.85);   // a light gamma: most bands stay purple-blue, only the heaviest turn yellow
 const yTop=k=>Y(M.lo+M.step*(k+1)),yBot=k=>Y(M.lo+M.step*k);
 if(cfg.mode!=='levels'){
  // run-length per bin: neighbouring columns with the same colour step become one rectangle
  for(let k=0;k<B;k++){
   const y0=yTop(k),y1=yBot(k);if(!Number.isFinite(y0)||!Number.isFinite(y1)||Math.max(y0,y1)<0||Math.min(y0,y1)>H)continue;
   const top=Math.min(y0,y1),h=Math.max(1,Math.abs(y1-y0)+.5);let runQ=-1,runX=0;
   const flush=xEnd=>{if(runQ>=0){const t=runQ/64;ops.push({r:[runX,top,xEnd-runX,h],c:runQ?css(t,.45+.45*t):css(0,.28)});}};
   for(let j=0;j<cols.length;j++){
    const v=cols[j][k],q=v>0?Math.max(1,Math.round(tOf(v)*64)):0,x=X(c0+j)-sp/2;
    if(q!==runQ){flush(x);runQ=q;runX=x;}
   }
   flush(c1===n-1?Wp-axis:X(c1)+sp/2);
  }
 }
 if(cfg.mode!=='heatmap'){
  // open levels: a line from the bar that opened the bin to the right edge, the stronger the thicker
  // only the peaks: the largest bin within ±2 bins, 25% of the largest open level or more, up to 12 lines at least 8 px apart
  let omx=0;for(let k=0;k<B;k++)omx=Math.max(omx,M.open[k]);
  const right=plotW;for(const {k,v,y} of peaksOf(M.open,B,k=>(yTop(k)+yBot(k))/2,{min:omx*.25,gap:8,limit:12,yMin:0,yMax:H})){
   const t=tOf(v),x0=M.born[k]>=0?X(M.born[k]):0;ops.push({line:[Number.isFinite(x0)?x0:0,Math.round(y)+.5,right],c:css(t,.95),w:1+Math.round(t*3)});}
 }
 st.under?.set(ops);
 // ---- overlay: the open-levels profile on the right, the legend, the estimate note
 g.save();g.beginPath();g.rect(0,0,plotW,H);g.clip();
 const money=v=>(/USD|USDT|USDC|FDUSD|BUSD/i.test(sym)?'$':'')+fmtMoney(v);
 if(cfg.profile){
  const full=plotW*cfg.profileWidth/100,colL=Math.round(plotW-full),colR=plotW-4,barMax=(colR-colL-4)*.72;let omax=0;for(let k=0;k<B;k++)omax=Math.max(omax,M.open[k]);
  g.fillStyle='rgba(10,12,18,.62)';g.fillRect(colL,0,plotW-colL,H);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(colL,0,1,H);
  if(omax>0){
   g.font=font(10);g.textAlign='left';
   for(let k=0;k<B;k++){const v=M.open[k];if(!(v>0))continue;const y0=yTop(k),y1=yBot(k);if(!Number.isFinite(y0)||!Number.isFinite(y1))continue;
    const top=Math.min(y0,y1)+.5,h=Math.max(1,Math.abs(y1-y0)-1);if(top>H||top+h<52)continue;const len=Math.max(1,barMax*v/omax),t=Math.pow(v/omax,.6);
    g.fillStyle=css(t,.92);g.fillRect(colL+4,top,len,h);}
   // amounts of the largest peaks (bars can be 1-2 px thin, so the label does not depend on the bar height)
   g.font=font(10);g.textAlign='left';
   for(const {v,y} of peaksOf(M.open,B,k=>(yTop(k)+yBot(k))/2,{gap:13,limit:8,yMin:60,yMax:H-28})){
    const txt=money(v),x=colL+8+Math.max(1,barMax*v/omax),tw=g.measureText(txt).width,xx=Math.min(x,colR-tw-2);
    g.fillStyle='rgba(10,12,18,.8)';g.fillRect(xx-2,y-6,tw+4,12);g.fillStyle='#e8ecf2';g.fillText(txt,xx,y+3.5);}
  }
  // the last price across the column
  const yl=Y(M.last);if(Number.isFinite(yl)){g.strokeStyle='rgba(255,255,255,.35)';g.setLineDash([3,3]);g.beginPath();g.moveTo(colL,Math.round(yl)+.5);g.lineTo(plotW,Math.round(yl)+.5);g.stroke();g.setLineDash([]);}
  // header: open levels, above / below the last price
  g.fillStyle='rgba(10,12,18,.92)';g.fillRect(colL+1,0,plotW-colL-1,50);g.font='600 '+font(11);g.fillStyle='#e8ecf2';g.textAlign='left';g.fillText(T().open,colL+8,15);
  g.font=font(10);g.fillStyle='#9aa4b2';g.fillText(T().above,colL+8,30);g.fillText(T().below,colL+8,44);g.textAlign='right';g.fillStyle='#e8ecf2';g.fillText(money(M.above),colR,30);g.fillText(money(M.below),colR,44);
 }
 // legend box (top right, left of the profile)
 const lw=200,lx=plotW-lw-8-(cfg.profile?plotW*cfg.profileWidth/100:0),ly=8;g.fillStyle='rgba(12,14,20,.78)';g.fillRect(lx,ly,lw,62);g.strokeStyle='rgba(255,255,255,.15)';g.strokeRect(lx+.5,ly+.5,lw-1,61);
 g.font=font(11);g.textAlign='left';g.fillStyle='#c9d1dc';g.fillText(T().legend,lx+8,ly+15);
 const gr=g.createLinearGradient(lx+8,0,lx+lw-8,0);STOPS.forEach((s,i)=>gr.addColorStop(i/(STOPS.length-1),'rgb('+s.join(',')+')'));g.fillStyle=gr;g.fillRect(lx+8,ly+21,lw-16,7);
 g.font=font(10);g.fillStyle='#9aa4b2';g.fillText('0',lx+8,ly+40);g.textAlign='right';g.fillText(money(max),lx+lw-8,ly+40);
 g.textAlign='left';g.fillStyle='#9aa4b2';g.fillText(cfg.leverage==='all'?T().all:cfg.leverage+'x',lx+8,ly+56);
 g.restore();
 const lines=[[T().note,'#9aa4b2']];if(!isCoin(sym))lines.push([T().notCoin,'#f0c040']);note(lines);
}
function frame(){
 for(const cell of window.grid?.cells?.()||[]){const w=cell?.widget;if(!w||w.isDestroyed||!w.chart)continue;const s=studiesOf(w).find(x=>x.visible?.()!==false);
  if(!s){if(states.has(w))drop(w);continue;}
  try{const st=stateOf(w);draw(w,st,s);}catch(e){console.warn('liquidation heatmap',e?.message);}}
}
const loop=()=>{requestAnimationFrame(loop);if(document.hidden||window.backgroundRendering?.sleeping)return;frame();};requestAnimationFrame(loop);
// the numbers for QA / other panels: open liquidity above / below the last close and the largest open levels
export function liquidationOf(w){const st=states.get(w),M=st?.model;if(!M||M.empty)return null;
 return {above:M.above,below:M.below,bins:M.bins,lo:M.lo,hi:M.hi,levels:[...M.open].map((v,k)=>({price:M.lo+M.step*(k+.5),usd:v})).filter(x=>x.usd>0).sort((a,b)=>b.usd-a.usd).slice(0,8)};}
if(typeof window!=='undefined')window.__liqHeatmap={liquidationOf,computeHeatmap};
