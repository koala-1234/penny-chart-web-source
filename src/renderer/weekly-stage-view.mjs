// 3.2.87: 판정 tab block for 와인스타인 단계 점수 (주봉) (weekly-stage.mjs; 3.3.22: stage by the 스테이지 단계 박스 rules): score cells, stage, a weekly chart with stage colours,
// 10 / 30-week lines, Mansfield RS and the score line, the ten checks and the last eight weeks.
import {language} from './i18n.mjs';
import {weeklyStage,WEEKLY_ROWS} from './weekly-stage.mjs';

const TEXT={
 ko:{title:'와인스타인 단계 점수 · 주봉',rising:'상승',falling:'하락',flat:'변화 없음',stage:['','1단계 바닥','2단계 상승','3단계 천장','4단계 하락'],fresh:'새로 시작',weeks:n=>n+'주째',
  rows:{breakout:'26주 박스 돌파 (최근 4주, 유지 중)',aboveMa30:'종가가 30주선 위',ma30Rising:'30주선 상승 (4주 전보다 높음)',ma10Above30:'10주선이 30주선 위',aboveMa10:'종가가 10주선 위',mansfield:'Mansfield RS 0 이상 (지수보다 강함)',roc:'13주 수익률 플러스',rsi:'주봉 RSI 50 이상',volume:'오른 주 거래량 > 내린 주 거래량 (10주)',overhead:'2년 고점의 85% 이상 (위쪽 매물 적음)'},
  groups:{breakout:'돌파',aboveMa30:'이동평균',mansfield:'상대강도',roc:'모멘텀',volume:'거래량',overhead:'매물대'},
  week:'주',rs:'Mansfield RS',score:'점수',st:'단계',noData:'주봉이 30주 넘게 쌓여야 계산합니다.',noBench:'지수 자료가 없어 상대강도는 비워 둡니다.',
  note:'단계는 차트의 스테이지 단계 박스와 같은 규칙(주봉)으로 정하고, 점수는 와인스타인 단계 이론을 페니 방식으로 계산한 것입니다. 주 수와 기준값은 페니가 정한 것이라 다른 서비스의 점수와 다를 수 있습니다.',chartRs:'Mansfield RS',chartScore:'점수'},
 en:{title:'Weinstein stage score · weekly',rising:'Rising',falling:'Falling',flat:'Unchanged',stage:['','Stage 1 basing','Stage 2 advancing','Stage 3 topping','Stage 4 declining'],fresh:'new',weeks:n=>n+' wk',
  rows:{breakout:'Broke out of the 26-week range (last 4 weeks, holding)',aboveMa30:'Close above the 30-week line',ma30Rising:'30-week line rising (vs 4 weeks ago)',ma10Above30:'10-week line above the 30-week line',aboveMa10:'Close above the 10-week line',mansfield:'Mansfield RS above 0 (stronger than the index)',roc:'13-week return positive',rsi:'Weekly RSI above 50',volume:'Up-week volume > down-week volume (10 weeks)',overhead:'Within 15% of the 2-year high (little overhead supply)'},
  groups:{breakout:'Breakout',aboveMa30:'Moving averages',mansfield:'Relative strength',roc:'Momentum',volume:'Volume',overhead:'Overhead supply'},
  week:'Week',rs:'Mansfield RS',score:'Score',st:'Stage',noData:'Needs more than 30 weekly bars.',noBench:'No index data, so relative strength is left empty.',
  note:'The stage follows Weinstein\'s rules on weekly bars; the score is Penny\'s own reading of Weinstein\'s stage analysis. The lengths and thresholds are Penny\'s, so the score can differ from other services.',chartRs:'Mansfield RS',chartScore:'Score'}
};
const T=()=>TEXT[language==='en'?'en':'ko'];
const CACHE=new WeakMap();
// 3.3.22: the 스테이지 단계 박스 colours (1 sky blue, 2 green, 3 orange, 4 red)
const STAGE_BG=['transparent','rgba(26,163,232,.18)','rgba(46,184,79,.17)','rgba(245,154,27,.18)','rgba(229,57,53,.17)'];
const STAGE_BAND=['transparent','rgba(26,163,232,.11)','rgba(46,184,79,.10)','rgba(245,154,27,.11)','rgba(229,57,53,.10)'];
const STAGE_FG=['#a1a1aa','#4fc0f5','#4fd474','#f8b04a','#f26b67'];
const scoreColor=s=>s>=8?'#16a34a':s>=6?'#65a30d':s>=4?'#ca8a04':s>=2?'#ea580c':'#dc2626';

export const WEEKLY_STAGE_CSS=`
.ws-block{margin:14px 0 4px;padding:12px;border:1px solid #2e2e33;border-radius:10px;background:#141417}
.ws-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ws-head strong{font-size:13px;color:#e4e4e7}
.ws-chg{margin-left:auto;font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid #3f3f46;color:#a1a1aa}.ws-chg.up{color:#4ade80;border-color:#166534}.ws-chg.down{color:#f87171;border-color:#7f1d1d}
.ws-cells{display:grid;grid-template-columns:repeat(11,1fr);gap:3px;margin:10px 0 6px}.ws-cells span{text-align:center;padding:4px 0;border-radius:4px;background:#1f1f23;color:#71717a;font-size:12px}.ws-cells span.on{color:#fff;font-weight:700}
.ws-stage{display:flex;align-items:baseline;gap:8px;margin:4px 0 8px}.ws-stage b{font-size:15px}.ws-stage small{color:#a1a1aa}
.ws-chart{display:block;width:100%;height:300px;border-radius:6px;background:#0f0f12}
.ws-rows{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:2px}#verdictTab .ws-rows li{display:flex;gap:8px;align-items:baseline;padding-left:0}#verdictTab .ws-rows li::before{content:none;display:none}.ws-rows li i{font-style:normal;width:14px;text-align:center;color:#ef4444}.ws-rows li.ok i{color:#4ade80}.ws-rows li.ok{color:#e4e4e7}.ws-rows li{color:#8b8b93}.ws-rows li em{margin-left:auto;font-style:normal;font-size:11px;color:#71717a}
.ws-table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12px}.ws-table th,.ws-table td{padding:4px 6px;text-align:center;border-bottom:1px solid #26262b}.ws-table th{color:#a1a1aa;font-weight:600}.ws-table td:first-child,.ws-table th:first-child{text-align:left}
.ws-note{color:#71717a;font-size:11px;margin:8px 0 0}
`;

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const stageText=w=>w&&w.stage?w.stage+(w.sub||''):'-';
const dateText=t=>{const d=new Date(t*1000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};

/** The weekly stage of a 판정 bundle, cached beside the bundle (not on it: the 판정 history saves the bundle). */
export function weeklyStageOf(data){
 if(!data?.bars?.length)return null;
 let r=CACHE.get(data);if(r)return r;
 const own=data.index?.bars&&data.index.symbol!==data.symbol?data.index.bars:null;
 r=weeklyStage(data.bars,own);CACHE.set(data,r);return r;
}
/** The block for one judged symbol: data = the 판정 bundle ({bars, index:{symbol,bars}}). Cached on the bundle. */
export function weeklyStageBlock(data){
 const t=T(),box=el('section','ws-block');
 if(!data?.bars?.length)return null;
 const r=weeklyStageOf(data);
 const head=el('div','ws-head');head.append(el('strong',null,t.title));box.append(head);
 const w=r.last;
 if(!w){box.append(el('p','ws-note',t.noData));return box;}
 const chg=el('span','ws-chg'+(r.change>0?' up':r.change<0?' down':''),(r.change>0?t.rising+' +':r.change<0?t.falling+' ':t.flat)+(r.change||''));head.append(chg);
 const cells=el('div','ws-cells');for(let i=0;i<=10;i++){const c=el('span',i===w.score?'on':'',String(i));if(i===w.score)c.style.background=scoreColor(i);cells.append(c);}box.append(cells);
 const st=el('div','ws-stage'),b=el('b',null,t.stage[w.stage]+(w.sub?' ('+t.fresh+')':''));b.style.color=STAGE_FG[w.stage];st.append(b,el('small',null,t.weeks(w.weeksIn)+' · '+w.score+'/10'));box.append(st);
 const canvas=el('canvas','ws-chart');box.append(canvas);
 const draw=()=>drawChart(canvas,r);requestAnimationFrame(draw);
 if(typeof ResizeObserver==='function'){let lastW=0;new ResizeObserver(()=>{if(canvas.clientWidth!==lastW){lastW=canvas.clientWidth;draw();}}).observe(canvas);}
 const ul=el('ul','ws-rows');
 for(const k of WEEKLY_ROWS){const v=w.rows[k],li=el('li',v===true?'ok':'');li.append(el('i',null,v===true?'✓':v===false?'✕':'–'),el('span',null,t.rows[k]));if(t.groups[k])li.append(el('em',null,t.groups[k]));ul.append(li);}
 box.append(ul);
 if(!r.hasBench)box.append(el('p','ws-note',t.noBench));
 const table=el('table','ws-table'),hr=el('tr');for(const h of [t.week,t.rs,t.score,t.st])hr.append(el('th',null,h));const thead=el('thead');thead.append(hr);const tb=el('tbody');
 for(const x of r.weeks.filter(q=>q.stage!=null).slice(-8).reverse()){
  const tr=el('tr'),rs=el('td',null,x.mrs==null?'-':x.mrs.toFixed(2)),sc=el('td',null,String(x.score)),sg=el('td',null,stageText(x));
  rs.style.color=x.mrs==null?'':x.mrs>=0?'#4ade80':'#f87171';sc.style.background=scoreColor(x.score)+'55';sg.style.background=STAGE_BG[x.stage];sg.style.color=STAGE_FG[x.stage];
  tr.append(el('td',null,dateText(x.time)),rs,sc,sg);tb.append(tr);
 }
 table.append(thead,tb);box.append(table,el('p','ws-note',t.note));
 return box;
}

function drawChart(canvas,r){
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
 const dpr=window.devicePixelRatio||1;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
 const g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 const weeks=r.weeks.slice(-104),n=weeks.length;if(n<2)return;
 const padR=44,plotW=W-padR-4,x=i=>4+(i+0.5)*plotW/n,bw=Math.max(1,plotW/n*0.6);
 const top=[6,H*0.6],mid=[H*0.6+6,H*0.8],bot=[H*0.8+6,H-6];
 // stage backgrounds across all three panes
 for(let i=0;i<n;i++){const s=weeks[i].stage;if(!s)continue;g.fillStyle=STAGE_BAND[s];g.fillRect(4+i*plotW/n,0,plotW/n+0.5,H);}
 // price (log scale), candles, 10-week (dotted) and 30-week lines
 let lo=Infinity,hi=-Infinity;for(const w of weeks){lo=Math.min(lo,w.low);hi=Math.max(hi,w.high);}
 if(!(lo>0))lo=Math.max(1e-9,Math.min(...weeks.map(w=>w.close)));const L=v=>Math.log(Math.max(v,1e-9)),y=v=>top[1]-(L(v)-L(lo))/(L(hi)-L(lo)||1)*(top[1]-top[0]);
 for(let i=0;i<n;i++){const w=weeks[i],up=w.close>=w.open;g.strokeStyle=g.fillStyle=up?'#22c55e':'#ef4444';g.beginPath();g.moveTo(x(i),y(w.high));g.lineTo(x(i),y(w.low));g.stroke();const a=y(Math.max(w.open,w.close)),b=y(Math.min(w.open,w.close));g.fillRect(x(i)-bw/2,a,bw,Math.max(1,b-a));}
 const line=(key,color,dash,yy)=>{g.strokeStyle=color;g.setLineDash(dash);g.lineWidth=1.3;g.beginPath();let on=false;for(let i=0;i<n;i++){const v=weeks[i][key];if(v==null){on=false;continue;}on?g.lineTo(x(i),yy(v)):g.moveTo(x(i),yy(v));on=true;}g.stroke();g.setLineDash([]);g.lineWidth=1;};
 line('ma10','#a1a1aa',[2,3],y);line('ma30','#60a5fa',[],y);
 g.fillStyle='#a1a1aa';g.font='10px system-ui,sans-serif';g.textAlign='left';
 for(const v of [hi,Math.sqrt(hi*lo),lo])g.fillText(v>=1000?Math.round(v).toLocaleString():v.toPrecision(4),W-padR+4,y(v)+3);
 // Mansfield RS area around zero
 const rs=weeks.map(w=>w.mrs).filter(v=>v!=null);
 if(rs.length){const m=Math.max(1,...rs.map(Math.abs)),yr=v=>(mid[0]+mid[1])/2-v/m*(mid[1]-mid[0])/2,z=yr(0);
  g.strokeStyle='#3f3f46';g.beginPath();g.moveTo(4,z);g.lineTo(4+plotW,z);g.stroke();
  for(let i=0;i<n;i++){const v=weeks[i].mrs;if(v==null)continue;g.fillStyle=v>=0?'rgba(74,222,128,.45)':'rgba(248,113,113,.45)';const yy=yr(v);g.fillRect(x(i)-plotW/n/2,Math.min(z,yy),plotW/n+0.5,Math.abs(yy-z));}
  g.fillStyle='#a1a1aa';g.fillText(T().chartRs,8,mid[0]+9);const lv=weeks.at(-1).mrs;if(lv!=null)g.fillText(lv.toFixed(1),W-padR+4,yr(lv)+3);}
 // score line 0-10 with the 4 and 8 guides
 const ys=v=>bot[1]-v/10*(bot[1]-bot[0]);
 g.setLineDash([3,3]);for(const [v,c] of [[8,'#166534'],[4,'#7f1d1d']]){g.strokeStyle=c;g.beginPath();g.moveTo(4,ys(v));g.lineTo(4+plotW,ys(v));g.stroke();}g.setLineDash([]);
 line('score','#e4e4e7',[],ys);g.fillStyle='#a1a1aa';g.fillText(T().chartScore,8,bot[0]+9);g.fillText(String(weeks.at(-1).score),W-padR+4,ys(weeks.at(-1).score)+3);
 g.strokeStyle='#26262b';for(const yy of [mid[0]-3,bot[0]-3]){g.beginPath();g.moveTo(0,yy);g.lineTo(W,yy);g.stroke();}
}
