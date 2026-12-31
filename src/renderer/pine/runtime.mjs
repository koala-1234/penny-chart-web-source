import {t as l10n} from "../i18n.mjs";
// Pine runtime. createRuntime(env) is ONE self-contained function (no imports / outer references): codegen embeds its source
// text (fn.toString()) into the generated script, which runs in the sandbox Worker via new Function('env', js)(env).
// Conventions: na = NaN for every type; ta.* take a per-call-site state object first (st) and the current bar's values;
// colors are strings '#rrggbb' or '#rrggbbaa'; objects (box/line/label) are plain JS objects owned here and emitted at finish().
export function createRuntime(env){
 const bars=env.bars||{},out=env.out||{},N=(bars.close||[]).length;
 const num=a=>{const r=new Float64Array(N);for(let i=0;i<N;i++){const v=a&&a[i];r[i]=v==null?NaN:+v;}return r;};
 const O=num(bars.open),H=num(bars.high),L=num(bars.low),C=num(bars.close),V=num(bars.volume);
 const T=new Float64Array(N);for(let i=0;i<N;i++)T[i]=bars.time?+bars.time[i]*1000:0;
 const mk=f=>{const r=new Float64Array(N);for(let i=0;i<N;i++)r[i]=f(i);return r;};
 const HL2=mk(i=>(H[i]+L[i])/2),HLC3=mk(i=>(H[i]+L[i]+C[i])/3),OHLC4=mk(i=>(O[i]+H[i]+L[i]+C[i])/4),HLCC4=mk(i=>(H[i]+L[i]+2*C[i])/4);
 const SER={open:O,high:H,low:L,close:C,volume:V,time:T,hl2:HL2,hlc3:HLC3,ohlc4:OHLC4,hlcc4:HLCC4};
 let cur=0;
 const isna=x=>x==null||x!==x||(typeof x==='object'&&x.__na===true);
 const nz=(x,r)=>isna(x)?(r===undefined?0:r):x;
 const ne=(a,b)=>a!==b&&a===a&&b===b&&a!=null&&b!=null;
 const hist=(a,i,n,c)=>{if(n%1)n=Math.trunc(n);if(n===0&&c!==undefined)return c;const j=i-n;return n>=0&&j>=0?a[j]:NaN;};   // c = the variable's value on this bar (its history array is written at the end of the bar)
 const S=(st,k)=>st[k]||(st[k]={});
 const fail=m=>{throw new Error(m);};
 // ---------- formatting ----------
 const fmtNum=(x,f)=>{
  if(typeof x==='boolean')return x?'true':'false';
  if(typeof x==='string')return x;
  if(typeof x==='object'&&x!==null)return Array.isArray(x)?'['+x.map(e=>fmtNum(e,f)).join(', ')+']':String(x._t||'object');   // arrays (v6) and objects instead of x.toFixed crashing
  if(isna(x))return 'NaN';
  if(!isFinite(x))return x>0?'Infinity':'-Infinity';
  if(f==='@mintick'||f==='@price'){const mt=env.mintick||0.01,dec=Math.min(8,Math.max(0,Math.ceil(-Math.log10(mt)-1e-9)));return x.toFixed(dec);}
  if(f==='@percent')return fmtNum(x,'#.##')+'%';   // format.percent does NOT scale: TradingView's own manual formats 100 * x with it ("rounded to two fractional digits with % at the end"); the custom pattern '#.##%' does multiply by 100
  if(f==='@volume'){const a=Math.abs(x),sg=x<0?'-':'';return a>=1e12?sg+fmtNum(a/1e12,'#.###')+'T':a>=1e9?sg+fmtNum(a/1e9,'#.###')+'B':a>=1e6?sg+fmtNum(a/1e6,'#.###')+'M':a>=1e3?sg+fmtNum(a/1e3,'#.###')+'K':fmtNum(x,'#.###');}
  if(f===undefined||f===null||f===''){let s=x.toFixed(10);if(Math.abs(x)>=1e21)return String(x);return s.replace(/\.?0+$/,'').replace(/^-0$/,'0');}
  const m=/^([#0,]*)(?:\.([0#]*))?(%?)$/.exec(f);
  if(!m)return String(x);
  const minD=(m[2]||'').replace(/#/g,'').length,maxD=(m[2]||'').length;
  let v=m[3]?x*100:x,s=v.toFixed(maxD);
  if(maxD>minD){s=s.replace(/0+$/,'');const p=s.indexOf('.');const dec=s.length-p-1;if(dec<minD)s+='0'.repeat(minD-dec);if(s.endsWith('.'))s=s.slice(0,-1);}
  if(m[1].includes(',')){const p=s.split('.');p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');s=p.join('.');}
  return s+(m[3]||'');
 };
 // ---------- colors ----------
 const hx=n=>(n<16?'0':'')+n.toString(16);
 const parseCol=c=>{
  if(typeof c!=='string'||c[0]!=='#')return null;
  if(c.length===7||c.length===9)return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),c.length===9?parseInt(c.slice(7,9),16):255];
  return null;
 };
 const rgba=(r,g,b,a)=>'#'+hx(r)+hx(g)+hx(b)+(a>=255?'':hx(a));
 const splitCol=c=>{const p=parseCol(c);return p?{c:'#'+hx(p[0])+hx(p[1])+hx(p[2]),a:+(p[3]/255).toFixed(4)}:null;};
 const clamp255=v=>Math.max(0,Math.min(255,Math.round(v)));
 const color={
  new:(c,t)=>{const p=parseCol(c);if(!p||isna(t===undefined?0:t))return NaN;return rgba(p[0],p[1],p[2],clamp255(255*(1-(t===undefined?0:t)/100)));},
  rgb:(r,g,b,t)=>rgba(clamp255(r),clamp255(g),clamp255(b),clamp255(255*(1-(t===undefined?0:t)/100))),
  r:c=>(parseCol(c)||[NaN])[0],g:c=>(parseCol(c)||[0,NaN])[1],b:c=>(parseCol(c)||[0,0,NaN])[2],
  t:c=>{const p=parseCol(c);return p?100*(1-p[3]/255):NaN;},
  from_gradient:(v,lo,hi,c1,c2)=>{
   let a=parseCol(c1),b=parseCol(c2);if((!a&&!b)||isna(v))return NaN;
   // an na end colour is fully transparent (color.from_gradient(x, 0.5, 1, na, c) fades the colour in): same RGB as the other end with alpha 0
   if(!a)a=[b[0],b[1],b[2],0];else if(!b)b=[a[0],a[1],a[2],0];
   const k=hi===lo?0:Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
   return rgba(...[0,1,2,3].map(i=>clamp255(a[i]+(b[i]-a[i])*k)));
  }
 };
 // ---------- calendar / symbol ----------
 // time zones: the exchange's zone by default (6-digit codes = Korea, everything else = New York), "GMT+9" / "UTC-5" / IANA names on request
 // 24/7 markets (crypto): >=10% of the bars fall on a UTC Saturday/Sunday -> syminfo.type 'crypto' and UTC calendar (a plain stock chart never has weekend bars)
 const is247=(()=>{if(env.symtype)return env.symtype==='crypto';if(N<20||/^[0-9]/.test(String(env.symbol||'')))return false;let c=0;for(let i=0;i<N;i++){const d=new Date(T[i]).getUTCDay();if(d===0||d===6)c++;}return c>=N*0.1;})();
 const defTz=env.timezone||(is247?'UTC':/^[0-9]/.test(String(env.symbol||''))?'Asia/Seoul':'America/New_York');
 const tzFmt={};
 const tzOff=(ms,tz)=>{
  tz=tz||defTz;if(tz==='UTC'||tz==='GMT'||tz==='Z')return 0;
  const m=/^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(tz);if(m)return (m[1]==='-'?-1:1)*((+m[2])*60+(+(m[3]||0)))*60000;
  try{
   const f=tzFmt[tz]||(tzFmt[tz]=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}));
   const p={};for(const x of f.formatToParts(new Date(ms)))p[x.type]=+x.value;
   return Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute,p.second)-Math.floor(ms/1000)*1000;
  }catch(e){return 0;}
 };
 const loc=(ms,tz)=>new Date(ms+tzOff(ms,tz));
 const cal={year:(t,z)=>loc(t,z).getUTCFullYear(),month:(t,z)=>loc(t,z).getUTCMonth()+1,dayofmonth:(t,z)=>loc(t,z).getUTCDate(),dayofweek:(t,z)=>loc(t,z).getUTCDay()+1,
  hour:(t,z)=>loc(t,z).getUTCHours(),minute:(t,z)=>loc(t,z).getUTCMinutes(),second:(t,z)=>loc(t,z).getUTCSeconds(),
  weekofyear:(t,z)=>{const d=loc(t,z),s=Date.UTC(d.getUTCFullYear(),0,1);return Math.floor((d.getTime()-s)/604800000)+1;}};
 // local wall-clock -> UTC milliseconds (two passes settle daylight saving)
 const toUtc=(y,mo,d,h,mi,s,tz)=>{const nominal=Date.UTC(y,mo-1,d,h,mi,s);let g=nominal-tzOff(nominal,tz);g=nominal-tzOff(g,tz);return g;};
 const timestamp=(...a)=>{
  if(a.length===1&&typeof a[0]==='string'){const v=Date.parse(a[0]);return isNaN(v)?NaN:v;}
  let tz=null;if(typeof a[0]==='string'){tz=a[0];a=a.slice(1);}
  const [y,mo,d,h,mi,s]=a;return toUtc(y,mo===undefined?1:mo,d===undefined?1:d,h||0,mi||0,s||0,tz);
 };
 // "0930-1600", "1800-0600", "0930-1600:23456", comma separated alternatives (days: 1 = Sunday ... 7 = Saturday)
 const inSession=(t,session,tz)=>{
  const l=loc(t,tz),mins=l.getUTCHours()*60+l.getUTCMinutes(),dow=l.getUTCDay()+1;
  for(const part of String(session).split(',')){
   const m=/^\s*(\d{2})(\d{2})-(\d{2})(\d{2})(?::(\d+))?\s*$/.exec(part);if(!m)continue;
   const a=+m[1]*60+(+m[2]),b=+m[3]*60+(+m[4]),days=m[5]||'1234567';
   if(!days.includes(String(dow)))continue;
   if(a<=b?(mins>=a&&mins<b):(mins>=a||mins<b))return true;
  }
  return false;
 };
 const WEEKDAY_START=1; // Monday-based weeks
 const bucketStart=(t,spec,tz)=>{
  const s=String(spec==null?'':spec).trim();if(!s)return t;
  const m=/^(\d*)([SsDdWwMmYy]?)$/.exec(s);if(!m)return t;
  const n=m[1]===''?1:+m[1],u=m[2].toUpperCase(),off=tzOff(t,tz),l=t+off;
  const day0=Math.floor(l/86400000)*86400000;
  if(u==='D')return (n===1?day0:Math.floor(day0/(86400000*n))*86400000*n)-off;
  if(u==='W'){const dow=new Date(day0).getUTCDay(),back=(dow+6)%7;return day0-back*86400000-off;}
  if(u==='M'||u==='Y'){const d=new Date(l);return Date.UTC(d.getUTCFullYear(),u==='Y'?0:d.getUTCMonth(),1)-off;}
  const step=(u==='S'?n:n*60)*1000;return Math.floor(l/step)*step-off;
 };
 // time_tradingday: 00:00 UTC of the exchange-local trading date (TradingView semantics)
 const tradingDay=t=>Math.floor((t+tzOff(t,null))/86400000)*86400000;
 const fmtTime=(t,f,tz)=>{
  if(!(t===t)||t==null)return '';
  const d=loc(t,tz),p2=x=>(x<10?'0':'')+x,mn=['January','February','March','April','May','June','July','August','September','October','November','December'],dn=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const h=d.getUTCHours();
  return String(f==null?'yyyy-MM-dd':f).replace(/yyyy|yy|MMMM|MMM|MM|dd|EEEE|EEE|HH|hh|mm|ss|SSS|a/g,k=>({yyyy:String(d.getUTCFullYear()),yy:String(d.getUTCFullYear()).slice(2),MMMM:mn[d.getUTCMonth()],MMM:mn[d.getUTCMonth()].slice(0,3),MM:p2(d.getUTCMonth()+1),dd:p2(d.getUTCDate()),EEEE:dn[d.getUTCDay()],EEE:dn[d.getUTCDay()].slice(0,3),HH:p2(h),hh:p2(h%12||12),mm:p2(d.getUTCMinutes()),ss:p2(d.getUTCSeconds()),SSS:String(d.getUTCMilliseconds()).padStart(3,'0'),a:h<12?'AM':'PM'}[k]));
 };
 let step=N>1?(T[1]-T[0])/1000:86400;
 if(N>2){const a=[];for(let i=1;i<Math.min(N,50);i++)a.push(T[i]-T[i-1]);a.sort((x,y)=>x-y);step=a[a.length>>1]/1000;}
 const tf={mult:1,period:'D',isdaily:false,isintraday:false,isweekly:false,ismonthly:false,isdwm:false,seconds:step};
 if(step<86400){tf.isintraday=true;tf.mult=Math.max(1,Math.round(step/60));tf.period=tf.mult>=60&&tf.mult%60===0?String(tf.mult):String(tf.mult);}
 else if(step<86400*5){tf.isdaily=true;tf.isdwm=true;tf.mult=Math.max(1,Math.round(step/86400));tf.period=tf.mult===1?'D':tf.mult+'D';}
 else if(step<86400*20){tf.isweekly=true;tf.isdwm=true;tf.period='W';}
 else{tf.ismonthly=true;tf.isdwm=true;tf.period='M';}
 const sym={timezone:defTz,tickerid:env.symbol||'SYMBOL',ticker:env.symbol||'SYMBOL',mintick:env.mintick||0.01,currency:'USD',description:env.symbol||'',type:is247?'crypto':'stock',prefix:'',pointvalue:1};
 const chart={fg:(env.chart&&env.chart.fg_color)||'#d1d4dc',bg:(env.chart&&env.chart.bg_color)||'#131722'};
 // ---------- math ----------
 let seed=1234567;
 const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
 const rnd2=n=>Math.sign(n)*Math.floor(Math.abs(n)+0.5);
 const math={
  abs:Math.abs,sqrt:Math.sqrt,log:Math.log,log10:Math.log10,exp:Math.exp,floor:Math.floor,ceil:Math.ceil,pow:Math.pow,sign:Math.sign,
  sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,
  max:function(x,y){if(arguments.length!==2){const a=[...arguments];return Math.max(...(a.some(x=>x===x)?a.filter(x=>x===x):a));}return x===x?(y===y?Math.max(x,y):Math.max(x)):(y===y?Math.max(y):Math.max(x,y));},
  min:function(x,y){if(arguments.length!==2){const a=[...arguments];return Math.min(...(a.some(x=>x===x)?a.filter(x=>x===x):a));}return x===x?(y===y?Math.min(x,y):Math.min(x)):(y===y?Math.min(y):Math.min(x,y));},avg:(...a)=>{let s=0;for(const x of a)s+=x;return s/a.length;},
  round:(x,p)=>{if(p===undefined)return rnd2(x);const k=Math.pow(10,p);return rnd2(x*k)/k;},
  round_to_mintick:x=>Math.round(x/sym.mintick)*sym.mintick,
  todegrees:x=>x*180/Math.PI,toradians:x=>x*Math.PI/180,
  random:(a,b)=>{a=a===undefined?0:a;b=b===undefined?1:b;return a+(b-a)*rnd();}
 };
 // ---------- ta ----------
 // every windowed ta.* keeps the recent values so a series length (a length that changes bar by bar) rebuilds its window instead of going na forever
 const keep=(st,x)=>{const h=st.hh||(st.hh=[]);h.push(x);if(h.length>20000)h.splice(0,10000);};
 const sma=(st,x,n)=>{
  n=Math.floor(n);if(!(n>=1&&n<1e7))return NaN;let b=st.b;
  if(b&&b.length!==n){const h=st.hh||[],m=Math.min(h.length,n);b=st.b=new Array(n).fill(NaN);st.i=0;st.s=0;st.c=0;for(let j=h.length-m;j<h.length;j++){const v=h[j];b[st.i]=v;if(v===v){st.s+=v;st.c++;}st.i=(st.i+1)%n;}}
  if(!b){b=st.b=new Array(n).fill(NaN);st.i=0;st.s=0;st.c=0;st.k=0;}
  keep(st,x);
  const old=b[st.i];if(old===old){st.s-=old;st.c--;}
  b[st.i]=x;if(x===x){st.s+=x;st.c++;}
  st.i=(st.i+1)%n;st.k++;
  if(st.i===0&&st.c===n){let s=0;for(let j=0;j<n;j++)s+=b[j];st.s=s;}
  return st.k>=n&&st.c===n?st.s/n:NaN;
 };
 const ema=(st,x,n)=>{const m=sma(S(st,'s'),x,n),a=2/(n+1);st.p=st.p===undefined||st.p!==st.p?m:a*x+(1-a)*st.p;return st.p;};
 const rma=(st,x,n)=>{const m=sma(S(st,'s'),x,n),a=1/n;st.p=st.p===undefined||st.p!==st.p?m:a*x+(1-a)*st.p;return st.p;};
 // ring buffer of the last n values; lag(m)=value m bars ago
 const push=(st,x,n)=>{n=Math.floor(n);if(!(n>=1&&n<1e7)){st.n=1;return false;}if(st.b&&st.b.length!==n){const h=st.hh||[],m=Math.min(h.length,n),k=st.k;st.b=new Array(n).fill(NaN);for(let j=0;j<m;j++)st.b[(k-m+j)%n]=h[h.length-m+j];}if(!st.b){st.b=new Array(n).fill(NaN);st.k=0;}st.b[st.k%n]=x;st.k++;st.n=n;keep(st,x);return st.k>=n;};
 const at=(st,m)=>st.b[(st.k-1-m)%st.n];
 const lag=(st,x,n)=>{n=Math.floor(n);if(!(n>=0&&n<1e7))return NaN;keep(st,x);st.k=(st.k||0)+1;const h=st.hh;return h.length>n?h[h.length-1-n]:NaN;};
 const wma=(st,x,n)=>{
  if(!push(st,x,n))return NaN;let s=0;n=st.n;
  for(let k=0;k<n;k++){const v=at(st,k);if(v!==v)return NaN;s+=v*(n-k);}
  return s/(n*(n+1)/2);
 };
 const winStat=(st,x,n,f)=>{if(!push(st,x,n))return NaN;for(let j=0;j<st.n;j++)if(st.b[j]!==st.b[j])return NaN;return f(st.b,st.n);};
 const mean=(b,n)=>{let s=0;for(let j=0;j<n;j++)s+=b[j];return s/n;};
 const variance=(st,x,n,biased)=>winStat(st,x,n,(b,n)=>{const m=mean(b,n);let s=0;for(let j=0;j<n;j++)s+=(b[j]-m)*(b[j]-m);return s/(biased===false?n-1:n);});
 const trv=(h)=>{
  if(cur===0)return h?H[0]-L[0]:NaN;
  const pc=C[cur-1];if(pc!==pc)return h?H[cur]-L[cur]:NaN;
  return Math.max(H[cur]-L[cur],Math.abs(H[cur]-pc),Math.abs(L[cur]-pc));
 };
 const pivot=(st,src,l,r,hi)=>{
  l=Math.floor(l);r=Math.floor(r);const n=l+r+1;
  if(!push(st,src,n))return NaN;
  const v=at(st,r);if(v!==v)return NaN;
  for(let k=1;k<=l;k++){const o=at(st,r+k);if(o!==o)return NaN;if(hi?o>=v:o<=v)return NaN;}
  for(let k=1;k<=r;k++){const o=at(st,r-k);if(o!==o)return NaN;if(hi?o>v:o<v)return NaN;}
  return v;
 };
 const scanExtreme=(st,hi,wantBars)=>{
  let best=NaN,bi=0;
  for(let m=0;m<st.n;m++){const v=at(st,m);if(v!==v)continue;if(best!==best||(hi?v>best:v<best)){best=v;bi=m;}}
  return wantBars?(best===best?-bi:NaN):best;
 };
 // monotonic deque of the window (newest wins ties, NaN skipped): same answer as scanExtreme in O(1) per bar; rebuilt from the ring buffer when the length changes
 const dqAdd=(q,i,v)=>{if(v!==v)return true;if(typeof v!=='number')return false;const I=q.i,V=q.v;if(q.hi){while(I.length>q.h&&V[V.length-1]<=v){I.pop();V.pop();}}else{while(I.length>q.h&&V[V.length-1]>=v){I.pop();V.pop();}}I.push(i);V.push(v);return true;};
 const extreme=(st,x,n,hi,wantBars)=>{
  if(!push(st,x,n))return NaN;
  const N=st.n,k=st.k;let q=st.q,ok=true;
  if(!q||q.n!==N||q.k!==k-1||q.hi!==hi){q=st.q={n:N,k:k-1,hi,i:[],v:[],h:0};for(let m=N-1;m>0&&ok;m--)ok=dqAdd(q,k-1-m,at(st,m));}
  if(ok)ok=dqAdd(q,k-1,at(st,0));
  if(!ok){st.q=null;return scanExtreme(st,hi,wantBars);}
  q.k=k;const lo=k-N,I=q.i;while(q.h<I.length&&I[q.h]<lo)q.h++;
  if(q.h>64&&q.h*2>I.length){q.i=I.slice(q.h);q.v=q.v.slice(q.h);q.h=0;}
  if(q.h>=q.i.length)return NaN;
  return wantBars?-(k-1-q.i[q.h]):q.v[q.h];
 };
 const ta={
  sma,ema,rma,wma,variance,
  hma:(st,x,n)=>{n=Math.floor(n);const h=wma(S(st,'a'),x,Math.floor(n/2)),f=wma(S(st,'b'),x,n);return wma(S(st,'c'),2*h-f,Math.round(Math.sqrt(n)));},
  vwma:(st,x,n)=>sma(S(st,'a'),x*V[cur],n)/sma(S(st,'b'),V[cur],n),
  swma:(st,x)=>{if(!push(st,x,4))return NaN;return (at(st,3)+2*at(st,2)+2*at(st,1)+at(st,0))/6;},
  alma:(st,x,n,off,sig)=>{
   off=off===undefined?0.85:off;sig=sig===undefined?6:sig;if(!push(st,x,n))return NaN;n=st.n;
   const m=Math.floor(off*(n-1)),s=n/sig;let sw=0,nrm=0;
   for(let i=0;i<n;i++){const w=Math.exp(-((i-m)*(i-m))/(2*s*s));sw+=at(st,n-1-i)*w;nrm+=w;}
   return sw/nrm;
  },
  rsi:(st,x,n)=>{
   const p=st.p;st.p=x;const ch=p===undefined?NaN:x-p;
   const up=rma(S(st,'u'),Math.max(ch,0),n),dn=rma(S(st,'d'),-Math.min(ch,0),n);
   return dn===0?100:up===0?0:100-100/(1+up/dn);
  },
  atr:(st,n)=>rma(S(st,'r'),trv(true),n),
  tr:trv,
  stdev:(st,x,n,biased)=>Math.sqrt(variance(st,x,n,biased)),
  dev:(st,x,n)=>winStat(st,x,n,(b,n)=>{const m=mean(b,n);let s=0;for(let j=0;j<n;j++)s+=Math.abs(b[j]-m);return s/n;}),
  highest:(st,x,n)=>extreme(st,x,n,true,false),lowest:(st,x,n)=>extreme(st,x,n,false,false),
  highestbars:(st,x,n)=>extreme(st,x,n,true,true),lowestbars:(st,x,n)=>extreme(st,x,n,false,true),
  sum:(st,x,n)=>winStat(st,x,n,(b,n)=>{let s=0;for(let j=0;j<n;j++)s+=b[j];return s;}),
  change:(st,x,n)=>x-lag(st,x,n===undefined?1:n),
  mom:(st,x,n)=>x-lag(st,x,n),
  roc:(st,x,n)=>{const p=lag(st,x,n);return 100*(x-p)/p;},
  cum:(st,x)=>{const p=st.v;st.v=(p===undefined||p!==p?0:p)+x;return st.v;},
  crossover:(st,a,b)=>{const r=a>b&&st.a<=st.b;st.a=a;st.b=b;return r;},
  crossunder:(st,a,b)=>{const r=a<b&&st.a>=st.b;st.a=a;st.b=b;return r;},
  cross:(st,a,b)=>{const r=(a>b&&st.a<=st.b)||(a<b&&st.a>=st.b);st.a=a;st.b=b;return r;},
  barssince:(st,c)=>{if(c)st.n=0;else if(st.n!==undefined&&st.n===st.n)st.n++;else st.n=NaN;return st.n;},
  valuewhen:(st,c,x,occ)=>{occ=occ===undefined?0:occ;const l=st.l||(st.l=[]);if(c){l.unshift(x);if(l.length>occ+1)l.pop();}return occ<l.length?l[occ]:NaN;},
  rising:(st,x,n)=>{n=Math.floor(n);const p=lag(st,x,n);if(p!==p)return false;let ok=true;// strictly rising over n bars: compare chain
   const c=st.c||(st.c=new Array(n+1).fill(NaN));c[(st.k-1)%(n+1)]=x;
   for(let m=0;m<n;m++){const a=c[(st.k-1-m)%(n+1)],b=c[(st.k-2-m)%(n+1)];if(!(a>b))ok=false;}return ok;},
  falling:(st,x,n)=>{n=Math.floor(n);const p=lag(st,x,n);if(p!==p)return false;let ok=true;
   const c=st.c||(st.c=new Array(n+1).fill(NaN));c[(st.k-1)%(n+1)]=x;
   for(let m=0;m<n;m++){const a=c[(st.k-1-m)%(n+1)],b=c[(st.k-2-m)%(n+1)];if(!(a<b))ok=false;}return ok;},
  pivothigh:(st,s,l,r)=>pivot(st,s,l,r,true),pivotlow:(st,s,l,r)=>pivot(st,s,l,r,false),
  macd:(st,x,f,s,g)=>{const m=ema(S(st,'a'),x,f)-ema(S(st,'b'),x,s),sg=ema(S(st,'c'),m,g);return [m,sg,m-sg];},
  bb:(st,x,n,mult)=>{const b=sma(S(st,'a'),x,n),d=mult*Math.sqrt(variance(S(st,'b'),x,n,true));return [b,b+d,b-d];},
  cci:(st,x,n)=>{const m=sma(S(st,'a'),x,n),d=ta.dev(S(st,'b'),x,n);return (x-m)/(0.015*d);},
  mfi:(st,x,n)=>{
   const ch=ta.change(S(st,'c'),x,1);
   const u=ta.sum(S(st,'u'),V[cur]*(ch<=0?0:x),n),l=ta.sum(S(st,'l'),V[cur]*(ch>=0?0:x),n);
   return 100-100/(1+u/l);
  },
  stoch:(st,x,hi,lo,n)=>{const h=extreme(S(st,'h'),hi,n,true),l=extreme(S(st,'l'),lo,n,false);return 100*(x-l)/(h-l);},
  linreg:(st,x,n,off)=>{
   off=off||0;if(!push(st,x,n))return NaN;n=st.n;let sx=0,sy=0,sxy=0,sxx=0;
   for(let i=0;i<n;i++){const y=at(st,n-1-i);if(y!==y)return NaN;sx+=i;sy+=y;sxy+=i*y;sxx+=i*i;}
   const sl=(n*sxy-sx*sy)/(n*sxx-sx*sx),ic=(sy-sl*sx)/n;return ic+sl*(n-1-off);
  },
  percentrank:(st,x,n)=>{n=Math.floor(n);if(!push(st,x,n+1))return NaN;let c=0;for(let m=1;m<=n;m++)if(at(st,m)<=x)c++;return 100*c/n;},
  median:(st,x,n)=>winStat(st,x,n,(b,n)=>{const a=Array.from(b).slice(0,n).sort((p,q)=>p-q);return n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2;}),
  correlation:(st,a,b,n)=>{
   const pa=push(S(st,'a'),a,n),pb=push(S(st,'b'),b,n);if(!pa||!pb)return NaN;
   const A=st.a.b,B=st.b.b,m=st.a.n;const ma=mean(A,m),mb=mean(B,m);let sab=0,saa=0,sbb=0;
   for(let j=0;j<m;j++){sab+=(A[j]-ma)*(B[j]-mb);saa+=(A[j]-ma)**2;sbb+=(B[j]-mb)**2;}
   return sab/Math.sqrt(saa*sbb);
  },
  supertrend:(st,f,per)=>{
   const a=ta.atr(S(st,'a'),per),src=HL2[cur];let ub=src+f*a,lb=src-f*a;
   const pl=st.pl===undefined||st.pl!==st.pl?0:st.pl,pu=st.pu===undefined||st.pu!==st.pu?0:st.pu,pc=cur>0?C[cur-1]:NaN;
   lb=lb>pl||pc<pl?lb:pl;ub=ub<pu||pc>pu?ub:pu;
   let dir;
   if(st.pa===undefined||st.pa!==st.pa)dir=1;else if(st.ps===st.pu)dir=C[cur]>ub?-1:1;else dir=C[cur]<lb?1:-1;
   const sp=dir===-1?lb:ub;st.pl=lb;st.pu=ub;st.pa=a;st.ps=sp;return [sp,dir];
  },
  rma2:(st,x,n)=>rma(st,x,n),
  pivot_point_levels:(st,type,anchor,developing)=>{
   const o=O[cur],h=H[cur],l=L[cur],c=C[cur];
   if(st.cur===undefined||anchor){if(st.cur!==undefined)st.prev=st.cur;st.cur={o,h,l,c};}else{st.cur.h=Math.max(st.cur.h,h);st.cur.l=Math.min(st.cur.l,l);st.cur.c=c;}
   const q=developing?st.cur:st.prev,out=new Array(11).fill(NaN);if(!q)return out;
   const H1=q.h,L1=q.l,C1=q.c,O1=q.o,R=H1-L1;let P;
   const set=(p,r1,s1,r2,s2,r3,s3,r4,s4,r5,s5)=>{[P,out[1],out[2],out[3],out[4],out[5],out[6],out[7],out[8],out[9],out[10]]=[p,r1,s1,r2,s2,r3,s3,r4,s4,r5,s5];out[0]=p;};
   const t=String(type);
   if(t==='Fibonacci'){P=(H1+L1+C1)/3;set(P,P+0.382*R,P-0.382*R,P+0.618*R,P-0.618*R,P+R,P-R,NaN,NaN,NaN,NaN);}
   else if(t==='Woodie'){P=(H1+L1+2*o)/4;const r3=H1+2*(P-L1),s3=L1-2*(H1-P);set(P,2*P-L1,2*P-H1,P+R,P-R,r3,s3,r3+R,s3-R,NaN,NaN);}
   else if(t==='Classic'){P=(H1+L1+C1)/3;set(P,2*P-L1,2*P-H1,P+R,P-R,P+2*R,P-2*R,P+3*R,P-3*R,NaN,NaN);}
   else if(t==='DM'){const X=C1<O1?H1+2*L1+C1:C1>O1?2*H1+L1+C1:H1+L1+2*C1;P=X/4;set(P,X/2-L1,X/2-H1,NaN,NaN,NaN,NaN,NaN,NaN,NaN,NaN);}
   else if(t==='Camarilla'){P=(H1+L1+C1)/3;const r3=C1+1.1*R/4,r4=C1+1.1*R/2;set(P,C1+1.1*R/12,C1-1.1*R/12,C1+1.1*R/6,C1-1.1*R/6,r3,C1-1.1*R/4,r4,C1-1.1*R/2,r4+1.168*(r4-r3),C1-1.1*R/2-1.168*(r4-r3));}
   else{P=(H1+L1+C1)/3;set(P,2*P-L1,2*P-H1,P+R,P-R,2*P+(H1-2*L1),2*P-(2*H1-L1),3*P+(H1-3*L1),3*P-(3*H1-L1),4*P+(H1-4*L1),4*P-(4*H1-L1));}
   return out;
  },
  fixnan:(st,x)=>{if(x===x&&x!=null)st.v=x;return st.v===undefined?NaN:st.v;},
  lagr:(st,n)=>{n=Math.floor(n);if(!(n>=0))return NaN;const b=st.b;return b&&b.length>n?b[b.length-1-n]:NaN;},   // read-only: the values were recorded by lagv when the function started
  lagv:(st,x,n)=>{n=Math.floor(n);if(!(n>=0))return NaN;const b=st.b||(st.b=[]);if(st.cb===cur&&b.length)b[b.length-1]=x;else{b.push(x);st.cb=cur;}st.m=Math.max(st.m||0,n);if(b.length>2*st.m+16)b.splice(0,b.length-st.m-1);return n===0?x:(b.length>n?b[b.length-1-n]:NaN);},
  // ---- more indicators
  cmo:(st,x,n)=>{const p=st.p;st.p=x;const ch=p===undefined?NaN:x-p,u=ta.sum(S(st,'u'),Math.max(ch,0),n),d=ta.sum(S(st,'d'),Math.max(-ch,0),n);return 100*(u-d)/(u+d);},
  cog:(st,x,n)=>{if(!push(st,x,n))return NaN;n=st.n;let num=0,den=0;for(let i=0;i<n;i++){const v=at(st,i);if(v!==v)return NaN;num+=v*(i+1);den+=v;}return -num/den;},
  tsi:(st,x,sh,lo)=>{const p=st.p;st.p=x;const m=p===undefined?NaN:x-p;const a=ema(S(st,'a'),ema(S(st,'b'),m,lo),sh),b=ema(S(st,'c'),ema(S(st,'d'),Math.abs(m),lo),sh);return b===0?0:a/b;},
  wpr:(st,n)=>{const h=extreme(S(st,'h'),H[cur],n,true),l=extreme(S(st,'l'),L[cur],n,false);return h===l?0:100*(C[cur]-h)/(h-l);},
  mode:(st,x,n)=>winStat(st,x,n,(b,n)=>{const c=new Map();let best=NaN,bn=0;for(let j=0;j<n;j++){const k=b[j],m=(c.get(k)||0)+1;c.set(k,m);if(m>bn||(m===bn&&k<best)){bn=m;best=k;}}return best;}),
  range:(st,x,n)=>extreme(S(st,'h'),x,n,true)-extreme(S(st,'l'),x,n,false),
  max:(st,x)=>{if(x===x&&(st.v===undefined||x>st.v))st.v=x;return st.v===undefined?NaN:st.v;},
  min:(st,x)=>{if(x===x&&(st.v===undefined||x<st.v))st.v=x;return st.v===undefined?NaN:st.v;},
  covariance:(st,a,b,n,biased)=>{
   const pa=push(S(st,'a'),a,n),pb=push(S(st,'b'),b,n);if(!pa||!pb)return NaN;
   const A=st.a.b,B=st.b.b,m=st.a.n,ma=mean(A,m),mb=mean(B,m);let s=0;for(let j=0;j<m;j++)s+=(A[j]-ma)*(B[j]-mb);return s/(biased===false?m-1:m);
  },
  percentile_nearest_rank:(st,x,n,p)=>winStat(st,x,n,(b,n)=>{const a=Array.from(b).slice(0,n).sort((u,v)=>u-v),k=Math.max(1,Math.ceil(p/100*n));return a[Math.min(n,k)-1];}),
  percentile_linear_interpolation:(st,x,n,p)=>winStat(st,x,n,(b,n)=>{const a=Array.from(b).slice(0,n).sort((u,v)=>u-v),r=p/100*(n-1),i=Math.floor(r),f=r-i;return i+1<n?a[i]+(a[i+1]-a[i])*f:a[i];}),
  dmi:(st,len,adxLen)=>{
   const pu=st.ph===undefined?NaN:H[cur]-st.ph,pd=st.pl===undefined?NaN:st.pl-L[cur];st.ph=H[cur];st.pl=L[cur];
   const up=pu!==pu?NaN:(pu>pd&&pu>0?pu:0),dn=pd!==pd?NaN:(pd>pu&&pd>0?pd:0),tr=rma(S(st,'t'),trv(false),len);
   let plus=100*rma(S(st,'p'),up,len)/tr,minus=100*rma(S(st,'m'),dn,len)/tr;
   if(plus!==plus)plus=st.fp===undefined?NaN:st.fp;else st.fp=plus;
   if(minus!==minus)minus=st.fm===undefined?NaN:st.fm;else st.fm=minus;
   const sum=plus+minus;
   const adx=100*rma(S(st,'a'),Math.abs(plus-minus)/(sum===0?1:sum),adxLen===undefined?len:adxLen);
   return [plus,minus,adx];
  },
  sar:(st,start,inc,mx)=>{
   start=start===undefined?0.02:start;inc=inc===undefined?0.02:inc;mx=mx===undefined?0.2:mx;
   if(st.k===undefined){st.k=0;}
   const i=cur;
   if(i===0){st.k=1;return NaN;}
   if(st.k===1){ // second bar: choose the initial trend
    st.rising=C[i]>C[i-1];st.af=start;st.ep=st.rising?H[i]:L[i];st.sar=st.rising?L[i-1]:H[i-1];st.k=2;
    return st.sar;
   }
   let s=st.sar+st.af*(st.ep-st.sar);
   if(st.rising){
    s=Math.min(s,L[i-1],i>1?L[i-2]:L[i-1]);
    if(L[i]<s){st.rising=false;s=st.ep;st.ep=L[i];st.af=start;}
    else if(H[i]>st.ep){st.ep=H[i];st.af=Math.min(st.af+inc,mx);}
   }else{
    s=Math.max(s,H[i-1],i>1?H[i-2]:H[i-1]);
    if(H[i]>s){st.rising=true;s=st.ep;st.ep=H[i];st.af=start;}
    else if(L[i]<st.ep){st.ep=L[i];st.af=Math.min(st.af+inc,mx);}
   }
   st.sar=s;return s;
  },
  kc:(st,x,n,mult,useTr)=>{const m=ema(S(st,'a'),x,n),r=ema(S(st,'b'),useTr===false?H[cur]-L[cur]:trv(true),n);return [m,m+r*mult,m-r*mult];},
  kcw:(st,x,n,mult,useTr)=>{const k=ta.kc(st,x,n,mult,useTr);return (k[1]-k[2])/k[0];},
  bbw:(st,x,n,mult)=>{const b=ta.bb(st,x,n,mult);return (b[1]-b[2])/b[0];},
  vwap:(st,src,anchor,mult)=>{
   const nd=anchor===undefined?(cur===0||cal.dayofmonth(T[cur])!==cal.dayofmonth(T[cur-1])||T[cur]-T[cur-1]>=86400000):!!anchor;
   if(st.v===undefined||nd){st.v=0;st.pv=0;st.p2=0;}
   const vol=V[cur];st.v+=vol;st.pv+=src*vol;st.p2+=src*src*vol;
   const w=st.pv/st.v;
   if(mult===undefined)return w;
   const sd=Math.sqrt(Math.max(0,st.p2/st.v-w*w));return [w,w+mult*sd,w-mult*sd];
  }
 };
 // cumulative volume-style series that depend only on the bars (computed once, read by index)
 const pre={};
 const ps=name=>{
  if(pre[name])return pre[name];
  const a=new Float64Array(N);let s=0,v=1;
  for(let i=0;i<N;i++){
   const pc=i?C[i-1]:NaN,ch=i?C[i]-pc:NaN,hl=H[i]-L[i];
   switch(name){
    case 'obv':if(i)s+=Math.sign(ch)*V[i];a[i]=s;break;
    case 'accdist':s+=hl===0?0:((C[i]-L[i])-(H[i]-C[i]))/hl*V[i];a[i]=s;break;
    case 'pvt':if(i)s+=ch/pc*V[i];a[i]=s;break;
    case 'nvi':if(i&&V[i]<V[i-1])v+=ch/pc*v;a[i]=v;break;
    case 'pvi':if(i&&V[i]>V[i-1])v+=ch/pc*v;a[i]=v;break;
    case 'wad':if(i){const th=Math.max(H[i],pc),tl=Math.min(L[i],pc);s+=ch>0?C[i]-tl:ch<0?C[i]-th:0;}a[i]=s;break;
    case 'wvad':a[i]=hl===0?0:(C[i]-O[i])/hl*V[i];break;
    case 'iii':{const x=(2*C[i]-H[i]-L[i])/(hl*V[i]);a[i]=isFinite(x)?x:0;break;}
    case 'vwap':{const nd=i===0||cal.dayofmonth(T[i])!==cal.dayofmonth(T[i-1])||T[i]-T[i-1]>=86400000;if(nd){s=0;v=0;}s+=HLC3[i]*V[i];v+=V[i];a[i]=v?s/v:HLC3[i];break;}
   }
  }
  return pre[name]=a;
 };
 // ---------- str ----------
 const str={
  tostring:(x,f)=>fmtNum(x,f),
  tonumber:s=>{const v=parseFloat(s);return isNaN(v)?NaN:v;},
  length:s=>String(s).length,contains:(s,t)=>String(s).includes(t),
  replace:(s,t,r,n)=>{s=String(s);if(!n){return s.replace(t,()=>r);}let i=-1,idx=0;while(idx<=n){i=s.indexOf(t,i+1);if(i<0)return s;idx++;if(idx===n+1)break;}return s;},
  replace_all:(s,t,r)=>String(s).split(t).join(r),
  split:(s,sep)=>String(s).split(sep),upper:s=>String(s).toUpperCase(),lower:s=>String(s).toLowerCase(),
  startswith:(s,t)=>String(s).startsWith(t),endswith:(s,t)=>String(s).endsWith(t),
  substring:(s,a,b)=>String(s).substring(a,b),trim:s=>String(s).trim(),pos:(s,t)=>String(s).indexOf(t),
  repeat:(s,n)=>String(s).repeat(n),
  match:(s,r)=>{try{const m=new RegExp(r).exec(String(s));return m?m[0]:'';}catch(e){return '';}},format_time:(t,f,z)=>fmtTime(t,f,z),
  format:(f,...a)=>String(f).replace(/\{(\d+)(?:\s*,\s*number\s*(?:,\s*([^}]*))?)?\}/g,(m,i,p)=>i<a.length?fmtNum(a[i],p&&p.trim()):m)
 };
 // ---------- array ----------
 const chk=(a,i)=>{if(!Array.isArray(a))fail(l10n("ui.2e5cde335e39"));if(i!==i||i==null)return -1;if(i<0)i+=a.length;if(!(i>=0&&i<a.length))fail(l10n("ui.e8320375df20")+i+l10n("ui.a339d0912583")+a.length);return i;};
 const mkNew=d=>(n,v)=>{n=n===undefined||n!==n||n<0?0:n;return new Array(n).fill(v===undefined?d:v);};
 const nums=a=>a.filter(x=>x===x&&x!=null);
 const array={
  nav:()=>{const a=[];a.__na=true;return a;},
  new:mkNew(NaN),new_float:mkNew(NaN),new_int:mkNew(NaN),new_bool:mkNew(false),new_string:mkNew(NaN),new_color:mkNew(NaN),new_box:mkNew(NaN),new_line:mkNew(NaN),new_label:mkNew(NaN),new_linefill:mkNew(NaN),new_table:mkNew(NaN),new_polyline:mkNew(NaN),new_chart_point:mkNew(NaN),
  from:(...a)=>a.length===1&&Array.isArray(a[0])?a[0].slice():a,
  push:(a,x)=>{a.push(x);},pop:a=>{if(!a.length)fail(l10n("ui.6a39339c373e"));return a.pop();},
  shift:a=>{if(!a.length)fail(l10n("ui.f054279de96a"));return a.shift();},unshift:(a,x)=>{a.unshift(x);},
  get:(a,i)=>{const k=chk(a,i);return k<0?NaN:a[k];},set:(a,i,x)=>{const k=chk(a,i);if(k>=0)a[k]=x;},size:a=>a.length,
  remove:(a,i)=>a.splice(chk(a,i),1)[0],clear:a=>{a.length=0;},includes:(a,x)=>a.includes(x),indexof:(a,x)=>a.indexOf(x),lastindexof:(a,x)=>a.lastIndexOf(x),
  first:a=>{if(!a.length)fail(l10n("ui.2c23eefe89fb"));return a[0];},last:a=>{if(!a.length)fail(l10n("ui.e607a3631923"));return a[a.length-1];},
  sum:a=>nums(a).reduce((p,q)=>p+q,0),avg:a=>{const n=nums(a);return n.reduce((p,q)=>p+q,0)/n.length;},
  min:a=>{const n=nums(a);return n.length?Math.min(...n):NaN;},max:a=>{const n=nums(a);return n.length?Math.max(...n):NaN;},
  median:a=>{const n=nums(a).sort((p,q)=>p-q),m=n.length;return !m?NaN:m%2?n[(m-1)/2]:(n[m/2-1]+n[m/2])/2;},
  slice:(a,i,j)=>a.slice(i,j),copy:a=>a.slice(),concat:(a,b)=>{a.push(...b);return a;},
  insert:(a,i,x)=>{if(i<0&&i>=-a.length)i+=a.length;if(i<0||i>a.length)fail(l10n("ui.5d4df82e8ddc")+i);a.splice(i,0,x);},
  join:(a,sep)=>a.map(x=>fmtNum(x)).join(sep===undefined?',':sep),
  sort:(a,order)=>{const d=order==='descending'?-1:1;a.sort((p,q)=>typeof p==='string'?(p<q?-d:p>q?d:0):d*(p-q));},
  reverse:a=>{a.reverse();},fill:(a,x,i,j)=>{a.fill(x,i,j);},
  stdev:(a,biased)=>{const n=nums(a),m=n.reduce((p,q)=>p+q,0)/n.length;return Math.sqrt(n.reduce((p,q)=>p+(q-m)*(q-m),0)/(biased===false?n.length-1:n.length));},
  variance:(a,biased)=>{const n=nums(a),m=n.reduce((p,q)=>p+q,0)/n.length;return n.reduce((p,q)=>p+(q-m)*(q-m),0)/(biased===false?n.length-1:n.length);},
  range:a=>{const n=nums(a);return n.length?Math.max(...n)-Math.min(...n):NaN;},
  abs:a=>a.map(x=>Math.abs(x)),
  standardize:a=>{const n=nums(a),m=n.reduce((p,q)=>p+q,0)/n.length,sd=Math.sqrt(n.reduce((p,q)=>p+(q-m)*(q-m),0)/n.length);return a.map(x=>(x-m)/sd);},
  percentile_nearest_rank:(a,p)=>{const n=nums(a).sort((u,v)=>u-v);if(!n.length)return NaN;return n[Math.min(n.length,Math.max(1,Math.ceil(p/100*n.length)))-1];},
  percentile_linear_interpolation:(a,p)=>{const n=nums(a).sort((u,v)=>u-v);if(!n.length)return NaN;const r=p/100*(n.length-1),i=Math.floor(r);return i+1<n.length?n[i]+(n[i+1]-n[i])*(r-i):n[i];},
  sort_indices:(a,order)=>{const d=order==='descending'?-1:1;return a.map((_,i)=>i).sort((i,j)=>d*(a[i]-a[j])||i-j);},
  binary_search:(a,x)=>{let lo=0,hi=a.length-1;while(lo<=hi){const m=(lo+hi)>>1;if(a[m]===x)return m;if(a[m]<x)lo=m+1;else hi=m-1;}return -1;},
  binary_search_leftmost:(a,x)=>{let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<x)lo=m+1;else hi=m;}return lo<a.length&&a[lo]===x?lo:lo-1;},   // found: first match; else the next smaller element to the left (-1 if none), as in TradingView
  binary_search_rightmost:(a,x)=>{let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<=x)lo=m+1;else hi=m;}return lo>0&&a[lo-1]===x?lo-1:lo;},   // found: last match; else the next larger element to the right (size if none)
  covariance:(a,b,biased)=>{const n=a.length;if(!n||n!==b.length)return NaN;const ma=a.reduce((p,q)=>p+q,0)/n,mb=b.reduce((p,q)=>p+q,0)/n;let s=0;for(let i=0;i<n;i++)s+=(a[i]-ma)*(b[i]-mb);return s/(biased===false?n-1:n);},
  mode:a=>{const c=new Map();let best=NaN,bn=0;for(const x of nums(a)){const k=(c.get(x)||0)+1;c.set(x,k);if(k>bn||(k===bn&&x<best)){bn=k;best=x;}}return best;},
  percentrank:(a,i)=>{const v=a[chk(a,i)];let c=0,n=0;for(let k=0;k<a.length;k++){if(a[k]!==a[k])continue;n++;if(a[k]<=v)c++;}return n>1?100*(c-1)/(n-1):NaN;},
  some:(a,f)=>a.some(x=>!!x),every:(a,f)=>a.every(x=>!!x)
 };
 array.min=(a,nth)=>{const n=nums(a).sort((p,q)=>p-q);return n.length?n[nth===undefined?0:nth]:NaN;};
 array.max=(a,nth)=>{const n=nums(a).sort((p,q)=>q-p);return n.length?n[nth===undefined?0:nth]:NaN;};
 // ---------- drawing objects ----------
 const cfg={box:50,line:50,label:50,linefill:50,polyline:50};
 const lists={box:{a:[],h:0,live:0},line:{a:[],h:0,live:0},label:{a:[],h:0,live:0},linefill:{a:[],h:0,live:0},polyline:{a:[],h:0,live:0}};
 const reg=(kind,o)=>{
  const l=lists[kind];l.a.push(o);l.live++;
  while(l.live>cfg[kind]){while(l.a[l.h].del)l.h++;l.a[l.h].del=true;l.live--;}
  if(l.h>4096){l.a=l.a.slice(l.h);l.h=0;}
  return o;
 };
 const del=(kind,o)=>{if(o&&!o.del){o.del=true;lists[kind].live--;}};
 const d=(x,v)=>x===undefined?v:x;
 const BLUE='#2962ff';
 const box={
  new:(l,t,r,b,bc,bw,bs,ext,xl,bg,tx,ts,tc,tha,tva,twr,tff,fo)=>reg('box',{_t:'box',fo:fo===true,left:l,top:t,right:r,bottom:b,bc:d(bc,BLUE),bw:d(bw,1),bs:d(bs,'solid'),ext:d(ext,'none'),xloc:d(xl,'index'),bg:d(bg,BLUE),text:d(tx,''),tc:d(tc,'#000000'),ts:d(ts,'normal'),tha:d(tha,'center'),tva:d(tva,'center'),del:false}),
  delete:b=>del('box',b),
  get_left:b=>b.left,get_top:b=>b.top,get_right:b=>b.right,get_bottom:b=>b.bottom,
  set_left:(b,x)=>{b.left=x;},set_top:(b,x)=>{b.top=x;},set_right:(b,x)=>{b.right=x;},set_bottom:(b,x)=>{b.bottom=x;},
  set_lefttop:(b,x,y)=>{b.left=x;b.top=y;},set_rightbottom:(b,x,y)=>{b.right=x;b.bottom=y;},
  set_border_color:(b,c)=>{b.bc=c;},set_bgcolor:(b,c)=>{b.bg=c;},set_border_width:(b,w)=>{b.bw=w;},set_border_style:(b,s)=>{b.bs=s;},
  set_text:(b,s)=>{b.text=s;},set_text_color:(b,c)=>{b.tc=c;},set_extend:(b,e)=>{b.ext=e;}
 };
 const line={
  new:(x1,y1,x2,y2,xl,ext,c,st,w,fo)=>reg('line',{_t:'line',fo:fo===true,x1,y1,x2,y2,xloc:d(xl,'index'),ext:d(ext,'none'),c:d(c,BLUE),style:d(st,'solid'),w:d(w,1),del:false}),
  delete:l=>del('line',l),
  get_x1:l=>l.x1,get_y1:l=>l.y1,get_x2:l=>l.x2,get_y2:l=>l.y2,
  get_price:(l,x)=>l.x2===l.x1?l.y1:l.y1+(l.y2-l.y1)*(x-l.x1)/(l.x2-l.x1),
  set_x1:(l,x)=>{l.x1=x;},set_y1:(l,x)=>{l.y1=x;},set_x2:(l,x)=>{l.x2=x;},set_y2:(l,x)=>{l.y2=x;},
  set_xy1:(l,x,y)=>{l.x1=x;l.y1=y;},set_xy2:(l,x,y)=>{l.x2=x;l.y2=y;},
  set_color:(l,c)=>{l.c=c;},set_width:(l,w)=>{l.w=w;},set_style:(l,s)=>{l.style=s;},set_extend:(l,e)=>{l.ext=e;},set_xloc:(l,x1,x2,xl)=>{if(xl===undefined)l.xloc=x1;else{l.x1=x1;l.x2=x2;l.xloc=xl;}}
 };
 const label={
  new:(x,y,tx,xl,yl,c,st,tc,sz,ta,tt,tff,fo)=>reg('label',{_t:'label',fo:fo===true,x,y,text:d(tx,''),xloc:d(xl,'index'),yloc:d(yl,'price'),c:d(c,BLUE),style:d(st,'label_down'),tc:d(tc,'#ffffff'),size:d(sz,'normal'),tip:typeof tt==='string'?tt:'',del:false}),
  delete:l=>del('label',l),
  get_x:l=>l.x,get_y:l=>l.y,get_text:l=>l.text,get_tooltip:l=>l.tip||'',
  set_x:(l,x)=>{l.x=x;},set_y:(l,y)=>{l.y=y;},set_xy:(l,x,y)=>{l.x=x;l.y=y;},set_text:(l,s)=>{l.text=s;},set_color:(l,c)=>{l.c=c;},
  set_textcolor:(l,c)=>{l.tc=c;},set_size:(l,s)=>{l.size=s;},set_style:(l,s)=>{l.style=s;},set_xloc:(l,x,xl)=>{if(xl===undefined)l.xloc=x;else{l.x=x;l.xloc=xl;}},set_yloc:(l,y)=>{l.yloc=y;},set_tooltip:(l,s)=>{l.tip=typeof s==='string'?s:'';}
 };
 // setters that only change text layout (not drawn by the overlay) and copy()
 for(const k of ['set_text_wrap','set_text_font_family','set_text_formatting'])box[k]=()=>{};
 box.set_text_halign=(b,v)=>{b.tha=v;};box.set_text_valign=(b,v)=>{b.tva=v;};box.set_text_size=(b,v)=>{b.ts=v;};
 box.set_top_left_point=(b,p)=>{b.left=p.index;b.top=p.price;};box.set_bottom_right_point=(b,p)=>{b.right=p.index;b.bottom=p.price;};
 box.get_text=b=>b.text;box.copy=b=>reg('box',{...b,del:false});
 line.set_first_point=(l,p)=>{l.x1=p.index;l.y1=p.price;};line.set_second_point=(l,p)=>{l.x2=p.index;l.y2=p.price;};line.copy=l=>reg('line',{...l,del:false});
 for(const k of ['set_text_halign','set_text_valign','set_textalign','set_text_font_family','set_text_formatting'])label[k]=()=>{};
 label.set_point=(l,p)=>{l.x=p.index;l.y=p.price;};label.set_text_color=label.set_textcolor;label.copy=l=>reg('label',{...l,del:false});
 // constructors that take chart.point arguments: box.new(top_left, bottom_right, ...), line.new(first, second, ...), label.new(point, text, ...)
 {
  const isP=o=>o&&typeof o==='object'&&o._t==='point',px=(p,xl)=>xl==='time'?p.time:p.index,bn=box.new,ln=line.new,lb=label.new;
  const fx=(p,xl)=>{const t=xl==='time'||(!Number.isFinite(p.index)&&Number.isFinite(p.time));return {x:t?p.time:p.index,xl:t?'time':(xl||'index')};};
  box.new=(...a)=>{
   if(isP(a[0])){const f=fx(a[0],a[6]),r=a.slice(2);r[4]=f.xl;return bn(f.x,a[0].price,fx(a[1],f.xl).x,a[1].price,...r);}
   if(isP(a[18])&&isP(a[19])){const f=fx(a[18],a[8]),r=a.slice(4,18);r[4]=f.xl;return bn(f.x,a[18].price,fx(a[19],f.xl).x,a[19].price,...r);}
   return bn(...a);
  };
  line.new=(...a)=>{
   if(isP(a[0])){const f=fx(a[0],a[2]),r=a.slice(2);r[0]=f.xl;return ln(f.x,a[0].price,fx(a[1],f.xl).x,a[1].price,...r);}
   if(isP(a[10])&&isP(a[11])){const f=fx(a[10],a[4]),r=a.slice(4,10);r[0]=f.xl;return ln(f.x,a[10].price,fx(a[11],f.xl).x,a[11].price,...r);}
   return ln(...a);
  };
  label.new=(...a)=>{
   if(isP(a[0])){const f=fx(a[0],a[2]),r=a.slice(1);r[1]=f.xl;return lb(f.x,a[0].price,...r);}
   if(isP(a[13])){const f=fx(a[13],a[3]),r=a.slice(2,13);r[1]=f.xl;return lb(f.x,a[13].price,...r);}
   return lb(...a);
  };
 }
 // box.new / line.new / label.new: the layout of the arguments depends on whether the first one is a chart.point, decided here at run time
 {
  const isP2=o=>o&&typeof o==='object'&&o._t==='point';
  const XY={label:['x','y','text','xloc','yloc','color','style','textcolor','size','textalign','tooltip','text_font_family','force_overlay','point'],line:['x1','y1','x2','y2','xloc','extend','color','style','width','force_overlay','first_point','second_point'],
   box:['left','top','right','bottom','border_color','border_width','border_style','extend','xloc','bgcolor','text','text_size','text_color','text_halign','text_valign','text_wrap','text_font_family','force_overlay','top_left','bottom_right']};
  const PT={label:['point','text','xloc','yloc','color','style','textcolor','size','textalign','tooltip','text_font_family','force_overlay'],line:['first_point','second_point','xloc','extend','color','style','width','force_overlay'],
   box:['top_left','bottom_right','border_color','border_width','border_style','extend','xloc','bgcolor','text','text_size','text_color','text_halign','text_valign','text_wrap','text_font_family','force_overlay']};
  var newx=(kind,pos,named)=>{
   const first=pos.length?pos[0]:(named.point||named.first_point||named.top_left),usePt=isP2(first),names=(usePt?PT:XY)[kind],a=new Array(names.length).fill(undefined);
   pos.forEach((v,i)=>{if(i<a.length)a[i]=v;});
   for(const k in named){let i=names.indexOf(k);if(i<0&&usePt)i=names.indexOf(k==='point'?'point':k);if(i>=0)a[i]=named[k];}
   return (kind==='label'?label:kind==='line'?line:box).new(...a);
  };
 }
 // linefill: drawn as a box spanning the two lines (exact for horizontal lines, an approximation otherwise)
 const linefill={
  // a pair of lines carries ONE fill: a new linefill between the same two lines replaces the older one (a script that calls linefill.new on every bar must not stack 50 translucent layers into a solid block)
  new:(l1,l2,c)=>{if(l1&&l2){const a=lists.linefill.a;for(let i=a.length-1;i>=0&&i>=a.length-8;i--){const f=a[i];if(f&&!f.del&&f.l1===l1&&f.l2===l2){del('linefill',f);break;}}}return reg('linefill',{_t:'linefill',l1,l2,c:d(c,BLUE),del:false});},
  delete:f=>del('linefill',f),
  get_line1:f=>f.l1,get_line2:f=>f.l2,set_color:(f,c)=>{f.c=c;}
 };
 // a setter/getter called on na (an object that was never created) does nothing / returns na, like TradingView
 const safe=o=>{for(const k of Object.keys(o))if(k!=='new'){const f=o[k];o[k]=(h,...r)=>(h&&typeof h==='object')?f(h,...r):(k.startsWith('get_')?NaN:undefined);}};
 // ---------- map ----------
 const MAPMAX=50000;
 const mapOf=o=>{if(!o||o._t!=='map')fail(l10n("ui.4e0ae1e6ad23"));return o.m;};
 const map={
  new:()=>({_t:'map',m:new Map()}),
  put:(o,k,v)=>{const m=mapOf(o),p=m.has(k)?m.get(k):NaN;if(!m.has(k)&&m.size>=MAPMAX)fail(l10n("ui.49ab1d292165")+MAPMAX+l10n("ui.3762e6996d9f"));m.set(k,v);return p;},
  get:(o,k)=>{const m=mapOf(o);return m.has(k)?m.get(k):NaN;},
  contains:(o,k)=>mapOf(o).has(k),
  remove:(o,k)=>{const m=mapOf(o),p=m.has(k)?m.get(k):NaN;m.delete(k);return p;},
  clear:o=>{mapOf(o).clear();},size:o=>mapOf(o).size,
  keys:o=>[...mapOf(o).keys()],values:o=>[...mapOf(o).values()],
  copy:o=>({_t:'map',m:new Map(mapOf(o))}),put_all:(o,p)=>{const m=mapOf(o);for(const [k,v] of mapOf(p))m.set(k,v);}
 };
 // ---------- matrix ----------
 const MATMAX=100000;
 const mkMat=(r,c,v)=>{if(!(r>=0&&c>=0)||r*c>MATMAX)fail(l10n("ui.d986f9cde3b1")+MATMAX+l10n("ui.bdde0aedb81a")+r+'x'+c);return {_t:'matrix',r,c,d:Array.from({length:r},()=>new Array(c).fill(v))};};
 const mOf=m=>{if(!m||m._t!=='matrix')fail(l10n("ui.39a859ce231b"));return m;};
 const mIdx=(m,r,c)=>{mOf(m);if(!(r>=0&&r<m.r&&c>=0&&c<m.c))fail(l10n("ui.b644e3d66c72")+r+', '+c+l10n("ui.fedbfd83d5e5")+m.r+'x'+m.c);};
 const mAll=m=>{const a=[];for(const row of mOf(m).d)for(const x of row)a.push(x);return a;};
 const mFrom=rows=>({_t:'matrix',r:rows.length,c:rows.length?rows[0].length:0,d:rows});
 const mSq=m=>{if(mOf(m).r!==m.c)fail(l10n("ui.a49855139e6a")+m.r+'x'+m.c+')');};
 const mDet=a=>{ // Gaussian elimination with partial pivoting
  const n=a.length,x=a.map(r=>r.slice());let det=1;
  for(let i=0;i<n;i++){
   let p=i;for(let k=i+1;k<n;k++)if(Math.abs(x[k][i])>Math.abs(x[p][i]))p=k;
   if(x[p][i]===0)return 0;
   if(p!==i){[x[p],x[i]]=[x[i],x[p]];det=-det;}
   det*=x[i][i];
   for(let k=i+1;k<n;k++){const f=x[k][i]/x[i][i];for(let j=i;j<n;j++)x[k][j]-=f*x[i][j];}
  }
  return det;
 };
 const mInv=a=>{
  const n=a.length,x=a.map((r,i)=>r.concat(Array.from({length:n},(_,j)=>i===j?1:0)));
  for(let i=0;i<n;i++){
   let p=i;for(let k=i+1;k<n;k++)if(Math.abs(x[k][i])>Math.abs(x[p][i]))p=k;
   if(Math.abs(x[p][i])<1e-14)return null;
   [x[p],x[i]]=[x[i],x[p]];
   const d0=x[i][i];for(let j=0;j<2*n;j++)x[i][j]/=d0;
   for(let k=0;k<n;k++)if(k!==i){const f=x[k][i];if(f!==0)for(let j=0;j<2*n;j++)x[k][j]-=f*x[i][j];}
  }
  return x.map(r=>r.slice(n));
 };
 const mMul=(a,b)=>{const r=a.length,k=b.length,c=k?b[0].length:0,o=Array.from({length:r},()=>new Array(c).fill(0));for(let i=0;i<r;i++)for(let j=0;j<c;j++){let s=0;for(let t=0;t<k;t++)s+=a[i][t]*b[t][j];o[i][j]=s;}return o;};
 const mZip=(m,x,f)=>{mOf(m);if(typeof x==='number')return mFrom(m.d.map(r=>r.map(v=>f(v,x))));mOf(x);if(x.r!==m.r||x.c!==m.c)fail(l10n("ui.2566f90ad43a")+m.r+'x'+m.c+' vs '+x.r+'x'+x.c+')');return mFrom(m.d.map((r,i)=>r.map((v,j)=>f(v,x.d[i][j]))));};
 const matrix={
  new:(r,c,v)=>mkMat(Math.floor(r===undefined?0:r),Math.floor(c===undefined?0:c),v===undefined?NaN:v),
  rows:m=>mOf(m).r,columns:m=>mOf(m).c,elements_count:m=>mOf(m).r*m.c,
  get:(m,r,c)=>{mIdx(m,r,c);return m.d[r][c];},set:(m,r,c,v)=>{mIdx(m,r,c);m.d[r][c]=v;},
  fill:(m,v,fr,tr,fc,tc)=>{mOf(m);fr=fr===undefined?0:fr;tr=tr===undefined?m.r:tr;fc=fc===undefined?0:fc;tc=tc===undefined?m.c:tc;for(let i=fr;i<tr;i++)for(let j=fc;j<tc;j++)m.d[i][j]=v;},
  copy:m=>mFrom(mOf(m).d.map(r=>r.slice())),
  row:(m,r)=>{mIdx(m,r,0);return m.d[r].slice();},col:(m,c)=>{mIdx(m,0,c);return m.d.map(r=>r[c]);},
  add_row:(m,r,a)=>{mOf(m);r=r===undefined?m.r:r;if(r<0||r>m.r)fail(l10n("ui.a8018cea9e48")+r);if(!m.r&&!m.c&&Array.isArray(a))m.c=a.length;const row=Array.isArray(a)?a.slice():new Array(m.c).fill(NaN);if(row.length!==m.c)fail(l10n("ui.03337dea5386")+row.length+l10n("ui.9db423f59c73")+m.c+l10n("ui.505d1f864415"));m.d.splice(r,0,row);m.r++;},
  add_col:(m,c,a)=>{mOf(m);c=c===undefined?m.c:c;if(c<0||c>m.c)fail(l10n("ui.4b47a6a871df")+c);if(!m.r&&!m.c&&Array.isArray(a)){for(let i=0;i<a.length;i++)m.d.push([]);m.r=a.length;}if(Array.isArray(a)&&a.length!==m.r)fail(l10n("ui.37782bb03957")+a.length+l10n("ui.e1005c123f18")+m.r+l10n("ui.505d1f864415"));for(let i=0;i<m.r;i++)m.d[i].splice(c,0,Array.isArray(a)?a[i]:NaN);m.c++;},
  remove_row:(m,r)=>{mOf(m);r=r===undefined?m.r-1:r;mIdx(m,r,0);const x=m.d.splice(r,1)[0];m.r--;return x;},
  remove_col:(m,c)=>{mOf(m);c=c===undefined?m.c-1:c;mIdx(m,0,c);const x=m.d.map(r=>r.splice(c,1)[0]);m.c--;return x;},
  swap_rows:(m,a,b)=>{mIdx(m,a,0);mIdx(m,b,0);[m.d[a],m.d[b]]=[m.d[b],m.d[a]];},
  swap_columns:(m,a,b)=>{mIdx(m,0,a);mIdx(m,0,b);for(const r of m.d)[r[a],r[b]]=[r[b],r[a]];},
  reverse:m=>{mOf(m).d.reverse();for(const r of m.d)r.reverse();},
  sort:(m,c,order)=>{c=c===undefined?0:c;mIdx(m,0,c);const s=order==='descending'?-1:1;m.d.sort((p,q)=>s*(p[c]-q[c]));},
  submatrix:(m,fr,tr,fc,tc)=>{mOf(m);fr=fr===undefined?0:fr;tr=tr===undefined?m.r:tr;fc=fc===undefined?0:fc;tc=tc===undefined?m.c:tc;return mFrom(m.d.slice(fr,tr).map(r=>r.slice(fc,tc)));},
  concat:(m,x)=>{mOf(m);mOf(x);if(m.c!==x.c)fail(l10n("ui.a9266ed55434"));for(const r of x.d)m.d.push(r.slice());m.r+=x.r;return m;},
  sum:(m,x)=>mZip(m,x,(a,b)=>a+b),diff:(m,x)=>mZip(m,x,(a,b)=>a-b),
  mult:(m,x)=>{mOf(m);if(typeof x==='number')return mFrom(m.d.map(r=>r.map(v=>v*x)));
   if(Array.isArray(x)){if(m.c!==x.length)fail(l10n("ui.3076a68589c7")+m.c+' vs '+x.length+')');return m.d.map(r=>r.reduce((s,v,j)=>s+v*x[j],0));}
   mOf(x);if(m.c!==x.r)fail(l10n("ui.4cba983ee157")+m.r+'x'+m.c+' · '+x.r+'x'+x.c+')');return mFrom(mMul(m.d,x.d));},
  transpose:m=>{mOf(m);return mFrom(Array.from({length:m.c},(_,j)=>m.d.map(r=>r[j])));},
  det:m=>{mSq(m);return mDet(m.d);},
  inv:m=>{mSq(m);const r=mInv(m.d);return r?mFrom(r):mkMat(m.r,m.c,NaN);},
  pinv:m=>{mOf(m);const t=matrix.transpose(m);if(m.r>=m.c){const r=mInv(mMul(t.d,m.d));return r?mFrom(mMul(r,t.d)):mkMat(m.c,m.r,NaN);}const r=mInv(mMul(m.d,t.d));return r?mFrom(mMul(t.d,r)):mkMat(m.c,m.r,NaN);},
  pow:(m,n)=>{mSq(m);n=Math.floor(n);let base=m.d,res=Array.from({length:m.r},(_,i)=>Array.from({length:m.r},(_,j)=>i===j?1:0));if(n<0){base=mInv(base);n=-n;if(!base)return mkMat(m.r,m.c,NaN);}while(n>0){if(n&1)res=mMul(res,base);base=mMul(base,base);n>>=1;}return mFrom(res);},
  trace:m=>{mSq(m);let s=0;for(let i=0;i<m.r;i++)s+=m.d[i][i];return s;},
  rank:m=>{const x=mOf(m).d.map(r=>r.slice());let rk=0;for(let c=0;c<m.c&&rk<m.r;c++){let p=rk;for(let k=rk+1;k<m.r;k++)if(Math.abs(x[k][c])>Math.abs(x[p][c]))p=k;if(Math.abs(x[p][c])<1e-12)continue;[x[p],x[rk]]=[x[rk],x[p]];for(let k=rk+1;k<m.r;k++){const f=x[k][c]/x[rk][c];for(let j=c;j<m.c;j++)x[k][j]-=f*x[rk][j];}rk++;}return rk;},
  avg:m=>{const a=nums(mAll(m));return a.reduce((p,q)=>p+q,0)/a.length;},
  max:m=>{const a=nums(mAll(m));return a.length?Math.max(...a):NaN;},min:m=>{const a=nums(mAll(m));return a.length?Math.min(...a):NaN;},
  median:m=>array.median(mAll(m)),
  mode:m=>{const c=new Map();let best=NaN,bn=0;for(const x of mAll(m)){const n=(c.get(x)||0)+1;c.set(x,n);if(n>bn||(n===bn&&x<best)){bn=n;best=x;}}return best;},
  is_square:m=>mOf(m).r===m.c,is_zero:m=>mAll(m).every(x=>x===0),
  is_identity:m=>mOf(m).r===m.c&&m.d.every((r,i)=>r.every((x,j)=>x===(i===j?1:0))),
  is_symmetric:m=>mOf(m).r===m.c&&m.d.every((r,i)=>r.every((x,j)=>x===m.d[j][i])),
  is_diagonal:m=>m.d.every((r,i)=>r.every((x,j)=>i===j||x===0)),
  is_triangular:m=>m.d.every((r,i)=>r.every((x,j)=>i<=j||x===0))||m.d.every((r,i)=>r.every((x,j)=>i>=j||x===0)),
  kron:(a,b)=>{mOf(a);mOf(b);const o=mkMat(a.r*b.r,a.c*b.c,0);for(let i=0;i<a.r;i++)for(let j=0;j<a.c;j++)for(let k=0;k<b.r;k++)for(let l=0;l<b.c;l++)o.d[i*b.r+k][j*b.c+l]=a.d[i][j]*b.d[k][l];return o;}
 };
 // ---------- table ----------
 const tables=[];
 const tOf=t=>{if(!t||t._t!=='table')fail(l10n("ui.6604db86dfad"));return t;};
 const cellOf=(t,c,r)=>{tOf(t);if(c!==c||r!==r||c==null||r==null)return {};if(!(c>=0&&c<t.cols&&r>=0&&r<t.rows))fail(l10n("ui.b4683c3ffe9b")+c+l10n("ui.8ee44c2c0658")+r+l10n("ui.5baaf19b7178")+t.cols+'x'+t.rows+')');const k=c+','+r;let x=t.cells.get(k);if(!x){x={col:c,row:r,text:'',w:0,h:0,tc:'#d1d4dc',ha:'center',va:'center',sz:'normal',bg:NaN,cs:1,rs:1,hide:false};t.cells.set(k,x);}return x;};
 const table={
  new:(pos,cols,rows,bg,fc,fw,bc,bw)=>{
   cols=Math.floor(cols);rows=Math.floor(rows);if(!(cols>0&&rows>0&&cols*rows<=10000))fail(l10n("ui.20600018453c")+cols+'x'+rows);
   const t={_t:'table',pos:d(pos,'top_right'),cols,rows,bg:d(bg,NaN),fc:d(fc,NaN),fw:d(fw,0),bc:d(bc,NaN),bw:d(bw,0),cells:new Map(),del:false};
   tables.push(t);if(tables.length>200){tables.splice(0,tables.length-200);}return t;},
  cell:(t,c,r,tx,w,h,tc,ha,va,sz,bg)=>{const x=cellOf(t,c,r);if(tx!==undefined)x.text=isna(tx)?'':String(tx);if(w!==undefined)x.w=w;if(h!==undefined)x.h=h;if(tc!==undefined)x.tc=tc;if(ha!==undefined)x.ha=ha;if(va!==undefined)x.va=va;if(sz!==undefined)x.sz=sz;if(bg!==undefined)x.bg=bg;},
  delete:t=>{if(t&&t._t==='table')t.del=true;},
  clear:(t,sc,sr,ec,er)=>{tOf(t);sc=sc===undefined?0:sc;sr=sr===undefined?0:sr;ec=ec===undefined?t.cols-1:ec;er=er===undefined?t.rows-1:er;for(let c=sc;c<=ec;c++)for(let r=sr;r<=er;r++)t.cells.delete(c+','+r);},
  merge_cells:(t,sc,sr,ec,er)=>{const x=cellOf(t,sc,sr);cellOf(t,ec,er);x.cs=ec-sc+1;x.rs=er-sr+1;for(let c=sc;c<=ec;c++)for(let r=sr;r<=er;r++)if(c!==sc||r!==sr)cellOf(t,c,r).hide=true;},
  set_position:(t,p)=>{tOf(t).pos=p;},set_bgcolor:(t,c)=>{tOf(t).bg=c;},set_frame_color:(t,c)=>{tOf(t).fc=c;},set_frame_width:(t,w)=>{tOf(t).fw=w;},
  set_border_color:(t,c)=>{tOf(t).bc=c;},set_border_width:(t,w)=>{tOf(t).bw=w;},
  cell_set_text:(t,c,r,v)=>{cellOf(t,c,r).text=isna(v)?'':String(v);},cell_set_bgcolor:(t,c,r,v)=>{cellOf(t,c,r).bg=v;},
  cell_set_text_color:(t,c,r,v)=>{cellOf(t,c,r).tc=v;},cell_set_text_size:(t,c,r,v)=>{cellOf(t,c,r).sz=v;},
  cell_set_text_halign:(t,c,r,v)=>{cellOf(t,c,r).ha=v;},cell_set_text_valign:(t,c,r,v)=>{cellOf(t,c,r).va=v;},
  cell_set_width:(t,c,r,v)=>{cellOf(t,c,r).w=v;},cell_set_height:(t,c,r,v)=>{cellOf(t,c,r).h=v;},
  cell_set_tooltip:()=>{},cell_set_text_font_family:()=>{},cell_set_text_formatting:()=>{}
 };
 // ---------- ticker ----------
 const ticker={new:(p,t)=>(p?p+':':'')+t,modify:t=>t,standard:t=>t,inherit:(f,s)=>s,heikinashi:t=>'@HA:'+t,renko:t=>t,kagi:t=>t,linebreak:t=>t,pointfigure:t=>t};
 // ---------- chart.point / polyline / log ----------
 const point={
  from_index:(i,p)=>({_t:'point',index:i,time:NaN,price:p}),from_time:(t,p)=>({_t:'point',index:NaN,time:t,price:p}),
  new:(t,i,p)=>({_t:'point',index:d(i,NaN),time:d(t,NaN),price:p}),copy:p=>({...p}),now:()=>({_t:'point',index:cur,time:T[cur],price:C[cur]})
 };
 const log={info:()=>{},warning:()=>{},error:()=>{}};
 const allOf=k=>k==='table'?tables.filter(t=>!t.del):(lists[k]?lists[k].a.filter(x=>!x.del):[]);
 const tickerPart=s=>{s=String(s);const i=s.lastIndexOf(':');return i>=0?s.slice(i+1):s;};
 // runtime.error(): TradingView stops the script. Here the stop is a marked Error (pineStop) that the generated main loop turns into
 // a 'warn' notice + an empty result (halt() below) instead of an engine error; real bugs keep throwing ordinary errors.
 const runtime={error:m=>{const e=new Error(String(m));e.pineStop=true;throw e;}};
 // ---------- user-defined types, methods, enums ----------
 const fld=(o,k)=>{if(o===null||typeof o!=='object')return NaN;return k in o?o[k]:NaN;};
 const setf=(o,k,v)=>{if(o===null||typeof o!=='object')return v;o[k]=v;return v;};
 const copyObj=o=>{if(o===null||typeof o!=='object')fail(l10n("ui.c19f27852040"));return {...o};};
 const methods={};
 const typeKey=o=>Array.isArray(o)?'array':typeof o==='string'?(methods[o.split('.')[0]]?o.split('.')[0]:'string'):typeof o==='number'?'float':typeof o==='boolean'?'bool':o&&o._t;
 const defMethod=(t,n,f,elem,min=0,max=Infinity)=>{const m=methods[t]||(methods[t]={});(m[n]||(m[n]=[])).push({f,elem:elem||'',min,max});};
 const pickMethod=(uk,name,o,args)=>{
  const e=uk&&methods[uk]&&methods[uk][name];if(!e)return null;
  const el=Array.isArray(o)?(o.__pineElementType||(o.length?typeKey(o[0]):args.length?typeKey(args[0]):'')):'';
  const fit=e.filter(x=>args.length>=x.min&&args.length<=x.max&&(!x.elem||!el||x.elem===el));
  return fit.find(x=>x.elem===el)?.f||fit[0]?.f||null;
 };
 // plotcandle / plotbar series
 const candles=[];
 // a setter/getter called on na (an object that was never created) does nothing / returns na, like TradingView
 safe(box);safe(line);safe(label);safe(linefill);safe(table);
 const polyline={
  new:(pts,curved,closed,xloc,lc,fc,ls,lw,fo)=>reg('polyline',{_t:'polyline',pts:Array.isArray(pts)?pts:[],curved:curved===true,closed:closed===true,xloc:d(xloc,'index'),c:d(lc,BLUE),f:d(fc,NaN),style:d(ls,'solid'),w:d(lw,1),fo:fo===true,del:false}),
  delete:p=>del('polyline',p)
 };
 safe(polyline);
 const TYPES={array,box,line,label,linefill,map,matrix,table,point,polyline,string:str};
 // A user method that calls the same method on its own receiver (library: method clear(array<X> this) => ... this.clear()) means the
 // built-in one, like TradingView; without this guard it recursed until the stack overflowed.
 const activeUser=[];
 const callUser=(um,st,o,a)=>{activeUser.push({f:um,o});try{return um(st,o,...a);}finally{activeUser.pop();}};
 const selfCall=(um,o)=>activeUser.some(x=>x.f===um&&x.o===o);
 const builtinOf=(o,name)=>{const t=Array.isArray(o)?'array':typeof o==='string'?'string':o&&o._t;return TYPES[t]&&TYPES[t][name]||null;};
 const mc=(name,o,...a)=>{
  const uk=typeKey(o),um=pickMethod(uk,name,o,a);
  if(um&&!(selfCall(um,o)&&builtinOf(o,name)))return callUser(um,{},o,a);
  if(isna(o)&&!(methods.float&&methods.float[name])){if(name==='delete'||name==='clear'||name.startsWith('set_'))return;if(name.startsWith('get_')||name==='first'||name==='last'||name==='get')return NaN;if(name==='size'||name==='rows'||name==='columns')return 0;if(name==='includes'||name==='contains')return false;return NaN;}   // any other method on na (array|string|object that was never created, e.g. request.security without data) yields na instead of stopping the script
  const t=Array.isArray(o)?'array':typeof o==='string'?'string':o&&o._t;
  const f=TYPES[t]&&TYPES[t][name];
  if(!f)fail("'"+name+l10n("ui.258a57728302")+(t||typeof o)+")");
  return f(o,...a);
 };
 const mc2=(name,st,o,...a)=>{const uk=typeKey(o),um=pickMethod(uk,name,o,a);if(um){if(selfCall(um,o)){const b=builtinOf(o,name);if(b)return b(o,...a);}return callUser(um,st,o,a);}return mc(name,o,...a);};
 const timeCloseFn=(tfv,session,tz)=>{const t=timeFn(tfv,session,tz);return t!==t?NaN:t+(tfv==null||tfv===''?tf.seconds:tfSec(tfv))*1000;};
 const timeFn=(tfv,session,tz,bb)=>{
  if(bb&&bb===bb){bb=Math.trunc(bb);const step=tf.seconds*1000;if(bb<0)return T[cur]+(-bb)*step;const j=cur-bb;return j>=0?T[j]:NaN;}
  const t=T[cur];if(session&&!inSession(t,session,tz))return NaN;return tfv==null||tfv===''||isna(tfv)?t:bucketStart(t,tfv,tz);
 };
 const tfChange=(st,tfv)=>{const k=bucketStart(T[cur],tfv,null),r=st.k!==undefined&&k!==st.k;st.k=k;return r;};
 const tfFromSec=n=>{n=Math.round(n);return n<60?n+'S':n%2592000===0?n/2592000+'M':n%604800===0?n/604800+'W':n%86400===0?(n===86400?'D':n/86400+'D'):String(Math.round(n/60));};
 // ---------- request.security (the other series is computed by a sub-runtime over bars the host supplies) ----------
 const tfSec=s=>{
  s=String(s==null?'':s).trim();if(!s)return tf.seconds;
  const m=/^(\d*)([SsDdWwMm]?)$/.exec(s);if(!m)return NaN;
  const n=m[1]===''?1:+m[1],u=m[2].toUpperCase();
  return u==='S'?n:u==='D'?n*86400:u==='W'?n*604800:u==='M'?n*2592000:n*60;
 };
 const toHA=data=>{const n=data.close.length,o=[],h=[],l=[],c=[];for(let i=0;i<n;i++){const O=+data.open[i],Hh=+data.high[i],Ll=+data.low[i],Cc=+data.close[i],hc=(O+Hh+Ll+Cc)/4,ho=i?(o[i-1]+c[i-1])/2:(O+Cc)/2;o.push(ho);c.push(hc);h.push(Math.max(Hh,ho,hc));l.push(Math.min(Ll,ho,hc));}return {time:data.time,open:o,high:h,low:l,close:c,volume:data.volume};};
 const extMissing=[];
 const security=(st,symbol,tfv,mk,gaps,look,lower,arity)=>{
  let S=st.s;
  if(S&&(st.rs!==symbol||st.rt!==tfv)){ // dynamic request (v6): the symbol / timeframe is a series string that changed -> one state per (symbol, timeframe)
   const k=String(symbol)+'|'+String(tfv);S=st.m[k];st.s=S;st.rs=symbol;st.rt=tfv;
  }
  if(!S){
   const k=String(symbol)+'|'+String(tfv);st.m=st.m||{};st.rs=symbol;st.rt=tfv;
   S=st.s=st.m[k]={};const sd=env.security||{};
   let ha=false;if(typeof symbol==='string'&&symbol.startsWith('@HA:')){ha=true;symbol=symbol.slice(4);}
   const own=symbol===undefined||symbol===''||isna(symbol)||symbol===sym.tickerid||symbol===sym.ticker;
   S.tfs=tfSec(tfv);S.tf=String(tfv==null||isna(tfv)?'':tfv);S.sym=own?'':String(symbol);
   if(!(S.tfs>0))fail(l10n("ui.c9313c74aa29")+tfv+"'");
   let data=null;
   if(own&&S.tfs===tf.seconds)data=bars;
   else{
    data=sd.data&&sd.data[(S.sym||sym.tickerid)+'|'+S.tf];
    if(!data){if(sd.need)sd.need.push({symbol:S.sym||sym.tickerid,tf:S.tf,own});S.none=true;}
    else if(!own&&!(data.close&&data.close.length)&&!extMissing.includes(S.sym)){ // the host has no history of that symbol: every value is na, say so instead of drawing a silent flat line
     extMissing.push(S.sym);if(out.notice)out.notice(l10n("ui.ae1d0d99ec19")+S.sym,'warn');
    }
   }
   if(data&&ha&&data.close&&data.close.length)data=toHA(data);
   if(data){
    const rt=createRuntime({bars:data,out:{},symbol:S.sym||env.symbol,mintick:env.mintick,chart:env.chart}),f=mk(rt),M=rt.N;
    S.vals=new Array(M);for(let j=0;j<M;j++)S.vals[j]=f(j);
    const tp=S.vals.find(Array.isArray);S.tup=tp?tp.length:0;
    S.t=rt.T;S.M=M;S.j=-1;S.last=-2;
    if(lower){S.groups=Array.from({length:N},()=>[]);let i=0;for(let j=0;j<M;j++){const t=S.t[j];while(i+1<N&&T[i+1]<=t)i++;const span=i+1<N?T[i+1]-T[i]:tf.seconds*1000;if(t>=T[i]&&t<T[i]+span)S.groups[i].push(S.vals[j]);}}
   }
  }
  const tupN=S.tup||arity||0;
  if(lower){ // arrays of the intrabar values (a tuple expression gives one array per value)
   if(S.none)return tupN?Array.from({length:tupN},()=>[]):[];
   const g=S.groups[cur];return tupN?Array.from({length:tupN},(_,k)=>g.map(v=>Array.isArray(v)?v[k]:NaN)):g.slice();
  }
  if(S.none)return tupN?new Array(tupN).fill(NaN):NaN;
  const miss=tupN?new Array(tupN).fill(NaN):NaN;
  const t=T[cur],M=S.M;
  let j=S.j;while(j+1<M&&S.t[j+1]<=t)j++;S.j=j;
  if(j<0)return miss;
  let use=j;
  if(!look){ // completed higher-timeframe bars only (the unfinished one only on the very last chart bar)
   // (the bar is complete once the NEXT chart bar starts at or after its end: a daily chart's Friday bar closes a weekly bar and the Monday after it starts the next one,
   //  so "end of this chart bar = start + one day" would call the same-timeframe request of every Friday - and the weekly request of every Friday - unfinished)
   const end=j+1<M?S.t[j+1]:S.t[j]+S.tfs*1000,cend=cur+1<N?T[cur+1]:t+tf.seconds*1000;
   if(end>cend&&cur<N-1)use=j-1;
  }
  if(use<0)return miss;
  if(gaps){if(S.last===use)return miss;S.last=use;}
  return S.vals[use];
 };
 // ta.requestUpAndDownVolume (TradingView/ta library): up / down / delta volume of each chart bar from a lower timeframe's bars.
 // Without lower-timeframe data (the host cannot find it) the volume is split by where the bar closed inside its range.
 const updown=(st,tfv)=>{
  let S=st.u;
  if(!S){
   S=st.u={};const sd=env.security||{},tfs=tfSec(tfv);S.tf=String(tfv==null||isna(tfv)?'':tfv);
   S.est=!(tfs>0&&tfs<tf.seconds);
   if(!S.est){
    const data=sd.data&&sd.data[sym.tickerid+'|'+S.tf];
    if(!data){if(sd.need)sd.need.push({symbol:sym.tickerid,tf:S.tf,own:true});S.none=true;}
    else if(!(data.close&&data.close.length))S.est=true;
    else{
     S.up=new Float64Array(N);S.dn=new Float64Array(N);let i=0;const M=data.close.length,span=tf.seconds*1000;
     for(let j=0;j<M;j++){
      const t=+data.time[j]*1000;while(i+1<N&&T[i+1]<=t)i++;
      if(t<T[0]||t>=T[i]+span)continue;
      const v=+data.volume[j]||0,o=+data.open[j],c=+data.close[j];
      if(c>o)S.up[i]+=v;else if(c<o)S.dn[i]+=v;else{S.up[i]+=v/2;S.dn[i]+=v/2;}
     }
    }
   }
  }
  if(S.none)return [NaN,NaN,NaN];
  if(S.est){const r=H[cur]-L[cur],up=r>0?V[cur]*(C[cur]-L[cur])/r:V[cur]/2,dn=V[cur]-up;return [up,dn,up-dn];}
  return [S.up[cur],S.dn[cur],S.up[cur]-S.dn[cur]];
 };
 const request={
  security,updown,
  security_lower_tf:(st,symbol,tfv,mk,arity)=>security(st,symbol,tfv,mk,false,false,true,arity),
  currency_rate:()=>1,
  dividends:()=>NaN,earnings:()=>NaN,splits:()=>NaN,financial:()=>NaN,economic:()=>NaN,quandl:()=>NaN,seed:()=>NaN
 };
 // ---------- strategy (broker emulator: orders placed on a bar fill from the next bar on, like TradingView) ----------
 let SG=null;
 const sdef=(o,k,v)=>o&&o[k]!==undefined&&o[k]!==null&&o[k]===o[k]?o[k]:v;
 const needSG=()=>{if(!SG)fail(l10n("ui.2850b71b6e4c"));return SG;};
 const stratInit=o=>{
  if(SG)return 0;o=o||{};
  const cap=+sdef(o,'initial_capital',100000);
  SG={name:o.title||'Strategy',cap,cash:cap,pyr:Math.max(0,Math.floor(+sdef(o,'pyramiding',0))),qt:sdef(o,'default_qty_type','fixed'),qv:+sdef(o,'default_qty_value',1),
   ct:sdef(o,'commission_type','percent'),cv:+sdef(o,'commission_value',0),slip:+sdef(o,'slippage',0),poc:o.process_orders_on_close===true,cur:sdef(o,'currency','USD'),
   orders:[],exits:new Map(),open:[],closed:[],eq:new Float64Array(N).fill(NaN),gp:0,gl:0,np:0,wins:0,loss:0,even:0,peak:cap,mdd:0,mddp:0,mru:0,trough:cap,seq:0};
  return 0;
 };
 const sComm=(price,qty)=>{const s=SG;return s.ct==='cash_per_order'?s.cv:s.ct==='cash_per_contract'?qty*s.cv:price*qty*s.cv/100;};
 const sPos=()=>{let s=0;for(const t of SG.open)s+=t.dir==='long'?t.qty:-t.qty;return s;};
 const sAvg=()=>{let q=0,v=0;for(const t of SG.open){q+=t.qty;v+=t.qty*t.ep;}return q?v/q:NaN;};
 const sOpenPL=px=>{let s=0;for(const t of SG.open)s+=(t.dir==='long'?px-t.ep:t.ep-px)*t.qty;return s;};
 const sEq=px=>SG.cash+sOpenPL(px);
 const sOpenTrade=(dir,qty,price,id,cm,i,tt)=>{const t={id,dir,qty,ep:price,eb:i,et:T[i],cm:cm||'',ci:sComm(price,qty),ru:0,dd:0,tt:tt||0,ext:price};SG.cash-=t.ci;SG.open.push(t);return t;};
 const sCloseQty=(t,qty,price,i,xid,xcm)=>{
  qty=Math.min(qty,t.qty);if(!(qty>0))return 0;
  const frac=qty/t.qty,gross=(t.dir==='long'?price-t.ep:t.ep-price)*qty,co=sComm(price,qty),ci=t.ci*frac;
  t.ci-=ci;t.qty-=qty;SG.cash+=gross-co;
  const profit=gross-co-ci;
  SG.closed.push({id:t.id,dir:t.dir,qty,ep:t.ep,xp:price,eb:t.eb,xb:i,et:t.et,xt:T[i],profit,comm:co+ci,cm:t.cm,xid:xid||'',xcm:xcm||'',ru:t.ru,dd:t.dd});
  SG.np+=profit;if(profit>0){SG.gp+=profit;SG.wins++;}else if(profit<0){SG.gl-=profit;SG.loss++;}else SG.even++;
  if(t.qty<=1e-12)SG.open.splice(SG.open.indexOf(t),1);
  return qty;
 };
 const sQty=(o,price)=>{
  if(o.qty>0)return o.qty;
  const s=SG;
  if(s.qt==='cash')return s.qv/price;
  if(s.qt==='percent_of_equity')return sEq(price)*s.qv/100/price;
  return s.qv;
 };
 const sFillOrder=(o,price,i,tt)=>{
  const s=SG;
  if(o.kind==='close'||o.kind==='closeall'){
   const list=s.open.filter(t=>o.kind==='closeall'||t.id===o.id);
   let want=o.kind==='close'&&o.qty>0?o.qty:Infinity;
   for(const t of list){if(want<=0)break;const q=o.qpct>0?t.qty*o.qpct/100:Math.min(t.qty,want);want-=sCloseQty(t,q,price,i,o.id,o.comment);}
   return;
  }
  if(o.kind==='entry'){
   const opp=s.open.filter(t=>t.dir!==o.dir);
   if(opp.length)for(const t of opp.slice())sCloseQty(t,t.qty,price,i,'('+o.id+')',o.comment);
   else if(s.open.length>s.pyr)return;
   const q=sQty(o,price);if(q>0)sOpenTrade(o.dir,q,price,o.id,o.comment,i,tt);
   return;
  }
  // order: nets against the open position, the rest opens a new one
  let rem=sQty(o,price);
  for(const t of s.open.filter(t=>t.dir!==o.dir)){if(rem<=0)break;rem-=sCloseQty(t,rem,price,i,o.id,o.comment);}
  if(rem>1e-12)sOpenTrade(o.dir,rem,price,o.id,o.comment,i,tt);
 };
 const sPath=i=>{const o=O[i],h=H[i],l=L[i],c=C[i];return (h-o)<(o-l)?[o,h,l,c]:[o,l,h,c];};
 const sReach=(pa,p,tmin)=>{
  for(let k=0;k<3;k++){
   const a=pa[k],b=pa[k+1];if(k+1<=tmin)continue;
   const lo=Math.min(a,b),hi=Math.max(a,b);
   if(p>=lo&&p<=hi){const t=k+(a===b?0:Math.abs(p-a)/Math.abs(b-a));if(t>=tmin)return t;}
  }
  return Infinity;
 };
 const sPriceAt=(pa,t)=>{const k=Math.min(2,Math.floor(t)),f=t-k;return pa[k]+(pa[k+1]-pa[k])*f;};
 // when does a limit/stop level trigger? {t, price} (price = fill price, better/gap prices included)
 const sTrigger=(pa,tmin,buy,limit,stop,o)=>{
  const now=sPriceAt(pa,tmin),mt=sym.mintick;
  let ts=tmin,px=now,stopHit=true;
  if(stop!==undefined&&stop===stop){ // stop: buy when price rises to it, sell when it falls to it
   if(buy?now>=stop:now<=stop){px=now;ts=tmin;}
   else{ts=sReach(pa,stop,tmin);px=stop;if(ts===Infinity)return null;}
   if(limit===undefined||limit!==limit)return {t:ts,price:px+(buy?1:-1)*SG.slip*mt,market:true};
   // stop-limit: the limit becomes live once the stop is touched
   const n2=sPriceAt(pa,ts);
   if(buy?n2<=limit:n2>=limit)return {t:ts,price:n2};
   const tl=sReach(pa,limit,ts);return tl===Infinity?null:{t:tl,price:limit};
  }
  if(limit!==undefined&&limit===limit){
   if(buy?now<=limit:now>=limit)return {t:tmin,price:now};
   const tl=sReach(pa,limit,tmin);return tl===Infinity?null:{t:tl,price:limit};
  }
  return {t:tmin,price:now+(buy?1:-1)*SG.slip*mt,market:true};
 };
 const sTick=v=>v*sym.mintick;
 // exit levels of one open trade from one strategy.exit spec (null = nothing to do)
 const sExitFor=(x,t)=>{
  const long=t.dir==='long';let lim=NaN,stp=NaN;
  if(x.limit===x.limit&&x.limit!==undefined)lim=x.limit;else if(x.profit===x.profit&&x.profit!==undefined)lim=t.ep+(long?1:-1)*sTick(x.profit);
  if(x.stop===x.stop&&x.stop!==undefined)stp=x.stop;else if(x.loss===x.loss&&x.loss!==undefined)stp=t.ep-(long?1:-1)*sTick(x.loss);
  const act=x.tprice===x.tprice&&x.tprice!==undefined?x.tprice:x.tpoints===x.tpoints&&x.tpoints!==undefined?t.ep+(long?1:-1)*sTick(x.tpoints):NaN;
  if(act===act&&(x.toff===x.toff&&x.toff!==undefined)&&(long?t.ext>=act:t.ext<=act)){
   const tr=t.ext-(long?1:-1)*sTick(x.toff);stp=stp===stp?(long?Math.max(stp,tr):Math.min(stp,tr)):tr;
  }
  return {lim,stp};
 };
 // processes the pending orders of bar i; poc=true: only market orders, at this bar's close
 const sProcess=(i,poc)=>{
  const s=SG,pa=poc?[C[i],C[i],C[i],C[i]]:sPath(i);let tcur=poc?3:0;
  const ready=o=>poc?(o.bar===i&&o.limit===undefined&&o.stop===undefined&&(s.poc||o.imm)):o.bar<i;
  for(let guard=0;guard<2000;guard++){
   let best=null;
   for(const o of s.orders){
    if(!ready(o))continue;
    const buy=o.dir==='long';
    const tr=o.kind==='close'||o.kind==='closeall'?{t:tcur,price:sPriceAt(pa,tcur),market:true}:sTrigger(pa,poc?3:(o.limit===undefined&&o.stop===undefined?0:tcur),buy,o.limit,o.stop,o);
    if(tr&&(!best||tr.t<best.t))best={t:tr.t,price:tr.price,o,kind:'order'};
   }
   for(const x of s.exits.values()){
    if(poc)continue;
    for(const t of s.open){
     if(x.from&&x.from!==t.id)continue;
     const {lim,stp}=sExitFor(x,t),long=t.dir==='long';
     const a=lim===lim?sTrigger(pa,Math.max(tcur,t.tt||0),!long,lim,undefined,x):null,b=stp===stp?sTrigger(pa,Math.max(tcur,t.tt||0),!long,undefined,stp,x):null;
     const pick=a&&b?(b.t<=a.t?b:a):a||b;
     if(pick&&(!best||pick.t<best.t))best={t:pick.t,price:pick.price,x,tr:t,kind:'exit'};
    }
   }
   if(!best)break;
   tcur=Math.max(tcur,best.t);
   if(best.kind==='order'){s.orders.splice(s.orders.indexOf(best.o),1);sFillOrder(best.o,best.price,i,best.t);}
   else{
    const t=best.tr,x=best.x;let q=t.qty;
    if(x.qty>0)q=Math.min(q,x.qty);else if(x.qpct>0)q=t.qty*x.qpct/100;
    sCloseQty(t,q,best.price,i,x.id,x.comment);
    if(!s.open.some(u=>!x.from||u.id===x.from))s.exits.delete(x.id);
   }
  }
 };
 const sBar=i=>{if(SG)sProcess(i,false);};
 const sEnd=i=>{
  const s=SG;if(!s)return;
  sProcess(i,true);
  for(const t of s.open){
   const long=t.dir==='long';
   t.ru=Math.max(t.ru,(long?H[i]-t.ep:t.ep-L[i])*t.qty);t.dd=Math.max(t.dd,(long?t.ep-L[i]:H[i]-t.ep)*t.qty);
   t.ext=long?Math.max(t.ext,H[i]):Math.min(t.ext,L[i]);
  }
  const e=sEq(C[i]);s.eq[i]=e;
  if(e>s.peak)s.peak=e;
  const dd=s.peak-e;if(dd>s.mdd)s.mdd=dd;if(s.peak>0&&dd/s.peak>s.mddp)s.mddp=dd/s.peak;
  if(e-s.trough>s.mru)s.mru=e-s.trough;if(e<s.trough)s.trough=e;
 };
 const sSubmit=(o)=>{
  const s=needSG();o.bar=cur;
  s.orders=s.orders.filter(x=>!(x.id===o.id&&x.kind===o.kind));s.orders.push(o);
 };
 const sdir=x=>x==='short'?'short':'long';
 const nn2=x=>x===undefined||x!==x?undefined:x;
 const strategy={
  entry:(id,dir,qty,limit,stop,oca,ocat,comment)=>{sSubmit({kind:'entry',id:String(id),dir:sdir(dir),qty:+qty||0,limit:nn2(limit),stop:nn2(stop),comment});},
  order:(id,dir,qty,limit,stop,oca,ocat,comment)=>{sSubmit({kind:'order',id:String(id),dir:sdir(dir),qty:+qty||0,limit:nn2(limit),stop:nn2(stop),comment});},
  close:(id,comment,qty,qpct,alert,imm)=>{sSubmit({kind:'close',id:String(id),dir:'long',qty:+qty||0,qpct:+qpct||0,comment,imm:imm===true});},
  close_all:(comment,alert,imm)=>{sSubmit({kind:'closeall',id:'*',dir:'long',qty:0,comment,imm:imm===true});},
  exit:(id,from,qty,qpct,profit,limit,loss,stop,tprice,tpoints,toff,oca,comment)=>{
   const s=needSG();s.exits.set(String(id),{id:String(id),from:from===undefined||isna(from)?'':String(from),qty:+qty||0,qpct:+qpct||0,profit:nn2(profit),limit:nn2(limit),loss:nn2(loss),stop:nn2(stop),tprice:nn2(tprice),tpoints:nn2(tpoints),toff:nn2(toff),comment,bar:cur});
  },
  cancel:id=>{const s=needSG();id=String(id);s.orders=s.orders.filter(o=>o.id!==id);s.exits.delete(id);},
  cancel_all:()=>{const s=needSG();s.orders=[];s.exits.clear();},
  convert_to_account:x=>x,convert_to_symbol:x=>x,
  default_entry_qty:p=>{needSG();return sQty({qty:0},p);},
  risk_allow_entry_in:()=>0,risk_max_drawdown:()=>0,risk_max_cons_loss_days:()=>0,risk_max_intraday_filled_orders:()=>0,risk_max_intraday_loss:()=>0,risk_max_position_size:()=>0,
  ot_size:i=>{const t=needSG().open[i];return t?(t.dir==='long'?t.qty:-t.qty):NaN;},
  ot_entry_price:i=>{const t=needSG().open[i];return t?t.ep:NaN;},
  ot_entry_bar_index:i=>{const t=needSG().open[i];return t?t.eb:NaN;},
  ot_entry_time:i=>{const t=needSG().open[i];return t?t.et:NaN;},
  ot_entry_id:i=>{const t=needSG().open[i];return t?t.id:NaN;},
  ot_entry_comment:i=>{const t=needSG().open[i];return t?t.cm:NaN;},
  ot_profit:i=>{const t=needSG().open[i];return t?(t.dir==='long'?C[cur]-t.ep:t.ep-C[cur])*t.qty-t.ci:NaN;},
  ot_profit_percent:i=>{const t=needSG().open[i];return t?(t.dir==='long'?C[cur]-t.ep:t.ep-C[cur])/t.ep:NaN;},
  ot_commission:i=>{const t=needSG().open[i];return t?t.ci:NaN;},
  ot_max_runup:i=>{const t=needSG().open[i];return t?t.ru:NaN;},ot_max_drawdown:i=>{const t=needSG().open[i];return t?-t.dd:NaN;},
  ct_size:i=>{const t=needSG().closed[i];return t?(t.dir==='long'?t.qty:-t.qty):NaN;},
  ct_entry_price:i=>{const t=needSG().closed[i];return t?t.ep:NaN;},ct_exit_price:i=>{const t=needSG().closed[i];return t?t.xp:NaN;},
  ct_entry_bar_index:i=>{const t=needSG().closed[i];return t?t.eb:NaN;},ct_exit_bar_index:i=>{const t=needSG().closed[i];return t?t.xb:NaN;},
  ct_entry_time:i=>{const t=needSG().closed[i];return t?t.et:NaN;},ct_exit_time:i=>{const t=needSG().closed[i];return t?t.xt:NaN;},
  ct_entry_id:i=>{const t=needSG().closed[i];return t?t.id:NaN;},ct_exit_id:i=>{const t=needSG().closed[i];return t?t.xid:NaN;},
  ct_entry_comment:i=>{const t=needSG().closed[i];return t?t.cm:NaN;},ct_exit_comment:i=>{const t=needSG().closed[i];return t?t.xcm:NaN;},
  ct_profit:i=>{const t=needSG().closed[i];return t?t.profit:NaN;},ct_profit_percent:i=>{const t=needSG().closed[i];return t?t.profit/(t.ep*t.qty):NaN;},
  ct_commission:i=>{const t=needSG().closed[i];return t?t.comm:NaN;},ct_max_runup:i=>{const t=needSG().closed[i];return t?t.ru:NaN;},ct_max_drawdown:i=>{const t=needSG().closed[i];return t?-t.dd:NaN;}
 };
 // dynamic strategy.* values
 const sv={
  position_size:()=>SG?sPos():0,position_avg_price:()=>SG?sAvg():NaN,equity:()=>SG?sEq(C[cur]):NaN,netprofit:()=>SG?SG.np:0,openprofit:()=>SG?sOpenPL(C[cur]):0,
  grossprofit:()=>SG?SG.gp:0,grossloss:()=>SG?SG.gl:0,closedtrades:()=>SG?SG.closed.length:0,opentrades:()=>SG?SG.open.length:0,
  wintrades:()=>SG?SG.wins:0,losstrades:()=>SG?SG.loss:0,eventrades:()=>SG?SG.even:0,initial_capital:()=>SG?SG.cap:0,
  max_drawdown:()=>SG?SG.mdd:0,max_runup:()=>SG?SG.mru:0,
  avg_trade:()=>SG&&SG.closed.length?SG.np/SG.closed.length:NaN,avg_winning_trade:()=>SG&&SG.wins?SG.gp/SG.wins:NaN,avg_losing_trade:()=>SG&&SG.loss?-SG.gl/SG.loss:NaN,
  account_currency:()=>SG?SG.cur:'USD'
 };
 const stratFinish=o=>{
  const s=SG;if(!s)return;
  const last=N-1,px=last>=0?C[last]:NaN,fmt=x=>isFinite(x)?fmtNum(Math.round(x*100)/100,'#,###.##'):'-';
  const all=s.closed.map(t=>({...t,open:false})).concat(s.open.map(t=>({id:t.id,dir:t.dir,qty:t.qty,ep:t.ep,xp:px,eb:t.eb,xb:last,et:t.et,xt:T[last],profit:(t.dir==='long'?px-t.ep:t.ep-px)*t.qty-t.ci,comm:t.ci,cm:t.cm,xid:'',xcm:'',ru:t.ru,dd:t.dd,open:true})));
  const GREEN='#26a69a',RED='#ef5350';
  if(o.marker)for(const t of all.slice(-1000)){
   const lg=t.dir==='long';
   o.marker({index:t.eb,shape:lg?'triangleup':'triangledown',char:'',position:lg?'below':'above',price:null,color:lg?GREEN:RED,alpha:1,size:'small',text:t.id,textColor:null});
   if(!t.open)o.marker({index:t.xb,shape:'xcross',char:'',position:lg?'above':'below',price:null,color:t.profit>=0?GREEN:RED,alpha:1,size:'tiny',text:'',textColor:null});
  }
  if(o.line)for(const t of all.slice(-300)){const c=splitCol(t.profit>=0?GREEN:RED);o.line({x1:t.eb,y1:t.ep,x2:t.xb,y2:t.xp,color:c.c,alpha:.8,width:1,style:'dashed',xloc:'index',extend:'none'});}
  const n=s.closed.length,pf=s.gl>0?s.gp/s.gl:null,eq=sEq(px),wr=n?s.wins/n:null;
  const rep={name:s.name,currency:s.cur,initialCapital:s.cap,equity:eq,netProfit:s.np,openProfit:sOpenPL(px),grossProfit:s.gp,grossLoss:s.gl,profitFactor:pf,
   totalTrades:n,openTrades:s.open.length,winTrades:s.wins,lossTrades:s.loss,percentProfitable:wr,avgTrade:n?s.np/n:null,avgWin:s.wins?s.gp/s.wins:null,avgLoss:s.loss?-s.gl/s.loss:null,
   maxDrawdown:s.mdd,maxDrawdownPercent:s.mddp*100,returnPercent:(eq-s.cap)/s.cap*100,
   trades:all.slice(-300).map(t=>({id:t.id,dir:t.dir,qty:t.qty,entryBar:t.eb,entryTime:t.et/1000,entryPrice:t.ep,exitBar:t.xb,exitTime:t.xt/1000,exitPrice:t.xp,profit:t.profit,open:t.open,exitId:t.xid||undefined}))};
  if(o.strategy)o.strategy(rep);
  if(o.table){
   const rows=[['순이익',fmt(s.np)+' ('+fmt((s.np)/s.cap*100)+'%)'],[l10n("ui.72d928ebd2bb"),String(n)+(s.open.length?l10n("ui.827b9d968b5e")+s.open.length+')':'')],[l10n("ui.82cc030f532c"),wr===null?'-':fmt(wr*100)+'%'],[l10n("ui.5d0cc3ccb556"),pf===null?'-':fmt(pf)],[l10n("ui.858ddfde6808"),fmt(s.mdd)+' ('+fmt(s.mddp*100)+'%)'],[l10n("ui.2e925a72eed7"),n?fmt(s.np/n):'-'],[l10n("ui.72fc673eec57"),fmt(eq)]];
   o.table({position:'bottom_right',columns:2,rows:rows.length+1,bgColor:'#131722',bgAlpha:.85,frameColor:'#363a2e',frameAlpha:1,frameWidth:1,borderColor:null,borderAlpha:1,borderWidth:0,
    cells:[{col:0,row:0,text:s.name,colspan:2,rowspan:1,textColor:'#d1d4dc',bgColor:'#2a2e39',bgAlpha:1,halign:'center',valign:'center',size:'small',width:0,height:0}].concat(...rows.map((r,k)=>[
     {col:0,row:k+1,text:r[0],colspan:1,rowspan:1,textColor:'#9aa3b5',bgColor:null,bgAlpha:1,halign:'left',valign:'center',size:'small',width:0,height:0},
     {col:1,row:k+1,text:r[1],colspan:1,rowspan:1,textColor:r[0]==='순이익'?(s.np>=0?GREEN:RED):'#d1d4dc',bgColor:null,bgAlpha:1,halign:'right',valign:'center',size:'small',width:0,height:0}]))});
  }
 };
 // ---------- inputs ----------
 const inp=(inputs,key,def,type,options)=>{
  let v=inputs?inputs[key]:undefined;
  if(v===undefined||v===null)return def;
  switch(type){
   case 'int':v=Math.trunc(+v);return isFinite(v)?v:def;
   case 'float':v=+v;return isFinite(v)?v:def;
   case 'bool':return v===true||v==='true'||v===1;
   case 'source':return SER[v]?v:def;
   default:v=String(v);if(options&&options.length&&options.indexOf(v)<0)return def;return v;
  }
 };
 // input.time / input.price with confirm=true (the user clicks the point on the chart in TradingView): an unset default that is off the chart becomes a point on the recent bars
 let anchorIdx=-1,anchorNoted=false;
 const inpAnchor=(inputs,key,def,kind,ord)=>{
  const v=inputs?inputs[key]:undefined;
  // (the app passes every number input of the settings dialog, so an untouched point arrives as its declared default: that still counts as "not chosen yet")
  if(v!==undefined&&v!==null&&!(+v===+def))return kind==='time'?Math.trunc(+v)||0:+v;
  const note=()=>{if(!anchorNoted){anchorNoted=true;if(out.notice)out.notice(l10n("ui.7efbcb2c2c85"),'info');}};
  if(kind==='time'){
   if(N&&def>=T[0]&&def<=T[N-1])return def;
   const m=Math.max(1,cfg.anchors||1),f=m<=1?0.7:0.6+0.35*ord/(m-1);
   anchorIdx=Math.min(N-1,Math.max(0,Math.floor(N*f)));note();return T[anchorIdx]||def;
  }
  if(anchorIdx>=0&&!(def>0&&def>=Math.min(...L.subarray(0,N))&&def<=Math.max(...H.subarray(0,N)))){note();return C[anchorIdx];}
  return def;
 };
 // ---------- outputs (collected per bar, emitted once in finish) ----------
 // 3.2.38: an object or marker handle may carry $g (a display group); it is passed on as grp,
 // and the overlay shows / hides / fades each group from the indicator's style settings (script-objects.mjs)
 const plots=[],marks=[],fills=[],bgs=[],bars_=[],alerts=[],all=[];
 const newPlot=()=>{const h={k:'plot',v:new Float64Array(N).fill(NaN),c:null,o:null,id:-1};plots.push(h);all.push(h);return h;};
 const pv=(h,x,c,o)=>{
  h.v[cur]=x===true?1:x===false?0:x==null?NaN:+x;
  if(c!==undefined){if(!h.c)h.c=new Array(N).fill(null);h.c[cur]=c;}
  return h;
 };
 const newHline=()=>{const h={k:'hline',o:null,price:NaN,id:-1};all.push(h);return h;};
const newFill=()=>{const h={k:'fill',a:null,b:null,c:null,o:null,cs:null};fills.push(h);return h;};
 const pvOf=h=>h&&h.k==='plot'?h.v[cur]:h&&h.k==='hline'?h.price:NaN;
 // c = colour of this bar (na = not filled on this bar); g = {tv,bv,tc,bc}: the gradient overload fill(p1, p2, top_value, bottom_value, top_color, bottom_color)
 // an na end colour of a gradient fades out to transparent (TradingView: color(na) / na as top_color or bottom_color)
 const gradCol=(v,lo,hi,c1,c2)=>{
  const a=parseCol(c1),b=parseCol(c2);if(isna(v)||(!a&&!b))return NaN;
  const A=a||[b[0],b[1],b[2],0],B=b||[a[0],a[1],a[2],0],k=hi===lo?0:Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  return rgba(...[0,1,2,3].map(i=>clamp255(A[i]+(B[i]-A[i])*k)));
 };
 // tt = 4th positional argument (a number there is the v4 'transp'), trn = default transparency of the script version (v4: 90); both only change colours without own alpha
 const withTransp=(c,t)=>{if(typeof c!=='string'||!(t>=0&&t<=100))return c;const p=parseCol(c);return p&&p[3]===255?rgba(p[0],p[1],p[2],clamp255(255*(1-t/100))):c;};
 const fillv=(h,a,b,c,o,g,tt,trn)=>{
  h.a=a;h.b=b;if(o)h.o=o;
  if(g){const mid=(pvOf(a)+pvOf(b))/2;c=mid===mid&&g.tv===g.tv&&g.bv===g.bv?gradCol(mid,g.bv,g.tv,g.bc,g.tc):NaN;
   // the real gradient of this bar: top_color at top_value down to bottom_color at bottom_value (painted by the overlay as a vertical gradient; `c` above stays the one-colour fallback)
   if(!h.gr)h.gr={tv:new Array(N).fill(null),bv:new Array(N).fill(null),tc:new Array(N).fill(null),bc:new Array(N).fill(null)};
   const gc=x=>{const p=splitCol(x);return p?p.c+hx(Math.round(p.a*255)):null;};
   h.gr.tv[cur]=g.tv===g.tv&&g.tv!=null?+g.tv:null;h.gr.bv[cur]=g.bv===g.bv&&g.bv!=null?+g.bv:null;h.gr.tc[cur]=gc(g.tc);h.gr.bc[cur]=gc(g.bc);}
  else if(c!==undefined)c=withTransp(c,typeof tt==='number'&&tt===tt?tt:trn);
  if(c!==undefined){if(!h.cs)h.cs=new Array(N).fill(null);h.cs[cur]=c===null||isna(c)?null:c;if(!isna(c))h.c=c;}
  return h;
 };
 const newMark=()=>{const h={k:'mark',list:[],o:null};marks.push(h);return h;};
 const madd=(h,s,c,tx,tc,off)=>{const i=cur+(off&&off===off?Math.trunc(off):0);if(i>=0&&i<N)h.list.push({i,v:s,c,tx,tc});return h;};
 const newCandle=kind=>{const h={kind,o:new Float64Array(N).fill(NaN),hi:new Float64Array(N).fill(NaN),lo:new Float64Array(N).fill(NaN),c:new Float64Array(N).fill(NaN),col:null,wcol:null,bcol:null,opt:null};candles.push(h);return h;};
 const cdv=(h,o,hh,l,c,col,wcol,bcol,opt)=>{
  h.o[cur]=+o;h.hi[cur]=+hh;h.lo[cur]=+l;h.c[cur]=+c;if(opt&&!h.opt)h.opt=opt;
  if(col!==undefined){if(!h.col)h.col=new Array(N).fill(null);h.col[cur]=isna(col)?'na':col;}
  if(wcol!==undefined){if(!h.wcol)h.wcol=new Array(N).fill(null);h.wcol[cur]=wcol;}
  if(bcol!==undefined){if(!h.bcol)h.bcol=new Array(N).fill(null);h.bcol[cur]=bcol;}
 };
 const newBg=()=>({c:null});
 const bgv=(h,c,trn,fo)=>{if(!h.c)h.c=new Array(N).fill(null);h.c[cur]=isna(c)?null:withTransp(c,trn);if(fo)h.fo=true;};
 const newBar=()=>{const h={c:null};bars_.push(h);return h;};
 const newAlert=()=>{const h={s:new Array(N).fill(false),o:null};alerts.push(h);return h;};
 const colList=(c)=>{const cs=new Array(N).fill(null),as=new Array(N).fill(1);if(c)for(let i=0;i<N;i++){const p=splitCol(c[i]);if(p){cs[i]=p.c;as[i]=p.a;}}return {cs,as};};
 const bgH=[],barH=[];
 const bgNew=()=>{const h=newBg();bgH.push(h);return h;};
 const barNew=()=>{const h=newBar();barH.push(h);return h;};
 const nn=x=>x!==x||x==null?null:x;
 const xconv=(x,loc)=>nn(loc==='time'?x/1000:x);
 const SIZES=['tiny','small','normal','large','huge'];
 const finish=(meta)=>{
  const o=out;
  if(o.indicator)o.indicator(meta);
  for(const h of all){
   if(h.k==='plot'){
    const op=h.o||{};let colors=null,noCol=false,col=op.color?splitCol(op.color):null,alpha=col?col.a:1,c0=col?col.c:BLUE;
    if(h.c){
     const cs=new Array(N).fill(null);let first=null,any=null,uni=true;
     for(let i=0;i<N;i++){const p=splitCol(h.c[i]);if(p&&!any)any=p;if(h.v[i]!==h.v[i])continue;if(!p){uni=false;continue;}cs[i]=p.a<1?p.c+hx(Math.round(p.a*255)):p.c;if(first===null){first=p;}else if(first.c!==p.c||first.a!==p.a)uni=false;}
     if(first){c0=first.c;alpha=first.a;}
     else if(any){c0=any.c;alpha=any.a;}
     else noCol=true;   // the colour is na on EVERY bar (plot(x, color = cond ? color(na) : c) with cond always true): TradingView draws nothing   // the value is na on every bar of this run (a check run on sample bars): the colour the script asked for still is the plot's colour, not the default blue
     if(!uni)colors=cs;
    }
    const values=Array.from(h.v,nn);
    h.id=o.plot?o.plot({values,title:op.title||'Plot',color:c0,colors,alpha,width:op.width||1,style:op.style||'line',offset:op.offset||0,display:op.width===0||noCol?'none':(op.display||'all'),forceOverlay:!!op.fo}):plots.indexOf(h);   // linewidth 0 (v4) = invisible, still usable by fill()
   }else{
    const op=h.o||{},p=splitCol(op.color)||{c:BLUE,a:1};
    h.id=o.hline?o.hline({price:h.price,title:op.title||'Hline',color:p.c,alpha:p.a,style:op.style||'dashed',width:op.width||1}):-1;
   }
  }
  for(const f of fills){
   if(!f.a||!f.b)continue;
   if(f.o&&(f.o.display==='none'||f.o.display==='data_window'))continue;
   const p=splitCol(f.c)||{c:BLUE,a:1};let colors=null,alphas=null;
   if(f.cs){ // colour per bar; collapsed to one colour when it never changes
    const q=f.cs.map(x=>splitCol(x));let uni=true,first=null;
    for(const x of q){if(!x){uni=false;break;}if(!first)first=x;else if(x.c!==first.c||x.a!==first.a){uni=false;break;}}
    if(!uni){colors=q.map(x=>x?x.c:null);alphas=q.map(x=>x?x.a:0);}else if(first){p.c=first.c;p.a=first.a;}
   }
   if(o.fill)o.fill({a:f.a.id,b:f.b.id,color:p.c,alpha:p.a,colors,alphas,grad:f.gr||null,forceOverlay:!!(f.a.o&&f.a.o.fo&&f.b.o&&f.b.o.fo)});
  }
  const ms=[];
  for(const h of marks){
   const op=h.o||{};
   for(const m of h.list){
    const p0=splitCol(m.c),t=splitCol(m.tc),tx=m.tx==null||m.tx!==m.tx?(op.text||''):String(m.tx);
    // an na / fully transparent colour draws no shape (only the text, if there is one) - it used to fall back to opaque white
    const hide=!p0||p0.a===0,p=hide?{c:t?t.c:'#ffffff',a:1}:p0;
    if(hide&&!(tx&&t&&t.a>0))continue;
    ms.push({...(h.$g?{grp:h.$g}:{}),index:m.i,shape:hide?'none':(op.shape||'circle'),char:op.chr||'',position:op.position||'above',price:op.position==='absolute'?m.v:null,color:p.c,alpha:p.a,size:SIZES.includes(op.size)?op.size:'small',text:tx,textColor:t?t.c:null,forceOverlay:!!op.fo});
   }
  }
  ms.sort((a,b)=>a.index-b.index);// stable: handles keep declaration order within one bar
  if(o.marker)for(const m of ms.slice(-5000))o.marker(m);
  const emit=(kind,fn,f)=>{if(!fn)return;for(const x of lists[kind].a.slice(-500))if(!x.del){const r=f(x);if(r)fn(r);}};
  const col2=c=>splitCol(c)||{c:null,a:1};
  emit('box',o.box,b=>{const bc=col2(b.bc),bg=col2(b.bg);return {...(b.$g?{grp:b.$g}:{}),left:xconv(b.left,b.xloc),right:xconv(b.right,b.xloc),top:nn(b.top),bottom:nn(b.bottom),borderColor:bc.c,borderAlpha:bc.a,borderWidth:b.bw,borderStyle:b.bs,bgColor:bg.c,bgAlpha:bg.a,text:b.text,textColor:col2(b.tc).c,textSize:b.ts,textHalign:b.tha,textValign:b.tva,xloc:b.xloc,extend:b.ext,forceOverlay:b.fo===true};});
  emit('linefill',o.box,f=>{const a=f.l1,b=f.l2,c=col2(f.c);if(!a||!b||a.del||b.del)return null;const vband=a.x1===a.x2&&b.x1===b.x2&&a.ext==='both'&&b.ext==='both';return {vband,left:xconv(Math.min(a.x1,b.x1),a.xloc),right:xconv(Math.max(a.x2,b.x2),a.xloc),top:nn(Math.max(a.y1,a.y2,b.y1,b.y2)),bottom:nn(Math.min(a.y1,a.y2,b.y1,b.y2)),borderColor:null,borderAlpha:0,borderWidth:0,borderStyle:'solid',bgColor:c.c,bgAlpha:c.a,text:'',textColor:null,xloc:a.xloc,extend:'none'};});
  emit('line',o.line,l=>{const c=col2(l.c);return {...(l.$g?{grp:l.$g}:{}),x1:xconv(l.x1,l.xloc),y1:nn(l.y1),x2:xconv(l.x2,l.xloc),y2:nn(l.y2),color:c.c,alpha:c.a,width:l.w,style:l.style,xloc:l.xloc,extend:l.ext,forceOverlay:l.fo===true};});
  emit('label',o.label,l=>{const c=col2(l.c);return {...(l.$g?{grp:l.$g}:{}),x:xconv(l.x,l.xloc),y:nn(l.y),text:String(l.text),color:c.c,alpha:c.a,textColor:col2(l.tc).c,size:l.size,style:(typeof l.style==='string'?l.style:'label_down').replace(/^label_/,''),xloc:l.xloc,yloc:l.yloc,tooltip:l.tip||'',forceOverlay:l.fo===true};});
  if(o.table){const lastAt=new Map();for(const t of tables)if(!t.del)lastAt.set(t.pos,t);var shown=[...lastAt.values()];}
  if(o.table)for(const t of shown){const cs=[];for(const x of t.cells.values()){if(x.hide)continue;if(x.text===''&&isna(x.bg)&&!x.w&&!x.h)continue;const tc=splitCol(x.tc),bg=splitCol(x.bg);cs.push({col:x.col,row:x.row,text:x.text,colspan:x.cs,rowspan:x.rs,textColor:tc?tc.c:null,bgColor:bg?bg.c:null,bgAlpha:bg?bg.a:1,halign:x.ha,valign:x.va,size:x.sz,width:x.w,height:x.h});}
   const bg=splitCol(t.bg),fc=splitCol(t.fc),bc=splitCol(t.bc);o.table({...(t.$g?{grp:t.$g}:{}),position:t.pos,columns:t.cols,rows:t.rows,bgColor:bg?bg.c:null,bgAlpha:bg?bg.a:1,frameColor:fc?fc.c:null,frameAlpha:fc?fc.a:1,frameWidth:t.fw||0,borderColor:bc?bc.c:null,borderAlpha:bc?bc.a:1,borderWidth:t.bw||0,cells:cs});}
  stratFinish(o);
  if(o.candles)for(const h of candles){const cl=a=>a?Array.from(a,x=>{const p=splitCol(x);return p?p.c:null;}):null,al=a=>a?Array.from(a,x=>{if(x==='na')return 0;const p=splitCol(x);return p?p.a:1;}):null;o.candles({kind:h.kind,title:(h.opt&&h.opt.title)||'',open:Array.from(h.o,nn),high:Array.from(h.hi,nn),low:Array.from(h.lo,nn),close:Array.from(h.c,nn),colors:cl(h.col),alphas:al(h.col),wickColors:cl(h.wcol),borderColors:cl(h.bcol),forceOverlay:!!(h.opt&&h.opt.fo)});}
  if(o.poly)for(const pl of lists.polyline.a.slice(-100)){if(pl.del)continue;const lc=col2(pl.c),fc=col2(pl.f),X=q=>pl.xloc==='time'?xconv(q.time,'time'):nn(q.index),pts=pl.pts.filter(q=>q&&typeof q==='object').map(q=>({x:X(q),y:nn(q.price)}));o.poly({...(pl.$g?{grp:pl.$g}:{}),points:pts,closed:pl.closed,curved:pl.curved,lineColor:lc.c,lineAlpha:lc.a,fillColor:fc.c,fillAlpha:fc.a,width:pl.w,style:pl.style,xloc:pl.xloc,forceOverlay:pl.fo===true});}
  else if(o.line)for(const pl of lists.polyline.a.slice(-100)){if(pl.del)continue;const c=col2(pl.c),pts=pl.pts.filter(q=>q&&typeof q==='object'),X=q=>pl.xloc==='time'?xconv(q.time,'time'):nn(q.index);for(let k=0;k+1<pts.length||(pl.closed&&k<pts.length&&pts.length>2);k++){const a=pts[k],b=pts[(k+1)%pts.length];o.line({...(pl.$g?{grp:pl.$g}:{}),x1:X(a),y1:nn(a.price),x2:X(b),y2:nn(b.price),color:c.c,alpha:c.a,width:pl.w,style:pl.style,xloc:pl.xloc,extend:'none'});}}
  for(const h of bgH){if(o.bgcolor){const r=colList(h.c);o.bgcolor({colors:r.cs,alphas:r.as,forceOverlay:!!h.fo});}}
  for(const h of barH){if(o.barcolor){const r=colList(h.c);o.barcolor({colors:r.cs,alphas:r.as});}}
  for(const h of alerts)if(o.alertcondition)o.alertcondition({title:(h.o&&h.o.title)||'Alert',message:(h.o&&h.o.message)||'',series:h.s});
 };
 // Handles a runtime.error() stop: true = reported as a notice, nothing else is drawn (the caller must NOT call finish()).
 // Not handled while request.security still waits for data (the host supplies it and runs again; the condition may depend on it).
 const halt=(e,meta,line)=>{
  if(!e)return false;
  const sd=env.security;if(sd&&sd.need&&sd.need.length)return false;
  if(e.pineStop){
   if(out.indicator)out.indicator(meta);
   if(out.notice)out.notice(l10n("ui.906787743254")+e.message,'warn');
   return true;
  }
  if(e.pineLine!==undefined||!out.notice)return false;   // already wrapped (nested run) / no notice channel
  if(out.indicator)out.indicator(meta);
  out.notice(l10n("ui.403ce9e651d1")+(extMissing.length?l10n("ui.ae1d0d99ec19")+extMissing.join(', ')+' - ':'')+((e&&e.message)||String(e))+(line>0?' (Pine '+line+l10n("ui.71a5685577b0"):''),'error');
  return true;
 };
 const wrapErr=(e,line)=>{
  if(e&&(e.pineLine||e.pineStop))return e;
  const r=new Error((extMissing.length?l10n("ui.ae1d0d99ec19")+extMissing.join(', ')+' - ':'')+((e&&e.message)||String(e))+(line>0?' (Pine '+line+l10n("ui.71a5685577b0"):''));
  r.pineLine=line;return r;
 };
 return {N,O,H,L,C,V,T,HL2,HLC3,OHLC4,HLCC4,SER,ser:k=>SER[k]||C,tf,sym,chart,cal,
  b:i=>{cur=i;sBar(i);},endBar:sEnd,
  symPrefix:s=>{s=String(s);const i=s.indexOf(':');return i>=0?s.slice(0,i):'';},
  ov:(list,st,args)=>{const ok=(t,v)=>v===undefined||!t||(t==='float'?typeof v==='number':t==='bool'?typeof v==='boolean':t==='string'||t==='color'?typeof v==='string':t==='array'?Array.isArray(v):true);for(const [tys,fn] of list)if(tys.every((t,i)=>ok(t,args[i])))return fn(st,...args);return list[list.length-1][1](st,...args);},
  tup:(v,n)=>Array.isArray(v)?v:new Array(n).fill(NaN),
  div:(a,b)=>{const r=a/b;return isFinite(r)?r:NaN;},mod:(a,b)=>{const r=a%b;return isFinite(r)?r:NaN;},
  hpush:(s,id)=>{const k='R'+id,R=s[k]||(s[k]=[]);if(s['S'+id])R.push(s['C'+id]);s['S'+id]=1;if(R.length>8192)R.splice(0,4096);},
  hl:(R,n,cur)=>{n=Math.floor(n);if(n===0)return cur;if(!(n>0)||!R||R.length<n)return NaN;return R[R.length-n];},
  isna,nz,ne,hist,inpAnchor,fmtNum,color,math,ta,str,array,box,line,label,linefill,map,matrix,table,ticker,request,strategy,sv,stratInit,mc,mc2,inp,copyObj,point,polyline,log,runtime,allOf,tickerPart,bucketStart,tradingDay,timeCloseFn,newx,fld,setf,defMethod,ps,timeFn,tfChange,tfFromSec,tfSec,timestamp,fmtTime,newCandle,cdv,cfg,
  newPlot,pv,newHline,newFill,fillv,newMark,madd,newBg:bgNew,bgv,newBar:barNew,newAlert,finish,wrapErr,halt,
  notice:(text,level)=>{if(out.notice)out.notice(text,level);}};
}
