// 3.3.22: 판정 tab display options. The user picks the score board (ten-cell bar, half-circle gauge or the rose of the
// direction items, as PC 3.2.95-3.2.109 and the Android app had), which blocks show, their order and a compact or full view.
// Saved in localStorage; judge-panel.mjs paint() reads it. Plain DOM, no network.
import {language} from './i18n.mjs';

const KEY='desktop.judge.view';
export const BLOCKS=['dec','gauge','todo','plan','stage','actions','grounds','ai','facts'];
// the blocks that live in the summary card; the others stand on their own below it
export const CARD_BLOCKS=new Set(['dec','gauge','todo','plan','stage','actions']);
// 3.3.25: stageRule - the stage card's rules: 'fast' (the chart indicator's default) or 'strict' (Weinstein's book rules)
const DEFAULT={gauge:'bar',density:'full',stageRule:'fast',order:[...BLOCKS],off:[]};

const TEXT={
 ko:{title:'표시 설정',open:'표시 설정',close:'닫기',gauge:'점수판',gauges:{bar:'막대 (1~10)',semi:'반원 게이지',rose:'장미 (항목별)'},density:'보기',densities:{full:'자세히',compact:'간단히'},stageRule:'스테이지 기준',stageRules:{fast:'보정 (빠름)',strict:'와인스타인 원론'},
  blocks:'블록 (끌거나 화살표로 순서 바꾸기)',reset:'기본값으로',names:{dec:'결론',gauge:'점수판',todo:'지금 할 일',plan:'진입 계획 (가격 사다리)',stage:'스테이지 카드',actions:'차트 버튼',grounds:'근거',ai:'AI 검토',facts:'가격·조건 숫자'},
  up:'위로',down:'아래로',dir:'방향',short:'숏',aside:'관망',long:'롱',none:'자료 없음',weight:'비중',roseNote:'조각의 폭 = 비중, 길이 = 점수 (가운데 0, 바깥 100)',unused:'이 관점에서 안 보는 항목',
  roseShort:{market:'시장 약세 (나침반)',trend:'하락 추세',momentum:'하락 탄력',rs:'상대 약세',earnings:'실적 약세',volume:'거래량 (매도)'}},
 en:{title:'Display',open:'Display',close:'Close',gauge:'Score board',gauges:{bar:'Bar (1-10)',semi:'Half-circle gauge',rose:'Rose (by item)'},density:'View',densities:{full:'Full',compact:'Compact'},stageRule:'Stage rules',stageRules:{fast:'Fast (adjusted)',strict:'Weinstein strict'},
  blocks:'Blocks (drag or use the arrows to reorder)',reset:'Reset',names:{dec:'Verdict',gauge:'Score board',todo:'What to do now',plan:'Entry plan (price ladder)',stage:'Stage card',actions:'Chart buttons',grounds:'Grounds',ai:'AI review',facts:'Prices and conditions'},
  up:'Up',down:'Down',dir:'Direction',short:'Short',aside:'Aside',long:'Long',none:'no data',weight:'weight',roseNote:'Slice width = weight, length = score (centre 0, edge 100)',unused:'Not used by this style',
  roseShort:{market:'Weak market (Compass)',trend:'Downtrend',momentum:'Downside momentum',rs:'Relative weakness',earnings:'Weak earnings',volume:'Volume (selling)'}}};
export const viewText=()=>TEXT[language==='en'?'en':'ko'];

export function loadView(){
 let v={};try{v=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{}
 const order=(Array.isArray(v.order)?v.order:[]).filter(k=>BLOCKS.includes(k));for(const k of BLOCKS)if(!order.includes(k))order.push(k);
 return {gauge:['bar','semi','rose'].includes(v.gauge)?v.gauge:DEFAULT.gauge,density:v.density==='compact'?'compact':'full',stageRule:v.stageRule==='strict'?'strict':'fast',order,off:(Array.isArray(v.off)?v.off:[]).filter(k=>BLOCKS.includes(k))};
}
export const saveView=v=>{try{localStorage.setItem(KEY,JSON.stringify(v));}catch{}};

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const NS='http://www.w3.org/2000/svg',sv=(tag,a={})=>{const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(a))e.setAttribute(k,v);return e;};
const f2=n=>n.toFixed(2),clamp=v=>Math.max(0,Math.min(100,v));
// the ten direction colours of the bar (.jd-cells c1-c10), short red to long green
const TEN=['#d64541','#d0583d','#c56d3d','#a9783f','#76706a','#5e6a64','#3f8a5c','#36a062','#2eb36a','#2ac275'];

/** half-circle gauge: ten segments from short (left) to long (right), the needle at the long score, the signed score in the middle */
export function semiGauge(r,signedText){
 const T=viewText(),L=clamp(r.direction?.long??50),n=Math.max(1,Math.min(10,Math.ceil(L/10)));
 const W=280,H=200,CX=140,CY=132,R1=118,R0=84,pt=(rr,a)=>[CX-rr*Math.cos(a),CY-rr*Math.sin(a)];
 const svg=sv('svg',{viewBox:`0 0 ${W} ${H}`,class:'jd-semi',role:'img'});
 for(let k=0;k<10;k++){const a0=Math.PI*k/10+.012,a1=Math.PI*(k+1)/10-.012,[x0,y0]=pt(R1,a0),[x1,y1]=pt(R1,a1),[x2,y2]=pt(R0,a1),[x3,y3]=pt(R0,a0);
  svg.append(sv('path',{d:`M${f2(x0)} ${f2(y0)}A${R1} ${R1} 0 0 1 ${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}A${R0} ${R0} 0 0 0 ${f2(x3)} ${f2(y3)}Z`,fill:TEN[k],'fill-opacity':k+1===n?'1':'.28',class:k+1===n?'on':''}));}
 const a=Math.PI*L/100,[nx,ny]=pt(R0-10,a);
 svg.append(sv('line',{x1:CX,y1:CY,x2:f2(nx),y2:f2(ny),class:'needle'}),sv('circle',{cx:CX,cy:CY,r:6,class:'hub'}));
 const t=(x,y,cls,s,anchor='middle')=>{const e=sv('text',{x,y,class:cls,'text-anchor':anchor});e.textContent=s;svg.append(e);};
 // the number sits under the hub, clear of the needle
 t(CX,CY+50,'val '+(L>=55?'l':L<=45?'s':'n'),signedText??'-');t(CX,CY+66,'lab',T.dir);
 t(CX-R1+2,CY+18,'end',T.short,'start');t(CX+R1-2,CY+18,'end',T.long,'end');t(CX,10,'end',T.aside);
 const box=el('div','jd-semibox');box.append(svg);return box;
}

const ROSE={market:'#3987e5',trend:'#d95926',momentum:'#199e70',rs:'#c98500',earnings:'#d55181',volume:'#008300'};
const ROSE_SHORT={market:'#e5484d',trend:'#f07a3a',momentum:'#c2255c',rs:'#d99a1e',earnings:'#a855c8',volume:'#9e2b2b'};
/** the rose: one slice per direction item, its angle the item's weight and its length the score; a legend under it */
export function roseGauge(r,signedText,sign){
 const T=viewText(),neg=r.side==='short',W=300,H=300,CX=150,CY=150,R0=34,R1=134,rad=v=>R0+(R1-R0)*clamp(v)/100,pt=(rr,a)=>[CX+rr*Math.sin(a),CY-rr*Math.cos(a)];
 const sector=(a0,a1,r0,r1)=>{const big=a1-a0>Math.PI?1:0,[x0,y0]=pt(r1,a0),[x1,y1]=pt(r1,a1),[x2,y2]=pt(r0,a1),[x3,y3]=pt(r0,a0);return `M${f2(x0)} ${f2(y0)}A${r1} ${r1} 0 ${big} 1 ${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}A${r0} ${r0} 0 ${big} 0 ${f2(x3)} ${f2(y3)}Z`;};
 const svg=sv('svg',{viewBox:`0 0 ${W} ${H}`,class:'jd-rosesvg',role:'img'}),grid=sv('g',{class:'grid'});
 for(const v of [25,50,75,100])grid.append(sv('circle',{cx:CX,cy:CY,r:rad(v)}));grid.append(sv('circle',{cx:CX,cy:CY,r:R0}));svg.append(grid);
 const all=(r.items||[]).filter(x=>x.group==='direction'),used=all.filter(x=>x.weight>0),off=all.filter(x=>!x.weight),total=used.reduce((s,x)=>s+x.weight,0)||1;
 const box=el('div','jd-rosebox'),legend=el('div','jd-roseleg'),hot=k=>box.querySelectorAll('[data-k]').forEach(n=>n.classList.toggle('fade',k!=null&&n.dataset.k!==k));
 const name=it=>neg&&T.roseShort[it.key]||it.name;
 let a=0;
 for(const it of used){
  const span=it.weight/total*Math.PI*2,a0=a,a1=a+Math.min(span,Math.PI*2-1e-4),color=(neg?ROSE_SHORT:ROSE)[it.key]||'#8a8a8a',g=sv('g',{'data-k':it.key});a+=span;
  const [lx,ly]=pt(R0,a0),[ox,oy]=pt(R1,a0);grid.append(sv('line',{x1:f2(lx),y1:f2(ly),x2:f2(ox),y2:f2(oy)}));
  const title=sv('title');title.textContent=name(it)+' · '+(it.score==null?T.none:sign(it.score))+' · '+T.weight+' '+it.weight+'%';g.append(title);
  if(it.score!=null)g.append(sv('path',{d:sector(a0,a1,R0,rad(it.score)),fill:color,'fill-opacity':'.9'}));
  else g.append(sv('path',{d:sector(a0,a1,R0,R1),fill:'none',stroke:color,'stroke-dasharray':'4 4'}));
  g.onmouseenter=()=>hot(it.key);g.onmouseleave=()=>hot(null);svg.append(g);
  const row=el('div','jd-rl');row.dataset.k=it.key;const sw=el('i');sw.style.background=color;
  row.append(sw,el('span',null,name(it)),el('b',null,it.score==null?T.none:sign(it.score)),el('small',null,it.weight+'%'));row.onmouseenter=()=>hot(it.key);row.onmouseleave=()=>hot(null);legend.append(row);
 }
 const mid=sv('text',{x:CX,y:CY+7,class:'val','text-anchor':'middle'});mid.textContent=signedText??'-';svg.append(mid);
 box.append(svg,legend,el('small','jd-rosenote',T.roseNote+(off.length?' · '+T.unused+': '+off.map(name).join(', '):'')));
 return box;
}

/** the settings panel: score board, view, blocks (on/off, order). onChange(view) repaints. */
export function viewPanel(v,onChange){
 const T=viewText(),box=el('div','jd-viewset'),set=next=>{Object.assign(v,next);saveView(v);onChange(v);};
 const radios=(label,key,opts)=>{const row=el('div','jd-vrow');row.append(el('b',null,label));const g=el('div','jd-seg');for(const [k,name] of Object.entries(opts)){const b=el('button',v[key]===k?'on':'',name);b.type='button';b.onclick=()=>set({[key]:k});g.append(b);}row.append(g);return row;};
 box.append(radios(T.gauge,'gauge',T.gauges),radios(T.density,'density',T.densities),radios(T.stageRule,'stageRule',T.stageRules),el('b','jd-vhead',T.blocks));
 const list=el('div','jd-vblocks');let drag=null;
 v.order.forEach((k,i)=>{
  const row=el('div','jd-vb');row.draggable=true;row.dataset.k=k;
  const cb=el('input');cb.type='checkbox';cb.checked=!v.off.includes(k);cb.onchange=()=>set({off:cb.checked?v.off.filter(x=>x!==k):[...v.off,k]});
  const lab=el('label');lab.append(cb,el('span',null,T.names[k]));
  const mv=d=>{const o=[...v.order],j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];set({order:o});};
  const up=el('button','jd-varrow','↑'),dn=el('button','jd-varrow','↓');up.type=dn.type='button';up.title=T.up;dn.title=T.down;up.disabled=i===0;dn.disabled=i===v.order.length-1;up.onclick=()=>mv(-1);dn.onclick=()=>mv(1);
  row.append(el('span','jd-vgrip','⋮⋮'),lab,up,dn);
  row.ondragstart=e=>{drag=k;e.dataTransfer.effectAllowed='move';row.classList.add('drag');};
  row.ondragend=()=>{drag=null;row.classList.remove('drag');};
  row.ondragover=e=>{if(drag&&drag!==k){e.preventDefault();row.classList.add('over');}};
  row.ondragleave=()=>row.classList.remove('over');
  row.ondrop=e=>{e.preventDefault();row.classList.remove('over');if(!drag||drag===k)return;const o=v.order.filter(x=>x!==drag);o.splice(o.indexOf(k)+(v.order.indexOf(drag)<v.order.indexOf(k)?1:0),0,drag);set({order:o});};
  list.append(row);
 });
 const reset=el('button','jd-btn',T.reset);reset.type='button';reset.onclick=()=>set({gauge:DEFAULT.gauge,density:DEFAULT.density,stageRule:DEFAULT.stageRule,order:[...BLOCKS],off:[]});
 box.append(list,reset);return box;
}

export const VIEW_CSS=`
#verdictTab .vd-viewgear{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;flex:none;padding:0;border:1px solid #333;border-radius:999px;background:#1b1b1b;color:#9a9a9a;font-size:15px;cursor:pointer}
#verdictTab .vd-heading{gap:8px;flex-wrap:wrap;row-gap:6px}#verdictTab .vd-identity{min-width:92px}
#verdictTab .vd-viewgear:hover,#verdictTab .vd-viewgear[aria-pressed=true]{color:#ededed;border-color:#4c6a9a;background:#1d2330}
#verdictTab #vdJudge .jd-viewbar{display:flex;justify-content:flex-end;margin:0 0 4px}
#verdictTab #vdJudge .jd-viewbtn{background:none;border:1px solid rgba(237,237,237,.12);border-radius:8px;color:#a1a1aa;font-size:12px;padding:3px 9px;cursor:pointer}
#verdictTab #vdJudge .jd-viewbtn:hover,#verdictTab #vdJudge .jd-viewbtn.on{color:#ededed;border-color:rgba(237,237,237,.3)}
#verdictTab #vdJudge .jd-viewset{margin:0 0 10px;padding:10px 12px;border:1px solid rgba(237,237,237,.12);border-radius:12px;background:#161618;display:grid;gap:8px}
#verdictTab #vdJudge .jd-vrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}#verdictTab #vdJudge .jd-vrow>b,#verdictTab #vdJudge .jd-vhead{font-size:12px;color:#a1a1aa;font-weight:600;min-width:44px}
#verdictTab #vdJudge .jd-seg{display:flex;gap:4px;flex-wrap:wrap}#verdictTab #vdJudge .jd-seg button{background:#232325;border:1px solid transparent;border-radius:7px;color:#a1a1aa;font-size:12px;padding:4px 9px;cursor:pointer}
#verdictTab #vdJudge .jd-seg button.on{background:#2a2f3a;color:#ededed;border-color:#4c6a9a}
#verdictTab #vdJudge .jd-vblocks{display:grid;gap:3px}
#verdictTab #vdJudge .jd-vb{display:flex;align-items:center;gap:6px;padding:3px 6px;border-radius:7px;background:#1d1d20;font-size:12.5px;color:#d4d4d8}
#verdictTab #vdJudge .jd-vb.drag{opacity:.4}#verdictTab #vdJudge .jd-vb.over{box-shadow:inset 0 2px 0 #4c6a9a}
#verdictTab #vdJudge .jd-vb label{flex:1;display:flex!important;align-items:center;justify-content:flex-start;gap:8px;cursor:pointer;margin:0!important;padding:0!important;text-align:left;min-width:0;background:none!important;border:0!important}
#verdictTab #vdJudge .jd-vb input{width:auto!important;margin:0;flex:none}#verdictTab #vdJudge .jd-vb label span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#verdictTab #vdJudge .jd-vgrip{color:#5a5a60;cursor:grab;font-size:11px;letter-spacing:-2px}
#verdictTab #vdJudge .jd-varrow{background:none;border:none;color:#85858b;cursor:pointer;font-size:13px;padding:0 4px}#verdictTab #vdJudge .jd-varrow:disabled{opacity:.25;cursor:default}
#verdictTab #vdJudge .jd-semibox{display:flex;justify-content:center;margin:6px 0 2px}
#verdictTab #vdJudge .jd-semi{width:100%;max-width:300px;height:auto}
#verdictTab #vdJudge .jd-semi .needle{stroke:#ededed;stroke-width:3;stroke-linecap:round}#verdictTab #vdJudge .jd-semi .hub{fill:#ededed}
#verdictTab #vdJudge .jd-semi text{fill:#85858b;font-size:12px}#verdictTab #vdJudge .jd-semi text.val{font-size:30px;font-weight:700;fill:#ededed}
#verdictTab #vdJudge .jd-semi text.val.l,#verdictTab #vdJudge .jd-rosesvg text.val.l{fill:#4fd474}#verdictTab #vdJudge .jd-semi text.val.s{fill:#f26b67}
#verdictTab #vdJudge .jd-rosebox{display:grid;justify-items:center;gap:6px;margin:6px 0 2px}
#verdictTab #vdJudge .jd-rosesvg{width:100%;max-width:260px;height:auto}
#verdictTab #vdJudge .jd-rosesvg .grid circle,#verdictTab #vdJudge .jd-rosesvg .grid line{fill:none;stroke:rgba(237,237,237,.12)}
#verdictTab #vdJudge .jd-rosesvg text.val{fill:#ededed;font-size:22px;font-weight:700}
#verdictTab #vdJudge .jd-rosebox [data-k]{transition:opacity .12s}#verdictTab #vdJudge .jd-rosebox .fade{opacity:.25}
#verdictTab #vdJudge .jd-roseleg{width:100%;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:3px 12px}
#verdictTab #vdJudge .jd-rl{display:flex;align-items:center;gap:6px;font-size:12px;color:#d4d4d8}#verdictTab #vdJudge .jd-rl i{width:9px;height:9px;border-radius:2px;flex:none}
#verdictTab #vdJudge .jd-rl span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#verdictTab #vdJudge .jd-rl small{color:#85858b}
#verdictTab #vdJudge .jd-rosenote{color:#85858b;font-size:11px}
#verdictTab #vdJudge.jd-compact .jd-sum>p,#verdictTab #vdJudge.jd-compact .jd-todo small,#verdictTab #vdJudge.jd-compact .jd-stage>p,#verdictTab #vdJudge.jd-compact .jd-rosenote,#verdictTab #vdJudge.jd-compact .jd-mends{display:none}
`;
