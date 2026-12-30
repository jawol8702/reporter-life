# GenRank 주간 갱신

출처는 [GenRank.com API v2](https://www.genrank.com/data/api)다. 공식 문서의 응답 형식을 바탕으로 모의 검증했다. 인증된 실제 응답과의 일치는 아직 확인하지 않았다. [한국사 질문 원본](https://www.genrank.com/ko-kr/q/historical-best-general)은 열람 시 최신 주로 바뀔 수 있다.

## 비공개 환경에서 실행

프로젝트 루트에서 Node.js 26으로 실행한다. 기존 비공개 실행 환경이 제공하는 `GENRANK_API_KEY`만 사용한다. 값은 명령줄, 파일, 브라우저, 빌드 산출물에 넣지 않는다. 일반 빌드와 테스트에는 인증이 필요 없다.

```sh
node --test tests/genrank.test.mjs tests/refresh.test.mjs
node scripts/refresh.mjs 2026-12-20
node scripts/refresh.mjs 2026-12-27
npm run weekly
```

날짜는 한국 시간 기준 일요일이다. 날짜를 지정하면 `data/boards.json`의 해당 주 질문만 읽는다. 해당 주에 등록된 질문이 없으면 등록된 모든 질문을 조회한다. 날짜를 생략하면 최신 완료 주를 쓴다. 한 번에 한 프로세스만 실행한다.

1. `GET /api/v2/runs?language=ko&scope=national&weeks=26`에서 한국 전국 회차 중 완료된 주를 찾는다. 조회 범위를 벗어난 과거 주는 추가하지 않는다.
2. `GET /api/v2/questions/{slug}/results?language=ko&week=YYYY-MM-DD`의 질문, 분야, 주차, 방법론 버전과 서비스별 응답을 확인한다. 결과의 `models`와 `responses`를 `model_id`로 연결한다. 한국 [방법론](https://www.genrank.com/methodology?hl=ko) v8부터 8개 응답을 받아 주간 비교에 쓰는 기존 6개를 고정한다. 6개 서비스가 모두 정상이어야 하며 같은 답변 내 동일한 ID는 한 번만 센다. 이름이 같은 다른 ID는 유지한다.
3. 전체 항목 6~18개, 최적 쌍 1~3개, 최고와 최저의 차이 2개 이상인 판을 채택한다. 응답을 받았지만 질문이나 답변의 형식 검증에 실패하면 해당 질문만 건너뛴다. 새 판을 저장하면 실패 건수를 표시하고, 추가할 판이 없으면 첫 검증 오류를 알린다.
4. 검증을 마친 새 판만 `data/live.json`에 누적한다. 원문과 인용은 저장하지 않는다. 내용이 달라지면 새 버전으로 추가하며 기존 보드와 편집자 가정은 수정하지 않는다. 같은 디렉터리의 임시 파일에 쓴 뒤 교체한다.
5. 검수 시 [보관판 검산 기록](playtest.md)와 서비스별 항목 링크, 표기 충돌, 점수를 대조한다. 공개용 자료에는 측정 주와 GenRank.com 출처를 함께 표시한다. 검수 뒤 `node scripts/build.mjs`로 로컬 빌드를 다시 생성한다.

## 실패와 재시도

요청이 최종 실패하면 다음 질문을 조회하지 않고 이번 실행에서 수집한 판도 저장하지 않는다. 401과 403은 즉시 중단한다. 429와 서버 오류는 `Retry-After` 초를 기다린다. 대기가 60초를 초과하면 이번 실행을 중단하고 해당 시간이 지난 뒤 다시 실행한다. 응답당 제한은 10초다. 지연, 보관 응답(`X-GenRank-Stale`), 서버 오류는 최대 두 번 더 요청하며 대기 지시가 없으면 오래된 /runs 응답은 매번 60초, 그 밖에는 1초와 2초를 기다린다.

`boards.json`과 `live.json` 중 하나가 손상되면 갱신을 중단하고 정상적으로 읽은 파일의 판과 최신 주차를 기준으로 상태를 기록한다.

`data/status.json`의 `state`는 추가 성공 시 `updated`, 동일한 판 재검증 시 `verified`, 새 판 없이 보관판 유지 시 `retained`, 이용 가능한 판이 없으면 `unavailable`이다. `week`는 이용 가능한 최신 측정 주이며 `message`는 화면용 안내다. 상태 파일을 쓸 수 없거나 이용 가능한 판이 없으면 종료 코드는 1이다.


`npm run weekly`는 갱신 뒤 빌드까지 실행한다. `updated`와 `verified`이면 종료 코드는 0이다. `retained`나 `unavailable`이면 상태를 화면에 반영하고 1로 종료한다. 자료가 손상돼 빌드 자체가 실패하면 기존 배포본을 유지한다. 인증된 로컬 환경에서만 실행하며 자동 배포는 하지 않는다.

## 원본과 편집 가정 분리

빌드는 data/editorial.json의 질문·주차·판본에 해당하는 보관판을 찾는다. 해당 판과 API의 여섯 서비스별 항목 주소가 전부 일치하면 검토한 두 쌍의 주소를 API ID에 연결한다. 달라진 항목이 있으면 자동으로 같은 사람으로 간주하지 않는다. 실측 파일의 원래 식별자와 전체 집계는 바꾸지 않는다.
