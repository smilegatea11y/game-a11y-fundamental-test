/**
 * 화면 맞추기 — 시각 테스트 앞에서 한 번 하는 단계 (SYSTEM_SPEC 4-0).
 *
 * 같은 40px 글자라도 30cm 에서 보면 크고 80cm 에서 보면 절반으로 보인다. 화면 1픽셀의
 * 실제 크기도 모니터·화면 배율·브라우저 확대마다 다르다. 그래서 시각 테스트 결과(px)를
 * 참여자끼리 비교하려면 "1픽셀의 실제 크기"와 "화면까지의 거리"가 있어야 한다.
 *
 * 이 값으로 자극을 바꾸지 않는다. 기록만 하고, 보는 각도로 바꾸는 계산은 시스템 B 가 한다.
 * 입력값이 틀리면 측정 자체가 틀어지기 때문이다 (test-candidates 0-4).
 *
 * CSV 에서는 참여자 정보(info_) 묶음에 들어간다. 동의서에 "화면과의 평균 시청 거리"가
 * 기기 환경 항목으로 적혀 있고, 원래 기기사양(4단계)에서 묻던 값을 옮겨 온 것이다.
 */

/**
 * 화면과의 거리. 몸을 기준으로 고르게 해서 혼자서도 답할 수 있게 한다.
 * 'measured' 는 자로 잰 값을 직접 적은 경우 (옆에서 도와주는 사람이 있을 때).
 */
export type ViewingDistanceBand = 'under30' | 'from30to50' | 'from50to70' | 'over70' | 'measured';

/** 화면에 있는 동안의 입력값 (값이 바뀔 때마다 저장한다) */
export interface ViewingSetupDraft {
  /** 화면에 그린 카드 네모의 가로 (CSS px) */
  cardWidthPx: number;
  /** "카드가 없거나 맞추기 어려워요" */
  cardSkipped: boolean;
  distance: ViewingDistanceBand | null;
  /** 'measured' 일 때 적은 값 (cm, 입력 그대로) */
  distanceCmText: string;
}

export type ViewingSetupCard =
  | {
      status: 'matched';
      /** 카드에 맞춘 네모의 가로 (CSS px) */
      widthPx: number;
      /** 1 CSS px 의 실제 크기 (mm, 소수 넷째 자리) */
      mmPerPx: number;
    }
  | { status: 'skipped' };

export interface ViewingSetup {
  /** 화면 맞추기 방식 버전 (state/viewingSetup.ts 의 VIEWING_SETUP_PROTOCOL) */
  protocol: string;
  /** ISO 8601 */
  setAt: string;
  /** first — 처음, zoomChanged — 화면 배율(브라우저 확대 등)이 바뀌어 다시 맞춤 */
  reason: 'first' | 'zoomChanged';
  card: ViewingSetupCard;
  distance: ViewingDistanceBand;
  /** 'measured' 일 때만. 나머지는 구간만 남긴다 */
  distanceCm: number | null;
  /** 맞출 때의 화면 배율. 테스트 결과의 environment.devicePixelRatio 와 같으면 이 값이 그 테스트에 적용된다 */
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
}
