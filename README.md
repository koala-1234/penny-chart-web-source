# Penny Chart 웹 (소스)

브라우저에서 쓰는 Penny Chart 화면의 소스입니다. PC 앱의 화면([penny-chart-source](https://github.com/koala-1234/penny-chart-source))을 가져와 브라우저에 맞게 바꿔 묶습니다.

> **오픈소스 · AGPL-3.0.** 범위별 라이선스는 [LICENSING.md](LICENSING.md)에 있습니다.

## 묶기

준비물은 Node.js 20 이상입니다. 따로 설치할 패키지는 없습니다.

```
node build.cjs
```

`dist/app`에 화면이, `dist/_headers`에 보안 헤더가 생깁니다. `dist`를 사이트의 맨 위로 두고 `/app/` 주소로 엽니다. `_headers`를 읽는 정적 호스팅(Cloudflare 등)이 필요합니다. 파일을 더블클릭해서 여는 방식으로는 돌지 않습니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `src/renderer` | PC 앱과 같은 화면 |
| `src/*.cjs` | 브라우저 안에서 대신 돌리는 앱 본체 코드 |
| `client` | 웹에만 있는 코드(로그인, 동기화, 시세 연결, 저장) |
| `api` | 회원 서버와 말을 주고받는 화면 쪽 코드 |
| `build.cjs` | 위의 것을 묶는 스크립트 |

## 들어 있지 않은 것

- **서버 코드.** 로그인, 동기화, 뉴스와 지표 자료를 중계하는 서버(`/api/...`)는 이 저장소에 없습니다. 서버 없이 묶으면 그 기능은 동작하지 않습니다. 코인 차트는 거래소 공개 주소에서 바로 받습니다.
- **약관과 개인정보 처리방침.** 직접 운영한다면 `app/legal/`에 본인 것을 만들어 넣어야 합니다.
- **회사 로고.** 각 회사의 상표라 뺐습니다. 없으면 첫 글자로 표시합니다.
- **API 키.** 미국 주식은 각자 받은 Alpaca 키를 화면에서 넣습니다.

[공식 웹 차트](https://penny-chart.dorytossy.workers.dev/app/)는 이 소스를 묶은 것입니다. 회사 로고, 약관, 관리 페이지, 서버만 따로 붙입니다.

## 라이선스

- 앱 코드: [AGPL-3.0](LICENSE). 고친 것을 나눠 주거나 웹 서비스로 운영하면 고친 소스도 AGPL-3.0으로 공개해야 합니다.
- 저작자 표시: 나눠 주거나 고쳐서 운영할 때 저작권 표시와 정보 화면의 "Based on Penny Chart" 한 줄을 남겨야 합니다. 자세한 내용은 [LICENSING.md](LICENSING.md)에 있습니다.
- `src/renderer/pine/libraries.mjs`의 Pine 라이브러리 원본: MPL 2.0
- 차트 엔진(`src/renderer/vendor`, OpenAlgo Charts)과 TradingAgents에서 온 부분: Apache 2.0

그 밖의 타사 코드와 라이선스는 `NOTICE`와 `src/renderer/pine/THIRD-PARTY.md`에 있습니다.
