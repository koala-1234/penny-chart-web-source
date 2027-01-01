// 4.2.0: how one PC's copy and the account's copy become one. Pure functions (no page, no network).
// Every kind (bookmarks, memos, drawings ...) is a flat map key -> value. `base` is the map both sides last agreed on:
//   only one side changed a key  -> that side's value (a key that is gone counts as a change)
//   both changed it differently  -> a conflict: nothing is overwritten until the user picks one
//   a key starting with "_" (orders, folded lists) never asks: this PC's change wins, on the first sync the account's
export const canon=v=>Array.isArray(v)?'['+v.map(canon).join()+']':v&&typeof v==='object'?'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join()+'}':JSON.stringify(v)??'';
// memos compare by their text only: the same text typed at another time is no difference
const sig=(kind,v)=>v===undefined?'':kind==='memos'?canon(v?.text):canon(v);
export const same=(kind,a,b)=>sig(kind,a)===sig(kind,b);
export function sameMap(kind,a,b){const x=a||{},y=b||{},k=Object.keys(x);return k.length===Object.keys(y).length&&k.every(i=>Object.hasOwn(y,i)&&same(kind,x[i],y[i]));}
const own=(m,k)=>m&&Object.hasOwn(m,k)?m[k]:undefined;
// -> {local, remote, base, conflicts:[{key, mine, theirs}]}: the maps to keep here, to send, and to remember
export function merge(kind,base,local,remote){
 const first=!base,out={local:{},remote:{},base:{},conflicts:[]};
 const put=(m,k,v)=>{if(v!==undefined)m[k]=v;};
 for(const k of new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})])){
  const b=own(base,k),l=own(local,k),r=own(remote,k);let v;
  if(same(kind,l,r))v=r;
  else if(same(kind,l,b))v=r;
  else if(same(kind,r,b))v=l;
  else if(k.startsWith('_'))v=first&&r!==undefined?r:l??r;
  else{out.conflicts.push({key:k,mine:l,theirs:r});put(out.local,k,l);put(out.remote,k,r);put(out.base,k,b);continue;}
  put(out.local,k,v);put(out.remote,k,v);put(out.base,k,v);
 }
 return out;
}
// The user's answer: the side that was not picked becomes the common past, so the next merge takes the picked one.
export function settle(base,conflict,pick){const next={...(base||{})},v=pick==='mine'?conflict.theirs:conflict.mine;if(v===undefined)delete next[conflict.key];else next[conflict.key]=v;return next;}

// ---------- kinds <-> what the app stores ----------
const text=(v,n)=>String(v??'').slice(0,n);
export const watchMap=w=>{
 const e={},order=[];
 for(const i of w.items||[]){if(!i?.symbol)continue;const k='i|'+(i.market||'')+'|'+i.symbol+'|'+(i.color||'');if(e[k])continue;e[k]=i;order.push(k);}
 for(const [k,v] of Object.entries(w.names||{}))e['n|'+k]=v;
 e._order=order;if(w.groupOrder)e._groups=w.groupOrder;if(w.removedGroups)e._removed=w.removedGroups;return e;
};
export function mapWatch(e,cur){
 const items=Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('i|'))),order=[...new Set([...(e._order||[]).filter(k=>items[k]),...Object.keys(items)])].slice(0,500);
 const list=order.map(k=>items[k]),used=new Set(list.map(i=>i.color));
 return {...cur,items:list,names:Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('n|')).map(([k,v])=>[k.slice(2),text(v,40)])),...(e._groups?{groupOrder:e._groups}:{}),...(e._removed?{removedGroups:e._removed.filter(g=>!used.has(g))}:{})};
}
export const tagMap=(tags,catalog,order)=>{const e={};for(const [s,l] of Object.entries(tags||{}))if(Array.isArray(l))for(const t of l)e[s+'|'+t]=1;for(const t of catalog||[])e['#'+t]=1;if(order?.length)e._order=order;return e;};
export function mapTags(e){
 const tags={},catalog=[];
 for(const k of Object.keys(e)){if(k==='_order')continue;if(k[0]==='#'){catalog.push(k.slice(1));continue;}const at=k.indexOf('|');if(at>0)(tags[k.slice(0,at)]||=[]).push(k.slice(at+1));}
 return {tags,catalog,order:e._order||[]};
}
export const listMap=(list,keyOf)=>{const e={},order=[];for(const v of list||[]){const k=String(keyOf(v)??'');if(!k||k[0]==='_'||e[k])continue;e[k]=v;order.push(k);}if(order.length)e._order=order;return e;};
export const mapList=e=>{const {_order:order=[],...rest}=e;return [...new Set([...order.filter(k=>Object.hasOwn(rest,k)),...Object.keys(rest)])].map(k=>rest[k]);};
// a chart template or a saved layout without the indicators `ok` refuses (built-ins that must stay on this PC)
export function onlyIndicators(v,ok){return Array.isArray(v)?v.map(x=>onlyIndicators(x,ok)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='indicators'&&Array.isArray(x)?x.filter(i=>!i?.indicatorId||ok(i.indicatorId)).map(i=>onlyIndicators(i,ok)):onlyIndicators(x,ok)])):v;}

// ---------- drawings and alerts: they belong to a symbol, whichever chart shows it ----------
// "d1" is the first drawing of every chart on every PC, so the time it was made is part of its name
export const drawingKey=d=>{const m=/^s(\d+)-(.+)$/.exec(d.id);return m?m[1]+'-'+m[2]:(d.createdAt||0)+'-'+d.id;};
export const drawingValue=d=>{const {id,createdAt,...rest}=d;return JSON.parse(JSON.stringify(rest));};
export const alertKey=(a,keyOfDrawing)=>{const s=a.source.kind==='drawing'?{...a.source,drawingId:keyOfDrawing(a.source.drawingId)}:a.source;return a.scope.interval+'|'+a.condition+'|'+canon(s);};
export const alertValue=(a,keyOfDrawing)=>{const {id,lastClosedTime,lastTouchedTime,lastTriggeredTime,state,scope,...rest}=JSON.parse(JSON.stringify(a));if(rest.source.kind==='drawing')rest.source.drawingId=keyOfDrawing(a.source.drawingId);return {...rest,interval:scope.interval};};

// want: {key: value} of ONE symbol (what should exist). seen: what this chart held when last looked at, {key: [its signature, the
// signature of the wanted value then]}, or null when it has just opened the symbol. have: {key: value} on the chart now.
// elsewhere(key): another chart or a saved tab holds it. gone: keys deleted on any PC.
// -> {want, gone, add:[key], drop:[key], set:[key]}: the new truth, and what to do to this chart
export function reconcile(kind,want,gone,seen,have,elsewhere){
 const next={...want},dead=new Set(gone),add=[],drop=[],set=[],edited=new Set();
 if(seen){ // since the last look: what the user did here
  for(const k of Object.keys(seen))if(!Object.hasOwn(have,k)&&Object.hasOwn(next,k)&&!elsewhere(k)){delete next[k];dead.add(k);}
  for(const [k,v] of Object.entries(have))if(!Object.hasOwn(seen,k)||sig(kind,v)!==seen[k][0]){next[k]=v;dead.delete(k);edited.add(k);}
 }else for(const [k,v] of Object.entries(have))if(!Object.hasOwn(next,k)&&!dead.has(k))next[k]=v;
 for(const [k,v] of Object.entries(have)){
  if(!Object.hasOwn(next,k))drop.push(k);
  else if(!edited.has(k)&&!same(kind,v,next[k])&&seen?.[k]?.[1]!==sig(kind,next[k]))set.push(k);
 }
 for(const k of Object.keys(next))if(!Object.hasOwn(have,k)&&!elsewhere(k))add.push(k);
 return {want:next,gone:[...dead].slice(-500),add,drop,set};
}
export const look=(kind,have,want)=>Object.fromEntries(Object.entries(have).map(([k,v])=>[k,[sig(kind,v),sig(kind,want[k])]]));
// The app may keep a value in its own form (a translated group name, a list cut at its limit). What was written and how it reads
// back are remembered, so that difference is never taken for an edit: true() turns the app's form back into the written one.
export function echoOf(kind,written,back){const e={};for(const [k,v] of Object.entries(written))if(!same(kind,v,own(back,k)))e[k]=[sig(kind,own(back,k)),v];return e;}
export function trueMap(kind,read,echo){const out={...read};for(const [k,[s,v]] of Object.entries(echo||{}))if(sig(kind,own(read,k))===s)out[k]=v;return out;}
// A device may leave out what it does not have (a toolbar button of the PC app, on the web). `written` is what it was given, `back` what
// it kept, `now` what the user has made of that: the parts it left out are put back in their place, so they are not lost elsewhere.
const idOf=x=>x&&typeof x==='object'?x.uid??x.id??canon(x):x;
export function keepLost(written,back,now){
 if(canon(back)===canon(now))return written;
 if(Array.isArray(written)&&Array.isArray(back)&&Array.isArray(now)){
  const kept=new Map(back.map(x=>[idOf(x),x])),full=new Map(written.map(x=>[idOf(x),x])),here=new Set(now.map(idOf)),out=now.map(x=>{const k=idOf(x);return kept.has(k)&&full.has(k)?keepLost(full.get(k),kept.get(k),x):x;});
  written.forEach((x,i)=>{const k=idOf(x);if(kept.has(k)||here.has(k))return;let at=0;for(let j=i-1;j>=0;j--){const p=out.findIndex(y=>idOf(y)===idOf(written[j]));if(p>=0){at=p+1;break;}}out.splice(at,0,x);});
  return out;
 }
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
 if(plain(written)&&plain(back)&&plain(now)){
  const out={};for(const [k,x] of Object.entries(now))out[k]=Object.hasOwn(written,k)&&Object.hasOwn(back,k)?keepLost(written[k],back[k],x):x;
  for(const [k,x] of Object.entries(written))if(!Object.hasOwn(back,k)&&!Object.hasOwn(out,k))out[k]=x;
  return out;
 }
 return now;
}
// trueMap for settings: an edit made on top of the device's own form keeps what that form had left out (the form is JSON, see canon)
export function fullMap(kind,read,echo){const out=trueMap(kind,read,echo);for(const [k,[s,v]] of Object.entries(echo||{}))if(s&&Object.hasOwn(read,k)&&sig(kind,read[k])!==s)out[k]=keepLost(v,JSON.parse(s),read[k]);return out;}
// puts back the indicators that `ok` refused (they were taken out before sending): matched by place in the layout
export function keepRefused(next,old,ok){
 if(Array.isArray(next))return next.map((x,i)=>keepRefused(x,Array.isArray(old)?old[i]:undefined,ok));
 if(!next||typeof next!=='object')return next;
 const o=old&&typeof old==='object'?old:{};
 return Object.fromEntries(Object.entries(next).map(([k,x])=>[k,k==='indicators'&&Array.isArray(x)?[...x,...(Array.isArray(o[k])?o[k].filter(i=>i?.indicatorId&&!ok(i.indicatorId)):[])]:keepRefused(x,o[k],ok)]));
}
export const without=(v,names)=>Array.isArray(v)?v.map(x=>without(x,names)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k])=>!names.has(k)).map(([k,x])=>[k,without(x,names)])):v;
