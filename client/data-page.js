// Settings > Data and the screen recording: the page of the PC app with the browser underneath. Files go to a folder the visitor picked
// (Chrome and Edge on a computer) or to the download folder; daily bars of whole lists are collected into dayStore.
const stampOf = () => { const d = new Date(), n = v => String(v).padStart(2, '0'); return `${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}`; };
const outFolders = (() => {
  const can = typeof showDirectoryPicker === 'function', held = {}, IDS = ['export', 'record'];
  const run = (mode, fn) => new Promise((yes, no) => { const r = indexedDB.open('penny-web-folders', 1); r.onupgradeneeded = () => r.result.createObjectStore('folders'); r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, tx = d.transaction('folders', mode), q = fn(tx.objectStore('folders')); tx.oncomplete = () => { d.close(); yes(q.result); }; tx.onerror = tx.onabort = () => { d.close(); no(tx.error); }; }; });
  const ready = can ? Promise.all(IDS.map(async id => { const h = await run('readonly', s => s.get(id)); if (h?.getFileHandle) held[id] = h; })).catch(e => console.warn('folders', e)) : Promise.resolve();
  const place = id => held[id]?.name || say('브라우저의 다운로드 폴더', 'The download folder of the browser');
  return {
    can, ready, place, own: id => !!held[id],
    async pick(id) {
      if (!can) throw new Error(say('폴더 지정은 PC의 Chrome과 Edge에서만 됩니다. 여기서는 다운로드 폴더에 저장합니다.', 'Picking a folder works only in Chrome and Edge on a computer. Files go to the download folder here.'));
      try { const h = await showDirectoryPicker({ id: 'penny-' + id, mode: 'readwrite', startIn: id === 'record' ? 'videos' : 'documents' }); held[id] = h; await run('readwrite', s => s.put(h, id)); } catch (e) { if (e.name !== 'AbortError') throw e; }
    },
    async reset(id) { delete held[id]; if (can) await run('readwrite', s => s.delete(id)); },
    // the picked folder if it may be written to; the browser may ask again, which needs the click this was called from
    async open(id) { await ready; const h = held[id], how = { mode: 'readwrite' }; try { return h && (await h.queryPermission(how) === 'granted' || await h.requestPermission(how) === 'granted') ? h : null; } catch { return null; } },
  };
})();
async function newFile(dir, name) {                            // never over a file that is there
  const dot = name.search(/\.(penny-bundle\.json|[\w-]+)$/), base = name.slice(0, dot), ext = name.slice(dot);
  for (let i = 1; ; i++) { const n = i > 1 ? `${base} (${i})${ext}` : name; try { await dir.getFileHandle(n); } catch (e) { if (e.name !== 'NotFoundError') throw e; return { name: n, handle: await dir.getFileHandle(n, { create: true }) }; } }
}
async function putFile(dir, name, blob) {                      // -> the words shown for where it went
  if (dir) try { const f = await newFile(dir, name), w = await f.handle.createWritable(); await w.write(blob); await w.close(); return dir.name + '/' + f.name; } catch (e) { console.warn('folder', e); }
  fileOf(blob, name); return name;
}
const pickFile = accept => new Promise(done => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.hidden = true; i.onchange = () => { done(i.files[0] || null); i.remove(); }; i.addEventListener('cancel', () => { done(null); i.remove(); }); document.body.append(i); i.click(); });

// ---- lists of symbols whose daily bars are collected
const collector = (() => {
  const lists = () => requireModule('./history-packs.cjs').filter(p => p.id !== 'kr-index').map(p => ({ id: p.id, group: p.group, asOf: p.asOf, source: p.source, symbols: p.symbols.filter(s => isStock(s)) })).filter(p => p.symbols.length);
  const chosen = () => { const known = lists().map(p => p.id), v = json('download-selection.json', {}); return (Array.isArray(v.packs) ? v.packs : []).filter(id => localStorage.getItem('penny.web.collect') === '1' && known.includes(id)); };
  const sides = { us: { status: 'idle' }, kr: { status: 'idle' } }; let run = null, only = null, errors = [];
  const wanted = () => { const all = only || [...new Set(lists().filter(p => chosen().includes(p.id)).flatMap(p => p.symbols))]; return { us: all.filter(isUs), kr: all.filter(s => !isUs(s)) }; };
  async function start() {
    if (run) return; await stocksReady; if (!hasStocks()) { askKey(); throw noKey(); }
    const want = wanted(); if (!want.us.length && !want.kr.length) throw new Error(say('받을 종목 묶음을 먼저 고르고 "선택 적용 · 다운로드"를 눌러 주세요.', 'Pick the symbol lists first, then press the apply button.'));
    const me = run = { stop: false }; errors = [];
    for (const k of ['us', 'kr']) sides[k] = { status: want[k].length ? 'waiting' : 'idle', total: want[k].length, checked: 0, rows: 0, updated: 0, failed: 0 };
    void (async () => {
      try {
        for (const k of ['us', 'kr']) {
          const s = sides[k]; if (!s.total) continue; s.status = 'running';
          for (let i = 0; i < want[k].length && !me.stop; i += 60) {      // three requests at a time
            const part = want[k].slice(i, i + 60); s.symbol = part[0]; const got = await dayStore.fill(part, 2); if (got.member) throw noKey();
            s.checked += part.length; s.rows += got.rows; s.updated += part.length - got.failed.length; s.failed += got.failed.length; errors.push(...got.failed.map(f => ({ symbol: f.symbol, interval: '1d', message: f.message }))); errors = errors.slice(-20);
          }
          if (me.stop) break; s.status = 'complete'; s.lastComplete = Date.now(); s.symbol = '';
        }
      } catch (e) { errors.push({ message: e.message }); for (const s of Object.values(sides)) if (['running', 'waiting'].includes(s.status)) s.status = 'error'; }
      finally { for (const s of Object.values(sides)) if (['running', 'waiting'].includes(s.status)) s.status = 'paused'; run = null; }
    })();
  }
  const pause = () => { if (run) run.stop = true; };
  const side = k => { const s = sides[k], n = s.total || wanted()[k].length; return { ...s, total: n, checked: s.checked || 0, enabled: n > 0 && !['paused', 'idle', 'error'].includes(s.status), active: true, userPaused: s.status === 'paused' }; };
  return {
    start, pause,
    selection: () => ({ packs: lists().map(({ symbols, ...p }) => ({ ...p, count: symbols.length })), selection: { packs: chosen(), intervals: ['1d'], macro: false } }),
    async apply(p) { await stocksReady; if (!hasStocks()) { askKey(); throw noKey(); } const known = lists().map(x => x.id); store('download-selection.json', { packs: (p.packs || []).filter(id => known.includes(id)), intervals: ['1d'], macro: false }); localStorage.setItem('penny.web.collect', '1'); only = null; pause(); while (run) await new Promise(r => setTimeout(r, 100)); for (const k of ['us', 'kr']) sides[k] = { status: 'idle' }; if (chosen().length) await start(); return {}; },
    async some(p) {
      if (p.resume) return start();
      const names = p.packs ? lists().filter(x => p.packs.includes(x.id)).flatMap(x => x.symbols) : (p.symbols || []).map(s => { try { return symbolOf(s); } catch { return ''; } }).filter(s => s && isStock(s));
      if (!names.length) throw new Error(say('받을 수 있는 주식 종목이 없습니다. 예: NVDA, AAPL', 'No stock to download. Example: NVDA, AAPL'));
      if (run) throw new Error(say('이미 받는 중입니다. 먼저 일시정지를 눌러 주세요.', 'A download is running. Pause it first.'));
      only = [...new Set(names)]; await start();
    },
    state() { const us = side('us'), kr = side('kr'), busy = !!run; return { status: 'idle', tossConfigured: false, usDailySource: 'yahoo', lanes: {}, yahoo: us, krYahoo: kr, errors, webErrors: errors.length ? errors.slice(-3) : [], canResume: !busy }; },
  };
})();

// ---- bars of a period as one CSV file; the ones of stocks stay for the chart too
const ranges = (() => {
  let s = { status: 'idle', done: 0, total: 0, rows: 0, errors: [] }, stop = null;
  async function start(p) {
    if (stop) return s; const symbols = [...new Set(String(p.symbols || '').toUpperCase().split(/[\s,;]+/).filter(Boolean))], from = Date.parse(p.from + 'T00:00:00Z') / 1000, to = Date.parse(p.to + 'T00:00:00Z') / 1000 + 86400, tf = ['1m', '15m', '30m', '1h', '1d'].includes(p.interval) ? p.interval : '1d';
    if (!symbols.length || symbols.length > 50 || !(from < to)) throw new Error(say('종목(최대 50개)과 기간을 확인해 주세요.', 'Check the symbols (50 at most) and the period.'));
    const wrong = symbols.filter(x => !COIN.test(x) && !isStock(x)); if (wrong.length) throw new Error(say('웹에서 받을 수 없는 종목: ', 'Not available on the web: ') + wrong.join(', '));
    if (!hasStocks() && symbols.some(x => !COIN.test(x))) { askKey(); throw noKey(); }
    const dir = await outFolders.open('export'), me = stop = new AbortController(); s = { status: 'running', done: 0, total: symbols.length, rows: 0, errors: [] };
    void (async () => {
      const parts = ['symbol,time_utc,open,high,low,close,volume\r\n'];
      for (const symbol of symbols) {
        if (me.signal.aborted) break; s.symbol = symbol; const had = s.rows;
        try {
          const { bars } = await download(symbol, tf, from, to, { signal: me.signal, onStep: n => { s.rows = had + n; } }); s.rows = had + bars.length;
          if (bars.length) parts.push(bars.map(b => [symbol, tf === '1d' ? new Date(b.time * 1000).toISOString().slice(0, 10) : new Date(b.time * 1000).toISOString().replace('.000', ''), b.open, b.high, b.low, b.close, b.volume].join(',') + '\r\n').join(''));
          else s.errors.push({ symbol, message: say('이 기간의 자료가 없습니다', 'no data for this period') });
        } catch (e) { s.rows = had; if (!me.signal.aborted) s.errors.push({ symbol, message: e.message }); }
        s.done++;
      }
      try { if (parts.length > 1) s.message = say('저장: ', 'Saved: ') + await putFile(dir, `Penny-${symbols.length > 1 ? symbols.length + '-symbols' : symbols[0]}-${tf}-${p.from}-${p.to}.csv`, new Blob(parts, { type: 'text/csv' })); } catch (e) { s.message = e.message; }
      s.symbol = ''; s.status = me.signal.aborted ? 'stopped' : parts.length < 2 ? 'error' : s.errors.length ? 'partial' : 'complete'; stop = null;
    })();
    return s;
  }
  return { start, state: () => s, cancel: () => { if (stop) { stop.abort(); s.status = 'stopping'; } return s; } };
})();

// ---- saved prices as a .penny-data file, the format of the PC app (transfer.cjs): PCDT1 + gzip of one JSON record a line
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
async function pricesOut() {
  const dir = await outFolders.open('export'); let files = 0, bytes = 0, told = 0; const text = new TextEncoder();
  const lines = (async function* () {
    yield JSON.stringify({ type: 'manifest', version: 1, createdAt: new Date().toISOString(), includeSecrets: false, scope: 'charts' }) + '\n';
    for await (const f of barStore.dump()) {
      const p = 'crypto-history/' + f.name; yield JSON.stringify({ type: 'start', path: p }) + '\n';
      for (let i = 0; i < f.data.length; i += 65536) yield JSON.stringify({ type: 'chunk', path: p, data: b64(f.data.subarray(i, i + 65536)) }) + '\n';
      yield JSON.stringify({ type: 'end', path: p }) + '\n'; files++; bytes += f.data.length;
      if (Date.now() - told > 150) { told = Date.now(); emit('transfer:progress', { scope: 'charts', operation: 'export', files, bytes }); }
    }
    yield JSON.stringify({ type: 'complete', files, bytes }) + '\n';
  })();
  const body = new ReadableStream({ async pull(c) { const { done, value } = await lines.next(); if (done) c.close(); else c.enqueue(text.encode(value)); } });
  const packed = await new Response(body.pipeThrough(new CompressionStream('gzip'))).blob(); if (!files) throw new Error(say('저장된 시세가 아직 없습니다. 차트를 한 번 열면 저장됩니다.', 'There are no saved prices yet. They are saved when you open a chart.'));
  return { files, bytes, saved: await putFile(dir, `Penny-chart-data-${stampOf()}.penny-data`, new Blob(['PCDT1', packed])) };
}
async function pricesIn(file) {
  const bad = () => new Error(say('Penny Chart 차트 자료 파일(.penny-data)이 아니거나 파일이 손상됐습니다.', 'This is not a Penny Chart chart-data file (.penny-data), or it is damaged.'));
  if (await file.slice(0, 5).text() !== 'PCDT1') throw bad();
  const reader = file.slice(5).stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader();
  let rest = '', manifest = false, complete = false, now = null, files = 0, bytes = 0, skipped = 0, told = 0;
  const line = async l => {
    if (!l || !now && l.startsWith('{"type":"chunk"')) return;            // a piece of a file that is left out
    const r = JSON.parse(l); if (!manifest) { if (r.type !== 'manifest' || r.version !== 1 || r.scope !== 'charts') throw bad(); manifest = true; return; }
    if (r.type === 'complete') { complete = true; return; }
    if (r.type === 'start') { const name = /^crypto-history\/([^/]+)$/.exec(r.path)?.[1]; if (name && barStore.fits(name) && !name.startsWith('KRW-')) now = { name, parts: [], size: 0 }; else { now = null; skipped++; } }
    else if (r.type === 'chunk' && now) { const c = Uint8Array.from(atob(r.data), x => x.charCodeAt(0)); now.size += c.length; if (now.size > 40e6) throw bad(); now.parts.push(c); }
    else if (r.type === 'end' && now) { const f = now; now = null; if (await barStore.take(f.name, await new Blob(f.parts).arrayBuffer())) { files++; bytes += f.size; } else skipped++; if (Date.now() - told > 150) { told = Date.now(); emit('transfer:progress', { scope: 'charts', operation: 'import', files, bytes }); } }
  };
  try {
    for (;;) { const { done, value } = await reader.read(); if (done) break; rest += value; let at, from = 0; while ((at = rest.indexOf('\n', from)) >= 0) { await line(rest.slice(from, at)); from = at + 1; } rest = rest.slice(from); if (rest.length > 24e6) throw bad(); }
    await line(rest);
  } catch (e) { void reader.cancel().catch(() => {}); throw e instanceof SyntaxError || e instanceof TypeError || e.name === 'InvalidCharacterError' ? bad() : e; }
  if (!complete) throw bad(); await barStore.settle();
  return { files, bytes, note: skipped ? say(` 파일 ${skipped}개는 PC 앱 전용 형식이라 뺐습니다. 주식 시세는 종목을 열면 다시 받습니다.`, ` ${skipped} files are in a format only the PC app reads and were left out. Stock prices are fetched again when you open the symbol.`) : '' };
}

let droppedFile = null;
function startDataPage() {
  const B = requireModule('./bundle-files.cjs'); B.register({ ipcMain, dialog: {}, BrowserWindow, app });
  if (!outFolders.can) document.documentElement.classList.add('penny-nofolder');
  answer('bundle:save', async p => { if (typeof p.text !== 'string' || p.text.length > 64e6) throw new Error('too large'); JSON.parse(p.text); return { saved: await putFile(await outFolders.open('export'), `Penny-settings-${stampOf()}.penny-bundle.json`, new Blob([p.text], { type: 'application/json' })) }; });
  answer('bundle:open', async () => { const f = await pickFile('.json,application/json'); if (!f) return { canceled: true }; if (f.size > 64e6) throw new Error(say('파일이 너무 큽니다.', 'The file is too large.')); return { text: await f.text(), name: f.name }; });
  answer('transfer:restart', () => { location.reload(); return {}; });
  let busy = false; const once = fn => async p => { if (busy) throw new Error(say('다른 작업이 끝난 뒤 다시 눌러 주세요.', 'Wait until the other task is done.')); busy = true; try { return await fn(p); } finally { busy = false; } };
  answer('transfer:charts-export', once(pricesOut));
  answer('transfer:charts-import', once(async p => { const f = p.source ? droppedFile : await pickFile('.penny-data'); droppedFile = null; return f ? pricesIn(f) : { cancelled: true }; }));

  answer('data:export-folder', async () => { await outFolders.ready; return { path: outFolders.place('export') }; });
  answer('data:export-folder-choose', async () => { await outFolders.pick('export'); return { path: outFolders.place('export') }; });
  answer('data:export-folder-open', async () => { await outFolders.reset('export'); return { path: outFolders.place('export') }; });      // the button reads "default" here (build.cjs)
  const record = () => ({ path: outFolders.place('record'), isDefault: !outFolders.own('record') });
  answer('record:folder-get', async () => { await outFolders.ready; return record(); });
  answer('record:folder-choose', async () => { await outFolders.pick('record'); return record(); });
  answer('record:folder-reset', async () => { await outFolders.reset('record'); return record(); });
  answer('record:folder', record); answer('record:reveal', () => ({}));
  // the video is written while it is recorded when there is a folder, else it is downloaded at the end
  const films = new Map(); let film = 0;
  handlers.set('record:save', async (_e, p = {}) => {
    try {
      if (p.stage === 'open') {
        const name = `Penny-${String(p.name || 'chart').replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'chart'}-${stampOf()}.${p.ext === 'mp4' ? 'mp4' : 'webm'}`, id = String(++film), f = { name, ext: p.ext, size: 0, parts: [] }, dir = await outFolders.open('record');
        if (dir) try { const n = await newFile(dir, name); f.out = await n.handle.createWritable(); f.shown = dir.name + '/' + n.name; } catch (e) { console.warn('record folder', e); }
        films.set(id, f); return { ok: true, id, file: f.shown || name };
      }
      const f = films.get(String(p.id)); if (!f) throw new Error('no recording');
      if (p.stage === 'chunk') { if (p.bytes?.length) { f.size += p.bytes.length; if (f.out) await f.out.write(p.bytes); else f.parts.push(new Blob([p.bytes])); } return { ok: true }; }
      films.delete(String(p.id)); await f.out?.close(); if (!f.size) throw new Error(say('녹화된 내용이 없습니다.', 'Nothing was recorded.'));
      if (!f.out) fileOf(new Blob(f.parts, { type: f.ext === 'mp4' ? 'video/mp4' : 'video/webm' }), f.name); return { ok: true, file: f.shown || f.name };
    } catch (e) { return { ok: false, error: e.message }; }
  });

  const place = async () => { const f = barStore.folder(), u = await barAccess.usage(); return { path: f.active ? f.name + '/Penny Chart' : say('이 브라우저', 'This browser'), bytes: u.bytes }; };
  answer('history:location', place);
  answer('history:location-set', async () => { if (!outFolders.can) throw new Error(say('폴더 지정은 PC의 Chrome과 Edge에서만 됩니다. 시세는 이 브라우저 안에 저장합니다.', 'Picking a folder works only in Chrome and Edge on a computer. Prices are kept inside this browser.')); try { await barStore.pickFolder(); } catch (e) { if (e.name !== 'AbortError') throw e; } return { changed: true }; });
  answer('market:history-stats', async () => { const u = await barAccess.usage(), e = await navigator.storage?.estimate?.().catch(() => null); return { charts: u.count, candles: 0, bytes: u.bytes, freeBytes: e?.quota ? Math.max(0, e.quota - e.usage) : null }; });
  answer('market:history-clear', async () => { collector.pause(); await barAccess.clear(); return { cleared: true }; });
  answer('market:download-selection', collector.selection); answer('market:download-apply', collector.apply); answer('market:download-state', collector.state);
  answer('market:download-start', async p => { await collector.some(p); return {}; }); answer('market:download-pause', () => { collector.pause(); return {}; });
  answer('data:yahoo-configure', async p => { if (p.enabled) await collector.start(); else collector.pause(); return {}; });
  answer('market:prefetch-state', () => ({ status: 'idle' }));
  answer('history:range-start', ranges.start); answer('history:range-status', ranges.state); answer('history:range-cancel', ranges.cancel);
}
