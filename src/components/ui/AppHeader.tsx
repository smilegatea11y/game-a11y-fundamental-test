import { ThemeToggle } from './ThemeToggle';

/**
 * 모든 화면 위에 붙는 머리 막대 — 사이트 이름 + 화면 밝기.
 *
 * 화면 밝기는 예전에 화면마다 큰 상자로 들어 있었다. 어느 화면에서나 같은 설정이라
 * 한 자리에 고정해 두는 편이 찾기 쉽고, 본문은 그 화면에서 할 일만 남는다 (2026-12-29).
 * 측정 중에는 CSS 가 화면 밝기를 숨긴다 (.test-run 이 있을 때, consent.css).
 *
 * <header> 는 페이지의 배너 랜드마크가 된다. 본문(<main>)보다 앞에 오므로
 * "본문으로 건너뛰기" 링크가 이 막대를 건너뛴다.
 */
export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <p className="app-header__title">게임 접근성 기초 역량 측정</p>
        <ThemeToggle />
      </div>
    </header>
  );
}
