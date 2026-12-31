import {language} from './i18n.mjs';
// 옵션 › 정보 › 오류 기록: the errors error-log.cjs kept (newest first) and a button that copies a report to paste to the developer.
// The list is read when the card is shown and when a new error arrives; nothing is sent anywhere.
const TEXT={
 ko:{title:'오류 기록',hint:'앱에서 생긴 오류를 자동으로 모아 둡니다. 문제가 생기면 \'보고서 복사\'를 눌러 개발자에게 붙여 넣어 보내 주세요. API 키와 Windows 사용자 이름은 빼고 복사되며, 어디로도 저절로 보내지 않습니다.',
  copy:'보고서 복사',show:'기록 파일 위치',clear:'기록 지우기',confirmClear:'오류 기록을 모두 지울까요?',none:'기록된 오류가 없습니다.',count:n=>`최근 오류 ${n}건`,copied:n=>`보고서를 복사했습니다 (${n.toLocaleString()}자). 메신저나 메일에 Ctrl+V로 붙여 넣으세요.`,cleared:'기록을 지웠습니다.',times:n=>`${n}번`,more:n=>`이전 기록 ${n}건은 보고서에 들어 있습니다.`,
  source:{main:'앱 본체',window:'화면',GPU:'그래픽',Utility:'보조 작업'},detail:'자세히',
  gpu:'그래픽 호환 모드',gpuHint:'스크리너·나침반·옵션 새 창이 까맣게 나오면 켜세요. 하드웨어 가속을 끄고 앱을 다시 시작합니다.',gpuOnNow:'지금 호환 모드로 실행 중',gpuNext:'다음 실행부터 호환 모드',gpuAuto:'{day} 자동으로 켜짐({reason})',gpuSlow:'GPU를 쓰지 않아 차트 움직임이 덜 부드럽습니다',gpuRetried:'{day}에 자동으로 켜졌던 호환 모드를 끄고 GPU로 다시 실행 중'},
 en:{title:'Error log',hint:'Errors in the app are collected here. If something goes wrong, press \'Copy report\' and paste it to the developer. API keys and the Windows user name are left out, and nothing is sent anywhere on its own.',
  copy:'Copy report',show:'Show log file',clear:'Clear log',confirmClear:'Clear the whole error log?',none:'No errors recorded.',count:n=>`${n} recent ${n===1?'error':'errors'}`,copied:n=>`Report copied (${n.toLocaleString()} characters). Paste it with Ctrl+V.`,cleared:'Log cleared.',times:n=>n===1?'1 time':`${n} times`,more:n=>n===1?'1 older entry is in the report.':`${n} older entries are in the report.`,
  source:{main:'App',window:'Window',GPU:'Graphics',Utility:'Helper'},detail:'Details',
  gpu:'Graphics compatibility mode',gpuHint:'Turn on if the screener, market compass or option windows open black. Hardware acceleration is turned off and the app restarts.',gpuOnNow:'Running in compatibility mode',gpuNext:'Compatibility mode from the next start',gpuAuto:'turned on automatically {day} ({reason})',gpuSlow:'without the GPU, charts move less smoothly',gpuRetried:'Compatibility mode, turned on automatically {day}, is off again: running on the GPU'}};
const T=()=>TEXT[language==='en'?'en':'ko'];
const SHOWN=20;
export function initErrorReport(panel){
 if(!panel||panel.querySelector('.error-report'))return;
 const api=window.tossDesk,X=T(),el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const sec=el('section','op-sec error-report'),head=el('h3',null,X.title),badge=el('span','err-badge');head.append(badge);
 const row=el('div','op-row err-actions'),copy=el('button','err-copy',X.copy),show=el('button',null,X.show),clear=el('button',null,X.clear),status=el('span','err-status');
 for(const b of [copy,show,clear])b.type='button';status.setAttribute('role','status');row.append(copy,show,clear,status);
 const list=el('ol','err-list'),style=el('style');
 style.textContent=`.error-report h3{display:flex;align-items:center;gap:8px}.error-report .err-badge{padding:1px 8px;border-radius:999px;background:#3a1f1f;color:#ff8b8b;font-size:11.5px;font-weight:600}.error-report .err-badge:empty{display:none}
.error-report .err-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.error-report .err-copy{font-weight:600}.error-report .err-status{color:#9fc4ff;font-size:12px}
.error-report .err-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:360px;overflow:auto}
.error-report .err-list li{padding:8px 10px;border:1px solid #2c2c2c;border-radius:8px;background:#171717}
.error-report .err-meta{display:flex;flex-wrap:wrap;gap:6px;color:#8f8f8f;font-size:11.5px}.error-report .err-meta b{color:#cfcfcf;font-weight:600}.error-report .err-meta .n{color:#f0d36b}
.error-report .err-msg{margin-top:3px;color:#e6e6e6;font-size:12.5px;overflow-wrap:anywhere}
.error-report details{margin-top:4px}.error-report summary{color:#8f8f8f;font-size:11.5px;cursor:pointer}.error-report pre{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;color:#a9a9a9;font-size:11px;max-height:160px;overflow:auto}
.error-report .err-none{color:#8f8f8f}
.error-report .err-gpu{display:flex;align-items:center;gap:8px;margin-top:12px;cursor:pointer}.error-report .err-gpu input{width:auto;margin:0}.error-report .err-gpu-state{color:#f0d36b;font-size:11.5px}.error-report .err-gpu-hint{margin-top:2px}`;
 // 그래픽 호환 모드 (gpu-safe.cjs): changing it restarts the app
 const gpuRow=el('label','err-gpu'),gpuBox=el('input'),gpuState=el('span','err-gpu-state');gpuBox.type='checkbox';gpuRow.append(gpuBox,el('b',null,X.gpu),gpuState);
 gpuBox.onchange=async()=>{gpuBox.disabled=true;await api.gpuSetSafe?.(gpuBox.checked);};
 api.gpuSafe?.().then(r=>{if(!r?.ok)return gpuRow.remove();gpuBox.checked=r.data.next;const d=r.data,day=ms=>{const t=new Date(ms);return (t.getMonth()+1)+'/'+t.getDate();};gpuState.textContent=d.active?X.gpuOnNow:d.next?X.gpuNext:'';if((d.active||d.next)&&d.at&&d.manual!==true&&!/옵션에서 직접|Set manually/.test(d.reason||''))gpuState.textContent+=' · '+X.gpuAuto.replace('{day}',day(d.at)).replace('{reason}',String(d.reason||'').slice(0,60));if(d.active)gpuState.textContent+=' · '+X.gpuSlow;if(!d.active&&!d.next&&d.retried?.retriedAt)gpuState.textContent=X.gpuRetried.replace('{day}',day(d.retried.at||d.retried.retriedAt));}).catch(()=>gpuRow.remove());
 sec.append(style,head,el('p','hint',X.hint),row,list,gpuRow,el('p','hint err-gpu-hint',X.gpuHint));panel.append(sec);
 const z=n=>String(n).padStart(2,'0'),when=ms=>{const d=new Date(ms);return `${d.getMonth()+1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;};
 async function paint(){
  let items=[];try{const r=await api.errorsList();if(r?.ok)items=r.data||[];}catch{}
  badge.textContent=items.length?String(items.length):'';list.replaceChildren();clear.disabled=!items.length;
  if(!items.length){list.append(el('li','err-none',X.none));return;}
  for(const x of items.slice(0,SHOWN)){
   const li=el('li'),meta=el('div','err-meta');meta.append(el('span',null,when(x.at)),el('b',null,X.source[x.source]||x.source),el('span',null,x.kind));if(x.page)meta.append(el('span',null,x.page));if(x.count>1)meta.append(el('span','n',X.times(x.count)));meta.append(el('span',null,'v'+x.version));
   li.append(meta,el('div','err-msg',x.message));
   if(x.stack&&x.stack!==x.message){const d=el('details');d.append(el('summary',null,X.detail),el('pre',null,x.stack));li.append(d);}
   list.append(li);
  }
  if(items.length>SHOWN)list.append(el('li','err-none',X.more(items.length-SHOWN)));
 }
 copy.onclick=async()=>{try{const r=await api.errorsCopy();if(!r?.ok)throw Error(r?.error?.message);status.textContent=X.copied(r.data.length);}catch(e){status.textContent=String(e.message||e);}};
 show.onclick=()=>void api.errorsShow();
 clear.onclick=async()=>{if(!confirm(X.confirmClear))return;await api.errorsClear();status.textContent=X.cleared;void paint();};
 let later=0;api.onErrorsChanged?.(()=>{clearTimeout(later);later=setTimeout(()=>{if(sec.isConnected)void paint();},300);});
 document.addEventListener('options:tab',e=>{if(e.detail==='about')void paint();});
 void paint();
}
