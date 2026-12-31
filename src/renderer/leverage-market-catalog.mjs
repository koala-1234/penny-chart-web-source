// Official issuer / exchange and issuer research documents checked 2026-11-01.
// ETF references compare fund returns; they are not the benchmark index itself.
const checkedAt='2026-11-01';
const row=(underlying,symbol,signed,issuer,source,extra={})=>({underlying,symbol,leverage:Math.abs(signed),direction:signed<0?'inverse':'long',issuer,source,checkedAt,...extra});
const research='https://bbn.kiwoom.com/rfTP756';
const krSingle=(base,items)=>items.map(([symbol,issuer,futures=false])=>row(base,symbol,symbol==='0193L0'||symbol==='0197X0'?-2:2,issuer,research,{...(futures?{referenceKind:'futures'}:{})}));
const sector=(base,long,short,url,index)=>[row(base,long,3,'Direxion',url,{referenceKind:'etf',benchmark:index}),row(base,short,-3,'Direxion',url,{referenceKind:'etf',benchmark:index})];
// Coin ETFs (US-listed, mostly futures/swap based): the underlying is the Binance USDT pair; prices compare across 24h vs exchange hours.
const coin=(base,items)=>items.map(([symbol,signed,issuer,url])=>row(base,symbol,signed,issuer,url,{referenceKind:'crypto'}));
const VS='https://www.volatilityshares.com/',PS='https://www.proshares.com/our-etfs/leveraged-and-inverse/';
export const MARKET_LEVERAGE_CATALOG=[
 ...coin('BTCUSDT',[['BITX',2,'Volatility Shares',VS],['BITU',2,'ProShares',PS+'bitu'],['SBIT',-2,'ProShares',PS+'sbit'],['BITI',-1,'ProShares','https://www.proshares.com/our-etfs/strategic/biti']]),
 ...coin('ETHUSDT',[['ETHU',2,'Volatility Shares',VS],['ETHT',2,'ProShares',PS+'etht'],['ETHD',-2,'ProShares',PS+'ethd']]),
 ...coin('SOLUSDT',[['SOLT',2,'Volatility Shares',VS],['SLON',2,'ProShares',PS+'slon']]),
 ...coin('XRPUSDT',[['XRPT',2,'Volatility Shares',VS],['UXRP',2,'ProShares',PS+'uxrp']]),
 ...krSingle('005930',[['0193W0','KODEX'],['0195R0','TIGER'],['0194M0','ACE'],['0192M0','RISE'],['0193K0','PLUS'],['0194N0','KIWOOM',true],['0198B0','1Q',true],['0193L0','PLUS',true]]),
 ...krSingle('000660',[['0193T0','KODEX'],['0195S0','TIGER'],['0194T0','ACE'],['0192L0','RISE'],['0197W0','SOL'],['0194R0','KIWOOM',true],['0198D0','1Q',true],['0197X0','SOL',true]]),
 row('091160','494310',2,'KODEX','https://m.samsungfund.com/upload/kodex/newsroom/20260504180717732.pdf',{referenceKind:'etf',benchmark:'KRX 반도체'}),
 row('396500','488080',2,'TIGER','https://www.tigeretf.com/upload/etf/20250611092639009456.pdf',{referenceKind:'etf',benchmark:'FnGuide 반도체TOP10'}),
 row('069500','122630',2,'KODEX','https://www.samsungfund.com/etf/product/list.do',{referenceKind:'etf',benchmark:'KOSPI 200'}),
 row('069500','114800',-1,'KODEX','https://www.samsungfund.com/upload/kodex/newsroom/20251020144727705.pdf',{referenceKind:'futures',benchmark:'F-KOSPI 200'}),
 row('069500','252670',-2,'KODEX','https://m.samsungfund.com/sheet/20240604/2ETF70_20240531.pdf',{referenceKind:'futures',benchmark:'F-KOSPI 200'}),
 row('229200','233740',2,'KODEX','https://www.samsungfund.com/etf/product/list.do',{referenceKind:'etf',benchmark:'KOSDAQ 150'}),
 row('229200','251340',-1,'KODEX','https://www.samsungfund.com/upload/kodex/newsroom/20251020144727705.pdf',{referenceKind:'futures',benchmark:'F-KOSDAQ 150'}),
 ...sector('SOXX','SOXL','SOXS','https://www.direxion.com/product/daily-semiconductor-bull-bear-3x-etfs','NYSE Semiconductor Index'),
 ...sector('XLK','TECL','TECS','https://www.direxion.com/product/daily-technology-bull-bear-3x-etfs','Technology Select Sector Index'),
 ...sector('XBI','LABU','LABD','https://www.direxion.com/product/daily-sp-biotech-bull-bear-3x-etfs','S&P Biotechnology Select Industry Index'),
 ...sector('IWM','TNA','TZA','https://www.direxion.com/product/daily-small-cap-bull-bear-3x-etfs','Russell 2000'),
 ...[['QLD',2],['TQQQ',3],['PSQ',-1],['QID',-2],['SQQQ',-3]].map(([symbol,ratio])=>row('QQQ',symbol,ratio,'ProShares','https://www.proshares.com/our-etfs/leveraged-and-inverse/'+symbol.toLowerCase(),{referenceKind:'etf',benchmark:'Nasdaq-100'})),
 ...[['SSO',2],['UPRO',3],['SH',-1],['SDS',-2],['SPXU',-3]].map(([symbol,ratio])=>row('SPY',symbol,ratio,'ProShares','https://www.proshares.com/our-etfs/leveraged-and-inverse/'+symbol.toLowerCase(),{referenceKind:'etf',benchmark:'S&P 500'})),
];
