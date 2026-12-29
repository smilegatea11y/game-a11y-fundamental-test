import { PART_TOKENS, TOKENS } from '../../data/tokenItems';
import type { Token, TokenAnswer, TokenItem, TokenPartNo, TokenPick } from '../../data/tokenItems';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  지시 따르기 (K8) — 측정 조건 (SYSTEM_SPEC 4-20)
 * ─────────────────────────────────────────────────────────────────────────────
 *  조각 20개가 놓인 판을 보고, 글로 나온 지시를 다 읽으면 지시가 사라진 뒤 그대로 조각을 누른다.
 *
 *  근거 — 확인한 것: 토큰 검사 짧은 판 (De Renzi & Faglioni 1978) 원문 (2026-12-29)
 *  - 조각 20개 (동그라미·네모 × 큰·작은 × 다섯 색), 큰 것 30mm · 작은 것 20mm, 그림 1의 배치
 *  - 부분 1~6, 1·3·5부분은 조각 모두 · 2·4·6부분은 큰 조각만
 *  - 1~5부분: 틀리면 조각을 제자리에 두고 "다시 해 봅시다" 하고 한 번 더 — 처음에 맞으면 1점,
 *    두 번째에 맞으면 0.5점. 6부분은 다시 하지 않는다. 스스로 고친 것은 인정한다
 *  - 1~5부분에서 다섯 문항 잇달아 맞히지 못하면 그만둔다
 *  - 원래 판의 기준점 29 (짧은 판 36문항 기준) — 우리 판은 문항이 달라 이 기준을 쓰지 않는다
 *
 *  원문과 다른 점 (data/tokenItems.ts 머리 주석): 초록 → 파랑, 6부분 7문항만, 글로 보여 줌.
 *  우리가 정한 값 ⚠️ 문헌에서 가져온 수치가 아니다
 *  - 원문의 "5초 안에 시작하지 않으면 다시"는 쓰지 않는다 — 손이 느린 참여자는 이해해도
 *    5초를 넘길 수 있다. 대신 지시가 사라진 뒤 첫 조각을 누르기까지 걸린 시간을 남긴다
 *  - 원문은 그만둔 뒤에도 6부분을 할 수 있으면 하게 한다 — 그 판단은 검사자 몫이라
 *    여기서는 그만두면 끝낸다
 *  - 조각 크기 큰 것 96px · 작은 것 64px (원문 비율 3:2), 판 바탕·색은 stimulus.css .tok-*
 *  - 누른 조각은 한 번 더 누르면 취소된다 (원문의 "스스로 고친 것은 인정")
 *  - 연습 2문항 (누르는 방법만 익힌다), 제한 시간 없음
 *  - 안내 문구(시작·다시 보기·연습 결과·부분 바뀜)는 참여자가 넘길 때까지 둔다. 시간이 지나 저절로
 *    사라지지 않는다 — 읽는 속도가 느린 참여자가 놓치지 않게 (2026-12-29)
 *
 *  바꾸면 TOKEN_PROTOCOL 을 올린다. 지시문만 바꾸면 TOKEN_ITEMS_VERSION 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const TOKEN_PROTOCOL = 'tok-v1';

export const TIMING = {
  /** 본측정에서 한 문항을 마치고 다음 지시가 나오기까지 (빈 화면) */
  interTrialMs: 700,
  /** 안내 카드를 띄운 뒤 이 시간이 지나야 넘기는 입력을 받는다 — 앞 단계에서 누른 키가 이어져 넘어가지 않게 */
  cardMinMs: 600,
} as const;

/** 1~5부분에서 이만큼 잇달아 0점이면 그만둔다 (원문) */
export const DISCONTINUE_AFTER = 5;

/** 다시 하기가 있는 부분 (원문: 1~5부분) */
export const retryAllowed = (part: TokenPartNo) => part !== 6;

export function visibleTokens(part: TokenPartNo | 'practice'): Token[] {
  if (part === 'practice') return [...TOKENS];
  return PART_TOKENS[part] === 'all' ? [...TOKENS] : TOKENS.filter((t) => t.size === 'large');
}

const matches = (t: Token, pick: TokenPick) =>
  (pick.shape === undefined || t.shape === pick.shape) &&
  (pick.size === undefined || t.size === pick.size) &&
  (pick.color === undefined || t.color === pick.color);

const sameSet = (a: readonly Token[], b: readonly Token[]) =>
  a.length === b.length && a.every((t) => b.includes(t));

/** 고른 조각(순서 상관없음)이 정답인가. 판에 놓인 조각(visible) 가운데서 따진다 */
export function isCorrect(answer: TokenAnswer, selected: readonly Token[], visible: readonly Token[]): boolean {
  switch (answer.kind) {
    case 'none':
      return selected.length === 0;
    case 'oneOf':
      return selected.length === 1 && answer.picks.some((p) => matches(selected[0], p));
    case 'all': {
      // 조건마다 판에서 맞는 조각이 하나씩 있어야 한다 (지시문이 그렇게 쓰여 있다)
      const targets = answer.picks.map((p) => visible.filter((t) => matches(t, p)));
      if (targets.some((list) => list.length !== 1)) return false;
      return sameSet(selected, targets.map((list) => list[0]));
    }
    case 'allMatching': {
      const except = answer.except;
      const targets = visible.filter((t) => matches(t, answer.pick) && !(except && matches(t, except)));
      return sameSet(selected, targets);
    }
  }
}

/** 지시문마다 판에서 정답을 만들 수 있는지 (개발 중 확인용) */
export function answerIsSatisfiable(item: TokenItem): boolean {
  const visible = visibleTokens(item.part);
  const a = item.answer;
  if (a.kind === 'all') return a.picks.every((p) => visible.filter((t) => matches(t, p)).length === 1);
  if (a.kind === 'oneOf') return a.picks.some((p) => visible.some((t) => matches(t, p)));
  if (a.kind === 'allMatching') return visible.some((t) => matches(t, a.pick));
  return true;
}

/** 키보드 이동: 판에 놓인 조각 안에서 화살표 방향으로 한 칸 (없는 줄은 건너뛴다) */
export function moveCursor(current: Token | null, key: string, visible: readonly Token[]): Token | null {
  if (visible.length === 0) return null;
  if (current === null || !visible.includes(current)) return visible[0];
  const rows = [...new Set(visible.map((t) => t.row))].sort((a, b) => a - b);
  const at = (row: number, col: number) => visible.find((t) => t.row === row && t.col === col) ?? null;
  const rowIndex = rows.indexOf(current.row);
  switch (key) {
    case 'ArrowLeft':
      return at(current.row, Math.max(0, current.col - 1)) ?? current;
    case 'ArrowRight':
      return at(current.row, Math.min(4, current.col + 1)) ?? current;
    case 'ArrowUp':
      return rowIndex > 0 ? (at(rows[rowIndex - 1], current.col) ?? current) : current;
    case 'ArrowDown':
      return rowIndex < rows.length - 1 ? (at(rows[rowIndex + 1], current.col) ?? current) : current;
    default:
      return current;
  }
}
