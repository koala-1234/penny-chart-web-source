// Logical CSS pixels: keep the controls readable at every resize boundary.
const SIZES={campus:{width:340,height:340},screenResults:{width:230,height:260},company:{width:300,height:320},script:{width:520,height:420},backtest:{width:600,height:420},ai:{width:340,height:360},watch:{width:280,height:260},order:{width:360,height:360},account:{width:340,height:300},flow:{width:340,height:300},macro:{width:220,height:260},social:{width:280,height:320},coinflow:{width:240,height:280}}; // 3.2.10: the 지표 cards reflow down to one or two columns
export function panelMinimum(key){return SIZES[key]||(key?.startsWith('chart:')?{width:320,height:240}:{width:320,height:280});}
export function groupMinimum(node){
 if(node.tabs)return node.tabs.reduce((size,key)=>{const p=panelMinimum(key);return {width:Math.max(size.width,p.width),height:Math.max(size.height,p.height)};},{width:200,height:240});
 const a=groupMinimum(node.a),b=groupMinimum(node.b);
 return node.axis==='x'?{width:a.width+b.width+6,height:Math.max(a.height,b.height)}:{width:Math.max(a.width,b.width),height:a.height+b.height+6};
}
