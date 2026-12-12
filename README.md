# RSS Bridge CF

## RSS 구독

[다모앙 뉴스와 신문 오피니언 통합 RSS](https://rss-bridge-cf.kangdongouk.workers.dev/api/feed/all)

위 주소 하나를 RSS 리더에 추가하면 다모앙 새로운 소식과 경향신문·동아일보·조선일보·중앙일보·한겨레 오피니언을 함께 받아볼 수 있습니다. 발행 시각순으로 최신 글 50건을 제공합니다.

Cloudflare Worker가 매시 정각에 수집을 시작하고 D1에 저장합니다. 다모앙은 게시판 JSON에서 공지와 삭제 글을 제외하고 본문을 일반 텍스트로 저장합니다. 본문이 없는 글은 한 번에 최대 12건까지, 동시에 3건씩 요청합니다. 목록을 읽지 못하면 [다모앙 공식 RSS](https://damoang.net/rss/new)에서 제목과 링크를 가져옵니다. 수집에 실패해도 저장된 글은 유지됩니다.

기존 Worker 구독자는 RSS 리더에서 주소의 `https://` 바로 뒤에 있는 `opinion-parser`만 `rss-bridge-cf`로 바꾸세요. 신문별 구독을 유지하려면 `/api/feed/khan` 같은 경로는 그대로 두세요. Gist 구독자는 위 통합 주소를 등록하세요.

[신문 웹앱](https://rss-bridge-cf.kangdongouk.workers.dev/)도 새 주소로 옮겼습니다. 브라우저가 사이트 주소별로 설정을 저장하므로 이전 주소에서 사용한 북마크와 테마는 자동으로 옮겨지지 않습니다.

## 수집 사이트 추가 방법

1. 공개 목록의 수집 허용 범위와 이용 조건을 확인합니다. 제목, 원문 고유 주소, 발행 시각을 확인할 수 있는 목록을 사용합니다.
2. `src/feeds.ts`에 구독 주소의 마지막 경로와 저장할 출처명을 등록합니다. `all`은 통합 피드 전용입니다.
3. `src/scrapers/`에 요청 횟수와 시간을 제한하는 수집기를, `src/parsers/`에 파서를 추가합니다. 발행 시각은 한국 표준시로 변환하고 원문 주소로 중복을 제거합니다.
4. 신문은 `src/newspapers/registry.ts`에 수집기와 본문 파서를 등록합니다. RSS 전용 사이트는 다모앙처럼 `src/cron/handler.ts`에서 별도로 수집하고, `src/db/repository.ts`에서 신문 목록·북마크·기존 피드에 노출되지 않게 합니다.
5. `test/`에 중복, 날짜, 부분 실패, XML 출력 검사를 추가합니다. `bun run typecheck`, `bun run lint`, `bun run test`를 실행하고 통합 RSS에 새 출처가 포함되는지 확인합니다.
