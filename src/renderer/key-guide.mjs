import {language} from "./i18n.mjs";
// First-run key guide (welcome tour step "키 연결"): for every key, why it helps, what is missing without it,
// where to get it and where to put it (옵션 › 연결). Keys are always typed by the user; nothing here stores a key.
const KO={
 title:'1 · 키 연결',
 lead:'키 없이도 차트는 됩니다. 넣으면 판정이 더 정확해집니다.',
 why:'넣으면',without:'없으면',get:'받는 곳',put:'넣는 곳',
 must:'권장',opt:'선택',kr:'국내 종목',
 items:{
  broker:{name:'증권사 (토스 · 한국투자 · 키움)',tag:'must',why:'실시간 시세·호가·계좌·주문',without:'Yahoo 무료 시세 (약 20분 지연)',get:'각 증권사 Open API 신청 (줄을 펼치면 발급 안내가 있습니다)',put:'옵션 › 연결 › 증권사'},
  alpaca:{name:'Alpaca (무료)',tag:'must',why:'미국 주식 과거 분봉 (백테스트·판정)',without:'과거 분봉이 짧음',get:'alpaca.markets 가입 → Paper 계정 API 키',link:'https://app.alpaca.markets/signup',put:'옵션 › 연결 › Alpaca'},
  sec:{name:'SEC 공시 (키 없음 · 이메일만)',tag:'must',why:'미국 종목 실적 (판정·SEPA)',without:'실적 항목 빠짐',get:'가입 필요 없음 (내 이메일 주소)',put:'옵션 › 연결 › SEC 공시'},
  dart:{name:'OpenDART (무료)',tag:'kr',why:'국내 종목 실적 (판정·SEPA)',without:'실적 항목 빠짐',get:'opendart.fss.or.kr 회원가입 → 인증키 신청',link:'https://opendart.fss.or.kr/uss/umt/EgovMberInsertView.do',put:'옵션 › 연결 › OpenDART'},
  fmp:{name:'FMP (무료 키)',tag:'opt',why:'시가총액·기업 정보',without:'시가총액·기업 정보 비어 있음',get:'financialmodelingprep.com 가입 (무료 키)',link:'https://site.financialmodelingprep.com/register',put:'옵션 › 연결 › FMP'}
 },
 open:'옵션 › 연결 열기',later:'나중에 하기',
 note:'AI는 키 없이 됩니다. 키는 이 PC에만 암호화해 저장됩니다.',
 reopen:'처음 안내 다시 보기 (키를 왜 넣는지)',reopenHint:'키마다 넣으면 무엇이 좋아지는지, 어디서 받는지 다시 봅니다.'
};
const EN={
 title:'1 · Connect keys',
 lead:'Charts work without keys. Keys make the verdict more accurate.',
 why:'With it',without:'Without it',get:'Get it',put:'Put it in',
 must:'Recommended',opt:'Optional',kr:'Korean stocks',
 items:{
  broker:{name:'Broker (Toss · KIS · Kiwoom)',tag:'must',why:'Live quotes, order book, account, orders',without:'Free Yahoo prices (about 20 min delayed)',get:'Apply for the broker Open API (expand the row for a guide)',put:'Options › Connections › Broker'},
  alpaca:{name:'Alpaca (free)',tag:'must',why:'US minute history (backtest, verdict)',without:'Short minute history',get:'Sign up at alpaca.markets → Paper account API key',link:'https://app.alpaca.markets/signup',put:'Options › Connections › Alpaca'},
  sec:{name:'SEC filings (no key · email only)',tag:'must',why:'US earnings (verdict, SEPA)',without:'No earnings item',get:'No sign-up (your email address)',put:'Options › Connections › SEC'},
  dart:{name:'OpenDART (free)',tag:'kr',why:'Korean earnings (verdict, SEPA)',without:'No earnings item',get:'Sign up at opendart.fss.or.kr → request a key',link:'https://opendart.fss.or.kr/uss/umt/EgovMberInsertView.do',put:'Options › Connections › OpenDART'},
  fmp:{name:'FMP (free key)',tag:'opt',why:'Market cap, company info',without:'Market cap / company info empty',get:'Sign up at financialmodelingprep.com (free key)',link:'https://site.financialmodelingprep.com/register',put:'Options › Connections › FMP'}
 },
 open:'Open Options › Connections',later:'Later',
 note:'AI needs no key. Keys are stored encrypted on this PC only.',
 reopen:'Show the key guide again',reopenHint:'Why each key helps and where to get it.'
};
export const KEY_TEXT=language==='en'?EN:KO;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// status: {broker,alpaca,fmp,sec,dart} -> true / false / null (unknown)
export function keyGuideStep(status){
 const T=KEY_TEXT,badge=v=>v===null||v===undefined?'':`<span class="wt-badge ${v?'on':'off'}">${v?(language==='en'?'Connected':'연결됨'):(language==='en'?'Not set':'미연결')}</span>`;
 // kept short on purpose (user): what it adds / what is missing only; where to get it is in Options › 연결 next to each field
 const rows=['broker','alpaca','sec','dart','fmp'].map(id=>{const k=T.items[id];
  return `<div class="wt-card wt-key" data-key="${id}"><div class="wt-card-head"><b>${esc(k.name)} <i class="wt-tag ${k.tag}">${esc(T[k.tag])}</i></b>${badge(status[id])}</div><dl><dt>${T.why}</dt><dd>${esc(k.why)}</dd><dt>${T.without}</dt><dd>${esc(k.without)}</dd></dl></div>`;}).join('');
 return {title:T.title,wide:true,body:`<p class="wt-lead">${esc(T.lead)}</p>${rows}<div class="wt-key-actions"><button type="button" class="wt-go" data-go="connections">${esc(T.open)}</button><button type="button" class="wt-later" data-nav="skip">${esc(T.later)}</button></div><p class="wt-sub">${esc(T.note)}</p>`};
}
export async function keyStatus(call){
 const out={broker:null,alpaca:null,fmp:null,sec:null,dart:null};
 try{const f=await call('financialStatus');out.fmp=!!f?.fmp?.configured;out.sec=!!f?.sec?.configured;out.dart=!!f?.dart?.configured;}catch{}
 return out;
}
// "다시 보기" button at the top of Options › 연결 (closes the options dialog first: the tour cannot sit above a modal dialog)
export function mountKeyGuideButton(open){
 const ensure=()=>{const panel=document.querySelector('#options-connections');if(!panel||panel.querySelector('.key-guide-again'))return;const row=document.createElement('div');row.className='key-guide-again';row.innerHTML=`<button type="button">${esc(KEY_TEXT.reopen)}</button><span>${esc(KEY_TEXT.reopenHint)}</span>`;row.querySelector('button').onclick=()=>{panel.closest('dialog')?.close();setTimeout(()=>open(1),120);};panel.prepend(row);};
 document.addEventListener('options:tab',e=>{if(e.detail==='connections')ensure();});ensure();setTimeout(ensure,3000);
 if(!document.querySelector('#keyGuideStyle')){const st=document.createElement('style');st.id='keyGuideStyle';st.textContent=`
#welcomeTour.wide:not(.spot) .wt-card-main{width:min(620px,94vw)}
#welcomeTour .wt-key{padding:8px 12px}
#welcomeTour .wt-key dl{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:2px 8px;margin:4px 0 0;font-size:12.5px;line-height:1.5}
#welcomeTour .wt-key dt{color:#7d7d7d}
#welcomeTour .wt-key dd{margin:0;color:#b9b9b9}
#welcomeTour .wt-key a{color:#8fc7ff}
#welcomeTour .wt-tag{font-style:normal;font-size:10.5px;font-weight:600;margin-left:6px;padding:1px 7px;border-radius:999px;background:#242424;color:#9a9a9a}
#welcomeTour .wt-tag.must{color:#4ed1b0}#welcomeTour .wt-tag.kr{color:#ffb35c}
#welcomeTour .wt-key-actions{display:flex;gap:8px;align-items:stretch}
#welcomeTour .wt-key-actions .wt-go{flex:1}
#welcomeTour .wt-later{margin:10px 0 0;padding:0 16px;border:1px solid #2f2f2f;border-radius:10px;background:transparent;color:#bdbdbd;font:inherit;cursor:pointer}
#welcomeTour .wt-later:hover{color:#fff;border-color:#4a4a4a}
.key-guide-again{display:flex;align-items:center;gap:10px;margin:0 0 10px;padding:8px 10px;border:1px dashed #333;border-radius:8px}
.key-guide-again span{font-size:12px;color:#8a8a8a}`;document.head.append(st);}
}
