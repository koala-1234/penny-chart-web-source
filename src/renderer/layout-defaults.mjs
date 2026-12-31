import {readLinkSettings} from './link-settings.mjs';
const defaults={'1x1':['1d'],'1x2':['1h','1d'],'2x1':['1h','1d'],'1x3':['15m','1h','1d'],'3x1':['15m','1h','1d'],'2x3':['5m','15m','30m','1h','4h','1d'],'3x2':['5m','15m','30m','1h','4h','1d'],'2x2':['15m','1h','4h','1d'],'3x3':['1m','3m','5m','15m','30m','1h','4h','1d','1W']};
export function attachLayoutDefaults(grid,key){
 let previous=grid.layout().preset,changing=false;
 let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{}
 const memories=new Map(Object.entries(saved));
 const remember=()=>{if(!changing){memories.set(previous,grid.cells().map(c=>c.widget.interval()));localStorage.setItem(key,JSON.stringify(Object.fromEntries(memories)));}};
 const wired=new WeakSet();const bind=()=>{for(const c of grid.cells())if(!wired.has(c.widget)){wired.add(c.widget);c.widget.on('interval',remember);}};
 bind();remember();
 grid.on('layout',event=>{
  const next=grid.layout().preset;
  if(event?.reason==='workspace'){previous=next;bind();remember();return;}
  if(next===previous){bind();return;}
  const linkDefaults=readLinkSettings(),intervals=grid.linkOptions().symbol&&linkDefaults.enabled?grid.cells().map((_,i)=>linkDefaults.intervals[i%4]):memories.get(next)||defaults[next];previous=next;
  if(!intervals)return;
  changing=true;
  const links=grid.linkOptions();
  // Temporarily keep timeframe changes independent even with interval LINK enabled.
  grid.setLinks({interval:false});
  grid.cells().forEach((c,i)=>{if(intervals[i])c.widget.setInterval(intervals[i]);});
  grid.setLinks({interval:!!links.interval});
  changing=false;bind();remember();
 });
}
