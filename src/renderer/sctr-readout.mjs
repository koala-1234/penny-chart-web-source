// 3.3.29 compact trend-rank readout for the active symbol (data from the 'market:sctr' IPC, see sctr-universe.cjs).
// Strings are inline (ko/en) until locale keys are added; colours use the app's CSS variables only.
const TEXT={
 ko:{title:'추세 순위',universe:{KOSPI:'코스피','KOSDAQ':'코스닥','US large caps':'미국 대형주'},peers:n=>`${n.toLocaleString('ko-KR')}종목 중`,coverage:p=>`보유 일봉 기준 ${p}%`,asOf:d=>`${d} 기준`,stale:'오래된 데이터',none:'일봉이 부족해 계산할 수 없습니다',pending:'코스피·코스닥·미국 대형주 순위를 오늘 처음 계산하는 중입니다(저장된 일봉을 모두 읽어 몇 분 걸릴 수 있음). 끝나면 점수가 자동으로 나옵니다.',noPeers:n=>`순위를 매길 비교 종목이 없습니다 (일봉이 저장된 종목 ${n}개). 과거 데이터 다운로드에서 코스피·코스닥·S&P 500 일봉을 받으면 순위가 나옵니다.`,chart:'차트 봉으로 계산',
  parts:{long:'장기(60%)',mid:'중기(30%)',short:'단기(10%)',aboveEma200:'200일 EMA 대비',roc125:'125일 수익률',aboveEma50:'50일 EMA 대비',roc20:'20일 수익률',ppoSlope:'PPO 히스토그램 기울기',rsi14:'RSI 14'},note:'장기 60% · 중기 30% · 단기 10% 추세 점수를 같은 시장 안에서 백분위로 바꾼 값입니다.'},
 en:{title:'Trend rank',universe:{KOSPI:'KOSPI','KOSDAQ':'KOSDAQ','US large caps':'US large caps'},peers:n=>`of ${n.toLocaleString('en-US')} stocks`,coverage:p=>`${p}% of the list has stored daily bars`,asOf:d=>`as of ${d}`,stale:'stale data',none:'Not enough daily bars to compute',pending:'Ranking the market for the first time today (reads every stored daily series; may take a few minutes). The score appears when it is done.',noPeers:n=>`No peers to rank against yet (${n} stock(s) with stored daily bars). Download KOSPI, KOSDAQ or S&P 500 daily bars in History download to get a rank.`,chart:'from chart bars',
  parts:{long:'Long (60%)',mid:'Mid (30%)',short:'Short (10%)',aboveEma200:'vs 200-day EMA',roc125:'125-day ROC',aboveEma50:'vs 50-day EMA',roc20:'20-day ROC',ppoSlope:'PPO hist. slope',rsi14:'RSI 14'},note:'Long 60% · mid 30% · short 10% trend score, ranked as a percentile within the same market.'}};
const el=(tag,style,text)=>{const e=document.createElement(tag);if(style)e.style.cssText=style;if(text!=null)e.textContent=text;return e;};
const fmt=(v,d=1,unit='')=>Number.isFinite(v)?(v>0&&unit==='%'?'+':'')+v.toFixed(d)+unit:'—';
export function renderSctr(container,data,{lang='ko'}={}){
 const T=TEXT[lang==='en'?'en':'ko'];container.replaceChildren();
 const box=el('div','display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--text);');box.className='sctr-readout';container.append(box);
 const head=el('div','display:flex;align-items:baseline;gap:8px;');box.append(head);
 head.append(el('span','color:var(--muted);',T.title));
 const unranked=data&&!Number.isFinite(data.score)&&Number.isFinite(data.raw);
 if(!data||!Number.isFinite(data.score)&&!unranked){box.append(el('div','color:var(--muted);',data?.reason&&lang!=='en'&&/too few/.test(data.reason)?T.none:data?.reason||T.none));return box;}
 if(unranked)box.append(el('div','color:var(--muted);',data.pending?T.pending:T.noPeers(Math.max(0,(data.peers||1)-1))));
 const score=data.score,tone=score>=70?'var(--up)':score<=30?'var(--down, var(--muted))':'var(--text)';
 if(!unranked)head.append(el('strong',`font-size:22px;line-height:1;color:${tone};`,score.toFixed(1)));
 const meta=[T.universe[data.universe]||data.universe];if(!unranked)meta.push(T.peers(data.peers));if(data.asOf)meta.push(T.asOf(data.asOf));if(data.source==='chart')meta.push(T.chart);
 box.append(el('div','color:var(--muted);',meta.join(' · ')));
 const warn=[];if(!unranked&&Number.isFinite(data.coverage)&&data.coverage<0.9)warn.push(T.coverage(Math.round(data.coverage*100)));if(data.stale&&!unranked)warn.push(T.stale);
 if(warn.length)box.append(el('div','color:var(--faint, var(--muted));font-size:11px;',warn.join(' · ')));
 const p=data.parts||{},grid=el('div','display:grid;grid-template-columns:auto auto;gap:1px 10px;font-size:11px;color:var(--muted);');box.append(grid);
 for(const [k,v,d,u] of [['long',p.long,1],['mid',p.mid,1],['short',p.short,1],['aboveEma200',p.aboveEma200,1,'%'],['roc125',p.roc125,1,'%'],['aboveEma50',p.aboveEma50,1,'%'],['roc20',p.roc20,1,'%'],['ppoSlope',p.ppoSlope,2],['rsi14',p.rsi14,1]]){grid.append(el('span','',T.parts[k]),el('span','text-align:right;color:var(--text);font-variant-numeric:tabular-nums;',fmt(v,d,u)));}
 box.title=T.note;return box;
}
