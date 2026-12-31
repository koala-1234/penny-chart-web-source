import {t as l10n} from "./i18n.mjs";
import {getDrawingTool,registeredDrawingTools,sanitizeDrawing} from './vendor/openalgo-charts.draw.mjs';
// Text on the chart goes through speech bubbles only (short); the free 'text' tool is not offered to the AI.
import {loadAiOutput} from './ai-output-config.mjs';
const NOTE_MAX=60,MAX_FREE_POINTS=200;// every tool on the left toolbar is available to the AI (points 0 = free-form: polyline, brush, path, highlighter)
const colorOf=value=>{const c=value||'#ffbe55';if(!/^#[0-9a-f]{6}$/i.test(c))throw Error(l10n("ui.9daeb7ab5803"));return c;};
// Bubble text must be readable on the bubble's own colour (white on dark fills, near-black on light ones).
const readable=hex=>{const n=parseInt(hex.slice(1),16),l=(0.2126*(n>>16&255)+0.7152*(n>>8&255)+0.0722*(n&255))/255;return l>0.62?'#111111':'#ffffff';};
// Note bubbles are dark (the accent colour only tints them); the dot on the exact spot keeps the bright colour.
export const dim=hex=>{const n=parseInt(hex.slice(1),16),t=loadAiOutput().bubbleTint,mix=(c,b)=>Math.round(c*t+b*(1-t));return '#'+[mix(n>>16&255,17),mix(n>>8&255,24),mix(n&255,39)].map(v=>v.toString(16).padStart(2,'0')).join('');};
const info=d=>({id:d.id,tool:d.tool,points:d.points,text:d.text?.value||'',color:d.style?.color,source:d.props?.source,number:d.props?.number,note:d.props?.note});
// Real chart pixels (chart.timeToCoordinate / priceToCoordinate) so bubbles can be kept apart.
export function geometry(w){
 const range=w.series.priceScale().priceRange(),bars=w.series.getData(),n=bars.length,barSec=n>1?Math.max(1,bars[n-1].time-bars[n-2].time):60,vis=w.chart.getVisibleLogicalRange();
 const x=tm=>w.chart.timeToCoordinate(tm),y=pr=>w.chart.priceToCoordinate(pr);
 const width=Math.max(300,(w.root?.clientWidth||900)-70),yTop=y(range.max),yBottom=y(range.min);
 // pixels per price unit around the visible range (used only for the dot radius and as a fallback)
 const pxPrice=Math.max(Math.abs(range.max-range.min)/Math.max(100,Math.abs(yBottom-yTop)||400),1e-9);
 return {x,y,pxPrice,width,yTop:Number.isFinite(yTop)?yTop:10,yBottom:Number.isFinite(yBottom)?yBottom:400,lastTime:(bars[n-1]?.time??0)+Math.max(0,vis.to-(n-1))*barSec};
}
export const boxOf=text=>({hw:[...String(text)].reduce((s,ch)=>s+(ch.charCodeAt(0)>255?10.8:6.8),0)/2+14,hh:15});
export function placeLabel(w,a,text,geo){
 const cfg=loadAiOutput(),ax=geo.x(a.time),ay=geo.y(a.price);
 if(!Number.isFinite(ax)||!Number.isFinite(ay))return {time:a.time,price:a.price+geo.pxPrice*40};
 const me=boxOf(text),others=w.draw.drawings().filter(d=>d.props?.source==='ai'&&d.props?.kind==='note'&&d.points?.[1]).map(d=>({...boxOf(d.text?.value||''),x:geo.x(d.points[1].time),y:geo.y(d.points[1].price),ax:geo.x(d.points[0].time),ay:geo.y(d.points[0].price)})).filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.ax)&&Number.isFinite(o.ay));
 const crosses=(x1,y1,x2,y2,cx,cy,hw,hh)=>{for(let k=1;k<12;k++){const px=x1+(x2-x1)*k/12,py=y1+(y2-y1)*k/12;if(Math.abs(px-cx)<hw&&Math.abs(py-cy)<hh)return true;}return false;};
 // candles currently on screen: each is a thin box from its high to its low
 const vis=w.chart.getVisibleLogicalRange(),all=w.series.getData(),from=Math.max(0,Math.floor(vis.from)-1),to=Math.min(all.length-1,Math.ceil(vis.to)+1),bars=[];
 for(let i=from;i<=to;i++){const b=all[i],x=geo.x(b.time),hi=geo.y(b.high),lo=geo.y(b.low);if(Number.isFinite(x)&&Number.isFinite(hi)&&Number.isFinite(lo))bars.push({x,hi,lo});}
 const clash=(x,y)=>{let hits=0;for(const o of others){if(Math.abs(x-o.x)<me.hw+o.hw+cfg.gapX&&Math.abs(y-o.y)<me.hh+o.hh+cfg.gapY)hits+=1000;if(crosses(ax,ay,x,y,o.x,o.y,o.hw+6,o.hh+6)||crosses(o.ax,o.ay,o.x,o.y,x,y,me.hw+6,me.hh+6))hits+=1000;}
  if(cfg.avoidCandles)for(const b of bars)if(Math.abs(b.x-x)<me.hw+4&&b.hi-6<y+me.hh&&b.lo+6>y-me.hh)hits+=1;return hits;};
 const inside=(x,y)=>x-me.hw>=4&&x+me.hw<=geo.width&&y-me.hh>=geo.yTop-30&&y+me.hh<=geo.yBottom+10;
 // prefer going away from the candle: up from a high, down from a low
 const bar=all.reduce((best,b)=>!best||Math.abs(b.time-a.time)<Math.abs(best.time-a.time)?b:best,null),up=!bar||Math.abs(a.price-bar.high)<=Math.abs(a.price-bar.low)?-1:1;
 const ring=[];for(const r of cfg.radii)for(const [sx,sy] of cfg.directions)ring.push([ax+sx*r,ay+sy*up*r*(sx===0&&Math.abs(sy)===2?.75:1)]);
 let best=null,bestScore=Infinity;for(const [x,y] of ring){if(!inside(x,y))continue;const s=clash(x,y);if(s<bestScore){bestScore=s;best=[x,y];if(s===0)break;}}
 best=best||ring.find(([x,y])=>clash(x,y)<1000)||ring[0];
 const time=w.chart.coordinateToTime(best[0]),price=w.chart.coordinateToPrice(best[1]);
 return {time:Number.isFinite(time)?Math.round(time):a.time,price:Number.isFinite(price)?price:a.price+geo.pxPrice*40};
}
// Everything the AI draws in one request is bundled into one layer (a drawing group named "AI · <request> · HH:MM").
// The group is rebuilt (untracked, so Ctrl+Z is not polluted) every time another drawing joins it. Without a known AI run, drawings within 90 s share a layer.
const layerState=new WeakMap();
export function addToLayer(w,ids){
 try{
  const cfg=loadAiOutput();if(!cfg.autoLayer)return;
  const run=window.aiRun,key=run?.id||'t'+Math.floor(Date.now()/(cfg.layerWindow*1000)),stamp=run?.at?new Date(run.at):new Date(),hh=String(stamp.getHours()).padStart(2,'0')+':'+String(stamp.getMinutes()).padStart(2,'0');
  const name='AI · '+(run?.label||l10n("ui.e44f9f0a4ab8"))+' · '+hh,prev=layerState.get(w),current=prev&&prev.key===key?w.draw.groups().find(g=>g.id===prev.gid):null;
  const apply=()=>{let members=[...ids];if(current){members=[...current.members.filter(m=>w.draw.get(m)),...ids];w.draw.removeGroup(current.id,false);}const g=w.draw.createGroup(current?.name||name,members,{force:true});layerState.set(w,{key,gid:g?.id??g});};
  (typeof w.draw.untracked==='function'?w.draw.untracked(apply):apply());
 }catch{}
}
// An AI note is a dot plus a bubble. Deleting one of them by hand must not leave the other one behind (undo/redo events are skipped).
export function keepNotePairs(w){
 const off=w.chart.on('draw:remove',ev=>{
  const d=ev?.drawing;if(!d||ev.history||d.props?.source!=='ai'||!d.props?.noteId)return;
  const partners=w.draw.drawings().filter(x=>x.props?.noteId===d.props.noteId&&x.id!==d.id);
  if(partners.length)queueMicrotask(()=>{for(const p of partners)if(w.draw.get(p.id))w.draw.remove(p.id);});
 });
 return typeof off==='function'?off:()=>{};
}
export function drawingTools(target){
 const save=()=>window.desktopUI.save();
 const isolate=pane=>{if(!pane)return;const previous=window.grid.active().id;window.grid.setActive(pane);window.grid.setLinks({drawings:false});window.grid.setActive(previous);};
 const ops={
  async list_drawing_tools(){return registeredDrawingTools().filter(t=>t.id!=='text').map(t=>({tool:t.id,name:t.id==='balloon'?l10n("ui.5a40626def73"):t.name,points:t.points||l10n("ui.801efcdd5537")+MAX_FREE_POINTS+l10n("ui.3c593db6dee0")}));},
  async get_drawings({pane}){const w=target(pane);return {symbol:w.symbol(),interval:w.interval(),drawings:w.draw.drawings().map(info)};},
  async add_drawing({pane,tool,points,text='',color}){
   if(tool==='text')tool='balloon'; // never a loose text block: it is turned into a speech bubble
   const w=target(pane);if(['balloon','callout'].includes(tool)&&String(text).length>NOTE_MAX)throw Error(l10n("ui.7d6e3998c64f")+NOTE_MAX+l10n("ui.6a3418383b50"));
   const def=getDrawingTool(tool);if(!def)throw Error(l10n("ui.28cc25bc081a"));
   const okCount=def.points?points?.length===def.points:points?.length>=2&&points.length<=MAX_FREE_POINTS;if(!Array.isArray(points)||!okCount||points.some(p=>!Number.isFinite(p.time)||!Number.isFinite(p.price)||p.time<0||Math.abs(p.price)>1e12))throw Error(l10n("ui.443b08fa1a24"));
   if(typeof text!=='string'||text.length>500)throw Error(l10n("ui.235be338bcfa"));
   if(w.draw.drawings().length>=300)throw Error(l10n("ui.75c3f31f0c5f"));
   const c=colorOf(color),drawing=sanitizeDrawing({tool,points,paneIndex:0,style:{color:c,lineWidth:2,fill:false},text:{value:text,color:['balloon','callout'].includes(tool)?readable(c):c,fontSize:['balloon','callout'].includes(tool)?13:14,bold:true,align:'center',valign:'middle'},props:{source:'ai'},intervals:{from:w.interval(),to:w.interval()}});
   if(!drawing)throw Error(l10n("ui.24264d14236c"));
   isolate(pane);const d=w.draw.add({...drawing,id:'ai-'+crypto.randomUUID()});addToLayer(w,[d.id]);save();return {added:true,...info(d)};
  },
  async mark_chart({pane,time,price,number,note='',color}){
   const w=target(pane);if(!Number.isInteger(number)||number<1||number>99||typeof note!=='string'||note.length>500)throw Error(l10n("ui.dd9088d40df4"));
   const bars=w.series.getData();if(!bars.length||!Number.isFinite(time)||!Number.isFinite(price)||Math.abs(price)>1e12)throw Error(l10n("ui.edffd071b2f0"));
   const scale=w.series.priceScale(),range=scale.priceRange();
   const visible=w.chart.getVisibleLogicalRange(),span=Math.max(1,visible.to-visible.from),height=Math.max(120,w.root?.clientHeight||350);
   const dy=Math.max((range.max-range.min)*18/height,Math.abs(price)*.00001,.000001);
   const c=colorOf(color),existing=w.draw.drawings().find(d=>d.props?.source==='ai'&&d.props?.number===number&&d.props?.note===note&&d.points?.[0]?.time===time&&d.points?.[0]?.price===price);
   if(existing)return {added:false,alreadyPresent:true,...info(existing)};
   // Data anchors keep the annotation attached to this candle through pan/reload.
   const result=await ops.add_drawing({pane,tool:'circle',points:[{time,price},{time,price:price+dy}],text:String(number),color:c});
   const d=w.draw.get(result.id);w.draw.update(d.id,{props:{source:'ai',number,note},text:{...d.text,fontSize:15,bold:true}});save();return {added:true,...info(w.draw.get(d.id))};
  },
  // The one way to put words on the chart: a tiny dot on the exact spot + a short speech bubble beside it. Bubbles never overlap each other.
  async add_note({pane,time,price,text,color,number}){
   if(typeof text!=='string'||!text.trim())throw Error(l10n("ui.ba54289f7d7d"));
   text=text.trim();if(text.length>NOTE_MAX)throw Error(l10n("ui.7d6e3998c64f")+NOTE_MAX+l10n("ui.47d03d607ee6"));
   const w=target(pane),c=colorOf(color),geo=geometry(w),noteId=crypto.randomUUID().slice(0,8);
   // numbered: the bubble holds a short summary, the full explanation goes in the answer under the same number
   const num=Number.isInteger(number)&&number>0&&number<100?number:w.draw.drawings().filter(d=>d.props?.source==='ai'&&d.props?.kind==='note').length+1;
   text=num+'. '+text;const label=placeLabel(w,{time,price},text,geo);
   const dot=await ops.add_drawing({pane,tool:'circle',points:[{time,price},{time,price:price+loadAiOutput().dotRadius*geo.pxPrice}],text:'',color:c});
   w.draw.update(dot.id,{style:{...w.draw.get(dot.id).style,fill:true,lineWidth:1},props:{source:'ai',noteId,kind:'dot'}});
   const note=await ops.add_drawing({pane,tool:'callout',points:[{time,price},label],text,color:dim(c)});
   w.draw.update(note.id,{text:{...w.draw.get(note.id).text,color:loadAiOutput().bubbleText},props:{source:'ai',noteId,kind:'note'}});save();return {added:true,noteId,...info(w.draw.get(note.id)),number:num};
  },
  async remove_drawing({pane,id}){const w=target(pane),d=w.draw.get(id);if(!d)throw Error(l10n("ui.13bfb1bbc18b"));if(d.props?.source!=='ai')throw Error(l10n("ui.868d2e6e1bd1"));const removed=w.draw.remove(id);if(d.props?.noteId)for(const o of w.draw.drawings().filter(x=>x.props?.source==='ai'&&x.props?.noteId===d.props.noteId))w.draw.remove(o.id);save();return {removed,id};}
 };return ops;
}
