// Paints what a script indicator emits besides plain lines (see renderer/script-runner.html):
// boxes, line segments, markers, labels, bar colours, background bands, fills between plots and per-bar coloured lines.
// One canvas per chart is laid over the price pane; it follows pan / zoom through the chart's own time/price coordinates.
import {scriptObjectStore} from './script-js.mjs';
import {t as l10n,language} from './i18n.mjs';
import {getDash,getLook,getTip,tipLook as styleTipLook} from './display-style.mjs';
import {learnTip} from './tip-glossary.mjs';
import {selectDrawables,selectPaneDrawables,fillShapes,gradShapes,lineRuns,areaShapes,isAreaStyle,barTint,boxTextFits} from './script-geometry.mjs';
const SIZES={tiny:4,small:5,normal:7,large:10,huge:14};   // tiny shapes (3 px radius) were too small to see next to the candles
const DASH={solid:[],dashed:[6,4],dotted:[2,3]};
const rgba=(hex,a)=>{const n=parseInt((hex||'#888888').slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+(a===undefined?1:a)+')';};
// Labels (up / down bubbles) keep the plain TradingView pointer right at their bar: they stay put when the chart is moved, and may overlap.
// The callout layout (bubbles pushed off the candles with long tails, re-placed while panning) is off unless localStorage 'penny.calloutLabels' = '1'.
const CALLOUT_LAYOUT=(()=>{try{return localStorage.getItem('penny.calloutLabels')==='1';}catch{return false;}})();
const canvases=new WeakMap(),paneCanvases=new WeakMap();
document.addEventListener('penny:canvas-restored',e=>{const st=canvases.get(e.detail);if(st)st.sig='';for(const layer of paneCanvases.get(e.detail)?.values()||[])layer.sig='';});
const cells=()=>window.grid?.cells?.()||[];
const widgetOf=c=>{const w=c?.widget;return w&&!w.isDestroyed?w:null;};
const paneOf=w=>[...(w.root.querySelector('.oac-chart')?.children||[])].find(e=>{const r=e.getBoundingClientRect();return r.width>100&&r.height>100;})||null;
const barsOf=w=>w.series.getData().map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume}));
// indicators of a chart that emit objects
// objects (boxes, lines, labels, markers, tables ...) are painted over the price pane: only for on-chart scripts, or pane scripts that ask for force_overlay
const asksOverlay=m=>!!(m.forceOverlay||(m.plots||[]).some(p=>p.forceOverlay));
export const objectStudies=w=>{try{return w.chart.indicators().filter(i=>{const s=scriptObjectStore(i.indicatorId);return s&&s.meta.usesObjects&&(s.meta.placement==='onchart'||asksOverlay(s.meta))&&i.visible();});}catch{return [];}};
// pane scripts (overlay = false) that draw boxes / lines / labels / tables: those are painted over the script's OWN pane, on that pane's price scale
export const paneStudies=w=>{try{return w.chart.indicators().filter(i=>{const s=scriptObjectStore(i.indicatorId);return s&&s.meta.usesObjects&&s.meta.placement==='pane'&&i.visible()&&Number.isInteger(i.paneIndex);});}catch{return [];}};
// the vertical gradient of a gradient fill (top_color at y0 down to bottom_color at y1); a flat colour when both ends are on one pixel row
const gradStyle=(ctx,gr)=>{if(Math.abs(gr.y1-gr.y0)<0.5)return gr.c0;const q=ctx.createLinearGradient(0,gr.y0,0,gr.y1);q.addColorStop(0,gr.c0);q.addColorStop(1,gr.c1);return q;};
// fills between plots and background bands are painted BELOW the candles: an engine primitive with zOrder 'bottom' (like the watermark layer)
class UnderLayer{
 constructor(){this.ops=[];this.host=null;}
 zOrder(){return 'bottom';}attached(h){this.host=h;}detached(){this.host=null;}autoscaleInfo(){return null;}hitTest(){return null;}
 set(ops){this.ops=ops;this.host?.requestUpdate?.();}
 draw(ctx,t){
  if(!this.ops.length)return;const dpr=t.dpr,W=t.plotWidth*dpr,H=t.plotHeight*dpr;if(!(W>0&&H>0))return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();ctx.scale(dpr,dpr);
  for(const o of this.ops){ctx.fillStyle=o.g?gradStyle(ctx,o.g):o.c;if(o.r){ctx.fillRect(o.r[0],o.r[1],o.r[2],o.r[3]);continue;}ctx.beginPath();o.p.forEach((q,k)=>k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();}
  ctx.restore();
 }
}
const unders=new WeakMap();
// 3.2.30 layers: an on-chart script's boxes, lines, polylines and its own plot lines are painted on an engine primitive slotted
// right above that indicator's series in the pane's series stack (chart.setPrimitiveStackAbove), so they keep the indicator's
// place in the layer order (the legend) and the candles can sit on top of them. Labels, markers and tables stay on the overlay.
class StudyLayer{
 constructor(){this.cv=document.createElement('canvas');this.host=null;}
 zOrder(){return 'normal';}attached(h){this.host=h;}detached(){this.host=null;}autoscaleInfo(){return null;}hitTest(){return null;}
 draw(ctx,t){const cv=this.cv;if(!cv.width||!cv.height)return;const W=t.plotWidth*t.dpr,H=t.plotHeight*t.dpr;if(!(W>0&&H>0))return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();ctx.drawImage(cv,0,0);ctx.restore();}
}
const studyLayers=new WeakMap();   // chart -> Map(instance id -> StudyLayer)
function studyLayerOf(w,id){
 let m=studyLayers.get(w.chart);if(!m){m=new Map();studyLayers.set(w.chart,m);}
 let L=m.get(id);if(L&&L.host)return L;
 const host=w.chart.tradeHost?.();if(!host)return null;
 if(!L){L=new StudyLayer();m.set(id,L);}
 try{host.addPrimitive(L);}catch{return null;}
 return L;
}
function layerCtx(L,W,H,dpr){
 const cv=L.cv;if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
 const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.setTransform(dpr,0,0,dpr,0,0);return c;
}
function dropStudyLayers(w,keep){
 const m=studyLayers.get(w.chart);if(!m)return;
 for(const [id,L] of m)if(!keep||!keep.has(id)){try{w.chart.tradeHost?.()?.removePrimitive(L);}catch{}m.delete(id);}
}
// the same fill / band an UnderLayer paints, painted at once on a pane's own canvas (pane scripts have no layer below their series)
function paintOp(g,o){g.fillStyle=o.g?gradStyle(g,o.g):o.c;if(o.r){g.fillRect(o.r[0],o.r[1],o.r[2],o.r[3]);return;}g.beginPath();o.p.forEach((q,k)=>k?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill();}
function underOf(w){
 let u=unders.get(w.chart);if(u)return u;
 const host=w.chart.tradeHost?.();if(!host)return null;
 u=new UnderLayer();host.addPrimitive(u);unders.set(w.chart,u);return u;
}
function layerOf(w){
 let st=canvases.get(w);if(st?.canvas.isConnected)return st;
 const stage=w.root.querySelector('.oac-stage');if(!stage)return null;
 const canvas=document.createElement('canvas');canvas.className='penny-obj-layer';stage.append(canvas);
 st={canvas,sig:''};canvases.set(w,st);return st;
}
const clearCanvas=st=>{const cv=st.canvas;cv.getContext('2d').clearRect(0,0,cv.width,cv.height);st.sig='';st.hits=[];};
// the engine's legend rows and the "Indicators N" toggle of a pane (pane coordinates): the object layer sits above the chart canvas,
// so it leaves these spots empty and labels never cover the legend
function legendBoxes(chart,paneIndex){
 const out=[];
 try{for(const l of chart._legends||[])if(l.paneIndex===paneIndex&&l.legend._box)out.push(l.legend._box);}catch{}
 try{for(const p of chart.panes?.()[paneIndex]?.primitives?.()||[])if(p._bounds&&p._options&&'collapsed' in p._options){const b=p._bounds;out.push({x:b.x,y:b.y,w:b.width,h:b.height});}}catch{}
 return out;
}

function drawMarker(g,x,y,m){
 const r=SIZES[m.size]||5;g.fillStyle=g.strokeStyle=rgba(m.color,m.alpha);g.lineWidth=1.6;
 switch(m.shape){
  case 'circle':g.beginPath();g.arc(x,y,r*.7,0,Math.PI*2);g.fill();break;
  case 'square':g.fillRect(x-r*.7,y-r*.7,r*1.4,r*1.4);break;
  case 'diamond':g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fill();break;
  case 'triangleup':g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y+r*.8);g.lineTo(x-r,y+r*.8);g.closePath();g.fill();break;
  case 'triangledown':g.beginPath();g.moveTo(x,y+r);g.lineTo(x+r,y-r*.8);g.lineTo(x-r,y-r*.8);g.closePath();g.fill();break;
  case 'arrowup':g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r*.9,y);g.lineTo(x+r*.35,y);g.lineTo(x+r*.35,y+r);g.lineTo(x-r*.35,y+r);g.lineTo(x-r*.35,y);g.lineTo(x-r*.9,y);g.closePath();g.fill();break;
  case 'arrowdown':g.beginPath();g.moveTo(x,y+r);g.lineTo(x+r*.9,y);g.lineTo(x+r*.35,y);g.lineTo(x+r*.35,y-r);g.lineTo(x-r*.35,y-r);g.lineTo(x-r*.35,y);g.lineTo(x-r*.9,y);g.closePath();g.fill();break;
  case 'cross':g.beginPath();g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r);g.stroke();break;
  case 'xcross':g.beginPath();g.moveTo(x-r,y-r);g.lineTo(x+r,y+r);g.moveTo(x+r,y-r);g.lineTo(x-r,y+r);g.stroke();break;
  case 'flag':g.beginPath();g.moveTo(x,y+r);g.lineTo(x,y-r);g.stroke();g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r*1.4,y-r*.4);g.lineTo(x,y+r*.2);g.closePath();g.fill();break;
  case 'labelup':case 'labeldown':{const t=m.text||'';g.font='11px sans-serif';const w=Math.max(r*2,Math.ceil(g.measureText(t).width)+8);g.beginPath();g.roundRect(x-w/2,y-r-2,w,r*2+4,3);g.fill();g.fillStyle=rgba(m.textColor||'#ffffff',1);g.font='11px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y);return;}
  case 'char':g.font=Math.round(r*2.6+4)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(m.char||'●',x,y);break;
 }
 if(m.text&&m.shape!=='labelup'&&m.shape!=='labeldown'){g.fillStyle=rgba(m.textColor||m.color,1);g.font='10px sans-serif';g.textAlign='center';g.textBaseline=m.position==='below'?'top':'bottom';g.fillText(m.text,x,m.position==='below'?y+r+2:y-r-2);}
}
const LABEL_SHAPES=new Set(['circle','square','diamond','cross','xcross','triangleup','triangledown','arrowup','arrowdown','flag']);
// label_up / label_down on the price chart: the bubble is lifted clear of the candles and of the bubbles placed before it,
// and joined to its point (the wick tip) by a long, slightly slanted tail. hit(x0, y0, x1, y1, tail) tells whether a rect is taken.
// candidates are tried shortest first (a sideways shift costs more than height, so the tail stays only slightly slanted);
// tails = the tails already drawn [x1, y1, x2, y2]: a new tail does not cross them and a new bubble does not cover them
const CALLOUT_DX=[12,-12,24,-24,0,40,-40,60,-60,85,-85,115,-115,150,-150,190,-190];
const CALLOUT_TRIES=[];for(let gap=20;gap<=600;gap+=6)for(const dx of CALLOUT_DX)CALLOUT_TRIES.push([gap,dx,gap+Math.abs(dx)*1.6]);
CALLOUT_TRIES.sort((a,b)=>a[2]-b[2]);
const segX=(a,b,c,d)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};
const segRect=(a,b,r)=>{const ns=Math.max(8,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let k=0;k<=ns;k++){const f=k/ns,px=a[0]+(b[0]-a[0])*f,py=a[1]+(b[1]-a[1])*f;if(px>r[0]&&px<r[2]&&py>r[1]&&py<r[3])return true;}return false;};
// first within a short reach keeping clear of the other tails; then (crowded spot) a tail may cross another one rather than run across the chart;
// then (a point in a pocket of lower lows / higher highs) the tail may run over candles; last, the bubble may cover another label's point.
// hit(mode) gives the obstacle test of a pass: 0 = all, 1 = tails pass over candles, 2 = as 1 and the reserved points are ignored
// the result keeps the pass (mode) and the offset (gap, dx) it was found with, so the next frame can try the same spot first
const CALLOUT_PASSES=[[0,true,130],[0,false,600],[1,false,600],[2,false,600]];
function calloutBox(x,y,bw,bh,dir,W,H,hit,tails){
 for(const [mode,useTails,reach] of CALLOUT_PASSES){const c=calloutTry(x,y,bw,bh,dir,W,H,hit(mode),useTails?tails:[],reach);if(c){c.mode=mode;return c;}}
 return null;
}
function calloutTry(x,y,bw,bh,dir,W,H,hit,tails,reach){
 for(const [gap,dx] of CALLOUT_TRIES){if(gap>reach)continue;const c=calloutAt(x,y,bw,bh,dir,W,H,hit,tails,gap,dx);if(c)return c;}
 return null;
}
function calloutAt(x,y,bw,bh,dir,W,H,hit,tails,gap,dx){
 const cx=Math.min(W-bw/2-2,Math.max(bw/2+2,x+dx)),bx=cx-bw/2,by=dir<0?y-gap-bh:y+gap;
 if(by<2||by+bh>H-2)return null;
 const R=[bx-2,by-2,bx+bw+2,by+bh+2];if(hit(R[0],R[1],R[2],R[3],false))return null;
 const tx=cx+(x-cx)*.35,ty=dir<0?by+bh:by;   // the tail leaves the bubble between its centre and the point
 const ns=Math.max(10,Math.ceil(Math.hypot(x-tx,y-ty)/3));   // every ~3 px, up to 2 px short of the point
 for(let k=1;k<ns;k++){const f=k/ns,px=tx+(x-tx)*f,py=ty+(y-ty)*f;if(Math.hypot(x-px,y-py)<2)break;if(hit(px-.5,py-.5,px+.5,py+.5,true))return null;}
 for(const t of tails)if(segX([tx,ty],[x,y],[t[0],t[1]],[t[2],t[3]])||segRect([t[0],t[1]],[t[2],t[3]],R))return null;
 return {bx,by,tx,ty,gap,dx};
}
// when the old spot is taken: the free spot closest to it (a small step instead of a jump), or null
function calloutNear(x,y,bw,bh,dir,W,H,hit,tails,m){
 const near=CALLOUT_TRIES.filter(([gap,dx])=>Math.abs(gap-m.gap)<=48&&Math.abs(dx-m.dx)<=60).sort((a,b)=>Math.abs(a[0]-m.gap)+Math.abs(a[1]-m.dx)*1.6-Math.abs(b[0]-m.gap)-Math.abs(b[1]-m.dx)*1.6);
 for(const [gap,dx] of near){const c=calloutAt(x,y,bw,bh,dir,W,H,hit,tails,gap,dx);if(c)return c;}
 return null;
}
const calloutCost=c=>c.gap+Math.abs(c.dx)*1.6;
// the bubble size of a label (same metrics as drawLabel)
function labelSize(g,l){
 const pad=4,fs=Math.round(({tiny:9,small:11,normal:13,large:16,huge:20}[l.size]||11)*tagFont);g.font=fs+'px sans-serif';
 const lines=labelText(l).split(String.fromCharCode(10)),lh=fs+2;
 return [Math.max(0,...lines.map(s=>g.measureText(s).width))+pad*2,lines.length*lh+pad*2-2];
}
// returns the label's bounding rect [x0, y0, x1, y1] on the canvas (hit area of its tooltip)
// place(bw, bh, dir): optional callout layout for the up / down box styles (null = the plain TradingView pointer)
// 3.2.34: callout bubble fill opacity of the study being painted (common script option "말풍선 투명도", default 45% → 0.55)
const flipCache=new WeakMap();
let tagFill=.55,tagBorder=0,tagFont=1,tagCallout=false,tagPreset='bubble';
// 3.2.65: bubble look presets (app-wide in penny.tagLookAll.preset, or a study's __tagPreset): how much a signal label shows.
// clean = a small dot (the name on hover), code = the signal code as plain text, bubble = the callout as before, detail = the callout plus one line of the reason
const TAG_PRESETS=['clean','code','bubble','detail'];
export const TAG_PRESET_NAMES=[['clean',l10n('scriptCommon.tagPresetClean')],['code',l10n('scriptCommon.tagPresetCode')],['bubble',l10n('scriptCommon.tagPresetBubble')],['detail',l10n('scriptCommon.tagPresetDetail')]];
const BUBBLE_STYLES=new Set(['down','up','left','right','center','lower_left','lower_right','upper_left','upper_right']);
// detail: the bubble's text plus the first line of the reason from its tooltip (cut short)
// the reason of a signal: the first line of its explanation paragraph; the shared opening line (slot, 'virtual trade', price) is not a reason
const reasonLine=tip=>{const NL=String.fromCharCode(10),parts=tip.split(new RegExp(NL+'\\s*'+NL)),generic=/가상 매매|직접 고름|슬롯|같은 봉에 여러|설정창 순서/,cand=[...(parts[1]?parts[1].split(NL):[]),...parts[0].split(NL).slice(1),...parts.slice(2).flatMap(p=>p.split(NL))];return (cand.map(x=>x.trim()).find(x=>x&&!generic.test(x)))||'';};
// 3.2.92: the reason line is kept short: a repeat of the bubble's own name is dropped ("TP1 268.50" under "TP1" -> "268.50"),
// it ends before the first bracket, colon, comparison or the particle after the key value ("종가 263.21 가 21선 …" -> "종가 263.21"), 14 characters at most
const shortWhy=(t,why)=>{let w=why.trim();const name=t.replace(/[^\p{L}\p{N}\s.]/gu,'').trim();if(name&&w.startsWith(name))w=w.slice(name.length).trim();
 w=w.split(/\s*[(（:：<>≥≤·→]|\s(?:가|이|는|은|를|을)\s/)[0].trim();return w.length>14?w.slice(0,13)+'…':w;};
const labelText=l=>{const t=String(l.text),NL=String.fromCharCode(10),shown=t;if(tagPreset!=='detail'||!l.tooltip||!t)return shown;const why=shortWhy(t,reasonLine(String(l.tooltip)));return why?shown+NL+why:shown;};
// 3.2.38: parts an app indicator marked with a display group (grp, e.g. 'tag'): __on_<grp> false hides them,
// __op_<grp> (0-100 %) fades shape and text together. Painting only: the script does not run again.
const groupAlphaOf=study=>{const s=study?.settings?.()||{};return x=>{const k=x&&x.grp;if(!k)return 1;if(s['__on_'+k]===false)return 0;const v=Number(s['__op_'+k]);return Number.isFinite(v)?Math.min(100,Math.max(0,v))/100:1;};};
// (part of the repaint signature: a changed switch or opacity repaints at once)
const groupSigOf=study=>{const s=study?.settings?.()||{};return Object.keys(s).filter(k=>k.startsWith('__on_')||k.startsWith('__op_')||k.startsWith('__tag')).sort().map(k=>k+'='+s[k]).join('&');};
// 3.2.85: one app-wide bubble look (penny.tagLookAll, every key filled by display-style.mjs) from the 말풍선 · 설명 panel; it always wins over a study's own __tag* settings
const globalLook=()=>getLook();
const tagLookOf=study=>{let s=study?.settings?.()||{};{const all=globalLook();if(all)s={...s,...(all.border!=null?{__tagBorder:all.border}:{}),...(all.font!=null?{__tagFont:all.font}:{}),...(all.layout!=null?{__tagLayout:all.layout}:{}),...(all.fill!=null?{__tagTransparency:all.fill}:{}),...(all.preset!=null?{__tagPreset:all.preset}:{})};}const b=Number(s.__tagBorder),f=Number(s.__tagFont);return {border:Number.isFinite(b)?Math.min(2,Math.max(0,Math.round(b))):0,font:Number.isFinite(f)?Math.min(200,Math.max(60,f))/100:1,callout:Number(s.__tagLayout)===1,preset:(TAG_PRESETS.includes(s.__tagPreset)?s.__tagPreset:'bubble')==='detail'&&s.tagWhy===false?'bubble':(TAG_PRESETS.includes(s.__tagPreset)?s.__tagPreset:'bubble')};};   // 3.2.92: a study input tagWhy=false keeps its bubbles to the name only, even with the app-wide 'detail' look
const tagFillOf=study=>{let src=study?.settings?.()||{};{const all=globalLook();if(all&&all.fill!=null)src={...src,__tagTransparency:all.fill};}const v=Number(src.__tagTransparency);return Number.isFinite(v)?1-Math.min(100,Math.max(0,v))/100:.55;};
// clean: a dot next to the point, on the side the bubble would take; code: the label text with no box, in the bubble's colour
function plainTag(g,x,y,l,fs){
 const st=l.style||'down',side=st==='up'?1:st==='down'?-1:0,col=l.color&&l.alpha>0?l.color:l.textColor;
 if(tagPreset==='clean'){const r=Math.max(2.5,3.5*tagFont),cy=y+side*(r+3);g.fillStyle=rgba(col,1);g.beginPath();g.arc(x,cy,r,0,Math.PI*2);g.fill();g.lineWidth=1;g.strokeStyle='rgba(0,0,0,.7)';g.stroke();return [x-r-3,cy-r-3,x+r+3,cy+r+3];}
 const f=Math.round(fs*.92);g.font='600 '+f+'px sans-serif';const lines=String(l.text).split(String.fromCharCode(10)),lh=f+2,h=lines.length*lh,w=Math.max(0,...lines.map(t=>g.measureText(t).width));
 const cy=side?y+side*(h/2+4):y;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
 lines.forEach((ln,k)=>{const ty=cy-lh*(lines.length-1)/2+k*lh;g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.85)';g.strokeText(ln,x,ty);g.fillStyle=rgba(col,1);g.fillText(ln,x,ty);});
 return [x-w/2-2,cy-h/2-2,x+w/2+2,cy+h/2+2];
}
function drawLabel(g,x,y,l,W,place){
 const pad=4,fs=Math.round(({tiny:9,small:11,normal:13,large:16,huge:20}[l.size]||11)*tagFont);g.font=fs+'px sans-serif';
 const edge=(x0,y0,w0,h0)=>{if(tagBorder>0&&l.color&&l.alpha>0){g.save();g.strokeStyle=rgba(l.textColor,.85);g.lineWidth=tagBorder===2?2:1;g.beginPath();g.roundRect(x0,y0,w0,h0,3);g.stroke();g.restore();}};
 if((tagPreset==='clean'||tagPreset==='code')&&BUBBLE_STYLES.has(l.style||'down')&&l.text)return plainTag(g,x,y,l,fs);
 const lines=labelText(l).split(String.fromCharCode(10)),lh=fs+2,tw=Math.max(0,...lines.map(s=>g.measureText(s).width)),bw=tw+pad*2,bh=lines.length*lh+pad*2-2,st=l.style||'down';
 const text=(cx,cy,outline)=>{g.textAlign='center';g.textBaseline='middle';lines.forEach((ln,k)=>{const ty=cy-lh*(lines.length-1)/2+k*lh;if(outline){g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.85)';g.strokeText(ln,cx,ty);}g.fillStyle=rgba(l.textColor,1);g.fillText(ln,cx,ty);});};
 if(st==='none'||st==='text_outline'){text(x,y,st==='text_outline');return [x-bw/2,y-bh/2,x+bw/2,y+bh/2];}
 if(LABEL_SHAPES.has(st)){drawMarker(g,x,y,{shape:st,color:l.color||l.textColor,alpha:l.alpha,size:l.size==='tiny'?'tiny':l.size==='large'?'large':l.size==='huge'?'huge':'small'});if(l.text){g.fillStyle=rgba(l.textColor,1);text(x,y-fs-6,false);}const r=Math.max(SIZES[l.size]||5,6);return l.text?[Math.min(x-r,x-bw/2),y-fs-6-bh/2,Math.max(x+r,x+bw/2),y+r]:[x-r,y-r,x+r,y+r];}
 // box position and pointer side (the label_left style has its pointer on the LEFT, so the box sits to the right of the point)
 let bx=x-bw/2,by=y-bh-7,ptr='down';
 if(st==='up'){by=y+7;ptr='up';}
 else if(st==='left'){bx=x+7;by=y-bh/2;ptr='left';}
 else if(st==='right'){bx=x-bw-7;by=y-bh/2;ptr='right';}
 else if(st==='center'){by=y-bh/2;ptr=null;}
 else if(st==='lower_left'){bx=x;by=y-bh;ptr='lower_left';}
 else if(st==='lower_right'){bx=x-bw;by=y-bh;ptr='lower_right';}
 else if(st==='upper_left'){bx=x;by=y;ptr='upper_left';}
 else if(st==='upper_right'){bx=x-bw;by=y;ptr='upper_right';}
 const co=(st==='down'||st==='up')&&place?place(bw,bh,st==='down'?-1:1):null;
 if(co){
  bx=co.bx;by=co.by;const dir=co.dir??(st==='down'?-1:1),ty=co.ty-dir,hw=Math.max(2,Math.min(5,bw/2-4)),len=Math.hypot(x-co.tx,y-ty)||1;
  // a curved, tapering tail: both edges bow the same way (control points pushed sideways off the straight line)
  const bend=Math.min(6,len*.12)*(x>=co.tx?1:-1),mx=(co.tx+x)/2+(-(y-ty)/len)*bend,my=(ty+y)/2+((x-co.tx)/len)*bend;
  if(l.color&&l.alpha>0){
   // 3.2.28: callout bubbles are see-through (box and tail) so the candles behind them stay visible
   g.fillStyle=rgba(l.color,l.alpha*tagFill);g.beginPath();g.roundRect(bx,by,bw,bh,3);
   // same winding as the box, so the semi-transparent union is filled once
   const a=dir<0?co.tx+hw:co.tx-hw,b=dir<0?co.tx-hw:co.tx+hw;g.moveTo(a,ty);g.quadraticCurveTo(mx+(a-co.tx)*.4,my,x,y);g.quadraticCurveTo(mx+(b-co.tx)*.4,my,b,ty);g.closePath();g.fill();edge(bx,by,bw,bh);
  }else{g.strokeStyle=rgba(l.textColor,.6);g.lineWidth=1;g.beginPath();g.moveTo(co.tx,ty);g.quadraticCurveTo(mx,my,x,y);g.stroke();}
  text(bx+bw/2,by+bh/2,false);
  return [bx,by,bx+bw,by+bh];
 }
 if(l.color&&l.alpha>0){
  g.fillStyle=rgba(l.color,l.alpha);g.beginPath();g.roundRect(bx,by,bw,bh,3);g.fill();edge(bx,by,bw,bh);
  g.beginPath();
  if(ptr==='down'){g.moveTo(x-4,by+bh);g.lineTo(x+4,by+bh);g.lineTo(x,y);}
  else if(ptr==='up'){g.moveTo(x-4,by);g.lineTo(x+4,by);g.lineTo(x,y);}
  else if(ptr==='left'){g.moveTo(bx,y-4);g.lineTo(bx,y+4);g.lineTo(x,y);}
  else if(ptr==='right'){g.moveTo(bx+bw,y-4);g.lineTo(bx+bw,y+4);g.lineTo(x,y);}
  else if(ptr==='lower_left'){g.moveTo(bx,by+bh-5);g.lineTo(bx+5,by+bh);g.lineTo(x,y);}
  else if(ptr==='lower_right'){g.moveTo(bx+bw,by+bh-5);g.lineTo(bx+bw-5,by+bh);g.lineTo(x,y);}
  else if(ptr==='upper_left'){g.moveTo(bx,by+5);g.lineTo(bx+5,by);g.lineTo(x,y);}
  else if(ptr==='upper_right'){g.moveTo(bx+bw,by+5);g.lineTo(bx+bw-5,by);g.lineTo(x,y);}
  g.closePath();g.fill();
 }
 text(bx+bw/2,by+bh/2,false);
 return [Math.min(bx,x),Math.min(by,y),Math.max(bx+bw,x),Math.max(by+bh,y)];
}

// Pine tables: laid out by column width / row height (auto from the text) and pinned to a corner / edge of the price pane
const TSIZE={tiny:9,small:11,normal:13,large:16,huge:20};
const TPAD=5,TMARGIN=8;
function drawTable(g,t,W,H){
 const cols=t.columns,rows=t.rows,cells=t.cells.filter(c=>c.col<cols&&c.row<rows);
 const cw=new Array(cols).fill(0),rh=new Array(rows).fill(0);
 for(const c of cells){
  const fs=TSIZE[c.size]||13;g.font=fs+'px sans-serif';
  const tw=c.text?Math.max(...String(c.text).split(String.fromCharCode(10)).map(x=>g.measureText(x).width)):0,lines=c.text?String(c.text).split(String.fromCharCode(10)).length:1;
  const w=c.width>0?W*c.width/100:tw+TPAD*2,h=c.height>0?H*c.height/100:lines*(fs+3)+TPAD*2;
  if(c.colspan===1)cw[c.col]=Math.max(cw[c.col],w);
  if(c.rowspan===1)rh[c.row]=Math.max(rh[c.row],h);
 }
 for(const c of cells){ // merged cells: stretch the last column / row when the sum is too small
  if(c.colspan>1){const have=cw.slice(c.col,c.col+c.colspan).reduce((a,b)=>a+b,0),fs=TSIZE[c.size]||13;g.font=fs+'px sans-serif';const need=(c.text?g.measureText(c.text).width:0)+TPAD*2;if(need>have)cw[Math.min(cols-1,c.col+c.colspan-1)]+=need-have;}
 }
 // columns / rows that no cell covers take no space (TradingView collapses them): table.new(..., 100, 100) with six filled cells is a small box, not a 100x100 grid
 const colUsed=new Array(cols).fill(false),rowUsed=new Array(rows).fill(false);
 for(const c of cells){for(let i=c.col;i<Math.min(cols,c.col+c.colspan);i++)colUsed[i]=true;for(let i=c.row;i<Math.min(rows,c.row+c.rowspan);i++)rowUsed[i]=true;}
 for(let i=0;i<cols;i++)if(!cw[i])cw[i]=colUsed[i]?TPAD*2:0;
 for(let i=0;i<rows;i++)if(!rh[i])rh[i]=rowUsed[i]?(TSIZE.normal+3)+TPAD*2:0;
 const tw=cw.reduce((a,b)=>a+b,0),th=rh.reduce((a,b)=>a+b,0);
 const pos=t.position||'top_right';
 const x0=/left/.test(pos)?TMARGIN:/right/.test(pos)?W-tw-TMARGIN-60:(W-tw)/2;
 const y0=/top/.test(pos)?TMARGIN+34:/bottom/.test(pos)?H-th-TMARGIN-28:(H-th)/2;
 const xs=[x0],ys=[y0];for(let i=0;i<cols;i++)xs.push(xs[i]+cw[i]);for(let i=0;i<rows;i++)ys.push(ys[i]+rh[i]);
 if(t.bgColor&&t.bgAlpha>0){g.fillStyle=rgba(t.bgColor,t.bgAlpha);g.fillRect(x0,y0,tw,th);}
 for(const c of cells){
  const x=xs[c.col],y=ys[c.row],w=xs[Math.min(cols,c.col+c.colspan)]-x,h=ys[Math.min(rows,c.row+c.rowspan)]-y;
  if(c.bgColor&&c.bgAlpha>0){g.fillStyle=rgba(c.bgColor,c.bgAlpha);g.fillRect(x,y,w,h);}
  if(t.borderColor&&t.borderWidth>0){g.strokeStyle=rgba(t.borderColor,t.borderAlpha);g.lineWidth=t.borderWidth;g.strokeRect(x+.5,y+.5,w,h);}
  if(c.text){
   const fs=TSIZE[c.size]||13;g.font=fs+'px sans-serif';g.fillStyle=rgba(c.textColor||'#d4d4d4',1);g.textBaseline='middle';
   const lines=String(c.text).split(String.fromCharCode(10)),lh=fs+3,top=c.valign==='top'?y+TPAD+lh/2:c.valign==='bottom'?y+h-TPAD-lh*(lines.length-.5):y+h/2-lh*(lines.length-1)/2;
   lines.forEach((ln,k)=>{g.textAlign=c.halign==='left'?'left':c.halign==='right'?'right':'center';g.fillText(ln,c.halign==='left'?x+TPAD:c.halign==='right'?x+w-TPAD:x+w/2,top+k*lh);});
  }
 }
 if(t.frameColor&&t.frameWidth>0){g.strokeStyle=rgba(t.frameColor,t.frameAlpha);g.lineWidth=t.frameWidth;g.strokeRect(x0+.5,y0+.5,tw,th);}
}

function paneLayer(w,id){
 let m=paneCanvases.get(w);if(!m){m=new Map();paneCanvases.set(w,m);}
 let st=m.get(id);if(st?.canvas.isConnected)return st;
 const stage=w.root.querySelector('.oac-stage');if(!stage)return null;
 const canvas=document.createElement('canvas');canvas.className='penny-obj-layer';stage.append(canvas);
 st={canvas,sig:'',token:'penny-obj:'+id,scale:null};m.set(id,st);return st;
}
function dropPaneLayer(w,id){const m=paneCanvases.get(w),st=m&&m.get(id);if(!st)return;try{st.scale&&st.scale.clearOwnedFixedRange(st.token);}catch{}st.canvas.remove();m.delete(id);}
// the price range a pane script's objects need (its own plots included), so they are inside the pane's scale
function objectRange(o,plots){
 let lo=Infinity,hi=-Infinity;const add=v=>{if(typeof v==='number'&&Number.isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v;}};
 for(const b of o.boxes||[])if(!b.fo){add(b.top);add(b.bottom);}
 for(const l of o.lines||[])if(!l.fo){add(l.y1);add(l.y2);}
 for(const l of o.labels||[])if(!l.fo&&(l.yloc==='price'||l.yloc===undefined))add(l.y);
 for(const cs of o.candles||[])if(!cs.fo)for(const k of ['high','low'])for(const v of cs[k]||[])add(v);
 if(!(hi>=lo))return null;
 for(const p of plots||[])if(!p.forceOverlay)for(const v of p.values||[])add(v);
 const pad=(hi-lo||Math.abs(hi)||1)*.08;return {min:lo-pad,max:hi+pad};
}

// indicator(..., scale = scale.none): the drawings sit on their own scale that fits them into the pane (not on the price scale, so a 0..1 spider chart or a cone built from tick sizes is fully visible)
function noneRange(o){
 let lo=Infinity,hi=-Infinity;const add=v=>{if(typeof v==='number'&&Number.isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v;}};
 for(const b of o.boxes||[]){add(b.top);add(b.bottom);}
 for(const l of o.lines||[]){add(l.y1);add(l.y2);}
 for(const l of o.labels||[])if(l.yloc==='price'||l.yloc===undefined)add(l.y);
 for(const p of o.polys||[])for(const q of p.pts||p.points||[])add(q.y);
 return hi>lo?{lo,hi}:null;
}
function draw(w,st,studies,showTables,tgt){
 tgt=tgt||{};const onPane=!!tgt.ind,pane=onPane?tgt.pane:paneOf(w),stage=st.canvas.parentElement;if(!pane||!stage)return;
 const data=w.series.getData();if(data.length<2){clearCanvas(st);if(!onPane){unders.get(w.chart)?.set([]);dropStudyLayers(w);}return;}
 const bars=barsOf(w),n=bars.length,last=bars[n-1],chart=w.chart,pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect(),dpr=window.devicePixelRatio||1,W=Math.round(pr.width),H=Math.round(pr.height);
 // result of each study (null while the sandbox is still computing)
 const parts=studies.map(s=>{const store=scriptObjectStore(s.indicatorId);const r=store.get(bars,s.settings());return r?{study:s,r,placement:store.meta.placement,scaleNone:!!store.meta.scaleNone&&store.meta.placement==='onchart'}:null;}).filter(Boolean);
 const vr=chart.getVisibleLogicalRange?.();
 let offY=0,pi;
 if(onPane){
  pi=tgt.ind.paneIndex;const p0=chart.panes?.()[0]?.element;offY=p0?pr.top-p0.getBoundingClientRect().top:0;
  // make the pane's scale cover the objects (a script with no plot has an empty 0..1 scale)
  const rg=parts[0]?objectRange(parts[0].r.objects||{},parts[0].r.plots):null,pn=chart.panes()[pi],sc=pn&&(pn._rightScale||pn.scaleOf?.('right'));
  if(rg&&sc&&typeof sc.setOwnedFixedRange==='function'){st.scale=sc;const cur=typeof sc.fixedRange==='function'?sc.fixedRange():sc.fixedRange;if(!cur||Math.abs(cur.min-rg.min)>1e-9||Math.abs(cur.max-rg.max)>1e-9)try{sc.setOwnedFixedRange(st.token,rg);}catch{}}
 }
 const toY=p=>chart.priceToCoordinate(p,pi);
 const legends=legendBoxes(chart,onPane?pi:0);
 const sig=[legends.map(b=>[b.x,b.y,b.w,b.h].map(Math.round).join(':')).join(';'),W,H,Math.round(offY),Math.round(pr.left-sr.left),Math.round(pr.top-sr.top),vr?.from?.toFixed(3),vr?.to?.toFixed(3),toY(last.close)?.toFixed(1),toY(bars[Math.max(0,n-30)].high)?.toFixed(1),onPane?toY(0)?.toFixed(1)+','+toY(1)?.toFixed(1):'',n,last.time,last.close,showTables,(localStorage.getItem('penny.tagLookAll')||''),parts.map(p=>p.study.id+':'+(p.r.objects?Object.values(p.r.objects).length:0)+':'+p.r.plots.length+':'+(p.r.ver||0)+':'+tagFillOf(p.study)+':'+groupSigOf(p.study)).join(',')].join('|');
 if(sig===st.sig)return;st.sig=sig;st.hits=[];
 const cv=st.canvas;Object.assign(cv.style,{left:(pr.left-sr.left)+'px',top:(pr.top-sr.top)+'px',width:W+'px',height:H+'px'});
 if(cv.width!==W*dpr||cv.height!==H*dpr){cv.width=W*dpr;cv.height=H*dpr;}
 const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 const dt=n>1?bars[n-1].time-bars[n-2].time:60,timeOf=idx=>idx>=n?bars[n-1].time+(idx-n+1)*dt:idx<0?bars[0].time+idx*dt:bars[Math.floor(idx)].time+(idx-Math.floor(idx))*dt;
 const X=(v,xloc)=>v===null||v===undefined||Number.isNaN(v)?NaN:chart.timeToCoordinate(xloc==='time'?v:timeOf(v)),Y0=p=>p===null||p===undefined||Number.isNaN(p)?NaN:toY(p)-offY,finite=(...v)=>v.every(Number.isFinite);
 let Y=Y0;
 const from=Math.max(0,Math.floor(vr?.from??0)-2),to=Math.min(n,Math.ceil(vr?.to??n)+2);
 const under=[];
 // obstacles of the label callouts: the visible candles (wick to wick), the bubbles already placed in this frame
 // and a short reserved stretch next to every callout's point (so no bubble sits on a point another tail has to reach)
 const placed=[],tails=[],anchors=[];let cxs=null,cstep=1,chalf=2;
 const takenAt=(x0,y0,x1,y1,skip,mode)=>{
  const skipX=skip?skip[0]:null;
  for(const p of placed)if(x0<p[2]&&x1>p[0]&&y0<p[3]&&y1>p[1])return true;
  if(mode<2)for(const a of anchors)if(!(skip&&a[4]===skip[0]&&a[5]===skip[1])&&x0<a[2]&&x1>a[0]&&y0<a[3]&&y1>a[1])return true;
  if(!cxs){cxs=[];cstep=Math.abs(X(from+1)-X(from))||1;chalf=Math.max(1.5,cstep*.36)+1;for(let i=from;i<to;i++){const xi=X(i),yh=Y0(bars[i].high),yl=Y0(bars[i].low);cxs.push(finite(xi,yh,yl)?[xi,yh-1,yl+1]:null);}}
  const x00=cxs[0]?.[0];if(x00===undefined||(skip&&mode>0))return false;
  const k0=Math.max(0,Math.floor((x0-chalf-x00)/cstep)-1),k1=Math.min(cxs.length-1,Math.ceil((x1+chalf-x00)/cstep)+1);
  for(let k=k0;k<=k1;k++){const c=cxs[k];if(!c||(skipX!==null&&Math.abs(c[0]-skipX)<chalf))continue;if(x0<c[0]+chalf&&x1>c[0]-chalf&&y0<c[2]&&y1>c[1])return true;}   // (a tail may end on its own bar's wick)
  return false;
 };
 for(const {study,r,placement,scaleNone} of parts){
  tagFill=tagFillOf(study);{const lk=tagLookOf(study);tagBorder=lk.border;tagFont=lk.font;tagCallout=lk.callout;tagPreset=lk.preset;}const ga=groupAlphaOf(study);
  {const nr=scaleNone?noneRange(r.objects||{}):null;if(nr){const pad=H*.06,span=H-2*pad;Y=p=>p===null||p===undefined||Number.isNaN(p)?NaN:pad+(1-(p-nr.lo)/(nr.hi-nr.lo))*span;}else Y=Y0;}
  const o=r.objects||{},pick=a=>(a||[]).filter(x=>(onPane?!x.fo:placement==='pane'?x.fo:true)&&ga(x)>0),D=onPane?selectPaneDrawables(o,r.plots):selectDrawables(placement,o,r.plots);g.save();try{g.beginPath();g.rect(0,0,W,H);g.clip();
  // shapes of an on-chart script go to its own engine layer (see StudyLayer); a pane script keeps painting on its pane canvas
  const SL=onPane?null:studyLayerOf(w,study.id),G=SL?layerCtx(SL,W,H,dpr):g;
  // an on-chart script's bands and fills go below the candles (UnderLayer); a pane script's are painted first on its own pane canvas
  const sink=onPane?op=>paintOp(g,op):op=>under.push(op);
  // background bands
  if(D.bgcolor){const bw=Math.max(1,Math.abs(X(1)-X(0)));for(let i=from;i<to;i++){const c=D.bgcolor.colors[i];if(!c)continue;const x=X(i);if(!Number.isFinite(x))continue;sink({r:[x-bw/2,0,bw,H],c:rgba(c,D.bgcolor.alphas?D.bgcolor.alphas[i]:.2)});}}
  // fills between two plots (on the script's own scale: a pane script's fills are painted on its pane, an on-chart script's below the candles; force_overlay fills of a pane script go to the price chart)
  for(const f of D.fills){const a=r.plots[f.a],b=r.plots[f.b];if(!a||!b)continue;
   if(f.grad){for(const s of gradShapes(f,a,b,from,to,X,Y)){const q=s.q;sink({p:[[q[0],q[1]],[q[2],q[3]],[q[4],q[5]],[q[6],q[7]]],g:{y0:s.y0,y1:s.y1,c0:s.c0,c1:s.c1}});}continue;}
   for(const s of fillShapes(f,a,b,from,to,X,Y)){
    let p;
    if(s.kind==='quad'){const q=s.q;p=[[q[0],q[1]],[q[2],q[3]],[q[4],q[5]],[q[6],q[7]]];}   // one trapezoid per bar pair, painted in the colour of the right-hand bar
    else{p=s.pts.map(v=>[v.x,v.ya]);for(let k=s.pts.length-1;k>=0;k--)p.push([s.pts[k].x,s.pts[k].yb]);}
    sink({p,c:rgba(s.color,s.alpha)});}}
  // plot.style_area: the area between the line and the base value 0 (the outline is drawn with the other overlay plots below)
  for(const p of D.plots)if(isAreaStyle(p.style)){const by=Y(0);
   for(const s of areaShapes(p,from,to,X,Y,by)){const q=s.q;sink({p:[[q[0],q[1]],[q[2],q[3]],[q[4],q[5]],[q[6],q[7]]],c:p.colors?s.color:rgba(s.color,s.alpha)});}}
  // boxes
  for(const b of pick(o.boxes)){G.globalAlpha=ga(b);
   let x1=X(b.left,b.xloc),x2=X(b.right,b.xloc),y1=Y(b.top),y2=Y(b.bottom);
   if(b.vband){y1=0;y2=H;}   // linefill between two vertical lines that extend both ways: a band over the whole pane height
   // box.new(..., extend = extend.right / left / both): the box runs on to the edge of the pane (a zero-width box with extend.right is a band from its start to the right edge)
   if(finite(x1,x2)&&b.extend&&b.extend!=='none'){const lo=Math.min(x1,x2),hi=Math.max(x1,x2);x1=(b.extend==='left'||b.extend==='both')?0:lo;x2=(b.extend==='right'||b.extend==='both')?W:hi;}
   if(!finite(x1,x2,y1,y2)||Math.max(x1,x2)<-10||Math.min(x1,x2)>W+10)continue;
   const l=Math.min(x1,x2),t=Math.min(y1,y2),bw=Math.abs(x2-x1),bh=Math.abs(y2-y1);
   if(b.bgColor&&b.bgAlpha>0){G.fillStyle=rgba(b.bgColor,b.bgAlpha);G.fillRect(l,t,bw,bh);}
   if(b.borderColor&&b.borderWidth>0){G.strokeStyle=rgba(b.borderColor,b.borderAlpha);G.lineWidth=b.borderWidth;G.setLineDash(DASH[b.borderStyle]);G.strokeRect(l+.5,t+.5,bw,bh);G.setLineDash([]);}
   const fs0=({tiny:8,small:10,normal:12,large:15,huge:19,auto:11})[b.textSize]||11;
   if(b.text&&boxTextFits(bh,fs0,String(b.text).split(String.fromCharCode(10)).length)){   // text that does not fit into the box is not printed (a dense grid of thin boxes would otherwise be a wall of overlapping text)
    const fs=fs0,lines=String(b.text).split(String.fromCharCode(10)),lh=fs+2,hal=b.textHalign||'center',val=b.textValign||'center';
    G.fillStyle=rgba(b.textColor||b.borderColor||'#ffffff',1);G.font=fs+'px sans-serif';G.textAlign=hal;G.textBaseline='middle';
    const px=hal==='left'?l+4:hal==='right'?l+bw-4:l+bw/2,top=val==='top'?t+3+lh/2:val==='bottom'?t+bh-3-lh*(lines.length-.5):t+bh/2-lh*(lines.length-1)/2;
    lines.forEach((ln,k)=>G.fillText(ln,px,top+k*lh));
   }
  }
  G.globalAlpha=1;
  // polylines (closed = filled polygon; a na line colour draws no outline)
  for(const pg of pick(o.polys)){G.globalAlpha=ga(pg);
   const P=pg.pts.map(q=>[X(q.x,pg.xloc),Y(q.y)]).filter(q=>finite(q[0],q[1]));if(P.length<2)continue;
   G.beginPath();G.moveTo(P[0][0],P[0][1]);
   if(pg.curved&&P.length>2){for(let k=1;k<P.length-1;k++){const mx=(P[k][0]+P[k+1][0])/2,my=(P[k][1]+P[k+1][1])/2;G.quadraticCurveTo(P[k][0],P[k][1],mx,my);}G.lineTo(P[P.length-1][0],P[P.length-1][1]);}
   else for(let k=1;k<P.length;k++)G.lineTo(P[k][0],P[k][1]);
   if(pg.closed)G.closePath();
   if(pg.fillColor&&pg.fillAlpha>0){G.fillStyle=rgba(pg.fillColor,pg.fillAlpha);G.fill();}
   if(pg.lineColor&&pg.width>0){G.strokeStyle=rgba(pg.lineColor,pg.lineAlpha);G.lineWidth=pg.width;G.setLineDash(DASH[pg.style]);G.stroke();G.setLineDash([]);}
  }
  G.globalAlpha=1;
  // stemmed tags (a label_up / label_down at some distance from its bar + a vertical line from the bar's low /
  // high to it): the stem is not drawn; the bubble points at its own bar's wick tip with a tail of its own (3.2.19).
  // 3.2.27: rising signals (green box) sit above the bar, falling ones (red box) below it, others where the script put
  // them. Each bubble keeps a fixed 28 px (14 before 3.2.28) from its own wick, like TradingView's abovebar / belowbar labels, so it moves with
  // its candle and never jumps (no look at other bars or bubbles); bubbles of one bar and side stack outwards.
  const stems=new Set(),tagCo=new Map();
  if(!onPane&&Y===Y0){
   const lab=pick(o.labels).filter(l=>(l.style==='up'||l.style==='down')&&(l.yloc==='price'||l.yloc===undefined)&&l.text);
   if(lab.length){
    const vert=new Map();for(const ln of pick(o.lines))if(ln.x1===ln.x2&&(ln.extend||'none')==='none'&&(ln.xloc||'bar_index')!=='time')(vert.get(ln.x1)||vert.set(ln.x1,[]).get(ln.x1)).push(ln);
    // green -> rising (above, -1), red -> falling (below, 1), anything else keeps its side
    const sideOf=l=>{const m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(l.color||'');if(m){const [r,gr,bl]=m.slice(1).map(h=>parseInt(h,16));
     if(gr>r+20&&gr>=bl)return -1;if(r>gr+20&&r>bl+10)return 1;}return l.style==='up'?1:-1;};
    const tags=[];
    for(const l of lab){if((l.xloc||'bar_index')==='time')continue;const stem=(vert.get(l.x)||[]).find(ln=>ln.y1===l.y||ln.y2===l.y);if(!stem)continue;
     const i=Math.round(l.x);if(!bars[i])continue;tags.push({l,stem,i,len:Math.abs(stem.y2-stem.y1)});}
    tags.sort((a,b)=>a.i-b.i||a.len-b.len);
    const prev=new Map(),placed=[];   // bar:side -> the last bubble placed there; placed: every bubble body so far (neighbouring bars' bubbles must not overlap either)
    for(const t of tags){const b0=bars[t.i],dir=sideOf(t.l),x=X(t.i),[bw,bh]=labelSize(g,t.l);
     let tip=dir>0?Y0(b0.low)+2:Y0(b0.high)-2,e=tip+dir*28;if(!finite(x,e,tip))continue;
     const k=t.i+':'+dir,u=prev.get(k);if(u){e=dir>0?u.e+u.bh+3:u.e-u.bh-3;tip=dir>0?u.e+u.bh+1:u.e-u.bh-1;}   // stack, pointing at the inner box
     // bodies of bubbles on nearby bars: move out (away from the candle) until nothing is covered
     for(let n=0;n<14;n++){const y0=dir>0?e:e-bh,hit=placed.find(p=>x-bw/2<p.x1+2&&x+bw/2>p.x0-2&&y0<p.y1+2&&y0+bh>p.y0-2);if(!hit)break;e=dir>0?hit.y1+3:hit.y0-3;}
     placed.push({x0:x-bw/2,x1:x+bw/2,y0:dir>0?e:e-bh,y1:dir>0?e+bh:e});
     prev.set(k,{e,bh});stems.add(t.stem);
     tagCo.set(t.l,{tip,co:{bx:x-bw/2,by:dir>0?e:e-bh,tx:x,ty:e,dir}});}
   }
  }
  // line segments
  for(const ln of pick(o.lines)){G.globalAlpha=ga(ln);
   let x1=X(ln.x1,ln.xloc),x2=X(ln.x2,ln.xloc),y1=Y(ln.y1),y2=Y(ln.y2);if(stems.has(ln)||!finite(x1,x2,y1,y2))continue;
   if(ln.extend!=='none'&&x2!==x1){const k=(y2-y1)/(x2-x1);if(ln.extend==='right'||ln.extend==='both'){y2+=k*(W-x2);x2=W;}if(ln.extend==='left'||ln.extend==='both'){y1-=k*x1;x1=0;}}
   // a vertical line (x1 == x2) with extend runs to the top / bottom of the pane: 'both' both ways, 'right' beyond its second point, 'left' beyond its first
   else if(ln.extend&&ln.extend!=='none'&&x2===x1){const up=y2<=y1;if(ln.extend==='both'){y1=H;y2=0;}else if(ln.extend==='right'){y2=up?0:H;}else if(ln.extend==='left'){y1=up?H:0;}}
   G.strokeStyle=rgba(ln.color,ln.alpha);G.lineWidth=ln.width;G.setLineDash(DASH[ln.style]);G.beginPath();G.moveTo(x1,y1);G.lineTo(x2,y2);G.stroke();G.setLineDash([]);
  }
  G.globalAlpha=1;
  // lines coloured bar by bar (a segment takes the colour of its right end)
  // (on-chart scripts: only the bar-coloured ones - the engine draws the rest; pane scripts: their force_overlay plots, which are not pane series)
  D.plots.forEach(p=>{
   for(const run of lineRuns(p,from,to,X,Y)){
    G.globalAlpha=p.alpha??1;
    if(run.dots){G.lineWidth=1.5;for(const d of run.dots){G.fillStyle=G.strokeStyle=d.color;if(p.style==='cross'){G.beginPath();G.moveTo(d.x-3,d.y);G.lineTo(d.x+3,d.y);G.moveTo(d.x,d.y-3);G.lineTo(d.x,d.y+3);G.stroke();}else{G.beginPath();G.arc(d.x,d.y,Math.max(1.5,p.width*.9),0,Math.PI*2);G.fill();}}continue;}
    G.lineWidth=p.width;G.lineJoin='round';G.strokeStyle=run.color;G.beginPath();run.pts.forEach((q,k)=>k?G.lineTo(q.x,q.y):G.moveTo(q.x,q.y));G.stroke();}
   G.globalAlpha=1;});
  // plotcandle / plotbar series
  for(const cs of D.candles){
   const step=Math.abs(X(1)-X(0)),bw=Math.max(1,step*.7);G.lineWidth=1;
   for(let i=from;i<to;i++){
    const op=cs.open[i],hi=cs.high[i],lo=cs.low[i],cl=cs.close[i];if(![op,hi,lo,cl].every(v=>v!==null&&v!==undefined))continue;
    const x=X(i),yo=Y(op),yh=Y(hi),yl=Y(lo),yc=Y(cl);if(!finite(x,yo,yh,yl,yc))continue;
    if(cs.alphas&&cs.alphas[i]===0)continue;
    const body=cs.colors&&cs.colors[i]||(cl>=op?'#26a69a':'#ef5350'),a=cs.alphas?cs.alphas[i]:1,wick=cs.wickColors&&cs.wickColors[i]||body,border=cs.borderColors&&cs.borderColors[i]||body;
    if(cs.kind==='bar'){G.strokeStyle=rgba(body,a);G.beginPath();G.moveTo(x,yh);G.lineTo(x,yl);G.moveTo(x-bw/2,yo);G.lineTo(x,yo);G.moveTo(x,yc);G.lineTo(x+bw/2,yc);G.stroke();continue;}
    G.strokeStyle=rgba(wick,wick===body?a:1);G.beginPath();G.moveTo(Math.round(x)+.5,yh);G.lineTo(Math.round(x)+.5,yl);G.stroke();   // (a wick of the body colour is as transparent as the body)
    G.fillStyle=rgba(body,a);G.fillRect(x-bw/2,Math.min(yo,yc),bw,Math.max(1,Math.abs(yc-yo)));
    if(!(cs.borderColors&&!cs.borderColors[i])){G.strokeStyle=rgba(border,1);G.strokeRect(x-bw/2+.5,Math.min(yo,yc)+.5,bw,Math.max(1,Math.abs(yc-yo)));}   // an na border colour = no border
   }
  }
  // bar colours: the candle is painted again in the chosen colour
  if(!onPane&&o.barcolor&&(typeof w.chartType!=='function'||/candle|heikin/i.test(String(w.chartType())))){
   for(let i=from;i<to;i++){const t=barTint(o,i);if(!t)continue;const c=rgba(t.color,t.alpha);const x=X(i),xn=X(i+1),yo=Y(bars[i].open),yc=Y(bars[i].close),yh=Y(bars[i].high),yl=Y(bars[i].low);if(!finite(x,xn,yo,yc,yh,yl))continue;
    const bw=Math.max(1,Math.abs(xn-x)*.7);g.fillStyle=g.strokeStyle=c;g.lineWidth=1;g.beginPath();g.moveTo(Math.round(x)+.5,yh);g.lineTo(Math.round(x)+.5,yl);g.stroke();g.fillRect(x-bw/2,Math.min(yo,yc),bw,Math.max(1,Math.abs(yc-yo)));}
  }
  // markers
  // 3.3.21: label shapes go last, so a row of markers on the next bars (a band along the top) does not cover their text
  // 3.3.24: a label in the top / bottom row that would overlap one already drawn there is skipped; labels go newest first, so the latest name stays
  // (zoomed out, short stage stretches piled their names on top of each other along the band)
  const isLbl=m=>m.shape==='labelup'||m.shape==='labeldown',placed=[];
  for(const m of [...D.markers.filter(m=>!isLbl(m)),...D.markers.filter(isLbl).sort((a,b)=>(b.index??0)-(a.index??0))]){const ma=ga(m);if(ma<=0)continue;g.globalAlpha=ma;
   if(m.index===null||m.index<from-2||m.index>to+2)continue;const x=X(m.index);if(!Number.isFinite(x))continue;const bar=bars[Math.min(n-1,Math.max(0,Math.round(m.index)))],r=SIZES[m.size]||5;
   let y;if(m.position==='absolute')y=Y(m.price);else if(m.position==='top')y=r+8;else if(m.position==='bottom')y=H-r-8;
   else if(onPane)y=m.position==='below'?H-r-8:r+8;   // "above / below the bar" means the price bar, which a pane does not show: the pane's top / bottom edge
   else if(m.position==='below')y=Y(bar.low)+r+6;else y=Y(bar.high)-r-6;
   if(!Number.isFinite(y))continue;
   if(isLbl(m)&&(m.position==='top'||m.position==='bottom')){g.font='11px sans-serif';const w=Math.max(r*2,Math.ceil(g.measureText(m.text||'').width)+8),bx={l:x-w/2-2,r:x+w/2+2,t:y-r-2,b:y+r+2};
    if(placed.some(p=>bx.l<p.r&&bx.r>p.l&&bx.t<p.b&&bx.b>p.t))continue;placed.push(bx);}
   drawMarker(g,x,y,m);
  }
  g.globalAlpha=1;
  // tables (drawn last, on top)
  if(showTables&&(onPane||placement!=='pane'))for(const t of o.tables||[]){const ta=ga(t);if(ta<=0)continue;g.globalAlpha=ta;drawTable(g,t,W,H);g.globalAlpha=1;}
  // labels
  // (up / down bubbles on the price chart are laid out as callouts: off the candles, off each other, with a long slanted tail to the point)
  const callout=(CALLOUT_LAYOUT||tagCallout)&&tagPreset!=='clean'&&tagPreset!=='code'&&!onPane&&Y===Y0;
  const LS=[];
  const gl=globalLook(),sideAuto=gl.auto===1;let emaArr=null;
  // Built-ins without their own tagAuto input follow 위 · 아래 here too, including price-anchored signal bubbles at the bar (a level label away from the bar stays put).
  const forceSide=String(study.indicatorId||'').startsWith('penny-')&&!scriptObjectStore(study.indicatorId)?.meta?.inputs?.some(i=>i.key==='tagAuto');
  const flipOf=l0=>{if(!sideAuto||(l0.grp==='tag'&&!forceSide)||(l0.style&&l0.style!=='down'&&l0.style!=='up'))return l0;const i=Math.round(l0.x),q=bars[i];if(!q)return l0;
   if(l0.yloc!=='abovebar'&&l0.yloc!=='belowbar'){if(!forceSide||!l0.text)return l0;const span=q.high-q.low;if(l0.grp!=='tag'&&(l0.y<q.low-span||l0.y>q.high+span))return l0;}
   if(!emaArr){emaArr=[];for(let j=0;j<bars.length;j++)emaArr.push(j?emaArr[j-1]+(bars[j].close-emaArr[j-1])*2/22:bars[j].close);}
   const v=(q.close>=q.open?1:-1)+(q.close>=emaArr[i]?1:-1)+(i>0&&emaArr[i]>=emaArr[i-1]?1:-1),above=v>0;
   const key=above?'a':'b',hit=flipCache.get(l0);if(hit&&hit.k===key)return hit.o;const o2={...l0,style:above?'down':'up',yloc:above?'abovebar':'belowbar'};flipCache.set(l0,{k:key,o:o2});return o2;};
  for(const l of pick(o.labels).map(flipOf)){const x=X(l.x,l.xloc);let y=Y(l.y);if(l.yloc==='abovebar'&&bars[Math.round(l.x)])y=Y(bars[Math.round(l.x)].high);if(l.yloc==='belowbar'&&bars[Math.round(l.x)])y=Y(bars[Math.round(l.x)].low);if(tagCo.has(l))y=tagCo.get(l).tip;if(!finite(x,y)||x<-40||x>W+40)continue;
   LS.push([l,x,y]);const s=l.style||'down';if(callout&&(s==='down'||s==='up'))anchors.push(s==='down'?[x-5,y-16,x+5,y,x,y]:[x-5,y,x+5,y+16,x,y]);}
  // callouts keep the spot they had in the last frame while it is still clear (zoom / scroll move them with their point
  // instead of re-running the search): first every label whose old spot is still free, then the search for the others
  const memo=st.calloutMemo||(st.calloutMemo=new Map()),pos=new Map(),keyOf=l=>study.id+'|'+l.x+'|'+l.y+'|'+l.text;
  if(memo.size>4000)memo.clear();
  const hitFor=(x,y)=>mode=>(x0,y0,x1,y1,tail)=>takenAt(x0,y0,x1,y1,tail?[x,y]:null,mode);
  const keep=(l,x,y,bw,bh,c)=>{placed.push([c.bx,c.by,c.bx+bw,c.by+bh]);tails.push([c.tx,c.ty,x,y]);pos.set(l,c);memo.set(keyOf(l),{gap:c.gap,dx:c.dx,mode:c.mode});};
  const CO=callout?LS.filter(([l])=>!tagCo.has(l)).filter(([l])=>l.style==='down'||l.style==='up'||!l.style).map(([l,x,y])=>{const [bw,bh]=labelSize(g,l);return [l,x,y,bw,bh,l.style==='up'?1:-1];}):[];
  const rest=[];
  for(const it of CO){const [l,x,y,bw,bh,dir]=it,m=memo.get(keyOf(l));
   let c=m?calloutAt(x,y,bw,bh,dir,W,H,hitFor(x,y)(m.mode),m.mode===0?tails:[],m.gap,m.dx):null;
   // an old spot with a tail past the strict reach gives way once a much shorter spot is free (after a zoom out a long tail shrinks back)
   if(c){c.mode=m.mode;const f=calloutBox(x,y,bw,bh,dir,W,H,hitFor(x,y),tails);if(f&&c.gap>130&&calloutCost(f)+60<calloutCost(c))c=f;keep(l,x,y,bw,bh,c);}else rest.push(it);}
  for(const [l,x,y,bw,bh,dir] of rest){const m=memo.get(keyOf(l));let c=null;
   if(m){c=calloutNear(x,y,bw,bh,dir,W,H,hitFor(x,y)(m.mode),m.mode===0?tails:[],m);if(c)c.mode=m.mode;}
   if(!c)c=calloutBox(x,y,bw,bh,dir,W,H,hitFor(x,y),tails);
   if(c)keep(l,x,y,bw,bh,c);}
  for(const [l,x,y] of LS){
   const place=tagCo.has(l)?()=>tagCo.get(l).co:callout?()=>pos.get(l)||null:null;
   g.globalAlpha=ga(l);const hb=drawLabel(g,x,y,l,W,place);g.globalAlpha=1;if(hb&&(l.tooltip||(tagPreset==='clean'&&l.text)))st.hits.push({b:hb,tip:l.tooltip||String(l.text)});}
  st.labelN=LS.length;
  if(SL){try{w.chart.setPrimitiveStackAbove(SL,'indicator:'+study.id);}catch{}SL.host?.requestUpdate?.();}
  }catch(error){window.__pennyObjErr=String(error?.stack||error).slice(0,600);}finally{g.restore();}
 }
 Y=Y0;
 for(const b of legends)g.clearRect(b.x,b.y,b.w,b.h);
 st.legends=legends;
 if(!onPane){const u=underOf(w);if(u)u.set(under);dropStudyLayers(w,new Set(studies.map(s=>s.id)));}
}
// Notices of the chart's script indicators (data.notices of the worker reply: runtime.error() stops, notice(...) calls, run errors):
// one small text block at the top-left of the price pane. Pointer-transparent; checked twice a second only.
const noticeBoxes=new WeakMap();
const NOTICE_COLOR={info:'#b1b1b1',warn:'#ffd23f',error:'#ff7b72'};
function noticeFrame(w){
 let nb=noticeBoxes.get(w);if(!nb){nb={el:null,at:0,sig:''};noticeBoxes.set(w,nb);}
 const now=Date.now();if(now-nb.at<500)return;nb.at=now;
 let list=[];
 try{
  const inds=w.chart.indicators().filter(i=>scriptObjectStore(i.indicatorId)&&i.visible());
  if(inds.length){const bars=barsOf(w);for(const i of inds){const s=scriptObjectStore(i.indicatorId),r=s.get(bars,i.settings());for(const n of r?.notices||[])list.push({name:s.meta.name,level:n.level,text:n.text});}}
 }catch{list=[];}
 const stage=w.root.querySelector('.oac-stage'),pane=paneOf(w);
 if(!list.length||!stage||!pane){if(nb.el){nb.el.remove();nb.el=null;nb.sig='';}return;}
 const pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect(),rows=w.chart.indicators().filter(i=>i.paneIndex===0).length,noticeTop=Math.min(Math.max(8,pr.height-60),40+rows*24),sig=list.map(n=>n.name+n.level+n.text).join('|')+Math.round(pr.left-sr.left)+','+Math.round(pr.top-sr.top)+','+noticeTop;
 if(nb.el&&nb.el.isConnected&&nb.sig===sig)return;nb.sig=sig;
 if(!nb.el||!nb.el.isConnected){nb.el=document.createElement('div');nb.el.className='penny-script-notice';stage.append(nb.el);}
 Object.assign(nb.el.style,{position:'absolute',left:(pr.left-sr.left+10)+'px',top:(pr.top-sr.top+noticeTop)+'px',maxWidth:Math.max(160,pr.width*.6)+'px',pointerEvents:'none',zIndex:'5',font:'11px/1.4 sans-serif',padding:'4px 8px',borderRadius:'4px',background:'rgba(23,23,23,.78)',whiteSpace:'pre-wrap'});
 nb.el.textContent='';
 for(const n of list.slice(0,4)){const d=document.createElement('div');d.style.color=NOTICE_COLOR[n.level]||NOTICE_COLOR.info;d.textContent='['+n.name+'] '+n.text;nb.el.append(d);}
}
// label.new(..., tooltip = ...) / label.set_tooltip(): shown while the mouse is over the label (the object canvases are pointer-transparent, so the stage listens)
const tipHooked=new WeakSet();
// A tooltip written in paragraphs (blank lines) reads as a card: the first line is the title and each later paragraph
// sits under a thin divider; the last one (what to watch next) is a little brighter. Single-paragraph tips stay plain text.
// 3.2.64: the look of the explanation card (colour theme and text size) applies to every tooltip; chosen in the 말풍선 · 설명 panel, remembered
const tipLook=styleTipLook;   // 3.2.85: the card's colour and text size live in display-style.mjs
function tipCard(el,tip){const {th,sz}=tipLook();
 if(tipPref('Style')==='learn'){
  const card=learnTip(tip);el.textContent='';
  const add=(text,css)=>{const d=document.createElement('div');d.textContent=text;Object.assign(d.style,css);el.append(d);};
  add(card.title,{fontSize:(sz.px+1)+'px',fontWeight:'600',color:th.head});
  for(const section of card.sections){
   add(section.head,{fontSize:(sz.px-1)+'px',color:th.sub,opacity:'.8',marginTop:'8px',paddingTop:'6px',borderTop:'1px solid '+th.line});
   add(section.body,{color:th.fg,marginTop:'3px',whiteSpace:'pre-line'});
  }
  add(card.note,{fontSize:(sz.px-2)+'px',color:th.sub,opacity:'.65',marginTop:'9px'});return;
 }
 const parts=tip.split(/\n\s*\n/);el.textContent='';
 if(parts.length<2){el.textContent=tip;return;}
 const add=(text,css)=>{const d=document.createElement('div');d.textContent=text;Object.assign(d.style,css);el.append(d);};
 const [title,...lead]=parts[0].split('\n');
 add(title,{fontSize:(sz.px+1)+'px',fontWeight:'600',color:th.head});if(lead.length)add(lead.join('\n'),{marginTop:'2px'});
 parts.slice(1).forEach((part,i,rest)=>add(part,{marginTop:'6px',paddingTop:'6px',borderTop:'1px solid '+th.line,color:i===rest.length-1?th.fg:th.sub}));
}
// 3.2.60: how signal explanations are shown (mode: hover / signal / bottom / corner / off, style: card / learn).
// 3.2.85: chosen only in the app-wide 말풍선 · 설명 panel (display-style.mjs); the chart's own ⓘ button is gone.
// 3.2.92: the separate 요약 (brief) style is gone: it drew the same card as 카드.
const tipPref=k=>getTip(k);
function hookTips(w){
 const stage=w.root.querySelector('.oac-stage');if(!stage||tipHooked.has(stage))return;tipHooked.add(stage);
 let el=null;const hide=()=>{if(el)el.style.display='none';};
 stage.addEventListener('pointermove',e=>{
  const sr=stage.getBoundingClientRect(),mx=e.clientX-sr.left,my=e.clientY-sr.top;let tip=null,box=null;
  for(const st of [...(paneCanvases.get(w)?.values()||[]),canvases.get(w)]){
   if(!st?.hits?.length||!st.canvas.isConnected)continue;
   const cl=parseFloat(st.canvas.style.left)||0,ct=parseFloat(st.canvas.style.top)||0,x=mx-cl,y=my-ct;
   if(x<0||y<0||x>st.canvas.clientWidth||y>st.canvas.clientHeight)continue;
   if(st.legends?.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h))break;   // the legend is on top here
   for(let k=st.hits.length-1;k>=0;k--){const b=st.hits[k].b;if(x>=b[0]-2&&x<=b[2]+2&&y>=b[1]-2&&y<=b[3]+2){tip=st.hits[k].tip;box=[sr.left+cl+b[0],sr.top+ct+b[1],sr.left+cl+b[2],sr.top+ct+b[3]];break;}}   // the label drawn last is on top (box: its page rect, for 신호 옆)
   if(tip)break;
  }
  if(!tip||tipPref('Mode')==='off'){hide();return;}
  const mode=tipPref('Mode');
  if(!el||!el.isConnected){el=document.createElement('div');el.className='penny-label-tip';Object.assign(el.style,{position:'fixed',pointerEvents:'none',zIndex:'2147483000',font:'12px/1.4 sans-serif',color:'#d4d4d4',background:'rgba(23,23,23,.94)',border:'1px solid rgba(255,255,255,.14)',borderRadius:'4px',padding:'7px 10px',whiteSpace:'pre-wrap',maxWidth:'300px',boxShadow:'0 2px 8px rgba(0,0,0,.4)'});document.body.append(el);}   // on the page, not in the pane: a small chart pane would cut the card off
  {const lk=tipLook();Object.assign(el.style,{color:lk.th.fg,background:lk.th.bg,borderColor:lk.th.bd,fontSize:lk.sz.px+'px'});if(el.dataset.look!==lk.key){el.dataset.look=lk.key;el.dataset.tip='';}}
  const learn=tipPref('Style')==='learn',style=tipPref('Style');
  Object.assign(el.style,{boxSizing:'border-box',maxWidth:learn?'min(400px, calc(100vw - 8px))':'min(300px, calc(100vw - 8px))',maxHeight:'calc(100vh - 8px)',overflowY:'auto',overflowWrap:'anywhere',pointerEvents:learn?'auto':'none'});
  if(!el.dataset.scrollHook){el.dataset.scrollHook='1';el.addEventListener('pointerleave',hide);el.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});}
  if(el.dataset.tip!==tip||el.dataset.tipStyle!==style){el.dataset.tip=tip;el.dataset.tipStyle=style;tipCard(el,tip);el.scrollTop=0;}el.style.display='block';
  const tw=el.offsetWidth,th=el.offsetHeight;
  const vw=innerWidth,vh=innerHeight,x=e.clientX,y=e.clientY;
  if(mode==='corner'){el.style.left=Math.max(4,Math.min(sr.right-tw-84,vw-tw-4))+'px';el.style.top=Math.max(4,Math.min(sr.top+34,vh-th-4))+'px';return;}   // fixed at the chart's top right, not following the mouse
  // 3.2.84: 하단 고정 = centred at the bottom of the chart (above the time axis); 신호 옆 = next to the bubble itself, so it does not move with the mouse
  if(mode==='bottom'){el.style.left=Math.max(4,Math.min(sr.left+(sr.width-tw)/2,vw-tw-4))+'px';el.style.top=Math.max(4,Math.min(sr.bottom-th-36,vh-th-4))+'px';return;}
  if(mode==='signal'&&box){const right=box[2]+8+tw<=Math.min(vw,sr.right)-4;el.style.left=Math.max(4,Math.min(right?box[2]+8:box[0]-8-tw,vw-tw-4))+'px';el.style.top=Math.max(4,Math.min((box[1]+box[3])/2-th/2,vh-th-4))+'px';return;}
  el.style.left=Math.max(4,Math.min(x+14,vw-tw-4))+'px';el.style.top=(y+16+th>vh?Math.max(4,y-th-10):y+16)+'px';
 },{passive:true});
 stage.addEventListener('pointerleave',e=>{if(el?.contains(e.relatedTarget))return;hide();});
}
export function frame(){
 const showTables=getDash().on;
 for(const c of cells()){
  const w=widgetOf(c);if(!w)continue;
  try{hookTips(w);}catch{}
  try{noticeFrame(w);}catch{}
  const studies=objectStudies(w),st=canvases.get(w);
  if(!studies.length){if(st){st.canvas.remove();canvases.delete(w);}unders.get(w.chart)?.set([]);dropStudyLayers(w);}
  else{const layer=layerOf(w);if(layer)try{draw(w,layer,studies,showTables);}catch(e){window.__pennyObjErr=String(e&&e.stack||e).slice(0,600);}}   // (kept for diagnosis: the painter never throws into the render loop)
  const ps=paneStudies(w),alive=new Set(ps.map(i=>i.id));
  for(const id of [...(paneCanvases.get(w)?.keys()||[])])if(!alive.has(id))dropPaneLayer(w,id);
  for(const ind of ps){
   const layer=paneLayer(w,ind.id),pn=w.chart.panes?.()[ind.paneIndex];if(!layer||!pn?.element)continue;
   try{draw(w,layer,[ind],showTables,{ind,pane:pn.element});}catch(e){window.__pennyObjErr=String(e&&e.stack||e).slice(0,600);}
  }
 }
}
