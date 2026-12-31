import {uiLocale} from './i18n.mjs';
import {t as l10n} from './i18n.mjs';
const ko=()=>uiLocale().startsWith('ko');
const text=(kr,en)=>ko()?kr:en;
const count=v=>Number(v||0).toLocaleString(uiLocale());
export function downloadDisplay(state={}){
 const total=Math.max(0,Number(state.total)||0),completed=Math.max(0,Math.min(total,Number(state.completed)||0));
 // A received page says nothing about whether the newest session or the required dates exist.
 const percent=total?completed/total*100:0,ready=total>0&&completed===total;
 const labels={idle:l10n('menus.6d9c8ac4b98a'),ready:l10n('ui.0ea2b7790fc0'),running:l10n('ui.838aa795c3b4'),waiting:l10n('ui.a46a2c6c1b16'),stopping:l10n('ui.27d4e5ef57c7'),paused:l10n('ui.3b69928d3bd0'),interrupted:l10n('ui.d7e1eb03743b'),complete:l10n('ui.dc4739ceb673'),partial:l10n('ui.761ce38cc500'),error:l10n('ui.c599c2318f22')};
 const summary=(labels[state.status]||state.status||l10n('ui.df72a8753dcf'))+(total?text(` · 이력 작업 ${count(completed)}/${count(total)} 완료`,` · history jobs ${count(completed)}/${count(total)} complete`):'');
 const detail=total?text(`이력 작업 완료 ${count(completed)}/${count(total)} · 미지원/건너뜀 ${count(state.skipped)} · 날짜별 확보율은 저장 자료 검사에서 확인`,`History jobs complete ${count(completed)}/${count(total)} · skipped ${count(state.skipped)} · inspect stored dates for actual coverage`):'';
 return {ready,percent,summary,detail};
}
export function backgroundJobs(state={}){
 const active=s=>['running','waiting','stopping'].includes(s?.status),jobs=[];
 if(active(state))jobs.push(text('토스','Toss')+(state.symbol?' '+state.symbol:'')+(state.status==='waiting'?text(' 재시도 대기',' retry waiting'):''));
 if(state.krMinute?.running&&state.krMinute.current)jobs.push(text('국내 1분봉','KR 1m')+' '+state.krMinute.current);
 if(active(state.alpacaDaily)&&!active(state.alpaca))jobs.push(text('알파카 일봉','Alpaca daily'));
 if(active(state.alpaca))jobs.push(text('알파카','Alpaca')+(state.alpaca.symbol?' '+state.alpaca.symbol:'')+(state.alpaca.status==='waiting'?text(' 재시도 대기',' retry waiting'):''));
 if(active(state.yahoo))jobs.push(text('야후 일봉','Yahoo daily')+(state.yahoo.symbol?' '+state.yahoo.symbol:'')+(state.yahoo.status==='waiting'?text(' 재시도 대기',' retry waiting'):''));
 const fill=state.coverageWarmup?.tasks?.find(t=>t.status==='running');if(fill)jobs.push(text('누락 보충','Filling history')+' '+fill.symbol);
 return jobs;
}
// 3.2.87: one number for "how much of the planned history is on disk", weighted by symbols per job
// (Toss market x interval lanes, Alpaca US bars, Yahoo US daily). null when no job has a target yet.
// Yahoo rechecks stored symbols every hour; once one full pass ended, its share counts as done.
const activeHistory=s=>['running','waiting','stopping'].includes(s?.status);
export function collectionPercent(state={}){
 const parts=[];
 // 3.3.7: 국내 1분봉은 minute-gap(최근 2개월)이 받는다. history-download 의 1m|KR 작업은 건너뛰므로 대신 그 진행을 센다.
 const km=state.krMinute;if(km?.total)parts.push([Math.min(1,(km.done||0)/km.total),km.total]);
 for(const [k,l] of Object.entries(state.lanes||{})){if(!l?.total||km?.total&&k==='1m|KR')continue;const done=(l.done||0)+(l.skipped||0);
  parts.push([done>=l.total?1:Number.isFinite(l.progress)?Math.max(0,Math.min(1,l.progress)):done/l.total,l.total]);}
 const a=state.alpaca;if(a?.total)parts.push([Number.isFinite(a.percent)?Math.max(0,Math.min(100,a.percent))/100:Math.min(1,((a.completed||0)+(a.skipped||0))/a.total),a.total]);
 const ad=state.alpacaDaily;if(ad?.total)parts.push([ad.lastComplete?1:Math.min(1,(ad.checked||0)/ad.total),ad.total]);   // 3.2.92: a re-check pass after a full one is not missing data
 const y=state.yahoo;if(y&&y.enabled!==false&&y.total)parts.push([y.lastComplete?1:Math.min(1,(y.checked||0)/y.total),y.total]);
 const total=parts.reduce((n,[,w])=>n+w,0);return total?parts.reduce((n,[p,w])=>n+p*w,0)/total*100:null;
}
export function connectionDisplay(state={},raw='',stats='',chart={}){
 const failed=/실패|error|끊|한도|미연결|재연결|오류|설정이 필요|fail|lost|dropped|limit|not connected|reconnect|needs? setup|required/i.test(raw);
 const ago=/(\d+)(?:초 전|s ago)/.exec(stats),fresh=ago&&Number(ago[1])<=90,sample=/샘플|sample/i.test(raw);
 const connected=!sample&&!failed&&(!!fresh||/실시간 연결|주기 갱신|체결 대기|live|real-time|refresh|waiting for trades/i.test(raw));
 const jobs=backgroundJobs(state),chartLoading=chart.status==='loading'||chart.historyStatus==='loading',loading=chartLoading||jobs.length>0;
 // Only chart progress has a defined download target. Historic queue estimates never become connection percentages.
 const progress=chart.progress??chart.percent;let percent=chartLoading&&progress!==null&&progress!==''&&progress!==undefined?Number(progress):undefined;
 if(!Number.isFinite(percent))percent=undefined;
 // 3.3.6: a polled feed (no key: Yahoo, status says 지연/delayed) is connected but not live
 const delayed=/지연|delayed/i.test(raw);
 const base=connected?(delayed?text('지연 시세','Delayed quotes'):text('실시간 연결','Live connected')):sample?text('샘플 시세','Sample prices'):failed?text('연결 오류','Connection error'):text('미연결','Not connected');
 // 3.2.87 (user request): history shows as a percentage; at 99.9 % only the live edge is left, so it turns green (tone 'done').
 const collected=collectionPercent(state),complete=collected!==null&&collected>=99.9;
 const suffix=chartLoading?text('차트 로딩','Chart loading')+(percent===undefined?'':' '+Math.max(0,Math.min(100,percent)).toFixed(1)+'%'):complete?text('과거 수집 완료','History complete'):collected!==null?text('과거 수집 ','History ')+(Math.floor(collected*10)/10).toFixed(1)+'%':jobs.length?text('과거 수집 중','Collecting history'):'';
 const label=base+(suffix?' · '+suffix:'');
 return {connected,loading:chartLoading||(loading&&!complete),collected,tone:failed?'error':chartLoading?'loading':complete&&connected?'done':loading?'loading':connected?'ok':'offline',percent,text:label,title:[raw||base,...jobs,...(chartLoading?[text('차트 자료 불러오는 중','Loading chart data')]:[])].join(' · ')};
}
