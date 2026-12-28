/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  위치 순서 기억 (K4, Corsi 블록) — 측정 조건 (SYSTEM_SPEC 4-15)
 * ─────────────────────────────────────────────────────────────────────────────
 *  블록이 차례로 켜지는 것을 보고, 끝나면 같은 순서로 누른다. 순서가 한 칸씩 길어진다.
 *  게임에서 스킬 순서·지도 경로·패턴을 기억하는 능력(시공간 작업기억)에 해당한다.
 *
 *  근거 — 원문에서 확인한 것
 *  - Brunetti, Del Gatto & Delogu (2014), eCorsi, Frontiers in Psychology 5, 939 (절차 부분)
 *    · 블록 0.5초 켜짐, 켜지는 간격 1초
 *    · 길이 2 부터, 기본 길이마다 2회
 *    · 같은 길이에서 하나라도 맞히면 한 칸 늘린다
 *    · 무작위 순서는 한 순서 안에서 같은 블록을 다시 쓰지 않는다 (최대 9개)
 *    · 연습은 길이 3 순서 3회
 *  - 과제 원형: Corsi (1972). 표준 절차·순서 목록·판 배치는 Kessels 외 (2000) — 원문을 아직
 *    구하지 못했다. 찾으면 대조해 보완한다
 *
 *  우리가 정한 값 (2026-12-28)
 *  - 판은 원판의 불규칙한 9개 배치 대신 **3×3 격자**. 원판 좌표는 Kessels 2000 원문과 eCorsi
 *    부록에만 있어 구하지 못했고, 격자여야 키보드로 같은 자리를 짝지을 수 있다. 원판 기준
 *    점수와 직접 비교하지 않는다 (참여자끼리 비교한다)
 *  - 순서는 미리 정한 목록 대신 참여자마다 무작위 (Kessels 목록을 구하지 못했다)
 *  - 둘 다 틀리면 끝낸다 (2회 중 1회 기준의 반대). 최대 길이 9
 *  - 앞으로 순서만. 거꾸로 순서는 시간 때문에 뺐다
 *  - 답하는 시간 제한 없음. 블록에 글자를 쓰지 않는다 (글자로 외우면 측정하는 기억이 바뀐다)
 *  - 키보드: 숫자패드 7 8 9 / 4 5 6 / 1 2 3, 또는 Q W E / A S D / Z X C (2026-12-28 결정)
 *  - 연습에서만 맞고 틀림을 알려 준다
 *
 *  바꾸면 CORSI_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const CORSI_PROTOCOL = 'corsi-v1';

/** 격자 칸 수 (3×3). 칸 번호는 왼쪽 위 0 부터 오른쪽으로, 줄 바꿔 8 까지 */
export const GRID_SIZE = 3;
export const BLOCK_COUNT = GRID_SIZE * GRID_SIZE;
/** 블록 한 변과 블록 사이 간격 (px). 브라우저·OS 설정과 상관없이 고정 */
export const BLOCK_PX = 88;
export const BLOCK_GAP_PX = 24;

export interface CorsiTiming {
  /** 블록 하나가 켜져 있는 시간 */
  flashMs: number;
  /** 블록이 켜지는 간격 (켜짐 시작 → 다음 켜짐 시작) */
  onsetIntervalMs: number;
  /** "잘 보세요" 뒤 첫 블록까지 */
  leadMs: number;
  /** 누른 블록을 잠깐 밝혀 눌렸음을 보여 주는 시간 */
  tapFlashMs: number;
  /** 마지막으로 누른 뒤 회차를 끝내기까지 (마지막 누름 표시가 보이게) */
  afterLastTapMs: number;
  /** 회차 사이 빈 시간 */
  gapMs: number;
  /** 연습: 맞고 틀림 문구를 보여 주는 시간 */
  feedbackMs: number;
  /** 블록 시작 문구를 보여 주는 시간 */
  openingMs: number;
}

const TIMING = {
  flashMs: 500,
  onsetIntervalMs: 1000,
  leadMs: 1000,
  tapFlashMs: 200,
  afterLastTapMs: 300,
  gapMs: 1000,
  feedbackMs: 1200,
} as const;

export const PRACTICE_TIMING: CorsiTiming = { ...TIMING, openingMs: 1500 };
export const MAIN_TIMING: CorsiTiming = { ...TIMING, openingMs: 2500 };

/** 연습: 길이 3 순서 3회 (원문 그대로) */
export const PRACTICE_LENGTH = 3;
export const PRACTICE_TRIALS = 3;

/** 본측정: 길이 2 부터 9 까지, 길이마다 2회 */
export const START_LENGTH = 2;
export const MAX_LENGTH = BLOCK_COUNT;
export const TRIALS_PER_LENGTH = 2;

/** 같은 블록을 다시 쓰지 않는 무작위 순서 */
export function makeSequence(length: number, random: () => number = Math.random): number[] {
  const pool = Array.from({ length: BLOCK_COUNT }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, length);
}

/**
 * 키 → 칸 번호. 격자와 자리가 같은 키만 받는다.
 * 숫자패드는 NumLock 과 상관없이 event.code 가 Numpad7 등으로 들어온다.
 */
const KEY_TO_BLOCK: Record<string, number> = {
  Numpad7: 0, Numpad8: 1, Numpad9: 2,
  Numpad4: 3, Numpad5: 4, Numpad6: 5,
  Numpad1: 6, Numpad2: 7, Numpad3: 8,
  KeyQ: 0, KeyW: 1, KeyE: 2,
  KeyA: 3, KeyS: 4, KeyD: 5,
  KeyZ: 6, KeyX: 7, KeyC: 8,
};

export const blockOfKey = (code: string): number | null => KEY_TO_BLOCK[code] ?? null;

/** 안내 화면에 보여 줄 키 배치 (칸 번호 순서) */
export const KEY_LABELS: readonly { numpad: string; letter: string }[] = [
  { numpad: '7', letter: 'Q' }, { numpad: '8', letter: 'W' }, { numpad: '9', letter: 'E' },
  { numpad: '4', letter: 'A' }, { numpad: '5', letter: 'S' }, { numpad: '6', letter: 'D' },
  { numpad: '1', letter: 'Z' }, { numpad: '2', letter: 'X' }, { numpad: '3', letter: 'C' },
];
