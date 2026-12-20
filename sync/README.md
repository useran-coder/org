# HUB 조직도 자동 반영

조직 자료의 원본은 **HUB 조직도**(https://hub.dbang.co.kr/org-chart) 입니다.
이 저장소의 `index.html` 안 `<script id="seed">` 가 화면에 그려지는 자료입니다.

## 파일
| 파일 | 하는 일 |
|---|---|
| `hub-extract.js` | HUB 조직도 **화면에서** 실행해 조직·구성원을 JSON 으로 뽑음 |
| `hub2seed.js` | 그 JSON → 조직도 자료로 변환 (브라우저·Node 공용, `index.html` 안에도 같은 내용이 들어 있음) |
| `apply.js` | `index.html` 의 자료를 새 자료로 바꿔 씀 (바뀐 게 없으면 손대지 않음) |

## 자동 업데이트 (예약 작업)
1. 크롬에서 `https://hub.dbang.co.kr/org-chart` 를 연다 (HUB 로그인 상태 필요).
2. `hub-extract.js` 내용을 그 화면에서 실행해 결과 JSON 을 받는다.
3. 저장소를 내려받아 `node sync/apply.js hub.json` 실행.
4. `CHANGED` 가 나오면 커밋·푸시 → 1~2분 뒤 https://useran-coder.github.io/org/ 에 반영.
   `NOCHANGE` 면 아무것도 하지 않는다.

## 손으로 반영
조직도 화면 → [파일 ▾] → **HUB 조직도에서 가져오기** → 즐겨찾기 단추로 복사 → 붙여넣기 → [반영하기].

## 원칙
- 색·메모·배치·보좌조직(윤리감사실) 설정은 **그대로 둡니다**. 이름·직급·직책·소속·정원만 HUB 를 따릅니다.
- HUB 의 정원 숫자는 하위 조직을 포함한 값이라, 직속 정원 = 전체 − 하위 합계 로 계산합니다.
- 같은 사람이 두 곳에 있으면(겸직) 마지막 한 곳에서만 인원으로 셉니다.
