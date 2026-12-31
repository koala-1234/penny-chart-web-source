import {MA_BUNDLE_ID,MA_SLOTS,MA_DEFAULTS} from './ma-bundle.mjs';
// 3.2.46 이동평균 이름표: each line of 이동평균 묶음 gets a dotted lead from its last value out to the right and a short name in the
// line's color (E15 = EMA 15, S200 = SMA 200, W = WMA, SM = SMMA), so the lines can be told apart without opening the legend.
// Names that would overlap are pushed apart; the lead bends to reach its name. Nothing is drawn when the last bar is scrolled off.
const LETTER={SMA:'S',EMA:'E',WMA:'W',SMMA:'SM'};
const LEAD=46,ROW=14;   // css px: dotted lead length before the name, minimum vertical gap between names
class MaLabels{
 constructor(){this.lines=[];this.host=null;}
 attached(h){this.host=h;}detached(){this.host=null;}zOrder(){return 'top';}autoscaleInfo(){return null;}
 set(lines){const a=JSON.stringify(lines);if(a===this.sig)return;this.sig=a;this.lines=lines;this.host?.requestUpdate?.();}
 draw(ctx,t){
  if(!this.lines.length)return;const r=t.dpr,W=t.plotWidth,H=t.plotHeight;
  ctx.save();ctx.font=`600 ${11*r}px system-ui, sans-serif`;ctx.textBaseline='middle';ctx.textAlign='left';
  const rows=[];
  for(const l of this.lines){
   const x=t.timeScale.indexToX(l.index),y=t.priceScale.priceToY(l.value);
   if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>W-8||y<0||y>H)continue;
   rows.push({...l,x,y,ly:y,w:ctx.measureText(l.text).width/r});
  }
  // stack the names top to bottom, each at least ROW below the one above
  rows.sort((a,b)=>a.y-b.y);for(let i=1;i<rows.length;i++)rows[i].ly=Math.max(rows[i].ly,rows[i-1].ly+ROW);
  const over=rows.length?rows.at(-1).ly-(H-ROW/2):0;if(over>0)for(const row of rows)row.ly-=over;
  const right=Math.max(...rows.map(row=>row.x));
  for(const row of rows){
   const nx=Math.min(right+LEAD,W-row.w-6),bend=nx-8;if(bend<=row.x+4)continue;
   ctx.strokeStyle=row.color;ctx.globalAlpha=.85;ctx.lineWidth=Math.max(1,r);ctx.setLineDash([r,3*r]);
   ctx.beginPath();ctx.moveTo((row.x+4)*r,row.y*r);ctx.lineTo(Math.max(row.x+4,bend-10)*r,row.y*r);ctx.lineTo(bend*r,row.ly*r);ctx.stroke();ctx.setLineDash([]);
   ctx.globalAlpha=1;ctx.fillStyle=row.color;ctx.fillText(row.text,nx*r,row.ly*r);
  }
  ctx.restore();
 }
}
const prims=new WeakMap();
function linesOf(chart){
 const out=[];
 for(const st of chart.indicators?.()||[]){
  if(st.indicatorId!==MA_BUNDLE_ID||st.visible?.()===false)continue;
  let s,v;try{s=st.settings?.()||{};v=st.values?.()||{};}catch{continue;}
  for(let k=1;k<=MA_SLOTS;k++){
   const d=MA_DEFAULTS[k-1];if(!(s['show'+k]??d[3]))continue;
   const arr=v['ma'+k];if(!arr?.length)continue;const value=arr.at(-1);if(!Number.isFinite(value))continue;
   const type=s['type'+k]??d[0];
   out.push({index:arr.length-1,value,color:s['color'+k]??d[2],text:(LETTER[type]??type[0])+Math.round(Number(s['length'+k]??d[1]))});
  }
 }
 return out;
}
function tick(){
 for(const c of window.grid?.cells?.()||[]){const w=c.widget;if(!w?.chart?.addPrimitive||w.isDestroyed)continue;
  const lines=linesOf(w.chart);let p=prims.get(w);
  if(!p){if(!lines.length)continue;p=new MaLabels();w.chart.addPrimitive(p);prims.set(w,p);}
  p.set(lines);
 }
}
export function initMaLabels(){setInterval(tick,1000);tick();}
