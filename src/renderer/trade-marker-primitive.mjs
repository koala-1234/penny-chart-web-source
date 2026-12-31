const seconds=t=>typeof t==='number'?(t>1e12?t/1000:t):Date.parse(t)/1000;
// This primitive is painted in the candle's own frame. No DOM positions, mouse
// coordinates, CSS transitions or polling participate in its placement.
export class TradeMarkerPrimitive {
 constructor({groups,prefix,style=()=> 'price-arrows'}){this.groups=groups;this.prefix=prefix;this.style=style;this.host=null;this.positions=[];}
 attached(host){this.host=host;}
 detached(){this.host=null;this.positions=[];}
 zOrder(){return 'top';}
 autoscaleInfo(){return null;}
 refresh(){this.positions=[];this.host?.requestUpdate();}
 layout(context){const out=[];for(const g of this.groups(context)){
  const index=context.dataLayer.timeToIndex(seconds(g.time));if(index==null)continue;
  const x=context.timeScale.indexToX(index),buy=g.side==='BUY',style=this.style();
  const bar=g.bar;
  const anchor=style==='arrows'&&bar?(buy?bar.low:bar.high):g.price;
  const y=context.priceScale.priceToY(anchor)+(style==='arrows'?(buy?8:-8):0);
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>context.plotWidth||y<0||y>context.plotHeight)continue;
  const centered=style!=='arrows'&&style!=='price-arrows',   // arrows run from the price away from it: the hit box follows the drawn shaft
 width=style==='letters'?30:style==='small'?20:style==='line'?22:8,height=style==='letters'?24:style==='small'?16:style==='line'?8:13,top=centered?y-height/2:buy?y:y-height,left=x-width/2;
  // The small arrow's tip is the exact execution point. Its shaft stays on the
  // same candle; no label, box, count or viewport-edge pinning is drawn.
  out.push({id:this.prefix+g.key,ids:g.records.map(r=>r.id),time:g.time,price:g.price,side:g.side,x,y,left,top,width,height,buy,style,paper:!!g.paper});
 }return out;}
 draw(ctx,context){const dpr=context.dpr||1;ctx.save();
  ctx.beginPath();ctx.rect(0,0,context.plotWidth*dpr,context.plotHeight*dpr);ctx.clip();
  const positions=this.layout(context);this.positions=positions;
  for(const p of positions){const color=p.paper?(p.buy?'#a3e635':'#d946ef'):p.style!=='arrows'?(p.buy?'#2f8cff':'#ff9800'):(p.buy?'#ff7583':'#65a5ff'),x=p.x*dpr,y=p.y*dpr,direction=p.buy?1:-1;
   // 4.0.14 (user): paper fills must not look like real ones: lime (buy) / magenta (sell), apart from the candle colours too, dashed lines and a hollow arrow head
   const dash=p.paper?[3*dpr,2.5*dpr]:[];ctx.setLineDash?.([]);
   if(p.style==='line'){   // just the filled price: one short horizontal line
    const reach=11*dpr;ctx.lineCap='round';ctx.strokeStyle='rgba(0,0,0,.65)';ctx.lineWidth=4*dpr;ctx.beginPath();ctx.moveTo(x-reach,y);ctx.lineTo(x+reach,y);ctx.stroke();ctx.setLineDash?.(dash);ctx.strokeStyle=color;ctx.lineWidth=2*dpr;ctx.beginPath();ctx.moveTo(x-reach,y);ctx.lineTo(x+reach,y);ctx.stroke();ctx.setLineDash?.([]);continue;
   }
   if(p.style==='letters'||p.style==='small'){
    const sm=p.style==='small',label=p.buy?'B':'S';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`800 ${(sm?11:18)*dpr}px system-ui, sans-serif`;ctx.lineJoin='round';
    const reach=Math.max((sm?8:13)*dpr,ctx.measureText(label).width/2+(sm?3:5)*dpr);
    const line=(w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x-reach,y);ctx.lineTo(x+reach,y);ctx.stroke();};
    line(4*dpr,'rgba(0,0,0,.65)');ctx.strokeStyle='rgba(0,0,0,.75)';ctx.lineWidth=3.5*dpr;ctx.strokeText(label,x,y);ctx.fillStyle=color;ctx.fillText(label,x,y);ctx.setLineDash?.(dash);line(2*dpr,color);ctx.setLineDash?.([]);continue;
   }
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3.5*dpr,y+direction*6*dpr);ctx.lineTo(x+3.5*dpr,y+direction*6*dpr);ctx.closePath();if(p.paper){ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=1.4*dpr;ctx.stroke();}else{ctx.fillStyle=color;ctx.fill();}
   ctx.setLineDash?.(p.paper?[2.5*dpr,2*dpr]:[]);ctx.strokeStyle=color;ctx.lineWidth=1.5*dpr;ctx.beginPath();ctx.moveTo(x,y+direction*6*dpr);ctx.lineTo(x,y+direction*13*dpr);ctx.stroke();ctx.setLineDash?.([]);
  }ctx.restore();
 }
 hitTest(x,y,context){if(x<0||y<0||x>context.plotWidth||y>context.plotHeight)return null;for(const p of this.layout(context).reverse()){
  const arrow=x>=p.left-2&&x<=p.left+p.width+2&&y>=p.top-2&&y<=p.top+p.height+2;
  const anchor=Math.hypot(x-p.x,y-p.y)<=6;
  if(arrow||anchor)return {externalId:p.id,zOrder:'top',distance:0,cursor:'pointer'};
 }return null;}
 recordIds(id){if(typeof id!=='string'||!id.startsWith(this.prefix))return null;return this.positions.find(p=>p.id===id)?.ids||null;}
}
