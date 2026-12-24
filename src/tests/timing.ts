import { median, round1 } from './stats';

/**
 * 측정 엔진들이 같이 쓰는 시각 도구.
 *
 * 반응속도(rt-v1) 엔진은 이 파일보다 먼저 만들어져 같은 코드를 안에 갖고 있다.
 * 검증을 마친 측정 코드라 옮기지 않았다. 새 엔진은 이 파일을 쓴다.
 */

/**
 * Event.timeStamp 가 문서 시작 기준이 아닌 오래된 구현(에포크 ms)을 걸러낸다.
 * 그런 값이면 지금 시각으로 대신한다 — 정밀도는 떨어지지만 값이 틀리지는 않는다.
 */
export function eventTime(event: Event): number {
  const now = performance.now();
  const ts = event.timeStamp;
  return ts > 0 && ts <= now + 1000 ? ts : now;
}

/** 프레임 간격은 이 개수까지만 모은다. 중앙값을 내는 데 충분하다. */
const MAX_FRAME_SAMPLES = 600;

/**
 * 화면 갱신 간격을 잰다. 자극이 나타난 시각은 이 간격 단위로만 알 수 있으므로
 * 결과에 함께 남긴다.
 */
export function createFrameSampler() {
  let rafId = 0;
  let last = 0;
  const deltas: number[] = [];
  const frame = (now: number) => {
    if (last > 0 && deltas.length < MAX_FRAME_SAMPLES) deltas.push(now - last);
    last = now;
    rafId = requestAnimationFrame(frame);
  };
  return {
    start() {
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(rafId);
    },
    /** 중앙값(ms, 소수 첫째 자리). 표본이 없으면 null */
    result(): number | null {
      return deltas.length > 0 ? round1(median(deltas) as number) : null;
    },
  };
}
