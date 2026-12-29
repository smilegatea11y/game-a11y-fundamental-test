import type { RuleBlockKind, RuleDimension, RuleSide, RuleStimulus, RuleStoppedAt, RuleTrial } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  규칙 바꾸기 (K5, 카드 분류) — 측정 조건 (SYSTEM_SPEC 4-16)
 * ─────────────────────────────────────────────────────────────────────────────
 *  가운데 그림 하나를 아래 양쪽 기준 그림 중 하나와 짝짓는다. "색" 규칙이면 색이 같은 쪽,
 *  "모양" 규칙이면 모양이 같은 쪽. 가운데 그림은 언제나 한쪽과는 색이, 다른 쪽과는 모양이
 *  같아서, 규칙이 바뀌면 같은 그림의 답이 반대가 된다. 게임에서 상황에 따라 조작 규칙이
 *  바뀔 때(모드 전환, 무기 교체, 단계마다 달라지는 목표) 예전 규칙을 버리고 새 규칙으로
 *  옮겨 가는 능력에 해당한다.
 *
 *  근거 (문헌에서 온 것) — NIH Toolbox 차원 변경 카드 분류(DCCS)
 *  - Zelazo, Anderson, Richler, Wallner-Allen, Beaumont, Conway, Gershon & Weintraub (2014),
 *    J Int Neuropsychol Soc 20(6), 620–629. doi:10.1017/S1355617714000472
 *  - Weintraub 외 (2014), J Int Neuropsychol Soc 20(6), 567–578
 *  - 원형: Zelazo (2006), Nature Protocols 1(1), 297–301
 *  원문에서 확인한 것 (2026-12-28) — 본측정은 이대로 따른다
 *  - 바꾸기 전 5회 (색), 5회 중 4회
 *  - 바꾼 뒤 5회 (모양), 5회 중 4회. 못 맞히면 멈춘다
 *  - 섞기 30회 (흔한 기준 80% · 드문 기준 20%). 흔한 기준은 바꾼 뒤 기준이다.
 *    드문 기준 회차 앞에는 흔한 기준이 2~5회 온다
 *  - 채점 재료: 맞힌 수, 섞기 드문 기준 정답 반응시간 중앙값 (100ms 미만과 평균에서
 *    3표준편차 넘게 벗어난 값을 뺀다)
 *  - 회차마다 규칙 낱말을 보여 준다. 그림 두 개가 아래 양쪽, 가운데 그림 하나
 *  - 연습은 4회 중 3회면 통과, 끝내 못 맞히면 멈춘다. 연습 그림은 본측정 그림과 다르다
 *
 *  원문과 다른 점 — 연습 (2026-12-29 결정, 연습 시간을 줄이려고)
 *  - 원문: 기준마다 4회(모양 4 → 색 4), 못 맞히면 4회를 최대 두 번 더 (모두 세 번)
 *  - 우리: 두 기준을 섞어 4회 (모양 2 · 색 2), 못 맞히면 한 번 더 (모두 두 번)
 *
 *  원문에 없는 것 — 우리가 정한 값 ⚠️ 원문에 수치가 없다
 *  - 규칙 낱말이 그림보다 0.5초 먼저 나오고 답할 때까지 남는다
 *  - 반응 제한 10초. 원문은 제한을 밝히지 않았다. 이 테스트는 속도보다 규칙 전환을 보므로
 *    넉넉히 둔다
 *  - 회차 사이 빈 화면 0.5초
 *  - 바꾸기 전 블록을 통과하지 못해도 멈춘다 (원문은 바꾼 뒤만 멈춘다고 적었다. 바꾸기 전에
 *    색 규칙도 못 따르면 바꾼 뒤를 볼 근거가 없다)
 *
 *  우리가 정한 값
 *  - 순서는 고정: 연습(섞어서) → 바꾸기 전 색 → 바꾼 뒤 모양 → 섞기(흔한 기준 모양).
 *    원문은 연령에 따라 시작 기준을 정하지만 우리는 성인만 받는다
 *  - 그림: 본측정 노랑·파랑 × 동그라미·세모, 연습 초록·흰색 × 별·하트 (2026-12-28 결정).
 *    원문의 공·트럭 같은 그림 대신 간단한 도형. 노랑·파랑은 적록 색약에서도 구분된다
 *  - 답: ← / → 키, 또는 마우스로 아래 두 그림 중 하나를 누른다 (2026-12-28 결정). 원문도 그림을
 *    직접 터치한다. 처음에는 다른 테스트처럼 마우스 왼쪽/오른쪽 버튼으로 했는데, 그림이 보이니
 *    오른쪽 그림을 왼쪽 버튼으로 누르는 일이 생겨 바꿨다. 그림 밖을 누르면 답으로 세지 않는다.
 *    ⚠️ 마우스 반응시간에는 커서를 옮기는 시간이 들어간다. 참여자끼리 비교할 때는 입력 종류를
 *    나눠 본다 (전환 비용처럼 한 사람 안의 차이는 영향이 작다)
 *  - 블록 시작 안내는 시간을 재지 않는다. 읽고 답 키를 누르면 시작한다
 *  - 연습에서만 맞고 틀림을 알려 준다. 틀리면 규칙과 정답 쪽을 함께 알려 준다
 *  - 기준에 못 미쳐 멈춰도 결과는 "마침"으로 저장하고, 어디서 멈췄는지를 남긴다
 *    (2026-12-28 결정). 참여자에게는 멈춘 것과 끝까지 한 것을 같은 문구로 알린다
 *  - 원문의 0~10점 환산 점수는 만들지 않는다. 채점 재료만 남기고 해석은 시스템 B 에서 한다
 *
 *  바꾸면 RULE_SWITCH_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const RULE_SWITCH_PROTOCOL = 'rsw-v1';

/** 그림 크기 (px). 브라우저·OS 설정과 상관없이 고정 */
export const CARD_SIZE_PX = 120;

export const TIMING = {
  /** 회차 사이 빈 화면 (기준 그림은 계속 보인다) */
  interTrialMs: 500,
  /** 규칙 낱말이 그림보다 먼저 나오는 시간 */
  cueLeadMs: 500,
  /** 그림이 보이는 최대 시간. 이 안에 답이 없으면 놓침 */
  responseWindowMs: 10000,
  /** 그림 뒤 이 시간보다 빠른 입력은 그림을 보고 누른 것으로 보지 않는다 */
  anticipationMs: 100,
  /** 블록 안내가 뜬 뒤 이 시간이 지나야 답 키로 시작한다 (안내를 못 보고 넘기지 않게) */
  introMinMs: 1000,
  /** 연습 피드백 */
  feedbackMs: 1200,
  /** 마지막 문구 */
  endMs: 1500,
} as const;

/** 연습 4회 = 기준마다 2회 (a·b 하나씩) */
export const PRACTICE_TRIALS = 4;
export const PRACTICE_PASS = 3;
export const PRACTICE_MAX_SERIES = 2;
export const SINGLE_TRIALS = 5;
export const SINGLE_PASS = 4;
export const MIXED_TRIALS = 30;
export const MIXED_NON_DOMINANT = 6;
/** 드문 기준 회차 앞에 오는 흔한 기준 회차 수 범위 */
export const MIXED_GAP_MIN = 2;
export const MIXED_GAP_MAX = 5;
/** 같은 쪽이 정답으로 연달아 나올 수 있는 최대 횟수 */
const MAX_SIDE_RUN = 3;

/** 본측정 최대 회차 */
export const MAIN_TRIAL_TOTAL = SINGLE_TRIALS * 2 + MIXED_TRIALS;

/** 바꾸기 전 기준 / 바꾼 뒤 기준 (= 섞기의 흔한 기준) */
export const PRE_DIMENSION: RuleDimension = 'color';
export const POST_DIMENSION: RuleDimension = 'shape';

/* ── 그림 ───────────────────────────────────────────────────────────────────── */

export type CardSet = 'practice' | 'main';
export type CardShape = 'circle' | 'triangle' | 'star' | 'heart';
export type CardColor = 'yellow' | 'blue' | 'white' | 'green';

export interface Card {
  shape: CardShape;
  color: CardColor;
}

/**
 * 기준 그림과 가운데 그림. a 는 왼쪽 모양 + 오른쪽 색, b 는 오른쪽 모양 + 왼쪽 색이다.
 * 그래서 모양 규칙의 답과 색 규칙의 답이 언제나 반대쪽이다.
 */
export const CARDS: Record<CardSet, { left: Card; right: Card; a: Card; b: Card }> = {
  main: {
    left: { shape: 'circle', color: 'yellow' },
    right: { shape: 'triangle', color: 'blue' },
    a: { shape: 'circle', color: 'blue' },
    b: { shape: 'triangle', color: 'yellow' },
  },
  practice: {
    left: { shape: 'star', color: 'white' },
    right: { shape: 'heart', color: 'green' },
    a: { shape: 'star', color: 'green' },
    b: { shape: 'heart', color: 'white' },
  },
};

export const answerOf = (dimension: RuleDimension, stimulus: RuleStimulus): RuleSide =>
  (dimension === 'shape') === (stimulus === 'a') ? 'left' : 'right';

/* ── 블록 ───────────────────────────────────────────────────────────────────── */

export interface RuleTrialSpec {
  dimension: RuleDimension;
  stimulus: RuleStimulus;
  answer: RuleSide;
  transition: 'switch' | 'repeat' | null;
}

export interface BlockSpec {
  kind: RuleBlockKind;
  /** 연습에서 몇 번째 묶음인가 (1~2). 본측정은 1 */
  series: number;
  trials: RuleTrialSpec[];
}

export type RulePlan = 'practice' | 'main';

const shuffle = <T,>(values: readonly T[], random: () => number): T[] => {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const longestRun = <T,>(values: readonly T[]) => {
  let best = values.length > 0 ? 1 : 0;
  let run = 1;
  for (let i = 1; i < values.length; i += 1) {
    run = values[i] === values[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
};

/** 연습 4회: 모양 a·b, 색 a·b 를 섞는다. 정답 쪽은 저절로 왼쪽 2 · 오른쪽 2 가 된다 */
export function makePracticeBlock(random: () => number = Math.random): RuleTrialSpec[] {
  const cells: [RuleDimension, RuleStimulus][] = [
    ['shape', 'a'],
    ['shape', 'b'],
    ['color', 'a'],
    ['color', 'b'],
  ];
  return shuffle(cells, random).map(([dimension, stimulus]) => ({
    dimension,
    stimulus,
    answer: answerOf(dimension, stimulus),
    transition: null,
  }));
}

/**
 * 한 기준만 쓰는 블록. a·b 가 반반(홀수면 무작위로 하나 더)이고 같은 쪽이 3번 넘게
 * 이어지지 않는다.
 */
export function makeSingleBlock(
  dimension: RuleDimension,
  count: number,
  random: () => number = Math.random,
): RuleTrialSpec[] {
  const half = Math.floor(count / 2);
  const extra: RuleStimulus[] = count % 2 === 1 ? [random() < 0.5 ? 'a' : 'b'] : [];
  const pool: RuleStimulus[] = [...Array<RuleStimulus>(half).fill('a'), ...Array<RuleStimulus>(half).fill('b'), ...extra];
  const maxRun = Math.min(MAX_SIDE_RUN, Math.max(1, half));
  let seq = pool;
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    seq = shuffle(pool, random);
    if (longestRun(seq) <= maxRun) break;
  }
  return seq.map((stimulus) => ({ dimension, stimulus, answer: answerOf(dimension, stimulus), transition: null }));
}

/**
 * 섞기 30회. 드문 기준(색) 6회, 각각 앞에 흔한 기준(모양)이 2~5회. 마지막 드문 기준 뒤에도
 * 흔한 기준이 1~5회 온다. a·b 는 15회씩(드문 기준 안에서도 3회씩), 같은 쪽은 3번 넘게
 * 이어지지 않는다.
 */
export function makeMixedBlock(random: () => number = Math.random): RuleTrialSpec[] {
  const dominantTotal = MIXED_TRIALS - MIXED_NON_DOMINANT;
  let dims: RuleDimension[] = [];
  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const gaps = Array.from(
      { length: MIXED_NON_DOMINANT },
      () => MIXED_GAP_MIN + Math.floor(random() * (MIXED_GAP_MAX - MIXED_GAP_MIN + 1)),
    );
    const tail = dominantTotal - gaps.reduce((a, b) => a + b, 0);
    if (tail < 1 || tail > MIXED_GAP_MAX) continue;
    dims = [];
    for (const gap of gaps) {
      dims.push(...Array<RuleDimension>(gap).fill(POST_DIMENSION), PRE_DIMENSION);
    }
    dims.push(...Array<RuleDimension>(tail).fill(POST_DIMENSION));
    break;
  }

  const half = MIXED_NON_DOMINANT / 2;
  const domHalf = dominantTotal / 2;
  const nonDomPool: RuleStimulus[] = [...Array<RuleStimulus>(half).fill('a'), ...Array<RuleStimulus>(half).fill('b')];
  const domPool: RuleStimulus[] = [...Array<RuleStimulus>(domHalf).fill('a'), ...Array<RuleStimulus>(domHalf).fill('b')];

  let specs: RuleTrialSpec[] = [];
  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const nonDom = shuffle(nonDomPool, random);
    const dom = shuffle(domPool, random);
    specs = dims.map((dimension, i) => {
      const stimulus = (dimension === PRE_DIMENSION ? nonDom : dom).pop() as RuleStimulus;
      const transition = i === 0 ? null : dimension === dims[i - 1] ? 'repeat' : 'switch';
      return { dimension, stimulus, answer: answerOf(dimension, stimulus), transition };
    });
    if (longestRun(specs.map((s) => s.answer)) <= MAX_SIDE_RUN) break;
  }
  return specs;
}

const practiceBlock = (series: number, random: () => number): BlockSpec => ({
  kind: 'practice',
  series,
  trials: makePracticeBlock(random),
});

/** 연습은 섞어서 4회, 본측정은 바꾸기 전(색) 먼저 */
export function firstBlock(plan: RulePlan, random: () => number = Math.random): BlockSpec {
  if (plan === 'practice') return practiceBlock(1, random);
  return { kind: 'preSwitch', series: 1, trials: makeSingleBlock(PRE_DIMENSION, SINGLE_TRIALS, random) };
}

export type NextStep = { block: BlockSpec } | { end: RuleStoppedAt };

const correctCount = (trials: readonly RuleTrial[]) => trials.filter((t) => t.outcome === 'correct').length;

/**
 * 블록 하나가 끝난 뒤 다음에 무엇을 할지. 기준(연습 4회 중 3회, 본측정 5회 중 4회)에
 * 못 미치면 원문처럼 그 자리에서 멈춘다. 연습만 한 번 더 기회가 있다.
 */
export function nextStep(block: BlockSpec, blockTrials: readonly RuleTrial[], random: () => number = Math.random): NextStep {
  const correct = correctCount(blockTrials);
  if (block.kind === 'practice') {
    if (correct >= PRACTICE_PASS) return { end: null };
    if (block.series < PRACTICE_MAX_SERIES) return { block: practiceBlock(block.series + 1, random) };
    return { end: 'practice' };
  }
  if (block.kind === 'preSwitch') {
    if (correct < SINGLE_PASS) return { end: 'preSwitch' };
    return { block: { kind: 'postSwitch', series: 1, trials: makeSingleBlock(POST_DIMENSION, SINGLE_TRIALS, random) } };
  }
  if (block.kind === 'postSwitch') {
    if (correct < SINGLE_PASS) return { end: 'postSwitch' };
    return { block: { kind: 'mixed', series: 1, trials: makeMixedBlock(random) } };
  }
  return { end: null };
}

/**
 * 키보드 입력을 답으로 바꾼다. 답이 아니면 null. ← → (숫자패드 4·6 도 같은 방향).
 * 마우스는 누른 그림의 data-side 로 정한다 (runner).
 */
export function sideOfKey(code: string): RuleSide | null {
  if (code === 'ArrowLeft' || code === 'Numpad4') return 'left';
  if (code === 'ArrowRight' || code === 'Numpad6') return 'right';
  return null;
}
