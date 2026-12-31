const coins=[['BTC','비트코인 Bitcoin'],['ETH','이더리움 Ethereum'],['XRP','리플 XRP'],['SOL','솔라나 Solana'],['DOGE','도지코인 Dogecoin'],['ADA','에이다 Cardano'],['LINK','체인링크 Chainlink'],['AVAX','아발란체 Avalanche'],['DOT','폴카닷 Polkadot'],['SUI','수이 Sui']];
export const CRYPTO_SYMBOLS=coins.flatMap(([code,name])=>[{symbol:'KRW-'+code,name,market:'CRYPTO',exchange:'UPBIT',currency:'KRW'},{symbol:code+'USDT',name,market:'CRYPTO',exchange:'BINANCE',currency:'USDT'}]);
CRYPTO_SYMBOLS.push({symbol:'BNBUSDT',name:'BNB 바이낸스코인',market:'CRYPTO',exchange:'BINANCE',currency:'USDT'});
