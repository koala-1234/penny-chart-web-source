import {t as l10n} from './i18n.mjs';
import {CryptoDataFeed,isCryptoSymbol} from './crypto-feed.mjs';
import {TossDataFeed} from './toss-feed.mjs';
import {call} from './toss-feed.mjs';
import {SpreadFeed,parseSpread} from './spread-feed.mjs';
// macro ids (market-widgets.cjs CATALOG): a chart saved with one of these under a stock exchange falls back to the macro source
const MACRO_IDS=/^(VIX|GOLD|SILVER|COPPER|OIL|BRENT|(US|JP|KR)(5|10|30)Y)$/;
export class RoutedMacroFeed {
 constructor(base){this.base=base;this.crypto=new CryptoDataFeed();this.stock=new TossDataFeed();this.spread=new SpreadFeed(req=>this.routed(req));}   // 3.2.94: SPY/QQQ style spreads
 routed(req){if(isCryptoSymbol(req.symbol))return this.crypto;if(req.exchange==='DEMO'||req.symbol==='SAMPLE')return this.base;return this.stock;}
 async getBars(req){if(parseSpread(req.symbol))return this.spread.getBars(req);if(req.exchange!=='MACRO'){try{return await this.routed(req).getBars(req);}catch(e){if(!MACRO_IDS.test(req.symbol))throw e;req={...req,exchange:'MACRO'};}}const r=await call('macroChart',req);document.querySelector('#status').textContent=r.source+' · '+r.unit+(r.stale?l10n("menus.a73d210769ce"):'');return r.bars;}
 async getBarsPage(req){if(parseSpread(req.symbol))return this.spread.getBarsPage(req);if(req.exchange!=='MACRO'){try{return this.routed(req).getBarsPage?await this.routed(req).getBarsPage(req):{bars:await this.routed(req).getBars(req),hasMore:false};}catch(e){if(!MACRO_IDS.test(req.symbol))throw e;req={...req,exchange:'MACRO'};}}const r=await call('macroChart',req);return {bars:r.bars,hasMore:r.hasMore,nextBefore:r.bars[0]?.time};}
 subscribeBars(req,onBar,opts={}){if(parseSpread(req.symbol))return this.spread.subscribeBars(req,onBar,opts);if(req.exchange!=='MACRO')return this.routed(req).subscribeBars(req,onBar,opts);const timer=setInterval(()=>{void call('macroChart',req).then(r=>{if(r.bars.length)onBar(r.bars.at(-1));}).catch(()=>{});},60000);return ()=>clearInterval(timer);}
 destroy(){this.base.destroy?.();this.crypto.destroy();this.stock.destroy();}
}
