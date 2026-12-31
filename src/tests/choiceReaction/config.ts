import type { KeyCode } from '../../types/tests';

/**
 * 선택 반응속도 테스트의 측정 조건 (SYSTEM_SPEC 4-2). 바꾸면 이전 참여자와 결과를
 * 비교할 수 없게 되므로 모집 시작 후에는 고치지 않는다. 바꿔야 한다면
 * CHOICE_REACTION_PROTOCOL 을 올려 결과에 어떤 조건으로 측정했는지가 남게 한다.
 */
/**
 * crt-v2 (2026-12-31): 반응 키(영문 24 + 숫자 10)가 아닌 키도 틀림·너무 빠름으로 센다.
 * crt-v1 은 그런 키를 조용히 무시했다 (보조 키는 지금도 무시). runner.ts 머리말 참고
 */
export const CHOICE_REACTION_PROTOCOL = 'crt-v2';

/* ── 키 목록 ───────────────────────────────────────────────────────────────── */

/**
 * 영문 24개. O 와 I 는 뺀다 — 숫자 0·1 과 모양이 비슷해서, 반응이 느린 이유가
 * "찾기"가 아니라 "읽기"가 되어 버린다.
 */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('');
/** 숫자 10개. 키보드 위쪽 숫자 줄 순서 */
const DIGITS = '1234567890'.split('');

/** 나올 수 있는 키 (34개) */
export const FULL_KEYS: readonly KeyCode[] = [
  ...LETTERS.map((l) => `Key${l}`),
  ...DIGITS.map((d) => `Digit${d}`),
];

/** 화면에 보여줄 글자. KeyR → R, Digit3 → 3 */
export const keyLabel = (code: KeyCode) => code.replace(/^Key|^Digit/, '');

/**
 * 들어온 키 코드를 반응 키로 바꾼다. 반응 키가 아니면 null.
 * 숫자패드 숫자는 숫자 줄과 같은 숫자로 인정한다.
 */
export function normalizeKey(code: string): KeyCode | null {
  const numpad = /^Numpad(\d)$/.exec(code);
  const normalized = numpad ? `Digit${numpad[1]}` : code;
  return FULL_KEYS.includes(normalized) ? normalized : null;
}

/* ── 블록 ──────────────────────────────────────────────────────────────────── */

export interface ChoiceRunConfig {
  /** 이 블록에서 나올 수 있는 키 */
  keys: readonly KeyCode[];
  /** 키마다 몇 번씩 나오는지. 회차 수 = keys × perKey */
  perKey: number;
  /**
   * 정하면 위 회차 중 이만큼만 무작위로 뽑는다. 34개를 다 보여줄 필요는 없다 —
   * 반응을 느리게 만드는 것은 "34개 중 무엇이든 나올 수 있다"는 불확실성이지
   * 실제로 몇 개를 보여줬는지가 아니다.
   */
  sample?: number;
  /** 같은 키가 연달아 나올 수 있는 최대 횟수. 넘으면 순서를 다시 섞는다 */
  maxRun: number;
  foreperiodMinMs: number;
  foreperiodMaxMs: number;
  /** 신호 후 이 시간 안에 반응 키 입력이 없으면 miss */
  responseWindowMs: number;
  /** 신호 후 이 시간보다 빠른 반응은 신호를 보고 누른 것으로 보지 않는다 */
  anticipationMs: number;
  maxFalseStartsPerTrial: number;
  /** 맞힌 뒤 다음 대기가 시작되기까지의 간격 */
  interTrialMs: number;
  /** 오답·신호 전 입력·놓침 뒤 다음 대기까지의 간격 (안내 문구가 떠 있는 시간) */
  recoverMs: number;
  /** 블록 시작 문구를 보여주는 시간 */
  openingMs: number;
}

const BASE = {
  /*
   * 단순 반응속도(1.5~4초)보다 짧게 둔다. 어느 키가 나올지 모르므로 미리 누를
   * 수가 없어, 기다림을 길게 둘 이유가 없다.
   */
  foreperiodMinMs: 1000,
  foreperiodMaxMs: 2500,
  anticipationMs: 100,
  maxFalseStartsPerTrial: 3,
  interTrialMs: 800,
  recoverMs: 1500,
  /** 키마다 한 번씩만 뽑으므로 한 블록 안에서 같은 키는 다시 나오지 않는다 */
  maxRun: 1,
} as const;

/** 내려다보고 찾는 사람도 시간 안에 누를 수 있게 5초 */
const FULL = { ...BASE, keys: FULL_KEYS, responseWindowMs: 5000 } as const;

export interface ChoiceBlock {
  key: 'practice' | 'main';
  practice: boolean;
  config: ChoiceRunConfig;
}

/**
 * 진행 순서. 연습이 끝나면 버튼 없이 반응 영역 안의 문구로 본측정에 들어간다.
 * 횟수는 단순 반응속도(rt-v1)와 같은 연습 3 + 본측정 10 이다. 두 테스트의 차이가
 * "어떤 키가 나올지 아는가/모르는가" 하나만 남아야 둘을 나란히 비교할 수 있다.
 */
export const CHOICE_BLOCKS: readonly ChoiceBlock[] = [
  { key: 'practice', practice: true, config: { ...FULL, perKey: 1, sample: 3, openingMs: 1500 } },
  // 34개 중 서로 다른 10개 (연습 포함 약 1분)
  { key: 'main', practice: false, config: { ...FULL, perKey: 1, sample: 10, openingMs: 2500 } },
];

export const trialCountOf = (config: ChoiceRunConfig) => config.sample ?? config.keys.length * config.perKey;

/**
 * 키마다 같은 횟수가 되게 섞는다. 같은 키가 maxRun 번 넘게 이어지지 않게 한다.
 * sample 이 있으면 섞은 뒤 앞에서부터 그만큼만 쓴다.
 */
export function makeSequence(config: ChoiceRunConfig, random: () => number = Math.random): KeyCode[] {
  const pool = config.keys.flatMap((k) => Array<KeyCode>(config.perKey).fill(k));
  const count = trialCountOf(config);
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const seq = [...pool];
    for (let i = seq.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    let run = 1;
    let ok = true;
    for (let i = 1; i < seq.length; i += 1) {
      run = seq[i] === seq[i - 1] ? run + 1 : 1;
      if (run > config.maxRun) {
        ok = false;
        break;
      }
    }
    if (ok) return seq.slice(0, count);
  }
  return pool.slice(0, count); // 도달하지 않는다 (조건을 만족하는 순서는 충분히 많다)
}
