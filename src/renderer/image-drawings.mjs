import {t as l10n} from "./i18n.mjs";
import {registerDrawingTool} from './vendor/openalgo-charts.draw.mjs';
import {putBlob,getBlob,prepare,pickFile} from './image-store.mjs';
import {installChartImagePaste,textTarget} from './chart-image-paste.mjs';
export const IMAGE_TOOL='penny-image';
const images=new Map(),pending=new Map(),hosts=new Set(),attached=new WeakSet();
const cells=()=>window.grid?.cells?.()||[];
const symKey=w=>String(w.exchange?.()||'')+':'+w.symbol();
const say=text=>{const el=document.getElementById('status');if(el)el.textContent=text;};
const refresh=()=>{window.desktopUI?.save?.();window.drawLayers?.refresh?.();};
const invalidate=()=>{for(const h of hosts)h.requestUpdate?.();};
async function ensure(id){
 if(images.has(id))return images.get(id);if(pending.has(id))return pending.get(id);
 const job=(async()=>{const blob=await getBlob(id);if(!blob)return null;const url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});images.set(id,image);invalidate();return image;}finally{URL.revokeObjectURL(url);}})().catch(()=>null).finally(()=>pending.delete(id));pending.set(id,job);return job;
}
export function imageBounds(points){if(points.length<2)return {x0:0,y0:0,x1:0,y1:0};return {x0:Math.min(points[0].x,points[1].x),y0:Math.min(points[0].y,points[1].y),x1:Math.max(points[0].x,points[1].x),y1:Math.max(points[0].y,points[1].y)};}
export function viewportRectangle(rect,x,y,width,height){if(!(rect?.width>0&&rect?.height>0&&width>0&&height>0))throw Error(l10n("menus.c07331ac2da9"));return [{x:x/rect.width,y:y/rect.height},{x:(x+width)/rect.width,y:(y+height)/rect.height}];}
registerDrawingTool({id:IMAGE_TOOL,name:l10n("ui.981f89bf096b"),points:2,viewport:true,
 defaultStyle:{opacity:1,color:'#70a5ff',lineWidth:1},settings:{fields:[{path:'style.opacity',kind:'number',label:l10n("ui.ff58d3b8ab4a"),defaultValue:1,min:0,max:1,step:.05}]},
 handleCursor:(i,pts)=>((pts[1].x-pts[0].x)*(pts[1].y-pts[0].y)>=0?'nwse-resize':'nesw-resize'),
 constrainViewport:(pts,i,d,rect)=>lockImageAspect(pts,i,d.props?.aspect,rect),
 bounds:points=>imageBounds(points),distance:(x,y,{pts})=>{const b=imageBounds(pts);return x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1?0:null;},
 draw:({ctx,pts,drawing,style})=>{const id=drawing.props?.imageId;if(!id)return;const image=images.get(id);if(!image){void ensure(id);return;}const b=imageBounds(pts);ctx.save();try{ctx.globalAlpha=Math.max(0,Math.min(1,Number.isFinite(Number(style.opacity))?Number(style.opacity):1));ctx.drawImage(image,b.x0,b.y0,b.x1-b.x0,b.y1-b.y0);}finally{ctx.restore();}}
});
function plotRect(w){const r=w.chart.plotRect?.(w.chart.primaryPaneIndex?.()??0);if(r?.width>0&&r?.height>0)return r;const box=w.root.querySelector('.oac-chart');return {x:0,y:0,width:box?.clientWidth||0,height:box?.clientHeight||0};}
export async function insertImage(at={}){
 const w=at.widget||window.grid?.active?.()?.widget;if(!w||w.isDestroyed){say(l10n("ui.a522188a1518"));return null;}
 const file=at.file||await pickFile();if(!file)return null;try{const {blob,width,height}=await prepare(file);if(w.isDestroyed)return null;
  const rect=plotRect(w),size=Math.min(rect.width*.4,420,rect.height*.65*width/height),h=size*height/width;
  const x=at.x==null?(rect.width-size)/2:Math.max(0,Math.min(rect.width-size,at.x-(rect.x||0)-size/2)),y=at.y==null?(rect.height-h)/2:Math.max(0,Math.min(rect.height-h,at.y-(rect.y||0)-h/2));
  const viewportPoints=viewportRectangle(rect,x,y,size,h),imageId=crypto.randomUUID();await putBlob(imageId,blob);await ensure(imageId);
  const made=w.draw.add({tool:IMAGE_TOOL,points:[],space:'viewport',viewportPoints,paneIndex:w.chart.primaryPaneIndex?.()??0,zIndex:-100,props:{imageId,aspect:width/height}});w.draw.select([made.id]);refresh();say(l10n("menus.0552bc3ceca0"));return made;
 }catch(error){say(error.message||l10n("ui.5af42cf6b2ed"));return null;}
}
export function removeImage(id){for(const cell of cells()){const w=cell.widget;if(w?.isDestroyed)continue;const d=w.draw.get(id)||w.draw.drawings().find(d=>d.tool===IMAGE_TOOL&&d.props?.imageId===id);if(d)w.draw.remove(d.id);}refresh();}
export function items(){return cells().flatMap(c=>(c.widget?.draw?.drawings?.()||[]).filter(d=>d.tool===IMAGE_TOOL));}
async function pasteImage({data,widget}){
 if(data.drawingsText){try{const list=JSON.parse(data.drawingsText)['openalgo-charts/drawings']?.drawings||[],pictures=list.filter(d=>d.tool===IMAGE_TOOL);if(pictures.length&&(await Promise.all(pictures.map(d=>getBlob(d.props?.imageId)))).every(Boolean)){const result=await widget.draw.paste();if(result.length){refresh();return true;}}}catch{}}
 await insertImage({file:new Blob([data.bytes],{type:data.mime}),widget});return true;
}
let initialized=false;
export function initImageDrawings(){if(initialized)return;initialized=true;installChartImagePaste({insertImage,say,pasteImage});
 window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.repeat||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||!['c','x'].includes(e.key?.toLowerCase())||textTarget(e.target))return;
  const cell=cells().find(c=>c.element.contains(e.target))||([document.body,document.documentElement].includes(e.target)?window.grid?.active?.():null),w=cell?.widget;if(!w||w.isDestroyed)return;
  const ids=w.draw.selection(),picture=ids.map(id=>w.draw.get(id)).find(d=>d?.tool===IMAGE_TOOL);if(!picture)return;e.preventDefault();e.stopImmediatePropagation();
  void (async()=>{try{const blob=await getBlob(picture.props.imageId);if(!blob)throw Error(l10n("menus.153a1a668894"));const ok=await w.draw[e.key.toLowerCase()==='x'?'cut':'copy'](ids);if(!ok)throw Error(l10n("menus.9ddd772ae017"));const r=await window.tossDesk.clipboardWriteImage({bytes:new Uint8Array(await blob.arrayBuffer())});if(!r.ok)throw Error(r.error?.message);refresh();say(l10n("menus.8caf068bbbd8")+ids.length+l10n("menus.0071e1cd86e9"));}catch(error){say(error.message);}})();
 },true);
}
// Upgrade old time/price overlays once. Keep the original records and blobs as a recovery copy.
const MIGRATED='desktop.chartImages.native.v2';let migrated;try{migrated=JSON.parse(localStorage.getItem(MIGRATED)||'[]');if(!Array.isArray(migrated))migrated=[];}catch{migrated=[];}
function migrate(w){let old;try{old=JSON.parse(localStorage.getItem('desktop.chartImages.v1')||'[]');}catch{return;}if(!Array.isArray(old))return;for(const it of old){if(!it?.id||migrated.includes(it.id)||it.sym!==symKey(w))continue;const r=plotRect(w);if(!(r.width>0&&r.height>0))continue;
 const existing=w.draw.drawings().find(d=>d.props?.legacyImageId===it.id);if(!existing){const x1=w.chart.timeToCoordinate(it.t1),y1=w.chart.priceToCoordinate(it.p1),x2=w.chart.timeToCoordinate(it.t2),valid=[x1,y1,x2].every(Number.isFinite)&&x2!==x1;const width=valid?Math.abs(x2-x1):Math.min(320,r.width*.4),height=width/(it.ar||1.5),x=valid?Math.min(x1,x2):(r.width-width)/2,y=valid?y1:(r.height-height)/2;w.draw.add({tool:IMAGE_TOOL,points:[],space:'viewport',viewportPoints:viewportRectangle(r,x,y,width,height),paneIndex:w.chart.primaryPaneIndex?.()??0,zIndex:-100,style:{opacity:it.op??.5},props:{imageId:it.id,aspect:it.ar||1.5,legacyImageId:it.id}});}
 migrated.push(it.id);localStorage.setItem(MIGRATED,JSON.stringify(migrated));refresh();}}
export function frame(){updateImageControls();for(const c of cells()){const w=c.widget;if(!w||w.isDestroyed)continue;if(!attached.has(w)){const primitive={zOrder:()=> 'bottom',autoscaleInfo:()=>null,hitTest:()=>null,draw(){},attached(h){this.host=h;hosts.add(h);h.requestUpdate?.();},detached(){hosts.delete(this.host);}};const host=w.chart.tradeHost?.();if(!host)continue;host.addPrimitive(primitive);attached.add(w);}migrate(w);}}

// Corner coordinates are pixels here: enforce the original image ratio before native history commits.
export function lockImageAspect(pts,i,aspect,rect){
 if(pts.length!==2||!(aspect>0))return pts;
 const out=pts.map(p=>({...p})),a=out[1-i],p=out[i],sx=p.x<a.x?-1:1,sy=p.y<a.y?-1:1;
 const dx=Math.abs(p.x-a.x),dy=Math.abs(p.y-a.y);
 let width=Math.max(12,(dx+dy/aspect)/(1+1/(aspect*aspect)));
 width=Math.min(width,sx>0?rect.width-a.x:a.x,(sy>0?rect.height-a.y:a.y)*aspect);
 out[i]={x:a.x+sx*width,y:a.y+sy*width/aspect};return out;
}
let opacityBar,opacityTarget;
function updateImageControls(){
 const w=window.grid?.active?.()?.widget,d=w&&!w.isDestroyed?w.draw.selection().map(id=>w.draw.get(id)).find(d=>d?.tool===IMAGE_TOOL&&d.visible!==false):null;
 if(!opacityBar){
  opacityBar=document.createElement('div');opacityBar.style.cssText='position:fixed;z-index:10000;display:none;align-items:center;gap:8px;padding:7px 10px;border:1px solid #4f4f4f;border-radius:7px;background:#202020;color:#eaeaea;font:12px sans-serif;box-shadow:0 3px 12px #0006';
  const label=document.createElement('label');label.textContent=l10n("ui.2412d36acb72");label.style.cssText='display:flex;align-items:center;gap:8px';
  const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.setAttribute('aria-label',l10n("menus.49dbce66481b"));slider.style.width='110px';
  const value=document.createElement('output');value.style.cssText='min-width:32px;text-align:right';label.append(slider,value);opacityBar.append(label);document.body.append(opacityBar);
  for(const type of ['pointerdown','mousedown','click','dblclick','keydown','wheel'])opacityBar.addEventListener(type,e=>e.stopPropagation());
  let initialOpacity=null;const start=()=>{if(initialOpacity===null)initialOpacity=opacityTarget?.d.style.opacity??1;};slider.addEventListener('pointerdown',start);slider.addEventListener('keydown',start);
  slider.addEventListener('input',()=>{const t=opacityTarget;if(!t||t.d.locked)return;const opacity=Number(slider.value)/100;t.w.draw.untracked(()=>t.w.draw.update(t.d.id,{style:{opacity}}));value.textContent=slider.value+'%';});
  slider.addEventListener('change',()=>{const t=opacityTarget;if(t&&!t.d.locked&&initialOpacity!==null){const opacity=Number(slider.value)/100;t.w.draw.untracked(()=>t.w.draw.update(t.d.id,{style:{opacity:initialOpacity}}));t.w.draw.update(t.d.id,{style:{opacity}});}initialOpacity=null;refresh();});
 }
 opacityTarget=d?{w,d}:null;opacityBar.style.display=d?'flex':'none';if(!d)return;
 const b=w.root.getBoundingClientRect();opacityBar.style.left=Math.max(8,b.left+60)+'px';opacityBar.style.top=Math.min(innerHeight-44,b.bottom-48)+'px';
 const slider=opacityBar.querySelector('input'),v=Math.round((d.style.opacity??.5)*100);slider.disabled=!!d.locked;if(document.activeElement!==slider)slider.value=String(v);opacityBar.querySelector('output').textContent=v+'%';
}
