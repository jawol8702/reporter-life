# 마지막 두 장

교실에서 시작하는 AI 읽기 퍼즐. 한 질문에 답한 여섯 서비스의 기록을 두 장까지 줄이면서 서로 다른 이름을 가장 많이 남긴다. 이때 무엇이 사라졌는지 찾아보고 동일인의 표기를 묶을지 직접 판단한다.

## 5분 수업에서 쓰는 법

첫 판에서 서로 다른 이름이 가장 많이 남는 두 장을 찾는다. 결과의 **다음 도전 · 정약용 지키기**에서 한 장으로 지키는 경우와 두 장으로 지키는 경우를 비교한다. 다른 이름을 선택해도 된다. 친구에게 보낼 때는 판과 지키려는 이름만 링크에 실린다.

12월 27일 원본에서 정약용을 꼭 남기면 가능한 최대 항목 수가 한 장은 9개에서 5개, 두 장은 13개에서 12개로 바뀐다. 표기 두 쌍을 묶는 가정에서는 12개를 모두 보존할 수 있다. **4 → 1 → 0은 조건으로 인해 줄어든 항목 수**다. 모든 판에서 지킬 이름을 선택하고 두 장일 때의 차이를 예상할 수 있다. 같은 인물인지 직접 판단하고 원본 페이지를 근거로 남긴 뒤 판단 카드를 인쇄하거나 텍스트로 저장한다. 작성한 문장은 서버에 보내지 않는다.

## 실행

Node.js 26에서 추가 설치 없이 다음 명령을 프로젝트 루트에서 실행한다.

```sh
npm test
npm run build
```

outputs/Last-Two-Pages.html을 열면 오프라인으로 동작한다. 배포용 결과는 dist/ 전체다. 웹 경로를 로컬에서 볼 때는 Python 3이 설치된 환경에서 다음 명령을 실행하고 http://127.0.0.1:8080/ 을 연다. 서버는 Ctrl+C로 종료한다.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Windows PowerShell에서 웹용으로 다시 빌드할 때는 아래 예시의 도메인을 승인받은 실제 도메인으로 바꾼다. 정적 호스팅 루트를 dist/로 정한다. 이 명령은 로컬 파일만 만든다. 도메인 뒤에 프로젝트 하위 경로도 붙일 수 있다.

```powershell
$env:SITE_ORIGIN = "https://example.org"
node scripts/build.mjs
```

새 빈 작업 디렉터리에서 빌드한다. 이전 dist/를 재사용하면 더는 발행하지 않는 파일이 남을 수 있다. 배포 전 sitemap.xml, robots.txt, 404.html과 검색·공유 페이지를 확인한다. 호스팅의 404 경로는 404.html로 연결한다. 일부 메신저의 SVG 미리보기 지원은 미확인이다.

## 재현과 근거

출처: [GenRank.com 역사 질문](https://www.genrank.com/ko-kr/q/historical-best-general) · [과학 질문](https://www.genrank.com/ko-kr/q/science-best-general) · [API](https://www.genrank.com/data/api)

data/boards.json은 날짜별 공개 화면의 항목을 대조해 만든 세 보관판이다. 같은 상세 페이지의 slug를 로컬 ID로, archive-A 등을 자료 내 서비스 기호로 쓴다. 서비스 답변 전문, 순위, 점수는 포함하지 않는다. 호칭을 줄였고 서로 다른 페이지의 동명 표기에는 번호를 달았다. 질문 링크는 최신 주로 바뀔 수 있다. 과학자 기록은 AI가 언급한 이름이며 실제 후보 여부를 나타내지 않는다.

- 첫 판에서 A·C·D·F 제외 → B와 E 봉인 → 10/10. C와 D만 남기면 5/10.
- 두 번째 판에서 A·B·D·F 제외 → C와 E 봉인 → 13/14. 빠진 정약용을 눌러 D를 확인한다. 같은 이름 묶기 → 11/12. 한 장 바꾸기 → CD 12/12. 원본으로 복귀해 차이를 설명한다.
- 과학 판은 DE가 11/11이다. 판 선택은 상단 장 제목에서, 인쇄는 활동지에서 한다.

src/round.mjs가 63개 부분집합과 15개 조합을 계산한다. src/play.mjs가 제외, 취소, 교대, 봉인 상태를 다룬다. src/page.mjs와 src/ui.mjs가 화면과 인쇄, 입출력을 담당한다. data/editorial.json은 두 번째 보관판의 수동 판단 근거다. 테스트가 실제 판의 규칙과 대조한다. scripts/build.mjs는 정적 HTML과 한 파일 체험판을 생성한다.

## 운영 입력과 공개 전 확인

[갱신 절차](docs/api.md)에 따라 인증이 구성된 비공개 환경에서만 npm run refresh를 실행한다. scripts/genrank.mjs에서 GET /api/v2/runs, GET /api/v2/questions/{slug}/results를 사용한다. scripts/refresh.mjs는 검증된 새 판을 data/live.json에 별도 보관한다. 검토 후 재빌드하면 보관소에 표시된다. 정상 데이터가 없으면 data/status.json에 상태를 남긴다. 파일 자체가 손상되면 이전 배포를 유지하고 정상 사본을 복원한 다음 다시 빌드한다.

실제 인증 응답과의 대조는 미완료다. 공개 전 날짜별 응답의 서비스명, 주차, 항목 ID와 원본 경로, 사용 조건을 검토한다. 동일성이 달라지면 보관판과 운영판을 구분한다. 키, 실응답 원문, 로그는 저장소에 넣지 않는다.

추가 브라우저 검증은 Python Playwright와 Chrome이 설치된 환경에서 빌드 후 python tests/browser.py, python tests/challenge.py, python tests/share.py 순서로 실행한다. 테스트 중 로컬 임시 포트만 사용한다. [검증 기록](docs/playtest.md).
