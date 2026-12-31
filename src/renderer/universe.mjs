import {language} from './i18n.mjs';
import {createRelatedSearch,koreanName} from './related-search.mjs';
export {koreanName};
import {CRYPTO_SYMBOLS} from './crypto-symbols.mjs';
import {US_SYMBOLS} from './us-symbols.mjs';
import {KOREA_SYMBOLS} from './korea-symbols.mjs';
/** TossDesk Trader v2 curated symbol universe (Korea + US) */
const CURATED_SYMBOLS = [
  {
    "symbol": "005930",
    "name": "삼성전자",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000660",
    "name": "SK하이닉스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "005380",
    "name": "현대차",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000270",
    "name": "기아",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "035420",
    "name": "NAVER",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "035720",
    "name": "카카오",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "068270",
    "name": "셀트리온",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "373220",
    "name": "LG에너지솔루션",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "207940",
    "name": "삼성바이오로직스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "005490",
    "name": "POSCO홀딩스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "105560",
    "name": "KB금융",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "055550",
    "name": "신한지주",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "006400",
    "name": "삼성SDI",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "012330",
    "name": "현대모비스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "012450",
    "name": "한화에어로스페이스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "034020",
    "name": "두산에너빌리티",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "051910",
    "name": "LG화학",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "006800",
    "name": "미래에셋증권",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "003550",
    "name": "LG",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "032830",
    "name": "삼성생명",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "086790",
    "name": "하나금융지주",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "316140",
    "name": "우리금융지주",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "017670",
    "name": "SK텔레콤",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "030200",
    "name": "KT",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "033780",
    "name": "KT&G",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "003670",
    "name": "포스코퓨처엠",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "009150",
    "name": "삼성전기",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "018260",
    "name": "삼성에스디에스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "028260",
    "name": "삼성물산",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "010130",
    "name": "고려아연",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "010950",
    "name": "S-Oil",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "096770",
    "name": "SK이노베이션",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "011200",
    "name": "HMM",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "009540",
    "name": "HD한국조선해양",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "267250",
    "name": "HD현대",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "042660",
    "name": "한화오션",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "010140",
    "name": "삼성중공업",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "047810",
    "name": "한국항공우주",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "064350",
    "name": "현대로템",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "329180",
    "name": "HD현대중공업",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000810",
    "name": "삼성화재",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "138040",
    "name": "메리츠금융지주",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "024110",
    "name": "기업은행",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "071050",
    "name": "한국금융지주",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "003490",
    "name": "대한항공",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "020560",
    "name": "아시아나항공",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "180640",
    "name": "한진칼",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "011070",
    "name": "LG이노텍",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "066570",
    "name": "LG전자",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "034730",
    "name": "SK",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "402340",
    "name": "SK스퀘어",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "259960",
    "name": "크래프톤",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "036570",
    "name": "엔씨소프트",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "251270",
    "name": "넷마블",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "035900",
    "name": "JYP Ent.",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "041510",
    "name": "에스엠",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "352820",
    "name": "하이브",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "263750",
    "name": "펄어비스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "112040",
    "name": "위메이드",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "293490",
    "name": "카카오게임즈",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "196170",
    "name": "알테오젠",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "247540",
    "name": "에코프로비엠",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "086520",
    "name": "에코프로",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "278280",
    "name": "천보",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "357780",
    "name": "솔브레인",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "058470",
    "name": "리노공업",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "039030",
    "name": "이오테크닉스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "240810",
    "name": "원익IPS",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "000250",
    "name": "삼천당제약",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "145020",
    "name": "휴젤",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "214150",
    "name": "클래시스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "214450",
    "name": "파마리서치",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "068760",
    "name": "셀트리온제약",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "091990",
    "name": "셀트리온헬스케어",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "128940",
    "name": "한미약품",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000100",
    "name": "유한양행",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "326030",
    "name": "SK바이오팜",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "302440",
    "name": "SK바이오사이언스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "137310",
    "name": "에스디바이오센서",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "950210",
    "name": "프레스티지바이오파마",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "005940",
    "name": "NH투자증권",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "016360",
    "name": "삼성증권",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "039490",
    "name": "키움증권",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "001450",
    "name": "현대해상",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "004020",
    "name": "현대제철",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "001040",
    "name": "CJ",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "097950",
    "name": "CJ제일제당",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "004170",
    "name": "신세계",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "139480",
    "name": "이마트",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "023530",
    "name": "롯데쇼핑",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "282330",
    "name": "BGF리테일",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "271560",
    "name": "오리온",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "004370",
    "name": "농심",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000080",
    "name": "하이트진로",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "005180",
    "name": "빙그레",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "161390",
    "name": "한국타이어앤테크놀로지",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "204320",
    "name": "만도",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "018880",
    "name": "한온시스템",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "011210",
    "name": "현대위아",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000880",
    "name": "한화",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "009830",
    "name": "한화솔루션",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "267260",
    "name": "HD현대일렉트릭",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "298040",
    "name": "효성중공업",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "103140",
    "name": "풍산",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "004800",
    "name": "효성",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "078930",
    "name": "GS",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "001120",
    "name": "LX인터내셔널",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "047040",
    "name": "대우건설",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000720",
    "name": "현대건설",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "006360",
    "name": "GS건설",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "375500",
    "name": "DL이앤씨",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "034220",
    "name": "LG디스플레이",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "009240",
    "name": "한샘",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "111770",
    "name": "영원무역",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "079550",
    "name": "LIG넥스원",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "272210",
    "name": "한화시스템",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "000150",
    "name": "두산",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "241560",
    "name": "두산밥캣",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "042670",
    "name": "HD현대인프라코어",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "010620",
    "name": "현대미포조선",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "003000",
    "name": "부광약품",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "185750",
    "name": "종근당",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "006280",
    "name": "녹십자",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "069620",
    "name": "대웅제약",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "008770",
    "name": "호텔신라",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "035250",
    "name": "강원랜드",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "051900",
    "name": "LG생활건강",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "090430",
    "name": "아모레퍼시픽",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "002790",
    "name": "아모레G",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "161890",
    "name": "한국콜마",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "192820",
    "name": "코스맥스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "214320",
    "name": "이노션",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "030000",
    "name": "제일기획",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "035760",
    "name": "CJ ENM",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "086980",
    "name": "쇼박스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "122870",
    "name": "와이지엔터테인먼트",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "067160",
    "name": "아프리카TV",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "035080",
    "name": "그래피티",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "095660",
    "name": "네오위즈",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "078340",
    "name": "컴투스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "225570",
    "name": "넥슨게임즈",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "194480",
    "name": "데브시스터즈",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "053800",
    "name": "안랩",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "039840",
    "name": "디오",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "140860",
    "name": "파크시스템스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "095340",
    "name": "ISC",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "403870",
    "name": "HPSP",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "348370",
    "name": "엔켐",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "450080",
    "name": "에코앤드림",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "005290",
    "name": "동진쎄미켐",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "222080",
    "name": "씨아이에스",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "090460",
    "name": "비에이치",
    "market": "KR",
    "exchange": "KOSDAQ",
    "currency": "KRW"
  },
  {
    "symbol": "336260",
    "name": "두산퓨얼셀",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "112610",
    "name": "씨에스윈드",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "100090",
    "name": "SK오션플랜트",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "018670",
    "name": "SK가스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "001740",
    "name": "SK네트웍스",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "006260",
    "name": "LS",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "010120",
    "name": "LS ELECTRIC",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "001440",
    "name": "대한전선",
    "market": "KR",
    "exchange": "KOSPI",
    "currency": "KRW"
  },
  {
    "symbol": "AAPL",
    "name": "Apple Inc.",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "MSFT",
    "name": "Microsoft",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "NVDA",
    "name": "NVIDIA",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "ANT",
    "name": "Anthropic",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "AMZN",
    "name": "Amazon",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "META",
    "name": "Meta Platforms",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "GOOGL",
    "name": "Alphabet A",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "GOOG",
    "name": "Alphabet C",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "TSLA",
    "name": "Tesla",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "AMD",
    "name": "Advanced Micro Devices",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "AVGO",
    "name": "Broadcom",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "COST",
    "name": "Costco",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "NFLX",
    "name": "Netflix",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "INTC",
    "name": "Intel",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "QCOM",
    "name": "Qualcomm",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "ORCL",
    "name": "Oracle",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "CRM",
    "name": "Salesforce",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ADBE",
    "name": "Adobe",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "CSCO",
    "name": "Cisco",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "TXN",
    "name": "Texas Instruments",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "AMAT",
    "name": "Applied Materials",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "MU",
    "name": "Micron Technology",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "LRCX",
    "name": "Lam Research",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "KLAC",
    "name": "KLA",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SNPS",
    "name": "Synopsys",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "CDNS",
    "name": "Cadence Design",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "INTU",
    "name": "Intuit",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "NOW",
    "name": "ServiceNow",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PANW",
    "name": "Palo Alto Networks",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "CRWD",
    "name": "CrowdStrike",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SNOW",
    "name": "Snowflake",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PLTR",
    "name": "Palantir",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "UBER",
    "name": "Uber",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ABNB",
    "name": "Airbnb",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SQ",
    "name": "Block",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SHOP",
    "name": "Shopify",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PYPL",
    "name": "PayPal",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "COIN",
    "name": "Coinbase",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "HOOD",
    "name": "Robinhood",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SOFI",
    "name": "SoFi Technologies",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "RBLX",
    "name": "Roblox",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "JPM",
    "name": "JPMorgan Chase",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "BAC",
    "name": "Bank of America",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "WFC",
    "name": "Wells Fargo",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "GS",
    "name": "Goldman Sachs",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "MS",
    "name": "Morgan Stanley",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "C",
    "name": "Citigroup",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "AXP",
    "name": "American Express",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "V",
    "name": "Visa",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "MA",
    "name": "Mastercard",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "BRK.B",
    "name": "Berkshire Hathaway B",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "BLK",
    "name": "BlackRock",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SCHW",
    "name": "Charles Schwab",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "XOM",
    "name": "Exxon Mobil",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "CVX",
    "name": "Chevron",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "COP",
    "name": "ConocoPhillips",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SLB",
    "name": "Schlumberger",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "OXY",
    "name": "Occidental Petroleum",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "BP",
    "name": "BP",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SHEL",
    "name": "Shell",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "TTE",
    "name": "TotalEnergies",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "WMT",
    "name": "Walmart",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PG",
    "name": "Procter & Gamble",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "KO",
    "name": "Coca-Cola",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PEP",
    "name": "PepsiCo",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "MCD",
    "name": "McDonald's",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SBUX",
    "name": "Starbucks",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "NKE",
    "name": "Nike",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "DIS",
    "name": "Walt Disney",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "CMCSA",
    "name": "Comcast",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "T",
    "name": "AT&T",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "VZ",
    "name": "Verizon",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "TMUS",
    "name": "T-Mobile",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "JNJ",
    "name": "Johnson & Johnson",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "UNH",
    "name": "UnitedHealth",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "LLY",
    "name": "Eli Lilly",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PFE",
    "name": "Pfizer",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "MRK",
    "name": "Merck",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ABBV",
    "name": "AbbVie",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "BMY",
    "name": "Bristol-Myers",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "AMGN",
    "name": "Amgen",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "GILD",
    "name": "Gilead",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "MRNA",
    "name": "Moderna",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "ISRG",
    "name": "Intuitive Surgical",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "VRTX",
    "name": "Vertex",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "BA",
    "name": "Boeing",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "LMT",
    "name": "Lockheed Martin",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "RTX",
    "name": "RTX",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "GE",
    "name": "GE Aerospace",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "CAT",
    "name": "Caterpillar",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "DE",
    "name": "Deere",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "HON",
    "name": "Honeywell",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "UPS",
    "name": "United Parcel Service",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "FDX",
    "name": "FedEx",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "MMM",
    "name": "3M",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "IBM",
    "name": "IBM",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "GM",
    "name": "General Motors",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "F",
    "name": "Ford",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "RIVN",
    "name": "Rivian",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "LCID",
    "name": "Lucid",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "NIO",
    "name": "NIO",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ASML",
    "name": "ASML Holding",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "TSM",
    "name": "Taiwan Semiconductor",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ARM",
    "name": "Arm Holdings",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SMCI",
    "name": "Super Micro Computer",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "DELL",
    "name": "Dell Technologies",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "HPQ",
    "name": "HP Inc.",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ANET",
    "name": "Arista Networks",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "NET",
    "name": "Cloudflare",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "DDOG",
    "name": "Datadog",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "ZS",
    "name": "Zscaler",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "MDB",
    "name": "MongoDB",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "TEAM",
    "name": "Atlassian",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SPOT",
    "name": "Spotify",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "TTD",
    "name": "Trade Desk",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "ROKU",
    "name": "Roku",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SNAP",
    "name": "Snap",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "PINS",
    "name": "Pinterest",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "TWLO",
    "name": "Twilio",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ZM",
    "name": "Zoom",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "DOCU",
    "name": "DocuSign",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SPY",
    "name": "SPDR S&P 500 ETF",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "QQQ",
    "name": "Invesco QQQ Trust",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "IWM",
    "name": "iShares Russell 2000",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "DIA",
    "name": "SPDR Dow Jones",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "VOO",
    "name": "Vanguard S&P 500",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "VTI",
    "name": "Vanguard Total Stock",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "IVV",
    "name": "iShares Core S&P 500",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "XLK",
    "name": "Technology Select",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "XLF",
    "name": "Financial Select",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "XLE",
    "name": "Energy Select",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "XLV",
    "name": "Health Care Select",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SMH",
    "name": "VanEck Semiconductor",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SOXX",
    "name": "iShares Semiconductor",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SOXL",
    "name": "Direxion Semi Bull 3x",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "TQQQ",
    "name": "ProShares UltraPro QQQ",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SQQQ",
    "name": "ProShares UltraPro Short QQQ",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SPXU",
    "name": "ProShares UltraPro Short S&P",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "UPRO",
    "name": "ProShares UltraPro S&P",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "ARKK",
    "name": "ARK Innovation ETF",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "GLD",
    "name": "SPDR Gold Shares",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "SLV",
    "name": "iShares Silver Trust",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "USO",
    "name": "United States Oil Fund",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "TLT",
    "name": "iShares 20+ Year Treasury",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "HYG",
    "name": "iShares High Yield Corp",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "EEM",
    "name": "iShares MSCI Emerging",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "EWY",
    "name": "iShares MSCI South Korea",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "FXI",
    "name": "iShares China Large-Cap",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "IEMG",
    "name": "iShares Core MSCI EM",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "BABA",
    "name": "Alibaba",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "JD",
    "name": "JD.com",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "PDD",
    "name": "PDD Holdings",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "BIDU",
    "name": "Baidu",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "SE",
    "name": "Sea Limited",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "MELI",
    "name": "MercadoLibre",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  },
  {
    "symbol": "NU",
    "name": "Nu Holdings",
    "market": "US",
    "exchange": "NYSE",
    "currency": "USD"
  },
  {
    "symbol": "GRAB",
    "name": "Grab Holdings",
    "market": "US",
    "exchange": "NASDAQ",
    "currency": "USD"
  }
];

export const DEFAULT_WATCHLIST = [
  { symbol: '005930', name: '삼성전자' },
  { symbol: '000660', name: 'SK하이닉스' },
  { symbol: '005380', name: '현대차' },
  { symbol: '035420', name: 'NAVER' },
  { symbol: '035720', name: '카카오' },
  { symbol: '068270', name: '셀트리온' },
  { symbol: '373220', name: 'LG에너지솔루션' },
  { symbol: '207940', name: '삼성바이오로직스' },
  { symbol: '012450', name: '한화에어로스페이스' },
  { symbol: '196170', name: '알테오젠' },
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'MSFT', name: 'Microsoft' },
  { symbol: 'NVDA', name: 'NVIDIA' },
  { symbol: 'AMZN', name: 'Amazon' },
  { symbol: 'META', name: 'Meta Platforms' },
  { symbol: 'TSLA', name: 'Tesla' },
  { symbol: 'GOOGL', name: 'Alphabet A' },
  { symbol: 'AMD', name: 'Advanced Micro Devices' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust' }
];

export const SYMBOL_UNIVERSE=[...CRYPTO_SYMBOLS,...KOREA_SYMBOLS,{symbol:'KOSPI',name:'코스피 지수',market:'KR',exchange:'KRX'},{symbol:'KOSDAQ',name:'코스닥 지수',market:'KR',exchange:'KRX'},...new Map([...US_SYMBOLS,...CURATED_SYMBOLS.filter(s=>s.market!=='KR')].map(s=>[s.symbol,s])).values()];
const INDEX = new Map(SYMBOL_UNIVERSE.map(e => [e.symbol.toUpperCase(), e]));

// 4.0.14: US rows too (the daily Nasdaq Trader directory, symbols:us-directory): new listings show up without an app update
export function extendUniverse(rows){let added=0;for(const e of rows||[]){const k=String(e?.symbol||'').toUpperCase();if(!k||INDEX.has(k)||(e.market!=='CRYPTO'&&e.market!=='US'))continue;const row=e.market==='US'?{symbol:k,name:String(e.name||k),market:'US',exchange:String(e.exchange||'US')}:e;INDEX.set(k,row);SYMBOL_UNIVERSE.push(row);added++;}if(added)window.dispatchEvent(new Event('symbol-universe-updated'));return added;}
export function lookupSymbol(symbol) {
  return INDEX.get(String(symbol || '').trim().toUpperCase()) || null;
}

const aliases={NVDA:'엔비디아 엔비디어',AAPL:'애플',MSFT:'마이크로소프트',TSLA:'테슬라',AMZN:'아마존',META:'메타 페이스북',GOOGL:'구글 알파벳',GOOG:'구글 알파벳',IONQ:'아이온큐',PLTR:'팔란티어',RKLB:'로켓랩',SPY:'에스앤피 에센피 S&P500',QQQ:'나스닥100',AMD:'에이엠디',AVGO:'브로드컴',TSM:'티에스엠씨 TSMC'};
export function unifiedSearch(query){const q=String(query||'').trim(),rows=searchUniverse(q,50).map(s=>({symbol:s.symbol,name:s.name,exchange:s.exchange})),code=q.toUpperCase();if(/^[0-9A-Z.\-]{1,20}$/.test(code)&&!rows.some(s=>s.symbol===code))rows.push({symbol:code,name:code,exchange:/^\d[0-9A-Z]{5}$/.test(code)?'KRX':'US'});return rows;}
// 3.3.7 (user): 국내 종목 중 이름이 영문인 것(NAVER, LG전자, SK하이닉스, KT&G ...)은 한글 읽기로도 찾는다: 네이버 · 엘지전자 · 에스케이하이닉스.
const KR_WORDS={NAVER:'네이버',POSCO:'포스코',KODEX:'코덱스',TIGER:'타이거',KOSEF:'코세프',ARIRANG:'아리랑',KBSTAR:'케이비스타',HANARO:'하나로',KINDEX:'킨덱스',ACE:'에이스',SOL:'쏠',PLUS:'플러스',RISE:'라이즈',KOACT:'코액트',TIMEFOLIO:'타임폴리오',NICE:'나이스',HMM:'에이치엠엠',HYBE:'하이브',KRAFTON:'크래프톤',ECOPRO:'에코프로',CELLTRION:'셀트리온',SMART:'스마트',GLOBAL:'글로벌',BIO:'바이오',TECH:'테크',HOLDINGS:'홀딩스',MOTORS:'모터스',ENERGY:'에너지',SYSTEM:'시스템',SOLUTION:'솔루션','S-OIL':'에쓰오일'};
const KR_LETTER={A:'에이',B:'비',C:'씨',D:'디',E:'이',F:'에프',G:'지',H:'에이치',I:'아이',J:'제이',K:'케이',L:'엘',M:'엠',N:'엔',O:'오',P:'피',Q:'큐',R:'알',S:'에스',T:'티',U:'유',V:'브이',W:'더블유',X:'엑스',Y:'와이',Z:'지'};
export function koreanReading(name){const raw=String(name||'');if(!/[A-Za-z]/.test(raw))return '';
 let s=raw;for(const [w,k] of Object.entries(KR_WORDS))s=s.replace(new RegExp(w.replace(/[-]/g,'\-'),'gi'),k);
 s=s.replace(/&/g,'앤').replace(/[A-Za-z]+/g,w=>w.length<=5?[...w.toUpperCase()].map(c=>KR_LETTER[c]||c).join(''):w);
 const out=s.replace(/[\s·.\-]+/g,'');return out===raw.replace(/[\s·.\-]+/g,'')?'':out;}
let aliasSize=-1,aliasAll=aliases;
function allAliases(){if(aliasSize!==SYMBOL_UNIVERSE.length){aliasSize=SYMBOL_UNIVERSE.length;aliasAll={...aliases};for(const e of SYMBOL_UNIVERSE){if(!/^\d[0-9A-Z]{5}$/.test(e.symbol))continue;const k=koreanReading(e.name);if(k)aliasAll[e.symbol]=[aliasAll[e.symbol],k].filter(Boolean).join(' ');}}return aliasAll;}
let relatedSize=-1,relatedSearch,relatedLast={query:null,size:-1,lang:null,hits:null};
// 3.2.92: the search dialog asks for the same query twice per keystroke (directly and through searchUniverse) — reuse the last answer.
export function relatedUniverse(query){if(relatedSize!==SYMBOL_UNIVERSE.length){relatedSize=SYMBOL_UNIVERSE.length;relatedSearch=createRelatedSearch(SYMBOL_UNIVERSE,{aliases:allAliases(),locale:()=>language});}
 const q=String(query??'');if(relatedLast.query===q&&relatedLast.size===relatedSize&&relatedLast.lang===language)return relatedLast.hits.slice();
 const hits=relatedSearch(q);relatedLast={query:q,size:relatedSize,lang:language,hits};return hits.slice();}
export function searchUniverse(query, limit = 40) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return SYMBOL_UNIVERSE.slice(0, limit);
  const scored = [],al=allAliases(),hangul=/[가-힣]/.test(q);
  for (const e of SYMBOL_UNIVERSE) {
    const sym = e.symbol.toLowerCase();
    const name = String(e.name || '').toLowerCase();
    let score = 0;
    if (sym === q) score = 100;
    else if (sym.startsWith(q)) score = 80;
    else if (sym.includes(q)) score = 60;
    else if ((al[e.symbol]||'').split(' ').some(a=>a.startsWith(q.replace(/\s+/g,'')))) score=75;
    else if (name === q) score = 95;
    else if (name.startsWith(q)) score = hangul ? 74 : 50;
    else if (name.includes(q)) score = 30;
    else continue;
    scored.push({ e, score });
  }
  const byRow=new Map(scored.map(x=>[x.e,x]));
  for(const hit of relatedUniverse(query)){const found=byRow.get(hit.row);if(found)found.score=Math.max(found.score,hit.score);else{const x={e:hit.row,score:hit.score};scored.push(x);byRow.set(hit.row,x);}}
  scored.sort((a, b) => b.score - a.score || a.e.symbol.localeCompare(b.e.symbol));
  return scored.slice(0, limit).map(x => x.e);
}

export function filterByMarket(market) {
  if (market === 'KR') return SYMBOL_UNIVERSE.filter(e => e.market === 'KR');
  if (market === 'US') return SYMBOL_UNIVERSE.filter(e => e.market === 'US');
  if (market === 'INDEX') return SYMBOL_UNIVERSE.filter(e =>
    ['SPY','QQQ','IWM','DIA','VOO','VTI','IVV','SOXL','TQQQ','SQQQ','ARKK','GLD','EWY','XLK','XLF','XLE','SMH','SOXX'].includes(e.symbol)
  );
  return SYMBOL_UNIVERSE;
}

export const UNIVERSE_STATS = {
  total: SYMBOL_UNIVERSE.length,
  kr: SYMBOL_UNIVERSE.filter(e => e.market === 'KR').length,
  us: SYMBOL_UNIVERSE.filter(e => e.market === 'US').length
};
