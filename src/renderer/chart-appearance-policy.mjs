// Retire the app's generated light palette while preserving user candle colors.
const DARK={background:'#0e0e0e',grid:'#191919',axisText:'#8f8f8f',axisLine:'#242424',paneSeparator:'#1f1f1f',crosshair:'#6a6a6a',lineColor:'#4f8ad6',areaTopColor:'rgba(79,138,214,0.36)',areaBottomColor:'rgba(79,138,214,0.00)',lastPriceText:'#0e0e0e'};
// 3.2.103: warmer ivory (#faf6ea) so the chart reads as the same paper as the light UI (#f8f4ea · #fdfaf3); 3.2.100 used #f9f5f0
export const IVORY={background:'#faf6ea',grid:'#f0eadc',axisText:'#77705f',axisLine:'#dcd3bf',paneSeparator:'#e2d9c3',crosshair:'#8e8571',lineColor:'#2f6fc4',areaTopColor:'rgba(47,111,196,0.28)',areaBottomColor:'rgba(47,111,196,0.00)',lastPriceText:'#faf6ea'};
const light=()=>typeof document!=='undefined'&&document.documentElement.dataset.style==='light';
/** The chart follows the app style: dark palette in the dark style, ivory in the light one. Candle colours the user chose stay. */
export function guardDarkChartTheme(widget){
 if(!widget?.setTheme||widget.__darkAppearanceGuard)return;
 widget.__darkAppearanceGuard=true;const set=widget.setTheme.bind(widget);
 const own=theme=>{const bg=theme?.background?.toLowerCase();return bg==='#f7f8fa'||bg==='#faf8f1'||bg==='#f9f5f0'||bg===DARK.background||bg===IVORY.background;};
 widget.setTheme=(theme,...args)=>{const base=light()?IVORY:DARK;return set(theme==='light'||theme==='dark'?(light()?{...IVORY}:'dark'):own(theme)?{...theme,...base}:theme,...args);};
 if(light())widget.setTheme(typeof widget._chartTheme==='object'&&widget._chartTheme?widget._chartTheme:{...IVORY});
 // 3.2.106: a chart saved in the light style comes back with theme 'light' (white engine palette) after a switch to dark;
 // its state was applied before this guard existed, so turn it dark here
 else if(widget._themeName==='light'||['#ffffff','#fff'].includes(widget._chartTheme?.background?.toLowerCase()))widget.setTheme('dark');
 else if(widget._chartTheme?.background?.toLowerCase()==='#f7f8fa')widget.setTheme(widget._chartTheme);
}
