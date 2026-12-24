import type { SoundType } from '../../types/tests';
import { SOUND_TYPES } from '../audio';
import { MAIN_CONFIG as RT_MAIN, PRACTICE_CONFIG as RT_PRACTICE } from '../reactionTime/config';
import type { ReactionRunConfig } from '../reactionTime/config';

/**
 * 소리 반응속도 테스트(H1)의 측정 조건 (SYSTEM_SPEC 4-7). 바꾸면 이전 참여자와 결과를
 * 비교할 수 없게 되므로 모집 시작 후에는 고치지 않는다. 바꿔야 한다면 PROTOCOL 을 올린다.
 *
 * 시각 반응속도(rt-v1)와의 **차이**가 핵심 지표다. 그래서 대기 시간·반응 제한·
 * 너무 빠름 기준을 rt-v1 과 똑같이 둔다 — rt-v1 값을 직접 가져다 쓴다.
 * 횟수만 다르다: 연습 2회, 본측정은 소리 4종 × 2회 = 8회 (rt-v1 은 3 + 10).
 * 청각 테스트를 시리즈로 묶으며 전체 시간을 줄였다 (2026-12-23, 12 → 8회). 핵심 값은
 * 시각과 비교할 전체 중앙값이고, 종류별 값은 참고용이다.
 * 크기는 모두 기준 크기(0 dB) 고정 — 크기는 H4 가 잰다 (2026-12-23 결정).
 */
export const SOUND_REACTION_PROTOCOL = 'srt-v1';

/** 본측정에서 소리 하나당 횟수 */
export const PER_SOUND = 2;

export const SOUND_PRACTICE_CONFIG: ReactionRunConfig = { ...RT_PRACTICE, trials: 2 };
export const SOUND_MAIN_CONFIG: ReactionRunConfig = { ...RT_MAIN, trials: SOUND_TYPES.length * PER_SOUND };

/** 안내 화면의 "소리 들어 보기" 반복 간격. 네 소리가 돌아가며 난다 */
export const PREVIEW_INTERVAL_MS = 1500;

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const seq = [...items];
  for (let i = seq.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [seq[i], seq[j]] = [seq[j], seq[i]];
  }
  return seq;
}

/** 같은 소리가 연달아 나오지 않는 무작위 순서 */
function shuffleNoRepeat(items: readonly SoundType[], random: () => number): SoundType[] {
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const seq = shuffle(items, random);
    if (seq.every((s, i) => i === 0 || s !== seq[i - 1])) return seq;
  }
  return [...items];
}

/** 연습: 서로 다른 소리 2개. 본측정: 4종 × 2회, 연달아 같은 소리 없음 */
export function soundSequence(practice: boolean, random: () => number = Math.random): SoundType[] {
  if (practice) return shuffle(SOUND_TYPES, random).slice(0, SOUND_PRACTICE_CONFIG.trials);
  return shuffleNoRepeat(
    SOUND_TYPES.flatMap((s) => Array<SoundType>(PER_SOUND).fill(s)),
    random,
  );
}
