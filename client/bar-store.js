// Candles that were fetched once stay on this computer, so a chart opens from them and only newer bars are asked for: in this browser
// (IndexedDB), or in a folder the visitor picked (Chrome and Edge only). Nothing of it goes to a server.
// crypto-backend.cjs reads and writes its files synchronously: prepare() brings one file in before the call, write() saves it a moment later.
// Without IndexedDB everything stays in memory for this visit.
const barStore = (() => {
  const CAP = 150e6, FILES = 120, SAVE_MS = 3000;            // FILES: as many pairs as the backend itself keeps open
  const pending = new Map(), ready = new Map(), seen = new Map(), known = new Map();
  const zip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  const through = async (data, stream) => new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
  const encode = async text => zip ? through(text, new CompressionStream('gzip')) : text;
  const decode = async data => typeof data === 'string' ? data : new TextDecoder().decode(await through(data, new DecompressionStream('gzip')));
  const done = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const ended = tx => new Promise((yes, no) => { tx.oncomplete = () => yes(); tx.onerror = tx.onabort = () => no(tx.error); });
  let opening = null, timer = 0, saving = Promise.resolve(), folder = null;   // folder: { handle, name, dir } once it may be used
  const db = () => opening ||= new Promise(yes => {
    try {
      const r = indexedDB.open('penny-web-bars', 1);
      r.onupgradeneeded = () => { for (const s of ['files', 'info', 'place']) r.result.createObjectStore(s); };
      r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); yes(r.result); };
      r.onerror = () => yes(null);
      setTimeout(() => yes(null), 3000);                      // a browser that never answers must not keep the chart waiting
    } catch { yes(null); }
  });

  // ---- the two places; a file is { data, at }, `at` tells whether someone else wrote it since
  const inBrowser = {
    async get(p) {
      const d = await db(); if (!d) return null;
      const tx = d.transaction(['files', 'info'], 'readwrite'), [data, info] = await Promise.all([done(tx.objectStore('files').get(p)), done(tx.objectStore('info').get(p))]);
      if (data === undefined || !info) return null;
      tx.objectStore('info').put({ ...info, used: Date.now() }, p); return { data, at: info.at };
    },
    async at(p) { const d = await db(); return d ? (await done(d.transaction('info').objectStore('info').get(p)))?.at : undefined; },
    async put(p, data) {
      const d = await db(); if (!d) return null;
      const at = Math.max(Date.now(), (await this.at(p) || 0) + 1), tx = d.transaction(['files', 'info'], 'readwrite');
      tx.objectStore('files').put(data, p); tx.objectStore('info').put({ size: data.byteLength ?? data.length, at, used: at }, p);
      await ended(tx); return at;
    },
    async list() {
      const d = await db(); if (!d) return [];
      const s = d.transaction('info').objectStore('info'), [keys, infos] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]);
      return keys.map((key, i) => ({ key, ...infos[i] }));
    },
    async remove(keys) {
      const d = await db(); if (!d || !keys.length) return;
      const tx = d.transaction(['files', 'info'], 'readwrite');
      for (const k of keys) { tx.objectStore('files').delete(k); tx.objectStore('info').delete(k); }
      await ended(tx);
    },
  };
  const NAME = /^[0-9A-Z-]{1,30}_\w{2,3}\.json\.gz$/, short = p => p.slice(p.lastIndexOf('/') + 1);
  const inFolder = {
    file: async (p, create = false) => { try { return await folder.dir.getFileHandle(short(p), { create }); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } },
    async get(p) { const h = await this.file(p); if (!h) return null; const f = await h.getFile(); return { data: await f.arrayBuffer(), at: f.lastModified }; },
    async at(p) { const h = await this.file(p); return h ? (await h.getFile()).lastModified : undefined; },
    async put(p, data) { const h = await this.file(p, true), w = await h.createWritable(); await w.write(data); await w.close(); return (await h.getFile()).lastModified; },
    async list() { const out = []; for await (const [name, h] of folder.dir.entries()) if (h.kind === 'file' && NAME.test(name)) out.push({ key: name, size: (await h.getFile()).size }); return out; },
    async remove(keys) { for (const k of keys) await folder.dir.removeEntry(short(k)); },
  };
  const disk = () => folder ? inFolder : inBrowser;

  async function load(p) {
    try {
      await starting;
      const s = await disk().get(p); if (!s) return;
      const text = await decode(s.data);
      // the newest bar may have been saved half-way through its interval: it is fetched again
      const cut = text.lastIndexOf(',{'); if (cut < 0) return;
      known.set(p, s.at); ready.set(p, text.slice(0, cut) + ']');
    } catch (e) { console.warn('saved candles', e); }
  }
  // another tab, or a load that failed, left bars this page does not know: both are kept, the newer copy of a bar wins
  const merge = (a, b, most) => JSON.stringify([...new Map([...JSON.parse(a), ...JSON.parse(b)].map(x => [x.time, x])).values()].sort((x, y) => x.time - y.time).slice(-most));
  async function put(p, text) {
    const to = disk(), at = await to.at(p);
    if (at !== undefined && at !== known.get(p)) try { const s = await to.get(p); if (s) text = merge(await decode(s.data), text, /^(US|YH|KIWOOM|LS)-/.test(short(p)) ? 250000 : 15000); } catch { /* unreadable: replaced */ }
    const now = await to.put(p, await encode(text)); if (now === null) return false;
    known.set(p, now); return true;
  }
  async function trim(cap) {                                  // the pairs not opened for the longest time go first
    const list = (await inBrowser.list()).sort((a, b) => a.used - b.used); let total = list.reduce((n, r) => n + r.size, 0); const gone = [];
    while (total > cap && list.length) { const r = list.shift(); total -= r.size; gone.push(r.key); }
    await inBrowser.remove(gone);
  }
  async function saveAll() {
    clearTimeout(timer); timer = 0;
    let wrote = false;
    for (const [p, text] of [...pending]) {
      if (pending.get(p) !== text) continue;
      let ok = false;
      try { ok = await put(p, text); } catch (e) {
        if (folder && ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e?.name)) { folder = null; known.clear(); tell('lost'); try { ok = await put(p, text); } catch { /* this visit only */ } }
        else if (!folder && e?.name === 'QuotaExceededError') try { await trim((await inBrowser.list()).reduce((n, r) => n + r.size, 0) / 2); ok = await put(p, text); } catch { /* full: this visit only */ }
        else console.warn('saving candles', e);
      }
      if (ok) { wrote = true; if (pending.get(p) === text) pending.delete(p); }
    }
    while (pending.size > 80) pending.delete(pending.keys().next().value);
    if (wrote && !folder) await trim(CAP).catch(() => {});
  }
  const flush = () => saving = saving.then(saveAll, saveAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden && pending.size) void flush(); });
  addEventListener('pagehide', () => { if (pending.size) void flush(); });

  // ---- the picked folder: <folder>/Penny Chart/prices and /backup
  let waiting = null;                                         // a folder of an earlier visit the browser wants to be asked for again
  const tell = state => dispatchEvent(new CustomEvent('penny:folder', { detail: { state, ...status() } }));
  const status = () => ({ supported: typeof showDirectoryPicker === 'function', active: !!folder, name: folder?.name || waiting?.name || '', waiting: !!waiting && !folder });
  async function use(handle) {
    const root = handle.name === 'Penny Chart' ? handle : await handle.getDirectoryHandle('Penny Chart', { create: true });
    const next = { handle, name: handle.name, dir: await root.getDirectoryHandle('prices', { create: true }), backup: await root.getDirectoryHandle('backup', { create: true }) };
    folder = next; waiting = null; known.clear(); tell('ready');
  }
  const remember = async handle => { const d = await db(); if (!d) return; const tx = d.transaction('place', 'readwrite'), s = tx.objectStore('place'); if (handle) s.put(handle, 'folder'); else s.delete('folder'); await ended(tx); };
  const starting = (async () => {
    try {
      const d = await db(), handle = d && await done(d.transaction('place').objectStore('place').get('folder'));
      if (!handle?.queryPermission) return;
      if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') await use(handle);
      else { waiting = handle; tell('waiting'); }
    } catch (e) { console.warn('saved folder', e); }
  })();
  const copyTo = async (from, to) => { for (const { key } of await from.list()) { const p = USER_DATA + '/crypto-history/' + short(key); if (await to.at(p) === undefined) { const s = await from.get(p); if (s) await to.put(p, s.data); } } };

  return {
    fits: name => NAME.test(name),
    // for Settings > Data: every saved file as it is stored, and a file from elsewhere joined with what is here
    async *dump() { await starting; await flush(); const s = disk(); for (const { key } of await s.list()) { const f = await s.get(key); if (f && typeof f.data !== 'string') yield { name: short(key), data: new Uint8Array(f.data) }; } },
    async take(name, data) {
      let bars; try { bars = JSON.parse(await decode(data)); } catch { return false; }
      if (!NAME.test(name) || !Array.isArray(bars) || !bars.length || bars.length > 250000 || !bars.every(b => b && ['time', 'open', 'high', 'low', 'close'].every(k => Number.isFinite(b[k])))) return false;
      await starting; const p = USER_DATA + '/crypto-history/' + name; known.delete(p);
      const done = await put(p, JSON.stringify(bars.map(b => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: Number(b.volume) || 0 })))); known.delete(p); return done;      // unknown again: bars this page still holds are joined, not written over it
    },
    settle: () => folder ? null : trim(CAP),
    prepare(p) {
      if (!seen.has(p)) { seen.set(p, load(p)); if (seen.size > FILES) seen.delete(seen.keys().next().value); }
      return seen.get(p);
    },
    read(p) { const v = pending.get(p) ?? ready.get(p); ready.delete(p); return v; },
    write(p, text) { pending.set(p, text); timer ||= setTimeout(flush, SAVE_MS); },
    async usage() { await starting; const list = await disk().list(); return { available: !!folder || !!await db(), count: list.length, bytes: list.reduce((n, r) => n + r.size, 0) }; },
    async clear() { await saving; pending.clear(); ready.clear(); known.clear(); await disk().remove((await disk().list()).map(r => r.key)); },
    folder: status,
    backupFolder: () => folder?.backup || null,
    // both need a click of the visitor: the browser shows its own window
    async pickFolder() {
      const handle = await showDirectoryPicker({ id: 'penny-chart', mode: 'readwrite', startIn: 'documents' });
      await flush(); await use(handle); await remember(handle);
      await copyTo(inBrowser, inFolder); await inBrowser.remove((await inBrowser.list()).map(r => r.key));
      return status();
    },
    async reconnect() { if (waiting && await waiting.requestPermission({ mode: 'readwrite' }) === 'granted') await use(waiting); return status(); },
    // back to the browser: the files stay in the folder
    async leaveFolder() { await flush(); folder = waiting = null; known.clear(); await remember(null); tell('off'); return status(); },
  };
})();
