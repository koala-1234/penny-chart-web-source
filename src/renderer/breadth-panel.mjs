// 3.3.40 (user): 시장 폭 신호 (market breadth signals) dock tab. One row per signal: its state, the key numbers and the last three dates.
// The counts come from the main process (breadth-universe.cjs, stored daily bars of the S&P 1500 / 500, no network); the rules live in
// breadth-signals.mjs. A signal that fires on the newest finished session sends one desktop alert per signal and date (tossDesk.notifyAlert,
// the same path as price alerts), switchable per signal.
// The strings live here so the module stands alone (like insight-panel.mjs).
import {computeBreadthSignals,ZBT,NHNL} from './breadth-signals.mjs';
const EN=(document.documentElement?.lang||'').startsWith('en');
const UNIVERSE_KEY='desktop.breadth.universe.v1',ALERT_KEY='desktop.breadth.alerts.v1',SENT_KEY='desktop.breadth.sent.v1';
// McClellan and net new highs cross zero dozens of times a year: shown, but not alerted unless switched on
const ALERT_DEFAULT={zbt:true,mco:false,ho:true,titanic:true,div:true,nhnl:false},alertOn=(on,id)=>on[id]??ALERT_DEFAULT[id]??true;
const CHECK_EVERY=30*60*1000,FIRST_CHECK=90*1000,FRESH_DAYS=4;
const S=EN?{
 title:'Market breadth signals',universe:{sp1500:'S&P 1500',sp500:'S&P 500'},refresh:'Refresh',loading:'Counting the stored daily bars… (the first count of the week takes a few minutes)',
 empty:'No breadth data. Download the S&P 500 / MidCap 400 / SmallCap 600 daily bars first (History download).',error:'Could not read the breadth data: ',
 asOf:(d,n,u)=>`${d} · ${u} · ${n} sessions`,recent:'Recent',none:'none yet',alert:'Alert',open:'Show on chart',
 note:'Counted from S&P stocks stored on this computer, not NYSE issues, so dates can differ from the published signals.',
 names:{zbt:'ZBT (breadth thrust)',mco:'McClellan oscillator',ho:'Hindenburg Omen',titanic:'Titanic syndrome',div:'A/D line divergence',nhnl:'New highs − new lows'},
 kinds:{bull:'up',bear:'down'},confirmed:'confirmed',
 state:{fired:'Signal today',recent:'Recent signal',quiet:'Quiet',armed:n=>`Oversold – thrust needed within ${n} sessions`,above:'Above zero (buyers)',below:'Below zero (sellers)',
  warn:u=>`Warning until ${u}`,watch:n=>`SPY 52-week high ${n} sessions ago – watching`,div:'SPY at a 3-month high, A/D line is not',pos:'More new highs',neg:'More new lows'},
 value:{zbt:v=>`EMA ${v.ema.toFixed(3)}  (${ZBT.low} → ${ZBT.high})`,mco:v=>`${sign(v.mco,1)} · summation ${Math.round(v.msi).toLocaleString()}`,hl:v=>`new highs ${v.nh} · new lows ${v.nl}`,
  div:v=>`A/D line ${Math.round(v.adlOff).toLocaleString()} from its 3-month high`,nhnl:v=>`${NHNL.avg}-day average ${sign(v.avg,1)} (today ${sign(v.net,0)})`},
 help:{zbt:'Each day: advancing ÷ (advancing + declining), smoothed with a 10-day EMA. Fires when the EMA was at or below 0.40 (oversold) and climbs to 0.615 or above within 10 sessions: broad buying suddenly replacing a weak market. Rare; it has often come near the start of a rally.',
  mco:'19-day EMA minus 39-day EMA of (advancing − declining) ÷ (advancing + declining) × 1000. Above zero: buyers lead; below zero: sellers lead. The summation index adds the oscillator up for the medium-term trend.',
  ho:'Fires when on one day: new 52-week highs and new lows are each at least 2.2% of the stocks, highs are no more than twice the lows, SPY is above its close 50 sessions ago, and the McClellan oscillator is negative. A 30-session warning follows; a second trigger within 36 sessions confirms it. It warns that stocks are splitting apart in a rising market, and gives many false alarms.',
  titanic:'Fires when new 52-week lows outnumber new highs within 7 sessions after SPY makes a 52-week closing high: the index is at a high while more stocks break down underneath.',
  div:'A/D line = running total of (advancing − declining). Fires when SPY closes at a 3-month high while the A/D line stays under its own 3-month high, set at least 10 sessions earlier: a few large stocks lift the index without the rest.',
  nhnl:'New 52-week highs minus new lows each day; marks when its 10-day average crosses zero. Positive: healthy breadth; negative: weak breadth.'},
 more:'More',
 data:{title:'Data check',ok:'OK',weak:'Incomplete',pending:'Shown after the next count.',
  members:(n,r,m)=>`${r} of ${n} listed stocks have stored daily bars`+(m?` · ${m} without`:''),current:(c,r,d)=>`${c} of ${r} reach the newest session (${d})`,
  stale:n=>`Behind (${n}): `,partial:(d,n,u)=>`${d} left out: only ${n} of about ${u} stocks have that session yet`,missing:'No stored bars: ',more:n=>` and ${n} more`,range:(a,b,c)=>`Counted ${a} → ${b}`+(c?` · new highs / lows from ${c}`:''),
  built:(a,b)=>`Counted ${a}`+(b?` · full count ${b}`:''),head:['Date','Adv','Dec','Unch','NH','NL','SPY'],
  hint:'Download the S&P 500 / 400 / 600 daily bars in History download to fill the gaps.'},
 alertTitle:(name,u)=>`${u} · ${name}`,
 alertMsg:{zbt:'Zweig Breadth Thrust: advance ratio EMA from 0.40 or below to 0.615 or above within 10 sessions',mco:k=>`McClellan oscillator crossed ${k==='bull'?'above':'below'} zero`,
  ho:'Hindenburg Omen: many new highs and new lows on a rising market (30-session warning)',titanic:'Titanic syndrome: new lows outnumber new highs right after a 52-week high',
  div:'A/D line divergence: SPY at a 3-month high without the A/D line',nhnl:k=>`Net new highs turned ${k==='bull'?'positive':'negative'}`}
}:{
 title:'시장 폭 신호',universe:{sp1500:'S&P 1500',sp500:'S&P 500'},refresh:'갱신',loading:'저장된 일봉으로 세는 중… (주 1회 전체 계산은 몇 분 걸립니다)',
 empty:'등락 데이터가 없습니다. 과거 데이터 받기에서 S&P 500 · 미드캡 400 · 스몰캡 600 일봉을 먼저 받아 주세요.',error:'등락 데이터를 읽지 못했습니다: ',
 asOf:(d,n,u)=>`${d} 기준 · ${u} · ${n}거래일`,recent:'최근',none:'아직 없음',alert:'알림',open:'차트에 켜기',
 note:'NYSE 종목이 아니라 이 컴퓨터에 저장된 S&P 종목으로 셉니다. 발표된 신호와 날짜가 다를 수 있습니다.',
 names:{zbt:'ZBT (브레드스 스러스트)',mco:'맥클렐런 오실레이터',ho:'힌덴부르크 오멘',titanic:'타이타닉 신드롬',div:'등락선 다이버전스',nhnl:'신고가 − 신저가'},
 kinds:{bull:'상승',bear:'하락'},confirmed:'확인',
 state:{fired:'오늘 신호',recent:'최근 신호',quiet:'평상',armed:n=>`과매도 – ${n}거래일 안에 스러스트 대기`,above:'0 위 (매수 우위)',below:'0 아래 (매도 우위)',
  warn:u=>`${u}까지 경고`,watch:n=>`SPY 52주 고점 ${n}거래일 전 – 감시 중`,div:'SPY는 3개월 고점, 등락선은 아님',pos:'신고가 우위',neg:'신저가 우위'},
 value:{zbt:v=>`EMA ${v.ema.toFixed(3)}  (${ZBT.low} → ${ZBT.high})`,mco:v=>`${sign(v.mco,1)} · 합산 ${Math.round(v.msi).toLocaleString()}`,hl:v=>`신고가 ${v.nh} · 신저가 ${v.nl}`,
  div:v=>`등락선 3개월 고점 대비 ${Math.round(v.adlOff).toLocaleString()}`,nhnl:v=>`${NHNL.avg}일 평균 ${sign(v.avg,1)} (오늘 ${sign(v.net,0)})`},
 help:{zbt:'매일 상승 종목 ÷ (상승 + 하락)을 구해 10일 EMA로 다듬습니다. 이 값이 0.40 이하(과매도)였다가 10거래일 안에 0.615 이상으로 치솟으면 신호입니다. 약하던 시장에 갑자기 폭넓은 매수가 들어왔다는 뜻으로, 드물지만 상승장 초입에 자주 나왔습니다.',
  mco:'(상승 − 하락) ÷ (상승 + 하락) × 1000의 19일 EMA에서 39일 EMA를 뺀 값입니다. 0 위면 매수 우위, 0 아래면 매도 우위. 합산 지수는 오실레이터를 계속 더한 값으로 중기 흐름을 봅니다.',
  ho:'같은 날 ① 52주 신고가 종목과 신저가 종목이 각각 전체의 2.2% 이상 ② 신고가가 신저가의 2배 이하 ③ SPY가 50거래일 전 종가보다 높음 ④ 맥클렐런 오실레이터가 음수 — 넷 다 맞으면 발생합니다. 이후 30거래일 동안 경고이고, 36거래일 안에 한 번 더 나오면 확인입니다. 오르는 시장 안에서 종목들이 갈라진다는 경고이며 헛신호도 많습니다.',
  titanic:'SPY가 52주 종가 고점을 찍은 뒤 7거래일 안에 신저가 종목이 신고가 종목보다 많아지면 발생합니다. 지수는 고점인데 안에서는 무너지는 종목이 늘고 있다는 뜻입니다.',
  div:'등락선은 매일 (상승 − 하락)을 계속 더한 선입니다. SPY가 3개월 종가 고점을 냈는데 등락선은 10거래일 이상 전에 찍은 자기 3개월 고점 아래에 있으면 발생합니다. 소수 대형주만 지수를 끌어올리는 상황을 잡습니다.',
  nhnl:'매일 52주 신고가 종목 수 − 신저가 종목 수를 구하고, 그 10일 평균이 0을 위·아래로 넘을 때 표시합니다. 플러스면 시장 내부가 튼튼하고, 마이너스면 약합니다.'},
 more:'자세히',
 data:{title:'데이터 확인',ok:'정상',weak:'부족',pending:'다음 계산 때 표시됩니다.',
  members:(n,r,m)=>`목록 ${n}종목 중 일봉 저장 ${r}종목`+(m?` · 없음 ${m}종목`:''),current:(c,r,d)=>`최신 거래일(${d})까지 있는 종목 ${c} / ${r}`,
  stale:n=>`늦은 종목 ${n}개: `,partial:(d,n,u)=>`${d}은 아직 ${n}종목만 들어와(평소 ${u}) 계산에서 뺐습니다`,missing:'일봉 없는 종목: ',more:n=>` 외 ${n}개`,range:(a,b,c)=>`계산 기간 ${a} ~ ${b}`+(c?` · 신고가·신저가는 ${c}부터`:''),
  built:(a,b)=>`마지막 계산 ${a}`+(b?` · 전체 계산 ${b}`:''),head:['날짜','상승','하락','보합','신고가','신저가','SPY'],
  hint:'과거 데이터 받기에서 S&P 500 · 400 · 600 일봉을 받으면 채워집니다.'},
 alertTitle:(name,u)=>`${u} · ${name}`,
 alertMsg:{zbt:'츠바이크 브레드스 스러스트: 상승 비율 EMA가 10거래일 안에 0.40 이하에서 0.615 이상으로',mco:k=>`맥클렐런 오실레이터 0선 ${k==='bull'?'상향':'하향'} 돌파`,
  ho:'힌덴부르크 오멘: 오르는 시장에서 신고가·신저가 동시 다발 (30거래일 경고)',titanic:'타이타닉 신드롬: 52주 고점 직후 신저가가 신고가보다 많음',
  div:'등락선 다이버전스: SPY는 3개월 고점인데 등락선은 못 따라감',nhnl:k=>`순신고가 ${k==='bull'?'플러스':'마이너스'} 전환`}
};
function sign(v,d){if(!Number.isFinite(v))return '-';return (v>0?'+':'')+v.toFixed(d);}
const STYLE=`
#breadthTab{margin:14px 0 0;padding:4px 4px 14px;color:var(--text,#d4d4d8);font-size:12px;line-height:1.5}
#breadthTab .bs-head{display:flex;align-items:center;gap:6px;margin:0 0 4px}
#breadthTab .bs-head h3{margin:0;font-size:13px;font-weight:600;flex:1}
#breadthTab .bs-head select,#breadthTab .bs-head button{font:inherit;font-size:11px;background:var(--panel,#141416);color:inherit;border:1px solid var(--line,#2a2a2e);border-radius:6px;padding:2px 6px}
#breadthTab .bs-meta{color:var(--muted,#85858b);font-size:11px;margin:0 0 8px}
#breadthTab .bs-row{border:1px solid var(--line,#2a2a2e);border-radius:10px;background:var(--panel,#141416);padding:8px 10px;margin:0 0 6px}
#breadthTab .bs-top{display:flex;align-items:center;gap:6px}
#breadthTab .bs-name{font-weight:600;flex:1;min-width:0}
#breadthTab .bs-badge{flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis}
#breadthTab .bs-badge{font-size:11px;border-radius:999px;padding:1px 8px;background:#3f3f46;color:#e4e4e7;white-space:nowrap}
#breadthTab .bs-row[data-tone=bull] .bs-badge{background:rgba(46,184,79,.18);color:#4ade80}
#breadthTab .bs-row[data-tone=bear] .bs-badge{background:rgba(229,57,53,.18);color:#f87171}
#breadthTab .bs-row[data-fresh=true]{border-color:#f59e0b}
#breadthTab .bs-value{color:var(--muted,#a1a1aa);margin:3px 0 0;font-variant-numeric:tabular-nums}
#breadthTab .bs-events{display:flex;flex-wrap:wrap;gap:4px 10px;margin:4px 0 0;font-size:11px;color:var(--muted,#85858b)}
#breadthTab .bs-events b{font-weight:500}
#breadthTab .bs-events .bull{color:#4ade80}#breadthTab .bs-events .bear{color:#f87171}
#breadthTab .bs-tools{display:flex;gap:8px;align-items:center;margin:5px 0 0;font-size:11px;color:var(--muted,#85858b)}
#breadthTab .bs-tools label{display:inline-flex;gap:4px;align-items:center;cursor:pointer;white-space:nowrap;width:auto;margin:0;padding:0}
#breadthTab .bs-tools input{width:auto;height:auto;margin:0;flex:none}
#breadthTab .bs-tools button{font:inherit;background:none;border:none;color:#60a5fa;cursor:pointer;padding:0}
#breadthTab .bs-help{margin:4px 0 0;font-size:11px;color:var(--muted,#a1a1aa)}
#breadthTab .bs-help summary{cursor:pointer;color:#60a5fa;width:max-content}
#breadthTab .bs-help p{margin:3px 0 2px;line-height:1.55}
#breadthTab .bs-help button{font:inherit;background:none;border:none;color:#60a5fa;cursor:pointer;padding:0}
#breadthTab .bs-data{border:1px solid var(--line,#2a2a2e);border-radius:10px;background:var(--panel,#141416);padding:6px 10px;margin:0 0 8px;font-size:11px;color:var(--muted,#a1a1aa)}
#breadthTab .bs-data summary{cursor:pointer;color:var(--text,#d4d4d8);font-weight:600;font-size:12px}
#breadthTab .bs-data summary .bs-badge{margin-left:6px;font-weight:500}
#breadthTab .bs-data[data-ok=true] summary .bs-badge{background:rgba(46,184,79,.18);color:#4ade80}
#breadthTab .bs-data[data-ok=false] summary .bs-badge{background:rgba(245,158,11,.18);color:#fbbf24}
#breadthTab .bs-data p{margin:3px 0}
#breadthTab .bs-data table{border-collapse:collapse;margin:4px 0 0;font-variant-numeric:tabular-nums}
#breadthTab .bs-data th,#breadthTab .bs-data td{padding:1px 8px 1px 0;text-align:right;font-weight:400}
#breadthTab .bs-data th:first-child,#breadthTab .bs-data td:first-child{text-align:left}
#breadthTab .bs-note{color:var(--muted,#71717a);font-size:11px;margin:8px 2px 0}
`;
const read=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d;}catch{return d;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const daysBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const nyToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

function stateOf(s){
 const v=s.value||{};
 if(s.fresh)return S.state.fired;
 switch(s.id){
  case 'zbt':return v.armed?S.state.armed(v.left):s.tone==='bull'?S.state.recent:S.state.quiet;
  case 'mco':return v.mco>0?S.state.above:S.state.below;
  case 'ho':return v.active?S.state.warn(v.until)+(v.confirmed?' · '+S.confirmed:''):S.state.quiet;
  case 'titanic':return s.tone==='bear'?S.state.recent:v.watching?S.state.watch(v.sinceHigh):S.state.quiet;
  case 'div':return s.tone==='bear'?S.state.recent:v.spyAtHigh&&v.adlOff<0?S.state.div:S.state.quiet;
  case 'nhnl':return v.avg>0?S.state.pos:v.avg<0?S.state.neg:S.state.quiet;
 }
 return '';
}
function valueOf(s){const v=s.value||{};try{switch(s.id){case 'zbt':return S.value.zbt(v);case 'mco':return S.value.mco(v);case 'ho':case 'titanic':return S.value.hl(v);case 'div':return S.value.div(v);case 'nhnl':return S.value.nhnl(v);}}catch{}return '';}
const messageOf=(s,e)=>{const m=S.alertMsg[s.id];return typeof m==='function'?m(e.kind):m;};
// signals with one fixed direction say only the date; McClellan / net new highs also say which way
const LINK_ID={zbt:'breadthZbt',mco:'breadthMco',ho:'breadthHo',titanic:'breadthTitanic',div:'breadthDiv',nhnl:'breadthNhnl'};
const fmtTime=ms=>ms?new Date(ms).toLocaleString(EN?'en-US':'ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'-';
const twoWay=id=>id==='mco'||id==='nhnl';

// alerts:false = a second copy (the Compass page): it shows the signals, the side tab in the main window sends the alerts
export function createBreadthPanel(parking,{alerts:sends=true}={}){
 const agent=()=>window.agentBridge||(window.parent!==window&&window.parent.agentBridge)||null;
 const style=document.createElement('style');style.textContent=STYLE;document.head.append(style);
 const section=el('section','dock-tool-view');section.id='breadthTab';section.hidden=true;section.setAttribute('aria-label',S.title);parking.append(section);
 const head=el('div','bs-head'),title=el('h3','',S.title),pick=el('select'),again=el('button','',S.refresh);
 for(const k of ['sp1500','sp500'])pick.add(new Option(S.universe[k],k));pick.value=read(UNIVERSE_KEY,'sp1500')==='sp500'?'sp500':'sp1500';
 head.append(title,pick,again);
 const meta=el('div','bs-meta'),data=el('details','bs-data'),list=el('div','bs-list'),note=el('p','bs-note',S.note);data.hidden=true;
 section.append(head,meta,data,list,note);
 let raw=null,result=null,busy=false,error='',loadedAt=0;const openHelp=new Set();
 const alerts=()=>read(ALERT_KEY,{});
 // 데이터 확인 (user): which stocks the counts rest on, how current they are, the last sessions' raw counts
 function paintData(){
  const open=data.open;data.replaceChildren();data.hidden=!raw;if(!raw)return;
  const c=raw.coverage,days=raw.days||[],D=S.data,sum=el('summary','',D.title),badge=el('span','bs-badge');sum.append(badge);data.append(sum);data.open=open;
  if(!c){badge.textContent='-';data.dataset.ok='';data.append(el('p','',D.pending));}
  else{const ok=c.members>0&&c.read>=c.members*0.95&&c.current>=c.read*0.95;data.dataset.ok=String(ok);badge.textContent=ok?D.ok:D.weak;
   data.append(el('p','',D.members(c.members,c.read,c.missingCount)),el('p','',D.current(c.current,c.read,c.lastDay||'-')));
   if(c.partial)data.append(el('p','',D.partial(...c.partial)));
   if(c.staleCount)data.append(el('p','',D.stale(c.staleCount)+c.stale.map(([sy,d])=>sy+' '+d.slice(5)).join(', ')+(c.staleCount>c.stale.length?D.more(c.staleCount-c.stale.length):'')));
   if(c.missingCount)data.append(el('p','',D.missing+c.missing.join(', ')+(c.missingCount>c.missing.length?D.more(c.missingCount-c.missing.length):'')));
   if(!ok)data.append(el('p','',D.hint));}
  if(days.length){const nhFrom=days.find(x=>Number.isFinite(x[4]))?.[0];data.append(el('p','',D.range(days[0][0],days.at(-1)[0],nhFrom!==days[0][0]?nhFrom:null)));}
  data.append(el('p','',D.built(fmtTime(raw.builtAt),raw.fullAt&&raw.fullAt!==raw.builtAt?fmtTime(raw.fullAt):null)));
  if(days.length){const t=el('table'),hr=el('tr');for(const h of D.head)hr.append(el('th','',h));t.append(hr);
   for(const x of days.slice(-5).reverse()){const tr=el('tr');[x[0],x[1],x[2],x[3],x[4]??'-',x[5]??'-',Number.isFinite(x[6])?x[6].toFixed(2):'-'].forEach(v=>tr.append(el('td','',String(v))));t.append(tr);}
   data.append(t);}
 }
 function paint(){
  list.replaceChildren();paintData();
  // nothing asked yet (the first check runs 90 s after start): loading, not "no data"
  if(!result&&!error){meta.textContent=S.loading;return;}
  if(error&&!result){meta.textContent=S.error+error;return;}
  if(!result||!result.count){meta.textContent=S.empty;return;}
  meta.textContent=S.asOf(result.asOf,result.count,S.universe[pick.value])+(busy?' · '+S.loading:'');
  const on=alerts();
  for(const s of result.signals){
   const row=el('div','bs-row');row.dataset.tone=s.tone;row.dataset.fresh=String(!!s.fresh);row.dataset.signal=s.id;
   const top=el('div','bs-top');top.append(el('span','bs-name',S.names[s.id]),el('span','bs-badge',stateOf(s)));
   const ev=el('div','bs-events');ev.append(el('span','',S.recent+':'));
   const last=s.events.slice(-3).reverse();
   if(!last.length)ev.append(el('span','',S.none));
   for(const e of last){const b=el('b',e.kind,e.date+(twoWay(s.id)?' '+S.kinds[e.kind]:'')+(e.confirmed?' ('+S.confirmed+')':''));ev.append(b);}
   const tools=el('div','bs-tools'),lab=el('label'),box=el('input');box.type='checkbox';box.checked=alertOn(on,s.id);
   box.onchange=()=>{const a=alerts();a[s.id]=box.checked;write(ALERT_KEY,a);};lab.append(box,document.createTextNode(S.alert));tools.append(lab);
   const id=null;
   if(id){const b=el('button','',S.open);b.onclick=()=>{void window.agentBridge?.run?.('add_indicator',{indicatorId:id,allowDuplicate:false}).catch(()=>{});};tools.append(b);}
   const help=el('details','bs-help'),hs=el('summary','',EN?'What is this':'설명'),more=el('button','',S.more+' ↗');help.dataset.signal=s.id;
   more.onclick=()=>{void window.tossDesk?.openLink?.({id:LINK_ID[s.id]})?.catch?.(()=>{});};const hp=el('p','',S.help[s.id]);hp.append(' ',more);help.append(hs,hp);
   if(openHelp.has(s.id))help.open=true;help.ontoggle=()=>{help.open?openHelp.add(s.id):openHelp.delete(s.id);};
   row.append(top,el('div','bs-value',valueOf(s)),ev,tools,help);list.append(row);
  }
 }
 // one alert per signal and date, only for a signal on the newest finished session (not older than a few days)
 function notify(){
  if(!result?.asOf||daysBetween(result.asOf,nyToday())>FRESH_DAYS)return;
  const on=alerts(),sent=read(SENT_KEY,{}),u=S.universe[pick.value];let changed=false;
  for(const s of result.signals){
   if(!s.fresh||!alertOn(on,s.id))continue;const e=s.latest,key=pick.value+'|'+s.id+'|'+e.date;if(sent[key])continue;sent[key]=Date.now();changed=true;
   void window.tossDesk?.notifyAlert?.({provider:'breadth',alertId:'breadth:'+s.id,symbol:u,interval:'1d',time:Math.floor(Date.parse(e.date+'T21:00:00Z')/1000),
    title:S.alertTitle(S.names[s.id],u),message:messageOf(s,e),fingerprint:key})?.catch?.(()=>{});
  }
  if(changed){const keep=Object.entries(sent).sort((a,b)=>b[1]-a[1]).slice(0,200);write(SENT_KEY,Object.fromEntries(keep));}
 }
 async function load(){
  if(busy)return;busy=true;error='';paint();
  try{const r=await window.tossDesk?.breadth?.({universe:pick.value});if(!r?.ok)throw Error(r?.error?.message||'no bridge');raw=r.data||null;result=computeBreadthSignals(r.data?.days||[]);loadedAt=Date.now();if(sends)notify();}
  catch(e){error=String(e?.message||e).slice(0,160);}
  finally{busy=false;paint();}
 }
 pick.onchange=()=>{write(UNIVERSE_KEY,pick.value);result=null;raw=null;void load();};
 again.onclick=()=>void load();
 // the alerts work with the tab closed too: a first check shortly after start, then every 30 minutes (the main process caches the counts per day)
 if(sends)setTimeout(()=>void load(),FIRST_CHECK);
 // the tab in view: read now (the counts are cached per day in the main process, so this is quick after the first count)
 try{new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&!result&&!busy)void load();}).observe(section);}catch{}
 setInterval(()=>{if((sends||section.getClientRects().length)&&Date.now()-loadedAt>=CHECK_EVERY-1000)void load();},CHECK_EVERY);
 section._dockRefresh=()=>{if(!result||Date.now()-loadedAt>CHECK_EVERY)void load();else paint();};
 paint();
 return new Map([['breadth',section]]);
}
