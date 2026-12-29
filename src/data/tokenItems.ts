/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  지시 따르기 테스트 (K8) 조각과 지시문 — 담당자가 코드를 몰라도 고칠 수 있게 로직과 분리한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  바탕: 토큰 검사 짧은 판 (De Renzi & Faglioni 1978, Cortex 14:41-49 — 원문 확인 2026-12-29).
 *  원문은 36문항 · 6부분(7 · 4 · 4 · 4 · 4 · 13)이고, 조각 20개를 그림 1의 자리에 놓는다.
 *
 *  원문과 다른 점 (2026-12-29 결정)
 *   1. 초록 → 파랑. 원문 색(검정·흰·빨강·노랑·초록)에는 빨강과 초록이 함께 있어 색각이상 참여자는
 *      지시를 이해해도 틀린다. 원문도 "파랑과 초록을 헷갈린다"는 이유로 파랑 대신 검정을 넣었다.
 *      초록을 빼므로 그 문제는 생기지 않는다. 그래서 29번의 "없는 색"은 원문의 파랑 대신 초록이다
 *   2. 6부분은 누르기만으로 할 수 있는 지시 7개만 남겼다 (원문 번호 26·27·29·33·34·35·36).
 *      놓기·옮기기·사이에 두기·천천히/빨리 누르기(24·25·28·30·31·32)는 끌어 놓기·빠르기 조절 같은
 *      조작 능력이 섞여서 뺐다
 *   3. 원문은 조각을 앞에 두고 말로 들려준다. 여기서는 글로 보여 주고(판은 숨김), 다 읽으면 지시가
 *      사라지고 판이 나온 뒤 조각을 누른다
 *   4. 지시문은 우리말로 옮겼다. 낱말은 쉬운 말(동그라미·네모·큰·작은·색 이름)만 쓴다
 *  ⚠️ 확정 필요 — 우리말 지시문은 사내 검토 전 초안이다
 *
 *  지시문을 바꾸면 TOKEN_ITEMS_VERSION 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const TOKEN_ITEMS_VERSION = 'tok-items-v1';

export type TokenShape = 'circle' | 'square';
export type TokenSize = 'large' | 'small';
export type TokenColor = 'red' | 'yellow' | 'blue' | 'black' | 'white';

export interface Token {
  /** 예: 'large-circle-red' */
  id: string;
  size: TokenSize;
  shape: TokenShape;
  color: TokenColor;
  /** 판의 줄 (0~3) · 칸 (0~4) */
  row: number;
  col: number;
}

/**
 * 판 배치 — 원문 그림 1 그대로, 초록 자리에 파랑.
 *  1줄 큰 동그라미 · 2줄 큰 네모 · 3줄 작은 동그라미 · 4줄 작은 네모
 */
const ROWS: readonly [TokenSize, TokenShape, readonly TokenColor[]][] = [
  ['large', 'circle', ['red', 'black', 'yellow', 'white', 'blue']],
  ['large', 'square', ['black', 'red', 'white', 'blue', 'yellow']],
  ['small', 'circle', ['white', 'black', 'yellow', 'red', 'blue']],
  ['small', 'square', ['yellow', 'blue', 'red', 'black', 'white']],
];

export const TOKENS: readonly Token[] = ROWS.flatMap(([size, shape, colors], row) =>
  colors.map((color, col) => ({ id: `${size}-${shape}-${color}`, size, shape, color, row, col })),
);

/** 조각 조건. 비워 둔 항목은 따지지 않는다 (예: { shape: 'circle' } = 동그라미 아무거나) */
export interface TokenPick {
  shape?: TokenShape;
  size?: TokenSize;
  color?: TokenColor;
}

/**
 * 정답 규칙 (판에 놓인 조각 가운데서 따진다)
 *  oneOf       — 조건에 맞는 조각 하나만 누른다 (여럿이 맞으면 그 가운데 아무거나)
 *  all         — 조건마다 맞는 조각을 하나씩 모두 누르고, 다른 조각은 누르지 않는다. 순서는 따지지 않는다
 *  allMatching — 조건에 맞는 조각을 모두 누른다 (except 에 맞는 것은 빼고)
 *  none        — 아무것도 누르지 않는다
 */
export type TokenAnswer =
  | { kind: 'oneOf'; picks: readonly TokenPick[] }
  | { kind: 'all'; picks: readonly TokenPick[] }
  | { kind: 'allMatching'; pick: TokenPick; except?: TokenPick }
  | { kind: 'none' };

export type TokenPartNo = 1 | 2 | 3 | 4 | 5 | 6;

export interface TokenItem {
  /** 원문 문항 번호 (1~36) */
  no: number;
  part: TokenPartNo;
  text: string;
  answer: TokenAnswer;
}

/** 부분마다 판에 놓는 조각. 원문: 1·3·5부분은 모두, 2·4·6부분은 큰 조각만 */
export const PART_TOKENS: Record<TokenPartNo, 'all' | 'large'> = {
  1: 'all',
  2: 'large',
  3: 'all',
  4: 'large',
  5: 'all',
  6: 'large',
};

const one = (pick: TokenPick): TokenAnswer => ({ kind: 'oneOf', picks: [pick] });
const both = (...picks: TokenPick[]): TokenAnswer => ({ kind: 'all', picks });

export const TOKEN_ITEMS: readonly TokenItem[] = [
  /* ── 1부분: 조각 모두 — 낱말 하나만 알면 되는 지시 ── */
  { no: 1, part: 1, text: '동그라미를 하나 누르세요.', answer: one({ shape: 'circle' }) },
  { no: 2, part: 1, text: '네모를 하나 누르세요.', answer: one({ shape: 'square' }) },
  { no: 3, part: 1, text: '노란 조각을 하나 누르세요.', answer: one({ color: 'yellow' }) },
  { no: 4, part: 1, text: '빨간 것을 하나 누르세요.', answer: one({ color: 'red' }) },
  { no: 5, part: 1, text: '검은 것을 하나 누르세요.', answer: one({ color: 'black' }) },
  { no: 6, part: 1, text: '파란 것을 하나 누르세요.', answer: one({ color: 'blue' }) },
  { no: 7, part: 1, text: '흰 것을 하나 누르세요.', answer: one({ color: 'white' }) },

  /* ── 2부분: 큰 조각만 — 색 + 모양 ── */
  { no: 8, part: 2, text: '노란 네모를 누르세요.', answer: one({ color: 'yellow', shape: 'square' }) },
  { no: 9, part: 2, text: '검은 동그라미를 누르세요.', answer: one({ color: 'black', shape: 'circle' }) },
  { no: 10, part: 2, text: '파란 동그라미를 누르세요.', answer: one({ color: 'blue', shape: 'circle' }) },
  { no: 11, part: 2, text: '흰 네모를 누르세요.', answer: one({ color: 'white', shape: 'square' }) },

  /* ── 3부분: 조각 모두 — 크기 + 색 + 모양 ── */
  { no: 12, part: 3, text: '작은 흰 동그라미를 누르세요.', answer: one({ size: 'small', color: 'white', shape: 'circle' }) },
  { no: 13, part: 3, text: '큰 노란 네모를 누르세요.', answer: one({ size: 'large', color: 'yellow', shape: 'square' }) },
  { no: 14, part: 3, text: '큰 파란 네모를 누르세요.', answer: one({ size: 'large', color: 'blue', shape: 'square' }) },
  { no: 15, part: 3, text: '작은 검은 동그라미를 누르세요.', answer: one({ size: 'small', color: 'black', shape: 'circle' }) },

  /* ── 4부분: 큰 조각만 — 색 + 모양 두 개 ── */
  {
    no: 16,
    part: 4,
    text: '빨간 동그라미와 파란 네모를 누르세요.',
    answer: both({ color: 'red', shape: 'circle' }, { color: 'blue', shape: 'square' }),
  },
  {
    no: 17,
    part: 4,
    text: '노란 네모와 검은 네모를 누르세요.',
    answer: both({ color: 'yellow', shape: 'square' }, { color: 'black', shape: 'square' }),
  },
  {
    no: 18,
    part: 4,
    text: '흰 네모와 파란 동그라미를 누르세요.',
    answer: both({ color: 'white', shape: 'square' }, { color: 'blue', shape: 'circle' }),
  },
  {
    no: 19,
    part: 4,
    text: '흰 동그라미와 빨간 동그라미를 누르세요.',
    answer: both({ color: 'white', shape: 'circle' }, { color: 'red', shape: 'circle' }),
  },

  /* ── 5부분: 조각 모두 — 크기 + 색 + 모양 두 개 ── */
  {
    no: 20,
    part: 5,
    text: '큰 흰 동그라미와 작은 파란 네모를 누르세요.',
    answer: both(
      { size: 'large', color: 'white', shape: 'circle' },
      { size: 'small', color: 'blue', shape: 'square' },
    ),
  },
  {
    no: 21,
    part: 5,
    text: '작은 검은 동그라미와 큰 노란 네모를 누르세요.',
    answer: both(
      { size: 'small', color: 'black', shape: 'circle' },
      { size: 'large', color: 'yellow', shape: 'square' },
    ),
  },
  {
    no: 22,
    part: 5,
    text: '큰 파란 네모와 큰 빨간 네모를 누르세요.',
    answer: both(
      { size: 'large', color: 'blue', shape: 'square' },
      { size: 'large', color: 'red', shape: 'square' },
    ),
  },
  {
    no: 23,
    part: 5,
    text: '큰 흰 네모와 작은 파란 동그라미를 누르세요.',
    answer: both(
      { size: 'large', color: 'white', shape: 'square' },
      { size: 'small', color: 'blue', shape: 'circle' },
    ),
  },

  /* ── 6부분: 큰 조각만 — 문법 (원문 13개 가운데 누르기로 할 수 있는 7개) ── */
  {
    no: 26,
    part: 6,
    text: '검은 동그라미와 빨간 네모를 누르세요.',
    answer: both({ color: 'black', shape: 'circle' }, { color: 'red', shape: 'square' }),
  },
  {
    no: 27,
    part: 6,
    text: '검은 동그라미 또는 빨간 네모를 누르세요.',
    answer: {
      kind: 'oneOf',
      picks: [
        { color: 'black', shape: 'circle' },
        { color: 'red', shape: 'square' },
      ],
    },
  },
  /* 원문 "파란 동그라미가 있으면" — 원문 판에 없는 색이 파랑이었다. 여기서는 초록이 없다 */
  { no: 29, part: 6, text: '초록 동그라미가 있으면 빨간 네모를 누르세요.', answer: { kind: 'none' } },
  {
    no: 33,
    part: 6,
    text: '파란 것만 빼고 동그라미를 모두 누르세요.',
    answer: { kind: 'allMatching', pick: { shape: 'circle' }, except: { color: 'blue' } },
  },
  /* 원문은 "no" 를 힘주어 말하고 잠깐 쉰다. 글에서는 줄표와 쉼표로 나타낸다 */
  { no: 34, part: 6, text: '빨간 동그라미를 — 아니, 흰 네모를 누르세요.', answer: both({ color: 'white', shape: 'square' }) },
  { no: 35, part: 6, text: '흰 네모 대신 노란 동그라미를 누르세요.', answer: both({ color: 'yellow', shape: 'circle' }) },
  {
    no: 36,
    part: 6,
    text: '노란 동그라미를 누르는 것과 함께 검은 동그라미도 누르세요.',
    answer: both({ color: 'yellow', shape: 'circle' }, { color: 'black', shape: 'circle' }),
  },
];

/** 연습 — 누르는 방법만 익힌다 (본측정 지시와 겹치지 않게). 조각은 모두 놓는다 */
export const TOKEN_PRACTICE: readonly TokenItem[] = [
  { no: 0, part: 1, text: '아무 조각이나 하나 누르세요.', answer: { kind: 'oneOf', picks: [{}] } },
  { no: 0, part: 1, text: '흰 동그라미를 모두 누르세요.', answer: { kind: 'allMatching', pick: { color: 'white', shape: 'circle' } } },
];
