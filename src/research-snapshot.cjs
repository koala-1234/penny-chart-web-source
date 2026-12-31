// Persist the result list, never candle arrays, credentials or raw API responses.
const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
function normalizeSnapshot(input={}){
 if(!Array.isArray(input.rows)||!input.rows.length||input.rows.length>2000)throw Error(L10N('en103.main.snapshot.range'));
 const rows=[],seen=new Set();
 for(const row of input.rows){const symbol=String(row.symbol||'').toUpperCase();if(!/^[A-Z0-9][A-Z0-9.\-]{0,23}$/.test(symbol))throw Error(L10N('en103.main.snapshot.check'));if(seen.has(symbol))continue;seen.add(symbol);const values=Object.create(null);
  for(const [key,v]of Object.entries(row.values||{}).slice(0,900))if(/^[A-Za-z][A-Za-z0-9]{0,60}$/.test(key)&&!/(key|secret|token|password|contact|email)/i.test(key)&&((typeof v==='number'&&Number.isFinite(v))||typeof v==='boolean'||typeof v==='string'))values[key]=typeof v==='string'?v.slice(0,200):v;
  rows.push({symbol,name:String(row.name||symbol).slice(0,160),exchange:/^[A-Z0-9_ -]{1,24}$/.test(row.exchange)?row.exchange:/^\d/.test(symbol)?'KRX':'US',values});
 }
 const snapshot={version:1,name:String(input.name||L10N('en103.main.snapshot.name')).slice(0,100),createdAt:typeof input.createdAt==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(input.createdAt)&&Number.isFinite(Date.parse(input.createdAt))?new Date(input.createdAt).toISOString():new Date().toISOString(),fields:[...new Set(Array.isArray(input.fields)?input.fields:[])].filter(s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9]{0,60}$/.test(s)).slice(0,40),rows};
 if(Buffer.byteLength(JSON.stringify(snapshot))>8*1024*1024)throw Error(L10N('en103.main.snapshot.big'));return snapshot;
}
module.exports={normalizeSnapshot};
