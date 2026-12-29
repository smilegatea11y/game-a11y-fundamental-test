import { TOKEN_ITEMS, TOKEN_ITEMS_VERSION } from '../../data/tokenItems';
import type { TokenPartSummary, TokenResult, TokenTrial } from '../../types/tests';
import { median, round1 } from '../stats';
import { TOKEN_PROTOCOL } from './config';

const PARTS = [1, 2, 3, 4, 5, 6] as const;
const r1 = (v: number | null) => (v === null ? null : round1(v));
const nums = (values: (number | null)[]) => values.filter((v): v is number => v !== null);

export function summarizeToken(trials: TokenTrial[]): TokenPartSummary[] {
  return PARTS.map((part) => {
    const inPart = trials.filter((t) => t.part === part);
    const first = inPart.map((t) => t.attempts[0]);
    return {
      part,
      items: inPart.length,
      score: inPart.reduce((sum, t) => sum + t.score, 0),
      maxScore: TOKEN_ITEMS.filter((i) => i.part === part).length,
      firstTryCorrect: first.filter((a) => a.correct).length,
      medianReadMs: r1(median(nums(first.map((a) => a.readMs)))),
      medianActMs: r1(median(nums(first.map((a) => a.actMs)))),
    };
  });
}

export function buildTokenResult(trials: TokenTrial[], discontinued: boolean, frameIntervalMs: number | null): TokenResult {
  return {
    protocol: TOKEN_PROTOCOL,
    itemsVersion: TOKEN_ITEMS_VERSION,
    discontinued,
    totalScore: trials.reduce((sum, t) => sum + t.score, 0),
    maxScore: TOKEN_ITEMS.length,
    parts: summarizeToken(trials),
    trials,
    environment: {
      frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
