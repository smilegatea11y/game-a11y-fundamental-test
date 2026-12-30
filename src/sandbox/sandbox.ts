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
 *       http://localhost:5173/?sandbox=all          — 모든 테스트를 실제 흐름대로 이어서
 *
 * ── 검토용 빌드 (npm run build:review → dist-review/) ──────────────────────────
 * 배포 전에 정보 입력 없이 모든 테스트를 해 보기 위한 빌드다. `--mode review` 로 만들면
 * MODE 가 'review' 라 이 화면이 열리고, 주소에 ?sandbox 가 없어도 목록부터 보인다.
 * 배포 빌드(npm run build · npm run deploy)는 MODE 가 'production' 이라 상수 false 가 되어
 * 여전히 통째로 빠진다. dist-review/ 는 .gitignore 에 있다 — 공개 호스팅에 올리지 않는다.
 */
export const REVIEW_BUILD = import.meta.env.MODE === 'review';
export const SANDBOX_ENABLED = import.meta.env.DEV || REVIEW_BUILD;

const PARAM = 'sandbox';

/** 주소에 ?sandbox 가 있으면 그 값(테스트 id, 없으면 빈 문자열). 없으면 null. */
export function readSandboxParam(): string | null {
  return new URLSearchParams(window.location.search).get(PARAM);
}

export function sandboxUrl(testId: string): string {
  return testId ? `?${PARAM}=${encodeURIComponent(testId)}` : `?${PARAM}`;
}
