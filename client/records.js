// Files too big or too personal for the settings that are saved to an account: company figures, analysis reports. They live in this
// browser's IndexedDB and are read into memory before their first use (records.ready). SEC's raw filings stay in memory only.
const records = (() => {
  const KEPT = ['financial-data-v1', 'fmp-data-v1', 'trading-agents', 'market-widgets', 'breadth-v1', 'cot-cache', 'extensions', 'modules'].map(d => `${USER_DATA}/${d}/`), RAW = USER_DATA + '/sec-data-v1/', files = new Map(), raw = new Map();
  let loading = null, db = null;
  const open = () => db ||= new Promise((yes, no) => { const r = indexedDB.open('penny-web-records', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const write = fn => open().then(d => { fn(d.transaction('files', 'readwrite').objectStore('files')); }).catch(e => console.warn('records', e));
  const holds = p => p.startsWith(RAW) || KEPT.some(d => p.startsWith(d));
  return {
    holds,
    ready: () => loading ||= open().then(d => new Promise((yes, no) => { const r = d.transaction('files').objectStore('files').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return yes(); if (!files.has(c.key)) files.set(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); })).catch(e => console.warn('records', e)),
    get: p => p.startsWith(RAW) ? raw.get(p) : files.get(p),
    set(p, v) {
      if (p.startsWith(RAW)) { raw.delete(p); if (v !== undefined) raw.set(p, v); while (raw.size > 7) raw.delete(raw.keys().next().value); return; }
      if (v === undefined) { files.delete(p); void write(s => s.delete(p)); } else { files.set(p, String(v)); void write(s => s.put(String(v), p)); }
    },
    names: dir => [...files.keys()].filter(p => p.startsWith(dir + '/')).map(p => p.slice(dir.length + 1)),
    // signing out: the reports of this visitor go, public company figures may stay
    forget() { for (const p of files.keys()) if (p.startsWith(KEPT[2])) files.delete(p); return write(s => s.delete(IDBKeyRange.bound(KEPT[2], KEPT[2] + '￿'))); },
  };
})();
