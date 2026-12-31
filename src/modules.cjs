const {t:L}=require('./main-locale.cjs');
// Penny modules: a sub-tab that carries its own small web page (HTML + CSS + JS in ONE json file).
//
//   userData/modules/inbox/<id>.penny-module.json       AI (or the user) proposes here; never runs until the user installs it
//   userData/modules/installed/<id>.penny-module.json   installed modules; shown as sub-tabs
//   userData/modules/data/<id>.json                     the module's own small key-value storage
//
// Safety model: the page never runs inside the app's own page. It is served from the penny-module:// scheme into a sandboxed
// <iframe sandbox="allow-scripts"> (opaque origin, no network, no popups, no top navigation) and can only talk to the app
// through window.penny (a postMessage bridge in renderer/module-host.mjs that checks the module's declared permissions).
const fs = require('fs'), path = require('path');

const FORMAT = 'penny-module/1';
const SCHEME = 'penny-module';
const MAX_HTML = 512 * 1024;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;
const PERMISSIONS = {
  'quotes.read': L("ui.8a9ee9f70630"),
  'candles.read': L("ui.efeba92e473f"),
  'symbols.open': L("ui.f32e46ac039b"),
  storage: L("ui.1927603988aa")
};
const CALLS = {
  'penny.quotes(symbols)': 'quotes.read  -> [{symbol,name,price,previousClose,changePercent,time}]',
  'penny.candles(symbol, interval, count)': L("ui.703b0a258620"),
  'penny.openChart(symbol)': L("ui.cea358311808"),
  'penny.storage.get(key) / penny.storage.set(key, value)': L("ui.9900e19089ac"),
  'penny.toast(text)': L("ui.45d8a3a9e2c7")
};

function validateModule(obj) {
  const errors = [], add = (p, m) => errors.push({ path: p, message: m });
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: [{ path: '$', message: L("ui.0e7243fbc51c") }] };
  for (const k of Object.keys(obj)) if (!['format', 'manifest', 'html'].includes(k)) add('$.' + k, L("ui.47839fceeab1"));
  if (obj.format !== FORMAT) add('$.format', '"' + FORMAT + L("ui.335c0454fc98"));
  const m = obj.manifest;
  if (!m || typeof m !== 'object') add('$.manifest', L("ui.df7d7b172a2d"));
  else {
    for (const k of Object.keys(m)) if (!['id', 'name', 'version', 'description', 'author', 'permissions'].includes(k)) add('$.manifest.' + k, L("ui.47839fceeab1"));
    if (typeof m.id !== 'string' || !ID_RE.test(m.id)) add('$.manifest.id', L("ui.2927c4f3d275"));
    else if (m.id === RUNNER_HOST) add('$.manifest.id', L("ui.e384d62c215c"));
    if (typeof m.name !== 'string' || !m.name.trim() || m.name.length > 20) add('$.manifest.name', L("ui.30ee36997e57"));
    if (typeof m.version !== 'string' || !/^[0-9]+[.][0-9]+[.][0-9]+$/.test(m.version)) add('$.manifest.version', L("ui.efa431c78fe0"));
    if (m.description !== undefined && (typeof m.description !== 'string' || m.description.length > 300)) add('$.manifest.description', L("ui.e8e866c00dc8"));
    if (m.author !== undefined && (typeof m.author !== 'string' || m.author.length > 60)) add('$.manifest.author', L("ui.95b4492fef7b"));
    if (!Array.isArray(m.permissions) || m.permissions.length > 8 || m.permissions.some(p => !Object.prototype.hasOwnProperty.call(PERMISSIONS, p))) add('$.manifest.permissions', L("ui.5221f2e049b3") + Object.keys(PERMISSIONS).join(', '));
  }
  if (typeof obj.html !== 'string' || !obj.html.trim()) add('$.html', L("ui.3d75df1e4b2c"));
  else if (Buffer.byteLength(obj.html) > MAX_HTML) add('$.html', L("ui.9c31bf31a848"));
  else {
    // an external file / network address can never load (the sandbox CSP blocks it), so reject it up front with a clear message
    if (/<(script|link|img|iframe|source|video|audio)[^>]+(src|href)\s*=\s*["']?\s*(https?:|\/\/|file:|ftp:)/i.test(obj.html)) add('$.html', L("ui.f613a8df1feb"));
    if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource|importScripts)\b/.test(obj.html)) add('$.html', L("ui.d711524bd5c9"));
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, errors: [], summary: { id: m.id, name: m.name, version: m.version, description: m.description || '', permissions: m.permissions, bytes: Buffer.byteLength(obj.html) } };
}

// The bridge shim that is injected into every module page (the module's own html never has to include it).
const SDK = `(function(){var n=0,p={};addEventListener('message',function(e){var d=e.data;if(!d||d.penny!==1||!p[d.id])return;var h=p[d.id];delete p[d.id];if(d.ok)h[0](d.data);else h[1](new Error(d.error||'failed'));});
function call(m,a){return new Promise(function(ok,no){var id=++n;p[id]=[ok,no];parent.postMessage({penny:1,id:id,method:m,args:a||{}},'*');});}
window.penny={quotes:function(s){return call('quotes',{symbols:s});},candles:function(s,i,c){return call('candles',{symbol:s,interval:i,count:c});},openChart:function(s){return call('openChart',{symbol:s});},
storage:{get:function(k){return call('storage.get',{key:k});},set:function(k,v){return call('storage.set',{key:k,value:v});}},toast:function(t){return call('toast',{text:t});}};})();`;
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:";
const RUNNER_HOST = 'script-runner'; // reserved: never a module id
const RUNNER_CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:";
const BASE_CSS = '<style>html,body{margin:0;background:#141414;color:#d4d4d4;font:13px/1.5 "Segoe UI","Malgun Gothic",system-ui,sans-serif}body{padding:10px}a,button{font:inherit}</style>';

function page(html) {
  const head = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + BASE_CSS + '<script>' + SDK + '</script>';
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + head) : '<!doctype html><html><head>' + head + '</head><body>' + html + '</body></html>';
}

function specText() {
  const perms = Object.entries(PERMISSIONS).map(([k, v]) => '  - ' + k + ': ' + v).join('\n');
  const calls = Object.entries(CALLS).map(([k, v]) => '  - ' + k + '  ' + v).join('\n');
  return L("ui.7fedcacdd996",{p0:(FORMAT),p1:(FORMAT),p2:(perms),p3:(calls),p4:(FORMAT)});
}

function register({ app, ipcMain, protocol }) {
  const root = path.join(app.getPath('userData'), 'modules'), inbox = path.join(root, 'inbox'), installed = path.join(root, 'installed'), data = path.join(root, 'data');
  for (const d of [inbox, installed, data]) fs.mkdirSync(d, { recursive: true });
  const fileOf = (dir, id) => path.join(dir, id + '.penny-module.json');
  const readOne = (dir, id) => {
    try {
      if (!ID_RE.test(id)) return null;
      const f = fileOf(dir, id), st = fs.statSync(f);
      if (!st.isFile() || st.size > MAX_HTML + 8192) return null;
      const obj = JSON.parse(fs.readFileSync(f, 'utf8')), v = validateModule(obj);
      return v.ok ? { obj, summary: v.summary } : { error: v.errors };
    } catch { return null; }
  };
  const names = dir => fs.readdirSync(dir).filter(n => n.endsWith('.penny-module.json')).map(n => n.slice(0, -'.penny-module.json'.length)).filter(id => ID_RE.test(id)).sort().slice(0, 100);
  const list = () => {
    const pick = dir => names(dir).map(id => { const r = readOne(dir, id); return r?.summary ? { ...r.summary } : { id, error: true }; });
    return { inbox: pick(inbox), installed: pick(installed) };
  };
  const wrap = fn => async (_e, p) => { try { return { ok: true, data: await fn(p || {}) }; } catch (e) { return { ok: false, error: { message: e.message } }; } };
  const atomic = (file, text) => { fs.writeFileSync(file + '.tmp', text); fs.renameSync(file + '.tmp', file); };

  // the page itself: penny-module://<id>/  (installed)   penny-module://preview-<id>/  (inbox preview)
  protocol.handle(SCHEME, req => {
    let host = '';
    try { host = new URL(req.url).hostname; } catch { /* handled below */ }
    // JavaScript indicator runner (renderer/script-runner.html): the same sandbox, plus eval inside a blob Worker so an endless loop can be stopped
    if (host === RUNNER_HOST) return new Response(fs.readFileSync(path.join(__dirname, 'renderer', 'script-runner.html'), 'utf8'), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': RUNNER_CSP, 'cache-control': 'no-store' } });
    const preview = host.startsWith('preview-'), id = preview ? host.slice(8) : host, rec = readOne(preview ? inbox : installed, id);
    if (!rec?.obj) return new Response('module not found', { status: 404 });
    return new Response(page(rec.obj.html), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, 'cache-control': 'no-store' } });
  });

  ipcMain.handle('modules:list', wrap(() => list()));
  ipcMain.handle('modules:spec', wrap(() => ({ text: specText() })));
  ipcMain.handle('modules:propose', wrap(({ module: input }) => {
    let obj = input;
    if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch { return { valid: false, errors: [{ path: '$', message: L("ui.b9375aa349dd") }] }; } }
    const v = validateModule(obj);
    if (!v.ok) return { valid: false, errors: v.errors };
    atomic(fileOf(inbox, obj.manifest.id), JSON.stringify(obj, null, 2));
    return { valid: true, summary: v.summary };
  }));
  ipcMain.handle('modules:install', wrap(({ id }) => {
    const r = readOne(inbox, String(id));
    if (!r?.obj) throw Error(L("ui.0a50d305a5d5"));
    atomic(fileOf(installed, r.summary.id), JSON.stringify(r.obj, null, 2));
    fs.unlinkSync(fileOf(inbox, r.summary.id));
    return { installed: r.summary };
  }));
  ipcMain.handle('modules:discard', wrap(({ id }) => { if (ID_RE.test(String(id))) fs.rmSync(fileOf(inbox, String(id)), { force: true }); return { discarded: id }; }));
  ipcMain.handle('modules:remove', wrap(({ id }) => {
    if (!ID_RE.test(String(id))) throw Error(L("ui.47341f0df63e"));
    fs.rmSync(fileOf(installed, String(id)), { force: true });
    fs.rmSync(path.join(data, String(id) + '.json'), { force: true });
    return { removed: id };
  }));
  // per-module storage (the renderer passes the id of the iframe that asked; a module cannot name another module)
  const store = id => { try { return JSON.parse(fs.readFileSync(path.join(data, id + '.json'), 'utf8')); } catch { return {}; } };
  ipcMain.handle('modules:storage', wrap(({ id, op, key, value }) => {
    if (!ID_RE.test(String(id)) || typeof key !== 'string' || !key || key.length > 80) throw Error(L("ui.6a8560f5b0d4"));
    const all = store(id);
    if (op === 'get') return { value: all[key] ?? null };
    if (op !== 'set') throw Error(L("ui.b7b66815429f"));
    if (value === null || value === undefined) delete all[key]; else all[key] = value;
    const text = JSON.stringify(all);
    if (Buffer.byteLength(text) > 64 * 1024) throw Error(L("ui.f11505b7aa65"));
    atomic(path.join(data, id + '.json'), text);
    return { saved: true };
  }));
  return { list, validateModule };
}

// must run before app 'ready'
function registerScheme(electron) {
  electron.protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true } }]);
}

module.exports = { register, registerScheme, validateModule, specText, FORMAT, PERMISSIONS, SCHEME };
