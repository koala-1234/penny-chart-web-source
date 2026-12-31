import {language} from './i18n.mjs';
// 이동평균 묶음: up to ten moving averages in one indicator (one legend row, one settings window).
// Each line has its own on/off, type (SMA / EMA / WMA / SMMA), length and color; turning a line on is how one is "added".
// The defaults are the lines most often used on daily charts: EMA 10 · 20, SMA 50 · 150 · 200 on, the rest ready to switch on.
import {registerIndicator} from './vendor/openalgo-charts.mjs';
export const MA_BUNDLE_ID='ma-bundle',MA_SLOTS=10;
const ko=()=>language!=='en';
export const MA_DEFAULTS=[
 ['EMA',10,'#5fb3f9',true],['EMA',20,'#43c59e',true],['SMA',50,'#f0a35e',true],['SMA',150,'#c58af0',true],['SMA',200,'#e05d75',true],
 ['SMA',5,'#e8e8e8',false],['SMA',60,'#f2d16b',false],['SMA',100,'#8fd16b',false],['SMA',120,'#6bc5d1',false],['SMA',240,'#a0a0a0',false]];
const TYPES=['SMA','EMA','WMA','SMMA'];
function average(close,type,len){
 const n=close.length,out=new Array(n).fill(null);if(!(len>=1))return out;
 if(type==='SMA'){let sum=0;for(let i=0;i<n;i++){sum+=close[i];if(i>=len)sum-=close[i-len];if(i>=len-1)out[i]=sum/len;}return out;}
 if(type==='WMA'){const d=len*(len+1)/2;for(let i=len-1;i<n;i++){let s=0;for(let k=0;k<len;k++)s+=close[i-k]*(len-k);out[i]=s/d;}return out;}
 // EMA and SMMA (RMA) start from the simple average of the first `len` bars
 const a=type==='EMA'?2/(len+1):1/len;let prev=null,sum=0;
 for(let i=0;i<n;i++){if(i<len){sum+=close[i];if(i===len-1){prev=sum/len;out[i]=prev;}continue;}prev=prev+a*(close[i]-prev);out[i]=prev;}
 return out;
}
const inputs=[],plots=[];
for(let k=1;k<=MA_SLOTS;k++){
 const [type,length,color,on]=MA_DEFAULTS[k-1],group=(ko()?'선 ':'Line ')+k;
 inputs.push({key:'show'+k,type:'boolean',label:ko()?'표시':'Show',default:on,group},
  {key:'type'+k,type:'select',label:ko()?'종류':'Type',default:type,options:TYPES.map(v=>({label:v,value:v})),group},
  {key:'length'+k,type:'number',label:ko()?'기간':'Length',default:length,min:1,max:1000,step:1,group},
  {key:'color'+k,type:'color',label:ko()?'색':'Color',default:color,group});
 plots.push({key:'ma'+k,type:'line',title:'MA '+k,colorKey:'color'+k,style:{lineWidth:1.5}});
}
registerIndicator({
 id:MA_BUNDLE_ID,name:ko()?'이동평균 묶음':'Moving averages',category:'Trend',placement:'onchart',inputs,plots,
 calc:(bars,settings)=>{
  const n=bars?.length||0,close=(bars||[]).map(b=>b.close),out={};
  for(let k=1;k<=MA_SLOTS;k++){const d=MA_DEFAULTS[k-1],on=settings?.['show'+k]??d[3];
   out['ma'+k]=on?average(close,TYPES.includes(settings?.['type'+k])?settings['type'+k]:d[0],Math.round(Number(settings?.['length'+k]??d[1]))):new Array(n).fill(null);}
  return out;
 }
});
