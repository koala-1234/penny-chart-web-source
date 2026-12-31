// 3.3.23 (user): 나침반 "섹터 비교" tab. One line per GICS sector: cumulative % change from the start of the period,
// each day's sector move = index-weight-weighted mean of its stocks' daily moves (the same S&P 500 weights the heatmap uses).
// Line thickness = the sector's share of the index (big sectors thick, small thin); a tag at the right end names the sector.
// Everything comes from the daily bars the compass already read (compass:market); nothing is downloaded.
import {t,language} from './i18n.mjs';
import {sp500Info,SECTOR_NAMES} from './sp500-sectors.mjs';
import {sectorColor,SECTOR_ICONS,SECTOR_ORDER} from './sector-style.mjs';
export const PERIODS=[5,10,21,63,126,252],DEFAULT_PERIOD=10;
const KEY='desktop.compass.sectorPeriod.v1',HL_KEY='desktop.compass.sectorFocus.v1';
const ko=()=>String(language||'ko').startsWith('ko');
const nameOf=c=>SECTOR_NAMES[c]?.[ko()?0:1]||c;
const labelOf=c=>SECTOR_NAMES[c]?(ko()?SECTOR_NAMES[c][0]+' ('+SECTOR_NAMES[c][1]+')':SECTOR_NAMES[c][1]):c;
export function sectorSeries(data={},asOf,days=DEFAULT_PERIOD){
 const ref=data.indices?.[data.indexSymbols?.[0]]||[],dates=ref.map(p=>p.date).filter(d=>!asOf||d<=asOf),win=dates.slice(-(days+1));
 if(win.length<2)return null;
 const members=new Map(),known=[];
 for(const symbol of data.symbols||[]){const info=sp500Info(symbol);if(!info||!SECTOR_NAMES[info.sector])continue;const close=new Map((data.stocks?.[symbol]||[]).map(p=>[p.date,p.close]));if(!close.has(win.at(-1)))continue;if(info.weight>0)known.push(info.weight);if(!members.has(info.sector))members.set(info.sector,[]);members.get(info.sector).push({symbol,close,weight:info.weight});}
 const floor=known.length?Math.min(...known):1;for(const list of members.values())for(const m of list)if(!(m.weight>0))m.weight=floor;
 const chain=list=>{let level=1;const values=[0];for(let k=1;k<win.length;k++){let num=0,den=0;for(const m of list){const a=m.close.get(win[k-1]),b=m.close.get(win[k]);if(!(a>0)||!(b>0))continue;num+=m.weight*(b/a-1);den+=m.weight;}if(den>0)level*=1+num/den;values.push((level-1)*100);}return values;};
 const sectors=SECTOR_ORDER.filter(c=>members.has(c)).map(c=>{const list=members.get(c),values=chain(list);return {code:c,name:nameOf(c),label:labelOf(c),n:list.length,weight:list.reduce((a,m)=>a+m.weight,0),values,last:values.at(-1)};});
 const all=[...members.values()].flat();
 return {dates:win,days:win.length-1,sectors,all:{values:chain(all),n:all.length},universe:data.universe};
}
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const SVG='http://www.w3.org/2000/svg',el=(tag,attrs={})=>{const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
const pct=v=>(v>0?'+':'')+v.toFixed(2)+'%';
const periodLabel=n=>({5:t('scmp.p5'),10:t('scmp.p10'),21:t('scmp.p21'),63:t('scmp.p63'),126:t('scmp.p126'),252:t('scmp.p252')})[n];
export function createSectorComparePage(host){
 host.classList.add('scmp-page');
 const head=make('div','scmp-head'),title=make('div','brd-title'),periods=make('div','scmp-periods'),meta=make('small','brd-meta'),empty=make('div','brd-empty',t('brd.loading'));
 title.append(make('span','compass-kicker','SECTOR COMPARISON'),make('h2','',t('scmp.title')),make('p','',t('scmp.intro')));head.append(title,periods);
 const card=make('section','brd-card scmp-card'),chart=make('div','scmp-chart'),tip=make('div','scmp-tip');tip.hidden=true;chart.append(tip);card.append(chart);
 const note=make('small','scmp-note',t('scmp.note'));card.append(note);card.hidden=true;
 host.append(head,meta,empty,card);
 let days=DEFAULT_PERIOD;try{const v=Number(localStorage.getItem(KEY));if(PERIODS.includes(v))days=v;}catch{}
 let focus=null;try{focus=localStorage.getItem(HL_KEY)||null;}catch{}
 const buttons=PERIODS.map(n=>{const b=make('button','',periodLabel(n));b.type='button';b.dataset.days=n;b.onclick=()=>{days=n;try{localStorage.setItem(KEY,String(n));}catch{}paint();};return b;});periods.append(...buttons);
 let latest=null,value=null,dirty=false;
 function draw(v){
  const W=1400,H=560,L=56,R=330,T=16,B=30,cw=W-L-R,ch=H-T-B,rows=v.dates;
  const vals=[...v.sectors.flatMap(s=>s.values),...v.all.values,0];let lo=Math.min(...vals),hi=Math.max(...vals);const pad=Math.max(.2,(hi-lo)*.08);lo-=pad;hi+=pad;
  const x=i=>L+(rows.length>1?i*cw/(rows.length-1):0),y=p=>T+(hi-p)*ch/(hi-lo);
  const svg=el('svg',{viewBox:`0 0 ${W} ${H}`,class:'scmp-svg',role:'img','aria-label':t('scmp.title')});
  const span=hi-lo,raw=span/6,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*mag).find(k=>k>=raw)||raw;
  for(let p=Math.ceil(lo/step)*step;p<=hi;p+=step){const z=Math.abs(p)<step/1e3;svg.append(el('line',{x1:L,x2:L+cw,y1:y(p),y2:y(p),class:z?'zero':'grid'}));const tx=el('text',{x:L-8,y:y(p)+4,'text-anchor':'end'});tx.textContent=(z?'0':(p>0?'+':'')+(+p.toFixed(2)))+'%';svg.append(tx);}
  const every=Math.max(1,Math.ceil(rows.length/8));rows.forEach((d,i)=>{if(i%every&&i!==rows.length-1)return;const tx=el('text',{x:x(i),y:H-8,'text-anchor':i===0?'start':i===rows.length-1?'end':'middle'});tx.textContent=d.slice(5);svg.append(tx);});
  const wmax=Math.max(...v.sectors.map(s=>s.weight)),width=s=>1.2+5.3*Math.sqrt(s.weight/wmax);
  const path=values=>values.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p).toFixed(1)).join('');
  const lines=el('g',{class:'scmp-lines'});
  // thick first so thin lines stay visible on top
  for(const s of [...v.sectors].sort((a,b)=>b.weight-a.weight)){const g=el('path',{d:path(s.values),fill:'none',stroke:sectorColor(s.code).line,'stroke-width':width(s).toFixed(2),'stroke-linejoin':'round','stroke-linecap':'round','data-code':s.code,class:'scmp-line'+(focus&&focus!==s.code?' dim':'')});lines.append(g);}
  lines.append(el('path',{d:path(v.all.values),fill:'none',stroke:'#e6e6e6','stroke-width':1.4,'stroke-dasharray':'5 4',class:'scmp-line scmp-all'+(focus?' dim':'')}));
  svg.append(lines);
  // end tags, pushed apart so they do not overlap
  const tags=[...v.sectors.map(s=>({s,y:y(s.last)})),{all:true,y:y(v.all.values.at(-1))}].sort((a,b)=>a.y-b.y),GAP=21;
  for(let i=0;i<tags.length;i++)tags[i].ty=Math.max(T+9,tags[i].y,i?tags[i-1].ty+GAP:-Infinity);
  const over=tags.at(-1).ty-(H-B-9);if(over>0){for(let i=tags.length-1;i>=0;i--){tags[i].ty-=over;if(i&&tags[i].ty-tags[i-1].ty>=GAP)break;}for(let i=tags.length-2;i>=0;i--)tags[i].ty=Math.min(tags[i].ty,tags[i+1].ty-GAP);}
  const tagLayer=el('g',{class:'scmp-tags'}),ex=x(rows.length-1),tx0=L+cw+18;
  for(const tg of tags){const g=el('g',{class:'scmp-tag'+(tg.all?' all':'')+(focus&&(tg.all||focus!==tg.s.code)?' dim':''),transform:`translate(${tx0},${tg.ty})`});
   tagLayer.append(el('path',{d:`M${ex} ${tg.y}L${tx0-6} ${tg.ty}`,class:'scmp-leader'+(focus&&(tg.all||focus!==tg.s.code)?' dim':''),stroke:tg.all?'#888':sectorColor(tg.s.code).line}));
   const c=tg.all?{line:'#bbb',block:'#333'}:sectorColor(tg.s.code),label=tg.all?t('scmp.all'):tg.s.label,end=tg.all?v.all.values.at(-1):tg.s.last;
   g.append(el('rect',{x:0,y:-9.5,width:R-26,height:19,rx:4,fill:c.block,stroke:c.line,'stroke-width':1}));
   if(!tg.all&&SECTOR_ICONS[tg.s.code]){const ic=el('g',{transform:'translate(5,-6) scale(0.5)'});ic.append(el('path',{d:SECTOR_ICONS[tg.s.code],fill:'none',stroke:'#fff','stroke-width':2.4,'stroke-linecap':'round','stroke-linejoin':'round'}));g.append(ic);}
   const name=el('text',{x:tg.all?8:22,y:4,class:'scmp-tag-name'});name.textContent=label;const val=el('text',{x:R-32,y:4,'text-anchor':'end',class:'scmp-tag-val '+(end>0?'up':end<0?'down':'')});val.textContent=pct(end);g.append(name,val);
   if(!tg.all){g.dataset.code=tg.s.code;g.style.cursor='pointer';g.onclick=()=>{focus=focus===tg.s.code?null:tg.s.code;try{focus?localStorage.setItem(HL_KEY,focus):localStorage.removeItem(HL_KEY);}catch{}draw(v);};const tt=el('title');tt.textContent=tg.s.label+' · '+t('scmp.tagTip',{n:tg.s.n,w:tg.s.weight.toFixed(1)});g.append(tt);}
   tagLayer.append(g);}
  svg.append(tagLayer);
  const cross=el('line',{y1:T,y2:T+ch,class:'scmp-cross',visibility:'hidden'});svg.append(cross);
  svg.onpointermove=e=>{const box=svg.getBoundingClientRect(),px=(e.clientX-box.left)*W/box.width;if(px<L||px>L+cw){cross.setAttribute('visibility','hidden');tip.hidden=true;return;}const i=Math.max(0,Math.min(rows.length-1,Math.round((px-L)/(cw/Math.max(1,rows.length-1)))));cross.setAttribute('x1',x(i));cross.setAttribute('x2',x(i));cross.setAttribute('visibility','visible');
   tip.replaceChildren(make('b','',rows[i]));for(const s of [...v.sectors].sort((a,b)=>b.values[i]-a.values[i])){const r=make('div','scmp-tip-row');r.style.setProperty('--sl',sectorColor(s.code).line);r.append(make('i'),make('span','',s.name),make('em',s.values[i]>0?'up':s.values[i]<0?'down':'',pct(s.values[i])));tip.append(r);}
   const a=make('div','scmp-tip-row all');a.append(make('i'),make('span','',t('scmp.all')),make('em','',pct(v.all.values[i])));tip.append(a);
   tip.hidden=false;const left=(e.clientX-box.left)+16;tip.style.left=Math.min(left,box.width-tip.offsetWidth-8)+'px';tip.style.top='8px';};
  svg.onpointerleave=()=>{cross.setAttribute('visibility','hidden');tip.hidden=true;};
  chart.replaceChildren(svg,tip);
 }
 function paint(){if(!latest?.busy)host.style.minHeight='';
  for(const b of buttons)b.setAttribute('aria-pressed',String(Number(b.dataset.days)===days));
  if(!latest||host.hidden)return;dirty=false;
  const {data,result}=latest,v=sectorSeries(data,result?.asOf,days);value=v;window.compassSectorCompare=v;
  const ready=!!v&&v.sectors.length>0&&v.days>=Math.min(days,2);empty.hidden=ready;card.hidden=!ready;
  meta.textContent=v?[(data?.universe?.name||data?.universe?.id||''),t('scmp.metaRange',{a:v.dates[0],b:v.dates.at(-1),n:v.days}),t('scmp.metaStocks',{n:v.all.n})].join(' · '):'';
  if(ready)draw(v);
 }
 // 3.3.26: while the compass is still reading, repaint at most every 2 s and keep the page's height, so it does not jump on every batch
 let timer=null,drawn=false;const schedule=()=>{dirty=true;if(timer||host.hidden)return;const busy=!!latest?.busy;timer=setTimeout(()=>{timer=null;if(latest?.busy&&drawn)host.style.minHeight=host.offsetHeight+'px';else host.style.minHeight='';paint();drawn=true;},busy&&drawn?2000:250);};
 document.addEventListener('compass:market',e=>{if(e.detail?.data)latest=e.detail;schedule();});
 new MutationObserver(()=>{if(!host.hidden&&dirty)schedule();}).observe(host,{attributes:true,attributeFilter:['hidden']});
 for(const b of buttons)b.setAttribute('aria-pressed',String(Number(b.dataset.days)===days));
 return {paint:()=>{dirty=true;paint();},value:()=>value,setDays:n=>{if(PERIODS.includes(n)){days=n;paint();}}};
}
