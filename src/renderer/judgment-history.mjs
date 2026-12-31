// Session history stores calculation snapshots, never references to live charts.
export function createJudgmentHistory(limit=30){
 if(!Number.isInteger(limit)||limit<1)throw Error('Invalid judgment history limit');
 let entries=[],index=-1;
 const current=()=>index<0?null:structuredClone(entries[index]);
 return {
  push(snapshot){if(!snapshot?.data?.symbol||!snapshot?.result)throw Error('Incomplete judgment snapshot');const copy=structuredClone(snapshot);entries=entries.slice(0,index+1);entries.push(copy);if(entries.length>limit)entries.shift();index=entries.length-1;return current();},
  move(delta){if(![-1,1].includes(delta))throw Error('History moves one entry at a time');const next=index+delta;if(next<0||next>=entries.length)return null;index=next;return current();},
  current,get index(){return index;},get length(){return entries.length;},get canBack(){return index>0;},get canForward(){return index>=0&&index<entries.length-1;}
 };
}
