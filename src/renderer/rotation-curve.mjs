// Rendering only. All sampled coordinates stay unchanged; controls cannot overshoot either adjacent point.
export function rotationCurve(points,smoothing=.55){
 if(!points.length)return '';const t=Math.max(0,Math.min(1,Number(smoothing)||0))/6,xy=p=>p.x+','+p.y;let d='M'+xy(points[0]);
 for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];if(!t){d+=' L'+xy(b);continue;}const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+2)],clamp=(v,l,r)=>Math.max(Math.min(l,r),Math.min(Math.max(l,r),v)),c={x:clamp(a.x+(b.x-prev.x)*t,a.x,b.x),y:clamp(a.y+(b.y-prev.y)*t,a.y,b.y)},e={x:clamp(b.x-(next.x-a.x)*t,a.x,b.x),y:clamp(b.y-(next.y-a.y)*t,a.y,b.y)};d+=' C'+xy(c)+' '+xy(e)+' '+xy(b);}
 return d;
}
