import {language} from './i18n.mjs';
// 볼륨 프로파일 (보이는 구간): volume traded at each price over the bars that are on screen, drawn as horizontal bars from the right
// edge of the price pane, with the POC (the price with the most volume) and the value area (the band holding 70% of the volume).
//   • It is a real indicator (picker, legend eye / settings / remove, saved with the layout); the bars change as the chart is scrolled or zoomed.
//   • The engine draws lines only, so a canvas over the price pane paints the profile.
//   • profileOf(widget) gives the numbers (POC, value area high / low, the heaviest rows) to the 판정 tab.
import {registerIndicator} from './vendor/openalgo-charts.mjs';
export const VP_ID='visible-volume-profile';
const ko=()=>language!=='en',HEX=/^#[0-9a-f]{6}$/i;
const DEF={rows:40,width:20,valueArea:70,upColor:'#26a69a',downColor:'#ef5350',pocColor:'#f0c040',showPoc:true};
const settingsOf=(raw={})=>({rows:Math.max(10,Math.min(120,Math.round(+raw.rows||DEF.rows))),width:Math.max(5,Math.min(60,+raw.width||DEF.width)),valueArea:Math.max(30,Math.min(95,+raw.valueArea||DEF.valueArea)),
 upColor:HEX.test(raw.upColor)?raw.upColor:DEF.upColor,downColor:HEX.test(raw.downColor)?raw.downColor:DEF.downColor,pocColor:HEX.test(raw.pocColor)?raw.pocColor:DEF.pocColor,showPoc:raw.showPoc!==false});
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';};
registerIndicator({
 id:VP_ID,name:ko()?'볼륨 프로파일 (보이는 구간)':'Volume profile (visible range)',category:'Volume',placement:'onchart',
 inputs:[
  {key:'rows',type:'number',label:ko()?'가격 칸 수':'Rows',default:DEF.rows,min:10,max:120,step:1},
  {key:'width',type:'number',label:ko()?'막대 최대 폭 (화면 %)':'Max width (% of pane)',default:DEF.width,min:5,max:60,step:1},
  {key:'valueArea',type:'number',label:ko()?'가치 영역 (%)':'Value area (%)',default:DEF.valueArea,min:30,max:95,step:5},
  {key:'showPoc',type:'boolean',label:ko()?'POC 선 표시':'Show POC line',default:true},
  {key:'upColor',type:'color',label:ko()?'오른 봉 거래량':'Up volume',default:DEF.upColor},
  {key:'downColor',type:'color',label:ko()?'내린 봉 거래량':'Down volume',default:DEF.downColor},
  {key:'pocColor',type:'color',label:'POC',default:DEF.pocColor}
 ],
 // the engine needs a plot; the profile itself is painted by the overlay below
 plots:[{key:'none',type:'line',title:'VP',colorKey:'pocColor',style:{lineWidth:1}}],
 calc:bars=>({none:new Array(bars?.length||0).fill(null)})
});
// ---- the profile of a bar range: each bar's volume spread evenly over the rows its high-low crosses, split by up / down bar
export function computeProfile(bars,from,to,cfg=DEF){
 const seg=bars.slice(Math.max(0,from),Math.min(bars.length,to+1)).filter(b=>Number.isFinite(b.high)&&Number.isFinite(b.low));if(seg.length<2)return null;
 const hi=Math.max(...seg.map(b=>b.high)),lo=Math.min(...seg.map(b=>b.low)),rows=cfg.rows||DEF.rows,step=(hi-lo)/rows||1,up=new Array(rows).fill(0),down=new Array(rows).fill(0);
 for(const b of seg){const v=+b.volume||0;if(!v)continue;const a=Math.max(0,Math.min(rows-1,Math.floor((b.low-lo)/step))),z=Math.max(0,Math.min(rows-1,Math.floor((b.high-lo)/step))),each=v/(z-a+1),arr=b.close>=b.open?up:down;for(let k=a;k<=z;k++)arr[k]+=each;}
 const tot=up.map((u,k)=>u+down[k]),sum=tot.reduce((s,v)=>s+v,0);if(!sum)return null;
 let poc=0;for(let k=1;k<rows;k++)if(tot[k]>tot[poc])poc=k;
 // the value area grows from the POC to the side with more volume until it holds the share asked for
 let a=poc,z=poc,inside=tot[poc];const want=sum*(cfg.valueArea||DEF.valueArea)/100;
 while(inside<want&&(a>0||z<rows-1)){const below=a>0?tot[a-1]:-1,above=z<rows-1?tot[z+1]:-1;if(above>=below){z++;inside+=tot[z];}else{a--;inside+=tot[a];}}
 const mid=k=>lo+step*(k+.5);
 return {lo,hi,step,rows,up,down,tot,max:Math.max(...tot),poc:mid(poc),pocRow:poc,vah:lo+step*(z+1),val:lo+step*a,vaRows:[a,z],bars:seg.length,from:Math.max(0,from),
  nodes:tot.map((v,k)=>({price:mid(k),share:v/sum})).sort((p,q)=>q.share-p.share).slice(0,5)};
}
const studiesOf=w=>{try{return w.chart.indicators().filter(i=>i.indicatorId===VP_ID);}catch{return [];}};
// a range of under 10 bars (a hidden or collapsed chart reports from = to) falls back to the last 120 bars
const visibleRange=(w,n)=>{const r=w.chart.getVisibleLogicalRange?.();let from=Math.max(0,Math.floor(r?.from??n-120)),to=Math.min(n-1,Math.ceil(r?.to??n-1));if(to-from<10){from=Math.max(0,n-120);to=n-1;}return {from,to};};
// the numbers of the profile on screen (for the 판정 tab), whether or not the indicator is shown
export function profileOf(w){const bars=w.series.getData(),{from,to}=visibleRange(w,bars.length),s=studiesOf(w)[0];return computeProfile(bars,from,to,settingsOf(s?.settings?.()||{}));}
// ---- canvas overlay over the price pane
const layers=new WeakMap();
const paneOf=w=>[...(w.root.querySelector('.oac-chart')?.children||[])].find(e=>{const r=e.getBoundingClientRect();return r.width>100&&r.height>100;})||null;
function layerOf(w){let st=layers.get(w);if(st?.canvas.isConnected)return st;const stage=w.root.querySelector('.oac-stage');if(!stage)return null;const canvas=document.createElement('canvas');canvas.className='penny-rng-layer';stage.append(canvas);st={canvas,sig:''};layers.set(w,st);return st;}
function draw(w,st,study){
 const pane=paneOf(w),stage=st.canvas.parentElement;if(!pane||!stage)return;const bars=w.series.getData(),n=bars.length;if(n<5)return;
 const pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect(),dpr=window.devicePixelRatio||1,W=Math.round(pr.width),H=Math.round(pr.height),c=w.chart,{from,to}=visibleRange(w,n),cfg=settingsOf(study.settings());
 let axis=0;try{axis=(c.priceAxisLayout()||[]).filter(a=>a.side==='right').reduce((s,a)=>s+a.width,0);}catch{}
 const last=bars[n-1],sig=[W,H,pr.left-sr.left,pr.top-sr.top,from,to,n,last.time,last.close,last.volume,c.priceToCoordinate(last.close)?.toFixed(1),c.priceToCoordinate(bars[from].low)?.toFixed(1),JSON.stringify(cfg),axis,language].join('|');
 if(sig===st.sig)return;st.sig=sig;
 const cv=st.canvas;Object.assign(cv.style,{left:(pr.left-sr.left)+'px',top:(pr.top-sr.top)+'px',width:W+'px',height:H+'px'});if(cv.width!==W*dpr||cv.height!==H*dpr){cv.width=W*dpr;cv.height=H*dpr;}
 const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 const P=computeProfile(bars,from,to,cfg);if(!P)return;
 const right=W-axis-2,full=(W-axis)*cfg.width/100,Y=p=>c.priceToCoordinate(p);
 g.save();g.beginPath();g.rect(0,0,W-axis,H);g.clip();
 for(let k=0;k<P.rows;k++){
  const y1=Y(P.lo+P.step*(k+1)),y0=Y(P.lo+P.step*k);if(!Number.isFinite(y0)||!Number.isFinite(y1))continue;
  const h=Math.max(1,Math.abs(y0-y1)-1),top=Math.min(y0,y1)+.5,inVa=k>=P.vaRows[0]&&k<=P.vaRows[1],a=inVa?.42:.16;
  const lu=full*P.up[k]/P.max,ld=full*P.down[k]/P.max;
  g.fillStyle=rgba(cfg.upColor,a);g.fillRect(right-lu,top,lu,h);g.fillStyle=rgba(cfg.downColor,a);g.fillRect(right-lu-ld,top,ld,h);
 }
 if(cfg.showPoc){const y=Math.round(Y(P.poc))+.5;if(Number.isFinite(y)){g.strokeStyle=cfg.pocColor;g.lineWidth=1;g.setLineDash([5,4]);g.beginPath();g.moveTo(0,y);g.lineTo(right,y);g.stroke();g.setLineDash([]);
  g.font='11px "Segoe UI","Malgun Gothic",sans-serif';g.fillStyle=cfg.pocColor;g.textAlign='right';g.fillText('POC '+(+P.poc.toPrecision(6)).toLocaleString(),right-full-6,y-4);}}
 g.restore();
}
function frame(){
 for(const cell of window.grid?.cells?.()||[]){const w=cell?.widget;if(!w||w.isDestroyed)continue;const s=studiesOf(w).find(x=>x.visible?.()!==false),st=layers.get(w);
  if(!s){if(st){st.canvas.remove();layers.delete(w);}continue;}const layer=layerOf(w);if(layer)try{draw(w,layer,s);}catch{}}
}
const loop=()=>{requestAnimationFrame(loop);if(document.hidden||window.backgroundRendering?.sleeping)return;frame();};requestAnimationFrame(loop);
