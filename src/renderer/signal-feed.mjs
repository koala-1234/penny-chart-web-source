// The signals Penny Chart's operator publishes. Every app only READS this one feed; nothing about the user is sent.
// The address is also in the connect-src list of index.html. Pure except loadFeed().
export const SIGNAL_URL='https://penny-signals.dorytossy.workers.dev/feed.json';
export const CODES=['breakout','pullback','setup'];
// chart setups, in the order the filter shows them: getting ready, breaking out, pulling back
export const SETUPS=['cup','flat','vcp','flag','tri','tight','squeeze','lead','rs','vbreak','high','stage2','double','ihs','gap','ma200','golden','pocket','retest','shake','pull'];
// the same for falling charts; they come in lists of their own and never mix with the ones above
// a flow is a chain of cause and money; the AI on the publisher's side judges its stage and each stock's state
export const STAGES=['latent','confirm','spread','hot','fade'],STATES=['ready','wait','late'],LINKS=['seen','growing','ahead'];
export const SHORTS=['xlag','xtri','xflag','xbreak','xlow','xstage','xdouble','xhs','xgap','xma200','xdead','xretest','xfake','xpull'];
const DATE=/^\d{4}-\d{2}-\d{2}$/,text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'',num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
// a reader does not trust the network: unknown codes, odd symbols and wrong types are dropped, texts are cut
export function cleanFeed(raw){
 if(raw?.version!==1||!Array.isArray(raw.signals))throw Error('feed');
 const signals=cleanList(raw.signals,s=>s==='broken'?s:'active'),live={};
 for(const m of ['KR','US']){const x=raw.live?.[m];if(!DATE.test(x?.date)||!Number.isFinite(Date.parse(x.at))||!Array.isArray(x.signals))continue;live[m]={date:x.date,at:x.at,signals:cleanList(x.signals,s=>s==='faded'?s:'active').filter(s=>s.market===m)};}
 const setups=cleanSetups(raw.setups,SETUPS),shorts=cleanSetups(raw.shorts,SHORTS),news=cleanNews(raw.news);return {updatedAt:Number.isFinite(Date.parse(raw.updatedAt))?raw.updatedAt:'',signals,live,...(setups?{setups}:{}),...(shorts?{shorts}:{}),...(news?{news}:{})};
}
// who made a list: the model that really answered (AI lists only) and who sent it ('auto' = the schedule)
function cleanBy(b){const operator=text(b?.operator,40),models=(Array.isArray(b?.models)?b.models:[]).slice(0,3).map(m=>text(m,60)).filter(m=>/^[A-Za-z0-9._:\/\[\]-]+$/.test(m));return operator||models.length?{by:{operator,models}}:{};}
export const modelName=id=>{const m=/^claude-([a-z]+)-(\d{1,2})(?:-(\d{1,2}))?(?![\d])/.exec(id);return m?`Claude ${m[1][0].toUpperCase()+m[1].slice(1)} ${m[2]}${m[3]?'.'+m[3]:''}`:id;};
const point=p=>Array.isArray(p)&&DATE.test(p[0])&&num(p[1])!==null&&p[1]>0?[p[0],p[1]]:null,box=b=>Array.isArray(b)&&DATE.test(b[0])&&DATE.test(b[1])&&num(b[2])!==null&&num(b[3])!==null&&b[3]>0&&b[2]>=b[3]?b.slice(0,4):null;
const points=(v,n)=>{const list=(Array.isArray(v)?v:[]).slice(0,n).map(point);return list.length&&list.every(Boolean)?list:null;};
// what the publisher drew on a chart: dates and prices only
function cleanDraw(d){const line=points(d?.line,8),curve=points(d?.curve,3),boxes=(Array.isArray(d?.boxes)?d.boxes:[]).slice(0,4).map(box).filter(Boolean);return {from:DATE.test(d?.from)?d.from:'',mark:DATE.test(d?.mark)?d.mark:'',...(line?{line}:{}),...(curve?.length===3?{curve}:{}),...(boxes.length?{boxes}:{})};}
const cleanShapes=(list,codes)=>(Array.isArray(list)?list:[]).slice(0,codes.length).filter((s,n,all)=>codes.includes(s?.code)&&DATE.test(s.since)&&all.findIndex(z=>z?.code===s.code)===n).map(s=>({code:s.code,since:s.since,...(s.long===true?{long:true}:{}),pivot:num(s.pivot),stop:num(s.stop),note:{ko:text(s.note?.ko,200),en:text(s.note?.en,200)},draw:cleanDraw(s.draw)}));
// the setup lists of both markets, or null when the feed has none (an older publisher)
function cleanSetups(raw,codes){
 const out={};
 for(const market of ['KR','US']){const x=raw?.[market];if(!DATE.test(x?.date)||!Number.isFinite(Date.parse(x.at))||!Array.isArray(x.items))continue;const seen=new Set(),items=[];
  for(const i of x.items.slice(0,200)){
   const symbol=text(i?.symbol,20);if(!/^[0-9A-Z.\-]{1,20}$/.test(symbol)||seen.has(symbol)||num(i.close)===null||i.close<=0||!Array.isArray(i.setups))continue;
   const setups=cleanShapes(i.setups,codes);if(!setups.length)continue;
   seen.add(symbol);items.push({symbol,name:text(i.name,60)||symbol,close:i.close,change:num(i.change),...(Number.isInteger(i.rs)&&i.rs>0&&i.rs<100?{rs:i.rs}:{}),setups});}
  out[market]={date:x.date,at:x.at,...cleanBy(x.by),live:x.live===true,items};}
 return Object.keys(out).length?out:null;
}
// the experimental list picked from overseas news: own words, source names and https links, never a headline
const both=(v,n)=>({ko:text(v?.ko,n),en:text(v?.en,n)}),count=v=>Number.isInteger(v?.n)&&v.n>0&&num(v.avg)!==null&&num(v.win)!==null?{n:v.n,avg:v.avg,win:v.win}:null;
// themes = what may help, risks = what may hurt. Each side is read with its own setup codes
function cleanNews(raw){
 if(!Number.isFinite(Date.parse(raw?.at))||!Array.isArray(raw.themes))return null;
 const score={};for(const k of ['d5','d20','d60','r5','r20','r60']){const v=count(raw.score?.[k]);if(v)score[k]=v;}return {at:raw.at,...cleanBy(raw.by),themes:cleanThemes(raw.themes,SETUPS),...(Array.isArray(raw.risks)?{risks:cleanThemes(raw.risks,SHORTS)}:{}),score};
}
const cleanGroup=g=>Number.isInteger(g?.n)&&g.n>0?{n:g.n,ex20:num(g.ex20),ex60:num(g.ex60),above50:num(g.above50)??0,vol:num(g.vol)}:null;
function cleanThemes(list,codes){
 const seen=new Set(),themes=[];
 for(const t of list.slice(0,20)){
  const id=text(t?.id,40),title=both(t?.title,80),why=both(t?.why,500);if(!id||seen.has(id)||!title.ko||!Number.isFinite(Date.parse(t.at))||!Array.isArray(t.items))continue;const used=new Set(),items=[];
  for(const i of t.items.slice(0,16)){const symbol=text(i?.symbol,20);if(!/^[0-9A-Z.\-]{1,20}$/.test(symbol)||used.has(symbol)||num(i.close)===null||i.close<=0||!DATE.test(i.date))continue;used.add(symbol);items.push({symbol,name:text(i.name,80)||symbol,reason:both(i.reason,300),close:i.close,date:i.date,d5:num(i.d5),setups:(Array.isArray(i.setups)?i.setups:[]).filter((c,n,a)=>codes.includes(c)&&a.indexOf(c)===n),charts:cleanShapes(i.charts,codes),...(i.risen===true||i.state==='late'?{risen:true}:{}),...(STATES.includes(i.state)?{state:i.state,d20:num(i.d20),d60:num(i.d60),...(i.note?{note:both(i.note,300)}:{}),...(Number.isInteger(i.rs)&&i.rs>0&&i.rs<100?{rs:i.rs}:{})}:{}),last:num(i.last),lastDate:DATE.test(i.lastDate)?i.lastDate:''});}
  if(!items.length)continue;seen.add(id);const chain=(Array.isArray(t.chain)?t.chain:[]).slice(0,5).map(x=>({...both(x,160),...(LINKS.includes(x?.state)?{state:x.state}:{})})).filter(x=>x.ko),signs=both(t.signs,400),view=both(t.view,500),groups=Object.fromEntries(['up','down'].map(k=>[k,cleanGroup(t.groups?.[k])]).filter(x=>x[1])),doubt=both(t.doubt,400),when=both(t.when,120);themes.push({id,at:t.at,title,why,...(chain.length>1?{chain}:{}),...(doubt.ko?{doubt}:{}),...(when.ko?{when}:{}),...(signs.ko?{signs}:{}),...(view.ko?{view}:{}),...(STAGES.includes(t.stage)?{stage:t.stage,flow:text(t.flow,40)||id,since:Number.isFinite(Date.parse(t.since))?t.since:t.at,groups}:{}),sources:(Array.isArray(t.sources)?t.sources:[]).filter(s=>text(s?.name,40)&&typeof s.url==='string'&&s.url.length<=900&&/^https:\/\/[^\s"<>]+$/.test(s.url)).slice(0,4).map(s=>({name:text(s.name,40),url:s.url})),items});}
 return themes;
}
// the chart shapes of a news pick: the setup list when the stock is in it (checked more often), else what came with the pick
export function newsShapes(data,i,short=false){
 for(const x of Object.values(data?.[short?'shorts':'setups']||{})){const hit=x.items.find(s=>s.symbol===i.symbol);if(hit)return {list:hit.setups,close:hit.close,day:x.date};}
 return {list:i.charts||[],close:i.last??i.close,day:i.lastDate||i.date};
}
// ready: judged by the AI. Older lists carry no judgement, there a chart shape is enough
export const isReady=(data,item,short=false)=>item.state?item.state==='ready':newsShapes(data,item,short).list.length>0;
export const newsItems=(data,short=false)=>(data?.news?.[short?'risks':'themes']||[]).flatMap(theme=>theme.items.map(item=>({item,theme})));
// the same lists as values for the screener. null = the feed does not carry that list, so the answer is not known
export function signalValues(data){
 const strength=new Map([...Object.values(data?.setups||{}),...Object.values(data?.shorts||{})].flatMap(x=>x.items.filter(i=>i.rs).map(i=>[i.symbol,i.rs])));
 const codesOf=lists=>new Map(Object.values(lists||{}).flatMap(x=>x.items.map(i=>[i.symbol,i.setups.map(s=>s.code)]))),picks=short=>new Map(newsItems(data,short).map(({item})=>[item.symbol,item])),when=on=>on?v=>v:()=>null;
 const setups=codesOf(data?.setups),shorts=codesOf(data?.shorts),news=picks(false),risks=picks(true),S=when(data?.setups),N=when(data?.news),X=when(data?.shorts),R=when(data?.news?.risks);
 return {symbols:[...new Set([...setups.keys(),...news.keys(),...shorts.keys(),...risks.keys()])],of(symbol){const codes=setups.get(symbol)||[],i=news.get(symbol),down=shorts.get(symbol)||[],r=risks.get(symbol);return {sigRs:strength.get(symbol)??null,sigShort:X(down.length>0),sigShortCount:X(down.length),...Object.fromEntries(SHORTS.map(c=>['sigShort_'+c,X(down.includes(c))])),sigRisk:R(!!r),sigRiskFallen:R(r?.risen===true),sigRiskShort:R(!!r&&isReady(data,r,true)),sigSetup:S(codes.length>0),sigSetupCount:S(codes.length),...Object.fromEntries(SETUPS.map(c=>['sigSetup_'+c,S(codes.includes(c))])),sigNews:N(!!i),sigNewsRisen:N(i?.risen===true),sigNewsSetup:N(!!i&&isReady(data,i))};}};
}
function cleanList(list,status){
 const seen=new Set(),signals=[];
 for(const s of list.slice(0,200)){
  const id=text(s?.id,80),symbol=text(s?.symbol,20);if(!id||seen.has(id)||!/^[0-9A-Z.\-]{1,20}$/.test(symbol)||!CODES.includes(s.code)||!DATE.test(s.date)||num(s.close)===null)continue;seen.add(id);
  signals.push({id,symbol,name:text(s.name,60)||symbol,market:s.market==='KR'?'KR':'US',code:s.code,grade:/^[SABCD]$/.test(s.grade)?s.grade:'',score:num(s.score),date:s.date,close:s.close,invalidation:num(s.invalidation),note:{ko:text(s.note?.ko,400),en:text(s.note?.en,400)},last:num(s.last),lastDate:DATE.test(s.lastDate)?s.lastDate:'',status:status(s.status),brokenDate:DATE.test(s.brokenDate)?s.brokenDate:''});
 }
 signals.sort((a,b)=>b.date.localeCompare(a.date)||(b.score??0)-(a.score??0));
 return signals;
}
// provisional signals of a market that is (or was just) open; an old list whose closing check never came is not shown
const LIVE_MS=20*3600000;
export const liveGroups=(data,now=Date.now())=>['KR','US'].map(market=>({market,...data?.live?.[market]})).filter(x=>x.signals?.length&&now-Date.parse(x.at)<LIVE_MS);
// what counts as new for the dot and the alert. With setup lists: only the setups that began on the list's own day
export const allSignals=data=>data.setups?[...Object.values(data.setups),...Object.values(data.shorts||{})].flatMap(x=>x.items.flatMap(i=>i.setups.filter(s=>s.since===x.date).map(s=>({id:[i.symbol,s.code,s.since].join('|'),symbol:i.symbol,name:i.name,code:s.code,status:'active',live:x.live})))):[...liveGroups(data).flatMap(x=>x.signals.map(s=>({...s,live:true}))),...data.signals];
export const changeOf=s=>s.last===null||!s.close?null:(s.last/s.close-1)*100;
export async function loadFeed(){const r=await fetch(SIGNAL_URL,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);return cleanFeed(await r.json());}
