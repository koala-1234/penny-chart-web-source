// 3.4.3: chart symbol -> CFTC futures contract, and the per-bar numbers of the 'CFTC 포지션' pane (cot-indicator.mjs).
// Pure functions (no window), so tools/test-cot.cjs runs them in node.
// ETFs and USD pairs map to the futures they follow. USD-base pairs (USDJPY …) map to the foreign currency's future, whose
// longs gain when the pair falls: `inverse` marks them so the pane can say so.
export const GROUPS={
 tff:['assetMgr','levFunds','dealer'],
 disagg:['managedMoney','producer','swap'],
 legacy:['noncomm','comm','nonrept']};
const C=(code,report,ko,en,symbols,inverse=[])=>({code,report,ko,en,symbols,inverse});
export const CONTRACTS=[
 C('13874A','tff','E-mini S&P 500','E-mini S&P 500',['^SPX','^GSPC','SPX','SPY','VOO','IVV','SPLG','ES=F','MES=F','US500','SPX500','SPXL','UPRO','SPXS','SH','SSO']),
 C('209742','tff','E-mini 나스닥 100','E-mini Nasdaq-100',['^NDX','NDX','QQQ','QQQM','TQQQ','SQQQ','PSQ','QLD','NQ=F','MNQ=F','US100','NAS100']),
 C('124603','tff','미니 다우 ($5)','Mini Dow ($5)',['^DJI','DJI','DIA','YM=F','MYM=F','US30']),
 C('239742','tff','E-mini 러셀 2000','E-mini Russell 2000',['^RUT','RUT','IWM','TNA','TZA','RTY=F','M2K=F','US2000']),
 C('1170E1','tff','VIX 선물','VIX futures',['^VIX','VIX','VX=F','VIXY','UVXY','SVXY','VXX']),
 C('099741','tff','유로 FX','Euro FX',['EURUSD','EURUSD=X','6E=F','FXE','EUR/USD']),
 C('097741','tff','일본 엔','Japanese yen',['JPY=X','USDJPY','USDJPY=X','6J=F','FXY','USD/JPY'],['JPY=X','USDJPY','USDJPY=X','USD/JPY']),
 C('096742','tff','영국 파운드','British pound',['GBPUSD','GBPUSD=X','6B=F','FXB','GBP/USD']),
 C('090741','tff','캐나다 달러','Canadian dollar',['CAD=X','USDCAD','USDCAD=X','6C=F','FXC','USD/CAD'],['CAD=X','USDCAD','USDCAD=X','USD/CAD']),
 C('232741','tff','호주 달러','Australian dollar',['AUDUSD','AUDUSD=X','6A=F','FXA','AUD/USD']),
 C('092741','tff','스위스 프랑','Swiss franc',['CHF=X','USDCHF','USDCHF=X','6S=F','FXF','USD/CHF'],['CHF=X','USDCHF','USDCHF=X','USD/CHF']),
 C('098662','tff','달러 인덱스','US dollar index',['DX-Y.NYB','DXY','DX=F','UUP','USDX']),
 C('133741','tff','CME 비트코인','CME Bitcoin',['BTCUSDT','BTCUSDC','BTCUSD','BTC-USD','KRW-BTC','BTC=F','MBT=F','IBIT','FBTC','GBTC','BITO','BITB','ARKB']),
 C('146021','tff','CME 이더리움','CME Ether',['ETHUSDT','ETHUSDC','ETHUSD','ETH-USD','KRW-ETH','ETH=F','ETHA','FETH','ETHE']),
 C('042601','tff','미 국채 2년','UST 2Y note',['ZT=F','US2Y','SHY']),
 C('044601','tff','미 국채 5년','UST 5Y note',['ZF=F','^FVX','US5Y','IEI']),
 C('043602','tff','미 국채 10년','UST 10Y note',['ZN=F','^TNX','US10Y','IEF','TN=F']),
 C('020601','tff','미 국채 30년 (본드)','UST bond',['ZB=F','^TYX','US30Y','TLT','TMF','TBT']),
 C('088691','disagg','금 (COMEX)','Gold (COMEX)',['GC=F','MGC=F','GLD','IAU','GLDM','SGOL','XAUUSD','XAU/USD','GOLDUSD']),
 C('084691','disagg','은 (COMEX)','Silver (COMEX)',['SI=F','SIL=F','SLV','SIVR','XAGUSD','XAG/USD']),
 C('085692','disagg','구리 (COMEX)','Copper (COMEX)',['HG=F','CPER','COPPER']),
 C('067651','disagg','WTI 원유','WTI crude',['CL=F','MCL=F','USO','USL','UCO','SCO','USOIL','WTIUSD']),
 C('023651','disagg','천연가스','Natural gas',['NG=F','UNG','BOIL','KOLD','NATGAS']),
 C('111659','disagg','RBOB 휘발유','RBOB gasoline',['RB=F','UGA']),
 C('076651','disagg','백금','Platinum',['PL=F','PPLT','XPTUSD']),
 C('002602','disagg','옥수수','Corn',['ZC=F','CORN']),
 C('005602','disagg','대두','Soybeans',['ZS=F','SOYB']),
 C('001602','disagg','밀 (SRW)','Wheat (SRW)',['ZW=F','WEAT'])];
const BY=new Map();for(const c of CONTRACTS)for(const s of c.symbols)BY.set(s,c);
/** 'NASDAQ:QQQ' / {symbol:'^spx'} / 'BINANCE:BTCUSDT' -> {code,report,ko,en,inverse} or null (no COT for this symbol) */
export function cotContract(symbol){
 const s=String(symbol?.symbol??symbol??'').trim().toUpperCase().replace(/^[A-Z0-9_]+:(?=.)/,'');if(!s)return null;
 const c=BY.get(s)??BY.get(s.replace(/\.P$/,''));
 return c?{code:c.code,report:c.report,ko:c.ko,en:c.en,inverse:c.inverse.includes(s)}:null;
}
// Report Tuesday 'YYYY-MM-DD' -> when it is public: Friday 20:30 UTC (15:30 ET in winter; an hour late in summer, never early)
export const releaseSec=d=>Date.parse(d+'T00:00:00Z')/1000+3*86400+20.5*3600;
export const WINDOW=156;// three years of weekly reports
/** main's rows -> one entry per report with net, net % of OI, weekly change and the 3-year percentile of each group */
export function buildSeries(data){
 const groups=GROUPS[data?.report]||[],rows=data?.rows||[],out=[];
 const hist=groups.map(()=>[]);
 for(const r of rows){
  const e={d:r.d,t:releaseSec(r.d),oi:r.oi,net:[],pct:[],chg:[],rank:[]};
  groups.forEach((g,i)=>{
   const p=r.g?.[g],net=p?p[0]-p[1]:null,prev=out.at(-1)?.net[i];
   e.net[i]=net;e.pct[i]=net!=null&&r.oi>0?net/r.oi*100:null;e.chg[i]=net!=null&&prev!=null?net-prev:null;
   if(net==null){e.rank[i]=null;return;}
   const h=hist[i];h.push(net);if(h.length>WINDOW)h.shift();
   e.rank[i]=h.length>=26?h.filter(v=>v<=net).length/h.length*100:null;// fewer than half a year: no percentile
  });
  out.push(e);
 }
 return out;
}
/** chart bars + buildSeries -> per-bar plot arrays. Bar i shows the newest report public by the end of bar i (no look-ahead). */
export function fitToBars(bars,series,{mode='net',slots=[true,true,true],sec=0}={}){
 const n=bars?.length||0,lines=[0,1,2].map(()=>new Array(n).fill(null)),change=new Array(n).fill(null);
 if(!n||!series?.length)return {lines,change};
 const step=sec||(n>1?bars[n-1].time-bars[n-2].time:86400),key=mode==='pct'?'pct':mode==='rank'?'rank':'net',scale=key==='net'?1e-3:1,dp=key==='rank'?0:1;
 const first=slots.findIndex(Boolean);let j=-1;
 for(let i=0;i<n;i++){
  const end=i+1<n?bars[i+1].time:bars[i].time+step;
  while(j+1<series.length&&series[j+1].t<=end)j++;
  if(j<0)continue;const e=series[j],p=j>0?series[j-1]:null;
  for(let k=0;k<3;k++){const v=e[key][k];if(slots[k]&&v!=null)lines[k][i]=+(v*scale).toFixed(dp);}
  if(first>=0){const a=e[key][first],b=p?.[key][first];if(a!=null&&b!=null)change[i]=+((a-b)*scale).toFixed(dp);}
 }
 return {lines,change};
}
