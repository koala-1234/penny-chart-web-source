const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const DAY=86400000;
const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?Date.parse(s+'T00:00:00Z'):NaN;
const days=(a,b)=>(date(b)-date(a))/DAY+1;
const pct=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?(a-b)/Math.abs(b)*100:null;
const ratio=(a,b,scale=1)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?a/b*scale:null;
const mean=a=>a.length&&a.every(Number.isFinite)?a.reduce((s,v)=>s+v,0)/a.length:null;
const tags={eps:['EarningsPerShareDiluted','EarningsPerShareBasic'],sales:['RevenueFromContractWithCustomerExcludingAssessedTax','RevenueFromContractWithCustomerIncludingAssessedTax','Revenues','SalesRevenueNet','Revenue'],income:['NetIncomeLoss','ProfitLoss'],gross:['GrossProfit'],operating:['OperatingIncomeLoss'],cashflow:['NetCashProvidedByUsedInOperatingActivities'],capex:['PaymentsToAcquirePropertyPlantAndEquipment'],assets:['Assets'],liabilities:['Liabilities'],equity:['StockholdersEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','Equity'],currentAssets:['AssetsCurrent'],currentLiabilities:['LiabilitiesCurrent'],cash:['CashAndCashEquivalentsAtCarryingValue','CashCashEquivalentsAndShortTermInvestments'],debtCurrent:['LongTermDebtCurrent','LongTermDebtAndCapitalLeaseObligationsCurrent'],debtLong:['LongTermDebtNoncurrent','LongTermDebt'],shares:['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding'],publicFloatValue:['EntityPublicFloat'],retainedEarnings:['RetainedEarningsAccumulatedDeficit']};
function records(facts,names,unit,asOf){
 const out=[];for(const [priority,tag] of names.entries())for(const ns of ['us-gaap','ifrs-full','dei']){
  const field=facts.facts?.[ns]?.[tag];if(!field)continue;
  const units=Object.keys(field.units||{});const chosen=unit==='currency'?units.find(u=>u==='USD'):unit==='eps'?'USD/shares':unit;
  if(!chosen)continue;
  for(const r of field.units[chosen]||[])if(Number.isFinite(r.val)&&Number.isFinite(date(r.end))&&r.filed&&r.filed<=asOf&&r.end<=asOf&&['10-Q','10-Q/A','10-K','10-K/A','20-F','20-F/A','40-F','40-F/A','6-K'].includes(r.form))out.push({...r,unit:chosen,tag,priority});
 }return out;
}
function unique(rows){const map=new Map();for(const r of rows){const key=(r.start||'')+'|'+r.end,old=map.get(key);if(!old||r.priority<old.priority||(r.priority===old.priority&&r.filed>old.filed))map.set(key,r);}return [...map.values()];}
function durations(rows,{quarter=false,additive=false}={}){
 const valid=unique(rows.filter(r=>Number.isFinite(date(r.start))));
 if(!quarter)return valid.filter(r=>days(r.start,r.end)>=330&&days(r.start,r.end)<=400).sort((a,b)=>b.end.localeCompare(a.end));
 const result=valid.filter(r=>days(r.start,r.end)>=65&&days(r.start,r.end)<=115);
 if(additive)for(const r of valid){const len=days(r.start,r.end);if(len<145||len>400)continue;
  const earlier=valid.filter(p=>p.tag===r.tag&&p.unit===r.unit&&p.start===r.start&&p.end<r.end&&days(p.end,r.end)>=65&&days(p.end,r.end)<=115).sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed))[0];
  if(!earlier)continue;const start=new Date(date(earlier.end)+DAY).toISOString().slice(0,10);
  if(!result.some(q=>q.end===r.end&&q.tag===r.tag))result.push({...r,start,val:r.val-earlier.val,derived:true,filed:r.filed>earlier.filed?r.filed:earlier.filed});
 }return unique(result).sort((a,b)=>b.end.localeCompare(a.end));
}
function shifted(end,months){const d=new Date(date(end)),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);}
function at(series,end){if(!end)return null;return series.filter(r=>Math.abs(date(r.end)-date(end))<=20*DAY).sort((a,b)=>Math.abs(date(a.end)-date(end))-Math.abs(date(b.end)-date(end))||b.filed.localeCompare(a.filed)||a.priority-b.priority)[0]||null;}
function latest(rows){return unique(rows.filter(r=>!r.start)).sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed)||a.priority-b.priority)[0]||null;}
function sicSector(code){const n=Number(code);if(n>=100&&n<1000)return 'Agriculture';if(n<1500&&n>=1000)return 'Mining';if(n<1800&&n>=1500)return 'Construction';if(n>=2000&&n<4000)return 'Manufacturing';if(n>=4000&&n<5000)return 'Transportation & Utilities';if(n>=5000&&n<5200)return 'Wholesale Trade';if(n>=5200&&n<6000)return 'Retail Trade';if(n>=6000&&n<6800)return 'Finance, Insurance & Real Estate';if(n>=7000&&n<9000)return 'Services';if(n>=9100&&n<9800)return 'Public Administration';return null;}
function buildFinancials(facts,submissions={},options={}){
 const asOf=(options.asOf||new Date().toISOString()).slice(0,10),series={},instant={},values={};
 for(const [key,names] of Object.entries(tags)){const unit=key==='eps'?'eps':key==='shares'?'shares':'currency',rows=records(facts,names,unit,asOf);series[key]={q:durations(rows,{quarter:true,additive:!['eps','shares','publicFloatValue'].includes(key)}),y:durations(rows)};instant[key]=latest(rows);}
 const qEnd=Object.values(series).flatMap(s=>s.q.map(r=>r.end)).sort().at(-1)||null,yEnd=Object.values(series).flatMap(s=>s.y.map(r=>r.end)).sort().at(-1)||null;
 for(const name of ['eps','sales','income','gross','operating','cashflow','capex'])for(const [kind,count,months,end] of [['Q',13,3,qEnd],['Y',6,12,yEnd]]){
  const source=series[name][kind==='Q'?'q':'y'];for(let i=1;i<=count;i++){
   const period=end?shifted(end,(i-1)*months):null,current=at(source,period),prior=period?at(source,shifted(period,12)):null;
   values[name+kind+i]=current?.val??null;values[name+kind+'Growth'+i]=pct(current?.val,prior?.val);
  }
  for(let n=2;n<=5;n++){const growth=Array.from({length:n},(_,i)=>values[name+kind+'Growth'+(i+1)]);values[name+kind+'AvgGrowth'+n]=mean(growth);values[name+kind+'Acceleration'+n]=growth.every(Number.isFinite)?growth.every((v,i)=>i===n-1||v>growth[i+1]):null;}
 }
 for(const name of ['eps','sales','income','gross','operating','cashflow','capex']){
  const quarters=Array.from({length:4},(_,i)=>values[name+'Q'+(i+1)]);values[name+'TTM']=quarters.every(Number.isFinite)?quarters.reduce((a,b)=>a+b,0):null;
 }
 for(const [key,row] of Object.entries(instant))if(row)values[key]=row.val;
 values.currentRatio=ratio(values.currentAssets,values.currentLiabilities);values.debtEquity=Number.isFinite(values.debtLong)&&Number.isFinite(values.debtCurrent)?ratio(values.debtLong+values.debtCurrent,values.equity):null;
 values.netMargin=ratio(values.incomeTTM,values.salesTTM,100);values.grossMargin=ratio(values.grossTTM,values.salesTTM,100);values.operatingMargin=ratio(values.operatingTTM,values.salesTTM,100);
 for(const [kind,count] of [['Q',8],['Y',6]])for(let n=1;n<=count;n++)for(const [field,name] of [['grossMargin','gross'],['operatingMargin','operating'],['netMargin','income']])values[field+kind+n]=ratio(values[name+kind+n],values['sales'+kind+n],100);
 values.returnOnEquity=ratio(values.incomeTTM,values.equity,100);values.returnOnAssets=ratio(values.incomeTTM,values.assets,100);
 values.freeCashflowTTM=Number.isFinite(values.cashflowTTM)&&Number.isFinite(values.capexTTM)?values.cashflowTTM-values.capexTTM:null;
 const recent=submissions.filings?.recent||{},financial=[];for(let i=0;i<(recent.form||[]).length;i++)if(['10-Q','10-K','20-F','40-F'].includes(recent.form[i])&&recent.filingDate[i]<=asOf)financial.push({date:recent.filingDate[i],form:recent.form[i],reportDate:recent.reportDate?.[i]});
 financial.sort((a,b)=>b.date.localeCompare(a.date));values.lastFinancialFilingDate=financial[0]?.date||null;
 values.sic=submissions.sic||null;values.industry=submissions.sicDescription||null;values.industryGroup=submissions.sic?String(submissions.sic).padStart(4,'0').slice(0,2):null;values.sector=sicSector(submissions.sic);
 const address=submissions.addresses?.business||{},usStates=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
 values.companyName=submissions.name||facts.entityName||null;values.website=submissions.website||null;values.country=usStates.has(address.stateOrCountry)?'United States':address.stateOrCountryDescription||null;values.cik=String(facts.cik||submissions.cik||'').padStart(10,'0');
 return {source:'SEC EDGAR',currency:'USD',asOf,qEnd,yEnd,latestFiling:financial[0]||null,values,quarterEnds:Array.from({length:13},(_,i)=>{const end=qEnd?shifted(qEnd,i*3):null;return at(series.eps.q,end)?.end||at(series.sales.q,end)?.end||null;}),periods:{quarterly:qEnd,annual:yEnd},notice:L10N('en103.main.secFin.notice')};
}
module.exports={buildFinancials,records,durations,shifted,pct,sicSector};
