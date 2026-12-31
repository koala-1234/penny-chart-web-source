// "On this computer": where prices are kept (this browser or a picked folder) and a backup file of the view, no account needed.
// Shown in Settings > Data and in the account window.
import { snapshot, pack, unpack } from './snapshot.mjs';
import { getBlob } from '../image-store.mjs';

const KO = window.pennyWeb.isKorean(), TYPE = 'penny-chart-web-backup', MAX_FILE = 40e6, MAX_IMAGES = 12e6;
const T = KO ? {
  title: '내 컴퓨터에 보관', backup: '백업 파일', text: '차트·그림·지표·북마크·설정과 직접 넣은 이미지를 파일 하나로 저장합니다. 가입하지 않아도 됩니다. 브라우저 데이터를 지우거나, Safari처럼 오래 열지 않은 사이트의 데이터를 지우는 브라우저에서는 저장한 화면이 사라질 수 있습니다.',
  out: '백업 파일 저장', in: '백업 파일 불러오기', saved: f => `${f} 파일로 저장했습니다.`, skipped: n => ` 이미지 ${n}개는 너무 커서 뺐습니다.`, bad: 'Penny Chart 웹 백업 파일이 아니거나 파일이 손상됐습니다.', fail: '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.',
  askTitle: '백업 파일을 불러올까요?', ask: (at, n) => `${at}에 만든 백업입니다${n ? ` (이미지 ${n}개 포함)` : ''}. 지금 화면의 차트·그림·설정은 사라지고 백업 내용으로 바뀝니다.`, askUser: ' 로그인한 계정에 저장된 화면도 함께 바뀝니다.', yes: '불러오기', no: '취소',
  range: '기간 정해 받기', candles: '저장된 시세', candlesText: '한 번 본 차트의 봉을 저장해 다음에 더 빨리 엽니다. 서버로는 보내지 않습니다.', cap: '브라우저에는 150MB까지 저장하고, 넘으면 오래 안 본 차트부터 지웁니다.',
  place: '차트 데이터 저장 위치', inBrowser: '이 브라우저', inFolder: '내 컴퓨터 폴더', noFolder: '폴더 지정은 PC의 Chrome과 Edge에서만 됩니다. 이 브라우저에서는 브라우저 안에 저장합니다.', folderText: '고른 폴더 안에 Penny Chart 폴더를 만들어 시세와 화면 자동 백업(최근 20개)을 넣습니다. 이 설정은 지금 쓰는 브라우저에만 적용됩니다.', pickFolder: '폴더 고르기', otherFolder: '다른 폴더', now: n => `저장 폴더: ${n}`, waiting: n => `'${n}' 폴더를 다시 연결해야 합니다.`, reconnect: '다시 연결', useBrowser: '브라우저에 저장', lost: n => `'${n}' 폴더에 저장하지 못해 브라우저에 저장합니다.`, moved: '이제 이 폴더에 저장합니다.', usage: (n, mb) => n ? `차트 ${n}개 · ${mb}` : '저장된 시세가 없습니다.', off: '이 브라우저에서는 시세를 저장할 수 없습니다.', clear: '저장된 시세 지우기', cleared: '지웠습니다. 지금 열어 둔 차트는 다시 저장됩니다.',
} : {
  title: 'On this computer', backup: 'Backup file', text: 'Saves charts, drawings, indicators, bookmarks, settings and the images you inserted to one file. No account needed. The view kept in the browser can be lost when you clear browser data, or in browsers such as Safari that erase data of sites you have not opened for a while.',
  out: 'Save backup file', in: 'Load backup file', saved: f => `Saved as ${f}.`, skipped: n => ` Left out ${n} image${n === 1 ? '' : 's'}: too large.`, bad: 'This is not a Penny Chart web backup, or the file is damaged.', fail: 'That did not work. Please try again in a moment.',
  askTitle: 'Load this backup?', ask: (at, n) => `Backup made ${at}${n ? ` (with ${n} image${n === 1 ? '' : 's'})` : ''}. The charts, drawings and settings on screen now are replaced by it.`, askUser: ' The view saved in your account changes too.', yes: 'Load', no: 'Cancel',
  range: 'Download a range', candles: 'Saved prices', candlesText: 'Candles of charts you opened are kept so they open faster next time. They are never sent to a server.', cap: 'The browser keeps up to 150 MB; above that, the charts you have not opened for the longest time go first.',
  place: 'Where chart data is saved', inBrowser: 'This browser', inFolder: 'A folder on my computer', noFolder: 'Picking a folder works only in Chrome and Edge on a computer. Here the data is kept inside the browser.', folderText: 'A Penny Chart folder is made inside the folder you pick, for prices and automatic backups of your view (latest 20). This applies to the browser you are using now.', pickFolder: 'Pick a folder', otherFolder: 'Another folder', now: n => `Folder: ${n}`, waiting: n => `The folder '${n}' has to be connected again.`, reconnect: 'Reconnect', useBrowser: 'Save in the browser', lost: n => `Could not save to '${n}'; saving in the browser instead.`, moved: 'Data is now saved in this folder.', usage: (n, mb) => n ? `${n} chart${n === 1 ? '' : 's'} · ${mb}` : 'No saved prices.', off: 'This browser cannot save prices.', clear: 'Clear saved prices', cleared: 'Cleared. Charts that are open now are saved again.',
};
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const size = b => b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : (b / 1e6).toFixed(1) + ' MB';

const images = () => new Promise(done => {
  const r = indexedDB.open('penny-chart-images', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('blobs', { keyPath: 'id' }); r.onerror = () => done([]);
  r.onsuccess = () => { const q = r.result.transaction('blobs').objectStore('blobs').getAll(); q.onsuccess = () => done(q.result || []); q.onerror = () => done([]); };
});
const toUrl = blob => new Promise((yes, no) => { const f = new FileReader(); f.onload = () => yes(f.result); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
const fromUrl = url => { const [head, b64] = url.split(','); return new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: head.slice(5).split(';')[0] }); };

// A backup may reference an image already present. Never overwrite existing blob bytes on restore.
// All additions are one IndexedDB transaction, separate from the atomic workspace record.
async function stageImages(list) {
  const additions=[],ids=new Set();let bytes=0;
  for(const item of list){
    const id=item.id,blob=item.blob instanceof Blob?item.blob:fromUrl(item.data);
    if(typeof id!=='string'||!id||id.length>256||ids.has(id)||!blob.type.startsWith('image/'))throw Error('invalid backup image');
    ids.add(id);bytes+=blob.size;if(bytes>MAX_IMAGES)throw Error('backup images too large');
    const old=await getBlob(id);
    if(old){
      if(old.size!==blob.size||old.type!==blob.type)throw Error('image conflict');
      const [a,b]=await Promise.all([old.arrayBuffer(),blob.arrayBuffer()]);
      const x=new Uint8Array(a),y=new Uint8Array(b);if(x.some((v,i)=>v!==y[i]))throw Error('image conflict');
    }else additions.push({id,blob});
  }
  if(!additions.length)return;
  const db=await new Promise((yes,no)=>{const q=indexedDB.open('penny-chart-images',1);q.onupgradeneeded=()=>q.result.createObjectStore('blobs',{keyPath:'id'});q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error);});
  try{await new Promise((yes,no)=>{const tx=db.transaction('blobs','readwrite'),store=tx.objectStore('blobs');for(const item of additions)store.add(item);tx.oncomplete=yes;tx.onerror=tx.onabort=()=>no(tx.error||Error('image restore failed'));});}finally{db.close();}
}
export async function makeBackup() {
  const file = { type: TYPE, ...await pack(snapshot(true)), at: new Date().toISOString(), images: [] }; let total = 0, skipped = 0;
  for (const { id, blob } of await images()) { if (!(blob instanceof Blob) || total + blob.size > MAX_IMAGES) { skipped++; continue; } total += blob.size; file.images.push({ id, data: await toUrl(blob) }); }
  return { file, skipped };
}
export async function readBackup(text) {
  const f = JSON.parse(text); if (f?.type !== TYPE) throw new Error('not a backup');
  const rows = await unpack(f); if (rows === '[]') throw new Error('empty');
  const pics = (Array.isArray(f.images) ? f.images : []).filter(i => typeof i?.id === 'string' && /^data:image\/[\w.+-]+;base64,/.test(i.data));
  return { rows, images: pics, at: f.at };
}

// ---- where chart data goes: also part of the sign-up window
const bars = window.pennyWeb.bars;
export function placePanel(onChange = () => {}) {
  const line = el('p', { className: 'pl-used' }), row = el('div', { className: 'pl-row' }), note = el('p', { className: 'pl-note', role: 'status' }), box = el('div', { className: 'pl-place' }, el('h4', { textContent: T.place }), line, row, el('p', { textContent: bars.folder().supported ? T.folderText : T.noFolder }), note);
  const act = (label, fn, main) => el('button', { type: 'button', className: main ? 'pl-main' : '', textContent: label, onclick: async () => { note.textContent = ''; try { await fn(); } catch (e) { if (e.name !== 'AbortError') { console.error(e); note.textContent = T.fail; } } paint(); onChange(); } });   // AbortError: the visitor closed the window
  function paint() {
    const f = bars.folder(); line.textContent = f.active ? T.now(f.name) : f.waiting ? T.waiting(f.name) : T.inBrowser;
    row.replaceChildren(...!f.supported ? [] : [...f.waiting ? [act(T.reconnect, bars.reconnect, true)] : [], act(f.active ? T.otherFolder : T.pickFolder, async () => { await bars.pickFolder(); note.textContent = T.moved; }), ...f.active || f.waiting ? [act(T.useBrowser, bars.leaveFolder)] : []]);
  }
  box.paint = paint; paint(); return box;
}
// a folder of an earlier visit: the browser asks again before the page may use it, and only after a click
function folderNote(e) {
  const { state, name } = e.detail; if (state !== 'waiting' && state !== 'lost') return;
  let host = document.getElementById('pennyWebNotes'); if (!host) { host = el('div', { id: 'pennyWebNotes' }); host.setAttribute('role', 'status'); document.body.append(host); }
  const card = el('div', {}, el('b', { textContent: T.place }), el('button', { type: 'button', textContent: '×', ariaLabel: KO ? '닫기' : 'Close', onclick: () => card.remove() }), el('span', { textContent: state === 'lost' ? T.lost(name) : T.waiting(name) }));
  if (state === 'waiting') card.append(el('button', { type: 'button', className: 'on', textContent: T.reconnect, onclick: async () => { try { if ((await bars.reconnect()).active) card.remove(); } catch (err) { console.warn(err); } } }));
  host.append(card);
}
addEventListener('penny:folder', folderNote);
if (bars.folder().waiting) folderNote({ detail: { state: 'waiting', ...bars.folder() } });

// ---- automatic backup into the folder: one file per visit, written only when something changed, the latest 20 of this browser stay
const AUTO_MS = 60000, KEEP = 20; let before = null, autoName = '';
const who = () => { let id = localStorage.getItem('penny.web.device'); if (!/^[a-z0-9]{6}$/.test(id || '')) localStorage.setItem('penny.web.device', id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('')); return id; };
async function autoBackup() {
  const dir = bars.backupFolder(), text = snapshot(true); if (before === null) { before = text; return; }
  if (!dir || text === before) return;
  const d = new Date(), n = v => String(v).padStart(2, '0'), mine = 'auto-' + who() + '-';
  autoName ||= mine + d.getFullYear() + n(d.getMonth() + 1) + n(d.getDate()) + '-' + n(d.getHours()) + n(d.getMinutes()) + n(d.getSeconds()) + '.json';
  const w = await (await dir.getFileHandle(autoName, { create: true })).createWritable(); await w.write(JSON.stringify((await makeBackup()).file)); await w.close(); before = text;
  // a page that closed while its file was being written leaves an empty one
  const old = [], empty = []; for await (const [name, h] of dir.entries()) if (h.kind === 'file' && name.startsWith(mine) && /-\d{8}-\d{6}\.json$/.test(name)) { if (name !== autoName && !(await h.getFile()).size) empty.push(name); else old.push(name); }
  for (const name of [...empty, ...old.sort().slice(0, -KEEP)]) await dir.removeEntry(name);
}
let writing = false;
const auto = async () => { if (writing) return; writing = true; try { await autoBackup(); } catch (e) { console.warn('auto backup', e); } finally { writing = false; } };
setTimeout(auto, 8000); setInterval(auto, AUTO_MS); document.addEventListener('visibilitychange', () => { if (document.hidden && before !== null) void auto(); });

// host: { ask, restart, meta, user } of account.mjs
export function localPanel(host) {
  const note = el('p', { className: 'pl-note', role: 'status' }), used = el('p', { className: 'pl-used' });
  const pick = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  const guard = fn => async (...args) => { note.textContent = ''; try { await fn(...args); } catch (e) { console.error(e); note.textContent = e?.name==='QuotaExceededError'?(KO?'저장 공간이 부족합니다. 이전 화면은 그대로 유지됩니다.':'Not enough storage. Your previous view was kept.'):KO?'처리하지 못했습니다. 이전에 저장된 화면은 지우지 않았습니다.':'Could not complete the operation. Your previous saved view was not erased.'; } };
  const showUse = async () => { const u = await window.pennyWeb.bars.usage(); used.textContent = u.available ? T.usage(u.count, size(u.bytes)) : T.off; clear.disabled = !u.count; };
  const save = guard(async () => {
    const { file, skipped } = await makeBackup(), a = el('a'), d = new Date(), n = v => String(v).padStart(2, '0');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    a.download = `Penny-Chart-backup-${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    note.textContent = T.saved(a.download) + (skipped ? T.skipped(skipped) : '');
  });
  pick.onchange = guard(async () => {
    const f = pick.files[0]; pick.value = ''; if (!f) return;
    let b; try { if (f.size > MAX_FILE) throw new Error('too large'); b = await readBackup(await f.text()); } catch { note.textContent = T.bad; return; }
    const at = Number.isFinite(Date.parse(b.at)) ? new Date(b.at).toLocaleString() : '?';
    if (await host.ask(T.askTitle, T.ask(at, b.images.length) + (host.user() ? T.askUser : ''), [[T.yes, 'yes', true], [T.no, 'no']]) !== 'yes') return;
    await host.restart(b.rows, host.meta(), {beforeCommit:()=>stageImages(b.images)}); // only explicit confirmation can replace/sync the view
  });
  const clear = el('button', { type: 'button', textContent: T.clear, onclick: guard(async () => { await window.pennyWeb.bars.clear(); await showUse(); note.textContent = T.cleared; }) });
  const ws=window.pennyWorkspace, migration=el('div',{className:'pl-row'});
  const askImport=guard(async which=>{
    const b=await ws.source(which);if(!b)throw Error('source unavailable');
    const title=KO?'이전 화면을 가져올까요?':'Import this previous view?';
    const text=KO?'이전 화면을 현재 작업 공간으로 가져옵니다. 현재 화면은 복구 자료로 보관합니다. 로그인 중이라면 현재 계정 서버에도 변경된 화면이 저장됩니다. API 키 및 폴더 연결은 옮기지 않습니다.':'This imports the chosen view into the current workspace. The current view is kept as recovery data. If signed in, the imported view will sync to this account. API keys and folder connections are not copied.';
    if(await host.ask(title,text,[[T.yes,'yes',true],[T.no,'no']])!=='yes')return;
    await host.restart(b.rows,host.meta(),{beforeCommit:()=>stageImages(b.images)});
  });
  const importSource=(name,label)=>el('button',{type:'button',textContent:label,onclick:()=>void askImport(name)});
  if(ws.hasLegacy)migration.append(importSource('legacy',KO?'이전 웹 버전 화면 가져오기':'Import previous web-version view'));
  if(ws.hasGuest)migration.append(importSource('guest',KO?'비회원 화면 가져오기':'Import guest workspace'));
  void ws.recovery().then(list=>{for(const x of list){const time=new Date(x.at).toLocaleString();migration.append(importSource(x.key,(KO?'복구 화면: ':'Recover view: ')+time));}}).catch(()=>{});
  const place = placePanel(() => void showUse().catch(() => {}));
  const box = el('section', { className: 'penny-local' },
    el('h3', { textContent: T.title }),
    el('h4', { textContent: T.backup }), el('p', { textContent: T.text }),
    el('div', { className: 'pl-row' }, el('button', { type: 'button', className: 'pl-main', textContent: T.out, onclick: save }), el('button', { type: 'button', textContent: T.in, onclick: () => pick.click() }), pick),
    el('p',{textContent:KO?'계정과 비회원 작업 공간은 별도로 보관합니다. 이전 웹 버전 자료 및 기존 키·폴더 연결은 지우지 않으며 자동으로 다른 계정에 복사하지 않습니다. 모든 이전 화면 가져오기는 직접 확인해야 합니다.':'Accounts and guest views are kept separately. Prior web-version data, keys and folder links are not erased or copied into another account automatically. Import previous views only by confirming.',className:'pl-note'}),migration,
    place, el('h4', { textContent: T.candles }), el('p', { textContent: T.candlesText + ' ' + T.cap }), el('div', { className: 'pl-row' }, used, clear, el('button', { type: 'button', textContent: T.range, onclick: () => host.range() })), note);
  box.refresh = () => { place.paint(); return showUse(); }; void showUse().catch(() => {});
  return box;
}
export const localTitle = T.title;
