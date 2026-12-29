import { SUBTITLE_ITEMS_VERSION } from '../../data/subtitleItems';
import type { SubtitleCell, SubtitleResult, SubtitleTrial } from '../../types/tests';
import { median, round1 } from '../stats';
import { PART_ORDER, SUBTITLE_PROTOCOL } from './config';
import type { SubtitleList } from './config';

const r1 = (v: number | null) => (v === null ? null : round1(v));
const nums = (values: (number | null)[]) => values.filter((v): v is number => v !== null);

export function summarizeSubtitle(trials: SubtitleTrial[]): SubtitleCell[] {
  return PART_ORDER.flatMap((part) =>
    (['plain', 'hard'] as const).map((version) => {
      const cell = trials.filter((t) => t.part === part && t.version === version);
      return {
        part,
        version,
        count: cell.length,
        correct: cell.filter((t) => t.choice === 'correct').length,
        wrong: cell.filter((t) => t.choice === 'wrong').length,
        unsure: cell.filter((t) => t.choice === 'unsure').length,
        medianReadMs: r1(median(nums(cell.map((t) => t.readMs)))),
        medianReadMsPerChar: r1(
          median(nums(cell.map((t) => (t.readMs === null || t.charCount === 0 ? null : t.readMs / t.charCount)))),
        ),
        medianAnswerMs: r1(median(nums(cell.map((t) => t.answerMs)))),
      };
    }),
  );
}

export function buildSubtitleResult(
  itemSet: number,
  list: SubtitleList,
  trials: SubtitleTrial[],
  frameIntervalMs: number | null,
): SubtitleResult {
  return {
    protocol: SUBTITLE_PROTOCOL,
    itemsVersion: SUBTITLE_ITEMS_VERSION,
    itemSet,
    list,
    trials,
    summary: summarizeSubtitle(trials),
    environment: {
      frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
