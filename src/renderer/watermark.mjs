import {t as l10n} from "./i18n.mjs";
// Watermarks: any number of layers on every chart - the symbol name, free text (with a few placeholders) or a picture (PNG ...).
// Each layer has its own position, size, opacity, rotation, colour / font, optional tiling and "behind / in front of the candles".
// They are painted by the chart engine itself (a primitive on the price pane), so saved and copied screenshots contain them.
// Settings: localStorage (desktop.watermark.v2); pictures: IndexedDB through image-store.mjs.
import {lookupSymbol} from './universe.mjs';
import {putBlob,getBlob,delBlob,prepare,pickFile} from './image-store.mjs';

const KEY='desktop.watermark.v2',OLD_KEY='desktop.watermark.v1',MAX_ITEMS=12;
const FONTS={sans:'system-ui,-apple-system,"Segoe UI","Malgun Gothic",sans-serif',serif:'"Batang","Nanum Myeongjo",Georgia,serif',mono:'Consolas,"D2Coding",monospace',hand:'"Segoe Script","Malgun Gothic",cursive'};
const POSITIONS=['tl','tc','tr','ml','mc','mr','bl','bc','br'];
const FORMATS={name:[l10n("ui.eab1e9fde663"),'{종목}'],ticker:[l10n("ui.c141c205638d"),'{티커}'],both:[l10n("ui.b63ccc3fe937"),l10n("ui.ac2a1962f0cb")],nameInterval:[l10n("ui.1bf79104937a"),l10n("ui.ea8a66110b29")],company:[l10n("ui.babce7d2553c"),'{회사명}']};
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const cells=()=>window.grid?.cells?.()||[];
const widgetOf=c=>{const w=c?.widget;return w&&!w.isDestroyed?w:null;};
const say=text=>{const s=document.querySelector('#status');if(s)s.textContent=text;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:a));
const uid=()=>crypto.randomUUID();

// ---------------------------------------------------------------- model
const BASE={enabled:true,pos:'mc',size:60,opacity:8,angle:0,margin:16,tile:false,gap:60,z:'bottom'};
const TEXT_LOOK={color:'#b3b3b3',font:'sans',bold:true,italic:false};
export function newItem(kind){
 if(kind==='text')return {id:uid(),kind,text:l10n("ui.77a46b37a344"),...TEXT_LOOK,...BASE,pos:'br',size:22,opacity:40};
 if(kind==='image')return {id:uid(),kind,img:'',ar:1,...BASE,pos:'br',size:18,opacity:50};
 return {id:uid(),kind:'symbol',fmt:'name',...TEXT_LOOK,...BASE};
}
// one item as stored: unknown / out-of-range fields are repaired so a damaged setting can never break the chart
function clean(it){
 if(!it||typeof it!=='object')return null;const kind=['symbol','text','image'].includes(it.kind)?it.kind:null;if(!kind)return null;
 const d=newItem(kind),o={...d,id:typeof it.id==='string'&&it.id?it.id:d.id,kind,enabled:it.enabled!==false,
  pos:POSITIONS.includes(it.pos)?it.pos:d.pos,size:clamp(it.size??d.size,2,100),opacity:clamp(it.opacity??d.opacity,1,100),angle:clamp(it.angle??0,-180,180),margin:clamp(it.margin??d.margin,0,200),
  tile:!!it.tile,gap:clamp(it.gap??d.gap,0,400),z:it.z==='top'?'top':'bottom'};
 if(kind==='image'){o.img=typeof it.img==='string'?it.img:'';o.ar=clamp(it.ar??1,.05,20);return o;}
 o.color=/^#[0-9a-f]{6}$/i.test(it.color||'')?it.color:d.color;o.font=FONTS[it.font]?it.font:'sans';o.bold=it.bold===undefined?d.bold:!!it.bold;o.italic=!!it.italic;
 if(kind==='symbol')o.fmt=FORMATS[it.fmt]?it.fmt:'name';else o.text=String(it.text??'').slice(0,200);
 return o;
}
let state=null;
function read(){
 let s=load(KEY,null);
 if(!s){ // first run: carry over the old "symbol name" switch; a user who never touched it gets the symbol watermark switched on
  const old=load(OLD_KEY,null),it=newItem('symbol');if(old&&Number.isFinite(old.opacity))it.opacity=clamp(Math.round(old.opacity*100),1,100);
  s={on:old?!!old.on:true,items:[it]};
 }
 const items=(Array.isArray(s.items)?s.items:[]).map(clean).filter(Boolean).slice(0,MAX_ITEMS);
 return {on:!!s.on,items,sel:items.some(i=>i.id===s.sel)?s.sel:items[0]?.id||''};
}
const get=()=>state||(state=read());
const persist=()=>save(KEY,state);
export const isOn=()=>get().on;

// ---------------------------------------------------------------- text
const isKorean=w=>/^\d{6}$/.test(String(w.symbol()))||/KRX|KOSPI|KOSDAQ|KONEX/i.test(String(w.exchange?.()||''));
function context(w){
 const ticker=String(w.symbol()||'').replace(/^.*:/,''),row=lookupSymbol(ticker),d=new Date(),p=n=>String(n).padStart(2,'0');
 const c={'{종목}':isKorean(w)&&row?.name?row.name:ticker,'{티커}':ticker,'{회사명}':row?.name||ticker,'{주기}':String(w.interval?.()||''),'{거래소}':String(w.exchange?.()||''),'{날짜}':d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
 // English-mode templates ({Symbol} · {Interval}) use the same values
 c['{Symbol}']=c['{종목}'];c['{Ticker}']=c['{티커}'];c['{Company}']=c['{회사명}'];c['{Interval}']=c['{주기}'];c['{Exchange}']=c['{거래소}'];c['{Date}']=c['{날짜}'];
 return c;
}
const expand=(tpl,ctx)=>String(tpl).replace(/\{[^{}]+\}/g,t=>t in ctx?ctx[t]:t);
const templateOf=it=>it.kind==='symbol'?FORMATS[it.fmt][1]:it.text;

// ---------------------------------------------------------------- pictures
const imgs=new Map(),dataUrls=new Map(),loading=new Set();
const toDataUrl=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(blob);});
function ensureImage(id){
 if(!id||imgs.has(id)||loading.has(id))return;loading.add(id);
 getBlob(id).then(b=>b?toDataUrl(b):'').then(url=>{if(!url)return;dataUrls.set(id,url);const im=new Image();im.onload=()=>{imgs.set(id,im);sync(true);preview();};im.src=url;}).catch(()=>{}).finally(()=>loading.delete(id));
}
function forgetUnused(){
 const used=new Set(get().items.map(i=>i.img).filter(Boolean));
 for(const id of [...imgs.keys(),...dataUrls.keys()])if(!used.has(id)){imgs.delete(id);dataUrls.delete(id);void delBlob(id);}
}

// ---------------------------------------------------------------- drawing
const fontOf=(it,px)=>(it.italic?'italic ':'')+(it.bold?700:400)+' '+px+'px '+FONTS[it.font];
function block(ctx,it,W,H){
 const target=W*it.size/100;
 if(it.kind==='image'){
  const im=imgs.get(it.img);if(!im||!im.naturalWidth)return null;let w=target,h=w*im.naturalHeight/im.naturalWidth;
  if(h>H*.95){h=H*.95;w=h*im.naturalWidth/im.naturalHeight;}
  return {w,h,paint:c=>c.drawImage(im,-w/2,-h/2,w,h)};
 }
 const lines=String(it.text).split('\n');while(lines.length&&!lines[lines.length-1].trim())lines.pop();if(!lines.length)return null;
 ctx.font=fontOf(it,100);const wide=Math.max(...lines.map(l=>ctx.measureText(l).width))||1;
 let px=100*target/wide;px=Math.max(8,Math.min(px,H*.9/(lines.length*1.2)));
 const w=wide*px/100,h=lines.length*px*1.2;
 return {w,h,paint:c=>{c.font=fontOf(it,px);c.textAlign='center';c.textBaseline='middle';c.fillStyle=it.color;lines.forEach((l,i)=>c.fillText(l,0,(i-(lines.length-1)/2)*px*1.2));}};
}
function paintItem(ctx,it,W,H,dpr){
 const m=block(ctx,it,W,H);if(!m)return;
 const rad=it.angle*Math.PI/180,cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad)),bw=m.w*cos+m.h*sin,bh=m.w*sin+m.h*cos;
 ctx.save();ctx.globalAlpha=it.opacity/100;
 const put=(x,y)=>{ctx.save();ctx.translate(x,y);ctx.rotate(rad);m.paint(ctx);ctx.restore();};
 if(it.tile){ // the whole pattern is turned, so the rows run along the chosen angle
  const sx=m.w*(1+it.gap/100),sy=m.h*(1+it.gap/100),R=Math.hypot(W,H)/2,nx=Math.ceil(2*R/sx)+1,ny=Math.ceil(2*R/sy)+1;
  if(nx*ny<=900){ctx.translate(W/2,H/2);ctx.rotate(rad);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=-R+i*sx+(j%2?sx/2:0)-sx/2,y=-R+j*sy-sy/2;ctx.save();ctx.translate(x,y);m.paint(ctx);ctx.restore();}}
 }else{
  const mg=it.margin*dpr,col=it.pos[1],row=it.pos[0];
  const x=col==='l'?mg+bw/2:col==='r'?W-mg-bw/2:W/2,y=row==='t'?mg+bh/2:row==='b'?H-mg-bh/2:H/2;
  put(bw>W||bh>H?W/2:x,bw>W||bh>H?H/2:y);
 }
 ctx.restore();
}
// Bounds in CSS pixels, using the same text measurement and placement as paintItem.
// Chart overlays can follow the symbol without guessing its font size or position.
let boundsContext;
export function symbolWatermarkBounds(widget,W,H){
 const st=get(),item=st.on&&st.items.find(i=>i.kind==='symbol'&&i.enabled&&!i.tile);
 if(!item||!(W>0&&H>0))return null;
 boundsContext??=document.createElement('canvas').getContext('2d');
 if(!boundsContext)return null;
 const it={...item,text:expand(templateOf(item),context(widget))},m=block(boundsContext,it,W,H);
 if(!m)return null;
 const rad=it.angle*Math.PI/180,cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad));
 const width=m.w*cos+m.h*sin,height=m.w*sin+m.h*cos,mg=it.margin;
 const col=it.pos[1],row=it.pos[0];
 const x=width>W||height>H?W/2:col==='l'?mg+width/2:col==='r'?W-mg-width/2:W/2;
 const y=width>W||height>H?H/2:row==='t'?mg+height/2:row==='b'?H-mg-height/2:H/2;
 return {left:x-width/2,top:y-height/2,width,height};
}
class Layer{
 constructor(z){this.z=z;this.items=[];this.host=null;}
 zOrder(){return this.z;}attached(h){this.host=h;}detached(){this.host=null;}autoscaleInfo(){return null;}hitTest(){return null;}
 set(items){this.items=items;this.host?.requestUpdate?.();}
 draw(ctx,t){
  const dpr=t.dpr,W=t.plotWidth*dpr,H=t.plotHeight*dpr;if(!(W>0&&H>0)||!this.items.length)return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
  for(const it of this.items){try{paintItem(ctx,it,W,H,dpr);}catch{}}
  ctx.restore();
 }
}

// ---------------------------------------------------------------- charts
const layers=new WeakMap(),engineOff=new WeakSet();
function layersOf(w){
 const chart=w.chart;let s=layers.get(chart);if(s)return s;
 const host=chart.tradeHost?.();if(!host)return null;
 s={bottom:new Layer('bottom'),top:new Layer('top'),sig:''};host.addPrimitive(s.bottom);host.addPrimitive(s.top);layers.set(chart,s);
 if(!engineOff.has(chart)){engineOff.add(chart);try{chart.setWatermarkOptions({visible:false});}catch{}} // the engine's own single-text watermark is replaced by these layers
 return s;
}
export function sync(force){
 const st=get(),live=st.on?st.items.filter(i=>i.enabled&&(i.kind!=='image'||i.img)):[];
 for(const it of live)if(it.kind==='image')ensureImage(it.img);
 for(const c of cells()){
  const w=widgetOf(c);if(!w)continue;const s=layersOf(w);if(!s)continue;
  const ctx=context(w),items=live.map(i=>i.kind==='image'?{...i,loaded:imgs.has(i.img)}:{...i,text:expand(templateOf(i),ctx)});
  const sig=JSON.stringify(items);if(!force&&s.sig===sig)continue;s.sig=sig;
  s.bottom.set(items.filter(i=>i.z!=='top'));s.top.set(items.filter(i=>i.z==='top'));
 }
}

// ---------------------------------------------------------------- settings window
// Kept simple: the symbol name (middle) and one picture (bottom right), each with on/off, size and opacity.
// Older settings with several layers are folded into these two the first time the window opens (text layers and extra copies go);
// the extra copies were the trap: a hidden duplicate could be the one selected, so its size slider changed nothing on the chart.
let dlg=null;
const el=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k.startsWith('on'))e[k]=v;else if(v!==undefined&&v!==null&&v!==false)e.setAttribute(k,v===true?'':v);}e.append(...kids.flat().filter(k=>k!=null));return e;};
function simplify(){
 const st=get(),syms=st.items.filter(i=>i.kind==='symbol'),pics=st.items.filter(i=>i.kind==='image');
 const sym=syms.find(i=>i.enabled)||syms[0]||{...newItem('symbol'),enabled:false},pic=pics.find(i=>i.enabled&&i.img)||pics.find(i=>i.img)||pics[0]||{...newItem('image'),enabled:false};
 Object.assign(sym,{fmt:'name',angle:0,tile:false,z:'bottom'});Object.assign(pic,{angle:0,tile:false,z:'bottom'});// 3.3.39: position is the user's choice (3x3 grid)
 const before=JSON.stringify(st.items);st.items=[sym,pic];st.sel=sym.id;if(JSON.stringify(st.items)!==before){forgetUnused();persist();sync(true);}
 return {sym,pic};
}
function changed(){persist();sync(true);paintShelfButtons();}
function range(label,min,max,step,value,unit,onInput){
 const out=el('output',{text:value+unit}),inp=el('input',{type:'range',min,max,step,value});
 inp.oninput=()=>{out.textContent=inp.value+unit;onInput(+inp.value);};
 return el('label',{class:'wm-row'},el('span',{text:label}),inp,out);
}
function preview(){const box=dlg?.querySelector('.wm-thumb');const it=get().items.find(i=>i.kind==='image');if(!box||!it)return;const u=dataUrls.get(it.img);box.replaceChildren(u?el('img',{src:u,alt:''}):el('span',{text:it.img?l10n("ui.c78656b44510"):l10n("ui.f207720d2b22")}));}
async function chooseImage(it){
 const file=await pickFile(dlg?.ownerDocument||document);if(!file)return;
 try{
  const {blob,width,height}=await prepare(file,1200),id=uid();await putBlob(id,blob);
  it.img=id;it.ar=width/height;it.enabled=true;forgetUnused();ensureImage(id);
  changed();render();say(l10n("ui.9264c3a48073"));
 }catch(e){say(e.message||l10n("ui.5af42cf6b2ed"));}
}
function section(it,title,extra){
 const on=el('input',{type:'checkbox',checked:it.enabled||undefined});on.onchange=()=>{it.enabled=on.checked;changed();};
 // 3.3.39: position (3x3) and the distance from the edge; the margin does nothing in the middle
 const margin=range(l10n('wm.margin'),0,200,2,Math.round(it.margin),'px',v=>{it.margin=v;changed();});margin.classList.toggle('off',it.pos==='mc');
 const grid=el('div',{class:'wm-pos',role:'radiogroup','aria-label':l10n('wm.pos')},POSITIONS.map(p=>{
  const b=el('button',{type:'button',class:p===it.pos?'on':undefined,role:'radio','aria-checked':String(p===it.pos),title:l10n('wm.pos.'+p),'aria-label':l10n('wm.pos.'+p)});
  b.onclick=()=>{it.pos=p;for(const x of grid.children){const sel=x===b;x.classList.toggle('on',sel);x.setAttribute('aria-checked',String(sel));}margin.classList.toggle('off',p==='mc');changed();};
  return b;}));
 return el('section',{class:'wm-sec'},el('label',{class:'wm-chk wm-sec-head'},on,el('b',{text:title})),extra,
  el('div',{class:'wm-row wm-top'},el('span',{text:l10n('wm.pos')}),grid),margin,
  range(l10n("ui.8451e9aa3107"),2,100,1,Math.round(it.size),'%',v=>{it.size=v;changed();}),
  range(l10n("ui.75c250ffb87e"),1,100,1,Math.round(it.opacity),'%',v=>{it.opacity=v;changed();}));
}
function render(){
 if(!dlg)return;const st=get(),{sym,pic}=simplify();
 dlg.querySelector('.wm-master input').checked=st.on;
 const thumb=el('div',{class:'wm-thumb'});
 const pick=el('div',{class:'wm-row wm-top'},el('span'),el('div',{class:'wm-grow'},thumb,el('div',{class:'wm-btns'},el('button',{type:'button',text:pic.img?l10n("ui.c4ba900315f2"):l10n("ui.4c9b24040cee"),onclick:()=>chooseImage(pic)}))));
 dlg.querySelector('.wm-body').replaceChildren(section(sym,l10n('wm.symbol')),section(pic,l10n('wm.image'),pick));
 ensureImage(pic.img);preview();
}
function build(){
 const master=el('input',{type:'checkbox'});master.onchange=()=>{get().on=master.checked;changed();};
 dlg=el('dialog',{id:'wmDialog',class:'wm-dlg wm-simple','aria-label':l10n("ui.e2cab4e0ee14"),tabindex:'-1',autofocus:true},
  el('div',{class:'wm-head'},el('strong',{text:l10n("ui.1f20153ad885")}),el('label',{class:'wm-master wm-chk',title:l10n("ui.a2d6237eaf11")},master,l10n("ui.a57a2d9af9cc")),el('span',{class:'wm-grow'}),el('button',{type:'button',class:'wm-x','aria-label':l10n("ui.94b7dba15907"),text:'×',onclick:()=>dlg.close()})),
  el('div',{class:'wm-body'}),
  el('div',{class:'wm-foot'},el('small',{class:'hint',text:l10n("ui.1f1e388c383a")}),el('span',{class:'wm-grow'}),
   el('button',{type:'button',class:'primary',text:l10n("ui.94b7dba15907"),onclick:()=>dlg.close()})));
 document.body.append(dlg);
}
export function openWatermarkSettings(){
 if(!dlg||!dlg.isConnected)build();
 render();
 if(!dlg.open){
  dlg.showModal(); // float-windows.mjs shows this non-modally, so the chart stays usable while the window is open
  if(!dlg.dataset.placed){dlg.dataset.placed='1';dlg.classList.add('pc-moved');dlg.style.left=Math.max(12,innerWidth-dlg.offsetWidth-24)+'px';dlg.style.top='64px';}
 }
 dlg.focus({preventScroll:true});
}

// toolbar click: watermarks on / off (settings window = right-click)
export function toggleWatermark(){const st=get();st.on=!st.on;persist();sync(true);paintShelfButtons();return st.on;}

// the toolbar button lights up while the watermarks are on
export function paintShelfButtons(){const on=isOn();for(const b of document.querySelectorAll('[data-shelf-action=watermark]')){b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}}
export function initWatermark(){get();sync(true);paintShelfButtons();}
