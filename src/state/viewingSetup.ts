import { VIEWING_SETUP_COPY as C } from '../data/viewingSetupCopy';
import type { ConsentValidationError } from '../types/consent';
import type { ViewingSetup, ViewingSetupDraft } from '../types/viewingSetup';

/** 화면 맞추기 방식을 바꾸면 올린다 (카드 기준, 거리 구간 등) */
export const VIEWING_SETUP_PROTOCOL = 'vs-v1';

/**
 * 카드 크기. 교통카드·체크카드·신용카드·신분증은 모두 같은 국제 규격(ISO/IEC 7810 ID-1)이다.
 */
export const CARD_MM = { width: 85.6, height: 53.98, cornerRadius: 3.18 } as const;

/**
 * 슬라이더 범위 (CSS px). 화면 배율 200% 노트북(약 160px)부터 4K 모니터 100%·브라우저 축소
 * (약 650px)까지 들어가게 넓게 잡고, 창 너비를 넘지 않게 자른다.
 */
export const CARD_SLIDER = { minPx: 120, maxPx: 1000 } as const;

/** 처음 그리는 크기 — 웹 표준 가정(1인치 = 96 CSS px)에서의 카드 가로. 참여자가 맞추는 출발점일 뿐이다 */
export const CARD_START_PX = Math.round((CARD_MM.width / 25.4) * 96);

export const viewingSetupDomId = {
  heading: 'vs-heading',
  slider: 'vs-card-slider',
  cardSkipped: 'vs-card-skipped',
  distance: 'vs-distance',
  /** OptionGroup 이 선택지 id 를 `그룹id-값` 으로 만들므로 자유 입력란은 -input 으로 끝낸다 */
  distanceCm: 'vs-distance-measured-input',
} as const;

export const DISTANCE_CM_RANGE = { min: 10, max: 400 } as const;

/** 창 너비를 넘지 않는 슬라이더 최대값 */
export function cardSliderMax(viewportWidth: number): number {
  return Math.max(CARD_SLIDER.minPx + 1, Math.min(CARD_SLIDER.maxPx, Math.floor(viewportWidth - 64)));
}

export function emptyViewingSetupDraft(previous?: ViewingSetup): ViewingSetupDraft {
  return {
    cardWidthPx: CARD_START_PX,
    cardSkipped: false,
    // 다시 맞추는 경우(배율이 바뀜) 거리는 그대로일 가능성이 크니 앞의 답을 채워 둔다
    distance: previous?.distance ?? null,
    distanceCmText: previous?.distanceCm != null ? String(previous.distanceCm) : '',
  };
}

function parseCm(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const cm = Number(trimmed);
  return cm >= DISTANCE_CM_RANGE.min && cm <= DISTANCE_CM_RANGE.max ? cm : null;
}

/**
 * 더 적으면 맞는 값이 될 수 있는 입력 (예: 45 를 치는 도중의 "4"). 입력 중에는 틀렸다고 하지 않고,
 * 입력란을 벗어나거나 제출할 때만 오류로 보인다 (CLAUDE.md "실시간 검증은 미완성 입력을 틀렸다고 하지 않는다")
 */
export function isDistanceCmIncomplete(text: string): boolean {
  const trimmed = text.trim();
  return /^\d{1,2}$/.test(trimmed) && Number(trimmed) < DISTANCE_CM_RANGE.min;
}

/** 화면 순서(위 → 아래)대로 */
export function viewingSetupErrors(draft: ViewingSetupDraft): ConsentValidationError[] {
  const list: ConsentValidationError[] = [];
  if (draft.distance === null) {
    list.push({ key: 'distance', targetId: `${viewingSetupDomId.distance}-under30`, message: C.distance.missing });
  } else if (draft.distance === 'measured' && parseCm(draft.distanceCmText) === null) {
    list.push({
      key: 'distanceCm',
      targetId: viewingSetupDomId.distanceCm,
      message: draft.distanceCmText.trim() === '' ? C.distance.cmMissing : C.distance.cmInvalid,
    });
  }
  return list;
}

export function buildViewingSetup(draft: ViewingSetupDraft, reason: ViewingSetup['reason']): ViewingSetup {
  const distance = draft.distance ?? 'from50to70';
  return {
    protocol: VIEWING_SETUP_PROTOCOL,
    setAt: new Date().toISOString(),
    reason,
    card: draft.cardSkipped
      ? { status: 'skipped' }
      : {
          status: 'matched',
          widthPx: draft.cardWidthPx,
          mmPerPx: Math.round((CARD_MM.width / draft.cardWidthPx) * 10000) / 10000,
        },
    distance,
    distanceCm: distance === 'measured' ? parseCm(draft.distanceCmText) : null,
    devicePixelRatio: window.devicePixelRatio,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  };
}

/**
 * 화면 배율이 마지막으로 맞춘 때와 다른지. 브라우저 확대·축소, 윈도우 화면 배율 변경,
 * 다른 모니터로 창을 옮긴 경우에 바뀐다. 그러면 1픽셀의 실제 크기도 바뀌므로 다시 맞춘다.
 */
export function zoomChangedSince(setup: ViewingSetup): boolean {
  return Math.abs(setup.devicePixelRatio - window.devicePixelRatio) > 0.001;
}
