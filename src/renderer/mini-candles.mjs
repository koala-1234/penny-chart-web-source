// A small daily candle chart as SVG (pure drawing; no data access). Two paths per colour, so a page full of them stays light.
const SVG='http://www.w3.org/2000/svg',W=240,H=72,PAD=4;
const node=(tag,attrs)=>{const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
// where everything goes, without a document: used by miniCandles and by the rule test
export function layout(bars,{level=null,mark=-1}={}){
 const rows=(bars||[]).filter(b=>[b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0));if(rows.length<2||rows.length!==bars.length)return null;
 let min=Math.min(...rows.map(b=>b.low)),max=Math.max(...rows.map(b=>b.high));const line=Number.isFinite(level)&&level>0&&level>min*.7&&level<max*1.3?level:null;if(line!==null){min=Math.min(min,line);max=Math.max(max,line);}
 const span=max-min||1,step=(W-PAD*2)/rows.length,body=Math.max(1,step*.62),y=v=>+(H-PAD-(v-min)/span*(H-PAD*2)).toFixed(2),x=i=>+(PAD+step*(i+.5)).toFixed(2);
 const out={up:'',down:'',level:line===null?null:y(line),mark:null};
 rows.forEach((b,i)=>{const c=x(i),l=+(c-body/2).toFixed(2),top=y(Math.max(b.open,b.close)),h=Math.max(1,+(y(Math.min(b.open,b.close))-top).toFixed(2));out[b.close>=b.open?'up':'down']+=`M${c-.4} ${y(b.high)}h.8V${y(b.low)}h-.8zM${l} ${top}h${+body.toFixed(2)}v${h}h-${+body.toFixed(2)}z`;});
 if(rows[mark])out.mark=[x(mark),Math.min(H-3,y(rows[mark].low)+5)];return out;
}
export function miniCandles(bars,options){
 const p=layout(bars,options);if(!p)return null;const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,preserveAspectRatio:'none','aria-hidden':'true',class:'mini-candles'});
 if(p.level!==null)svg.append(node('line',{class:'level',x1:0,x2:W,y1:p.level,y2:p.level}));
 for(const k of ['up','down'])if(p[k])svg.append(node('path',{class:k,d:p[k]}));
 if(p.mark)svg.append(node('path',{class:'mark',d:`M${p.mark[0]-3.5} ${p.mark[1]+2}h7l-3.5-5z`}));return svg;
}
// The larger chart of a setup card: candles, volume, 20 and 50 day lines and the shape the publisher found.
// dates[i] is the day of bars[i]; the shape comes as dates and prices, so it fits whatever source the bars came from.
const SW=320,SH=168,VOL=26;
export function setupLayout(bars,dates,{pivot=null,stop=null,close=null,draw={}}={}){
 const ok=b=>[b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0);if(!bars||bars.length<2||bars.length!==dates.length||!bars.every(ok))return null;
 const at=d=>{let n=-1;for(let i=0;i<dates.length&&dates[i]<=d;i++)n=i;return Math.max(0,n);},n=bars.length,from=Math.min(n-20,draw.from?at(draw.from):n-110),first=Math.max(0,from),shown=bars.slice(first);
 // another split adjustment than the publisher's: the shape would land in the wrong place, so only the candles are drawn
 const fits=!Number.isFinite(close)||Math.abs(bars[n-1].close/close-1)<.08,level=v=>fits&&Number.isFinite(v)&&v>0?v:null,p=level(pivot),q=level(stop);
 let min=Math.min(...shown.map(b=>b.low)),max=Math.max(...shown.map(b=>b.high));for(const v of [p,q])if(v!==null){min=Math.min(min,v);max=Math.max(max,v);}
 const bottom=SH-VOL-6,step=(SW-PAD*2)/shown.length,body=Math.max(.8,step*.62),r=v=>+v.toFixed(2),y=v=>r(bottom-(v-min)/(max-min||1)*(bottom-PAD)),x=i=>r(PAD+step*(Math.max(0,i-first)+.5)),top=Math.max(...shown.map(b=>b.volume||0));
 const out={up:'',down:'',volume:'',pivot:p===null?null:y(p),stop:q===null?null:y(q),shape:'',boxes:[],mark:null,m20:'',m50:''};
 shown.forEach((b,i)=>{const c=x(first+i),l=r(c-body/2),t=y(Math.max(b.open,b.close)),h=Math.max(1,r(y(Math.min(b.open,b.close))-t)),w=r(body);out[b.close>=b.open?'up':'down']+=`M${r(c-.3)} ${y(b.high)}h.6V${y(b.low)}h-.6zM${l} ${t}h${w}v${h}h-${w}z`;if(top)out.volume+=`M${l} ${SH}h${w}v-${r((b.volume||0)/top*VOL)}h-${w}z`;});
 const line=(value,skip)=>{let d='',on=false;for(let i=first;i<n;i++){const v=i<skip?null:value(i);if(v===null||v<min||v>max){on=false;continue;}d+=(on?'L':'M')+x(i)+' '+y(v);on=true;}return d;};
 const e=[bars[0].close];for(let i=1;i<n;i++)e.push(bars[i].close*2/21+e[i-1]*19/21);const sum=[0];for(const b of bars)sum.push(sum.at(-1)+b.close);out.m20=line(i=>e[i],20);out.m50=line(i=>(sum[i+1]-sum[i-49])/50,49);
 if(fits){
  const P=([d,v])=>x(at(d))+' '+y(Math.min(max,Math.max(min,v)));
  if(draw.curve){const [a,b,c]=draw.curve,mid=(x(at(a[0]))+x(at(c[0])))/2;out.shape+=`M${P(a)}Q${r(mid)} ${r(y(Math.max(min,b[1]))*2-(y(a[1])+y(c[1]))/2)} ${P(c)}`;}
  if(draw.line)out.shape+='M'+draw.line.map(P).join('L');
  for(const [a,b,h,l] of draw.boxes||[]){const x1=x(at(a)),x2=x(at(b)),y1=y(Math.min(max,h));out.boxes.push([x1,y1,r(Math.max(2,x2-x1)),r(Math.max(2,y(Math.max(min,l))-y1))]);}
  if(draw.mark){const i=at(draw.mark);if(i>=first)out.mark=[x(i),Math.min(bottom,y(bars[i].low)+4)];}}
 return out;
}
export function setupCandles(bars,dates,setup){
 const p=setupLayout(bars,dates,setup);if(!p)return null;const svg=node('svg',{viewBox:`0 0 ${SW} ${SH}`,preserveAspectRatio:'none','aria-hidden':'true',class:'mini-candles setup-candles'}),add=(cls,d)=>{if(d)svg.append(node('path',{class:cls,d}));};
 for(const [x,y,width,height] of p.boxes)svg.append(node('rect',{class:'box',x,y,width,height}));
 add('volume',p.volume);add('up',p.up);add('down',p.down);add('m20',p.m20);add('m50',p.m50);
 for(const k of ['pivot','stop'])if(p[k]!==null)svg.append(node('line',{class:k,x1:0,x2:SW,y1:p[k],y2:p[k]}));
 add('shape',p.shape);if(p.mark)add('spot',`M${p.mark[0]-4} ${p.mark[1]+8}h8l-4-7z`);return svg;
}
