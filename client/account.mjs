// Sign-up, sign-in and saving for the web version. Looking at charts needs no account; signing in keeps charts, drawings,
// indicators, the watch list and settings on the server and brings them back on another computer.
// What is saved: the page's localStorage (the app keeps all of that there), gzip-compressed, as one document with a version number.
import {OPTIONS} from '../account-sync-settings.mjs';
import * as api from './account-api.mjs';
import { legalLinks, legalSummary, legalChecks, legalMissing, LEGAL } from './legal-ui.mjs';
import { joinGate } from './join-gate.mjs';
import { SYNC, META, snapshot, pack, unpack } from './snapshot.mjs';
import { localPanel, localTitle, placePanel } from './local-data.mjs';
import { oldKeysLine } from './old-keys.mjs';
import { stockTitle, rangeForm, rangeTitle, marketEntries } from './market-ui.mjs';

const OPEN_NEXT = 'penny.web.open', CHECK_MS = 15000, GAP_MS = 45000;
const KO = window.pennyWeb.isKorean();
const T = KO ? {
  button: '로그인', title: '계정', login: '로그인', signup: '회원가입', recover: '비밀번호 재설정', id: '아이디', idHint: '영문자만 4~20자 (대소문자 구분 없음)', pw: '비밀번호', pwHint: '8자 이상', pw2: '비밀번호 확인', newPw: '새 비밀번호', code: '복구 코드',
  intro: '로그인하지 않아도 모든 기능을 쓸 수 있고, 차트·그림·지표·북마크·설정은 이 브라우저에 저장됩니다. 로그인하면 다른 컴퓨터에서도 이어서 쓸 수 있습니다.', stocks: s => (s ? s + ' · ' : '') + '주식은 로그인한 뒤에 볼 수 있습니다.', page: s => s + ' · 로그인하면 바로 열립니다.', noMail: '이메일은 받지 않습니다. 다른 사이트에서 쓰는 비밀번호는 쓰지 마세요.', doSignup: '가입하기', doLogin: '로그인', doRecover: '비밀번호 바꾸기', forgot: '비밀번호를 잊었어요', working: '처리 중…',
  codeTitle: '복구 코드를 보관하세요', codeText: '비밀번호를 잊었을 때 필요한 코드입니다. 지금 한 번만 보여 줍니다. 이메일을 받지 않아서 이 코드가 없으면 계정을 되찾을 수 없습니다.', copy: '복사', copied: '복사했습니다', kept: '보관했습니다', recovered: '비밀번호를 바꿨습니다. 새 복구 코드를 보관하세요.',
  signedIn: '로그인됨', saved: '저장됨', saving: '저장 중…', notSaved: '저장 안 됨', never: '아직 저장한 적이 없습니다', lastSaved: '마지막 저장', auto: '바뀐 내용은 자동으로 저장됩니다. 직접 넣은 이미지 파일은 이 브라우저에만 남습니다.', saveNow: '지금 저장', logout: '로그아웃', logoutHint: '로그아웃하면 이 계정의 화면을 별도 보관한 뒤 비회원 화면을 엽니다.', change: '비밀번호 변경', nowPw: '현재 비밀번호', remove: '계정 삭제', removeText: '서버 계정과 저장한 내용이 모두 지워지고 되돌릴 수 없습니다. 이 브라우저에 남긴 별도 백업은 삭제되지 않습니다.', removeDo: '영구 삭제', back: '뒤로', changed: '비밀번호를 바꿨습니다. 다른 기기는 로그아웃됐습니다.',
  pickTitle: '저장된 화면이 있습니다', pickText: '이 계정에 저장된 화면과 지금 화면이 다릅니다. 어느 쪽을 쓸까요? 선택하지 않은 화면은 이 브라우저의 복구 자료로 별도 보관합니다.', useServer: '저장된 화면 불러오기', useLocal: '지금 화면으로 저장', later: '나중에', logoutFail: '저장하지 못해 로그아웃을 멈췄습니다.', logoutAnyway: '저장하지 않고 로그아웃', expired: '로그인이 끝났습니다. 다시 로그인해 주세요.',
  err: { invalid_id: '아이디는 영문자만 4~20자입니다.', invalid_password: '비밀번호는 8~128자입니다.', id_taken: '이미 쓰는 아이디입니다.', id_reserved: '쓸 수 없는 아이디입니다.', bad_credentials: '입력한 정보가 맞지 않습니다.', invalid_code: '복구 코드를 확인해 주세요.', network: '서버에 연결하지 못했습니다.', too_large: '저장할 내용이 너무 큽니다.', not_signed_in: '다시 로그인해 주세요.', mismatch: '비밀번호 확인이 다릅니다.', unavailable: '지금은 계정 기능을 쓸 수 없습니다.' }, limited: n => `시도가 너무 많습니다. 약 ${n}분 뒤에 다시 해 주세요.`, other: '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.',
  home: 'Penny Chart 홈', pcApp: 'PC 앱 받기', free: '무료 서버로 운영합니다. 무료 사용량이 다 차면 서비스를 닫을 수 있습니다. 중요한 화면은 백업 파일로도 보관해 주세요.', freeShort: '무료 서버 운영 · 사용량이 다 차면 닫힐 수 있음', source: '시세: Binance, Alpaca · 투자 조언이 아닙니다',
} : {
  button: 'Sign in', title: 'Account', login: 'Sign in', signup: 'Sign up', recover: 'Reset password', id: 'ID', idHint: 'Letters only, 4 to 20 (upper and lower case are the same)', pw: 'Password', pwHint: 'At least 8 characters', pw2: 'Repeat password', newPw: 'New password', code: 'Recovery code',
  stocks: s => (s ? s + ' · ' : '') + 'Sign in to see stocks.', page: s => s + ' · opens as soon as you sign in.', intro: 'Everything works without an account; your charts, drawings, indicators, bookmarks and settings are kept in this browser. With an account they also follow you to another computer.', noMail: 'No email is asked for. Do not reuse a password from another site.', doSignup: 'Create account', doLogin: 'Sign in', doRecover: 'Change password', forgot: 'I forgot my password', working: 'Working…',
  codeTitle: 'Keep your recovery code', codeText: 'You need this code if you forget your password. It is shown only once. There is no email on file, so without it the account cannot be recovered.', copy: 'Copy', copied: 'Copied', kept: 'I have saved it', recovered: 'Password changed. Keep your new recovery code.',
  signedIn: 'Signed in', saved: 'Saved', saving: 'Saving…', notSaved: 'Not saved', never: 'Nothing saved yet', lastSaved: 'Last saved', auto: 'Changes are saved automatically. Image files you inserted stay in this browser only.', saveNow: 'Save now', logout: 'Sign out', logoutHint: 'Signing out keeps the account view separately and opens the guest workspace.', change: 'Change password', nowPw: 'Current password', remove: 'Delete account', removeText: 'The server account and saved view are erased permanently. Separate local backups are not erased.', removeDo: 'Delete for good', back: 'Back', changed: 'Password changed. Other devices were signed out.',
  pickTitle: 'You have a saved view', pickText: 'The view saved in this account differs from the current one. Which one do you want? The other view is kept in this browser as recovery data.', useServer: 'Load the saved view', useLocal: 'Save the current view', later: 'Later', logoutFail: 'Sign-out stopped because saving failed.', logoutAnyway: 'Sign out without saving', expired: 'Your session ended. Please sign in again.',
  err: { invalid_id: 'The ID must be 4 to 20 letters.', invalid_password: 'The password must be 8 to 128 characters.', id_taken: 'This ID is already in use.', id_reserved: 'This ID cannot be used.', bad_credentials: 'The details do not match.', invalid_code: 'Check the recovery code.', network: 'Could not reach the server.', too_large: 'There is too much to save.', not_signed_in: 'Please sign in again.', mismatch: 'The passwords do not match.', unavailable: 'Accounts are not available right now.' }, limited: n => `Too many tries. Try again in about ${n} min.`, other: 'That did not work. Please try again in a moment.',
  home: 'Penny Chart home', pcApp: 'Get the PC app', free: 'This runs on a free server. The service may close when the free quota is used up. Keep a backup file of anything important.', freeShort: 'Free server · may close when the quota is used up', source: 'Prices: Binance, Alpaca · not investment advice',
};
Object.assign(T.err, LEGAL.err, KO?{workspace_mismatch:'다른 계정의 세션이 열렸습니다. 기존 자료는 보관하고 화면을 다시 엽니다.',workspace_update_required:'이 탭은 이전 웹 버전입니다. 새로고침 후 저장해 주세요.'}:{workspace_mismatch:'The active account changed. Your previous view is kept separately; reload the page.',workspace_update_required:'This tab is an older web version. Reload before saving.'});
const workspace=window.pennyWorkspace, boundUid=workspace.identity?.uid??null;
const warnConflict=KO?'다른 탭에서도 화면이 바뀌었습니다. 이 탭의 자료는 별도로 보관했습니다. 백업하거나 화면을 다시 열어 주세요.':'Another tab changed this view. This tab has been kept separately. Back it up or reload before saving.';
const warnStorage=KO?'저장 공간 문제로 화면을 저장하지 못했습니다. 이미 저장된 자료는 지우지 않았습니다. 백업 파일을 저장해 주세요.':'Storage could not save the changes. Previous saved data has not been erased. Save a backup file.';
const authChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('penny-web-auth-v2'):null;
const why = e => e?.code === 'rate_limited' ? T.limited(Math.max(1, Math.ceil((e.retryAfter || 60) / 60))) : T.err[e?.code] || T.other;

// ---- the saved view
const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
const meta = () => {try{const m=JSON.parse(localStorage.getItem(META));return m?.uid===boundUid&&boundUid?m:null;}catch{return null;}};
const setMeta = v => {if(v&&v.uid!==boundUid)throw Error('workspace owner mismatch');v?localStorage.setItem(META,JSON.stringify(v)):localStorage.removeItem(META);};
async function restart(rows,nextMeta, options) {
  if(stopped)throw Error('workspace restarting');
  stopped=true;
  try{
    if(wanted)sessionStorage.setItem(OPEN_NEXT,wanted);
    await workspace.replace(rows,nextMeta,options);
    location.reload();
  }catch(e){stopped=false;throw e;}
}
async function reloadIdentity(nextUid, announce=false) {
  if(stopped)return;
  stopped=true;stocks.member(false);
  try{if(announce&&wanted)sessionStorage.setItem(OPEN_NEXT,wanted);else sessionStorage.removeItem(OPEN_NEXT);}catch{}
  try{await workspace.flush();}catch{}
  if(announce)authChannel?.postMessage(nextUid);
  location.reload();
}
// ---- what was asked for before signing in opens afterwards, also when the page starts again in between
const stocks = window.pennyWeb.stocks;
let wanted = '';
async function openWanted() {
  const s = wanted || sessionStorage.getItem(OPEN_NEXT); wanted = ''; sessionStorage.removeItem(OPEN_NEXT); if (!s) return;
  if (s.startsWith('page:')) { await window.ready; void window.pennyWeb.pages.open(s.slice(5)); return; }
  for (let i = 0; i < 40 && !window.grid?.active?.()?.widget.series.getData().length; i++) await new Promise(done => setTimeout(done, 250));   // at a start the saved view is put on the screen first
  void window.openChartSymbol({ symbol: s });
}
function signedOut(){if(stopped)return;paint('failed',T.expired);window.pennyWeb.pages.closeAll();void reloadIdentity(null);}
addEventListener('penny:signed-out',()=>{if(user)signedOut();});
authChannel?.addEventListener('message',e=>{if(e.data!==boundUid)void reloadIdentity(e.data);});
let user=workspace.identity?.id??null, stopped=false,busy=null,lastTry=0,asking=false,state='idle',failed='', checking=false;
const bound=()=>!!user&&!!boundUid&&!stopped&&workspace.identity?.uid===boundUid;
async function checkSession(){
  if(checking||stopped)return;checking=true;
  try{const info=await api.sessionInfo();if((info.uid??null)!==boundUid)void reloadIdentity(info.uid??null);}
  catch(e){if(user&&!stopped)paint('failed',why(e));}
  finally{checking=false;}
}
function stateError(e){if(e?.code==='workspace_mismatch'||e?.code==='not_signed_in'){signedOut();return true;}return false;}
addEventListener('penny:workspace-problem',e=>{if(user)paint('failed',e.detail==='conflict'?warnConflict:warnStorage);showWorkspaceWarning(e.detail);});
async function save(force=false) {
  if(!bound()||(asking&&!force))return false;
  if(workspace.conflict){paint('failed',warnConflict);return false;}
  if(busy){await busy;if(!bound())return false;if(!force)return true;}
  busy=(async()=>{
    try{
      const m=meta();if(!m||m.version<0||m.uid!==boundUid)return false;
      if(!await workspace.flush()||workspace.conflict){paint('failed',workspace.conflict?warnConflict:warnStorage);return false;}
      if(!bound())return false;
      const text=snapshot(),hash=await digest(text);
      if(hash===m.hash&&!force){paint('saved');return true;}
      const payload=await pack(text);if(!bound())return false;
      paint('saving');lastTry=Date.now();
      const r=await api.saveState(boundUid,m.version,payload);
      if(!bound())return false;
      setMeta({uid:boundUid,id:user,version:r.version,hash,at:r.updatedAt});paint('saved');return true;
    }catch(e){
      if(e.code==='conflict'){paint('failed',T.pickTitle);void choose();return false;}
      if(stateError(e))return false;
      paint('failed',why(e));return false;
    }
  })();
  try{return await busy;}finally{busy=null;}
}
const IN_STEP=new Set([SYNC,'penny.account.off.v1','penny.web.file./user/watchlist.json','desk.companyMemos.v1','desktop.symbolTags.v1','desktop.symbolTagCatalog.v1','desktop.symbolTagOrder.v1','desk.social.bookmarks.v1','desk.drawPresets.v1','desktop.breadth.alerts.v1','penny.signals.alert.v1','penny.indicators.org.v1','penny.account.pending.v1','penny.web.file./user/presentation-settings.json','penny.web.file./user/app-preferences.json','penny.ui.style.v1',...Object.values(OPTIONS).flat()]);
// a synced theme is written into every chart as well, and a redrawn chart notes its zoom again: neither is a change worth a question
const Q='\\\\*"',NUM='-?[\\d.]+(?:e[-+]?\\d+)?',ECHO=new RegExp(',?(?:'+[`${Q}widget\\.theme${Q}:\\s*${Q}\\w+${Q}`,`${Q}autoScale${Q}:\\s*(?:true|false)`,`${Q}fixedRange${Q}:\\s*(?:null|\\{[^{}]*\\})`,`${Q}barSpacing${Q}:\\s*${NUM}`,`${Q}range${Q}:\\s*\\{${Q}min${Q}:\\s*${NUM},\\s*${Q}max${Q}:\\s*${NUM}\\}`,`${Q}from${Q}:\\s*${NUM},\\s*${Q}to${Q}:\\s*${NUM}`].join('|')+')','g');
const still=v=>typeof v==='string'?v.replace(ECHO,''):v;
function onlySynced(mine,theirs){
  const a=new Map(JSON.parse(mine)),b=new Map(JSON.parse(theirs));if(!a.has(SYNC)||!b.has(SYNC))return false;
  return [...new Set([...a.keys(),...b.keys()])].every(k=>IN_STEP.has(k)||still(a.get(k))===still(b.get(k)));
}
async function reconcile(){
  if(!bound())return;
  if(workspace.conflict){paint('failed',warnConflict);return;}
  const server=await api.loadState(boundUid);if(!bound())return;
  const m=meta(),text=snapshot(),hash=await digest(text);if(!bound())return;
  if(!server.version){
    // A new account must not inherit the guest or a previous account's view. The initial scoped view has no remote state.
    if(!m){setMeta({uid:boundUid,id:user,version:0,hash,at:null});paint('saved');return;}
    if(m.version===0){await save();return;}
    await pick('[]',{uid:boundUid,id:user,version:0,hash:await digest('[]'),at:null});return;
  }
  const rows=await unpack(server.data),same=await digest(rows)===hash,next={uid:boundUid,id:user,version:server.version,hash:await digest(rows),at:server.updatedAt};if(!bound())return;
  if(same){setMeta(next);paint('saved');return;}
  if(!m&&!workspace.hasSavedProfile){await restart(rows,next);return;}
  if(m?.uid===boundUid&&m.version===server.version){await save();return;}
  // two browsers of one member differ only in what the apps keep in step: that is settled item by item (member-sync.mjs), so nobody is asked
  if(m?.uid===boundUid&&m.version>=0&&onlySynced(text,rows)){setMeta({...next,hash:''});await save(true);return;}
  if(m?.uid===boundUid&&m.hash===hash){await restart(rows,next);return;}
  await pick(rows,next);
}
const choose=()=>reconcile().catch(e=>{if(!stateError(e))paint('failed',why(e));});
async function pick(rows,next){
  if(asking||!bound())return;asking=true;
  try{
    const answer=await ask(T.pickTitle,T.pickText,[[T.useServer,'server',true],[T.useLocal,'local'],[T.later,'later']]);
    if(!bound())return;
    if(answer==='server')await restart(rows,next);
    else if(answer==='local'){await workspace.archive(rows);setMeta({...next,hash:''});await save(true);}
    else {setMeta({uid:boundUid,id:user,version:-1,hash:'',at:null});paint('failed',T.pickTitle);}
  }finally{asking=false;}
}

// ---- screen
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k !== null && k !== undefined)); return n; };
const button = el('button', { id: 'pennyAccount', type: 'button' });
const box = el('dialog', { id: 'pennyAccountDialog' }), body = el('div', { className: 'pa-body' });
const headline = el('strong', { textContent: T.title });
box.append(el('div', { className: 'pa-head' }, headline, el('button', { type: 'button', className: 'pa-x', textContent: '×', ariaLabel: KO ? '닫기' : 'Close', onclick: () => box.close() })), body);
for (const type of ['keydown', 'keyup', 'keypress', 'paste']) box.addEventListener(type, e => { if (e.key !== 'Escape') e.stopPropagation(); });   // no chart shortcuts while typing
box.addEventListener('close', () => { locked = null; });
let locked = null;
box.addEventListener('cancel', e => { if (locked) { e.preventDefault(); } });
function paint(next, text = '') {
  state = next; failed = text;
  button.textContent = user || T.button; button.dataset.state = user ? next : 'out';
  button.title = user ? `${user} · ${{ saved: T.saved, saving: T.saving, failed: T.notSaved + ' · ' + text }[next] || T.signedIn}` : text || T.intro;
  if (box.open && box.dataset.view === 'account') statusLine();
}
const show = (view, ...kids) => { box.dataset.view = view; headline.textContent = { stocks: stockTitle, range: rangeTitle }[view] || T.title; body.replaceChildren(...kids); if (!box.open) box.showModal(); body.querySelector('input')?.focus(); };
const field = (label, name, type, hint, auto) => el('label', { className: 'pa-field' }, el('span', { textContent: label }), Object.assign(el('input', { name, type, required: true, autocomplete: auto, spellcheck: false, maxLength: type === 'password' ? 128 : 60 }), { autocapitalize: 'none' }), hint ? el('small', { textContent: hint }) : null);
function form(fields, submit, run, ...after) {
  const note = el('p', { className: 'pa-note', role: 'alert' }), go = el('button', { type: 'submit', className: 'pa-main', textContent: submit });
  const f = el('form', { className: 'pa-form', noValidate: true }, ...fields, note, go, ...after);
  f.onsubmit = async e => { e.preventDefault(); if (go.disabled) return; go.disabled = true; go.textContent = T.working; note.textContent = ''; try { await run(Object.fromEntries(new FormData(f))); } catch (err) { note.textContent = err.text || why(err); } finally { go.disabled = false; go.textContent = submit; } };
  return f;
}
const link = (text, fn) => el('button', { type: 'button', className: 'pa-link', textContent: text, onclick: fn });
// the sign-up tab appears only while the server takes new members
const tabs = now => {
  const tab = k => el('button', { type: 'button', textContent: T[k], className: k === now ? 'on' : '', onclick: () => views[k]() }), row = el('div', { className: 'pa-tabs' }, tab('login'));
  if (now === 'signup') row.append(tab('signup')); else void api.joinInfo().then(i => { if (i.open === true) row.append(tab('signup')); }, () => {});
  return row;
};
const checkId = v => { if (!/^[A-Za-z]{4,20}$/.test(v)) throw { code: 'invalid_id' }; return v; };
const same = (a, b) => { if ([...a].length < 8) throw { code: 'invalid_password' }; if (a !== b) throw { code: 'mismatch' }; };
function ask(title, text, choices) {
  return new Promise(done => {
    locked = true;
    show('ask', el('h3', { textContent: title }), el('p', { textContent: text }), el('div', { className: 'pa-choices' }, ...choices.map(([label, value, main]) => el('button', { type: 'button', className: main ? 'pa-main' : '', textContent: label, onclick: () => { locked = null; box.close(); done(value); } }))));
    box.addEventListener('close', () => done(choices.at(-1)[1]), { once: true });
  });
}
const showCode = (code, title) => new Promise(done => {
  locked = true;
  const copy = el('button', { type: 'button', textContent: T.copy, onclick: async () => { try { await navigator.clipboard.writeText(code); copy.textContent = T.copied; } catch { getSelection().selectAllChildren(out); } } }), out = el('code', { className: 'pa-code', textContent: code });
  show('code', el('h3', { textContent: title }), el('p', { textContent: T.codeText }), out, el('div', { className: 'pa-choices' }, copy, el('button', { type: 'button', className: 'pa-main', textContent: T.kept, onclick: () => { locked = null; box.close(); done(); } })));
  box.addEventListener('close', () => done(), { once: true });
});
// members who signed up before these terms, or before they changed
async function agreeFirst() {
  if (!api.termsNeeded()) return;
  await new Promise(done => {
    const go = form([el('p', { textContent: LEGAL.again }), legalSummary(), legalChecks()], LEGAL.agree, async v => { legalMissing(v); await api.agreeTerms(boundUid); box.close(); });
    show('legal', el('h3', { textContent: LEGAL.againTitle }), go, el('div', { className: 'pa-links' }, link(T.later, () => box.close()), link(T.remove, () => { done(); views.remove(); })));
    box.addEventListener('close', () => done(), { once: true });
  });
}
async function entered(identity){if(!Number.isSafeInteger(identity?.uid)||identity.uid<=0)throw Error('invalid account identity');await reloadIdentity(identity.uid,true);}
const introLine = () => el('p', wanted ? { className: 'pa-safe', textContent: wanted.startsWith('page:') ? T.page(window.pennyWeb.pages.name(wanted.slice(5))) : T.stocks(wanted) } : { className: 'pa-text', textContent: T.intro });
let line = null;
function statusLine() { if (!line) return; const at = meta()?.at; line.textContent = state === 'saving' ? T.saving : state === 'failed' ? `${T.notSaved} · ${failed}` : at ? `${T.lastSaved} ${new Date(at).toLocaleString()}` : T.never; }
const views = {
  login() { show('login', tabs('login'), introLine(), el('p', { className: 'pa-free', textContent: T.free }), form([field(T.id, 'id', 'text', '', 'username'), field(T.pw, 'pw', 'password', '', 'current-password')], T.doLogin, async v => { const r = await api.login(checkId(v.id.trim()), v.pw); box.close(); await entered(r); }, link(T.forgot, () => views.recover())), el('div', { className: 'pa-links' }, link(localTitle, () => views.local()), ...legalLinks())); },
  signup() { const gate = joinGate(api); show('signup', tabs('signup'), introLine(), el('p', { className: 'pa-free', textContent: T.free }), form([field(T.id, 'id', 'text', T.idHint, 'username'), field(T.pw, 'pw', 'password', T.pwHint, 'new-password'), field(T.pw2, 'pw2', 'password', '', 'new-password'), el('p', { className: 'pa-text', textContent: T.noMail }), placePanel(), legalSummary(), legalChecks(), gate.box], T.doSignup, async v => { checkId(v.id.trim()); same(v.pw, v.pw2); legalMissing(v); const r = await gate.run(v.answer, pass => api.signup(v.id.trim(), v.pw, pass)); await showCode(r.recoveryCode,T.codeTitle);await entered(r); })); },
  recover() { show('recover', el('h3', { textContent: T.recover }), form([field(T.id, 'id', 'text', '', 'username'), field(T.code, 'code', 'text', '', 'off'), field(T.newPw, 'pw', 'password', T.pwHint, 'new-password'), field(T.pw2, 'pw2', 'password', '', 'new-password')], T.doRecover, async v => { checkId(v.id.trim()); same(v.pw, v.pw2); const r = await api.recover(v.id.trim(), v.code, v.pw); await showCode(r.recoveryCode, T.recovered); const s = await api.login(r.id, v.pw); await entered(s); }, link(T.back, () => views.login()))); },
  account() {
    line = el('p', { className: 'pa-status', role: 'status' });
    const bar = el('div', { className: 'pa-choices' }, el('button', { type: 'button', className: 'pa-main', textContent: T.saveNow, onclick: () => { if (asking || meta()?.version === -1) { asking = false; void choose(); } else void save(true); } }), el('button', { type: 'button', textContent: T.logout, title: T.logoutHint, onclick: () => void leave() }));
    show('account', el('h3', { textContent: user }), line, el('p', { className: 'pa-text', textContent: T.auto }), bar, el('p', { className: 'pa-text', textContent: T.logoutHint }), el('div', { className: 'pa-links' }, link(T.change, () => views.password()), link(T.remove, () => views.remove()), link(localTitle, () => views.local()), api.isOperator() ? el('a', { className: 'pa-link', href: 'web/jooin.html', target: '_blank', rel: 'noopener', textContent: KO ? '관리 페이지' : 'Operator page' }) : null, ...legalLinks())); statusLine();
    // bookmarks, memos, drawings ... in step with the apps (member-sync.mjs)
    const area = el('div', { className: 'pa-sync' }), fill = () => { if (area.isConnected && !area.childElementCount) window.pennyAccountSync?.build?.(area); }; body.append(area); fill(); document.addEventListener('penny:member-sync', fill, { once: true });
  },
  password() { show('password', el('h3', { textContent: T.change }), form([field(T.nowPw, 'now', 'password', '', 'current-password'), field(T.newPw, 'pw', 'password', T.pwHint, 'new-password'), field(T.pw2, 'pw2', 'password', '', 'new-password')], T.change, async v => { same(v.pw, v.pw2); await api.changePassword(boundUid,v.now,v.pw); views.account(); body.append(el('p', { className: 'pa-text', textContent: T.changed })); }, link(T.back, () => views.account()))); },

  stocks() { if(box.open)box.close();window.optionsTabs.open('connections');const card=document.getElementById('cxAlpacaKey')?.closest('details');if(card){card.open=true;card.scrollIntoView({block:'nearest'});} },
  next(what) { wanted = what; void openWanted(); },
  range() { const f = rangeForm(); show('range', f); box.addEventListener('close', () => f.stop(), { once: true }); },
  local() { show('local', localPanel(host), link(T.back, () => user ? views.account() : views.login())); },
  remove() { show('remove', el('h3', { textContent: T.remove }), el('p', { textContent: T.removeText }), form([field(T.pw, 'pw', 'password', '', 'current-password')], T.removeDo, async v => { await api.deleteAccount(boundUid,v.pw);box.close();await reloadIdentity(null,true); }, link(T.back, () => views.account()))); },
};
async function leave() {
  if (!await save(true)) { const a = await ask(T.logout, T.logoutFail, [[T.back, 'back', true], [T.logoutAnyway, 'go']].reverse()); if (a !== 'go') return; }
  try {await api.logout(boundUid);}catch(e){if(!stateError(e))paint('failed',why(e));return;}
  wanted='';await reloadIdentity(null,true);
}

// ---- Settings > Data: the same panel on top of the PC app's data settings
const host = { ask, restart, meta, user: () => user, range: () => views.range() };
let inOptions = null;
document.addEventListener('options:tab', e => {
  if (e.detail !== 'data') return;
  const area = document.querySelector('#options-data'); if (!area) return;
  inOptions ||= localPanel(host); if (inOptions.parentElement !== area) area.prepend(inOptions); void inOptions.refresh().catch(() => {});
});

// ---- start
function place() {
  const anchor = document.querySelector('#openOptionsTop');
  if (anchor) anchor.after(button); else document.querySelector('#workspaceHeader')?.append(button);
  button.before(el('a', { id: 'pennyHome', href: KO ? '/' : '/en.html', textContent: KO ? '홈페이지' : 'Homepage', title: KO ? 'Penny Chart 홈페이지로 갑니다. 차트 화면은 이 브라우저에 저장되어 있습니다.' : 'Go to the Penny Chart homepage. Your chart stays saved in this browser.' }));
  const foot = document.querySelector('#terminalStatus');
  foot?.append(el('span', { id: 'pennyWebFoot' }, el('span', { textContent: T.source }), el('span', { id: 'pennyFree', textContent: T.freeShort, title: T.free }), el('a', { href: KO ? '/' : '/en.html', textContent: T.home }), el('a', { href: KO ? '/#download' : '/en.html#download', textContent: T.pcApp }), ...legalLinks()));
}
document.body.append(box); paint('out'); place(); oldKeysLine(); marketEntries(views);
button.onclick = () => { wanted = ''; if (user) views.account(); else views.login(); };
function showWorkspaceWarning(kind){
  const host=document.getElementById('pennyWebNotes')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'pennyWebNotes'}));
  if(host.querySelector('[data-workspace-warning]'))return;
  const note=el('div');note.dataset.workspaceWarning='1';
  note.append(el('span',{textContent:kind==='conflict'?warnConflict:warnStorage}),el('button',{type:'button',textContent:'×',onclick:()=>note.remove()}));host.append(note);
}
if(workspace.problem)showWorkspaceWarning(workspace.problem);
stocks.member(!!user);
if(user){
  paint('saving');await agreeFirst();
  await reconcile().catch(e=>{if(!stateError(e))paint('failed',why(e));});
  if(!stopped)void openWanted();
}else if(!workspace.verified)paint('out',KO?'계정 상태를 확인하지 못했습니다. 계정 화면과 분리된 비회원 화면을 열었습니다.':'Account could not be verified. Opened a separate guest workspace.');
setInterval(()=>{if(!document.hidden){void checkSession();if(user&&Date.now()-lastTry>GAP_MS)void save();}},CHECK_MS);
setInterval(()=>{if(bound()&&!document.hidden)void api.here(boundUid).catch(stateError);},300000);
addEventListener('focus',()=>void checkSession());
document.addEventListener('visibilitychange',()=>{if(document.hidden)void save();else void checkSession();});
window.pennyAccount={get user(){return user;},get state(){return state;},save};
