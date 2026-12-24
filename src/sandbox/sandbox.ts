/**
 * 개발용 단독 테스트 화면의 열림 조건.
 *
 * 개발 서버(`npm run dev`)에서만 열린다. `import.meta.env.DEV` 는 빌드 때
 * 상수 false 로 바뀌므로, 배포 빌드에서는 main.tsx 의 동적 import 가 통째로
 * 빠져 이 화면의 코드가 번들에 들어가지 않는다. 참여자에게 결과 수치를
 * 보여주는 화면이라 공개 사이트에 있으면 안 된다.
 *
 * 주소: http://localhost:5173/?sandbox            — 테스트 목록
 *       http://localhost:5173/?sandbox=reactionTime — 반응속도만
 */
export const SANDBOX_ENABLED = import.meta.env.DEV;

const PARAM = 'sandbox';

/** 주소에 ?sandbox 가 있으면 그 값(테스트 id, 없으면 빈 문자열). 없으면 null. */
export function readSandboxParam(): string | null {
  return new URLSearchParams(window.location.search).get(PARAM);
}

export function sandboxUrl(testId: string): string {
  return testId ? `?${PARAM}=${encodeURIComponent(testId)}` : `?${PARAM}`;
}
