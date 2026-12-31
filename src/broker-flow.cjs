'use strict';
const {t:L}=require('./main-locale.cjs');
// Signed quantities stay signed. Missing data is null, never a fabricated zero.
const number=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(/,/g,'').replace(/^--/,'-'));return Number.isFinite(n)?n:null;};
const symbolOf=v=>{const s=String(v||'').trim().toUpperCase();if(!/^\d[0-9A-Z]{5}$/.test(s))throw Error(L("ui.9ba23dbc2fd2"));return s;};
function dateOf(v){const s=String(v||'');if(!/^\d{8}$/.test(s))return null;const iso=s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8),d=new Date(iso+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===iso?s:null;}
const today=now=>new Date(now+9*3600000).toISOString().slice(0,10).replace(/-/g,'');
const list=v=>Array.isArray(v)?v:v&&typeof v==='object'?[v]:[];
function normalizeFlow(provider,data,{symbol,now=Date.now(),mode='daily'}={}){
 let rows=[],source='',venue='KRX',note='';
 if(provider==='kis'&&mode==='intraday'){
  source='HHPTJ04160200';note=L("ui.5a434817ccf9");
  rows=list(data.output2).map(r=>({date:today(now),individual:null,foreign:number(r.frgn_fake_ntby_qty),institution:number(r.orgn_fake_ntby_qty),estimated:true,sourceSlot:String(r.bsop_hour_gb||'')}));
 }else if(provider==='kis'){
  source='FHKST01010900';note=L("ui.748bb24f7f41");
  rows=list(data.output).map(r=>({date:r.stck_bsop_date,individual:number(r.prsn_ntby_qty),foreign:number(r.frgn_ntby_qty),institution:number(r.orgn_ntby_qty),estimated:r.stck_bsop_date===today(now)}));
 }else if(provider==='kiwoom'){
  source='ka10059';note=L("ui.a5f454c04cfd");
  rows=list(data.stk_invsr_orgn).map(r=>({date:r.dt,individual:number(r.ind_invsr),foreign:number(r.frgnr_invsr),institution:number(r.orgn),estimated:r.dt===today(now)}));
 }else if(provider==='ls'){
  source='t1717';note=L("ui.aa3f6ec789b0");
  rows=list(data.t1717OutBlock).map(r=>({date:r.date,individual:number(r.tjj0008_vol),foreign:number(r.tjj0016_vol),institution:number(r.tjj0018_vol),estimated:true}));
 }else if(provider==='meritz'){
  source='ohhts_1085_001r';note=L("ui.c78b31c78782");
  rows=list(data.data).map(r=>({date:r.date,individual:number(r.prsn_ntby_vol),foreign:number(r.frgn_ntby_vol),institution:number(r.orgn_ntby_vol),estimated:false}));
 }else throw Error(L("ui.9b793bbc5030"));
 rows=rows.filter(r=>dateOf(r.date)&&[r.individual,r.foreign,r.institution].some(n=>n!==null)).sort((a,b)=>b.date.localeCompare(a.date));
 return {provider,symbol,source,venue,unit:'shares',mode,receivedAt:new Date(now).toISOString(),rows:rows.slice(0,60),latest:rows[0]||null,note};
}
async function loadFlow(engine,req={}){
 const symbol=symbolOf(req.symbol),p=engine.provider,now=engine.clock(),mode=req.mode||'daily';if(!['daily','intraday'].includes(mode))throw Error(L("ui.55c74af80022"));
 if(p==='daishin')return engine.flow({symbol,mode});
 const date=today(now);let result;
 if(p==='kis'){
  if(mode==='intraday'){if(engine.profile.demo)throw Error(L("ui.40386744fdc1"));result=await engine.request('/uapi/domestic-stock/v1/quotations/investor-trend-estimate',{tr:'HHPTJ04160200',query:{MKSC_SHRN_ISCD:symbol}});}
  else result=await engine.request('/uapi/domestic-stock/v1/quotations/inquire-investor',{tr:'FHKST01010900',query:{FID_COND_MRKT_DIV_CODE:'J',FID_INPUT_ISCD:symbol}});
 }else if(p==='kiwoom'){
  if(mode==='intraday')throw Error(L("ui.75033f50c592"));
  result=await engine.request('/api/dostk/stkinfo',{tr:'ka10059',body:{dt:date,stk_cd:symbol,amt_qty_tp:'2',trde_tp:'0',unit_tp:'1'}});
 }else if(p==='ls')result=await engine.request('/stock/frgr-itt',{tr:'t1717',body:{t1717InBlock:{shcode:symbol,gubun:'0',fromdt:'',todt:date,exchgubun:'K'}}});
 else if(p==='meritz'){if(mode==='intraday')throw Error(L("ui.ab2d5ddc8702"));result=await engine.request('/market/v1/investors',{query:{mrkt_div_code:'J',iscd:symbol,from:today(now-90*86400000),to:date}});}
 else throw Error(L("ui.9b793bbc5030"));
 return normalizeFlow(p,result.data,{symbol,now,mode});
}
function parseProgram(provider,message,now=Date.now()){
 let d;try{d=typeof message==='string'?JSON.parse(message):message;}catch{return [];}
 let records=[];
 if(provider==='kiwoom')records=(d?.trnm==='REAL'?d.data||[]:[]).filter(r=>r.type==='0w').map(r=>({symbol:String(r.item).replace(/_(AL|NX)$/,''),time:r.values?.['20'],net:number(r.values?.['210']),source:'0w',venue:String(r.item).endsWith('_AL')?'KRX+NXT':String(r.item).endsWith('_NX')?'NXT':'KRX'}));
 if(provider==='ls'&&['PH_','KH_'].includes(d?.header?.tr_cd)){const r=d.body||{};records=[{symbol:r.shcode||String(d.header.tr_key||'').trim(),time:r.time,net:number(r.tvol),source:d.header.tr_cd,venue:'KRX'}];}
 return records.filter(r=>/^\d[0-9A-Z]{5}$/.test(r.symbol)&&r.net!==null&&/^\d{6}$/.test(r.time||'')).map(r=>({...r,provider,program:r.net,unit:'shares',date:today(now),receivedAt:new Date(now).toISOString(),estimated:false}));
}
module.exports={number,symbolOf,dateOf,today,normalizeFlow,loadFlow,parseProgram};
