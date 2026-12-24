import type { GoNoGoKind } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  누를 때와 참을 때 (K1, Go/No-Go) — 측정 조건 (SYSTEM_SPEC 4-12)
 * ─────────────────────────────────────────────────────────────────────────────
 *  화면 가운데에 "적"이 나오면 누르고, "아군"이 나오면 참는다. 게임의 "적은 쏘고 아군은
 *  쏘지 않기"에 해당하는 억제(참기) 능력을 잰다.
 *
 *  근거 (문헌에서 온 것)
 *  - 참는 회차가 드물고 진행이 빨라야 "누르려는 힘"이 생기고, 그래야 참기 능력이 측정된다.
 *    참는 회차가 반반이거나 진행이 느린 방식은 억제 관련 활동이 약 75% 줄었다
 *    — Wessel (2018), Psychophysiology 55(3), e12871
 *  - 누르기 : 참기 비율 2:1 ~ 4:1, 짧은 회차 간격에서 잘못 누르는 반응이 가장 많았다
 *    — Young, Sutherland & McCoy (2018), Behavior Research Methods 50, 1020–1029
 *  → 누르기 75% · 참기 25% (3:1)
 *
 *  우리가 정한 값 (문헌에 정해진 숫자가 없다)
 *  - 반응 제한 1초, 회차 사이 0.5~1초 (한 회차 1.5~2초). "빠른 진행"의 구체값이다.
 *    모든 참여자에게 같게 둔다 (2026-12-24 결정) — 사람마다 늘리면 참여자끼리 비교할 수 없다.
 *    이 속도로 누를 수 없는 참여자(응시 클릭 등)는 안내 화면에서 이유를 골라 건너뛴다
 *  - 자극은 반응하면 바로 사라진다 (게임에서 맞힌 적이 사라지듯). 다음 자극은 반응 시점과 상관없이
 *    "이번 자극이 나온 뒤 1초 + 회차 사이"에 나온다 — 빨리 누른다고 진행이 빨라지지 않는다
 *  - 처음 두 회차는 누르기, 참기는 연달아 나오지 않는다 (참기가 "드문 일"로 남게)
 *  - 연습에서만 맞고 틀림을 알려 준다. 본측정은 알려 주지 않는다 (결과 비공개 원칙)
 *  - 적과 아군은 한눈에 구분되게 둔다 (2026-12-24 결정). 비슷한 그림으로 어렵게 만들면 잘못 누른
 *    이유가 "참지 못해서"인지 "구분하지 못해서"인지 섞이고, 저시력 참여자에게는 시력 검사가 된다.
 *    어렵게 할 때는 그림이 아니라 누르기 비율·진행 속도를 조정한다 (Wessel 2018)
 *
 *  바꾸면 GO_NO_GO_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const GO_NO_GO_PROTOCOL = 'gng-v1';

export interface GoNoGoRunConfig {
  goCount: number;
  noGoCount: number;
  /** 자극이 나온 뒤 이 시간까지가 반응 시간. 자극도 이 시간 동안(반응 전까지) 보인다 */
  responseWindowMs: number;
  /** 반응 시간이 끝난 뒤 다음 자극까지 빈 화면 (이 범위에서 무작위) */
  itiMinMs: number;
  itiMaxMs: number;
  /** 자극 뒤 이 시간보다 빠른 입력은 자극을 보고 누른 것으로 보지 않는다 (반응속도 테스트와 같다) */
  anticipationMs: number;
  /** 맨 앞 몇 회차는 누르기로 */
  leadingGo: number;
  /** 연습: 틀렸을 때 문구를 띄우고 그만큼 더 쉰다 */
  feedback: boolean;
  feedbackMs: number;
  /** 블록 시작 문구를 보여 주는 시간 */
  openingMs: number;
}

const BASE = {
  responseWindowMs: 1000,
  itiMinMs: 500,
  itiMaxMs: 1000,
  anticipationMs: 100,
  leadingGo: 2,
  feedbackMs: 1200,
} as const;

/** 연습 6회 (누르기 4 · 참기 2). 참기를 꼭 한 번 이상 겪게 한다 */
export const PRACTICE_CONFIG: GoNoGoRunConfig = { ...BASE, goCount: 4, noGoCount: 2, feedback: true, openingMs: 1500 };
/**
 * 본측정 40회 (누르기 30 · 참기 10), 약 1분 10초.
 * 처음 60회(45 · 15)에서 테스트 시간을 줄이려고 낮췄다 (2026-12-24 결정). 참기 회차가 몇 번
 * 이상이어야 믿을 만하다는 문헌 기준은 찾지 못해 우리가 정한 값이다. 한 번 잘못 누를 때마다
 * 잘못 누름 비율이 10%씩 움직인다. 대부분 한 번도 틀리지 않으면(바닥 효과) 회차를 늘리기보다
 * 누르기 비율을 4:1 로 올린다 (Young 외 2018 의 범위 안)
 */
export const MAIN_CONFIG: GoNoGoRunConfig = { ...BASE, goCount: 30, noGoCount: 10, feedback: false, openingMs: 2500 };

export const trialCountOf = (config: GoNoGoRunConfig) => config.goCount + config.noGoCount;

/**
 * 회차 순서. 맨 앞 leadingGo 회차는 누르기, 참기는 연달아 나오지 않는다.
 * 참여자마다 순서가 다르다 (외워서 맞히지 못하게).
 */
export function makeSequence(config: GoNoGoRunConfig, random: () => number = Math.random): GoNoGoKind[] {
  const total = trialCountOf(config);
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const seq: GoNoGoKind[] = [
      ...Array<GoNoGoKind>(config.goCount).fill('go'),
      ...Array<GoNoGoKind>(config.noGoCount).fill('noGo'),
    ];
    for (let i = seq.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    const leadOk = seq.slice(0, config.leadingGo).every((k) => k === 'go');
    const noRepeat = seq.every((k, i) => i === 0 || k === 'go' || seq[i - 1] === 'go');
    if (leadOk && noRepeat) return seq;
  }
  // 도달하지 않는다 (조건을 만족하는 순서는 충분히 많다). 참기를 고른 간격으로 끼워 넣는다
  const seq = Array<GoNoGoKind>(total).fill('go');
  const span = total - config.leadingGo;
  for (let n = 0; n < config.noGoCount; n += 1) seq[config.leadingGo + Math.floor((n * span) / config.noGoCount)] = 'noGo';
  return seq;
}
