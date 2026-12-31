// Issuer-confirmed single-stock products. Keep this table separate from chart,
// order and quote identities: only the company-information panel uses it.
// Reviewed 2026-10-31:
// https://graniteshares.com/etfs/nvdl/
// https://graniteshares.com/etfs/
// https://www.direxion.com/single-stock-etfs
// https://www.rexshares.com/learn-more-about-the-full-t-rex-leveraged-etf-lineup/
const groups={
 NVDA:['NVDL','NVDU','NVDD','NVDX','NVDQ','NVDS'],
 TSLA:['TSLL','TSLS','TSLT','TSLZ','TSLQ'],
 AAPL:['AAPU','AAPD','AAPX','AAPB'],AMD:['AMUU','AMDD','AMDL'],AMZN:['AMZU','AMZD','AMZZ'],
 AVGO:['AVL','AVS','AVGU'],MU:['MUU','MUD'],NFLX:['NFXL','NFXS','NFLU'],
 PANW:['PALU','PALD'],PLTR:['PLTU','PLTD','PTIR'],QCOM:['QCMU','QCMD','QCML'],
 MSTR:['MSTU','MSTZ'],GOOG:['GOOX'],MSFT:['MSFX','MSFU','MSFD'],GOOGL:['GGLL','GGLS'],HOOD:['ROBN'],
 COIN:['CONL','CONI'],META:['FBL','METU','METD'],BABA:['BABX'],CRWD:['CRWL'],DELL:['DLLL'],RDDT:['RDTL'],RIVN:['RVNL'],
 CRWV:['CRWU','CORD'],CRCL:['CCUP','CRCD'],
 SNDK:['SNDU'],GME:['GMEU'],DJT:['DJTU'],RBLX:['RBLU'],
 AFRM:['AFRU'],SNOW:['SNOU'],TTD:['TTDU'],KTOS:['KTUP'],SMR:['SMUP']
};
export const LEVERAGED_UNDERLYINGS=Object.freeze(Object.fromEntries(Object.entries(groups).flatMap(([base,funds])=>funds.map(fund=>[fund,base]))));
const single=new Map(Object.entries(groups).flatMap(([base,funds])=>funds.map(fund=>[fund,base])));
const baskets=new Set(['SOXL','SOXS','USD','SSG','TQQQ','SQQQ','QLD','QID','UPRO','SPXU','SSO','SDS']);
const us=exchange=>!exchange||/^(US|NASDAQ|NYSE|NYSE ARCA|AMEX|BATS|ARCA|NYSEARCA)$/i.test(exchange);
import {parseNaverKr,mergeNaverKr} from './naver-kr.mjs';
export function companyBasis(symbol,exchange){
 const raw=String(symbol||'').trim().toUpperCase(),ticker=raw.split(':').at(-1);
 if(us(exchange)){
  if(single.has(ticker))return {symbol:single.get(ticker),exchange:'US',kind:'single',fund:ticker};
  if(baskets.has(ticker))return {symbol:ticker,exchange:exchange||'US',kind:'basket',fund:ticker};
 }
 return {symbol,exchange,kind:'company'};
}
export function companyValues({basis,row,data,rs={},live={}}){
 // A fund's price, shares and sector must never leak into its underlying company.
 return {...(basis.kind==='single'?{}:row?.values||{}),...(data?.values||{}),...rs,...(basis.kind==='single'?{}:live)};
}
export async function loadCompanyFinancials(basis,force,{call,relativeStrength,mergeFinancials}){
 const {symbol,exchange}=basis,rsJob=relativeStrength(symbol,exchange,{quote:basis.kind==='single'}).catch(()=>({}));
 if(basis.kind==='basket')return {data:null,error:'',rs:await rsJob,needsKey:false,basis};
 const status=await call('financialStatus'),errors=[];let data=null;
 const kr=/^\d[0-9A-Z]{5}$/.test(symbol),enabled=kr?status.dart?.configured:status.sec?.configured||(status.fmp?.configured&&status.fmp.enabled);
 // 4.0.14 (user): Korean stocks also read Naver Finance (no key): name, 시총·PER, quarterly results and the investor trend
 const naverJob=kr?call('naverKrStock',{symbol,force}).then(parseNaverKr).catch(()=>null):Promise.resolve(null);
 if(enabled)try{data=await call('financialCompany',{symbol,force});}catch(e){errors.push(e.message);}
 const naver=await naverJob;if(naver)data=mergeNaverKr(data,naver);
 if(!kr&&status.fmp?.configured&&status.fmp.enabled)try{data=mergeFinancials(data,await call('fmpProfile',{symbol,force}));}catch(e){errors.push(e.message);}
 return {data,error:errors.join(' · '),rs:await rsJob,needsKey:!enabled&&!naver,basis};
}
