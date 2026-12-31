# 역량 테스트 후보 목록 (개발 전 검토용)

작성일 2026-12-22 · 상태: **방향 확정 (2026-12-22)**, **출제 규칙 확정 (2026-12-28, §7)** — 공통 묶음·개발 순서·전맹 제외·출제 근거 위치는 확정, 개별 테스트 세부는 만들 때 정한다

반응속도(rt-v1) 외에 어떤 테스트를 만들지 정하기 위한 후보 목록이다.
확정된 항목만 SYSTEM_SPEC §4 로 옮기고, 그때 테스트 id·PROTOCOL 버전을 붙인다.

---

## 0. 고르는 기준

### 0-1. 틀: "자극 받기 → 판단하기 → 입력하기"

Yuan·Folmer·Harris(2011)는 게임 상호작용을 세 단계로 나누고, 장애가 어느 단계를
막는지로 접근성 문제를 분류한다. 이 도구도 같은 틀로 테스트를 고른다.

| 단계 | 게임에서 | 막히는 경우 | 이 목록의 묶음 |
|---|---|---|---|
| 자극 받기 | 적이 보인다, 발소리가 들린다 | 시각·청각 | V·H |
| 판단하기 | 쏠지 말지, 어느 버튼인지 | 인지·주의·기억 | K |
| 입력하기 | 조준, 연타, 동시 누르기 | 지체·뇌병변 | M |

### 0-2. 진단명이 아니라 "기능"으로 출제한다

등록 장애유형만으로는 무엇이 어려운지 알 수 없고(같은 뇌병변장애라도 조작이 어려운
사람과 시야가 좁은 사람이 다르다), 미등록 참여자는 유형 자체가 없다.
그래서 **3단계에서 받은 "어려움(aspects)" 값이 출제 기준**이고, 등록 유형은
어려움 항목을 비워 둔 경우의 보조 기준으로만 쓴다. WHO ICF(2001)가 장애를
진단명이 아니라 신체 기능·활동 단위로 기술하는 것과 같은 방식이고,
Wobbrock 외(2011) "능력 기반 설계(Ability-Based Design)"의 출발점이기도 하다.

### 0-3. 거르는 조건 (후보가 이 중 하나라도 걸리면 빼거나 바꾼다)

1. **게임 동작과 직접 이어지는가.** 임상적으로 의미 있어도 게임 동작에 대응하지
   않으면 뺀다.
2. **키보드·마우스·보정 안 된 모니터·스피커에서 의미 있는 값이 나오는가.**
   시력(logMAR)·청력(dB HL)처럼 절대 단위가 필요한 측정은 불가능하다.
   대신 **"이 화면, 이 스피커에서"의 상대값**을 잰다. 참여자는 같은 화면 앞에서
   게임을 하므로 오히려 생태학적으로 타당하다 (아래 0-4).
3. **진단처럼 보이는 것은 문제 삼지 않는다 (2026-12-22 결정).** 수치 기록이 목적이므로
   청력·시력처럼 검사 성격이 짙은 과제도 쓴다. 다만 결과·판정을 참여자 화면에
   보여주지 않는 원칙은 그대로다.
4. **안전.** 측정하려고 증상을 유발하는 자극은 쓰지 않는다. 광과민(점멸·패턴),
   감각 과민, 공포증은 **측정 대상이 아니다** (자가보고로만 받는다).
5. **시간.** 테스트 1개 3~5분, 1인 전체 30분 이내 (§5 출제 규칙).
6. **라이선스.** 표준 도구의 **패러다임(과제 구조)만** 차용하고, 상용·저작권
   도구 자체(Ishihara 도판, Pelli-Robson 차트, MNREAD 문장, UFOV, NIH Toolbox,
   CPT-3 등)를 복제하지 않는다.

### 0-4. 화면 크기·거리를 보정할지

웹에서 시각도(°)를 재려면 카드 대조로 화면 배율을, 맹점 위치로 시청 거리를
추정하는 "가상 턱받침"이 쓰인다(Li 외 2020, jsPsych `virtual-chinrest` 플러그인).
처음 권장은 "보정하지 않는다"였다 — 카드를 대는 단계가 부담이고, 게임도 같은
화면·거리에서 하므로 px 값이 곧 게임 조건이라는 이유였다.

**결정 (2026-12-24): 자극은 보정하지 않되, 시각 테스트 앞에서 한 번 기록한다**
(SYSTEM_SPEC 4-0 "화면 맞추기"). 글자 크기 결과를 참여자끼리 비교하려면 보는 거리가
필요하고, 기기사양의 3구간 거리·모니터 크기 구간으로는 너무 거칠다는 판단이다.
- 카드 대조는 넣는다 (건너뛸 수 있다). 화면 배율·브라우저 확대까지 한 번에 반영된다
- 맹점으로 거리 재기는 뺀다. 중심 시력 손실·눈떨림·응시가 어려운 참여자는 할 수 없다.
  거리는 몸 기준(손바닥·손끝이 화면에 닿는지)으로 고르고, 자로 잰 값을 알면 cm 로 받는다
- 자극 크기는 여전히 px 고정. 보는 각도로의 환산은 시스템 B 가 한다

---

## 1. 공통 — 모든 참여자 (기준선)

장애 여부와 관계없이 같은 값을 재 두어야 시스템 B 에서 집단 간 비교가 된다.

| id(안) | 테스트 | 게임 대응 | 주요 측정값 | 근거 |
|---|---|---|---|---|
| C1 | **단순 반응속도** ✅ 구현됨 | 갑자기 나타난 적, QTE | 중앙값 RT, 오반응 | rt-v1 |
| C2 | **선택 반응속도** ✅ 구현 (`crt-v2`, 단독 화면 — 반응 키가 아닌 키도 틀림으로 셈) (영문·숫자 34개 키 중 무작위, 연습 3 + 본측정 10) | 상황마다 다른 버튼, QTE | 중앙값 RT, 오답률, C1 과의 차이(불확실성 비용) | Hick 1952, Hyman 1953 |
| C3 | **포인팅** ✅ 구현 (`pt-v1`, 단독 화면 — "조준 클릭", 표적 96·32px × 13회) | 조준, UI 클릭 | 처리량(bits/s), 오류율, 커서 경로 지표 | Fitts 1954, ISO 9241-411, Soukoreff & MacKenzie 2004 |
| C4 | **동시 입력** ✅ 구현 (`kc-v2` "키 조합" 1부, 단독 화면) (2·3키, 키+마우스, 한 키를 누른 채 다른 키) | 달리며 점프, Shift+이동 | 성공률, 누름 시점 차이(ms), 유지 실패 | Trewin & Pain 1999 (아래 M3) |
| C9 | ~~마무리 반응속도~~ ✖ 만들지 않음 (2026-12-29) | 장시간 플레이 | — | 아래 메모 |

- **C3 포인팅이 가장 중요하다.** 운동장애 HCI 연구에서 가장 많이 검증된 과제이고,
  처리량은 기기·사람 사이 비교가 되는 단일 지표다. 클릭 위치만이 아니라 **커서
  궤적**을 남기면 떨림·과도한 수정 이동·목표 근처 머뭇거림을 따로 볼 수 있다
  (Keates 외 2002, MacKenzie 외 2001). 표적 크기·거리는 화면 px 로 고정한다.
- **C3 는 원형(ISO) 그대로 두고, 무작위로 나타나는 표적은 V4 에서 클릭으로 잰다
  (2026-12-22 결정).** 위치·크기가 무작위면 "찾기"가 섞여 ① 국제 표준 처리량(속도·정확도
  전략과 무관한 값, 외부 연구·보조기기 간 비교)을 낼 수 없고 ② 못 찾아서인지 못 옮겨서인지
  가를 수 없다. C1(예측 가능)·C2(예측 불가) 짝처럼 C3(예측 가능 조준)·V4(예측 불가 조준)를
  짝으로 두어, 둘의 차이로 "찾는 비용"을 본다.
- **C4 동시 입력**은 사용자가 "앞으로 모든 테스트에서 동시 입력도 재야 한다"고 한
  항목이다. 별도 표준 검사는 없고, Trewin & Pain(1999)이 보고한 운동장애 키보드
  오류 유형(조합키 누락, 길게 눌림, 인접 키 오입력)을 과제로 옮긴다.
- **C2 는 시각·운동 양쪽에 맵핑한다 (2026-12-22 결정).** 글자를 바로 알아보지 못하는
  문제(시각)와 제때·정확히 누르지 못하는 문제(운동)가 합쳐진 값이다. 자판 위치는 안다고
  전제한다(따로 묻지 않는다). 원인은 시스템 B 에서 C1 과의 차이, 틀린 키의 종류(옆 키 =
  운동 / 모양이 비슷한 키 = 알아보기), 시각·운동 전용 테스트와 함께 가린다.
  단, 한 번에 키 하나라서 손을 뻗는 거리나 한 손 사용의 어려움은 드러나지 않는다.
  그래서 키보드 구역(손·줄)별 통계는 뺐고, 그쪽은 **한 키를 누른 채 다른 키 누르기**
  (C4·M3)와 **떨어진 키 연달아 누르기**(M6)로 잰다.
- **C9 는 만들지 않는다 (2026-12-29 결정).** C1 을 세션 끝에 다시 해 피로를 값으로 남기려 했으나
  ① 끝에서는 익숙해져 빨라지는 효과와 지쳐 느려지는 효과가 섞여 차이를 피로로 읽을 수 없고
  ② 출제 조합에 따라 세션 길이가 약 6~36분으로 달라 참여자끼리 비교하기 어렵고
  ③ 10회 중앙값의 흔들림이 기대하는 차이만큼 크다. 대신 지속 집중(K3, 1분 단위 변화)·테스트별
  끝난 시각·다시 시작한 횟수·건너뛴 이유·체력 묶음 자가보고로 본다. 처음 적었던 근거
  (Basner 외 2011)는 K3 의 근거이지 "세션 끝에 다시 재기"의 근거가 아니었다

---

## 2. 조작 (M) — 지체·뇌병변 / 어려움 "조작"

| id(안) | 테스트 | 출제 조건 (aspects) | 주요 측정값 | 근거 |
|---|---|---|---|---|
| M1 | **연타** ✅ 구현 (`tap-v1`, 단독 화면) (10초 1회) + **지속 연타** (30초 1회, 사이 5초 쉼) — **스페이스바 고정** (2026-12-22: 게임 연타에서 가장 흔하고, 넓어서 엄지·손바닥으로도 누를 수 있고, 다른 키와 간섭이 적다) | rapidPress, fatigue, fingerStrength | 초당 횟수, 간격 변동, 후반 감소율 | Finger Tapping Test (Halstead-Reitan; Reitan & Wolfson) |
| M2 | **누르고 있기 + 신호에 떼기** ✅ 구현 (`hr-v1`, 단독 화면: 막대가 4초 동안 차서 "떼기" 칸에 닿으면 바로 떼기, 연습 1 + 3회) — 유지는 합격 기준 없이 **4초까지 유지한 시간**을 연속값으로 잰다 (2026-12-22: 유지 시간 기준은 표준이 없다. 3초 → 5초 → 4초로 정했다. 짧은 길게 누르기를 여유 있게 덮되 한 회 체감이 너무 길지 않게 한 절충이고, 지구력·피로는 M1 30초가 본다. 판단 기준은 시스템 B 에서 게임별 요구 시간에 맞춰 정한다) | fingerStrength, involuntary | 끝까지 버틴 회 수, 누르고 있던 시간, 다 찬 뒤 떼기까지 걸린 시간 | Xbox Accessibility Guidelines(입력: 길게 누르기 대체 요구) |
| M3 | **동시 입력 심화** ✅ C4 와 함께 구현 (3키·먼 2키 — 게임에서 많이 쓰는 조합 12종을 한 번씩) | simultaneous, oneHandUnusable | 조합별 성공률, 시점 차이 | Trewin & Pain 1999 |
| M4 | **표적 따라가기** ✅ 구현 (`trk-v1`, 상하좌우로 움직이는 지름 40px 원, 연습 10초 · 느림 30초 · 빠름 30초) | tremor, preciseAim, involuntary, 기타 | 평균·RMS 오차, 원 안 비율, 지연, 지연을 뺀 오차, 10초 구간별 오차, 경로 비율 | Jones 외 1996 원문에서 미리 보기 없는 따라가기·평균 오차·지연·0.21Hz 대역 확인 (2026-12-29). 상하좌우·속도 두 단계·30초·원 크기는 정함. 추적 과제(Poulton 1974), 조향 법칙(Accot & Zhai 1997) |
| M5 | **정밀 조작** ✅ 구현 (`prc-v2`, 1부 작은 표적 25·15·10px × 9 · 2부 더블클릭 60·25·10px × 4 (1·2부 위치는 흩어진 고정 배치, 거리 80~320px) · 3부 끌어 놓기 칸 여유 40·20·10px × 4, 성공할 때까지·10초 제한, 부분별 건너뛰기) | tremor, preciseAim, involuntary, 기타 | 크기별 성공 수·한 번에 성공한 수·걸린 시간, 미끄러짐, 더블클릭 간격·사이 이동, 끄는 도중 놓침 | Gajos 외 2008·2007 (SUPPLE++ 능력 측정 과제) 원문에서 과제·크기·성공 규칙 확인 (2026-12-29). 더블클릭 0.5초·끌기 가운데 크기·회차 수는 정함. Trewin & Pain 1999 (⚠️ 원문 미확인) |
| M7 | **타이밍 예측** (움직이는 표시가 목표 지점에 올 때 누르거나 떼기 — 모아 쏘기·리듬·QTE 게이지) — 보류 | 맵핑 때 결정 | 부호 있는 오차(이르면 −, 늦으면 +) | 동시성 예측 과제 (Bassin 타이머 계열) |
| M6 | **떨어진 키 연속 입력** ✅ 구현 (`kc-v2` "키 조합" 2부) (짧은 시간 안에 멀리 떨어진 키 2~3개를 차례로) | oneHandUnusable, rapidPress | 키 사이 간격(ms), 순서 오류, 키 거리별 간격 | 표준 검사 없음 — Trewin & Pain 1999 의 오류 유형(인접 키 오입력)을 과제로 옮긴다 |

- Gajos·Wobbrock·Weld(2008)의 SUPPLE++ 는 **포인팅·드래그·목록 선택·여러 번 클릭**
  네 과제로 운동장애 사용자의 능력을 한 번 측정하고, 그 값으로 인터페이스를 맞춤
  생성해 속도 26% 향상·오류 73% 감소를 보였다. 이 도구의 C3·M5 구성이 사실상
  같은 설계이므로 **가장 가까운 선행 사례**로 삼는다.
- 마우스 대체 기기(트랙볼·헤드 마우스·아이트래커)도 같은 과제를 그대로 한다.
  기기는 기기사양 단계 값으로 구분해 분석한다.
- **M2 에서 "구간 맞춰 떼기"를 뺀 이유 (2026-12-22)**: 처음에는 막대가 표시 구간에 왔을 때
  떼는 2부를 두었다. 하지만 그 오차에는 시각 추적·도착 시각 예측·떼기 제어가 섞여 무엇
  때문인지 알 수 없고, 운동 요소인 떼기 제어는 "다 차면 바로 떼기"의 걸린 시간이 이미 잰다.
  타이밍 예측은 M7 후보로 따로 두고 맵핑 때 필요하면 설계한다.
- **legs**(다리·발)는 키보드·마우스 고정 조건에서 잴 방법이 없다 → 측정하지 않음.

---

## 3. 시각 (V) — 시각장애 / 어려움 "보는 것"

**전맹(blind)은 테스트 대상에서 제외한다 (확정).** 전맹 참여자는 3단계(장애 정보)
까지 입력하고 그 내용만 제출한다 — §7-1. 소리만으로 하는 대체 테스트는 만들지 않는다.

| id(안) | 테스트 | 출제 조건 | 주요 측정값 | 근거 |
|---|---|---|---|---|
| V1 | **알아볼 수 있는 최소 크기** ✅ 구현 (`see-v2`, "안 보여요" 선택 포함, "보기 테스트" 1부분: 글자 대신 'C' 모양 고리, 5~200px, 최대 14회) | lowVision, smallText, diplopia | 정확히 읽은 최소 px, 그 크기에서의 읽기 속도 | MNREAD 패러다임 (Legge 외 1989) |
| V2 | **밝기 차이 구분** (배경 위 대상 대비를 낮춰 가며) ✅ 구현 (`see-v2`, "보기 테스트" 2·3부분: 어두운 바탕·밝은 바탕, 150px 고리, 각 최대 14회) | lowContrast, glare, lowVision | 구분 가능한 최소 대비 (어두운·밝은 배경 각각) | Pelli-Robson (Pelli 외 1988), FrACT 대비 검사 (Bach 1996) |
| V3 | **게임 색 쌍 구분** (빨강/초록 팀색, 체력바 등) ✅ 구현 (`col-v1`, "색 구분 테스트": 테두리 없는 모자이크 판에서 다른 영역 찾기, V3-1 19회 + V3-2 녹색약용 보정 화면 9회) | colorVision | 쌍별 정답률·RT | 색각 이상 시뮬레이션 모델 (Machado 외 2009), Cambridge Colour Test |
| V4 | **주변 시야 탐지 + 무작위 표적 클릭** ✅ 구현 (`vf-v1`, 단독 화면 "표적 찾기": 8방향 × 2거리 = 16회, 대각선은 화면 모서리 쪽, 96·32px) (화면 어디든 크기도 제각각인 표적이 나타나면 찾아서 클릭. 모든 참여자에게 같은 순서) | peripheralLoss, hemianopia, centralLoss, oneEyeBlind | 위치별(좌·우·상·하·거리) 탐지율, 움직이기 시작까지 시간(찾기·반응), 이동 시간, C3 와의 차이 | UFOV (Ball 외 1988) |
| V4-2 | **보이는 범위** ✅ 구현 (`fe-v2`, 움직이는 점 시야 검사: 12방향 + 다시 재기 4 + 반응시간 4, 점 16px · 190px/초, 두 눈) (2026-12-24 추가 — 시야장애 참여자는 자기 시야가 어디까지인지 말로 전하기 어렵다) | peripheralLoss, hemianopia | **보이는 화면 면적 비율**, 쪽별 비율, 방향별 경계(px·가장자리 비율, 각도는 참고값), 다시 잰 값 차이. 시야 전체가 아니라 화면 안에서 보이는 범위. 중심 결손은 재지 않는다 — 그런 참여자가 나타나면 전용 프로그램을 따로 만든다 (2026-12-24) | 반자동 운동 시야 검사 (Bjerre 외 2014; Grobbel 외 2016), 점 크기 Goldmann III (Swanson 2013) |
| V5 | **시각 탐색** (여러 물체 중 표적 찾기) ⏸ 보류 (2026-12-23) | manyElements, lowVision | 방해물 수에 따른 RT 기울기 | 특징 통합 이론 (Treisman & Gelade 1980) |
| V6 | **움직이는 여러 대상 추적** ⏸ 보류 (2026-12-23) | nystagmus, manyElements | 추적 가능 개수, 정답률 | MOT (Pylyshyn & Storm 1988) |
| V7 | **게임 글씨 크기·진하기** ✅ 구현 (`txt-v4`, "글자 보기 테스트": 슬라이더·− + 버튼 조절 — 겨우·편하게 읽히는 크기 4회, 바탕 3종에서 겨우 읽히는 진하기 6회, 같은 크기에서 표시 방식 4종 짝 비교 — 두 크기 × 6쌍 12회) | smallText, lowVision, lowContrast, glare | 기준별 글자 px, 바탕별 대비(%·대비비), 방식별 선호 | 조절법(심리물리 조절법), MNREAD 의 임계 글자 크기 개념 (Legge 외 1989) |

- **V1·V2 는 'C' 모양 고리(란돌트 고리) 하나로 묶었다** (2026-12-23). 글자를 쓰면 읽기 능력·
  언어가 섞이고, 같은 자극·같은 답 방식이면 크기와 대비를 한 시리즈로 이어 할 수 있다.
  MNREAD 의 읽기 속도는 재지 않는다. 하한(화면이 그릴 수 있는 한계)에서 4번 연달아 맞히면
  "화면 한계까지 보임"으로 끝낸다 — SYSTEM_SPEC 4-9
- **V7 은 V1 과 따로 둔다** (2026-12-23). 고리는 눈의 해상력, 글자는 실제 한글 글씨다 — 한글은 획이
  촘촘해 고리보다 커야 읽히므로 고리 결과로 "글씨 크기를 몇으로"에 답하기 어렵다. 처음엔 비슷한 글자 넷 중
  고르기로 만들었다가 "핵심은 얼마나 커야 보이느냐"라는 피드백으로 슬라이더 조절로 바꿨다. 참여자 판단이라
  성향이 섞이지만, 겨우·편하게 두 기준과 양방향 조절로 보완한다 — SYSTEM_SPEC 4-11
- **V5·V6 은 보류한다** (2026-12-23). V4 가 "어디에 나타난 것을 찾는가"를 이미 재고,
  V5·V6 은 인지 부담이 커서 시각 결손과 주의 능력을 가르기 어렵다. 1차 파일럿 뒤 다시 본다
- **V3 은 색각 검사가 아니다.** Ishihara 도판은 저작권 도구이고, 보정 안 된
  모니터에서는 진단 정확도도 없다. "게임에서 자주 쓰는 색 쌍을 이 화면에서
  구분하는가"만 잰다. 색 이름이 아니라 **테두리 없는 두 영역을 가르는지**를 본다 —
  게임에서는 "여기부터 다른 영역"을 알아채는 게 중요하다 (2026-12-23). 밝기는 같게 맞추고
  조각마다 흔들어 밝기로는 못 고르게 했다. 어두운 장면 조건을 함께 둔다
- **V3 를 게임에 더 가깝게 — 두 부분 추가** (2026-12-23, 2026-12-24 둘 다 남기기로 확정). 게임에 맞춘 표준 색 검사는 없다(알려진 색 검사는
  진단용이고, 게임 쪽에는 "색만으로 정보를 주지 말라"는 제작 지침만 있다). ① **작은 표시 찾기**: 작은 물체일수록
  색 구분이 어렵다는 점을 반영 (미니맵 점·이름표) ② **색 변화 알아채기**: 색이 바뀌는 순간에 반응 (공격 예고).
  둘 다 만들어 직접 해 본 뒤 둘 다 남겼다 — SYSTEM_SPEC 4-10
- **V3-2 는 색약 보정(필터)이 실제로 도움이 되는지 보는 비교**다. 녹색약용 보정 하나로 고정하고,
  파랑·노랑 또는 대부분의 색이 어렵다고 답한 참여자에게는 내지 않는다 — SYSTEM_SPEC 4-10
- **V4 는 반맹·터널 시야 참여자에게 가장 직접적인 값**이다(미니맵·측면 적 인지).
  UFOV 원본은 상용 제품이므로 과제 구조만 쓴다. 반응은 키가 아니라 **표적 클릭**으로
  해서 게임의 "불쑥 나타난 적 조준"에 맞춘다. 커서 경로에서 움직이기 시작한 시점을 잡아
  찾기·반응 시간과 옮기기 시간을 나눠 남긴다. 시각·운동 양쪽에 걸친 값이다.
- Green & Bavelier(2003, Nature)가 액션 게임 경험과 시각 주의의 관계를 보일 때
  쓴 과제가 UFOV·플랭커·주의 깜빡임 계열이다. **V4·V5·K1 은 게임 연구에서
  이미 쓰인 조합**이라는 근거가 된다.
- 시각 자극은 모두 stimulus.css 고정값 원칙을 따른다. V2 는 대비가 곧 측정값이므로
  특히 테마·고대비 모드의 영향을 받으면 안 된다.

---

## 4. 청각 (H) — 청각장애 / 어려움 "듣는 것"

### 4-1. 원칙 (확정 2026-12-22)

- **청력 수치(dB HL)는 재지도, 입력받지도 않는다.** 보정 안 된 기기로 잰 dB 는
  참여자끼리 비교할 수 없고, 외부 앱·병원 결과 입력도 하지 않기로 했다.
- **평소 게임하는 듣기 방식 그대로 한다** (안경 쓰고 재는 교정시력과 같은 취지).
  스피커, 이어폰·헤드폰, 보청기 블루투스 연결, 인공와우에 헤드폰 등 무엇이든 된다.
  대신 무엇으로 들었는지 기록한다.
- 그래서 값은 dB HL 이 아니라 **비율·차이·같은 사람 안의 상대값**이다.
  보청기·인공와우가 소리 크기를 바꿔도 비율과 차이는 덜 흔들린다.
- 일반 헤드폰을 전제로 하는 헤드폰 확인 과제(Woods 2017 등)는 쓰지 않는다.
  보청기 스트리밍·인공와우 사용자가 통과하지 못할 수 있다. 좌우가 필요한 H2 앞에서만
  "왼쪽 소리 / 오른쪽 소리가 각각 따로 들리나요"를 간단히 확인한다.
- **전농(deaf)** 참여자에게는 H 묶음을 내지 않는다. 자막 읽기(K6)가 그 역할을 한다.

### 4-2. 청각 묶음 시작 전 — 기준 크기 맞추기와 듣기 방식 기록

1. 게임 효과음 같은 기준음을 반복 재생하고 "편하게 잘 들리는 크기로 맞춰 주세요"
   (기기 음량으로 맞춘다). 맞춘 뒤에는 청각 테스트가 끝날 때까지 바꾸지 않는다.
2. 듣기 방식(지금 소리가 들어오는 경로)을 고른다: 스피커 / 이어폰·헤드폰 / 보청기에 연결 /
   인공와우에 연결 / 기타. 좌우는 묻지 않는다 — 어느 귀가 들리는지, 어느 쪽에 보청기·인공와우를
   쓰는지는 3단계 장애정보에 이미 있다 (2026-12-23). 한쪽 청취여도 시리즈를
   그대로 내고, 할 수 없는 부분은 참여자가 건너뛴다 (§7, 2026-12-28).
3. 이후 모든 소리는 **이 기준 크기를 0 dB 로 놓고 그보다 작게만** 낸다.
   → 값의 단위는 "기준 크기 대비 dB". 기준보다 크게 내는 일이 없으므로 큰 소리로
   인한 위험도 없다.

### 4-3. 테스트와 수치화

| id | 테스트 | 출제 조건 | 참여자가 하는 일 | 대표 수치 | 같이 남기는 값 |
|---|---|---|---|---|---|
| H1 | **소리 반응속도** ✅ 구현 (`srt-v1`, 청각 시리즈 1부분 — 연습 2 + 8회) | hardOfHearing, hearingAid, cochlearImplant, tinnitus | 소리가 나면 아무 키나 누름 (C1 과 같은 구조) | 반응시간 중앙값 (ms) | 놓친 횟수, **C1(시각) 대비 차이**, 소리 4종(둥·띵·삐·칙, 크기 고정)별 중앙값 |
| H2 | **소리 방향** ✅ 구현 (`sdir-v1`) | direction, oneSideDeaf | 소리가 왼쪽이면 ←, 오른쪽이면 → (마우스 왼쪽/오른쪽 버튼도) | 좌우 정답률 (%) + **구분 가능한 최소 좌우 차이 (dB)** | 왼쪽·오른쪽 정답률 따로 (한쪽 쏠림) |
| H3 | **효과음 구분 (소음 없이 → 소음 속)** ✅ 구현 (`sfx-v1`, 두 부분) | noiseMix, hardOfHearing, tinnitus | 들린 효과음을 3개(↗ 올라가는 · ↘ 내려가는 · •• 두 번 울리는) 중에서 고름. 소음 없는 블록 뒤에 소음 속 블록 | **SNR 역치 (dB)** — 소음 속 블록. 낮을수록 잘 듣는 것 | **소음 없을 때 정답률** (소리끼리 구분 자체가 되는지), 효과음별 정답률 |
| H4 | **높낮이별 작은 소리** ✅ 구현 (`qtone-v1`) | hardOfHearing, tinnitus | 끊어 울리는 소리(삐-삐-삐)가 들렸으면 아무 키 | 주파수별(500·1k·2k·4k Hz) **기준 대비 들리는 최소 크기 (dB)** | 주파수 사이 모양 (예: 고음만 크게 떨어짐) |

**시리즈와 횟수 (2026-12-23)** — H1~H4 는 테스트 하나로 끊지 않고 이어서 한다 (SYSTEM_SPEC 4-7).
전체 시간을 약 5분으로 맞추려고 횟수를 줄였다.

- H1: 연습 2 + 8회 (소리 4종 × 2)
- H2: 연습 2회는 한쪽 귀에만 나는 소리 (좌우 확인 문항을 대신한다 — 모노 스피커면 여기서 드러난다).
  본측정은 처음엔 크게 움직여 역치 근처로 빨리 가고, 2번 맞히면 줄이고 1번 틀리면 늘린다.
  반전 4번에서 끝내고 마지막 2번 평균. 약 10~12회, 최대 14 (시연 뒤 24 → 14 로 줄임)
- H3: **소음 없는 블록**(고정 회차, 정답률)과 **소음 속 블록**(계단법, 반전 4번·마지막 2번 평균, 약 12~13회·최대 16 — 시연 뒤 26 → 16)을
  나눈다. 블록 사이 안내 카드로 "이번엔 소음 속에서"를 분명히 알린다. 조용할 때도 틀리면 소리끼리 구분이
  어려운 것(인공와우에서 흔하다)이고, 조용할 때 맞히고 소음 속에서 틀리면 소음 문제다. 회차마다 잡음 2.8초,
  효과음은 잡음 1.5초 뒤, 그 뒤 1초 더 (연속 잡음은 이명·감각 과민에 부담)
- H4: 4개 주파수 (500·1k·2k·4k — 청력 평균에 표준으로 쓰는 넷). 250Hz·8kHz 는 노트북 스피커·보청기가
  제대로 못 내서 뺐다. 주파수마다 내려가며 찾는 과정을 2번만 한다. 끊어 울리는 소리는 이명과 헷갈리지 않게 하려는 것

**검토했으나 넣지 않은 청각 테스트** — 앞뒤·위아래 방향(브라우저 입체음향은 평균 귀 모양이라 정상 청력도
자주 틀린다), 말소리 알아듣기(녹음·검증·언어 능력 문제), 박자 맞추기(청력보다 타이밍 예측 — M7 과 함께 검토),
크기 변화(H2·H4 가 일부 본다)

**각 수치를 구하는 방법**

- **H1** — rt-v1 과 같은 규칙(놓침·너무 빠름 처리, 중앙값). 소리 시작 시각은 Web Audio 의
  재생 예약 시각으로 잡는다. 핵심 지표는 절대값보다 **시각 RT 와의 차이**다. 같은
  키보드로 누르므로 입력 지연이 서로 상쇄된다.
- **H2** — 좌우 음량 차이(ILD)를 크게 시작해 점점 줄이는 계단법. 75% 정도 맞히는
  지점의 좌우 차이(dB)가 역치다. 두 귀 음량 차이 자체를 보므로 전체 볼륨과 무관하다.
- **H3** — 맞히면 효과음을 작게, 틀리면 크게 하는 계단법(Levitt 1971). 효과음과
  배경음의 비율(SNR)이 오르내리다 수렴하는 값이 역치다. 숫자-소음 검사(DIN)가 보정
  없는 폰에서도 쓰이는 원리와 같다. 말소리 대신 게임식 효과음을 써서 언어·녹음
  검증 문제를 피한다.
- **H4** — 기준 크기에서 시작해 들리면 작게, 안 들리면 크게(기준 이하에서만) 하는 계단법.
  값은 "편한 크기보다 몇 dB 작은 것까지 들리나"다. **dB HL 이 아니다.** 참여자 간
  절대 비교에는 쓰지 않고, 같은 사람 안에서 주파수별 모양을 보는 데 쓴다.

**참여자 간 비교 가능성 (시스템 B 분석용)**

| 수치 | 참여자 간 비교 | 이유 |
|---|---|---|
| H3 SNR 역치 | 가능 (가장 강함) | 비율이라 볼륨·기기 영향이 작다 |
| H2 최소 좌우 차이 | 가능 | 두 귀 사이 차이라 볼륨 영향이 작다 |
| H1 시각 대비 차이 | 듣기 방식이 같은 사람끼리 | 블루투스·보청기 스트리밍은 출력 지연이 수십~수백 ms 붙는다 |
| H4 주파수별 값 | 같은 사람 안에서만 | 기기 주파수 특성이 그대로 섞인다 |

### 4-4. 환경 기록 (모든 H 테스트 공통)

- 듣기 방식, 양쪽/한쪽 (4-2)
- `AudioContext.outputLatency`·`baseLatency` (브라우저가 주는 출력 지연 추정치.
  지원하지 않는 브라우저는 빈 값), `sampleRate`
- 기준 크기를 맞춘 뒤 바꿨다고 답했는지 (테스트 끝에 한 번 묻는다)

---

## 5. 인지·감각 (K) — 지적·자폐성·정신·뇌병변 / 어려움 "인지·감각"

| id(안) | 테스트 | 출제 조건 | 주요 측정값 | 근거 |
|---|---|---|---|---|
| K1 | **누를 때와 참을 때** ✅ 구현 (`gng-v1`, Go/No-Go: 적은 쏘고 아군은 참기, 누르기 30 · 참기 10) | suddenPrompt, reactionSpeed | 잘못 누른 비율, 놓친 비율, RT | Go/No-Go — 드문 참기·빠른 진행 (Wessel 2018), 누르기:참기 2:1~4:1 (Young 외 2018). ~~Logan & Cowan 1984~~ 는 정지 신호 과제의 근거라 바꿈 (2026-12-24) |
| K2 | **방해 속 판단** ✅ 구현 (`flk-v1`, 화살표 다섯 개 중 가운데 방향, 연습 4 · 본측정 40 = 일치 20 · 불일치 20, 반응 제한 1.7초) | manyElements, suddenPrompt | 불일치 − 일치 RT 차이, 오답률 차이 | 플랭커 (Eriksen & Eriksen 1974), 화살표 방식·조건 ANT (Fan 외 2002 — 수치는 원문 확인 전), 짧은 판 NIH Toolbox (Zelazo 외 2013), 차이 값 신뢰도 한계 (Hedge 외 2018) |
| K3 | **지속 집중** ✅ 구현 (`pvtb-v2`, 3분 동안 원이 켜지면 누르기) | sustainedFocus, medication, needBreaks | 1/RT 평균, 끊김(355ms 이상), 1분 단위 변화, 너무 빠름 | PVT (Dinges & Powell 1985), 3분형 PVT-B (Basner 외 2011) — 조건·요약 값은 원문 2.2·2.3절 그대로, 반응시간 숫자 표시만 뺐다 |
| K4 | **위치 순서 기억** ✅ 구현 (`corsi-v1`, 3×3 격자, 마우스·숫자패드·QWE/ASD/ZXC, 길이 2 부터 길이마다 2회, 둘 다 틀리면 끝) | memory, learningTime | 기억 폭(span), 맞힌 회차 | Corsi 블록 (Corsi 1972). 절차는 eCorsi (Brunetti 외 2014) 원문에서 확인. Kessels 외 2000 은 원문 미확인 — 판 배치·순서 목록 대신 3×3 격자·무작위 순서 |
| K5 | **규칙 바꾸기** ✅ 구현 (`rsw-v1`, 연습 4회(두 기준 섞어서) → 색 기준 5 → 모양 기준 5 → 섞기 30, 기준 미달이면 멈춤) | learningTime, complexInstruction | 맞힌 수, 섞기 드문 기준 정답 중앙값, 전환 비용(ms), 바꾼 뒤 예전 규칙대로 고른 횟수 | DCCS — NIH Toolbox (Zelazo 외 2014, Weintraub 외 2014) 원문에서 절차 확인, 본측정은 원문대로. 연습만 원문(기준마다 4회, 최대 세 번)에서 줄였다 (2026-12-29). 낱말 예고 시간·반응 제한·회차 간격은 원문에 없어 정함. 과제 전환 (Monsell 2003) |
| K6 | **자막 읽기** ✅ 구현 (`sub-v1`, 같은 내용의 쉬운 판·어려운 판, 1부 낱말 8 · 2부 문장 8, 글마다 한 판만 — 묶음 A·B, 같은 수준 세트 셋을 본측정 시작 차례로 돌려 씀, 다 읽으면 글이 사라지고 질문 — 질문·선택지는 두 판의 낱말을 피해 제3의 말로 바꿔 씀) | difficultWords, longSentence, 청각 묶음 전체, 말하기 묶음 전체 | 부분 × 판별 정답·모르겠어요 수, 읽은 시간·글자당 읽은 시간 (정답률과 함께만 해석) | 지침: WCAG 3.1.3·3.1.4·3.1.5, COGA 4.4.1·4.4.3·4.4.5, Game Accessibility Guidelines "쉽고 분명한 말". 방법: Säuberli 외 2024·Martínez 외 2023 (원문 확인). 쉬운 판의 효과가 작다는 결과: Fajardo 외 2014·Buell 외 2020 (초록), Chinn & Homeyard 2017 (원문). 문항은 사내 검토 전 초안 ⚠️ |
| K7 | ~~시간 제한 유무 비교~~ ✖ 만들지 않음 (2026-12-29) | timeLimit | — | 아래 메모 |
| K8 | **지시 따르기** ✅ 구현 (`tok-v1`, 토큰 검사 짧은 판 구조: 조각 20개, 6부분 30문항 — 원문 36문항 중 끌어 놓기·빠르기 지시 6개를 뺌, 초록 → 파랑, 지시는 글로 보여 주고 다 읽으면 사라진 뒤 판이 나옴) | complexInstruction | 부분별 점수(처음에 맞으면 1 · 다시 해서 맞으면 0.5), 합계, 읽은 시간·누른 시간 | 토큰 검사 짧은 판 (De Renzi & Faglioni 1978) 원문에서 조각·배치·지시문·채점·그만두기 확인 (2026-12-29). 원래 판 De Renzi & Vignolo 1962 (⚠️ 원문 미확인). 우리말 지시문은 사내 검토 전 초안 ⚠️ |

- **지적장애 참여자용 조정 근거**: NIH Toolbox 인지 배터리(플랭커·DCCS·
  기억 과제 등)는 지적장애인 대상 타당화 연구가 있고(Shields 외 2020, Neurology),
  **지시문 단순화·연습 강화** 같은 수정을 거쳐 정신연령 5세 이상에서 쓸 수 있음을
  보였다. 이 도구도 K 묶음 안내문을 같은 방향(짧은 문장, 시범, 연습)으로 쓴다.
  NIH Toolbox 자체는 라이선스 도구이므로 과제 구조만 참고한다.
- **K7 은 만들지 않는다 (2026-12-29 결정).** 처음 안은 선택 반응속도를 제한 시간 있이 한 번 더 해서
  "시간이 충분해도 제한이 있으면 긴장해서 더 못하는가"를 재는 것이었다. 하지만 접근성 지침의 시간 제한
  항목은 모두 **"시간이 더 필요한 사람"**을 근거로 들고, 긴장·압박으로 수행이 떨어지는 것을 근거로 든
  항목은 없다 (원문 확인 2026-12-29: WCAG 2.2.1·2.2.3 해설, Xbox 접근성 지침 116 — 핵심 게임 규칙의
  타이머는 대상 밖, Game Accessibility Guidelines "게임 속도 조절"·"정밀한 타이밍을 필수로 두지 않기"·
  "연타·QTE 피하기", W3C COGA 4.5.9 "데이터 손실과 시간 초과 피하기"). 압박 효과는 연구 쪽 이론에만
  기대야 하고 10회 남짓으로는 잘 드러나지 않는다. 그래서 "제한 시간이 있으면 압박을 크게 느낌"은
  **자가보고로 남기고**, 지침과 이어지는 "시간이 얼마나 더 필요한가"는 기존 테스트의 반응 시간으로
  결과 해석 단계에서 다룬다
- **K8 은 마지막으로 만들었다 (2026-12-29).** 처음에 우선순위를 낮춘 까닭(우리말 문항을 새로 만들어야 하고
  글 읽기와 섞인다)은 그대로 남는다 — 그래서 원문 지시문을 그대로 옮기고 쉬운 낱말만 썼으며, 글 읽기는
  자막 읽기(K6) 결과와 함께 본다. 우리말 판으로 규준을 낸 연구는 찾지 못해 원문 기준점은 쓰지 않는다.

---

## 6. 측정하지 않는 것 (자가보고로 대신)

| 어려움 | 측정하지 않는 이유 | 대신 |
|---|---|---|
| 빛 자극·발작 (flashing, pattern, longPlay, unknownTrigger) | 측정 = 발작 유발 위험 | 3단계 자가보고. 모든 테스트 자극은 WCAG 2.3.1(초당 3회 초과 점멸 금지)·ITU-R BT.1702 기준 이내로 제작 |
| 감각 과민 (sensoryOverload), 공포증 (phobia) | 측정 = 증상 유발 | 자가보고. 해당 참여자에겐 H 묶음 음량 상한을 낮추는 등 출제 조정 |
| 체력·지속 시간 (internalAspects) | 따로 재면 세션이 더 길어짐 | 테스트별 끝난 시각(세션 전체 소요 시간)과 자가보고로 대체 (C9 는 만들지 않음). 단 약 때문에 집중 저하(medication)·자주 쉬어야 함(needBreaks)은 지속 집중(K3)을 낸다 (§7) |
| 말하기·음성 (speechAspects) | 입력 키보드·마우스 고정, 음성 녹음은 새 민감정보 | 말하기 자체는 자가보고. 글 이해는 자막 읽기(K6)를 낸다 (§7) |
| 다리·발 (legs) | 입력 장치 밖 | 자가보고 |

---

## 7. 출제 규칙 (확정 2026-12-28)

> 테스트를 다 만든 뒤 확정했다. 코드는 `src/tests/registry.ts` 의 `assign` 한 곳에 있고,
> 아래 표와 같아야 한다. 각 묶음 표(§1~§5)의 "출제 조건" 열은 후보 단계의 참고용이다.

1. **공통 4개는 모든 참여자에게** — 반응속도(C1)·선택 반응속도(C2)·조준 클릭(C3)·키 조합(C4·M3·M6),
   약 6분. 장애와 상관없이 같은 값이 있어야 집단 간 비교가 된다 (전맹은 테스트 단계에 오지 않는다 — 7-1).
2. 그 밖의 테스트는 **2단계에서 고른 세부 양상**으로 고른다. 중복장애는 합집합.
3. **시간 상한으로 자르지 않는다 (2026-12-28 결정).** 원래 안은 약 20분을 넘으면 묶음별 1순위부터
   돌아가며 뽑는 것이었으나, 빠진 테스트가 데이터에서 보이지 않게 되므로 지금은 모두 낸다.
   가장 긴 조합은 약 36분이다. 실제 조합별 소요 시간을 점검한 뒤 횟수·구성을 줄인다 (§8).
4. ~~마지막에 C9~~ — 만들지 않기로 했다 (2026-12-29, §1 메모).
5. 어떤 테스트를 왜 냈는지(출제 근거)는 **`info_` 묶음에 둔다 (확정).**
   장애정보에서 유도된 값이라 철회 시 함께 지워져야 한다 (SYSTEM_SPEC §3-5).
   `result_` 에는 테스트별 완료·건너뜀 상태와 측정값만 둔다. 근거 코드는 `common`(공통),
   `brainLesionDefault`(뇌병변 기본 출제), `묶음:양상`(참여자가 고른 양상, 예: `visionAspects:lowVision`).

6. **뇌병변장애 — 인지 기본 출제 (확정 2026-12-28).** 뇌병변은 양상이 사람마다 크게
   달라 모든 묶음을 기본으로 내면 세션이 너무 길어진다. 그래서 조작·시각은 다른
   참여자처럼 **고른 어려움대로** 낸다. 다만 인지는 예외다. 뇌손상 뒤의 인지 저하는
   본인이 알아차리지 못하거나(병식 저하) 보고하지 않는 경우가 많아, 자가보고에만
   기대면 빠진다 (자가보고와 객관 검사의 불일치는 뇌졸중·외상성 뇌손상 연구에서
   반복해서 보고된다). 따라서 뇌병변 참여자에게는 인지 어려움을 고르지 않았어도
   **인지 핵심 묶음을 기본으로** 낸다.
   - 기본 묶음은 짧게 — **K1(누를 때와 참을 때) + K3(지속 집중) + K4(위치 순서 기억), 약 7분 (확정 2026-12-28)**
   - 인지 어려움을 직접 고른 경우는 규칙 2 대로 그 어려움에 맞는 테스트를 더 낸다
   - 조작 어려움을 비워 둔 경우(2단계에서는 필수라 보통 없음)는 등록 유형 기준(조작 묶음)으로 보완한다
   - 출제 근거에 **"뇌병변 기본 출제"**를 따로 적는다 (`info_`, 규칙 5). 참여자가 고른
     어려움 때문에 낸 것과 구별해야 분석 때 자가보고 여부를 가를 수 있다
   - 2단계 화면에서는 뇌병변에 조작(필수)·인지·시각(선택) 묶음을 묻는다 — SYSTEM_SPEC §3-3

| 묶음 | 테스트 | 출제 조건 | 대략 시간 |
|---|---|---|---|
| 공통 | 반응속도 · 선택 반응속도 · 조준 클릭 · 키 조합 | 모두 | 약 6분 |
| 조작 | 연타 · 누르고 떼기 | 조작 양상을 하나라도 고르면 (기타 포함, 묶음 전체 — 둘 다 1분 안팎이라 가르지 않는다) | 약 2분 |
| 조작 | 정밀 조작 (M5) | 떨림 · 정밀 조준 · 불수의 운동 · 기타 | 약 3분 30초 |
| 조작 | 표적 따라가기 (M4) | 떨림 · 정밀 조준 · 불수의 운동 · 기타 | 약 2분 |
| 청각 | 청각 시리즈 (H1~H4 전체) | 청각 양상을 하나라도 고르면. 단 전농이면서 보청기·인공와우를 쓰지 않으면 내지 않는다 (소리를 낼 방법이 없다). 부분별로 가르지 않는다 | 5~6분 |
| 시각 | 표적 찾기 (V4) | 반맹 · 터널 시야 · 중심 시야 결손 · 한쪽 눈 · 시야 흔들림 | 1분 30초 |
| 시각 | 보이는 범위 (V4-2) | 반맹 · 터널 시야 | 약 3분 |
| 시각 | 보기 (V1·V2) | 저시력 · 작은 글자 · 복시 · 흐린 대비 · 빛 번짐 · 시야 흔들림 · 기타 | 약 3분 |
| 시각 | 글자 보기 (V7) | 저시력 · 작은 글자 · 흐린 대비 · 빛 번짐 · 기타 | 3분 30초 |
| 시각 | 색 구분 (V3) | 색 구분 어려움 | 약 2분 |
| 인지 | 누를 때와 참을 때 (K1) | 빠른 반응 · 갑작스러운 신호 · 기타 / 뇌병변 기본 | 약 2분 |
| 인지 | 방해 속 판단 (K2) | 화면 정보가 많음 · 갑작스러운 신호 | 약 1분 |
| 인지 | 지속 집중 (K3) | 오래 집중하기 어려움 · 기타, 체력 묶음의 약 때문에 집중 저하 · 자주 쉬어야 함 / 뇌병변 기본 | 3분 |
| 인지 | 위치 순서 기억 (K4) | 기억 · 새 규칙 익히기 · 기타 / 뇌병변 기본 | 2분 30초 |
| 인지 | 규칙 바꾸기 (K5) | 새 규칙 익히기 · 여러 단계 지시 | 약 2분 30초 |
| 인지 | 자막 읽기 (K6) | 어려운 낱말 · 긴 문장 / 청각 양상을 하나라도 고르면 / 말하기 양상을 하나라도 고르면 (보청기·인공와우 사용자·수어가 첫 언어인 사람·청각장애 없는 언어장애도 한국어 글 이해가 어려울 수 있다. 말하기 묶음을 묻는 안면장애도 포함) | 약 3분 |
| 인지 | 지시 따르기 (K8) | 여러 단계 지시 | 약 5분 |

- **"기타"를 고르면** 그 묶음의 기본 테스트를 낸다: 시각은 보기 + 글자 보기, 인지는 뇌병변 기본과 같은
  세 개(K1·K3·K4), 조작은 연타·누르고 떼기·정밀 조작·표적 따라가기, 청각은 묶음 전체.
- 시각 테스트가 하나라도 있으면 첫 시각 테스트 앞에서 화면 맞추기(약 1분)를 한다.
- 여러 단계 지시는 K5 와 K8 을 함께 낸다.
- **측정하지 않는 양상** (§6, 자가보고로만 남는다): 감각 과민, 공포증, 뇌전증 묶음 전체, 말하기 묶음의 말하기 자체(이 묶음을 고르면 자막 읽기는 낸다),
  체력 묶음의 통증·자세·짧은 세션, 조작 묶음의 다리, 인지 묶음의 시간 제한 압박 (K7 을 만들지 않음).
- 중심 시야 결손 참여자는 지금은 표적 찾기만 낸다. 전용 프로그램은 참여자가 나타나면 따로 만든다.

---

### 7-1. 전맹 참여자 — 3단계까지 입력 후 제출 (확정, 결과 제출 화면 설계 후 연결)

테스트에는 참여할 수 없어도 모집 경로로 들어온 전맹 참여자의 기록은 남겨야 한다
(참여 이력 관리). 3단계에서 전맹(`visionAspects: blind`)을 고르면 4단계(기기 사양)와
5단계(테스트)를 건너뛰고 6단계(결과 제출)로 가서 1~3단계 내용만 CSV 로 낸다.

## 8. 개발 순서 (확정)

> **테스트 시간은 전체 구성 후 다시 본다 (2026-12-22).** 개별 테스트는 근거에 필요한
> 최소 횟수로 만들되(키 조합 16회, 조준 클릭 26회 등), 출제 매핑까지 정한 뒤 운동장애
> 참여자의 총 소요 시간이 너무 길면 횟수·구성을 다시 줄인다.

| 순서 | 테스트 | 이유 |
|---|---|---|
| 1 | C2 선택 반응속도 ✅ | rt-v1 러너를 거의 그대로 재사용. 공통 |
| 2 | C3 포인팅 ✅ | 근거가 가장 탄탄하고 운동장애 핵심. 커서 궤적 기록 틀을 여기서 만든다 |
| 3 | C4·M3 동시 입력 (+ M6 연속 입력) ✅ | 요청된 항목. 키 입력 기록 틀 확장 |
| 4 | M1 연타 / M2 유지 ✅ | 작고 빠름 |
| 5 | 기준 크기 맞추기 + H1 ✅ | 청각 묶음의 바탕. 오디오 재생 타이밍 틀 필요 (Web Audio) |
| 6 | V4 주변 시야 ✅, V1 크기·V2 대비 ✅ (보기 시리즈), V7 글자 보기 ✅, V3 색 구분 ✅ | 시각 묶음 |
| 7 | K1·K3·K4 ✅ (+ K2 ✅) | 인지 묶음 |
| 8 | 나머지 | 1차 파일럿 결과 보고 |

---

## 9. 웹 측정 정확도에 관한 근거

- 브라우저 실험의 반응시간 정밀도는 대체로 수 ms ~ 10 ms 수준이고, 브라우저·
  OS·키보드 종류에 따라 체계적 지연이 붙는다 (Bridges 외 2020; Anwyl-Irvine 외 2021).
- 따라서 **참여자 간 절대값 비교보다 같은 참여자 안의 조건 비교**(시각 RT vs
  소리 RT, 시작 vs 마무리, 선택지 2 vs 4)가 더 믿을 만하다. 출제 설계를
  짤 때 이 대비가 생기도록 짠다.
- 이미 기록 중인 프레임 간격·DPR·viewport 와 기기사양 단계의 키보드·마우스
  종류를 시스템 B 분석에서 보정 변수로 쓴다.

---

## 참고 문헌

### 틀·설계 원칙
- Yuan, B., Folmer, E., & Harris, F. C. (2011). Game accessibility: a survey. *Universal Access in the Information Society*, 10, 81–100. doi:10.1007/s10209-010-0189-5
- Wobbrock, J. O., Kane, S. K., Gajos, K. Z., Harada, S., & Froehlich, J. (2011). Ability-based design: Concept, principles and examples. *ACM Transactions on Accessible Computing*, 3(3).
- World Health Organization (2001). *International Classification of Functioning, Disability and Health (ICF)*.
- Porter, J. R., & Kientz, J. A. (2013). An empirical study of issues and barriers to mainstream video game accessibility. *ASSETS '13*.

### 게임 접근성 지침 (기능적 레퍼런스)
- Microsoft. *Xbox Accessibility Guidelines (XAG)*. https://learn.microsoft.com/gaming/accessibility/guidelines
- *Game Accessibility Guidelines*. https://gameaccessibilityguidelines.com
- AbleGamers. *Accessible Player Experiences (APX)*. https://accessible.games
- W3C. *WCAG 2.2*, SC 2.3.1 Three Flashes or Below Threshold. / ITU-R BT.1702.
- W3C. *Understanding WCAG 2.2* — SC 3.1.3 Unusual Words, 3.1.4 Abbreviations, 3.1.5 Reading Level (AAA), 2.2.1 Timing Adjustable, 2.2.3 No Timing. https://www.w3.org/WAI/WCAG22/Understanding/ (2026-12-29 확인 — K6 근거, K7 을 만들지 않은 근거)
- W3C (2021). *Making Content Usable for People with Cognitive and Learning Disabilities* (Working Group Note, 강제력 없음). https://www.w3.org/TR/coga-usable/ — 4.4.1 Use Clear Words(흔한 낱말 1,500개, 줄임말·전문 용어 풀기), 4.4.3 Avoid Double Negatives or Nested Clauses, 4.4.5 Keep Text Succinct(한 문장에 한 가지), 4.5.9 Avoid Data Loss and "Timeouts" (2026-12-29 확인)
- Game Accessibility Guidelines — "Use simple clear language"(인지 기본), "Highlight important words"(인지 중급), 자막 "한 줄 40자 이하·두 줄까지"(청각 기본), "Include an option to adjust the game speed" (2026-12-29 확인)
- Microsoft. XAG 104 Subtitles and captions(한 줄 40자 이하·두 줄까지), XAG 116 Time limits(핵심 게임 규칙의 타이머는 대상 밖) (2026-12-29 확인, 보관 페이지)

### 반응·포인팅·운동
- Hick, W. E. (1952). On the rate of gain of information. *Quarterly Journal of Experimental Psychology*, 4(1), 11–26.
- Hyman, R. (1953). Stimulus information as a determinant of reaction time. *Journal of Experimental Psychology*, 45(3), 188–196.
- Fitts, P. M. (1954). The information capacity of the human motor system in controlling the amplitude of movement. *Journal of Experimental Psychology*, 47(6), 381–391.
- ISO 9241-411:2012. Ergonomics of human-system interaction — Part 411: Evaluation methods for the design of physical input devices.
- Soukoreff, R. W., & MacKenzie, I. S. (2004). Towards a standard for pointing device evaluation. *International Journal of Human-Computer Studies*, 61(6), 751–789.
- MacKenzie, I. S., Kauppinen, T., & Silfverberg, M. (2001). Accuracy measures for evaluating computer pointing devices. *CHI 2001*.
- Jones, R. D., Donaldson, I. M., & Sharman, N. B. (1996). A technique for removal of the visuoperceptual component from tracking performance and its application to Parkinson's disease. *IEEE Transactions on Biomedical Engineering*, 43(10), 1001–. (원문에서 확인 2026-12-29: 미리 보기 있는·없는 따라가기, 표적의 현재 위치만 보여 주고 화살표를 표적 위에 두게 함, 무작위 파형 0.21Hz 대역·10배 진동수마다 20dB 줄어듦, 사인파 0.14Hz, 과제당 120초, 평균 절대 오차와 교차상관 꼭짓점으로 지연, 운전대로 가로 이동. 끝 쪽수는 내려받은 파일이 잘려 확인하지 못함)
- Accot, J., & Zhai, S. (1997). Beyond Fitts' law: Models for trajectory-based HCI tasks. *CHI '97*.
- Keates, S., Hwang, F., Langdon, P., Clarkson, P. J., & Robinson, P. (2002). Cursor measures for motion-impaired computer users. *ASSETS 2002*, 135–142. (저널판: *UAIS* 2(1), 18–29)
- Trewin, S., & Pain, H. (1999). Keyboard and mouse errors due to motor disabilities. *International Journal of Human-Computer Studies*, 50(2), 109–144. (⚠️ 원문 미확인 — 마우스 오류 유형(누르는 사이 미끄러짐, 더블클릭, 끌기)의 세부 수치는 확인하지 못했다)
- Gajos, K. Z., Wobbrock, J. O., & Weld, D. S. (2008). Improving the performance of motor-impaired users with automatically-generated, ability-based interfaces. *CHI 2008*, 1257–1266. doi:10.1145/1357054.1357250 (원문에서 확인 2026-12-29: 능력 측정 네 과제 — 포인팅 10~90px 6단계·거리 25~675px 7단계·16방향, 끌기 한 방향 왕복·표적 10~40px 3단계·거리 100·300px·상하좌우, 여러 번 클릭 지름 10~60px 표적 5개, 목록 고르기. 운동장애 참여자 30~90분)
- Gajos, K. Z., Wobbrock, J. O., & Weld, D. S. (2007). Automatically generating user interfaces adapted to users' motor and vision capabilities. *UIST 2007*. (원문에서 확인 2026-12-29: 클릭 성공 = 누르고 떼기 둘 다 표적 안, 회차마다 성공까지 시간과 실패한 클릭 수, 끌기 약 40회면 충분, 끌기를 못 하는 참여자는 건너뜀)
- Wobbrock, J. O., & Gajos, K. Z. (2008). Goal crossing with mice and trackballs for people with motor impairments. *ACM TACCESS*, 1(1).
- Reitan, R. M., & Wolfson, D. *The Halstead-Reitan Neuropsychological Test Battery* (Finger Tapping Test).

### 시각
- Bach, M. (1996). The Freiburg Visual Acuity Test — automatic measurement of visual acuity. *Optometry and Vision Science*, 73, 49–53. (웹판 FrACT: https://michaelbach.de/fract/ — 의료용 인증 없음)
- Pelli, D. G., Robson, J. G., & Wilkins, A. J. (1988). The design of a new letter chart for measuring contrast sensitivity. *Clinical Vision Sciences*, 2(3), 187–199.
- Legge, G. E., Ross, J. A., Luebker, A., & LaMay, J. M. (1989). Psychophysics of reading VIII. The Minnesota Low-Vision Reading Test. *Optometry and Vision Science*, 66(12), 843–853.
- Machado, G. M., Oliveira, M. M., & Fernandes, L. A. F. (2009). A physiologically-based model for simulation of color vision deficiency. *IEEE TVCG*, 15(6), 1291–1298.
- Ball, K. K., Beard, B. L., Roenker, D. L., Miller, R. L., & Griggs, D. S. (1988). Age and visual search: expanding the useful field of view. *JOSA A*, 5(12), 2210–2219.
- Treisman, A. M., & Gelade, G. (1980). A feature-integration theory of attention. *Cognitive Psychology*, 12(1), 97–136.
- Pylyshyn, Z. W., & Storm, R. W. (1988). Tracking multiple independent targets. *Spatial Vision*, 3(3), 179–197.
- Green, C. S., & Bavelier, D. (2003). Action video game modifies visual selective attention. *Nature*, 423, 534–537.
- Li, Q., Joo, S. J., Yeatman, J. D., & Reinecke, K. (2020). Controlling for participants' viewing distance in large-scale, psychophysical online experiments using a virtual chinrest. *Scientific Reports*, 10, 904. doi:10.1038/s41598-019-57204-1

### 청각
- Woods, K. J. P., Siegel, M. H., Traer, J., & McDermott, J. H. (2017). Headphone screening to facilitate web-based auditory experiments. *Attention, Perception, & Psychophysics*, 79, 2064–2072.
- Milne, A. E., et al. (2021). An online headphone screening test based on dichotic pitch. *Behavior Research Methods*, 53(4). (온라인 2020)
- Levitt, H. (1971). Transformed up-down methods in psychoacoustics. *Journal of the Acoustical Society of America*, 49(2B), 467–477.
- Smits, C., Kapteyn, T. S., & Houtgast, T. (2004). Development and validation of an automatic speech-in-noise screening test by telephone. *International Journal of Audiology*, 43(1), 15–28.
- 한국어 숫자-소음 검사(K-DIN): *Journal of Korean Medical Science* 2020;35(21). https://synapse.koreamed.org/articles/1146013

### 인지·주의
- Eriksen, B. A., & Eriksen, C. W. (1974). Effects of noise letters upon the identification of a target letter in a nonsearch task. *Perception & Psychophysics*, 16(1), 143–149.
- Fan, J., McCandliss, B. D., Sommer, T., Raz, A., & Posner, M. I. (2002). Testing the efficiency and independence of attentional networks. *Journal of Cognitive Neuroscience*, 14(3), 340–347. doi:10.1162/089892902317361886 (⚠️ 화살표 0.55°·사이 0.06°·+ 0.4~1.6초·최대 1.7초는 ANT 설명 자료에서 인용되는 값. 원문 본문 미확인)
- Zelazo, P. D., Anderson, J. E., Richler, J., Wallner-Allen, K., Beaumont, J. L., & Weintraub, S. (2013). II. NIH Toolbox Cognition Battery (CB): Measuring executive function and attention. *Monographs of the Society for Research in Child Development*, 78(4), 16–33. doi:10.1111/mono.12032 (플랭커 짧은 판, 본측정 20회)
- Hedge, C., Powell, G., & Sumner, P. (2018). The reliability paradox: Why robust cognitive tasks do not produce reliable individual differences. *Behavior Research Methods*, 50(3), 1166–1186. doi:10.3758/s13428-017-0935-1
- Logan, G. D., & Cowan, W. B. (1984). On the ability to inhibit thought and action. *Psychological Review*, 91(3), 295–327. (정지 신호 과제. K1 의 근거가 아니다)
- Wessel, J. R. (2018). Prepotent motor activity and inhibitory control demands in different variants of the go/no-go paradigm. *Psychophysiology*, 55(3), e12871. doi:10.1111/psyp.12871
- Young, M. E., Sutherland, S. C., & McCoy, A. W. (2018). Optimal go/no-go ratios to maximize false alarms. *Behavior Research Methods*, 50, 1020–1029. doi:10.3758/s13428-017-0923-5
- Bjerre, A., Codina, C., & Griffiths, H. (2014). Peripheral visual fields in children and young adults using semi-automated kinetic perimetry: feasibility of testing, normative data, and repeatability. *Neuro-Ophthalmology*, 38(4), 189–198. doi:10.3109/01658107.2014.902971 (원문에서 확인: 12방향 15°·45° … 345°, 보이지 않는 바깥에서 가운데로, 5°/s 권장, 반응시간 보정, 180ms 미만·1500ms 초과 반응시간은 이상치)
- Grobbel, J., Dietzsch, J., Johnson, C. A., Vonthein, R., Stingl, K., Weleber, R. G., & Schiefer, U. (2016). Normal values for the full visual field, corrected for age- and reaction time, using semiautomated kinetic testing on the Octopus 900 perimeter. *Translational Vision Science & Technology*, 5(2), 5. doi:10.1167/tvst.5.2.5 (원문에서 확인: 바깥에서 가운데로, 개인 반응시간으로 보정. 반응시간 자극 속도가 본문 5°/s · 초록 3°/s 로 서로 다르다)
- Swanson, W. H. (2013). Stimulus size for perimetry in patients with glaucoma. *Investigative Ophthalmology & Visual Science*, 54(6), 3984. doi:10.1167/iovs.13-12335 (원문에서 확인: Goldmann III = 지름 0.43°, V = 1.72°)
- De Luca, M., Zeri, F., Matano, A. 외 (2024). Sensitivity and specificity of qualitative visual field tests for screening visual hemifield deficits in right-brain-damaged stroke patients. *Brain Sciences*, 14(3), 235. doi:10.3390/brainsci14030235 (원문에서 확인: 움직이는 점 경계 검사, 8방향, 약 5~7°/s, 반맹 선별 민감도 91.3%·특이도 100%)
- Rowe, F. J., Hepworth, L., Howard, C. 외 (2020). Vision Screening Assessment (VISA) tool: diagnostic accuracy validation of a novel screening tool in detecting visual impairment among stroke survivors. *BMJ Open*, 10(6), e033639. doi:10.1136/bmjopen-2019-033639 (원문에서 확인: 태블릿 30cm·화면 폭 24.6cm·약 40° 시야, 응시점을 네 구석으로 옮겨 가며 움직이는 점으로 잼 — 우리는 구석 응시를 쓰지 않는다)
- Meyerov, J., Deng, Y., Busija, L., & Skalicky, S. E. (2022). Online Circular Contrast Perimetry: a comparison to standard automated perimetry. *Ophthalmology Science*, 2(3), 100172. doi:10.1016/j.xops.2022.100172 (원문에서 확인: 브라우저 시야 검사, 대기 중 누름을 false positive 로 셈, 고정 확인은 맹점 — 한 눈 검사)
- Basner, M., Mollicone, D., & Dinges, D. F. (2011). Validity and sensitivity of a brief psychomotor vigilance test (PVT-B) to total and partial sleep deprivation. *Acta Astronautica*, 69(11–12), 949–959. doi:10.1016/j.actaastro.2011.07.015 (원문에서 확인: 3분, 반응 뒤 다음 신호까지 1~4초(1초 피드백 포함), 100ms 미만 = 미리 누름, 놓침 기준 355ms, 30초 무반응은 신호 후 끊김으로 셈, 요약 값 1/RT 평균·가장 느린 10% 1/RT·끊김·가장 빠른 10% RT·수행 점수)
- Brunetti, R., Del Gatto, C., & Delogu, F. (2014). eCorsi: implementation and testing of the Corsi block-tapping task for digital tablets. *Frontiers in Psychology*, 5, 939. doi:10.3389/fpsyg.2014.00939 (원문 절차 부분에서 확인 2026-12-28: 불 0.5초 · 켜지는 간격 1초, 길이 2부터, 기본 길이마다 2회, 한 길이에서 하나라도 맞히면 다음 길이, 무작위 순서는 같은 블록 반복 없음, 연습 길이 3 × 3회. 판 배치는 부록에만 있어 확인 못 함)
- Dinges, D. F., & Powell, J. W. (1985). Microcomputer analyses of performance on a portable, simple visual RT task during sustained operations. *Behavior Research Methods, Instruments, & Computers*, 17(6), 652–655.
- Corsi, P. M. (1972). *Human memory and the medial temporal region of the brain* (박사학위논문, McGill University).
- Kessels, R. P. C., van Zandvoort, M. J. E., Postma, A., Kappelle, L. J., & de Haan, E. H. F. (2000). The Corsi Block-Tapping Task: standardization and normative data. *Applied Neuropsychology*, 7(4), 252–258. (⚠️ 원문 미확인. 찾으면 판 배치·순서 목록을 대조해 K4 를 보완한다)
- Zelazo, P. D., Anderson, J. E., Richler, J., Wallner-Allen, K., Beaumont, J. L., Conway, K. P., Gershon, R., & Weintraub, S. (2014). NIH Toolbox Cognition Battery (CB): Validation of executive function measures in adults. *Journal of the International Neuropsychological Society*, 20(6), 620–629. doi:10.1017/S1355617714000472 (K5 본측정은 이대로 따르고 연습만 줄였다 (2026-12-29). 원문에서 확인 2026-12-28: DCCS 연습 기준마다 4회·4회 중 3회·최대 세 번, 바꾸기 전·바꾼 뒤 5회씩 5회 중 4회, 섞기 흔한 기준 80%·드문 기준 앞 흔한 기준 2~5회, 채점 재료 맞힌 수·드문 기준 정답 중앙값(100ms 미만·3표준편차 제외). 낱말 표시 시간·반응 제한·회차 간격은 밝히지 않음)
- Weintraub, S., Dikmen, S. S., Heaton, R. K., Tulsky, D. S., Zelazo, P. D., Slotkin, J., 외 (2014). The Cognition Battery of the NIH Toolbox for Assessment of Neurological and Behavioral Function: Validation in an adult sample. *Journal of the International Neuropsychological Society*, 20(6), 567–578. doi:10.1017/S1355617714000320
- Zelazo, P. D. (2006). The Dimensional Change Card Sort (DCCS): a method of assessing executive function in children. *Nature Protocols*, 1(1), 297–301. doi:10.1038/nprot.2006.46 (원형)
- Monsell, S. (2003). Task switching. *Trends in Cognitive Sciences*, 7(3), 134–140.
- De Renzi, E., & Vignolo, L. A. (1962). The Token Test. *Brain*, 85, 665–678. (⚠️ 원문 미확인)
- De Renzi, E., & Faglioni, P. (1978). Normative data and screening power of a shortened version of the Token Test. *Cortex*, 14(1), 41–49. doi:10.1016/S0010-9452(78)80006-9 (원문 확인 2026-12-29: 조각 20개 — 동그라미·네모 × 큰 30mm·작은 20mm × 검정·흰·빨강·노랑·초록, 그림 1 배치, 36개 지시문, 1·3·5부분 조각 모두 · 2·4·6부분 큰 조각만, 1~5부분 틀리면 다시 — 두 번째에 맞으면 0.5점, 6부분은 다시 하지 않음, 다섯 문항 잇달아 틀리면 그만둠. 파랑이 초록과 헷갈린다는 이유로 파랑 대신 검정을 넣었다고 밝힘 — K8)
- Moreira, L., et al. (2011). Estudo normativo do Token Test versão reduzida: dados preliminares para uma população de idosos brasileiros. *Rev Psiq Clín*, 38(3), 97–101. (원문 확인 2026-12-29: 짧은 판 6부분 7·4·4·4·4·13문항, 1점/0점, 원래 판 기준점 29 — K8)
- Säuberli, A., et al. (2024). Digital comprehensibility assessment of simplified texts among persons with intellectual disabilities. *CHI '24*. doi:10.1145/3613904.3642570 (원문 확인 2026-12-29: 지적장애 성인 18명·비교 18명, 글 12개 × 원문·사람이 고친 판·기계가 고친 판, 같은 글을 두 판으로 읽지 않게 짬, 글마다 객관식 4문항 — "글에 없었어요" 선택지, "계속" 버튼으로 읽은 시간. 정답률이 가장 믿을 만했고, 원문을 더 빨리 읽어 읽은 시간만으로는 쉬움을 알 수 없었다 — K6)
- Martínez, E., Mollica, F., & Gibson, E. (2023). Even lawyers do not like legalese. *PNAS*, 120(23), e2302672120. doi:10.1073/pnas.2302672120 (원문 확인 2026-12-29: 같은 내용 두 판 12쌍, 한 사람은 한 판만, 쉬운 판의 이해가 더 좋았다 — K6)
- Martínez, E., Mollica, F., & Gibson, E. (2022). Poor writing, not specialized concepts, drives processing difficulty in legal language. *Cognition*, 224, 105070. doi:10.1016/j.cognition.2022.105070 (초록 확인: 드문 전문 용어·문장 속 문장·피동이 이해·회상을 떨어뜨리고 문장 속 문장의 영향이 가장 컸다)
- Fajardo, I., Ávila, V., Ferrer, A., Tavares, G., Gómez, M., & Hernández, A. (2014). Easy-to-read texts for students with intellectual disability: linguistic factors affecting comprehension. *Journal of Applied Research in Intellectual Disabilities*, 27(3), 212–225. doi:10.1111/jar.12065 (초록 확인: 경도 지적장애 학생 16명, 낱말 빈도·길이는 이해에 영향이 없었다)
- Buell, S., Langdon, P. E., Pounds, G., & Bunning, K. (2020). An open randomised controlled trial of the effects of linguistic simplification and mediation on the comprehension of 'easy read' text by people with intellectual disabilities. *Journal of Applied Research in Intellectual Disabilities*, 33(2), 219–231. doi:10.1111/jar.12666 (초록 확인: 성인 60명, 글을 쉽게 고친 것만으로는 이해에 차이가 없었다. 권·호는 출판사 기록으로 다시 확인 필요 ⚠️)
- Chinn, D., & Homeyard, C. (2017). Easy read and accessible information for people with intellectual disabilities: is it worth it? A meta-narrative literature review. *Health Expectations*, 20(6), 1189–1200. doi:10.1111/hex.12520 (원문 확인: 비교 연구 13개 중 쉬운 판의 이해가 더 좋았던 것은 1개)
- Sutherland, R. J., & Isherwood, T. (2016). The evidence for easy-read for people with intellectual disabilities: a systematic literature review. *Journal of Policy and Practice in Intellectual Disabilities*, 13(4), 297–310. doi:10.1111/jppi.12201 (초록 확인)
- Shields, R. H., Kaat, A. J., McKenzie, F. J., et al. (2020). Validation of the NIH Toolbox Cognitive Battery in intellectual disability. *Neurology*, 94(12), e1229–e1240. doi:10.1212/WNL.0000000000009131

### 웹 측정 정확도·도구
- Bridges, D., Pitiot, A., MacAskill, M. R., & Peirce, J. W. (2020). The timing mega-study: comparing a range of experiment generators, both lab-based and online. *PeerJ*, 8, e9414.
- Anwyl-Irvine, A., Dalmaijer, E. S., Hodges, N., & Evershed, J. K. (2021). Realistic precision and accuracy of online experiment platforms, web browsers, and devices. *Behavior Research Methods*, 53(4), 1407–1425.
- de Leeuw, J. R. (2015). jsPsych: A JavaScript library for creating behavioral experiments in a Web browser. *Behavior Research Methods*, 47(1), 1–12.

> 확인 메모: Gajos 2008, Li 2020, Woods 2017, Milne 2021, Shields 2020, Anwyl-Irvine 2021,
> Keates 2002, Bach 1996, Bridges 2020, Trewin & Pain 1999, Smits 2004, K-DIN 2020,
> Yuan 2011 은 2026-12-22 웹 검색으로 서지 확인. 나머지는 해당 분야 표준 문헌이나
> 인용 전 원문 서지를 한 번 더 확인할 것.
