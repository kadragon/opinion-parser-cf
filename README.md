# Opinion Parser

## RSS 구독

구독할 항목의 링크 주소를 복사해 RSS 리더에 추가하세요. [신문 오피니언 웹앱](https://opinion-parser.kangdongouk.workers.dev/)과 기존 신문 구독은 신문 5곳의 글만 보여 줍니다.

| 구독 범위 | RSS 주소                                                                              |
| --------- | ------------------------------------------------------------------------------------- |
| 전체 통합 | [신문 5곳과 다모앙 뉴스](https://opinion-parser.kangdongouk.workers.dev/api/feed/all) |
| 신문 통합 | [기존 오피니언 피드](https://opinion-parser.kangdongouk.workers.dev/api/feed)         |
| 다모앙    | [뉴스 게시판](https://opinion-parser.kangdongouk.workers.dev/api/feed/damoang)        |
| 경향신문  | [경향신문 오피니언](https://opinion-parser.kangdongouk.workers.dev/api/feed/khan)     |
| 동아일보  | [동아일보 오피니언](https://opinion-parser.kangdongouk.workers.dev/api/feed/donga)    |
| 조선일보  | [조선일보 오피니언](https://opinion-parser.kangdongouk.workers.dev/api/feed/chosun)   |
| 중앙일보  | [중앙일보 오피니언](https://opinion-parser.kangdongouk.workers.dev/api/feed/joongang) |
| 한겨레    | [한겨레 오피니언](https://opinion-parser.kangdongouk.workers.dev/api/feed/hani)       |

매시 정각에 수집을 시작합니다. 각 피드는 발행 시각이 가장 최근인 글을 최대 50건까지 제공합니다. 통합 피드에 모든 사이트의 글이 항상 포함되지는 않습니다. 한 사이트의 글만 모아 보려면 사이트별 피드를 구독하세요.

[다모앙 뉴스](https://damoang.net/new) 목록을 읽지 못하면 [기존 공개 RSS](https://gist.githubusercontent.com/kadragon/5c769aa5f906f92d91dd31af8c6b8b13/raw/rss.xml)를 한 번 확인합니다. 두 곳 모두 응답하지 않으면 마지막으로 저장한 글을 계속 제공합니다. 기존 공개 RSS 구독은 그대로 유지할 수 있습니다.

## 수집 사이트 추가 방법

1. 공개 목록의 수집 허용 범위와 이용 조건을 확인합니다. 제목, 원문 고유 주소, 발행 시각을 확인할 수 있는 목록을 사용합니다.
2. `src/feeds.ts`에 구독 주소의 마지막 경로와 저장할 출처명을 등록합니다. `all`은 통합 피드 전용입니다.
3. `src/scrapers/`에 요청 횟수와 시간을 제한하는 수집기를, `src/parsers/`에 파서를 추가합니다. 발행 시각은 한국 표준시로 변환하고 원문 주소로 중복을 제거합니다.
4. 신문은 `src/newspapers/registry.ts`에 수집기와 본문 파서를 등록합니다. RSS 전용 사이트는 다모앙처럼 `src/cron/handler.ts`에서 별도로 수집하고, `src/db/repository.ts`에서 신문 목록·북마크·기존 피드에 노출되지 않게 합니다.
5. `test/`에 중복, 날짜, 부분 실패, XML 출력 검사를 추가합니다. `bun run typecheck`, `bun run lint`, `bun run test`를 실행하고 위 표에 구독 링크를 추가합니다.
