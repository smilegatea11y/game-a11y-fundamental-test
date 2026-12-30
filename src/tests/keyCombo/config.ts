import type { ComboInput, ComboKind } from '../../types/tests';

/**
 * 키 조합 테스트의 측정 조건 (SYSTEM_SPEC 4-4). 바꾸면 이전 참여자와 결과를
 * 비교할 수 없게 되므로 모집 시작 후에는 고치지 않는다. 바꿔야 한다면
 * KEY_COMBO_PROTOCOL 을 올려 결과에 어떤 조건으로 측정했는지가 남게 한다.
 *
 * 1부 "누른 채로 누르기"(C4·M3) — 필요한 키가 한순간에 모두 눌려 있으면 성공
 * 2부 "순서대로 누르기"(M6)     — 키 3개를 왼쪽부터 차례로
 *
 * Ctrl·Alt 는 쓰지 않는다. Ctrl+W(탭 닫기)·Ctrl+숫자(탭 이동)·Alt(메뉴) 같은 브라우저
 * 단축키는 웹페이지가 막을 수 없어, 측정 중 탭이 닫히거나 넘어갈 수 있다.
 */
export const KEY_COMBO_PROTOCOL = 'kc-v2';

export type ComboPart = 'hold' | 'sequence';

export interface ComboItem {
  kind: ComboKind;
  /**
   * 1부: 함께 눌려 있어야 하는 입력 (순서 무관). 2부: 누를 순서.
   * 'Shift' 는 왼쪽·오른쪽 어느 Shift 든 인정한다 — 오른손만 쓰는 사람은 오른쪽
   * Shift 를 쓰는 것이 실제 게임 환경이다. 'Mouse0' 은 마우스 왼쪽 버튼.
   */
  target: ComboInput[];
}

/**
 * 1부 조합 12종. 본측정에서 각 1회 — 같은 조합을 되풀이하지 않는다. 종류(kind)마다 3개씩.
 *
 * 무엇을 보나 (kc-v2, 2026-12-30): 게임은 키를 바꿔 쓸(리매핑) 수 있으므로 "어느 게임의
 * 어느 조합"이 아니라 **키보드의 여러 위치를 한 손으로 함께 누를 수 있는지**(가까운 2키·3키)와
 * **크게 벌리거나 두 손을 함께 쓸 수 있는지**(먼 2키·키+클릭)를 본다.
 * 그래서 한 종류 안의 세 조합은 서로 다른 줄·손가락을 쓰게 고르고, 특정 키(예: W)에
 * 몰리지 않게 한다. (kc-v1 은 이동 키 W 를 누른 채 하는 게임 조합 위주라 12개 중 9개에 W 가 있었다)
 */
const HOLD_ITEMS: readonly ComboItem[] = [
  // 가까운 2키 — 한 손, 줄이 다른 두 손가락
  { kind: 'near2', target: ['Shift', 'KeyW'] }, // 왼쪽 끝 새끼 + 윗줄
  { kind: 'near2', target: ['KeyD', 'KeyF'] }, // 가운데 줄 나란한 두 손가락
  { kind: 'near2', target: ['Space', 'KeyX'] }, // 엄지 + 아랫줄
  // 먼 2키 — 한 손이면 크게 벌리고, 아니면 두 손으로
  { kind: 'far2', target: ['KeyZ', 'Digit5'] }, // 아랫줄 끝 ↔ 숫자 줄 가운데 (세로로 벌리기)
  { kind: 'far2', target: ['KeyS', 'KeyL'] }, // 가운데 줄 왼쪽 ↔ 오른쪽 (가로로 벌리기)
  { kind: 'far2', target: ['KeyQ', 'KeyM'] }, // 왼쪽 위 ↔ 오른쪽 아래 (대각선)
  // 3키 — 한 손 세 손가락, 줄마다 하나씩
  { kind: 'three', target: ['Shift', 'KeyF', 'Space'] }, // 새끼 · 검지 · 엄지
  { kind: 'three', target: ['KeyQ', 'KeyE', 'KeyR'] }, // 윗줄 세 손가락
  { kind: 'three', target: ['KeyZ', 'KeyX', 'KeyC'] }, // 아랫줄 세 손가락
  // 키 + 마우스 왼쪽 버튼 — 두 손 협응, 키 위치를 달리한다
  { kind: 'keyMouse', target: ['KeyR', 'Mouse0'] }, // 윗줄
  { kind: 'keyMouse', target: ['Space', 'Mouse0'] }, // 엄지
  { kind: 'keyMouse', target: ['Shift', 'Mouse0'] }, // 왼쪽 끝 새끼
];

/**
 * 2부 순서 4종. 본측정에서 각 1회. 가까운 것과 먼 것의 차이가 "거리 비용"이다.
 * 가까운 것은 붙은 세 키를 차례로, 먼 것은 줄을 넘나들며 뻗는 순서다.
 */
const SEQUENCE_ITEMS: readonly ComboItem[] = [
  { kind: 'seqNear', target: ['Digit1', 'Digit2', 'Digit3'] }, // 숫자 줄 붙은 세 키
  { kind: 'seqNear', target: ['KeyX', 'KeyC', 'KeyV'] }, // 아랫줄 붙은 세 키
  { kind: 'seqFar', target: ['Digit1', 'Digit5', 'Digit9'] }, // 단축 칸을 건너뛰며
  { kind: 'seqFar', target: ['KeyZ', 'KeyT', 'Digit5'] }, // 아랫줄 → 윗줄 → 숫자 줄
];

export interface ComboRunConfig {
  part: ComboPart;
  /** 이 블록에서 나올 조합. 블록마다 다시 섞는다 */
  items: readonly ComboItem[];
  foreperiodMinMs: number;
  foreperiodMaxMs: number;
  /** 신호 후 이 시간 안에 완성하지 못하면 miss */
  responseWindowMs: number;
  /** 신호 후 이 시간보다 빠른 첫 입력은 신호를 보고 누른 것으로 보지 않는다 */
  anticipationMs: number;
  maxFalseStartsPerTrial: number;
  interTrialMs: number;
  recoverMs: number;
  openingMs: number;
}

const BASE = {
  foreperiodMinMs: 1000,
  foreperiodMaxMs: 2500,
  /* 조합은 읽고 손을 옮기는 시간까지 들어가므로 선택 반응속도와 같은 5초 */
  responseWindowMs: 5000,
  anticipationMs: 100,
  maxFalseStartsPerTrial: 3,
  interTrialMs: 800,
  recoverMs: 1500,
} as const;

export interface ComboBlock {
  key: 'holdPractice' | 'holdMain' | 'sequencePractice' | 'sequenceMain';
  practice: boolean;
  config: ComboRunConfig;
}

/**
 * 진행 순서. 1부 연습 1 → 1부 본측정 12 → 2부 연습 1 → 2부 본측정 4 (연습 포함 약 2분).
 * 블록 사이에 버튼을 두지 않고 반응 영역 안의 문구로 넘어간다.
 */
export const COMBO_BLOCKS: readonly ComboBlock[] = [
  {
    key: 'holdPractice',
    practice: true,
    config: { ...BASE, part: 'hold', items: [{ kind: 'near2', target: ['Shift', 'KeyD'] }], openingMs: 2000 },
  },
  { key: 'holdMain', practice: false, config: { ...BASE, part: 'hold', items: HOLD_ITEMS, openingMs: 2500 } },
  {
    key: 'sequencePractice',
    practice: true,
    config: { ...BASE, part: 'sequence', items: [{ kind: 'seqNear', target: ['KeyA', 'KeyS', 'KeyD'] }], openingMs: 3000 },
  },
  { key: 'sequenceMain', practice: false, config: { ...BASE, part: 'sequence', items: SEQUENCE_ITEMS, openingMs: 2500 } },
];

/** 같은 조합이 연달아 나오지 않게 섞는다 */
export function shuffleItems(items: readonly ComboItem[], random: () => number = Math.random): ComboItem[] {
  const same = (a: ComboItem, b: ComboItem) => a.target.join() === b.target.join();
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const seq = [...items];
    for (let i = seq.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    if (seq.every((item, i) => i === 0 || !same(item, seq[i - 1]))) return seq;
  }
  return [...items];
}

/**
 * 들어온 입력을 조합 입력으로 바꾼다.
 * ShiftLeft·ShiftRight → Shift, 숫자패드 숫자 → 숫자 줄 숫자. 나머지는 그대로.
 */
export function normalizeInput(code: string): ComboInput {
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  const numpad = /^Numpad(\d)$/.exec(code);
  return numpad ? `Digit${numpad[1]}` : code;
}

/** 화면에 보여줄 이름 */
export function inputLabel(input: ComboInput): string {
  if (input === 'Mouse0') return '클릭';
  return input.replace(/^Key|^Digit/, '');
}
