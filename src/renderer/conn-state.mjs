// 4.0.10: one set of words and colours for every connection card (옵션 › 연결): a saved key and a key that actually worked
// look different. on = a request with it succeeded, wait = saved but not used / checked yet, err = the last request failed,
// off = nothing saved. The badge title says what the state means.
import {language} from './i18n.mjs';
const KO={off:'미설정',wait:'저장됨 · 확인 전',on:'연결됨',err:'연결 오류',paused:'저장됨 · 꺼 둠',idle:'저장됨 · 사용 안 함',active:'연결됨 · 차트에 사용 중',free:'연결됨 · 키 필요 없음',
 tip:{off:'키(또는 이메일)를 넣지 않았습니다.',wait:'키를 저장만 했고 아직 실제로 받아 오지 않았습니다. 연결 확인을 누르거나 쓰면 바뀝니다.',on:'저장한 키로 실제로 받아 왔습니다.',err:'마지막 요청이 실패했습니다. 아래 메시지를 확인하세요.',paused:'키는 저장돼 있지만 사용을 꺼 두었습니다.',idle:'저장돼 있지만 지금 차트에 쓰는 증권사가 아닙니다.',active:'지금 차트 시세와 주문에 쓰는 연결입니다.',free:'키 없이 바로 받아 옵니다.'},
 legend:'● 연결됨: 실제로 받아 옴 · ● 저장됨 · 확인 전: 키만 저장 · ● 연결 오류 · 키는 이 PC에만 암호화해 저장합니다.'};
const EN={off:'Not set',wait:'Saved · not checked',on:'Connected',err:'Error',paused:'Saved · off',idle:'Saved · not in use',active:'Connected · used by charts',free:'Connected · no key needed',
 tip:{off:'No key (or e-mail) added.',wait:'The key is saved but nothing was fetched with it yet. Test it or use it to update this.',on:'Data was fetched with the saved key.',err:'The last request failed. See the message below.',paused:'The key is saved but switched off.',idle:'Saved, but not the broker the charts use now.',active:'The connection the charts use for quotes and orders.',free:'Works without a key.'},
 legend:'● Connected: data fetched · ● Saved · not checked: key only · ● Error · Keys are stored encrypted on this PC only.'};
const T=()=>language==='en'?EN:KO;
const CLS={off:'off',wait:'wait',on:'on',err:'err',paused:'off',idle:'wait',active:'on',free:'on'};
export const connText=state=>T()[state]||state;
export const connLegend=()=>T().legend;
// state: one of the keys above; extra: appended after " · " (e.g. Alpaca key id); title: extra hover text
export function paintConn(el,state,{extra='',title=''}={}){if(!el)return;el.className='cx-badge '+(CLS[state]||'off');el.dataset.state=state;el.textContent=connText(state)+(extra?' · '+extra:'');el.title=[T().tip[state]||'',title].filter(Boolean).join(' ');}
// the usual rule for a key-based source
export const keyState=({configured,enabled=true,lastSuccess,lastError})=>!configured?'off':!enabled?'paused':lastError?'err':lastSuccess?'on':'wait';
