// 4.1.0 (user): a memo box at the very top of the company tab, one memo per symbol, saved on this PC as it is typed.
// The box is one element that stays in the panel while the cards under it are redrawn (every data arrival redraws them):
// taking a textarea out of the page would drop the focus and break Korean input in the middle of a letter.
import {language} from './i18n.mjs';
export const MEMO_KEY='desk.companyMemos.v1',MEMO_MAX=6000,FOLD_KEY='desk.companyMemos.folded.v1';
const T=()=>language==='en'
 ?{title:'Memo',ph:s=>'Notes on '+s+' (saved automatically)',saved:'Saved',fold:'Collapse the memo',unfold:'Expand the memo',fail:'Not saved: '}
 :{title:'메모',ph:s=>s+' 메모를 적으세요 (자동 저장)',saved:'저장됨',fold:'메모 접기',unfold:'메모 펼치기',fail:'저장하지 못함: '};
export function readMemos(){try{const v=JSON.parse(localStorage.getItem(MEMO_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}}
export const memoOf=symbol=>{const m=readMemos();return Object.hasOwn(m,symbol)&&typeof m[symbol]?.text==='string'?m[symbol].text:'';};
// read again before each write: another window may have saved a memo for another symbol meanwhile
export function writeMemo(symbol,text){if(!symbol)return;const all=readMemos(),body=String(text).slice(0,MEMO_MAX);if(body.trim())all[symbol]={text:body,at:Date.now()};else delete all[symbol];localStorage.setItem(MEMO_KEY,JSON.stringify(all));}
export function createMemo(){
 const el=document.createElement('section'),head=document.createElement('button'),title=document.createElement('strong'),peek=document.createElement('span'),state=document.createElement('span'),area=document.createElement('textarea');
 el.className='company-memo';head.type='button';head.className='company-memo-head';peek.className='company-memo-peek';state.className='company-memo-state';state.setAttribute('role','status');area.maxLength=MEMO_MAX;area.rows=2;area.spellcheck=false;
 head.append(title,peek,state);el.append(head,area);let symbol='',folded=false;
 const fit=()=>{area.style.height='auto';if(area.scrollHeight)area.style.height=Math.min(area.scrollHeight+2,260)+'px';};
 const fill=()=>{area.value=memoOf(symbol);state.textContent='';paintFold();};
 // folded: one line, the title and the first line of the memo; the choice holds for every symbol and over a restart
 const paintFold=()=>{el.classList.toggle('folded',folded);area.hidden=folded;head.setAttribute('aria-expanded',String(!folded));head.title=folded?T().unfold:T().fold;peek.textContent=folded?(area.value.split('\n').find(l=>l.trim())||'').trim():'';if(!folded)fit();};
 const readFold=()=>{try{folded=localStorage.getItem(FOLD_KEY)==='1';}catch{folded=false;}};readFold();
 head.addEventListener('click',()=>{folded=!folded;try{localStorage.setItem(FOLD_KEY,folded?'1':'0');}catch{}state.textContent='';paintFold();});
 area.addEventListener('input',()=>{try{writeMemo(symbol,area.value);state.textContent=area.value.trim()?T().saved:'';state.classList.remove('error');}catch(e){state.textContent=T().fail+e.message;state.classList.add('error');}fit();});
 // the app's own shortcuts and "type to search a symbol" must not see what is typed here
 area.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing)area.blur();else if(!e.ctrlKey&&!e.metaKey&&!e.altKey)e.stopPropagation();});
 addEventListener('storage',e=>{if(e.key===FOLD_KEY){readFold();paintFold();}else if(e.key===MEMO_KEY&&area.ownerDocument.activeElement!==area)fill();});
 return {el,area,show(next){if(next!==symbol){symbol=next;title.textContent=T().title+' · '+next;area.placeholder=T().ph(next);area.setAttribute('aria-label',title.textContent);fill();}else if(!folded&&(!area.style.height||area.style.height==='auto'))fit();}};
}
// empties the panel but leaves the memo in place, as its first child
export function clearKeepingMemo(panel,memo,symbol){for(const c of [...panel.childNodes])if(c!==memo.el)c.remove();if(memo.el.parentNode!==panel)panel.prepend(memo.el);memo.show(symbol);}
