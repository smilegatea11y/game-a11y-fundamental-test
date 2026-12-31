/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  Windows 키 · Print Screen 키 감지 (2026-12-31)
 * ─────────────────────────────────────────────────────────────────────────────
 *  측정 중 창을 벗어나면 테스트가 멈춘다 (창이 가려지면 화면 갱신이 늦어져 시간
 *  측정을 믿을 수 없다). Windows 키는 떼는 순간 시작 메뉴가, Print Screen 키는
 *  (윈도우 11) 화면 캡처 도구가 떠서 같은 이유로 멈춘다. 웹페이지가 막을 수 없다.
 *
 *  그런데 참여자에게는 "다른 창이나 탭으로 이동해서 멈췄다"는 문구만 보여 왜
 *  멈췄는지 알 수 없었다. 방금 이 키를 눌렀으면 멈춘 이유를 그 키로 알려 준다.
 *
 *  앱이 뜰 때 한 번 귀를 연다 (모든 엔진보다 먼저, 캡처 단계). 막지는 않고 시각만
 *  적는다. Print Screen 은 브라우저에 keydown 없이 keyup 만 오는 경우가 많아 둘 다 본다.
 *  운영체제가 키를 가져가 아무것도 오지 않으면 알아챌 수 없다 — 그래서 안내 화면에서
 *  미리 알린다. Fn 키는 키보드 안에서만 쓰여 컴퓨터에 아무 신호도 오지 않는다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** 멈춘 순간이 키를 누른 뒤 이 시간 안이면 그 키 때문으로 본다 */
const WINDOW_MS = 5000;

let lastAt = Number.NEGATIVE_INFINITY;

const isSystemKey = (event: KeyboardEvent) =>
  event.key === 'Meta' ||
  event.key === 'OS' ||
  event.key === 'PrintScreen' ||
  event.code === 'MetaLeft' ||
  event.code === 'MetaRight' ||
  event.code === 'OSLeft' ||
  event.code === 'OSRight' ||
  event.code === 'PrintScreen';

const note = (event: KeyboardEvent) => {
  if (isSystemKey(event)) lastAt = performance.now();
};

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', note, true);
  window.addEventListener('keyup', note, true);
}

/** 방금 Windows 키나 Print Screen 키를 눌렀는가. 테스트가 멈춰 안내 화면이 뜰 때 한 번 본다 */
export const systemKeyJustPressed = (): boolean => performance.now() - lastAt < WINDOW_MS;
