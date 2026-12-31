// Paint inside the price pane, before candles. DOM elements are editing handles only.
export class ChartImageLayer{
 constructor(widget,rows,image,coordinates){this.widget=widget;this.rows=rows;this.image=image;this.coordinates=coordinates;this.host=null;}
 zOrder(){return 'bottom';}attached(host){this.host=host;}detached(){this.host=null;}autoscaleInfo(){return null;}hitTest(){return null;}
 update(){this.host?.requestUpdate?.();}
 draw(ctx,target){const dpr=target.dpr||1,W=target.plotWidth*dpr,H=target.plotHeight*dpr;if(!(W>0&&H>0))return;ctx.save();try{ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();for(const row of this.rows()){
  const img=this.image(row.id);if(!img?.complete||!img.naturalWidth)continue;const p=this.coordinates(this.widget,row);if(![p.x1,p.y1,p.x2,p.y2].every(Number.isFinite))continue;
  const width=Math.abs(p.x2-p.x1),height=Math.abs(p.y2-p.y1);if(!width||!height)continue;ctx.globalAlpha=Math.min(1,Math.max(0,row.op??1));ctx.drawImage(img,Math.min(p.x1,p.x2)*dpr,Math.min(p.y1,p.y2)*dpr,width*dpr,height*dpr);
 }}finally{ctx.restore();}}
}
