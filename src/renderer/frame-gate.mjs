// Only visual frames use this scheduler. Data feeds, timers and alert evaluation
// retain their own clocks. Chart RenderLoop coalesces its invalidations while held.
export function createFrameGate({schedule,cancel,onError=e=>{throw e;}}){
 const pending=new Map(),listeners=new Set();let sleeping=false,nextId=0,executed=0,held=0;
 function arm(id,entry){
  entry.native=schedule(time=>{
   entry.native=null;if(!pending.has(id))return;
   if(sleeping){held++;return;}
   pending.delete(id);executed++;entry.callback(time);
  });
 }
 const raf={schedule(callback){const id=++nextId,entry={callback,native:null};pending.set(id,entry);if(sleeping)held++;else arm(id,entry);return id;},cancel(id){const entry=pending.get(id);if(!entry)return;if(entry.native!==null)cancel(entry.native);pending.delete(id);}};
 function setSleeping(value){
  value=!!value;if(value===sleeping)return;sleeping=value;
  if(sleeping)for(const entry of pending.values())if(entry.native!==null){cancel(entry.native);entry.native=null;held++;}
  for(const listener of listeners)try{listener(sleeping);}catch(e){onError(e);}
  if(!sleeping)for(const [id,entry] of pending)if(entry.native===null)arm(id,entry);
 }
 return {raf,setSleeping,get sleeping(){return sleeping;},onChange(fn){listeners.add(fn);return()=>listeners.delete(fn);},diagnostics:()=>({sleeping,executed,held,pending:pending.size})};
}
