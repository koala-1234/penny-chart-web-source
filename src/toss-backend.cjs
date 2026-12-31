const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const {t:L}=require('./main-locale.cjs');
const { app, BrowserWindow, ipcMain, dialog, Notification, safeStorage, shell, Menu } = require('electron');

const {AlpacaHistory,isUs}=require('./alpaca-history.cjs');
const {RangeDownload}=require('./range-download.cjs');
const {normalizeTossFlow}=require('./toss-flow.cjs');
let alpaca=null;
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {ApiScheduler} = require('./api-scheduler.cjs');
const apiScheduler = new ApiScheduler();
const {marketData}=require('./market-data/engine.cjs');   // 3.2.87: stores are opened only by the market data engine
const {HistoryPrefetch}=require('./history-prefetch.cjs');
const {HistoryDownload}=require('./history-download.cjs');
const {HistoryCoverage}=require('./history-coverage.cjs');
const historyPacks=require('./history-packs.cjs');
const {RETENTION,retentionLevel,retentionOf}=require('./history-store.cjs');
let historyRoot,historyStore,historyPrefetch,historyDownload,historyClearing=false,historyAutoEnabled=false,minuteGaps=null;
// 3.3.7: 받을 순서의 우선 종목 = 화면 쪽(열린 차트·탭·관심·최근 검색) + 코스피 시가총액 상위 200(코스피200 근사).
let userPriority=[],kospiTop=[];
// 3.3.7 (user): 국내 1분봉은 최근 2개월(minute-gap WINDOW)을 받고 그 기간 원본을 보관한다.
const KR_MINUTE=/^(\d[0-9A-Z]{5}|KOSPI|KOSDAQ)$/,krMinuteKeep=s=>KR_MINUTE.test(String(s||''))?require('./minute-gap.cjs').WINDOW:0;
const krMinuteSymbols=()=>[...new Set((historyDownload?.state?.tasks||[]).filter(t=>t.interval==='1m'&&krMinuteKeep(t.symbol)).map(t=>t.symbol))];
// 우선 종목(열린 차트·관심·코스피 상위 200) 먼저, 그다음 국내 전 종목. 6시간 안에 채운 종목은 건너뛴다.
// 우선 목록(열린 차트·관심·최근 검색)에는 코인·지표도 섞여 있다. 백그라운드는 국내 종목만(미국은 차트를 열 때 채운다).
const queueKrMinutes=()=>{if(!historyAutoEnabled||!minuteGaps||!historyDownload)return 0;/* 3.3.11: priority is only set once the window sends its symbols; the 60 s timer can run first */return minuteGaps.add([...(historyDownload.priority||[]),...krMinuteSymbols()].filter(s=>krMinuteKeep(s)>0),{minAge:6*3600000});};
let historyTimer,historySnapshotBusy=false;

const APP_NAME = 'Penny Chart';
const API_BASE = 'https://openapi.tossinvest.com';
const WS_URL = 'wss://openapi-ws.tossinvest.com/ws/v1';

const DEFAULT_SETTINGS = {
  mockMode: true,
  clientId: '',
  accountSeq: '',
  liveOrdersEnabled: false,
  smoothRendering: true,
  wickDisplay: 'soft',
  priceView: 'body',
  sessionMode: 'all',
  maxOrderAmountKrw: 1000000,
  notifications: true,
  alwaysOnTop: false,
  theme: 'dark',
  accent: 'cyan',
  density: 'compact',
  chartLibraryVersion: '2.6.0',
  defaultSymbol: '005930',
  defaultInterval: '5m',
  windowBounds: null
};

let mainWindow = null;const streamWindows=new Set(),windowSubscriptions=new Map();let lastWindowCleanup;
function updateWindowSubscriptions(){const next=[...new Set([...[...windowSubscriptions.values()].flatMap(s=>s.charts),...[...windowSubscriptions.values()].flatMap(s=>s.all)])].slice(0,10).sort();if(JSON.stringify(next)===JSON.stringify(realtime.symbols)&&['connected','connecting','mock','idle'].includes(realtime.state))return;realtime.symbols=next;realtime.accountSeq='';if(!next.length){cleanupRealtime();realtime.state='idle';}else if(realtime.ws?.readyState===1&&!rawSettings().mockMode)sendSubscriptions();else connectRealtime().catch(()=>{});}
function attachTossWindow(window){streamWindows.add(window);const id=window.webContents.id;window.webContents.setBackgroundThrottling(!rawSettings().smoothRendering&&!app.openalgoBackground?.keepAlive());window.on('closed',()=>{streamWindows.delete(window);windowSubscriptions.delete(id);mainWindow=[...streamWindows][0]||null;if(!streamWindows.size)lastWindowCleanup?.();else updateWindowSubscriptions();});}
let tokenPending = null;
let connectionGeneration = 0;
let tokenCache = { token: null, expiresAt: 0, clientId: '' };
let realtime = {
  ws: null,
  symbols: [],
  accountSeq: '',
  state: 'disconnected',
  retry: 0,
  pingTimer: null,
  reconnectTimer: null,
  mockTimer: null,
  lastError: null, receivedTicks:0
};

function dataDir() {
  const dir = app.getPath('userData');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function settingsPath() { return path.join(dataDir(), 'settings.json'); }
function auditPath() { return path.join(dataDir(), 'trading_audit.jsonl'); }

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function encryptSecret(text) {
  if (!text) return '';
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return 'enc:' + safeStorage.encryptString(text).toString('base64');
    }
  } catch (e) { if (e && e.code === 'VAULT_LOCKED') throw apiError(e.message); }
  throw apiError(L("ui.9ec4c1850fa8"));
}

function decryptSecret(value) {
  if (!value) return '';
  try {
    if (value.startsWith('enc:') && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(value.slice(4), 'base64'));
    }
    if (value.startsWith('b64:')) return Buffer.from(value.slice(4), 'base64').toString('utf8');
  } catch {}
  return '';
}

function rawSettings() {
  const settings = { ...DEFAULT_SETTINGS, ...readJson(settingsPath(), {}) };
  if (!settings.clientId || !decryptSecret(settings.clientSecretEncrypted || '')) settings.mockMode = true;
  return settings;
}

function publicSettings() {
  const s = rawSettings();
  const secret = decryptSecret(s.clientSecretEncrypted || '');
  delete s.clientSecretEncrypted;
  return { ...s, hasClientSecret: Boolean(secret), encryptionAvailable: safeStorage.isEncryptionAvailable() };
}

function writeSettings(patch) {
  const current = rawSettings();
  const next = { ...current, ...patch };
  if (Object.prototype.hasOwnProperty.call(patch, 'clientSecret')) {
    if (patch.clientSecret) next.clientSecretEncrypted = encryptSecret(String(patch.clientSecret));
    else if (patch.clearSecret) delete next.clientSecretEncrypted;
    delete next.clientSecret;
    delete next.clearSecret;
  }
  fs.writeFileSync(settingsPath(), JSON.stringify(next, null, 2), 'utf8');
  if (mainWindow && Object.prototype.hasOwnProperty.call(patch, 'alwaysOnTop')) {
    mainWindow.setAlwaysOnTop(Boolean(patch.alwaysOnTop));
  }
  if(Object.hasOwn(patch,'smoothRendering'))for(const w of streamWindows)if(!w.isDestroyed())w.webContents.setBackgroundThrottling(!Boolean(patch.smoothRendering)&&!app.openalgoBackground?.keepAlive());
  if (['clientId','clientSecret','clearSecret'].some(k=>Object.prototype.hasOwnProperty.call(patch,k))) {
    tokenCache = { token: null, expiresAt: 0, clientId: '' }; tokenPending = null;
  }
  return publicSettings();
}

function audit(event, detail = {}) {
  const safe = JSON.parse(JSON.stringify(detail, (key, value) => {
    if (/secret|token|authorization/i.test(key)) return '[REDACTED]';
    return value;
  }));
  const row = JSON.stringify({ at: new Date().toISOString(), event, ...safe }) + '\n';
  try { fs.appendFileSync(auditPath(), row, 'utf8'); } catch {}
}

function isKrSymbol(symbol) { return /^\d[0-9A-Z]{5}$/i.test(String(symbol || '').trim()); }
function marketOf(symbol) { return isKrSymbol(symbol) ? 'kr' : 'us'; }
function unwrap(json) {
  if (json && Object.prototype.hasOwnProperty.call(json, 'result')) return json.result;
  if (json && Object.prototype.hasOwnProperty.call(json, 'data') && !json.error) return json.data;
  return json;
}

function apiError(message, status = 0, payload = null) {
  const e = new Error(message);
  e.status = status;
  e.payload = payload;
  return e;
}

let tossIpBlockedAt = 0;
async function getToken(credentials = null) {
  const s = rawSettings();
  const clientId = credentials?.clientId ?? s.clientId;
  const clientSecret = credentials?.clientSecret ?? decryptSecret(s.clientSecretEncrypted || '');
  if (!clientId || !clientSecret) throw apiError(L("ui.6b7c9dce2a73"));
  const key = clientId + ':' + crypto.createHash('sha256').update(clientSecret).digest('hex');
  if (tokenCache.token && tokenCache.key === key && Date.now() < tokenCache.expiresAt - 60000) return tokenCache.token;
  if (tokenPending?.key === key) return tokenPending.promise;
  const pending = (async () => {
  const form = new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret });
  const res = await apiScheduler.run('/oauth2/token','POST',()=>fetch(`${API_BASE}/oauth2/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form, signal: AbortSignal.timeout(10000)
  }));
  const json = await res.json().catch(() => ({}));
  // 3.2.92: remember an IP block (403 "IP address not allowed") so the download list can say why Toss stopped
  tossIpBlockedAt = !res.ok && /IP address not allowed/i.test(String(json?.error_description || '')) ? Date.now() : 0;
  if (!res.ok || !json.access_token) throw apiError(json?.error_description || json?.error || L("ui.f78762c6fae6",{p0:(res.status)}), res.status, json);
  const expiresSec = Number(json.expires_in || 3600);
  tokenCache = { token: json.access_token, expiresAt: Date.now() + expiresSec * 1000, clientId, key };
  return tokenCache.token;
  })();
  tokenPending = {key,promise:pending};
  try { return await pending; } finally { if(tokenPending?.promise===pending) tokenPending=null; }
}

async function tossRequest(apiPath, options = {}) {
  const s = rawSettings();
  if (s.mockMode && !options.forceLive) throw apiError('MOCK_MODE', 299);
  const token = await getToken(options.credentials || null);
  const url = new URL(apiPath, API_BASE);
  for (const [k, v] of Object.entries(options.query || {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  const accountSeq = options.accountSeq ?? s.accountSeq;
  if (options.account && accountSeq !== undefined && accountSeq !== null && accountSeq !== '') headers['X-Tossinvest-Account'] = String(accountSeq);
  let body;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const method=options.method || 'GET';
  const res = await apiScheduler.run(apiPath,method,()=>fetch(url, { method, headers, body, signal: AbortSignal.timeout(10000) }),{priority:options.background?-10:0});
  const json = await res.json().catch(() => ({}));
  // A token can be replaced by another sign-in with the same key (e.g. a second app instance).
  // Drop the cached token and retry once with a fresh one instead of failing the request.
  if (res.status === 401 && !options.retriedAuth && !options.credentials) {
    if (tokenCache.token === token) tokenCache = { token: null, expiresAt: 0, clientId: '' };
    return tossRequest(apiPath, { ...options, retriedAuth: true });
  }
  if (!res.ok || json?.error) {
    const msg = json?.error?.message || json?.message || L("ui.89e58cdbff3a",{p0:(res.status)});
    const err = apiError(msg, res.status, json);
    if (/IP address not allowed/i.test(String(msg) + ' ' + String(json?.error_description || ''))) tossIpBlockedAt = Date.now();
    // 3.2.87: still 401 with a token issued a moment ago = another PC / app took the key's token again (Toss keeps one per key)
    if (res.status === 401 && options.retriedAuth) err.tokenReplaced = true;
    throw err;
  }
  tossIpBlockedAt = 0;
  return unwrap(json);
}

function hashSymbol(symbol) {
  let h = 2166136261;
  for (const ch of String(symbol)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return Math.abs(h >>> 0);
}

function mockBase(symbol) {
  const h = hashSymbol(symbol);
  if (isKrSymbol(symbol)) return 20000 + (h % 150000);
  return 20 + (h % 50000) / 100;
}

// One time-addressed price path: paging and live quotes use the same prices.
// Each scale interpolates independent seeded returns; no periodic sine/reset pattern.
function mockPriceAt(symbol, timeMs) {
  const t=timeMs/1000, seed=hashSymbol(symbol);
  const scales=[[15,.00018],[90,.00045],[420,.0012],[1800,.0025],[7200,.0045],[86400,.018],[604800,.045],[2592000,.09],[31536000,.16]];
  let logReturn=0;
  for(let j=0;j<scales.length;j++) {
    const [period,amplitude]=scales[j],index=Math.floor(t/period),fraction=t/period-index;
    const random=i=>hashSymbol(seed+':'+j+':'+i)/4294967295*2-1;
    logReturn+=amplitude*(random(index)*(1-fraction)+random(index+1)*fraction);
  }
  return mockBase(symbol)*Math.exp(logReturn);
}
function mockBucket(time, interval) {
  const d=new Date(time*1000);
  if(interval==='1M') return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000;
  if(interval==='1W') return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-(d.getUTCDay()+6)%7)/1000;
  const seconds={'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'1d':86400}[interval]||60;
  return Math.floor(time/seconds)*seconds;
}
function mockNextBucket(time,interval) {
  if(interval==='1M'){const d=new Date(time*1000);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)/1000;}
  return time+({'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'1d':86400,'1W':604800}[interval]||60);
}
function generateMockCandles(symbol, interval='1m', count=200, before=null) {
  const now=Date.now()/1000;
  let time=mockBucket(before?Date.parse(before)/1000:now,interval);
  const candles=[];
  for(let i=0;i<count;i++) {
    const end=Math.min(mockNextBucket(time,interval),now);
    const open=mockPriceAt(symbol,time*1000),close=mockPriceAt(symbol,end*1000);
    let high=Math.max(open,close),low=Math.min(open,close);
    const sampleStep=end-time<=14400?60:3600;
    for(let sample=time;sample<end;sample+=sampleStep) {
      const value=mockPriceAt(symbol,sample*1000);high=Math.max(high,value);low=Math.min(low,value);
    }
    const wick=open*.00012*(.2+hashSymbol(symbol+':wick:'+time)/4294967295)*Math.sqrt(Math.max(0,end-time)/60);
    const volume=Math.round((isKrSymbol(symbol)?2400:700)*Math.max(0,end-time)/60*(.3+hashSymbol(symbol+':volume:'+time)/4294967295*1.7));
    candles.push({timestamp:new Date(time*1000).toISOString(),openPrice:String(open),highPrice:String(high+wick),lowPrice:String(low-wick),closePrice:String(close),volume:String(volume),currency:isKrSymbol(symbol)?'KRW':'USD'});
    time=mockBucket(time-1,interval);
  }
  return {candles,nextBefore:new Date(time*1000).toISOString()};
}

function mockSnapshot(symbol) {
  const base = mockBase(symbol);
  const last = mockPriceAt(symbol, Date.now());
  const step = isKrSymbol(symbol) ? Math.max(10, Math.round(last * 0.0007 / 10) * 10) : Math.max(0.01, last * 0.0008);
  const asks = [], bids = [];
  for (let i = 1; i <= 10; i++) {
    asks.push({ price: String(last + step * i), volume: String(500 + ((hashSymbol(symbol + 'a' + i) % 9000))) });
    bids.push({ price: String(last - step * i), volume: String(500 + ((hashSymbol(symbol + 'b' + i) % 9000))) });
  }
  const trades = Array.from({ length: 40 }, (_, i) => ({
    price: String(mockPriceAt(symbol, Date.now() - i * 2500)), volume: String(1 + (hashSymbol(symbol + i) % 500)), timestamp: new Date(Date.now() - i * 2500).toISOString(), currency: isKrSymbol(symbol) ? 'KRW' : 'USD'
  }));
  return {
    prices: [{ symbol, timestamp: new Date().toISOString(), lastPrice: String(last), previousClose:String(mockPriceAt(symbol,mockBucket(Date.now()/1000,'1d')*1000)), currency: isKrSymbol(symbol) ? 'KRW' : 'USD' }],
    orderbook: { timestamp: new Date().toISOString(), currency: isKrSymbol(symbol) ? 'KRW' : 'USD', asks, bids },
    trades,
    limits: { timestamp: new Date().toISOString(), upperLimitPrice: String(base * 1.3), lowerLimitPrice: String(base * 0.7), currency: isKrSymbol(symbol) ? 'KRW' : 'USD' },
    stocks: [{ symbol, name: isKrSymbol(symbol) ? L("ui.339f36ccade7",{p0:(symbol)}) : symbol, englishName: symbol, market: isKrSymbol(symbol) ? 'KOSPI' : 'NASDAQ', securityType: 'STOCK', currency: isKrSymbol(symbol) ? 'KRW' : 'USD', status: 'ACTIVE' }]
  };
}

function mockPortfolio() {
  return {
    accounts: [{ accountNo: 'MOCK-0000', accountSeq: 1, accountType: 'MOCK' }],
    holdings: {
      totalPurchaseAmount: { krw: '12600000', usd: '2200' },
      marketValue: { amount: { krw: '13480000', usd: '2360' }, amountAfterCost: { krw: '13460000', usd: '2355' } },
      profitLoss: { amount: { krw: '880000', usd: '160' }, amountAfterCost: { krw: '860000', usd: '155' }, rate: '0.0698', rateAfterCost: '0.0682' },
      dailyProfitLoss: { amount: { krw: '121000', usd: '18' }, rate: '0.0091' },
      items: [
        { symbol: '005930', name: L("ui.ff0586ef8e2d"), marketCountry: 'KR', currency: 'KRW', quantity: '80', lastPrice: '74500', averagePurchasePrice: '69000', marketValue: { purchaseAmount: '5520000', amount: '5960000', amountAfterCost: '5950000' }, profitLoss: { amount: '440000', amountAfterCost: '430000', rate: '0.0797', rateAfterCost: '0.0779' }, dailyProfitLoss: { amount: '64000', rate: '0.0108' }, cost: { commission: '10000', tax: null } },
        { symbol: '000660', name: L("ui.eed8bb5d0a96"), marketCountry: 'KR', currency: 'KRW', quantity: '35', lastPrice: '214000', averagePurchasePrice: '202000', marketValue: { purchaseAmount: '7070000', amount: '7490000', amountAfterCost: '7470000' }, profitLoss: { amount: '420000', amountAfterCost: '400000', rate: '0.0594', rateAfterCost: '0.0566' }, dailyProfitLoss: { amount: '57000', rate: '0.0077' }, cost: { commission: '20000', tax: null } }
      ]
    },
    buyingPower: { krw: { currency: 'KRW', cashBuyingPower: '5200000' }, usd: { currency: 'USD', cashBuyingPower: '4100' } },
    commissions: []
  };
}

async function marketCandles(req,{live=false,routeDaily=true}={}) {
  const s = rawSettings();
  const interval = req.interval === '1d' ? '1d' : '1m';
  if (s.mockMode&&!live) return generateMockCandles(req.symbol, req.interval || '1m', Math.max(1, Math.min(Number(req.count || 200), 200)), req.before || null);
  if(routeDaily&&interval==='1d'&&isUs(req.symbol)&&alpaca?.configured()){
    const count=Math.max(1,Math.min(Number(req.count)||200,200)),adjusted=req.adjusted??true;
    const page=await alpaca.dailyCandles(req.symbol,{period2:req.before?Date.parse(req.before)/1000:undefined,count:count+1,adjusted,foreground:!req.background});
    const candles=page.slice(-count),result={candles,source:'alpaca',nextBefore:page.length>count?new Date(Date.parse(candles[0].timestamp)-1).toISOString():null};
    if(!req.transient&&!historyClearing&&candles.length){
      let saved;
      try{saved=await marketData(app).stores.alpaca().merge({symbol:req.symbol,interval,adjusted},result);}
      catch(e){if(req.requirePersist)throw e;return {...result,cacheWriteFailed:true};}
      result.historyReset=saved.reset;result.historyRevision=saved.revision;
    }
    return result;
  }
  const apiPath=['KOSPI','KOSDAQ'].includes(req.symbol)?'/api/v1/market-indicators/'+req.symbol+'/candles':'/api/v1/candles';
  const result=await tossRequest(apiPath, { background:!!req.background, query: { symbol: req.symbol, interval, count: Math.max(1, Math.min(Number(req.count || 200), 200)), before: req.before, adjusted: req.adjusted ?? true } });
  if(req.transient)return result;
  if(historyClearing){if(req.requirePersist)throw Error(L("ui.7659cc6c2a9d"));return result;}
  try{const stored=await historyStore.merge({...req,interval,adjusted:req.adjusted??true},result);if(stored.reset&&req.adjusted!==false)historyDownload?.invalidate(req.symbol,interval,stored.revision,historyAutoEnabled);return {...result,historyReset:stored.reset,historyRevision:stored.revision,dataIssues:stored.invalidCandles,newDataIssues:stored.newIssues};}catch(e){if(req.requirePersist)throw Error(L("ui.6548eb678916")+e.message);return {...result,cacheWriteFailed:true};}
}

async function marketSnapshot(symbol) {
  const s = rawSettings();
  if (s.mockMode) return mockSnapshot(symbol);
  const safe = async (fn, fallback) => { try { return await fn(); } catch { return fallback; } };
  const [prices, orderbook, trades, limits, stocks] = await Promise.all([
    safe(() => tossRequest('/api/v1/prices', { query: { symbols: symbol } }), []),
    safe(() => tossRequest('/api/v1/orderbook', { query: { symbol } }), null),
    safe(() => tossRequest('/api/v1/trades', { query: { symbol, count: 50 } }), []),
    safe(() => tossRequest('/api/v1/price-limits', { query: { symbol } }), null),
    safe(() => tossRequest('/api/v1/stocks', { query: { symbols: symbol } }), [])
  ]);
  return { prices, orderbook, trades, limits, stocks };
}

function sendStream(payload) {
  for(const window of streamWindows)if(!window.isDestroyed())window.webContents.send('stream:event',payload);
}

function stopMockStream() {
  if (realtime.mockTimer) clearInterval(realtime.mockTimer);
  realtime.mockTimer = null;
}

function startMockStream() {
  stopMockStream();
  realtime.state = 'mock';
  sendStream({ type: 'state', state: 'mock' });
  const emit = () => {
    for (const symbol of realtime.symbols) {
      const snap = mockSnapshot(symbol);
      const p = Number(snap.prices[0].lastPrice);
      sendStream({ type: 'message', topic: `trade:${marketOf(symbol)}:${symbol}`, data: { symbol, price: String(p), lastPrice: String(p), volume: String(1 + (hashSymbol(symbol + Date.now()) % 300)), timestamp: new Date().toISOString(), currency: isKrSymbol(symbol) ? 'KRW' : 'USD' } });
      sendStream({ type: 'message', topic: `orderbook:${marketOf(symbol)}:${symbol}`, data: { symbol, ...snap.orderbook } });
    }
  };
  emit();
  realtime.mockTimer = setInterval(emit, 500);
}

function cleanupRealtime(keepRetry = false) {
  connectionGeneration++;
  if (realtime.pingTimer) clearInterval(realtime.pingTimer);
  realtime.pingTimer = null;
  if (realtime.reconnectTimer) clearTimeout(realtime.reconnectTimer);
  realtime.reconnectTimer = null;
  stopMockStream();
  if (realtime.ws) {
    require('./socket-retire.cjs').retireSocket(realtime.ws);
  }
  realtime.ws = null;
  if (!keepRetry) realtime.retry = 0;
}

function subscriptionPayload() {
  const kr = realtime.symbols.filter(isKrSymbol);
  const us = realtime.symbols.filter((s) => !isKrSymbol(s));
  const arr = [{ id: `td-${Date.now().toString(36)}` }];
  if (kr.length) {
    arr.push({ type: 'trade:kr', codes: kr });
  }
  if (us.length) {
    arr.push({ type: 'trade:us', codes: us });
  }
  if (realtime.accountSeq) arr.push({ type: 'personal:order', codes: [String(realtime.accountSeq)] });
  return arr;
}

function sendSubscriptions() {
  if (realtime.ws && realtime.ws.readyState === 1) {
    try { realtime.ws.send(JSON.stringify(subscriptionPayload())); } catch {}
  }
}

async function connectRealtime() {
  cleanupRealtime(true);
  const generation = connectionGeneration;
  const s = rawSettings();
  if (s.mockMode) { startMockStream(); return; }
  if (!realtime.symbols.length && !realtime.accountSeq) { realtime.state = 'idle'; sendStream({ type: 'state', state: 'idle' }); return; }
  let WebSocket;
  try { WebSocket = require('ws'); } catch (e) {
    realtime.state = 'error'; realtime.lastError = L("ui.49dca7ce997e"); sendStream({ type: 'state', state: 'error', error: realtime.lastError }); return;
  }
  try {
    const token = await getToken();
    if(generation!==connectionGeneration) return;
    realtime.state = 'connecting';
    sendStream({ type: 'state', state: 'connecting' });
    const ws = new WebSocket(WS_URL, { headers: { Authorization: `Bearer ${token}` }, handshakeTimeout:10000 });
    realtime.ws = ws;
    ws.on('open', () => {
      realtime.state = 'connected'; realtime.retry = 0; realtime.lastError = null;
      sendStream({ type: 'state', state: 'connected' });
      sendSubscriptions();
      realtime.pingTimer = setInterval(() => { try { ws.send('PING'); } catch {} }, 60000);
    });
    ws.on('message', (buf) => {
      const text = String(buf);
      if (text === 'PONG') return;
      let payload; try { payload = JSON.parse(text); } catch { payload = { type: 'raw', raw: text }; }
      if(payload.type==='message' && payload.topic?.startsWith('trade:'))realtime.receivedTicks++;
      sendStream(payload);
    });
    ws.on('error', (err) => {
      if (/401/.test(err.message)) tokenCache = {token:null,expiresAt:0,clientId:''};
      realtime.lastError = err.message;
      sendStream({ type: 'state', state: 'error', error: err.message });
    });
    ws.on('close', (code, reason) => {
      realtime.state = 'disconnected';
      sendStream({ type: 'state', state: 'disconnected', code, reason: String(reason || '') });
      if (realtime.symbols.length || realtime.accountSeq) {
        const delay = Math.min(30000, 1000 * Math.pow(2, Math.min(realtime.retry++, 5)));
        realtime.reconnectTimer = setTimeout(() => connectRealtime().catch(() => {}), delay);
      }
    });
  } catch (e) {
    if(generation!==connectionGeneration) return;
    realtime.state = 'error'; realtime.lastError = e.message; sendStream({ type: 'state', state: 'error', error: e.message });
    if(realtime.symbols.length || realtime.accountSeq) {
      const delay=Math.min(30000,1000*2**Math.min(realtime.retry++,5));
      realtime.reconnectTimer=setTimeout(()=>connectRealtime().catch(()=>{}),delay);
    }
  }
}


function importPreviousCredentials() {
 // Chromium's Windows encryption key belongs to the source profile. Rewrap the
 // user's own credentials under this app's safeStorage key without exposing them.
 if(publicSettings().hasClientSecret)return;
 const source=path.join(app.getPath('appData'),'tossdesk-trader');
 const old=readJson(path.join(source,'settings.json'),{});
 if(!old.clientId||!old.clientSecretEncrypted?.startsWith('enc:'))return;
 try {
  const state=readJson(path.join(source,'Local State'),{});
  const wrapped=Buffer.from(state.os_crypt.encrypted_key,'base64');
  if(wrapped.subarray(0,5).toString()!=='DPAPI')return;
  const ps="Add-Type -AssemblyName System.Security; $v=[Console]::In.ReadToEnd(); $b=[Convert]::FromBase64String($v); $k=[Security.Cryptography.ProtectedData]::Unprotect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Write([Convert]::ToBase64String($k))";
  const key=Buffer.from(require('child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',ps],{input:wrapped.subarray(5).toString('base64'),encoding:'utf8',windowsHide:true,timeout:10000}).trim(),'base64');
  const encrypted=Buffer.from(old.clientSecretEncrypted.slice(4),'base64');
  if(encrypted.subarray(0,3).toString()!=='v10')return;
  const decipher=crypto.createDecipheriv('aes-256-gcm',key,encrypted.subarray(3,15));
  decipher.setAuthTag(encrypted.subarray(-16));
  const clear=Buffer.concat([decipher.update(encrypted.subarray(15,-16)),decipher.final()]);
  writeSettings({clientId:old.clientId,clientSecret:clear.toString('utf8'),mockMode:old.mockMode,defaultSymbol:old.defaultSymbol||'NVDA'});
  clear.fill(0);key.fill(0);
 }catch { /* The settings dialog remains available if the source profile cannot be opened. */ }
}
function registerToss(window,options={}) {
 mainWindow=window;attachTossWindow(window);
 const target=settingsPath();
 if(options.importPrevious!==false&&!fs.existsSync(target)) {
  const previous=path.join(app.getPath('appData'),'tossdesk-trader','settings.json');
  const old=readJson(previous,{});
  if(old.clientId && old.clientSecretEncrypted) {
   fs.writeFileSync(target,JSON.stringify({clientId:old.clientId,clientSecretEncrypted:old.clientSecretEncrypted,mockMode:old.mockMode,defaultSymbol:old.defaultSymbol||'NVDA',defaultInterval:'15m'},null,2));
  }
 }
 if(options.importPrevious!==false)importPreviousCredentials();
 const historyLoc=require('./history-location.cjs');historyRoot=historyLoc.resolveRoot({app,dialog,interactive:options.autoHistory!==false,existing:app.pennyHadUserData});
 historyStore=marketData(app).stores.useMainRoot(historyRoot);
 // 3.3.15: storage level (Settings > Data) sets how long Korean 1-minute originals and 15-minute summaries stay.
 historyStore.retention=historyLoc.readRetention(app);historyStore.minuteKeepMs=s=>krMinuteKeep(s)?retentionOf(historyStore.retention).krMinuteDays*86400000:0;
 historyPrefetch=new HistoryPrefetch({request:marketCandles,hasCredentials:()=>!rawSettings().mockMode});
 const downloadRequest=options.mockDownloads?async req=>{const r=await marketCandles(req);await historyStore.merge({...req,adjusted:req.adjusted??true},r);return r;}:marketCandles;
 historyDownload=new HistoryDownload({file:path.join(dataDir(),'history-download.json'),request:downloadRequest,stored:req=>historyStore.read({...req,adjusted:true,limit:200}),hasStored:async t=>t.interval==='1d'?!!(await historyStore.read({symbol:t.symbol,interval:'1d',limit:1})).candles.length:!!(await historyStore.readRollup({symbol:t.symbol,interval:'15m',limit:1})).length||!!(await historyStore.read({symbol:t.symbol,interval:'1m',limit:1})).candles.length,hasCredentials:()=>options.mockDownloads||!rawSettings().mockMode,ensure:options.mockDownloads?null:(req,opts)=>marketData(app).ensure(req,opts)});
 historyAutoEnabled=options.autoHistory!==false;
 // 3.3.7: 1분봉 최신 구멍 채우기(minute-gap.cjs). 백그라운드 수집은 과거 쪽으로만 내려가서, 작업 시작 뒤에 생긴 분봉이 비어 있었다.
 // A: 차트를 연 종목을 맨 앞에서 바로(foreground). B: 북마크·관심·열린 종목을 6시간마다 background로.
 historyDownload.skipMinute=t=>krMinuteKeep(t.symbol)>0;
 {const {MinuteGapQueue,fillMinuteGap,sinceFor}=require('./minute-gap.cjs');
  minuteGaps=new MinuteGapQueue({file:path.join(dataDir(),'minute-gap.json'),enabled:()=>!historyClearing&&!rawSettings().mockMode&&!!rawSettings().clientSecretEncrypted,
   fill:(symbol,{urgent,through,from,cancelled})=>fillMinuteGap({symbol,background:!urgent,cancelled,request:marketCandles,since:sinceFor({through,from}),onPage:p=>{minuteGaps.progress=p;if(urgent&&(p.pages===20||p.pages===60))void historyStore.flushRollups?.().catch(()=>{}).then(()=>{for(const w of streamWindows)if(!w.isDestroyed())w.webContents.send('market:minute-filled',{symbol,partial:true,span:Date.now()-Date.parse(p.oldest)});});}}),
   onDone:async r=>{if(!r?.rows)return;try{await historyStore.flushRollups?.();}catch{}for(const w of streamWindows)if(!w.isDestroyed())w.webContents.send('market:minute-filled',{symbol:r.symbol,rows:r.rows,pages:r.pages,reached:r.reached,span:r.span||0});}});}
 const yahooStore=marketData(app).stores.yahoo();
 const yahooEngine=new (require('./free-engine.cjs').FreeEngine)();
 // Stage 2: gap-only daily requests go through the engine (coverage.cjs) to each symbol's reference source.
 const dailyCoverage=marketData(app).coverage;
 const {usHistorySource}=require('./market-data/sources.cjs');
 const usSource=()=>usHistorySource({alpaca:alpaca?.configured(),toss:!!rawSettings().clientSecretEncrypted});
 app.pennyUsHistorySource=usSource;
 app.pennyAlpacaDailyCandles=req=>marketCandles({...req,interval:'1d',transient:true},{live:true});
 app.pennyTossQuotes=symbols=>tossRequest('/api/v1/prices',{query:{symbols:symbols.join(',')}});
 app.pennyTossCandles=req=>marketCandles({...req,transient:true},{live:true,routeDaily:false});
 dailyCoverage.usSource=usSource;
 dailyCoverage.setFetcher('yahoo',(symbol,opts)=>!isUs(symbol)||usSource()==='yahoo'?yahooEngine.yahooCandles(symbol,false,opts):[]);
 dailyCoverage.setFetcher('alpaca',(symbol,opts,cancelled)=>alpaca.dailyCandles(symbol,{...opts,cancelled}));
 dailyCoverage.setFetcher('toss',req=>marketCandles({...req,interval:'1d',adjusted:true,transient:true,background:true},{routeDaily:false}));
 const yahooDaily=new (require('./yahoo-daily.cjs').YahooDaily)({dir:dataDir(),store:yahooStore,fetchDaily:dailyCoverage.fetchers.yahoo,ensure:(req,opts)=>marketData(app).ensure(req,opts),autoEnabled:historyAutoEnabled});
 // 3.3.7 (user): with no Toss key and no Korean broker, Korean daily bars of the selected packs come from Yahoo (005930.KS / .KQ),
 // one request at a time, into their own broker-history scope. Korean reads put Toss (main) first, so once Toss is connected
 // its data stays the reference and this collector stops. Daily only: Yahoo keeps Korean minute bars for days, not years.
 const KR_CODE=/^\d[0-9A-Z]{5}$/,krYahooStore=marketData(app).stores.broker('yahoo-kr-daily');
 const krYahooDaily=new (require('./yahoo-daily.cjs').YahooDaily)({dir:dataDir(),stateFile:'yahoo-kr-daily.json',store:krYahooStore,fetchDaily:(symbol,opts)=>yahooEngine.yahooCandles(symbol,false,opts),accept:KR_CODE,autoEnabled:historyAutoEnabled});
 const krKeyConfigured=()=>{if(rawSettings().clientSecretEncrypted)return true;try{const d=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'broker-settings.json'),'utf8')),p=d.profiles||{};return ['kis','kiwoom','ls','meritz','kb'].some(id=>p[id]?.appKey&&p[id]?.appSecret&&!p[id]?.demo)||p.daishin?.enabled===true;}catch{return false;}};
 const alpacaDaily=new (require('./yahoo-daily.cjs').YahooDaily)({dir:dataDir(),stateFile:'alpaca-daily.json',store:marketData(app).stores.alpaca(),fetchDaily:dailyCoverage.fetchers.alpaca,ensure:(req,opts)=>dailyCoverage.ensure(req,opts),autoEnabled:historyAutoEnabled});
 app.on('will-quit',()=>{yahooDaily.stop();alpacaDaily.stop();});
 // Keep every downloaded daily series up to date (checked hourly; runs about once a day).
 if(historyAutoEnabled){const topUp=()=>{try{const n=historyDownload.topUpDaily();if(n)console.log('daily top-up',n);}catch(e){console.warn('daily top-up: '+e.message);}};setTimeout(topUp,60000).unref?.();setInterval(topUp,3600000).unref?.();}
 alpaca=new AlpacaHistory({dir:dataDir(),store:historyStore,safeStorage});alpaca.depthMonths=retentionOf(historyStore.retention).quarterMonths;app.on('will-quit',()=>alpaca?.pause());
 const coverageWarmup=new HistoryCoverage({store:historyStore,file:path.join(dataDir(),'history-coverage.json'),toss:marketCandles,alpaca,enabled:()=>historyAutoEnabled&&!historyClearing&&!rawSettings().mockMode&&!app.openalgoBackground?.quitting,onChange:symbol=>{/* 3.3.38: 수집은 중간 구멍을 채운다. resync 는 마지막 봉 뒤만 읽어 구멍이 그대로 보였으니, 분봉 채우기와 같은 경로로 그 종목 차트를 통째로 다시 불러온다 */for(const w of streamWindows)if(!w.isDestroyed())w.webContents.send('market:minute-filled',{symbol,span:30*86400000});}});
 app.on('before-quit',()=>coverageWarmup.stop());
 app.openalgoHistoryCoverage=coverageWarmup;
 // Toss covers KR + live minutes; when an Alpaca key is set, Alpaca bulk-fills US 1-minute history instead.
 // US daily is routed to Alpaca, Toss, or the keyless Yahoo worker.
 const externalDailyExclusions=job=>usSource()==='alpaca'||(usSource()==='yahoo'&&yahooDaily.state.enabled&&historyAutoEnabled)?job.symbols.filter(isUs).map(s=>'1d|'+s):[];
 const applyJobs=sel=>{const job=selectionJob(sel);const us=alpaca.configured()&&sel.intervals.includes('1m')?[...new Set(job.symbols.filter(isUs))]:[];if(us.length)alpaca.update(us);else alpaca.pause();syncYahoo(sel);if(rawSettings().mockMode&&!options.mockDownloads)return historyDownload.snapshot();return historyDownload.update({...job,exclude:[...us.map(s=>'1m|'+s),...externalDailyExclusions(job)]});};
 // Download selection (checkbox groups in the history dialog). Default: every pack, daily + 1-minute, macro on.
 const selectionFile=()=>path.join(dataDir(),'download-selection.json');
 const normalizeSelection=s=>{const ids=new Set(historyPacks.map(p=>p.id));const intervals=['1d','1m'].filter(i=>(s?.intervals||['1d','1m']).includes(i));return {packs:[...new Set((s?.packs||[...ids]).filter(id=>ids.has(id)))],intervals:intervals.length?intervals:['1d'],macro:s?.macro!==false};};
 const readSelection=()=>{try{return normalizeSelection(JSON.parse(fs.readFileSync(selectionFile(),'utf8')));}catch{return normalizeSelection(null);}};
 const selectionJob=sel=>{const packs=historyPacks.filter(p=>sel.packs.includes(p.id));return {symbols:packs.flatMap(p=>p.symbols),intervals:sel.intervals,label:packs.map(p=>p.name).join(' + ')||L("ui.6f5e091d530c"),sources:packs.map(({symbols,...p})=>p)};};
 const syncYahoo=(sel=readSelection())=>{
  if(historyClearing||app.openalgoBackground?.quitting)return yahooDaily.snapshot();
  const daily=sel.intervals.includes('1d')&&sel.packs.length>0,source=usSource(),symbols=daily?selectionJob(sel).symbols.filter(isUs):[];
  const us=symbols.length?[...new Set(['SPY','QQQ','IWM',...symbols])]:[];
  alpacaDaily.start(source==='alpaca'&&!alpaca.state.userPaused?us:[]);
  // Korean benchmark history has its own Yahoo route; this policy is for US equities.
  krYahooDaily.start(daily&&!krKeyConfigured()?selectionJob(sel).symbols.filter(s=>KR_CODE.test(s)):[]);
  return yahooDaily.start(daily?['KOSPI','KOSDAQ',...(source==='yahoo'?us:[])]:[]);
 };
 // Check files as soon as startup finishes. Independent of Toss login, Alpaca keys and the active chart provider.
 const yahooStartTimer=setTimeout(()=>syncYahoo(),0);yahooStartTimer.unref();
 const yahooTimer=setInterval(()=>syncYahoo(),3600000);yahooTimer.unref();
 // 3.3.7 B: 우선 종목(열린 차트·탭·관심 종목·최근 검색)의 1분봉 최신 구멍을 6시간마다 채운다.
 const minuteGapTimer=setInterval(queueKrMinutes,30*60000);minuteGapTimer.unref();setTimeout(queueKrMinutes,60000).unref();
 let macroStatus=null,macroRunning=null;
 const refreshMacroHistory=()=>macroRunning??=(macroStatus={running:true,at:Date.now()},downloadMacroHistory(dataDir()).then(r=>macroStatus=r,e=>macroStatus={failed:[e.message],at:Date.now()}).finally(()=>macroRunning=null));
 // 3.2.87: downloads run by default whenever something is still missing. A pause (button) holds only until the app restarts;
 // a job stopped by errors (token, 5 failures in a row) is tried again every 15 minutes unless the user paused in this run.
 let pausedThisRun=false,firstAutoHistory=true;
 const automaticHistory=async()=>{if(app.openalgoBackground?.quitting)return;if(options.autoHistory===false||historyClearing)return;
  if(firstAutoHistory){firstAutoHistory=false;if(historyDownload.state.userPaused){historyDownload.state.userPaused=false;try{historyDownload.save();}catch{}}if(alpaca.state?.userPaused)alpaca.state.userPaused=false;}const sel=readSelection(),job=selectionJob(sel),us=alpaca.configured()&&sel.intervals.includes('1m')?[...new Set(job.symbols.filter(isUs))]:[];
  // A Toss authentication error must not block independent Alpaca history.
  try{if(us.length&&!alpaca.state.userPaused)alpaca.update(us);syncYahoo(sel);if(!rawSettings().mockMode&&!historyDownload.state.userPaused){/* 3.2.87: a queue resumed at boot would hold this until every task finished; stop it briefly so the queue is rebuilt for the current providers */if(historyDownload.running)historyDownload.pause(false);await historyDownload.waitStopped();await historyDownload.repairMissing();historyDownload.update({...job,exclude:[...us.map(s=>'1m|'+s),...externalDailyExclusions(job)]});if(sel.packs.includes('sp500')&&sel.intervals.includes('1d'))historyDownload.scheduleDailyRefresh(historyPacks.find(p=>p.id==='sp500').symbols);}}catch(e){console.warn(L("ui.5526a514d6ed")+e.message);}if(sel.macro&&!rawSettings().mockMode)void refreshMacroHistory();};
 const autoHistoryTimer=setTimeout(()=>void automaticHistory(),6000);autoHistoryTimer.unref();
 const historyRecoverTimer=setInterval(()=>{if(pausedThisRun||app.openalgoBackground?.quitting)return;const st=historyDownload.state;if(st.status==='error'&&!historyDownload.running&&Date.now()-(st.errors?.at(-1)?.at||0)>=15*60e3){st.userPaused=false;void automaticHistory();}},5*60e3);historyRecoverTimer.unref();
 // Keep completed live minutes on disk using authoritative REST candles.
 // WebSocket rendering stays immediate; this low-frequency task only saves.
 historyTimer=setInterval(async()=>{if(historySnapshotBusy||rawSettings().mockMode||realtime.state!=='connected')return;historySnapshotBusy=true;try{for(const symbol of [...realtime.symbols]){if(!mainWindow||mainWindow.isDestroyed()||app.openalgoBackground?.quitting)break;try{await marketCandles({symbol,interval:'1m',count:200,adjusted:true});}catch{}}}finally{historySnapshotBusy=false;}},15000);historyTimer.unref();
 window.webContents.setBackgroundThrottling(!rawSettings().smoothRendering&&!app.openalgoBackground?.keepAlive());
 const handle=(name,fn)=>ipcMain.handle(name,async(_event,payload)=>{
  try{return {ok:true,data:await fn(payload||{},_event)};}catch(e){return {ok:false,error:{message:e.message,status:e.status||0}};}
 });
 handle('settings:get',()=>{const s=publicSettings();delete s.clientId;return {...s,hasClientId:!!rawSettings().clientId};});
 handle('settings:save',patch=>{
  if(Object.hasOwn(patch,'wickDisplay')&&!['original','soft','hidden'].includes(patch.wickDisplay))throw apiError(L("ui.f14bcd65b75e"));
  if(Object.hasOwn(patch,'priceView')&&!['body','native'].includes(patch.priceView))throw apiError(L("ui.6d28044103a0"));
  if(Object.hasOwn(patch,'sessionMode')&&!['all','regular'].includes(patch.sessionMode))throw apiError(L("ui.eb672d2742e6"));
  const allowed={};for(const key of ['clientId','clientSecret','mockMode','defaultSymbol','defaultInterval','liveOrdersEnabled','accountSeq','smoothRendering','wickDisplay','priceView','sessionMode'])if(Object.hasOwn(patch,key))allowed[key]=patch[key];
  const s=writeSettings(allowed);if(['clientId','clientSecret','mockMode'].some(k=>Object.hasOwn(allowed,k))){historyPrefetch.stop();historyDownload.pause(historyDownload.state.userPaused);cleanupRealtime();candleCache.clear();syncYahoo();void automaticHistory();}delete s.clientId;return {...s,hasClientId:!!rawSettings().clientId};
 });
 const calendarCache=readJson(path.join(dataDir(),'session-calendar.json'),{}),calendarPending=new Map();
 handle('market:session-calendar',async ({market,date})=>{
  if(!['KR','US'].includes(market)||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))throw Error(L("ui.aa3020fbe4f8"));
  const key=market+'|'+date;if(calendarCache[key]&&Date.now()-calendarCache[key].at<86400000)return calendarCache[key].data;
  if(calendarPending.has(key))return calendarPending.get(key);
  const task=tossRequest('/api/v1/market-calendar/'+market,{background:true,query:{date}}).then(data=>{calendarCache[key]={at:Date.now(),data};fs.writeFileSync(path.join(dataDir(),'session-calendar.json'),JSON.stringify(calendarCache));return data;}).finally(()=>calendarPending.delete(key));calendarPending.set(key,task);return task;
 });
 handle('settings:test',async cred=>{await getToken(cred.clientId?cred:null);return {tokenOk:true};});
 handle('market:candles',async req=>{
  if(!/^[0-9A-Z.\-]{1,20}$/i.test(req.symbol||''))throw apiError(L("ui.5b82b8d45349"));
  const key=JSON.stringify([req.symbol,req.interval,req.count,req.before,req.adjusted??true,usSource()]);const entry=candleCache.get(key);
  if(entry&&Date.now()-entry.at<(req.before?300000:5000))return entry.promise;
  const promise=marketCandles(req);candleCache.set(key,{at:Date.now(),promise});
  if(candleCache.size>128)candleCache.delete(candleCache.keys().next().value);
  try{return await promise;}catch(e){candleCache.delete(key);throw e;}
 });
 handle('market:history',req=>rawSettings().mockMode||historyClearing?{candles:[],source:'mock'}:readStored(req));
 // 3.3.29: seasonality (Yahoo 20y monthly, cached a day) and trend rank (stored daily bars only, ranked once per trading day)
 {const S=require('./seasonality-data.cjs');S.registerSeasonalityIpc(ipcMain,S.createSeasonality({cacheDir:path.join(dataDir(),'seasonality')}));}
 // 3.3.30: options levels (Yahoo options chain: call / put wall, max pain, ATM IV, 25-delta skew; cached 6 h)
 {const O=require('./options-chain.cjs');O.registerOptionsIpc(ipcMain,O.createOptionsChain({cacheDir:path.join(dataDir(),'options')}));}
 // 3.3.40 (user): advancing / declining issues of the S&P 1500 from stored daily bars, for the ZBT indicator
 {const B=require('./breadth-universe.cjs');B.registerBreadthIpc(ipcMain,B.createBreadthUniverse({/* latestDaily reads only the newest month files of each daily layer (getBars merges the whole series first, then cuts: 1993 on, ~1,500 times) */readDaily:(symbol,{limit}={})=>marketData(app).latestDaily(symbol,limit),cacheDir:dataDir()}));}
 {const R=require('./sctr-universe.cjs');R.registerSctrIpc(ipcMain,R.createSctrUniverse({readDaily:(symbol,{limit}={})=>marketData(app).getDaily({symbol,limit}),symbolsFor:R.packSymbolsFor(),cacheDir:dataDir()}));}
 // 3.2.84: the analysis windows (Factory, backtest lab) read the STORED daily bars even without broker keys (mock mode only fakes live prices;
 // the stored bars are real history the user downloaded). Before, they got nothing in mock mode: 지표 불러오기 said "비교할 일봉이 없습니다" and backtests had no data.
 // 3.2.87: adjusted daily candles are merged across the main, Yahoo and broker/free stores by the market data engine.
 const readStored=async req=>{if(historyClearing)return {candles:[],source:'clearing'};return marketData(app).getBars({...req,adjusted:req.adjusted??true});};
 // 3.2.92: shares outstanding for the market cap column of the symbol search (Toss /api/v1/stocks, 200 symbols a call, 5 calls/s).
 // Kept in userData/shares-cache-v1.json for 7 days; a symbol Toss does not know is remembered as null for a day.
 const SHARES_FILE=require('node:path').join(app.getPath('userData'),'shares-cache-v1.json'),SHARES_TTL=7*86400000,SHARES_MISS=86400000;let sharesCache=null,sharesSave=0;
 const sharesLoad=()=>{if(sharesCache)return sharesCache;try{sharesCache=JSON.parse(require('node:fs').readFileSync(SHARES_FILE,'utf8'))||{};}catch{sharesCache={};}return sharesCache;};
 const sharesPersist=()=>{clearTimeout(sharesSave);sharesSave=setTimeout(()=>{try{require('node:fs').writeFileSync(SHARES_FILE+'.tmp',JSON.stringify(sharesCache));require('node:fs').renameSync(SHARES_FILE+'.tmp',SHARES_FILE);}catch{}},1000);};
 const sharesFetch=async(list,{max=400}={})=>{
  const codes=[...new Set((Array.isArray(list)?list:[]).map(x=>String(x).trim().toUpperCase()))].filter(x=>/^[0-9A-Z.\-]{1,20}$/.test(x)).slice(0,max);
  const cache=sharesLoad(),now=Date.now(),out={},want=[];let failed=0;
  for(const c of codes){const e=cache[c];if(e&&now-e.at<(e.shares?SHARES_TTL:SHARES_MISS))out[c]=e.shares||null;else want.push(c);}
  if(want.length&&!rawSettings().mockMode){for(let i=0;i<want.length;i+=200){const part=want.slice(i,i+200);let rows=[];if(i)await new Promise(r=>setTimeout(r,250));try{rows=await tossRequest('/api/v1/stocks',{background:true,query:{symbols:part.join(',')}});}catch{failed+=part.length;continue;}
   const got=new Map((Array.isArray(rows)?rows:[]).map(r=>[String(r?.symbol||'').toUpperCase(),Number(r?.sharesOutstanding)]));
   for(const c of part){const v=got.get(c);cache[c]={at:now,shares:Number.isFinite(v)&&v>0?v:null};out[c]=cache[c].shares;}}sharesPersist();}
  return {out,fetched:want.length-failed,failed};
 };
 handle('market:shares',async req=>(await sharesFetch(req.symbols)).out);
 // 3.2.92: trading value and market cap for the symbol search from what is on disk: shares (cache above) x the newest stored daily bar.
 // No candle requests here; the renderer asks the network only for symbols with no stored daily bar.
 // 3.3.7: 코스피 시가총액 상위 200(minute-gap.cjs topByCap)을 분봉 수집에서 늘 먼저 받는다. 하루에 한 번 다시 계산.
 const KOSPI_TOP_FILE=path.join(dataDir(),'kospi-top200.json');
 try{kospiTop=JSON.parse(fs.readFileSync(KOSPI_TOP_FILE,'utf8')).symbols||[];}catch{}
 const refreshKospiTop=async()=>{try{if(rawSettings().mockMode||historyClearing||!historyDownload)return;
  const list=(require('./history-packs.json').find(p=>p.id==='kospi')?.symbols||[]).filter(s=>/^\d{5}0$/.test(s));
  const {out:shares}=await sharesFetch(list,{max:2000}),close={};for(const s of list){const b=await lastStoredDaily(s);if(b)close[s]=b.close;}
  const top=require('./minute-gap.cjs').topByCap({symbols:list,shares,close,n:200});if(top.length<150)return;
  kospiTop=top;fs.writeFileSync(KOSPI_TOP_FILE,JSON.stringify({version:1,at:Date.now(),symbols:top}));
  historyDownload.setPriority([...userPriority,...kospiTop]);queueKrMinutes();
 }catch(e){console.warn('kospi top200: '+e.message);}};
 setTimeout(()=>void refreshKospiTop(),90000).unref();setInterval(()=>void refreshKospiTop(),24*3600000).unref();
 const lastStoredDaily=async symbol=>{try{if(historyClearing)return null;const c=await marketData(app).latestDaily(symbol,3);let b=null;for(const x of c){const t=Date.parse(x.timestamp??x.time);if(!b||t>b.t)b={t,close:Number(x.close??x.closePrice),volume:Number(x.volume??x.accumulatedVolume)};}return b&&b.close>0?b:null;}catch{return null;}};
 handle('market:facts',async req=>{
  const codes=[...new Set((Array.isArray(req.symbols)?req.symbols:[]).map(x=>String(x).trim().toUpperCase()))].filter(x=>/^[0-9A-Z.\-]{1,20}$/.test(x)).slice(0,200);
  const shares=(await sharesFetch(codes)).out,out={};
  for(let i=0;i<codes.length;i+=16)await Promise.all(codes.slice(i,i+16).map(async c=>{const b=await lastStoredDaily(c);out[c]={shares:shares[c]||null,close:b?.close||null,volume:b?.volume||null,date:b?new Date(b.t).toISOString().slice(0,10):null};}));
  return out;
 });
 // 3.2.92 (user request): the download list gets a "종목 정보" job - shares outstanding for every symbol in the chosen download set,
 // refreshed at start and every 6 hours (Toss /api/v1/stocks, 200 a call, the cache keeps hits 7 days).
 const symbolFacts={status:'idle',total:0,checked:0,known:0,failed:0,at:0};let factsRunning=null;
 const refreshSymbolFacts=()=>factsRunning??=(async()=>{
  if(rawSettings().mockMode||!rawSettings().clientSecretEncrypted||app.openalgoBackground?.quitting)return;
  const list=[...new Set(selectionJob(readSelection()).symbols)].filter(s=>/^[0-9A-Z.\-]{1,20}$/.test(s));
  Object.assign(symbolFacts,{status:'running',total:list.length,checked:0,known:0,failed:0});
  for(let i=0;i<list.length;i+=200){if(app.openalgoBackground?.quitting)break;const r=await sharesFetch(list.slice(i,i+200),{max:200});symbolFacts.checked+=Math.min(200,list.length-i);symbolFacts.known+=Object.values(r.out).filter(Boolean).length;symbolFacts.failed+=r.failed;if(r.fetched)await new Promise(x=>setTimeout(x,300));}
  Object.assign(symbolFacts,{status:symbolFacts.failed&&!symbolFacts.known?'error':'complete',at:Date.now()});
 })().catch(e=>{symbolFacts.status='error';symbolFacts.error=e.message;}).finally(()=>factsRunning=null);
 const factsStartTimer=setTimeout(()=>void refreshSymbolFacts(),20000);factsStartTimer.unref();
 const factsTimer=setInterval(()=>void refreshSymbolFacts(),6*3600000);factsTimer.unref();
 handle('market:facts-refresh',()=>{void refreshSymbolFacts();return {...symbolFacts};});
 handle('market:stored-history',readStored);
 // 3.4.4: the Factory window reads a group of stocks over one IPC: an array of market:stored-history requests -> the same
 // number of answers, in order, each exactly what market:stored-history answers (a failed item stays inside its item).
 handle('market:stored-history-batch',reqs=>Promise.all((Array.isArray(reqs)?reqs:[]).map(async req=>{try{return {ok:true,data:await readStored(req||{})};}catch(e){return {ok:false,error:{message:e.message,status:e.status||0}};}})));
 const remoteHistoryRequests=new Map();
 handle('market:history-remote',async req=>{
  const symbol=String(req.symbol||'').toUpperCase();if(!/^[0-9A-Z.-]{1,20}$/.test(symbol))throw Error(L("ui.cd949058546a"));
  const key=JSON.stringify([symbol,req.interval,req.before,req.limit,req.sessionMode]),cached=remoteHistoryRequests.get(key);if(cached&&Date.now()-cached.at<30000)return cached.promise;
  const promise=(async()=>{if(isUs(symbol)&&alpaca.configured()){
    const r=await alpaca.readRemote({...req,symbol}),floor=require('./history-coverage.cjs').floorOf(Date.now()),rows=r.bars.filter(b=>b.time>=floor);
    if(r.baseSeconds===60)await coverageWarmup.persistMinutes(symbol,rows.map(b=>({timestamp:new Date((b.time+60)*1000).toISOString(),openPrice:String(b.open),highPrice:String(b.high),lowPrice:String(b.low),closePrice:String(b.close),volume:String(b.volume||0)})));
    else if(rows.length)await historyStore.mergeRollupBars({symbol,interval:r.baseSeconds===900?'15m':'1h',writer:'alpaca'},rows.map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume]));
    return {...r,temporary:rows.length===0,persisted:rows.length>0};
   }
   let before=Number.isFinite(Number(req.before))?new Date((Number(req.before)+59)*1000).toISOString():undefined;const bars=[],ratio=({'1m':1,'3m':3,'5m':5,'15m':15,'30m':30,'1h':60,'2h':120,'4h':240}[req.interval]||1),target=Math.min(1600,Math.max(200,ratio*2+32));let hasMore=false;const regular=req.sessionMode==='regular',kr=!isUs(symbol),format=regular?new Intl.DateTimeFormat('en-US',{timeZone:kr?'Asia/Seoul':'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):null;
   const inside=b=>{if(!regular)return true;const p=Object.fromEntries(format.formatToParts(new Date(b.time*1000)).map(x=>[x.type,x.value])),minutes=(+p.hour)*60+(+p.minute);return minutes>=(kr?540:570)&&minutes<(kr?930:960);};
   for(let page=0;page<(regular?24:8);page++){const result=await marketCandles({symbol,interval:'1m',count:200,before,transient:true,background:true});await coverageWarmup.persistMinutes(symbol,result.candles||[]);const rows=(result.candles||[]).map(c=>({time:Date.parse(c.timestamp)/1000-60,open:+c.openPrice,high:+c.highPrice,low:+c.lowPrice,close:+c.closePrice,volume:+c.volume}));bars.push(...rows);hasMore=!!(rows.length&&result.nextBefore);if(bars.filter(inside).length>=target||!hasMore)break;if(before&&Date.parse(result.nextBefore)>=Date.parse(before))throw Error(L("ui.b3c5abc8c6f8"));before=result.nextBefore;}
   return {bars:bars.sort((a,b)=>a.time-b.time),source:'toss',temporary:!bars.some(b=>b.time>=require('./history-coverage.cjs').floorOf(Date.now())),hasMore};})();
  remoteHistoryRequests.set(key,{at:Date.now(),promise});if(remoteHistoryRequests.size>64)remoteHistoryRequests.delete(remoteHistoryRequests.keys().next().value);try{return await promise;}catch(e){remoteHistoryRequests.delete(key);throw e;}
 });
 // Stage 2 coverage: records + recent requests (diagnostics), and an explicit gap-only fill of one daily series.
 handle('market:coverage',({symbol}={})=>({series:dailyCoverage.snapshot(symbol),requests:dailyCoverage.log.filter(r=>!symbol||r.symbol===String(symbol).toUpperCase()).slice(-100)}));
 handle('market:ensure',req=>marketData(app).ensure({symbol:req?.symbol,interval:'1d',range:req?.range||{}}));
 // 3.3.7 (user): "PC에 저장" counted only the Toss/primary store, so a keyless install (all Yahoo) showed 0. Count every local store.
 handle('market:history-stats',async()=>{const main=await historyStore.stats(),st=marketData(app).stores,seen=new Set([path.resolve(historyStore.dir)]);let scopes=[];try{scopes=await st.brokerScopes();}catch{}
  const others=[yahooStore,st.alpaca(),...scopes.map(s=>st.broker(s))].filter(x=>{const d=path.resolve(x.dir);if(seen.has(d))return false;seen.add(d);return true;});
  const parts=await Promise.all(others.map(x=>x.stats().catch(()=>null)));let candles=main.candles||0,bytes=main.bytes||0,series=main.series||0;for(const p of parts)if(p){candles+=p.candles||0;bytes+=p.bytes||0;series+=p.series||0;}
  return {...main,candles,bytes,series,primary:{candles:main.candles,bytes:main.bytes,series:main.series},coverageWarmup:coverageWarmup.snapshot()};});handle('market:rollup',req=>{coverageWarmup.ensure(req.symbol);return marketData(app).getRollup(req);});
 // Background upkeep: build summaries before retiring originals.
 // 1m: latest 15 minutes (Korean: 2/6/12 months by storage level); 15m: 24/60/120 calendar months (1h/4h summed from it); daily: no age expiry. Pins are preserved.
 const keepRule=()=>()=>false;
 const upkeep=()=>historyStore.backfillRollups({pause:()=>new Promise(r=>setTimeout(r,40))}).then(r=>{console.log('rollups built',r.built);return historyStore.compactMinutes({keep:keepRule(),pause:()=>new Promise(r=>setTimeout(r,40))});}).then(r=>{console.log('compacted',JSON.stringify(r));return historyStore.sweepOrphans({pause:()=>new Promise(r=>setTimeout(r,10))});}).then(r=>console.log('orphans removed',JSON.stringify(r))).catch(e=>console.warn('history upkeep: '+e.message));
 setTimeout(()=>{void upkeep();setInterval(()=>void upkeep(),86400000).unref?.();},15000).unref?.();// Fixed help links for the setup wizard (no arbitrary URLs from the renderer).
 // 3.2.92: when Toss rejects this PC's IP, the download list shows the public IP to register (one request to ipify, kept 10 minutes)
 let publicIp=null;
 handle('net:public-ip',async({force}={})=>{if(!force&&publicIp&&Date.now()-publicIp.at<600000)return publicIp;const r=await fetch('https://api.ipify.org?format=json',{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error(L10N('en103.main.toss.ip'));const ip=String((await r.json())?.ip||'');if(!/^[0-9a-f.:]{3,45}$/i.test(ip))throw Error(L10N('en103.main.toss.ip'));publicIp={ip,at:Date.now()};return publicIp;});
 handle('app:open-link',async({id})=>{const LINKS={creator:'https://x.com/dorytossy',toss:'https://openapi.tossinvest.com/',tossWts:'https://www.tossinvest.com/',alpacaSignup:'https://app.alpaca.markets/signup',alpacaKeys:'https://app.alpaca.markets/paper/dashboard/overview',alpacaDocs:'https://docs.alpaca.markets/docs/about-market-data-api',aaii:'https://www.aaii.com/sentimentsurvey/sent_results',/* 3.2.70 키 넣기 상자의 키 발급 버튼 */coinalyzeKey:'https://coinalyze.net/account/api-key/',fmpKey:'https://site.financialmodelingprep.com/register',dartKey:'https://opendart.fss.or.kr/uss/umt/EgovMberInsertView.do',xaiKey:'https://console.x.ai/',/* AI tab > 종합판단 > AI 사이트로 보내기 */aiChatgpt:'https://chatgpt.com/',aiClaude:'https://claude.ai/new',aiGemini:'https://gemini.google.com/app',aiGrok:'https://grok.com/',aiPerplexity:'https://www.perplexity.ai/',aiCopilot:'https://copilot.microsoft.com/',/* 3.3.40 시장 폭 신호 탭: 신호별 '자세히' */breadthZbt:'https://articles.stockcharts.com/article/articles-arthurhill-2025-03-two-ways-to-use-the-zweig-brea-495/',breadthMco:'https://chartschool.stockcharts.com/table-of-contents/market-indicators/mcclellan-oscillator',breadthHo:'https://en.wikipedia.org/wiki/Hindenburg_Omen',breadthTitanic:'https://articles.stockcharts.com/article/stockcharts-insider-the-titanic-syndrome-a-crash-warning-explained-from-the-iceberg-up/',breadthDiv:'https://chartschool.stockcharts.com/table-of-contents/market-indicators/advance-decline-line',breadthNhnl:'https://chartschool.stockcharts.com/table-of-contents/market-indicators/net-new-52-week-highs'};if(!LINKS[id])throw apiError(L("ui.8956333f8591"));await shell.openExternal(LINKS[id]);return {opened:id};});
 handle('history:location',async()=>({path:historyStore.dir,root:historyRoot,default:app.getPath('userData'),bytes:(await historyStore.stats()).bytes}));
 // 3.3.15: storage level 1–3. Raising it reopens the Alpaca deep phase; lowering it runs upkeep now (older bars fold into coarser ones).
 handle('history:retention',async()=>({level:retentionLevel(historyStore.retention),levels:RETENTION,estimate:await historyStore.retentionEstimate()}));
 handle('history:retention-set',async({level}={})=>{const from=retentionLevel(historyStore.retention),to=require('./history-location.cjs').writeRetention(app,level);historyStore.retention=to;alpaca.depthMonths=retentionOf(to).quarterMonths;
  if(to!==from){if(!alpaca.state.userPaused&&(alpaca.running||alpaca.state.status==='complete')&&alpaca.state.tasks.length)void Promise.resolve().then(()=>alpaca.update(alpaca.state.tasks.map(t=>t.symbol))).catch(e=>console.warn('alpaca depth: '+e.message));if(to<from)void upkeep();}
  return {level:to,from};});
 handle('history:location-set',async()=>{const loc=require('./history-location.cjs');const picked=await dialog.showOpenDialog(mainWindow,{title:L("ui.2b5ca7c66209"),defaultPath:historyRoot,properties:['openDirectory','createDirectory']});if(picked.canceled||!picked.filePaths[0])return {changed:false};const to=picked.filePaths[0];if(path.resolve(to)===path.resolve(historyRoot))return {changed:false};const bytes=(await historyStore.stats()).bytes,gb=(bytes/1073741824).toFixed(1);const a=await dialog.showMessageBox(mainWindow,{type:'question',buttons:[L("ui.19b2d19bc141"),L("ui.217fcfbd8578")+gb+' GB)',L("ui.03727205db33")],defaultId:1,cancelId:0,message:L("ui.4afd87750aa2"),detail:L("ui.ca86be2a98a2")+to+L("ui.173884252a6d")});if(a.response===0)return {changed:false};loc.schedule(app,{from:historyRoot,to,move:a.response===1});setTimeout(()=>{app.relaunch();app.exit(0);},300);return {changed:true,path:to};});
 handle('market:history-folder',async({open}={})=>{await fs.promises.mkdir(historyStore.dir,{recursive:true});if(open){const error=await shell.openPath(historyStore.dir);if(error)throw Error(error);}return {path:historyStore.dir};});
 // 수급 서브탭: 토스 투자자별 매매동향 + 프로그램매매 (국내 주식 6자리, 실연결일 때만 — 모의 데이터는 수급으로 보여 주지 않음)
 handle('flow:toss',async req=>{const symbol=String(req.symbol||'').trim().toUpperCase();if(!/^\d{6}$/.test(symbol))throw apiError(L("ui.9ba23dbc2fd2"));if(rawSettings().mockMode)throw apiError(L("ui.a7fe09cdef34"));const [investor,program]=await Promise.all([tossRequest('/api/v1/stocks/'+symbol+'/investor-trading',{query:{count:5}}),tossRequest('/api/v1/stocks/'+symbol+'/program-trades',{query:{count:5}})]);return normalizeTossFlow({investor,program,symbol});});
 handle('market:prefetch-start',req=>{if(historyDownload.running)throw Error(L("ui.dba9d5c2a50e"));return historyPrefetch.start(req);});
 handle('market:prefetch-stop',()=>historyPrefetch.stop());
 handle('market:prefetch-state',()=>historyPrefetch.snapshot());
 handle('market:history-packs',()=>historyPacks);
 const dataDiagnostics=require('./data-diagnostics.cjs').createDataDiagnostics({app,readCompass:require('./compass-history.cjs').createCompassHistory(app),getControl:()=>{let broker={};try{broker=JSON.parse(fs.readFileSync(path.join(dataDir(),'broker-settings.json'),'utf8'));}catch{}return {autoEnabled:historyAutoEnabled,mockMode:!!rawSettings().mockMode,tossConfigured:!!rawSettings().clientSecretEncrypted,alpacaConfigured:alpaca.configured(),selection:readSelection(),providers:{active:broker.activeProvider||'toss',freeUS:usSource(),freeKR:broker.free?.kr||'penny'},paths:{primary:historyStore.dir,broker:path.join(dataDir(),'broker-history'),yahoo:yahooStore.dir},download:historyDownload.state,alpaca:alpaca.state,yahoo:yahooDaily.snapshot()};}});
 handle('data:diagnostics',()=>dataDiagnostics.get());
 handle('data:inspect-sp500',()=>dataDiagnostics.inspect());
 handle('data:activity',p=>dataDiagnostics.reportActivity(p));
 handle('data:yahoo-configure',async({enabled})=>{if(typeof enabled!=='boolean')throw Error(L10N('en103.main.toss.enabled'));syncYahoo();await krYahooDaily.configure(enabled);return yahooDaily.configure(enabled);});

 handle('market:download-priority',({symbols})=>{userPriority=Array.isArray(symbols)?symbols:[];historyDownload.setPriority([...userPriority,...kospiTop]);alpaca.setPriority(symbols);queueKrMinutes();return {count:historyDownload.priority?.size||0};});
 // 3.3.7 A: 차트를 열면 그 종목의 1분봉 최신 구멍을 먼저 채운다(10분에 한 번). 끝나면 'market:minute-filled'.
 handle('market:fill-minute-gap',({symbol}={})=>{if(!/^[0-9A-Z.\-]{1,20}$/i.test(symbol||''))return {queued:0};return {queued:minuteGaps?.add([symbol],{front:true,minAge:10*60000})||0,...(minuteGaps?.snapshot()||{})};});
 handle('market:download-selection',()=>({packs:historyPacks.map(({symbols,...p})=>({...p,count:symbols.length})),selection:readSelection(),macro:{series:MACRO_SERIES,status:macroStatus}}));
 handle('market:download-apply',async req=>{const sel=normalizeSelection(req);fs.writeFileSync(selectionFile(),JSON.stringify(sel));historyPrefetch.stop();while(historyPrefetch.running)await new Promise(r=>setTimeout(r,30));if(sel.macro)void refreshMacroHistory();if(!sel.packs.length){syncYahoo(sel);alpaca.pause();return historyDownload.pause();}return applyJobs(sel);});
 // Range download ("A부터 B까지 N분봉"): option dialog, and the AI through get_history_coverage / download_history.
 const rangeDownload=new RangeDownload({store:historyStore,alpaca,tossCandles:marketCandles});
 const coverage=async({symbols})=>{const list=(Array.isArray(symbols)?symbols:String(symbols||'').split(/[s,]+/)).map(s=>String(s).trim().toUpperCase()).filter(s=>/^[0-9A-Z.-]{1,20}$/.test(s)).slice(0,20);if(!list.length)throw Error(L("ui.27009b802188"));return Promise.all(list.map(s=>historyStore.coverage(s)));};
 handle('history:range-start',req=>rangeDownload.start(req||{}));handle('history:range-status',()=>rangeDownload.snapshot());handle('history:range-cancel',()=>rangeDownload.cancel());handle('history:coverage',req=>coverage(req||{}));
 app.openalgoHistoryTools={get_history_coverage:coverage,download_history:a=>rangeDownload.start(a),download_status:()=>rangeDownload.snapshot()};
 handle('alpaca:status',()=>alpaca.snapshot());
 handle('alpaca:save',async req=>{const r=await alpaca.save(req);try{applyJobs(readSelection());}catch(e){console.warn(e.message);}return {...r,...alpaca.snapshot()};});
 handle('alpaca:remove',async()=>{await alpaca.remove();try{applyJobs(readSelection());}catch(e){console.warn(e.message);}return alpaca.snapshot();});
 handle('market:download-state',()=>({tossConfigured:!!rawSettings().clientSecretEncrypted,...historyDownload.snapshot(),krMinute:minuteGaps?{...minuteGaps.coverage(krMinuteSymbols()),progress:minuteGaps.progress||null,auto:historyAutoEnabled}:null,alpaca:alpaca.snapshot(),coverageWarmup:coverageWarmup.snapshot(),yahoo:yahooDaily.snapshot(),krYahoo:{...krYahooDaily.snapshot(),active:!krKeyConfigured()},alpacaDaily:usSource()==='alpaca'?{...alpacaDaily.snapshot(),userPaused:!!alpaca.state.userPaused}:null,usDailySource:usSource(),symbolFacts:{...symbolFacts},tossIpBlocked:!!tossIpBlockedAt}));
 handle('market:download-start',async req=>{historyPrefetch.stop();while(historyPrefetch.running)await new Promise(r=>setTimeout(r,30));if(req.resume){pausedThisRun=false;const sel=readSelection();await yahooDaily.configure(true);await krYahooDaily.configure(true);alpaca.state.userPaused=false;return applyJobs(sel);}const packs=historyPacks.filter(p=>(req.packs||[]).includes(p.id));return historyDownload.start({...req,symbols:packs.length?packs.flatMap(p=>p.symbols):req.symbols,label:packs.length?packs.map(p=>p.name).join(' + '):L("ui.13db2e51f24b"),sources:packs.map(({symbols,...p})=>p)});});
 // 3.2.87: each download card pauses / resumes its own source (the shared button still stops everything).
 handle('market:download-source',async req=>{const act=req.action==='pause'?'pause':'resume';pausedThisRun=act==='pause';
  if(req.source==='toss'){if(act==='pause')return historyDownload.pause();historyPrefetch.stop();while(historyPrefetch.running)await new Promise(r=>setTimeout(r,30));/* 3.2.87: rebuild the queue from the selection so tasks covered by another provider leave the Toss queue */historyDownload.state.userPaused=false;try{return applyJobs(readSelection());}catch{return historyDownload.resume();}}
  if(req.source==='alpaca'){
   if(act==='pause'){alpacaDaily.start([]);return alpaca.pause(true);}
   alpaca.state.userPaused=false;syncYahoo();return alpaca.resume();
  }
  throw Error('unknown download source');});
 handle('market:download-pause',async()=>{pausedThisRun=true;alpacaDaily.stop();alpaca.pause(true);const result=historyDownload.pause();await yahooDaily.configure(false);await krYahooDaily.configure(false);return result;});
 handle('market:history-clear',async()=>{const answer=await dialog.showMessageBox(mainWindow,{type:'warning',buttons:[L("ui.19b2d19bc141"),L("ui.76738a0ba6bf")],defaultId:0,cancelId:0,message:L("ui.24579303d384"),detail:L("ui.79657376eb54")});if(answer.response!==1)return {cancelled:true};historyClearing=true;try{minuteGaps?.clear();alpacaDaily.stop();yahooDaily.stop();krYahooDaily.stop();alpaca.pause();historyDownload.pause();historyPrefetch.stop();await Promise.all([historyDownload.waitStopped(),alpaca.waitStopped(),yahooDaily.waitStopped(),krYahooDaily.waitStopped(),alpacaDaily.waitStopped()]);while(historyPrefetch.running)await new Promise(r=>setTimeout(r,30));await historyStore.clear();await yahooStore.clear();await krYahooStore.clear();await marketData(app).stores.alpaca().clear();historyDownload.reset();candleCache.clear();return {cleared:true};}finally{historyClearing=false;}});
 const quoteRequests=new Map();
 handle('market:quotes',async({symbols})=>{
  if(!Array.isArray(symbols)||symbols.length>50)throw Error(L("ui.e027b72d960d"));
  const codes=[...new Set(symbols.map(s=>String(s).trim().toUpperCase()))].filter(s=>!['KOSPI','KOSDAQ'].includes(s));
  if(codes.some(s=>!/^[0-9A-Z.\-]{1,20}$/.test(s)))throw Error(L("ui.5b82b8d45349"));if(!codes.length)return [];
  if(rawSettings().mockMode)return codes.map(s=>mockSnapshot(s).prices[0]);
  const key=rawSettings().clientId+'|'+codes.join(','),cached=quoteRequests.get(key);if(cached&&Date.now()-cached.at<15000)return cached.promise;
  const promise=tossRequest('/api/v1/prices',{background:true,query:{symbols:codes.join(',')}}).catch(e=>{quoteRequests.delete(key);throw e;});quoteRequests.set(key,{at:Date.now(),promise});if(quoteRequests.size>100)quoteRequests.delete(quoteRequests.keys().next().value);return promise;
 });
 handle('window:fullscreen',(_req,event)=>{const w=BrowserWindow.fromWebContents(event.sender);w.setFullScreen(!w.isFullScreen());return {fullscreen:w.isFullScreen()};});
 handle('stream:subscribe',async({symbols,chartSymbols=[]},event)=>{if(!Array.isArray(chartSymbols)||chartSymbols.length>16)throw Error(L("ui.bd83c1edc64f"));if(!Array.isArray(symbols)||symbols.length>500)throw Error(L("ui.6398459236a3"));const codes=[...new Set(symbols.map(s=>String(s).trim().toUpperCase()).filter(s=>/^[0-9A-Z.\-]{1,20}$/.test(s)&&!['KOSPI','KOSDAQ'].includes(s)))].slice(0,10);windowSubscriptions.set(event.sender.id,{all:codes,charts:chartSymbols.filter(s=>codes.includes(s))});updateWindowSubscriptions();return {state:realtime.state,symbols:realtime.symbols};});
 handle('stream:state',()=>({state:realtime.state,receivedTicks:realtime.receivedTicks,lastError:realtime.lastError}));
 const {OrderService,macroSeries,downloadMacroHistory,MACRO_SERIES}=require('./desk-services.cjs');
 const orders=new OrderService({request:tossRequest,settings:rawSettings,audit,confirm:async order=>{
  if(options.mockConfirm&&rawSettings().mockMode)return options.mockConfirm(order);
  const action=order.action==='CANCEL'?L("ui.9019a1d4df58"):(order.side==='BUY'?L("ui.31e4d31e38e4"):L("ui.62a65c169fe6"));
  const detail=order.action==='CANCEL'?L("ui.820fba341d00",{p0:(order.orderId),p1:(order.symbol||'')}):L("ui.76fb6a52bdd8",{p0:(order.symbol),p1:(order.quantity),p2:(order.orderType==='MARKET'?L("ui.528e860b9fe1"):(L("ui.0b3237219806")+order.price+' '+(isKrSymbol(order.symbol)?'KRW':'USD')))});
  if(!mainWindow.isVisible())mainWindow.show();mainWindow.restore();mainWindow.focus();
  const result=await dialog.showMessageBox(mainWindow,{type:'question',buttons:[order.mock?L("ui.f155c805aa64"):action+L("ui.508fb484c36c"),L("ui.1a7f31cadb8c")],defaultId:1,cancelId:1,title:order.mock?L("ui.8df9357fc00d"):L("ui.49bdb82cea87")+action+L("ui.a70bda4a8753"),message:(order.source==='AI'?L("ui.f7c993caeb40"):'')+action+L("ui.1c4a742f64b8")+order.accountSeq,detail});return result.response===0;
 }});
 handle('account:accounts',()=>orders.accounts());
 const overviewJobs=new Map();handle('account:overview',async({accountSeq,section,cursor}={})=>{const accounts=await orders.accounts();if(!accounts.some(a=>String(a.accountSeq)===String(accountSeq)))throw apiError(L("ui.35b81624506a"));if(section){const routes={openOrders:['/api/v1/orders','OPEN'],closedOrders:['/api/v1/orders','CLOSED'],openConditions:['/api/v1/conditional-orders','OPEN'],closedConditions:['/api/v1/conditional-orders','CLOSED']};if(!routes[section]||typeof cursor!=='string'||!/^[A-Za-z0-9_-]{1,4096}$/.test(cursor))throw apiError(L("ui.995192721dad"));return {section,data:await tossRequest(routes[section][0],{account:true,accountSeq,query:{status:routes[section][1],limit:100,cursor}})};}if(overviewJobs.has(String(accountSeq)))return overviewJobs.get(String(accountSeq));const task=(async()=>{const data={accountSeq,at:Date.now(),sections:{}};const endpoints=[['holdings','/api/v1/holdings',{}],['krw','/api/v1/buying-power',{currency:'KRW'}],['usd','/api/v1/buying-power',{currency:'USD'}],['commissions','/api/v1/commissions',{}],['openOrders','/api/v1/orders',{status:'OPEN',limit:100}],['closedOrders','/api/v1/orders',{status:'CLOSED',limit:100}],['openConditions','/api/v1/conditional-orders',{status:'OPEN',limit:100}],['closedConditions','/api/v1/conditional-orders',{status:'CLOSED',limit:100}]];for(const [key,url,query]of endpoints){try{if(rawSettings().mockMode){const m=mockPortfolio();data.sections[key]={data:key==='holdings'?m.holdings:key==='krw'?m.buyingPower.krw:key==='usd'?m.buyingPower.usd:[]};}else data.sections[key]={data:await tossRequest(url,{account:true,accountSeq,query})};}catch(e){data.sections[key]={error:e.message};}}return data;})();overviewJobs.set(String(accountSeq),task);try{return await task;}finally{overviewJobs.delete(String(accountSeq));}});
 handle('account:orders',({accountSeq,status})=>orders.orders(accountSeq,status));
 handle('order:place',input=>orders.place(input));handle('order:cancel',input=>orders.cancel(input));
 handle('macro:series',({id})=>macroSeries(id,dataDir()));
 const watchPath=path.join(dataDir(),'watchlist.json');
 handle('watch:get',()=>require('./watch-store.cjs').readWatch(watchPath,app.isPackaged&&!process.env.OPENALGO_OFFLINE_TEST?path.join(app.getPath('appData'),'openalgo-desktop','watchlist.json'):null));
 handle('watch:save',input=>{
  const current=require('./watch-store.cjs').readWatch(watchPath);if((Number(input.revision)||0)!==(Number(current.revision)||0))throw Error(L("ui.dc84beeee734"));
  if(!Array.isArray(input.items)||input.items.length>500)throw Error(L("ui.8b8b13f85a28"));
  const colors=require('./watch-defaults.cjs').COLORS;const items=input.items.map(item=>({symbol:String(item.symbol||'').trim().toUpperCase(),name:String(item.name||item.symbol).slice(0,60),label:Array.from(String(item.label||item.symbol)).slice(0,4).join(''),color:colors.includes(item.color)?item.color:'none',...(['MACRO','CRYPTO'].includes(item.market)?{market:item.market}:{})}));
  if(items.some(i=>!/^[0-9A-Z.\-]{1,20}$/.test(i.symbol)))throw Error(L("ui.5b82b8d45349"));
  const names={};for(const color of colors)names[color]=String(input.names?.[color]||color).slice(0,30);
  const groupOrder=[...new Set([...(Array.isArray(input.groupOrder)?input.groupOrder:colors).filter(k=>colors.includes(k)),...colors])];const removedGroups=[...new Set((Array.isArray(input.removedGroups)?input.removedGroups:[]).filter(k=>colors.includes(k)))];const saved={revision:(Number(current.revision)||0)+1,items:[...new Map(items.map(i=>[i.symbol+'|'+i.color,i])).values()],names,groupOrder,removedGroups,groupsVersion:Math.max(0,Number(input.groupsVersion)||0),seededVersion:Math.max(1,Number(input.seededVersion)||0)};/* a symbol may be in several groups, once per group */fs.writeFileSync(watchPath+'.tmp',JSON.stringify(saved));fs.renameSync(watchPath+'.tmp',watchPath);for(const w of BrowserWindow.getAllWindows())if(!w.isDestroyed())w.webContents.send('watch:changed',saved);try{app.pennyRelay?.watchChanged(saved.items.filter(i=>i.market!=='MACRO').map(i=>({symbol:i.symbol,name:i.name,provider:i.market==='CRYPTO'?(/^KRW-/.test(i.symbol)?'upbit':'binance'):'pc',tags:i.color&&i.color!=='none'&&saved.names[i.color]?[saved.names[i.color]]:[]})));}catch{}return saved;
 });
 lastWindowCleanup=()=>{clearTimeout(autoHistoryTimer);clearInterval(historyRecoverTimer);clearInterval(historyTimer);historyPrefetch.stop();historyDownload.pause(historyDownload.state.userPaused);cleanupRealtime();mainWindow=null;};
 app.openalgoStopBackground=async()=>{clearTimeout(yahooStartTimer);clearInterval(yahooTimer);alpacaDaily.stop();yahooDaily.stop();krYahooDaily.stop();clearTimeout(autoHistoryTimer);clearInterval(historyRecoverTimer);clearInterval(historyTimer);historyPrefetch.stop();historyDownload.pause(historyDownload.state.userPaused);alpaca?.pause();await Promise.all([historyDownload.waitStopped(),alpaca?.waitStopped(),yahooDaily.waitStopped(),krYahooDaily.waitStopped(),alpacaDaily.waitStopped()]);while(historyPrefetch.running||historySnapshotBusy)await new Promise(r=>setTimeout(r,30));};
 return {orders,executions:async()=>{
  const {fromToss,hash}=require('./trade-journal.cjs'),config=rawSettings(),batches=[];
  if(config.mockMode||!config.clientId||!decryptSecret(config.clientSecretEncrypted||''))return [];
  for(const a of await orders.accounts()){
   const records=[],warnings=[],account={accountId:hash(['toss',a.accountNo||a.accountSeq]),accountLabel:L("ui.415a3064f466")+String(a.accountNo||a.accountSeq).slice(-4),demo:false};
   for(const status of ['OPEN','CLOSED']){let cursor='',seen=new Set();for(let page=0;page<20;page++){
    const d=await tossRequest('/api/v1/orders',{account:true,accountSeq:a.accountSeq,query:{status,limit:100,...(cursor?{cursor}:{})}}),rows=Array.isArray(d)?d:d.orders;
    if(!Array.isArray(rows))throw Error(L("ui.04f507421ca9"));
    for(const o of rows){const fills=fromToss(o,account);records.push(...fills);if(!fills.length&&(Number(o.execution?.filledQuantity||o.filledQuantity)>0))warnings.push(L("ui.d465de1d0724"));}
    const next=d.nextCursor;if(!next)break;if(typeof next!=='string'||!/^[A-Za-z0-9_-]{1,4096}$/.test(next)||seen.has(next)){warnings.push(L("ui.8ed542c9682a"));break;}seen.add(next);cursor=next;if(page===19)warnings.push(L("ui.10bf1d9ad4b4"));
   }}batches.push({records,warnings});
  }return batches;
 },aggregateAccounts:async()=>{const {fromToss}=require('./broker-accounts.cjs');const accounts=[],failures=[];const config=rawSettings();if(config.mockMode||!config.clientId||!decryptSecret(config.clientSecretEncrypted||''))return {accounts,failures};for(const meta of await orders.accounts()){try{const data=await tossRequest('/api/v1/holdings',{account:true,accountSeq:meta.accountSeq});accounts.push(fromToss(meta,{sections:{holdings:{data}}}));}catch{failures.push({provider:'toss',error:L("ui.393bef24451d")+String(meta.accountNo||meta.accountSeq).slice(-4)+L("ui.c7040bc26c17")});}}return {accounts,failures};},quotes:symbol=>rawSettings().mockMode?Promise.resolve(mockSnapshot(symbol).prices):tossRequest('/api/v1/prices',{query:{symbols:symbol}})};
}
const candleCache=new Map();
module.exports={tossRequest,registerToss,attachTossWindow,saveAndVerifyCredentials:async credentials=>{
 await getToken(credentials);
 writeSettings({clientId:credentials.clientId,clientSecret:credentials.clientSecret,mockMode:false});
 return {authenticated:true};
}};
