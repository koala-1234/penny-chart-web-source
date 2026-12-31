// The execution triangle belongs to the chart's price/time coordinates.
export class BacktestMarkers {
 constructor(markers,visible=true){this.visible=visible;this.markers=markers;this.positions=[];}
 attached(host){this.host=host;}
 detached(){this.host=null;this.positions=[];}
 zOrder(){return 'top';}
 autoscaleInfo(){return null;}
 draw(ctx,c){const d=c.dpr||1;this.positions=[];if(!this.visible)return;ctx.save();ctx.beginPath();ctx.rect(0,0,c.plotWidth*d,c.plotHeight*d);ctx.clip();for(const m of this.markers){const i=c.dataLayer.timeToIndex(m.time);if(i==null)continue;const x=c.timeScale.indexToX(i),y=c.priceScale.priceToY(m.price);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>c.plotWidth||y<0||y>c.plotHeight)continue;const direction=m.buy?1:-1;ctx.fillStyle=m.buy?'#36c9a5':'#ff747c';ctx.strokeStyle='#141414';ctx.lineWidth=d;ctx.beginPath();ctx.moveTo(x*d,y*d);ctx.lineTo((x-6)*d,(y+direction*11)*d);ctx.lineTo((x+6)*d,(y+direction*11)*d);ctx.closePath();ctx.fill();ctx.stroke();this.positions.push({...m,x,y});}ctx.restore();}
}
