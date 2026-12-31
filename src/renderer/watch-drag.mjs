// A bookmark is identified by symbol + group; the same symbol may be in several groups.
const same=(a,b)=>a?.symbol===b?.symbol&&a?.color===b?.color;
export function moveBookmark(items,source,color){
 const at=items.findIndex(i=>same(i,source));
 if(!color||color==='all'||(at>=0&&items[at].color===color))return items;
 if(at<0&&!source.tagOnly)return items;
 const next=items.slice(),item=at<0?{...source}:next.splice(at,1)[0];
 if(!next.some(i=>i.symbol===source.symbol&&i.color===color)){
  const moved={...item,color};delete moved.tagOnly;
  let last=-1;next.forEach((i,n)=>{if(i.color===color)last=n;});
  next.splice(last<0?next.length:last+1,0,moved);
 }
 return next;
}
export function reorderBookmarks(items,source,target,{after=false,all=false}={}){
 if(source.tagOnly||target.tagOnly||same(source,target)||(all&&source.symbol===target.symbol))return items;
 const from=items.findIndex(i=>same(i,source)),to=items.findIndex(i=>same(i,target));
 if(from<0||to<0||(!all&&source.color!==target.color))return items;
 const moving=all?items.filter(i=>i.symbol===source.symbol):[items[from]];
 const next=items.filter(i=>!moving.includes(i));
 const targetIndices=next.map((i,n)=>(all?i.symbol===target.symbol:same(i,target))?n:-1).filter(n=>n>=0);
 const index=after?targetIndices.at(-1)+1:targetIndices[0];
 next.splice(index,0,...moving);return next;
}
