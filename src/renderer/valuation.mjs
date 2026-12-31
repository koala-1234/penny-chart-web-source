// 4.1.0: valuation ratios from the statement values (sec-financials / fmp-financials) and a price. The definitions follow the usual
// ones the open-source FinanceToolkit (MIT) also lists; nothing of that Python package is bundled. A ratio whose inputs are missing,
// or that has no meaning (negative earnings for a multiple, a zero base), is null and shown as "—".
const fin=Number.isFinite;
const div=(a,b,n=1)=>fin(a)&&fin(b)&&b!==0?a/b*n:null;
const multiple=(a,b)=>fin(a)&&fin(b)&&b>0?a/b:null;

// Piotroski F-score, 0..9: last four quarters against the four before them, latest balance sheet against the one a year earlier.
// All nine tests need data; a partial score would look like a weak company, so it is null instead.
export function piotroski(v){
 const need=['incomeTTM','cashflowTTM','assets','incomePriorTTM','assetsPrior','debtLong','debtLongPrior','currentAssets','currentLiabilities','currentAssetsPrior','currentLiabilitiesPrior','shares','sharesPrior','grossTTM','salesTTM','grossPriorTTM','salesPriorTTM'];
 if(!need.every(k=>fin(v[k]))||!(v.assets>0&&v.assetsPrior>0&&v.currentLiabilities>0&&v.currentLiabilitiesPrior>0&&v.salesTTM>0&&v.salesPriorTTM>0))return null;
 const lev=v.debtLong/v.assets,levP=v.debtLongPrior/v.assetsPrior;
 return [v.incomeTTM>0,v.cashflowTTM>0,v.incomeTTM/v.assets>v.incomePriorTTM/v.assetsPrior,v.cashflowTTM>v.incomeTTM,
  lev<levP||(lev===0&&levP===0),v.currentAssets/v.currentLiabilities>v.currentAssetsPrior/v.currentLiabilitiesPrior,v.shares<=v.sharesPrior,
  v.grossTTM/v.salesTTM>v.grossPriorTTM/v.salesPriorTTM,v.salesTTM/v.assets>v.salesPriorTTM/v.assetsPrior].filter(Boolean).length;
}

// v: statement values; price: share price; sameCurrency: false when the statements are in another currency than the price (many ADRs),
// then every ratio that mixes the two is null.
export function valuationOf(v={},price,sameCurrency=true){
 // the chart's price may not be loaded yet: the market cap of the statements then stands in for it
 if(!fin(price))price=multiple(v.marketCap,v.shares);
 const cap=sameCurrency?(fin(v.shares)&&fin(price)?v.shares*price:v.marketCap??null):null;
 const debt=fin(v.debtLong)||fin(v.debtCurrent)?(fin(v.debtLong)?v.debtLong:0)+(fin(v.debtCurrent)?v.debtCurrent:0):null;
 const ev=fin(cap)&&fin(debt)&&fin(v.cash)?cap+debt-v.cash:null;
 // SEC filings carry no separate fourth-quarter EPS, so epsTTM is often missing there: market cap / net income is the same ratio
 const pe=sameCurrency?(fin(v.epsTTM)?multiple(price,v.epsTTM):multiple(cap,v.incomeTTM)):null,growth=v.epsYGrowth1;
 const rate=fin(v.taxTTM)&&v.pretaxTTM>0?Math.max(0,Math.min(.5,v.taxTTM/v.pretaxTTM)):null;
 const invested=fin(v.equity)&&fin(debt)?v.equity+debt:null;
 const altman=[fin(v.currentAssets)&&fin(v.currentLiabilities)?div(v.currentAssets-v.currentLiabilities,v.assets,1.2):null,div(v.retainedEarnings,v.assets,1.4),div(v.operatingTTM,v.assets,3.3),div(cap,v.liabilities,.6),div(v.salesTTM,v.assets)];
 return {peTTM:pe,psTTM:multiple(cap,v.salesTTM),priceBook:multiple(cap,v.equity),enterpriseValue:ev,evEbitda:multiple(ev,v.ebitdaTTM),evSales:multiple(ev,v.salesTTM),
  priceFcf:multiple(cap,v.freeCashflowTTM),fcfYield:cap>0?div(v.freeCashflowTTM,cap,100):null,peg:fin(pe)&&growth>0?pe/growth:null,
  roic:fin(v.operatingTTM)&&fin(rate)&&invested>0?v.operatingTTM*(1-rate)/invested*100:null,
  altmanZ:altman.every(fin)?altman.reduce((a,b)=>a+b,0):null,piotroskiF:piotroski(v)};
}
// Korean codes are quoted in won, everything else here in dollars
export const sameCurrency=(symbol,currency)=>!currency||currency===(/^\d/.test(String(symbol||''))?'KRW':'USD');
