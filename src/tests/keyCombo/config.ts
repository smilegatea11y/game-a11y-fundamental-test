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
export const KEY_COMBO_PROTOCOL = 'kc-v1';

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
 * 1부 조합 12종. 본측정에서 각 1회 — 같은 조합을 되풀이하지 않고, PC 게임에서 실제로
 * 많이 쓰는 조합으로 고른다. 종류(kind)마다 3개씩이라 종류별 비교는 그대로 된다.
 * 이동(W·A)을 누른 채 다른 행동을 하는 것이 게임 조합의 대부분이라 W 가 자주 들어간다.
 */
const HOLD_ITEMS: readonly ComboItem[] = [
  // 가까운 2키 — 왼손이 이동 자세 그대로 누른다
  { kind: 'near2', target: ['Shift', 'KeyW'] }, // 달리기
  { kind: 'near2', target: ['KeyW', 'Space'] }, // 앞으로 점프
  { kind: 'near2', target: ['KeyW', 'KeyR'] }, // 이동하며 재장전
  // 먼 2키 — 이동을 유지한 채 손을 벌려야 한다
  { kind: 'far2', target: ['KeyW', 'KeyM'] }, // 이동하며 지도 열기
  { kind: 'far2', target: ['KeyW', 'Digit9'] }, // 이동하며 9번 단축 칸
  { kind: 'far2', target: ['KeyA', 'KeyK'] }, // 옆으로 이동하며 스킬 창
  // 3키
  { kind: 'three', target: ['Shift', 'KeyW', 'Space'] }, // 달리며 점프
  { kind: 'three', target: ['KeyW', 'KeyA', 'Space'] }, // 대각선 점프
  { kind: 'three', target: ['Shift', 'KeyW', 'KeyC'] }, // 달리다 미끄러지기(슬라이딩)
  // 키 + 마우스 왼쪽 버튼
  { kind: 'keyMouse', target: ['KeyW', 'Mouse0'] }, // 이동하며 사격
  { kind: 'keyMouse', target: ['Space', 'Mouse0'] }, // 점프하며 사격
  { kind: 'keyMouse', target: ['Shift', 'Mouse0'] }, // 여러 개 선택·아이템 빠르게 옮기기
];

/**
 * 2부 순서 4종. 본측정에서 각 1회. 가까운 것과 먼 것의 차이가 "거리 비용"이다.
 * 가까운 것은 스킬 연속 사용, 먼 것은 왼손이 줄을 넘나들며 뻗는 순서다.
 */
const SEQUENCE_ITEMS: readonly ComboItem[] = [
  { kind: 'seqNear', target: ['KeyQ', 'KeyW', 'KeyE'] }, // 스킬 Q·W·E 연속
  { kind: 'seqNear', target: ['Digit1', 'Digit2', 'Digit3'] }, // 단축 칸 1·2·3 연속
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
