import type { FlankerCongruency, FlankerDirection } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  방해 속 판단 (K2, 화살표 플랭커) — 측정 조건 (SYSTEM_SPEC 4-14)
 * ─────────────────────────────────────────────────────────────────────────────
 *  화살표 다섯 개가 한 줄로 나오고, 가운데 화살표 방향만 보고 왼쪽/오른쪽을 누른다.
 *  양옆 네 개는 가운데와 같은 방향(일치)이거나 반대 방향(불일치)이다. 게임에서
 *  이펙트·적이 많은 화면 속에서 필요한 것 하나만 골라 판단하는 능력에 해당한다.
 *
 *  근거 (문헌에서 온 것)
 *  - 과제 원형: 양옆 방해 자극이 가운데 판단을 늦춘다
 *    — Eriksen & Eriksen (1974), Perception & Psychophysics 16(1), 143–149
 *  - 화살표 방식·크기 비율·기다림·반응 제한: 주의 네트워크 검사(ANT)
 *    — Fan, McCandliss, Sommer, Raz & Posner (2002), J Cogn Neurosci 14(3), 340–347
 *    화살표 0.55°, 화살표 사이 0.06°, 다섯 개 전체 3.08° · 가운데 + 0.4~1.6초 무작위 ·
 *    화살표는 반응할 때까지, 최대 1.7초
 *    ⚠️ 이 수치는 ANT 를 설명하는 자료에서 널리 인용되는 값이고, 원문 본문에서는 아직 확인하지
 *    못했다 (2026-12-28, 원문 PDF 접속 실패). 원문을 확인하면 이 표시를 지운다
 *  - 짧은 판의 선례: NIH Toolbox 플랭커는 본측정 20회 (Zelazo 외 2013,
 *    Monographs of the SRCD 78(4)). 라이선스 도구라 구조만 참고한다
 *
 *  우리가 정한 값
 *  - ANT 의 예고 신호와 위·아래 위치 바꾸기는 다른 주의 기능(경계·방향 전환)을 재는 장치라
 *    뺐다. 화살표는 가운데 한 자리에만 나온다. 중립 조건(양옆이 막대)도 뺐다
 *  - 크기는 ANT 비율 그대로 약 2배 (2026-12-28). 화살표 40px · 간격 5px. 원 크기는 저시력
 *    참여자에게 시력 검사가 되고, 더 키우면 양옆이 멀어져 측정하려는 방해가 약해진다
 *  - 반응 제한 1.7초는 ANT 그대로 (2026-12-28 결정)
 *  - 진행은 반응에 맞춘다: 누르면 화살표가 사라지고 잠깐 뒤 다음 + 가 이어진다.
 *    ANT 처럼 한 회차를 4초로 고정하면 40회에 3분 가까이 걸린다
 *  - 연습 4회 (일치·불일치 × 왼쪽·오른쪽 한 번씩), 본측정 40회 (일치 20 · 불일치 20)
 *    (2026-12-28 결정). 한 사람의 "불일치 − 일치" 차이 값은 회차가 적으면 흔들림이 크다
 *    (Hedge, Powell & Sumner 2018, Behav Res Methods 50, 1166–1186). 그래서 반응시간
 *    차이와 오답률 차이를 둘 다 남긴다
 *  - 연습에서만 맞고 틀림을 알려 준다
 *
 *  바꾸면 FLANKER_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const FLANKER_PROTOCOL = 'flk-v1';

/** 화살표 하나의 너비·높이와 화살표 사이 간격 (px). 브라우저·OS 설정과 상관없이 고정 */
export const ARROW_WIDTH_PX = 40;
export const ARROW_HEIGHT_PX = 28;
export const ARROW_GAP_PX = 5;

export interface FlankerRunConfig {
  /** 일치·불일치 × 왼쪽·오른쪽 네 가지가 각각 몇 번씩. 회차 수 = perCell × 4 */
  perCell: number;
  /** 가운데 + 만 보이는 시간 (이 범위에서 무작위) */
  fixationMinMs: number;
  fixationMaxMs: number;
  /** 화살표가 보이는 최대 시간. 이 안에 답이 없으면 놓침 */
  responseWindowMs: number;
  /** 답한 뒤 다음 + 까지 빈 화면 */
  postResponseMs: number;
  /** 화살표 뒤 이 시간보다 빠른 입력은 화살표를 보고 누른 것으로 보지 않는다 */
  anticipationMs: number;
  /** 같은 조건(일치/불일치)이나 같은 방향이 연달아 나올 수 있는 최대 횟수 */
  maxRun: number;
  /** 연습: 틀렸을 때 문구를 띄우고 그만큼 더 쉰다 */
  feedback: boolean;
  feedbackMs: number;
  /** 블록 시작 문구를 보여 주는 시간 */
  openingMs: number;
}

const BASE = {
  fixationMinMs: 400,
  fixationMaxMs: 1600,
  responseWindowMs: 1700,
  postResponseMs: 500,
  anticipationMs: 100,
  maxRun: 3,
  feedbackMs: 1200,
} as const;

/** 연습 4회 — 네 가지를 한 번씩 */
export const PRACTICE_CONFIG: FlankerRunConfig = { ...BASE, perCell: 1, feedback: true, openingMs: 1500 };
/** 본측정 40회 — 네 가지를 10번씩 (일치 20 · 불일치 20), 약 1분 30초 */
export const MAIN_CONFIG: FlankerRunConfig = { ...BASE, perCell: 10, feedback: false, openingMs: 2500 };

export const trialCountOf = (config: FlankerRunConfig) => config.perCell * 4;

export interface FlankerTrialSpec {
  congruency: FlankerCongruency;
  /** 가운데 화살표 방향 = 정답 */
  target: FlankerDirection;
}

const CELLS: readonly FlankerTrialSpec[] = [
  { congruency: 'congruent', target: 'left' },
  { congruency: 'congruent', target: 'right' },
  { congruency: 'incongruent', target: 'left' },
  { congruency: 'incongruent', target: 'right' },
];

const longestRun = <T,>(values: readonly T[]) => {
  let best = values.length > 0 ? 1 : 0;
  let run = 1;
  for (let i = 1; i < values.length; i += 1) {
    run = values[i] === values[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
};

/**
 * 회차 순서. 네 가지가 같은 수로 섞이고, 같은 조건·같은 방향이 maxRun 번 넘게 이어지지 않는다.
 * 참여자마다 순서가 다르다.
 */
export function makeSequence(config: FlankerRunConfig, random: () => number = Math.random): FlankerTrialSpec[] {
  const pool = CELLS.flatMap((cell) => Array<FlankerTrialSpec>(config.perCell).fill(cell));
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const seq = [...pool];
    for (let i = seq.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    if (
      longestRun(seq.map((t) => t.congruency)) <= config.maxRun &&
      longestRun(seq.map((t) => t.target)) <= config.maxRun
    ) {
      return seq;
    }
  }
  return pool; // 도달하지 않는다 (조건을 만족하는 순서는 충분히 많다)
}

/** 양옆 화살표 방향 */
export const flankerDirectionOf = (spec: FlankerTrialSpec): FlankerDirection =>
  spec.congruency === 'congruent' ? spec.target : spec.target === 'left' ? 'right' : 'left';

/**
 * 들어온 입력을 답으로 바꾼다. 답이 아니면 null.
 * 키보드 ← → (숫자패드 4·6 도 같은 방향), 마우스 왼쪽(0)·오른쪽(2) 버튼.
 */
export function directionOfKey(code: string): FlankerDirection | null {
  if (code === 'ArrowLeft' || code === 'Numpad4') return 'left';
  if (code === 'ArrowRight' || code === 'Numpad6') return 'right';
  return null;
}

export function directionOfMouseButton(button: number): FlankerDirection | null {
  if (button === 0) return 'left';
  if (button === 2) return 'right';
  return null;
}
