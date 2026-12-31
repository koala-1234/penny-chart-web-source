import {MARKET_LEVERAGE_CATALOG} from './leverage-market-catalog.mjs';
// Official issuer listings checked 2026-11-01. Static snapshot; not a promise of feed availability.
export const CATALOG_CHECKED="2026-11-01";
export const LEVERAGE_CATALOG=[
  {
    "symbol": "AAPD",
    "underlying": "AAPL",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AAPB",
    "underlying": "AAPL",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AAPU",
    "underlying": "AAPL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AAPX",
    "underlying": "AAPL",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ADBU",
    "underlying": "ADBE",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AFRU",
    "underlying": "AFRM",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AKAL",
    "underlying": "AKAM",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMA",
    "underlying": "AMAT",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMDD",
    "underlying": "AMD",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "DAMD",
    "underlying": "AMD",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMDL",
    "underlying": "AMD",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMUU",
    "underlying": "AMD",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMKL",
    "underlying": "AMKR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMPU",
    "underlying": "AMPX",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMZD",
    "underlying": "AMZN",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMZU",
    "underlying": "AMZN",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AMZZ",
    "underlying": "AMZN",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ANEL",
    "underlying": "ANET",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "APHU",
    "underlying": "APH",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ASMU",
    "underlying": "ASML",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ASSX",
    "underlying": "ASST",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ASTN",
    "underlying": "ASTS",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ASTY",
    "underlying": "ASTS",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ASUP",
    "underlying": "ASTS",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AVXX",
    "underlying": "AVAV",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AVS",
    "underlying": "AVGO",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AVGU",
    "underlying": "AVGO",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AVGX",
    "underlying": "AVGO",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AVL",
    "underlying": "AVGO",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "AXTU",
    "underlying": "AXTI",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BOEU",
    "underlying": "BA",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BABU",
    "underlying": "BABA",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BABX",
    "underlying": "BABA",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BBUL",
    "underlying": "BB",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BMNZ",
    "underlying": "BMNR",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BMNU",
    "underlying": "BMNR",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BRKU",
    "underlying": "BRK.B",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "BTDL",
    "underlying": "BTDR",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CIFU",
    "underlying": "CIFR",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CONI",
    "underlying": "COIN",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CONL",
    "underlying": "COIN",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CONX",
    "underlying": "COIN",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CRCD",
    "underlying": "CRCL",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CCUP",
    "underlying": "CRCL",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CRWL",
    "underlying": "CRWD",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CORD",
    "underlying": "CRWV",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CRWU",
    "underlying": "CRWV",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CSCS",
    "underlying": "CSCO",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "CSCL",
    "underlying": "CSCO",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "DLLL",
    "underlying": "DELL",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "DJTU",
    "underlying": "DJT",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "OCNL",
    "underlying": "DOCN",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RAMZ",
    "underlying": "DRAM",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "DRAL",
    "underlying": "DRAM",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RAM",
    "underlying": "DRAM",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "EOSU",
    "underlying": "EOSE",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "FGRU",
    "underlying": "FIGR",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "GLXU",
    "underlying": "GLXY",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "GMEU",
    "underlying": "GME",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "GOOX",
    "underlying": "GOOG",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "GGLS",
    "underlying": "GOOGL",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "GGLL",
    "underlying": "GOOGL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "GOU",
    "underlying": "GOOGL",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "HIMZ",
    "underlying": "HIMS",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "HODU",
    "underlying": "HOOD",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "HOOX",
    "underlying": "HOOD",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ROBN",
    "underlying": "HOOD",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "INFH",
    "underlying": "INFQ",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "INTW",
    "underlying": "INTC",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "LINT",
    "underlying": "INTC",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "IONZ",
    "underlying": "IONQ",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "IONL",
    "underlying": "IONQ",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "IONX",
    "underlying": "IONQ",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "IRE",
    "underlying": "IREN",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ISUL",
    "underlying": "ISRG",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "KEEX",
    "underlying": "KEEL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "KTUP",
    "underlying": "KTOS",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "LITU",
    "underlying": "LITE",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ELIL",
    "underlying": "LLY",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "LLYX",
    "underlying": "LLY",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "LMTL",
    "underlying": "LMT",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "LUNL",
    "underlying": "LUNR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MRAL",
    "underlying": "MARA",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "METD",
    "underlying": "META",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "FBL",
    "underlying": "META",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "METU",
    "underlying": "META",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MRNX",
    "underlying": "MRNA",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MRVU",
    "underlying": "MRVL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MVLL",
    "underlying": "MRVL",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSFD",
    "underlying": "MSFT",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSFL",
    "underlying": "MSFT",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSFU",
    "underlying": "MSFT",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSFX",
    "underlying": "MSFT",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSTZ",
    "underlying": "MSTR",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SMST",
    "underlying": "MSTR",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSTP",
    "underlying": "MSTR",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSTU",
    "underlying": "MSTR",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MSTX",
    "underlying": "MSTR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MUD",
    "underlying": "MU",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MUZ",
    "underlying": "MU",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MULL",
    "underlying": "MU",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "MUU",
    "underlying": "MU",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NBIL",
    "underlying": "NBIS",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NFXS",
    "underlying": "NFLX",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NFLU",
    "underlying": "NFLX",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NFXL",
    "underlying": "NFLX",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "LNOK",
    "underlying": "NOK",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NOWL",
    "underlying": "NOW",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NTAL",
    "underlying": "NTAP",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVD",
    "underlying": "NVDA",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVDD",
    "underlying": "NVDA",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVDQ",
    "underlying": "NVDA",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVDL",
    "underlying": "NVDA",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVDU",
    "underlying": "NVDA",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVDX",
    "underlying": "NVDA",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "NVOX",
    "underlying": "NVO",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "OKLL",
    "underlying": "OKLO",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ONDL",
    "underlying": "ONDS",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ORCS",
    "underlying": "ORCL",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ORCU",
    "underlying": "ORCL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "ORCX",
    "underlying": "ORCL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "OSCX",
    "underlying": "OSCR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "OSSL",
    "underlying": "OSS",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "OUSL",
    "underlying": "OUST",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PALD",
    "underlying": "PANW",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PALU",
    "underlying": "PANW",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PDDL",
    "underlying": "PDD",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PENU",
    "underlying": "PENG",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PLU",
    "underlying": "PL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PLTD",
    "underlying": "PLTR",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PLTZ",
    "underlying": "PLTR",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PLTU",
    "underlying": "PLTR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PTIR",
    "underlying": "PLTR",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "POEL",
    "underlying": "POET",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "KATT",
    "underlying": "PURR",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PUR",
    "underlying": "PURR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "PYPU",
    "underlying": "PYPL",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "QBTZ",
    "underlying": "QBTS",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "QCML",
    "underlying": "QCOM",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "QSU",
    "underlying": "QS",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RBLU",
    "underlying": "RBLX",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RCAX",
    "underlying": "RCAT",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RDTL",
    "underlying": "RDDT",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RDWU",
    "underlying": "RDW",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RGTZ",
    "underlying": "RGTI",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RGTX",
    "underlying": "RGTI",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RIOX",
    "underlying": "RIOT",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RVNL",
    "underlying": "RIVN",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RKLZ",
    "underlying": "RKLB",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "RKLX",
    "underlying": "RKLB",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SBTU",
    "underlying": "SBET",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "HYNX",
    "underlying": "SKHY",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SMCZ",
    "underlying": "SMCI",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SMCL",
    "underlying": "SMCI",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SMCX",
    "underlying": "SMCI",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SMUP",
    "underlying": "SMR",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SNDU",
    "underlying": "SNDK",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SNOU",
    "underlying": "SNOW",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SOFA",
    "underlying": "SOFI",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SOFX",
    "underlying": "SOFI",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SOUX",
    "underlying": "SOUN",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SPCQ",
    "underlying": "SPCX",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SPAX",
    "underlying": "SPCX",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "SPCU",
    "underlying": "SPCX",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "STXL",
    "underlying": "STX",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TDCL",
    "underlying": "TDC",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TEUP",
    "underlying": "TE",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSDD",
    "underlying": "TSLA",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSLS",
    "underlying": "TSLA",
    "leverage": 1,
    "direction": "inverse",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSLZ",
    "underlying": "TSLA",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSLL",
    "underlying": "TSLA",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSLR",
    "underlying": "TSLA",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSLT",
    "underlying": "TSLA",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "STSM",
    "underlying": "TSM",
    "leverage": 2,
    "direction": "inverse",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TSMU",
    "underlying": "TSM",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TTDU",
    "underlying": "TTD",
    "leverage": 2,
    "direction": "long",
    "issuer": "REX Shares",
    "source": "https://www.rexshares.com/home-2/all-funds/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "TXNU",
    "underlying": "TXN",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "UMAL",
    "underlying": "UMAC",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "UNHU",
    "underlying": "UNH",
    "leverage": 2,
    "direction": "long",
    "issuer": "Direxion",
    "source": "https://www.direxion.com/single-stock-etfs",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "VELL",
    "underlying": "VELO",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "VRTL",
    "underlying": "VRT",
    "leverage": 2,
    "direction": "long",
    "issuer": "GraniteShares",
    "source": "https://graniteshares.com/etfs/leveraged/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "VSTL",
    "underlying": "VST",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "WYFL",
    "underlying": "WYFI",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  },
  {
    "symbol": "XOVL",
    "underlying": "XOVR",
    "leverage": 2,
    "direction": "long",
    "issuer": "Defiance",
    "source": "https://www.defianceetfs.com/holdings/",
    "checkedAt": "2026-11-01"
  }
];
LEVERAGE_CATALOG.push(...MARKET_LEVERAGE_CATALOG);
export const DEFAULT_MAP=Object.groupBy(LEVERAGE_CATALOG,row=>row.underlying);
export function underlyingFor(symbol,map=DEFAULT_MAP){if(map[symbol])return symbol;return Object.keys(map).find(key=>map[key].some(f=>f.symbol===symbol))||null;}
export const exchangeFor=symbol=>/^[0-9][0-9A-Z]{5}$/.test(symbol)?'KRX':/USDT$/.test(symbol)?'BINANCE':'US';
// Upbit coin charts (KRW-BTC) use the Binance USDT pair as the underlying of US-listed coin ETFs
export const coinBase=symbol=>/^KRW-[A-Z0-9]+$/.test(symbol)?symbol.slice(4)+'USDT':symbol;
