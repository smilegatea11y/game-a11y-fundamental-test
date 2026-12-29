import { SUBTITLE_SETS } from '../../data/subtitleItems';
import type { SubtitleItem, SubtitleSet } from '../../data/subtitleItems';
import type { SubtitlePart, SubtitleVersion } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  자막 읽기 (K6) — 측정 조건 (SYSTEM_SPEC 4-19)
 * ─────────────────────────────────────────────────────────────────────────────
 *  게임 안내문 같은 짧은 글을 읽고 "다 읽었어요"를 누르면 글이 사라지고 질문이 나온다.
 *  같은 내용을 쉬운 판과 어려운 판으로 써 두고, 판에 따른 정답률·읽은 시간의 차이를 본다.
 *
 *  근거 — 확인한 것 (2026-12-29)
 *  - 지침: WCAG 3.1.3 특이한 낱말 · 3.1.4 줄임말 · 3.1.5 읽기 수준 (AAA), W3C COGA 4.4.1 쉬운
 *    낱말 · 4.4.3 문장 속 문장 피하기 · 4.4.5 짧은 문장 한 가지씩, Game Accessibility Guidelines
 *    "쉽고 분명한 말 쓰기"(인지 기본) — 해설 페이지에서 확인
 *  - 같은 글을 두 판으로 쓰고 한 사람은 한 판만 읽게 짜는 방식, "다 읽었어요" 버튼으로 읽은
 *    시간 재기, "글에 없었어요" 같은 모를 때의 선택지: Säuberli 외 2024 (CHI) 원문,
 *    Martínez 외 2023 (PNAS) 원문. 어려운 판을 대충 읽어 더 빨리 넘길 수 있으므로 읽은 시간은
 *    정답률과 함께만 해석한다 (Säuberli 외 2024)
 *  - 지적장애인 대상으로는 쉽게 고친 판의 효과가 작거나 없었다는 결과가 많다 (Fajardo 외 2014,
 *    Buell 외 2020 — 초록 확인, Chinn & Homeyard 2017 — 원문 확인). 이 테스트는 효과를 전제하지
 *    않고, 사람마다 쉬운 판이 도움이 되는지를 본다
 *
 *  우리가 정한 값 ⚠️ 문헌에서 가져온 수치가 아니다
 *  - 부분마다 8문항 (쉬운 판 4 · 어려운 판 4), 연습 1문항, 질문 하나에 선택지 3 + 잘 모르겠어요
 *  - 글은 "다 읽었어요" 뒤 사라진다 (게임 자막처럼, 2026-12-29 결정). 제한 시간 없음
 *  - 글 크기 28px 고정, 글 상자 폭 640px (stimulus.css .sub-text)
 *  - 문항 글 자체는 사내 검토 전 초안 (data/subtitleItems.ts). 같은 수준 세 세트를 본측정 시작
 *    차례로 돌려 쓴다 — 그만두고 다시 할 때 같은 글을 또 읽지 않게 (setForAttempt)
 *
 *  바꾸면 SUBTITLE_PROTOCOL 을 올린다. 문항 글만 바꾸면 SUBTITLE_ITEMS_VERSION 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const SUBTITLE_PROTOCOL = 'sub-v1';

export const PART_ORDER: readonly SubtitlePart[] = ['words', 'sentences'];

export const TIMING = {
  /** 답한 뒤 다음 글이 나오기까지 */
  interTrialMs: 700,
  /** 부분 안내를 띄운 뒤 이 시간이 지나야 시작 입력을 받는다 (안내를 읽기 전에 넘어가지 않게) */
  introMinMs: 600,
  /** 연습 정답 알림이 떠 있는 시간 */
  feedbackMs: 2500,
} as const;

export type SubtitleList = 'A' | 'B';

/**
 * 묶음 A 는 부분마다 홀수 번째 글을 어려운 판으로, B 는 짝수 번째 글을 어려운 판으로 보여 준다.
 * 두 묶음을 합치면 모든 글이 두 판으로 한 번씩 나온다 (참여자 사이에서 균형).
 */
export function versionOf(set: SubtitleSet, item: SubtitleItem, list: SubtitleList): SubtitleVersion {
  const inPart = set.items.filter((i) => i.part === item.part);
  const odd = inPart.indexOf(item) % 2 === 0; // 0부터 세므로 0·2·4… 가 홀수 번째
  return (list === 'A') === odd ? 'hard' : 'plain';
}

export interface SubtitleTrialSpec {
  item: SubtitleItem;
  version: SubtitleVersion;
  text: string;
  /** 화면에 놓을 선택지 세 개 (정답 자리는 섞는다). 4번은 항상 잘 모르겠어요 */
  options: readonly string[];
  correctPosition: number;
}

export const shuffle = <T,>(values: readonly T[], random: () => number): T[] => {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** 부분 하나의 회차 목록. 글 순서와 선택지 순서를 섞는다 */
export function makePart(
  set: SubtitleSet,
  part: SubtitlePart,
  list: SubtitleList,
  random: () => number = Math.random,
): SubtitleTrialSpec[] {
  return shuffle(
    set.items.filter((i) => i.part === part),
    random,
  ).map((item) => {
    const version = versionOf(set, item, list);
    const options = shuffle([item.correct, ...item.wrong], random);
    return {
      item,
      version,
      text: version === 'hard' ? item.hard : item.plain,
      options,
      correctPosition: options.indexOf(item.correct) + 1,
    };
  });
}

/**
 * 본측정을 몇 번째 시작하는지(이전에 시작한 횟수, 0부터)로 세트를 고른다.
 * 처음 1세트 → 그만두고 다시 하면 2세트 → 3세트 → 다시 1세트
 */
export const setForAttempt = (previousStarts: number): SubtitleSet =>
  SUBTITLE_SETS[Math.max(0, previousStarts) % SUBTITLE_SETS.length];

/** 세트마다 문항 수가 같다 (data/subtitleItems.ts) */
export const TOTAL_ITEMS = SUBTITLE_SETS[0].items.length;

/** 띄어쓰기를 뺀 글자 수 */
export const charCountOf = (text: string) => text.replace(/\s/g, '').length;

/** 숫자 키 → 선택지 자리. 숫자 줄과 숫자패드 모두 */
export function positionOfKey(code: string): number | null {
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(code);
  return m ? Number(m[1]) : null;
}
