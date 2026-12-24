import { eventTime } from '../timing';

/**
 * 청각 측정 엔진들의 입력 수신 (H2~H4). 다른 테스트 엔진과 같은 규칙이다.
 *
 * - 모든 키의 기본 동작을 막는다. **Esc 는 항상 그만두기** — 키보드 함정 방지
 * - 길게 눌러 자동 반복되는 keydown 은 버린다
 * - 마우스만 반응으로 센다 (터치·펜은 세지 않는다). 우클릭 메뉴와 마우스 옆 버튼
 *   (뒤로·앞으로 — 누르면 브라우저가 이전 페이지로 간다)은 막는다
 * - 창·탭을 벗어나면 그만둔다
 */

export type AbortCause = 'user' | 'focusLost';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export interface TrialInputHandlers {
  onKey: (event: KeyboardEvent, at: number) => void;
  onMouse: (event: PointerEvent, at: number) => void;
  onAbort: (cause: AbortCause) => void;
}

/** 붙이고, 떼는 함수를 돌려준다 */
export function attachTrialInput(arena: HTMLElement, h: TrialInputHandlers): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    event.preventDefault();
    if (event.key === 'Escape') {
      h.onAbort('user');
      return;
    }
    if (event.repeat) return;
    h.onKey(event, eventTime(event));
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    event.preventDefault();
    h.onMouse(event, eventTime(event));
  };
  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  const onContextMenu = (event: Event) => event.preventDefault();
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') h.onAbort('focusLost');
  };
  const onBlur = () => h.onAbort('focusLost');

  window.addEventListener('keydown', onKeyDown, true);
  arena.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('mousedown', onMouseButton, true);
  window.addEventListener('mouseup', onMouseButton, true);
  window.addEventListener('contextmenu', onContextMenu, true);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', onBlur);

  return () => {
    window.removeEventListener('keydown', onKeyDown, true);
    arena.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    window.removeEventListener('contextmenu', onContextMenu, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
  };
}

/** 회차 사이 대기 등에 쓰는 무작위 시간 */
export const randomBetween = (min: number, max: number) => Math.round(min + Math.random() * (max - min));
