const {t:L}=require('./main-locale.cjs');
const {EventEmitter}=require('events');
const PROVIDERS={
 meritz:{name:L("ui.31e3c8ac23f9"),url:'https://openapi.imeritz.com/',guideUrl:'https://github.com/meritz-securities/open-api-studio',markets:L("ui.34df162705a1"),stream:'WebSocket',note:L("ui.ceb9914d5be1")},
 daishin:{name:L("ui.2fa5cc10ab64"),url:'https://money2.daishin.com/E5/WTS/Customer/GuideTrading/DW_CybosPlus_Page.aspx?m=9508&p=8812&v=8632',markets:L("ui.34df162705a1"),stream:'Windows COM',note:L("ui.937ae97139fd")},
 kis:{name:L("ui.e0d5b0d362bd"),url:'https://apiportal.koreainvestment.com/',markets:L("ui.0541b0e384e2"),stream:'WebSocket',note:L("ui.fe05a43751e5")},
 kiwoom:{name:L("ui.44ede0465026"),url:'https://openapi.kiwoom.com/',markets:L("ui.0541b0e384e2"),stream:'WebSocket',note:L("ui.bb71d8069cd9")},
 ls:{name:L("ui.d7b8ca5b1613"),url:'https://openapi.ls-sec.co.kr/',markets:L("ui.34df162705a1"),stream:'WebSocket',note:L("ui.04a0b98f0f7f")},
 kb:{name:L("ui.8a491c34bbb3"),url:'https://openapi.kbsec.com/',markets:L("ui.34df162705a1"),stream:L("ui.94f02ab12dbd"),note:L("ui.4dea1a885cc2")}
};
const abs=v=>Math.abs(Number(String(v??'').replace(/,/g,'')));
function kstStamp(date,time='000000'){
 const d=String(date).replace(/-/g,''),t=String(time).padStart(6,'0');
 if(!/^\d{8}$/.test(d)||!/^\d{6}$/.test(t))throw Error(L("ui.3e117910d0ae"));
 const iso=`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}T${t.slice(0,2)}:${t.slice(2,4)}:${t.slice(4,6)}+09:00`;
 if(!Number.isFinite(Date.parse(iso)))throw Error(L("ui.9e95c177e860"));return iso;
}
function kstParts(ms=Date.now()){const iso=new Date(ms+9*3600000).toISOString();return {date:iso.slice(0,10).replace(/-/g,''),time:iso.slice(11,19).replace(/:/g,'')};}
function candle(stamp,open,high,low,close,volume,minute){
 // Common feed uses closing-minute labels; these broker charts use start labels.
 return {timestamp:new Date(Date.parse(stamp)+(minute?60000:0)).toISOString(),openPrice:String(abs(open)),highPrice:String(abs(high)),lowPrice:String(abs(low)),closePrice:String(abs(close)),volume:String(abs(volume)),currency:'KRW'};
}
function valid(c){return [c.openPrice,c.highPrice,c.lowPrice,c.closePrice,c.volume].every(v=>Number.isFinite(Number(v)))&&Number(c.closePrice)>0&&Number(c.highPrice)>=Math.max(Number(c.openPrice),Number(c.closePrice))&&Number(c.lowPrice)<=Math.min(Number(c.openPrice),Number(c.closePrice));}
function normalizeRows(provider,data,interval){
 const minute=interval==='1m';let rows;
 if(provider==='kis')rows=(data.output2||[]).map(r=>candle(kstStamp(r.stck_bsop_date,r.stck_cntg_hour||'000000'),r.stck_oprc,r.stck_hgpr,r.stck_lwpr,r.stck_prpr??r.stck_clpr,r.cntg_vol??r.acml_vol,minute));
 if(provider==='kiwoom')rows=(data[minute?'stk_min_pole_chart_qry':'stk_dt_pole_chart_qry']||[]).map(r=>{const t=String(r.cntr_tm||r.dt);return candle(kstStamp(t.slice(0,8),minute?t.slice(8,14):'000000'),r.open_pric,r.high_pric,r.low_pric,r.cur_prc,r.trde_qty,minute);});
 if(provider==='ls'){const tr=minute?'t8412':'t8410';rows=(data[tr+'OutBlock1']||[]).map(r=>candle(kstStamp(r.date,r.time||'000000'),r.open,r.high,r.low,r.close,r.jdiff_vol,minute));}
 if(provider==='kb'){
  const find=o=>{if(Array.isArray(o)&&o.some(r=>r&&r.dt&&r.cls_prc_p2!==undefined))return o;if(o&&typeof o==='object')for(const v of Object.values(o)){const a=find(v);if(a)return a;}return null;};
  rows=(find(data.dataBody)||[]).map(r=>candle(kstStamp(r.dt,minute?r.tm:'000000'),r.opn_prc_p2,r.hgh_prc_p2,r.lw_prc_p2,r.cls_prc_p2,r.vlm,minute));
 }
 if(!rows)throw Error(L("ui.76b8448bc52e"));
 return [...new Map(rows.filter(valid).map(c=>[c.timestamp,c])).values()].sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
}
function parseTrade(provider,message,now=Date.now()){
 if(provider==='kis'){
  if(typeof message!=='string'||!message.startsWith('0|'))return [];
  const fields=message.split('|');if(!['H0STCNT0','H0NXCNT0'].includes(fields[1]))return [];
  const values=fields.slice(3).join('|').split('^'),count=Number(fields[2])||1,width=47;
  if(values.length<count*width)return [];
  return Array.from({length:count},(_,i)=>{const v=values.slice(i*width,(i+1)*width);return {symbol:v[0],price:abs(v[2]),volume:abs(v[12]),timestamp:kstStamp(v[33]||kstParts(now).date,v[1])};});
 }
 let data;try{data=typeof message==='string'?JSON.parse(message):message;}catch{return [];}
 if(provider==='kiwoom')return (data?.trnm==='REAL'?data.data||[]:[]).filter(r=>r.type==='0B').map(r=>({symbol:String(r.item).replace(/_(AL|NX)$/,''),price:abs(r.values?.['10']),volume:abs(r.values?.['15']),timestamp:kstStamp(kstParts(now).date,r.values?.['20'])}));
 if(provider==='ls'&&['S3_','K3_'].includes(data?.header?.tr_cd)){const r=data.body||{};return [{symbol:r.shcode||String(data.header.tr_key||'').trim(),price:abs(r.price),volume:abs(r.cvolume),timestamp:kstStamp(kstParts(now).date,r.chetime)}];}
 return [];
}
class BrokerEngine extends EventEmitter{
 constructor({provider,profile,fetcher=fetch,WebSocket,saveToken=()=>{},clock=()=>Date.now()}){super();if(!PROVIDERS[provider])throw Error(L("ui.76b8448bc52e"));Object.assign(this,{provider,profile,fetcher,WebSocket,saveToken,clock});this.token=profile.token||null;this.tokenPending=null;this.queue=Promise.resolve();this.nextAt=0;this.cursors=new Map();this.ws=null;this.symbols=[];this.generation=0;this.retry=0;this.state='idle';this.lastError='';this.receivedTicks=0;this.pendingCandles=new Map();}
 get base(){return this.provider==='kis'?(this.profile.demo?'https://openapivts.koreainvestment.com:29443':'https://openapi.koreainvestment.com:9443'):this.provider==='kiwoom'?(this.profile.demo?'https://mockapi.kiwoom.com':'https://api.kiwoom.com'):this.provider==='ls'?'https://openapi.ls-sec.co.kr:8080':'https://developer.kbsec.com:32484';}
 async json(url,options={}){
  const res=await this.fetcher(url,{...options,signal:AbortSignal.timeout(15000)});let data;try{data=await res.json();}catch{throw Error(PROVIDERS[this.provider].name+L("ui.ff5bfc0d8847"));}
  const code=data.return_code??data.rt_cd??data.dataHeader?.resultCode??data.dataHeader?.code;
  if(!res.ok||(code!==undefined&&!['0','0000','00000','200',''].includes(String(code)))){
   // Never return response bodies that can contain credentials or access tokens.
   let message=String(data.return_msg||data.msg1||data.rsp_msg||data.dataHeader?.resultMessage||data.dataHeader?.message||L("ui.45fa907c5b98")).slice(0,240);
   for(const secret of [this.profile.appKey,this.profile.appSecret,this.token?.value])if(secret)message=message.split(secret).join(L("ui.a4d194fca9ed"));
   throw Object.assign(Error(PROVIDERS[this.provider].name+': '+message),{status:res.status});
  }
  if(this.provider==='ls'&&data.rsp_cd&&Number(data.rsp_cd)!==0&&Number(data.rsp_cd)!==1400)throw Error(L("ui.01b5cf1fd60b")+this.redact(data.rsp_msg||L("ui.88a60019ba27")));
  return {data,headers:res.headers};
 }
 async accessToken(){
  if(this.token?.value&&this.token.expiresAt>this.clock()+60000)return this.token.value;
  if(this.tokenPending)return this.tokenPending;
  if(!this.profile.appKey||!this.profile.appSecret)throw Error(PROVIDERS[this.provider].name+L("ui.14a80111f955"));
  this.tokenPending=(async()=>{
   const p=this.provider,body=p==='kis'?{grant_type:'client_credentials',appkey:this.profile.appKey,appsecret:this.profile.appSecret}:p==='kiwoom'?{grant_type:'client_credentials',appkey:this.profile.appKey,secretkey:this.profile.appSecret}:p==='ls'?new URLSearchParams({grant_type:'client_credentials',appkey:this.profile.appKey,appsecretkey:this.profile.appSecret,scope:'oob'}):{dataHeader:{ipAddr:'',macAddr:''},dataBody:{grantType:'client_credentials',appKey:this.profile.appKey,appSecret:this.profile.appSecret}};
   const {data}=await this.json(this.base+(p==='kis'?'/oauth2/tokenP':'/oauth2/token'),{method:'POST',headers:{'Content-Type':p==='ls'?'application/x-www-form-urlencoded':'application/json'},body:p==='ls'?body:JSON.stringify(body)});
   const d=p==='kb'?data.dataBody||data:data,value=d.access_token||d.accessToken||d.token;if(!value)throw Error(PROVIDERS[p].name+L("ui.460c034ab21b"));
   const expiresAt=d.expires_dt?Date.parse(kstStamp(d.expires_dt.slice(0,8),d.expires_dt.slice(8,14))):this.clock()+(Number(d.expires_in||d.expiresIn||3600)*1000);
   this.token={value,expiresAt};await this.saveToken(this.token);return value;
  })();try{return await this.tokenPending;}finally{this.tokenPending=null;}
 }
 async request(endpoint,{body,query,tr,continuation}={}){
  const token=await this.accessToken(),p=this.provider;
  const work=async()=>{
   const delay=this.nextAt-this.clock();if(delay>0)await new Promise(r=>setTimeout(r,delay));
   this.nextAt=this.clock()+(p==='ls'?1100:p==='kiwoom'?(this.profile.demo?1100:260):this.profile.demo?600:120);
   const headers={'Content-Type':'application/json',Authorization:'Bearer '+token};
   if(p==='kis')Object.assign(headers,{appkey:this.profile.appKey,appsecret:this.profile.appSecret,tr_id:tr,custtype:'P',tr_cont:continuation||''});
   if(p==='kiwoom')Object.assign(headers,{'api-id':tr,'cont-yn':continuation?'Y':'N','next-key':continuation||''});
   if(p==='ls')Object.assign(headers,{tr_cd:tr,tr_cont:continuation?'Y':'N',tr_cont_key:continuation||''});
   if(p==='kb')headers.appKey=this.profile.appKey;
   const url=new URL(this.base+endpoint);for(const [k,v]of Object.entries(query||{}))url.searchParams.set(k,String(v));
   return this.json(url.toString(),{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})});
  };
  const result=this.queue.catch(()=>{}).then(work);this.queue=result.then(()=>{},()=>{});return result;
 }
 candles(req){const key=JSON.stringify([req.symbol,req.interval,req.before,req.adjusted]);if(this.pendingCandles.has(key))return this.pendingCandles.get(key);const task=this.loadCandles(req).finally(()=>this.pendingCandles.delete(key));this.pendingCandles.set(key,task);return task;}
 async loadCandles(req){
  const symbol=String(req.symbol||'').toUpperCase();if(!/^\d[0-9A-Z]{5}$/.test(symbol))throw Error(PROVIDERS[this.provider].name+L("ui.35470376f78e"));
  if(!['1m','1d'].includes(req.interval)||req.before&&!Number.isFinite(Date.parse(req.before)))throw Error(L("ui.407e0e5f825c"));
  const minute=req.interval==='1m',before=req.before?Date.parse(req.before):Infinity,p=this.provider,anchor=Number.isFinite(before)?before-(minute?60000:0):this.clock(),at=kstParts(anchor);
  const cursorKey=[symbol,req.interval,req.adjusted!==false,req.before||'latest'].join('|'),continuation=this.cursors.get(cursorKey);let result;
  if(p==='kis'){
   if(minute&&this.profile.demo)throw Error(L("ui.0c1c5fa69b0f"));
   const endpoint=minute?'inquire-time-dailychartprice':'inquire-daily-itemchartprice',query={FID_COND_MRKT_DIV_CODE:this.profile.demo||this.profile.venue==='krx'?'J':'UN',FID_INPUT_ISCD:symbol};
   if(minute)Object.assign(query,{FID_INPUT_HOUR_1:at.time,FID_INPUT_DATE_1:at.date,FID_PW_DATA_INCU_YN:'Y',FID_FAKE_TICK_INCU_YN:'N'});
   else Object.assign(query,{FID_INPUT_DATE_1:kstParts(anchor-366*86400000).date,FID_INPUT_DATE_2:at.date,FID_PERIOD_DIV_CODE:'D',FID_ORG_ADJ_PRC:req.adjusted===false?'1':'0'});
   result=await this.request('/uapi/domestic-stock/v1/quotations/'+endpoint,{query,tr:minute?'FHKST03010230':'FHKST03010100'});
  }
  if(p==='kiwoom'){
   let next=continuation?.key,previous;
   for(let seek=0;seek<12;seek++){
    result=await this.request('/api/dostk/chart',{tr:minute?'ka10080':'ka10081',continuation:next,body:{stk_cd:symbol+(!this.profile.demo&&this.profile.venue!=='krx'?'_AL':''),...(minute?{tic_scope:'1'}:{}),base_dt:continuation?.baseDate||at.date,upd_stkpc_tp:req.adjusted===false?'0':'1'}});
    const rows=normalizeRows(p,result.data,req.interval);
    if(!Number.isFinite(before)||rows.some(c=>Date.parse(c.timestamp)<=before)||!rows.length)break;
    previous=next;next=result.headers.get('next-key');
    if(result.headers.get('cont-yn')!=='Y'||!next||next===previous)break;
   }
  }
  if(p==='ls'){
   const tr=minute?'t8412':'t8410',block={shcode:symbol,qrycnt:200,sdate:'',edate:at.date,cts_date:continuation?.date||'',comp_yn:'N',...(minute?{ncnt:1,stime:'',etime:at.time,cts_time:continuation?.time||''}: {gubun:'2',sujung:req.adjusted===false?'N':'Y'})};
   result=await this.request('/stock/chart',{tr,body:{[tr+'InBlock']:block}});
  }
  if(p==='kb')result=await this.request('/api/v1/ivs11560',{body:{dataHeader:{ipAddr:'',macAddr:''},dataBody:{info_ccd:req.adjusted===false?'1':'2',mkt_clsf:this.profile.kosdaq?.includes(symbol)?'1':'0',chrt_clsf:minute?'B':'D',minute_tck_indx:minute?'1':'',is_cd:symbol,inq_clsf:Number.isFinite(before)?'1':'2',strt_dy:Number.isFinite(before)?at.date:'',inq_cnt:'200'}}});
  const all=normalizeRows(p,result.data,req.interval),candles=all.filter(c=>Date.parse(c.timestamp)<=before);let nextBefore=candles.length?new Date(Date.parse(candles[0].timestamp)-1).toISOString():null;
  if(p==='kiwoom'){
   const key=result.headers.get('next-key');if(result.headers.get('cont-yn')!=='Y'||!key)nextBefore=null;
   if(nextBefore)this.cursors.set([symbol,req.interval,req.adjusted!==false,nextBefore].join('|'),{key,baseDate:continuation?.baseDate||at.date});
  }
  if(p==='ls'){
   const block=result.data[(minute?'t8412':'t8410')+'OutBlock']||{};if(!String(block.cts_date||'').trim())nextBefore=null;
   if(nextBefore)this.cursors.set([symbol,req.interval,req.adjusted!==false,nextBefore].join('|'),{date:block.cts_date,time:block.cts_time||''});
  }
  if(p==='kb'&&minute)nextBefore=null;
  if(Number.isFinite(before)&&all.length&&!candles.length)throw Error(L("ui.eb2c47ad9474"));
  while(this.cursors.size>512)this.cursors.delete(this.cursors.keys().next().value);
  return {candles,nextBefore,provider:p};
 }
 redact(error){let text=String(error?.message||error||'');for(const secret of [this.profile.appKey,this.profile.appSecret,this.token?.value,this.approval,this.profile.accountNumber])if(secret)text=text.split(secret).join(L("ui.a4d194fca9ed"));return text.slice(0,400);}
 stateEvent(state,error=''){error=this.redact(error);this.state=state;this.lastError=error;this.emit('stream',{type:'state',state,error,provider:this.provider});}
 stop(){this.generation++;clearTimeout(this.reconnectTimer);clearTimeout(this.connectTimeout);clearInterval(this.pollTimer);clearInterval(this.pingTimer);const ws=this.ws;this.ws=null;if(ws){ws.removeAllListeners();ws.on('error',()=>{});ws.close();}this.state='idle';}
 subscribe(symbols){const next=[...new Set(symbols)].filter(s=>/^\d[0-9A-Z]{5}$/.test(s)).sort().slice(0,10);if(JSON.stringify(next)===JSON.stringify(this.symbols)&&['connecting','connected','polling'].includes(this.state))return;this.stop();this.symbols=next;if(!next.length){this.stateEvent('idle');return;}void this.connect();}
 async connect(){
  const g=this.generation;this.stateEvent('connecting');
  try{
   const token=await this.accessToken();if(g!==this.generation)return;
   if(this.provider==='kb'){
    this.stateEvent('polling');let busy=false;const poll=async()=>{if(busy||g!==this.generation)return;busy=true;try{for(const symbol of this.symbols){if(g!==this.generation)break;await this.candles({symbol,interval:'1m',adjusted:true});}if(g===this.generation)this.emit('stream',{type:'resync',provider:'kb'});}catch(e){this.stateEvent('polling',e.message);}finally{busy=false;}};this.pollTimer=setInterval(poll,3000);void poll();return;
   }
   let approval;
   if(this.provider==='kis'){const {data}=await this.json(this.base+'/oauth2/Approval',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grant_type:'client_credentials',appkey:this.profile.appKey,secretkey:this.profile.appSecret})});approval=data.approval_key;this.approval=approval;if(!approval)throw Error(L("ui.10cbfd593af8"));}
   if(g!==this.generation)return;
   const url=this.provider==='kis'?`ws://ops.koreainvestment.com:${this.profile.demo?'31000':'21000'}`:this.provider==='kiwoom'?`wss://${this.profile.demo?'mockapi':'api'}.kiwoom.com:10000/api/dostk/websocket`:'wss://openapi.ls-sec.co.kr:9443/websocket';
   const ws=this.ws=new this.WebSocket(url);this.connectTimeout=setTimeout(()=>{if(this.ws===ws){this.lastError=L("ui.8775204fc0e0");ws.terminate();}},20000);
   const send=obj=>ws.readyState===1&&ws.send(JSON.stringify(obj));
   const subscriptions=()=>{
    if(this.provider==='kiwoom')send({trnm:'REG',grp_no:'1',refresh:'0',data:[{item:this.symbols.map(s=>s+(!this.profile.demo&&this.profile.venue!=='krx'?'_AL':'')),type:['0B','0w']}]});
    else for(const symbol of this.symbols){
     if(this.provider==='kis')for(const tr of ['H0STCNT0',...(!this.profile.demo&&this.profile.venue!=='krx'?['H0NXCNT0']:[])])send({header:{approval_key:approval,custtype:'P',tr_type:'1','content-type':'utf-8'},body:{input:{tr_id:tr,tr_key:symbol}}});
     else for(const tr of [this.profile.kosdaq?.includes(symbol)?'K3_':'S3_',this.profile.kosdaq?.includes(symbol)?'KH_':'PH_'])send({header:{token,tr_type:'3'},body:{tr_cd:tr,tr_key:symbol}});
    }
   };
   ws.on('open',()=>{if(g!==this.generation)return;clearTimeout(this.connectTimeout);this.retry=0;if(this.provider==='kiwoom')send({trnm:'LOGIN',token});else{subscriptions();this.stateEvent('connected');}this.pingTimer=setInterval(()=>{if(ws.readyState===1&&this.provider==='ls')ws.ping();},30000);});
   ws.on('message',bytes=>{
    if(g!==this.generation)return;const text=bytes.toString();
    try{
     if(text.startsWith('{')){const data=JSON.parse(text);if(data.trnm==='PING')send(data);if(data.header?.tr_id==='PINGPONG')ws.pong(text);if(data.trnm==='LOGIN'){if(Number(data.return_code)!==0)throw Error(L("ui.b731352ca5cc"));subscriptions();this.stateEvent('connected');}if(data.return_code&&Number(data.return_code)!==0)throw Error(String(data.return_msg||L("ui.4ffe0720de5d")));if(data.body?.rt_cd==='1'||data.header?.rsp_cd&&Number(data.header.rsp_cd)!==0)throw Error(String(data.body?.msg1||data.header.rsp_msg||L("ui.4ffe0720de5d")));}
     for(const flow of require('./broker-flow.cjs').parseProgram(this.provider,text,this.clock()))if(this.symbols.includes(flow.symbol))this.emit('stream',{type:'flow',provider:this.provider,data:flow});
     for(const tick of parseTrade(this.provider,text,this.clock()))if(Number.isFinite(tick.price)&&tick.price>0&&this.symbols.includes(tick.symbol)){this.receivedTicks++;this.emit('stream',{type:'message',provider:this.provider,topic:'trade:KR:'+tick.symbol,data:tick});}
    }catch(e){this.stateEvent('error',e.message);}
   });
   ws.on('error',()=>{if(g===this.generation)this.lastError=L("ui.6757cb48a5ae");});
   ws.on('close',()=>{if(g!==this.generation)return;clearInterval(this.pingTimer);clearTimeout(this.connectTimeout);this.ws=null;this.stateEvent('disconnected',this.lastError);this.reconnectTimer=setTimeout(()=>void this.connect(),Math.min(30000,1500*2**Math.min(this.retry++,4)));});
  }catch(e){if(g!==this.generation)return;this.stateEvent('error',e.message);this.reconnectTimer=setTimeout(()=>void this.connect(),Math.min(30000,1500*2**Math.min(this.retry++,4)));}
 }
}
module.exports={BrokerEngine,PROVIDERS,normalizeRows,parseTrade,kstStamp,kstParts};
