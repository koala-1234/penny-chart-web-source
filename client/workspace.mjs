// A verified account owns one browser workspace. The guest workspace is distinct.
// Legacy localStorage and IndexedDB are never cleared or implicitly assigned to an account.
// Durable IDB snapshots are atomic; a tab-local journal bridges synchronous Storage writes and reloads.
const DB_NAME = 'penny-web-workspaces-v2', STORE = 'views', JOURNAL = 'penny.web.workspace.journal.v2';
const META = 'penny.web.account', DEVICE = 'penny.web.device';
const PRIVATE_DBS = new Set(['penny-chart-images', 'penny-web-keys', 'penny-web-folders', 'penny-web-records', 'penny-web-bars', 'penny-web-days', 'penny.factory.signals']);
const legacyKey = 'legacy:pre-4.0.21', guestKey = 'guest';
const rawStorage = window.localStorage, rawSession = window.sessionStorage, rawOpen = indexedDB.open.bind(indexedDB);
const uidOf = s => Number.isSafeInteger(s?.uid) && s.uid > 0 && typeof s.id === 'string' && !!s.id ? s.uid : null;
const scopeOf = uid => uid ? 'uid:' + uid : guestKey;
const recordId = () => crypto.randomUUID();
const validScope = k => k === guestKey || /^uid:[1-9]\d*$/.test(k);
const reserved = k => k === META || k === DEVICE;
const asRows = rows => {
  if (typeof rows === 'string') rows = JSON.parse(rows);
  if (!Array.isArray(rows) || rows.some(r => !Array.isArray(r) || r.length !== 2 || typeof r[0] !== 'string' || typeof r[1] !== 'string')) throw Error('invalid workspace');
  return rows;
};
const request = req => new Promise((yes,no) => { req.onsuccess = () => yes(req.result); req.onerror = () => no(req.error); });
const openDB = () => new Promise((yes,no) => {
  const req = rawOpen(DB_NAME, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => yes(req.result);
  req.onerror = () => no(req.error);
  req.onblocked = () => no(Error('workspace storage blocked'));
});
const read = (db,key) => request(db.transaction(STORE,'readonly').objectStore(STORE).get(key));
function atomic(db, key, decide) {
  return new Promise((yes,no) => {
    const tx=db.transaction(STORE,'readwrite'), store=tx.objectStore(STORE), r=store.get(key);
    let value;
    r.onsuccess=()=>{try {value=decide(r.result,store);}catch(e){try{tx.abort();}catch{}no(e);}};
    tx.oncomplete=()=>yes(value);
    tx.onerror=tx.onabort=()=>no(tx.error||Error('workspace transaction failed'));
  });
}
// A competing tab must not overwrite another tab's newer profile; retain a recovery branch instead.
async function persist(db,journal) {
  return atomic(db,journal.key,(old,store)=>{
    if (old?.rev===journal.rev) return {rev:journal.rev,conflict:false};
    if ((old?.rev??null)!==journal.base) {
      store.put({...journal,at:Date.now()},'recovery:'+journal.key+':'+journal.branch);
      return {rev:old?.rev??null,conflict:true};
    }
    if(journal.archive&&old?.rows?.length)store.put({...old,key:journal.key,branch:journal.branch,at:Date.now()},'recovery:'+journal.key+':'+journal.rev);
    store.put({rev:journal.rev,rows:journal.rows,at:Date.now()},journal.key);
    return {rev:journal.rev,conflict:false};
  });
}
function getJournal() {
  const raw=rawSession.getItem(JOURNAL);
  if(!raw)return null;
  const j=JSON.parse(raw);if(!validScope(j.key)||typeof j.rev!=='string'||typeof j.branch!=='string')throw Error('invalid workspace journal');
  asRows(j.rows);return j;
}
function clearJournal(rev) { if(getJournal()?.rev===rev)rawSession.removeItem(JOURNAL); }
function notify(kind) { window.dispatchEvent(new CustomEvent('penny:workspace-problem',{detail:kind})); }
const scopedDb=(name,key)=>name+'-workspace-v2-'+key.replace(':','-');
async function imageRows(name) {
  try {
    const db=await new Promise((yes,no)=>{
      const r=rawOpen(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('blobs',{keyPath:'id'});r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);
    });
    try{return await request(db.transaction('blobs','readonly').objectStore('blobs').getAll());}finally{db.close();}
  }catch{return [];}
}
export async function initWorkspace(sessionInfo, verified=true) {
  const uid=uidOf(sessionInfo), key=scopeOf(uid), identity=uid?Object.freeze({id:sessionInfo.id,uid}):null;
  const db=await openDB();let conflict=false, problem='', sealed=false;
  // Preserve the original physical view before any old tab can clear it. Never delete it or silently import it.
  const physical=Object.entries(rawStorage);
  if(physical.some(([k])=>/^(penny\.web\.|penny\.ui\.|desktop\.)/.test(k)))await atomic(db,legacyKey,(old,store)=>{if(!old)store.put({rows:physical,at:Date.now(),name:null},legacyKey);});
  // Complete a prior tab journal before switching workspace. An old-tab conflict is preserved separately.
  let recovered=null;
  try {
    const j=getJournal();
    if(j){
      if(j.archive){const current=await read(db,j.key);if(current?.rev!==j.rev)await atomic(db,'recovery:'+j.key+':'+j.rev,(_old,store)=>store.put({...j,at:Date.now()},'recovery:'+j.key+':'+j.rev));}
      else{const r=await persist(db,j);if(j.key===key&&r.conflict){recovered=j;conflict=true;problem='conflict';}}
      clearJournal(j.rev);
    }
  }catch(e){throw Error('workspace recovery unavailable: '+(e?.message||e));}
  // Legacy pending restore is retained in its original sessionStorage. Never blindly apply an unowned payload.
  const saved=await read(db,key);
  let map=new Map(asRows(recovered?.rows||saved?.rows||[])), base=saved?.rev??null;
  const branch=recordId();let queued=null,flushing=null;
  const logicalLimit=8_000_000; // bytes/characters capped conservatively by actual sessionStorage atomic write as well
  function rowData(next) {
    const rows=[...next],encoded=JSON.stringify(rows);
    if(encoded.length>logicalLimit)throw new DOMException('Workspace too large','QuotaExceededError');
    return rows;
  }
  function journal(next,archive=false) {
    const j={key,base,rev:recordId(),branch,rows:rowData(next),...(archive?{archive:true}:{})};
    // Atomic write before changing our map. If quota fails, the old map and old journal survive.
    rawSession.setItem(JOURNAL,JSON.stringify(j));
    return j;
  }
  function setProblem(kind){problem=kind;notify(kind);}
  async function drain() {
    while(queued) {
      const j=queued;queued=null;
      j.base=base;
      try {
        const r=conflict?await atomic(db,'recovery:'+key+':'+branch,(_old,store)=>{store.put({...j,at:Date.now()},'recovery:'+key+':'+branch);return {rev:base,conflict:true};}):await persist(db,j);base=r.rev;
        if(r.conflict){conflict=true;setProblem('conflict');}
        if(queued){queued.base=base;try{rawSession.setItem(JOURNAL,JSON.stringify(queued));}catch{setProblem('quota');}}
        else clearJournal(j.rev);
      }catch(e){queued ||= j;setProblem('storage');return false;}
    }
    return !conflict;
  }
  function schedule() {
    if(flushing)return flushing;
    flushing=Promise.resolve().then(drain).finally(()=>{flushing=null;});
    return flushing;
  }
  function update(next) {
    if(sealed)return; // approved restore is already durable; the old renderer may try to save on unload
    try {
      const j=journal(next);map=next;queued=j;void schedule();
    }catch(e){setProblem('quota');throw e;}
  }
  const methods={
    getItem:k=>{k=String(k);return map.has(k)?map.get(k):null;},
    setItem:(k,v)=>{k=String(k);v=String(v);if(map.get(k)===v)return;const n=new Map(map);n.set(k,v);update(n);},
    removeItem:k=>{k=String(k);if(!map.has(k))return;const n=new Map(map);n.delete(k);update(n);},
    clear:()=>{if(map.size)update(new Map());},
    key:i=>[...map.keys()][Number(i)]??null
  };
  // Support both Web Storage methods and enumeration/property-style use by the existing renderer.
  const facade=new Proxy(Object.create(null),{
    get(_t,k){if(k==='length')return map.size;if(k===Symbol.toStringTag)return 'Storage';if(typeof k==='symbol')return undefined;if(Object.hasOwn(methods,k))return methods[k];return map.get(k);},
    set(_t,k,v){methods.setItem(k,v);return true;},
    deleteProperty(_t,k){methods.removeItem(k);return true;},
    ownKeys(){return [...map.keys()];},
    has(_t,k){return Object.hasOwn(methods,k)||k==='length'||map.has(k);},
    getOwnPropertyDescriptor(_t,k){if(map.has(k))return {configurable:true,enumerable:true,writable:true,value:map.get(k)};return undefined;}
  });
  Object.defineProperty(window,'localStorage',{value:facade,configurable:false,enumerable:true,writable:false});
  Object.defineProperty(indexedDB,'open',{value:(name,...args)=>rawOpen(PRIVATE_DBS.has(String(name))?scopedDb(String(name),key):name,...args),configurable:true});
  // An explicit backup/server restore is prepared in memory, journaled and committed atomically before reloading.
  // No clear() of either legacy raw localStorage or the current profile.
  async function replace(rows, meta, {keepTalks=true,beforeCommit}={}) {
    if(sealed)throw Error('workspace already restarting');
    if(!await schedule()||conflict)throw Error('workspace changed in another tab');
    const next=new Map(keepTalks?[...map].filter(([k])=>k.startsWith('desktop.ai.history')):[]);
    for(const [k,v] of asRows(rows))if(!reserved(k))next.set(k,v);
    if(map.has(DEVICE))next.set(DEVICE,map.get(DEVICE));
    if(meta){if(!uid||meta.uid!==uid)throw Error('workspace owner mismatch');next.set(META,JSON.stringify(meta));}
    let j;sealed=true;
    try {
      j=journal(next,true); // quota check is atomic and before any state/image changes
      if(beforeCommit)await beforeCommit();
      const r=await persist(db,j);
      if(r.conflict){conflict=true;setProblem('conflict');throw Error('workspace changed in another tab');}
      base=r.rev;map=next;clearJournal(j.rev);
    }catch(e){sealed=false;if(j)clearJournal(j.rev);if(!conflict)setProblem(e?.name==='QuotaExceededError'?'quota':'storage');throw e;}
    // From here the next profile is durable; old app writes are ignored until reload.
  }
  // Explicitly selected recovery sources: old/guest view and its own images only, never API keys or folder handles.
  async function source(which) {
    const src=which==='legacy'?await read(db,legacyKey):which==='guest'&&uid?await read(db,guestKey):typeof which==='string'&&which.startsWith('recovery:'+key+':')?await read(db,which):null;
    if(!src?.rows?.length)return null;
    const text=JSON.stringify(asRows(src.rows).filter(([k])=>!reserved(k)));return {rows:text,at:src.at||null,images:(await imageRows(which==='legacy'?'penny-chart-images':scopedDb('penny-chart-images',which==='guest'?guestKey:key))).filter(i=>typeof i.id==='string'&&text.includes(i.id))};
  }
  const legacy=await read(db,legacyKey),guest=uid?await read(db,guestKey):null;
  const recovery=async()=>{const keys=await request(db.transaction(STORE,'readonly').objectStore(STORE).getAllKeys());const matches=keys.filter(k=>typeof k==='string'&&k.startsWith('recovery:'+key+':'));return (await Promise.all(matches.map(async k=>({key:k,at:(await read(db,k))?.at||0})))).sort((a,b)=>b.at-a.at);};
  const archive=async rows=>{const k='recovery:'+key+':'+recordId();await atomic(db,k,(_old,store)=>store.put({rows:asRows(rows),at:Date.now()},k));};
  const attachChild=win=>{Object.defineProperty(win,'localStorage',{value:facade,configurable:false,writable:false});const open=win.indexedDB.open.bind(win.indexedDB);Object.defineProperty(win.indexedDB,'open',{value:(name,...args)=>open(PRIVATE_DBS.has(String(name))?scopedDb(String(name),key):name,...args),configurable:true});};
  const api=Object.freeze({key,identity,verified,attachChild,hasSavedProfile:!!saved?.rows?.length,hasLegacy:!!legacy?.rows?.length,hasGuest:!!guest?.rows?.length,source,recovery,archive,
    get conflict(){return conflict;},get problem(){return problem;},
    flush:()=>schedule(),replace,merge:async rows=>{await replace([...map,...asRows(rows)],map.has(META)?JSON.parse(map.get(META)):null);sealed=false;},
    imageDB:scopedDb('penny-chart-images',key)
  });
  Object.defineProperty(window,'pennyWorkspace',{value:api,configurable:false,writable:false});
  addEventListener('pagehide',()=>{void schedule();});
  return api;
}
