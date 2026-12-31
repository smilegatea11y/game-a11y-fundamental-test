/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  정해진 키가 아닌 키를 눌렀을 때 (2026-12-31)
 * ─────────────────────────────────────────────────────────────────────────────
 *  예전에는 답이 아닌 키를 조용히 무시했다. 화면에 아무 변화가 없어 참여자가
 *  "입력이 안 된다"고 느꼈다 (선택 반응속도에서 실제로 보고됨). 이제 정해진 키를
 *  쓰는 테스트는 답이 아닌 키를 누르면 쓸 수 있는 키를 잠깐 알려 준다.
 *
 *  보조 키(Shift·Ctrl·Alt·Windows·한/영·Caps Lock 등)는 계속 조용히 무시한다.
 *  고정 키 기능이나 보조기기가 다른 키와 함께 보낼 수 있고, 혼자 눌러도
 *  "다른 키를 눌렀다"고 보기 어렵다. Windows 키는 어차피 시작 메뉴가 떠서
 *  테스트가 멈춘다 (systemKeys.ts).
 *
 *  판정은 물리적 위치(event.code)를 먼저 본다. 한글 입력 상태에서는 event.key 가
 *  'Process' 로 들어오므로 key 만으로는 판단할 수 없다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Fn',
  'FnLock',
  // 한/영 · 한자 (윈도우 한국어 키보드)
  'Lang1',
  'Lang2',
]);

const MODIFIER_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'AltGraph',
  'Meta',
  'OS',
  'Super',
  'Hyper',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Fn',
  'FnLock',
  'HangulMode',
  'HanjaMode',
]);

/** 혼자 눌러도 반응으로 보지 않는 보조 키인가 */
export function isModifierKey(event: KeyboardEvent): boolean {
  return MODIFIER_CODES.has(event.code) || MODIFIER_KEYS.has(event.key);
}

/** 안내를 띄워 두는 시간. 다음 회차 문구가 먼저 오면 그쪽이 덮어쓴다 */
const HINT_MS = 1500;

/**
 * 반응 영역의 안내 줄에 "쓸 수 있는 키"를 잠깐 띄웠다가, 원래 떠 있던 문구("순서대로
 * 누르세요" 등)로 되돌린다. 그사이 엔진이 다른 문구를 넣었으면 그 문구는 건드리지 않는다.
 */
export function createKeyHint(target: HTMLElement) {
  let timer: number | undefined;
  let shown: string | null = null;
  let before = '';
  return {
    show(text: string) {
      if (timer !== undefined) window.clearTimeout(timer);
      // 이미 힌트가 떠 있으면 그 전 문구를 그대로 기억한다
      if (shown === null || target.textContent !== shown) before = target.textContent ?? '';
      // 같은 문구를 연달아 넣으면 화면 낭독기가 다시 읽지 않는다. 비웠다가 넣는다.
      target.textContent = '';
      target.textContent = text;
      shown = text;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (shown !== null && target.textContent === shown) target.textContent = before;
        shown = null;
      }, HINT_MS);
    },
    dispose() {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
      shown = null;
    },
  };
}

export type KeyHint = ReturnType<typeof createKeyHint>;
