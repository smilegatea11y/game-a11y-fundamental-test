import type { FieldOption } from '../components/ui/OptionGroup';
import type { ListeningMethod, SkipReason } from '../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  역량 테스트 화면 문구
 * ─────────────────────────────────────────────────────────────────────────────
 *  담당자가 코드를 몰라도 고칠 수 있게 로직과 분리한다.
 *
 *  문구 원칙
 *  - 결과 수치를 참여자에게 보여주지 않는다. 분석·리포트는 시스템 B 의 일이고,
 *    "몇 ms 였다"를 보여주면 다음 회차의 행동이 바뀐다 (빨리 누르려고 미리 누름)
 *  - "잘했다/못했다" 같은 평가 문구를 쓰지 않는다
 *  - 테스트를 건너뛰는 것을 실패처럼 말하지 않는다. 할 수 없는 테스트가
 *    있는 것이 이 연구의 전제다
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** 모든 테스트가 같이 쓰는 문구 */
export const TEST_COMMON_COPY = {
  /** "5단계 / 역량 테스트 · 2번째 테스트 (전체 3개)" */
  stepLine: (step: number, index: number, total: number) =>
    `${step}단계 / 역량 테스트 · ${index}번째 테스트 (전체 ${total}개)`,

  /** 모든 테스트 안내 화면의 시작 버튼. 연습은 테스트 화면 안에서 먼저 하므로 버튼에 적지 않는다 */
  startTest: '테스트 시작하기',
  /** 시작 버튼 바로 위 한 줄 */
  practiceFirst: '시작하면 짧은 연습부터 하고, 이어서 바로 본 테스트로 넘어갑니다.',

  /** 여러 부분으로 된 테스트의 부분 화면 (PartCard) */
  part: {
    /**
     * 몇 번째 무엇을 시작하는지 버튼에 바로 쓴다 ("이 부분 시작하기"는 덜 직관적이었다, 2026-12-30).
     * 빗금 앞뒤를 띄운다 — 붙여 쓴 "3/3" 은 화면 낭독기가 날짜(3월 3일)로 읽을 수 있다
     */
    start: (index: number, total: number, name: string) => `${index} / ${total} ${name} 테스트 시작하기`,
    skip: '이 테스트는 할 수 없어요',
    practiceFirst: '시작하면 짧은 연습부터 하고, 이어서 바로 측정합니다.',
  },

  /** 시각 테스트 안내 화면의 고정 영역 (화면 맞추기를 한 뒤) */
  keepPosture: '화면 맞추기 때의 자세와 거리를 유지해 주세요.',
  skipOpen: '이 테스트를 할 수 없어요',

  /** 안내 화면 공용 틀 (TestIntro) */
  intro: {
    keyLabel: '이렇게 하세요',
    notesLabel: '참고',
    /** 빛·점멸 민감 참여자에게만. 가운데 문장은 테스트마다 (각 테스트의 sensitiveNote) */
    cautionTitle: '빛·점멸에 민감하다고 알려 주셨습니다',
    cautionTail: '불편하면 Esc 키로 바로 그만두고 건너뛰셔도 됩니다.',
    /** 커서를 움직이는 기기로만 하는 테스트 (가리키기·정밀 조작·표적 따라가기) */
    pointerDevice: '마우스·터치패드·트랙볼·헤드 마우스처럼 커서를 움직이는 기기로 합니다. 키보드만 쓰신다면 건너뛰어 주세요.',
  },

  /**
   * 측정 중 그만두기. 이어서 하기는 두지 않는다 — 테스트가 1분 안팎이라
   * 처음부터 다시 하는 편이 낫고, 중간에서 이어 붙인 값은 믿기 어렵다.
   */
  stop: {
    button: '그만두기 (Esc)',
    /** 안내 화면 고정 영역. 앞에 "Esc" 키 모양이 붙어 "Esc 키로 …"로 읽힌다 */
    notice: '키로 언제든 그만둘 수 있습니다. 기록 없이 처음부터 다시 합니다.',
    /** 여러 부분을 이어서 하는 테스트 (시력·글자·색·청각) */
    partNotice: '키로 언제든 그만둘 수 있습니다. 지금 하는 부분만 그만두고, 끝낸 부분은 저장되어 있습니다.',
    byUser: '테스트를 그만두었습니다. 기록된 것은 없습니다. 준비되면 연습부터 다시 시작해 주세요.',
    byFocusLost:
      '다른 창이나 탭으로 이동해서 테스트를 멈췄습니다. 기록된 것은 없습니다. 준비되면 연습부터 다시 시작해 주세요.',
    /** 방금 Windows 키나 Print Screen 키를 눌러 멈췄을 때 (tests/systemKeys.ts) */
    bySystemKey:
      'Windows 키나 Print Screen 키를 눌러 컴퓨터가 다른 화면을 띄우는 바람에 테스트를 멈췄습니다. 기록된 것은 없습니다. 측정 중에는 이 두 키를 누르지 마세요. 준비되면 연습부터 다시 시작해 주세요.',
    bySystemKeyPart:
      'Windows 키나 Print Screen 키를 눌러 컴퓨터가 다른 화면을 띄우는 바람에 이 부분을 멈췄습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 측정 중에는 이 두 키를 누르지 마세요. 준비되면 다시 시작해 주세요.',
  },

  /**
   * "아무 키나" 누르는 테스트에서 빼야 할 키 (2026-12-31). 운영체제·키보드가 먼저 가져가
   * 웹페이지가 막을 수 없다 — Windows 키는 시작 메뉴, Print Screen 키는 화면 캡처 도구가 떠서
   * 테스트가 멈추고, Fn 키는 컴퓨터에 아무 신호도 가지 않는다. 안내 화면 "이렇게 하세요" 면
   * 안에 키 모양으로 따로 강조하고(AnyKeyExceptions), 측정 화면의 누르는 방법 줄 끝에도 붙인다.
   */
  anyKey: {
    title: '이 세 키는 빼고 눌러 주세요',
    keys: ['Windows', 'Print Screen', 'Fn'],
    why: 'Windows 키와 Print Screen 키는 컴퓨터가 다른 화면을 띄워 테스트가 멈춥니다. Fn 키는 눌러도 컴퓨터에 전달되지 않습니다.',
    short: '(Windows·Print Screen·Fn 키 빼고)',
  },

  skip: {
    heading: '이 테스트 건너뛰기',
    body: '건너뛴 테스트는 "건너뜀"으로 기록되고, 다음 테스트로 넘어갑니다. 할 수 없는 테스트가 있는 것은 자연스러운 일입니다.',
    legend: '건너뛰는 이유',
    hint: '분석할 때 참고합니다. 해당하는 것 하나를 골라 주세요.',
    confirm: '건너뛰고 다음으로',
    cancel: '돌아가서 테스트하기',
    missing: '건너뛰는 이유를 선택해 주세요.',
    errorTitle: '건너뛸 수 없습니다',
  },

  /** 첫 테스트 앞 전환 화면 */
  welcome: {
    title: '이제 테스트를 시작합니다',
    lead: '입력하신 내용을 바탕으로 맞는 테스트를 골랐습니다.',
    count: (total: number) => `테스트 ${total}개`,
    time: (minutes: number) => `약 ${minutes}분`,
    timeNote: '걸리는 시간은 사람마다 다릅니다. 서두르지 않으셔도 됩니다.',
    points: [
      '테스트마다 짧은 연습부터 합니다.',
      '할 수 없는 테스트는 안내 화면에서 건너뛰셔도 됩니다.',
      '테스트 사이에 쉬어 가셔도 됩니다. 끝낸 테스트는 바로 저장됩니다.',
    ],
    start: '첫 테스트로 가기',
  },

  /** 테스트 하나가 끝날 때마다 보여 주는 진행률 화면. 결과 수치는 보여 주지 않는다 */
  progressBreak: {
    title: (done: number, total: number) => `${total}개 중 ${done}개를 마쳤습니다`,
    next: (name: string) => `다음 테스트 · ${name}`,
    remaining: (count: number, minutes: number) => `남은 테스트 ${count}개 · 약 ${minutes}분`,
    rest: '잠시 쉬어 가셔도 됩니다. 준비되면 아래 버튼을 눌러 주세요.',
    continue: '다음 테스트로',
  },

  allDone: {
    title: '역량 테스트를 모두 마쳤습니다',
    body: '테스트 결과는 이 브라우저에 저장되었습니다. 다음 단계에서 입력하신 정보와 함께 파일 하나로 내려받습니다.',
  },
} as const;

export const SKIP_REASON_OPTIONS: readonly FieldOption<SkipReason>[] = [
  { value: 'cannotPerceive', label: '화면의 신호를 보거나 들을 수 없어요' },
  { value: 'cannotInput', label: '안내한 방법으로 반응을 입력할 수 없어요' },
  { value: 'unwell', label: '지금은 몸이 힘들거나 화면이 불편해요' },
  { value: 'other', label: '그 밖의 이유' },
];

/* ── 반응속도 ──────────────────────────────────────────────────────────────── */

export const REACTION_TIME_COPY = {
  title: '반응속도 테스트',

  intro: {
    /** 이 화면에서 가장 중요한 문장. 가장 크게 보인다. */
    lead: '가운데 원이 노랗게 바뀌는 순간, 최대한 빨리 누르는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    /**
     * 누르는 방법. 특정 키로 정하지 않는다 — 보조기기 사용자는 키 설정이
     * 제각각이고, 이 테스트가 재는 것은 "어느 키"가 아니라 "얼마나 빨리"다.
     * 실제로 들어온 입력(키보드·마우스, 어떤 키)은 회차마다 자동 기록된다.
     */
    method: '키보드의 아무 키나 마우스 버튼을 누르세요.',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '원은 한 번에 하나씩 노랗게 바뀌고, 깜빡이지 않습니다.',
  },

  /** 반응 영역 안에 크게 띄우는 문구 */
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    falseStart: '너무 빨랐어요!',
    tooManyFalseStarts: '이번 회차는 넘어갑니다',
    miss: '시간이 지났어요',
  },

  run: {
    practiceHeading: '연습',
    mainHeading: '본측정',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    /** 반응 영역의 이름. 스크린리더가 포커스 이동 때 읽는다. */
    arenaLabel: '반응 영역. 가운데 원이 노란색으로 바뀌면 키보드의 아무 키나 마우스 버튼을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 누를 때와 참을 때 (K1) ────────────────────────────────────────────────── */

export const GO_NO_GO_COPY = {
  title: '누를 때와 참을 때 테스트',

  intro: {
    lead: '적이 나타나면 빨리 누르고, 아군이 나타나면 참는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    /** 두 모양을 그림과 함께 보여 준다. 모양 설명은 그림을 못 보는 경우를 위해 이름에 넣는다 */
    legend: {
      go: { name: '적', look: '빨간 뾰족한 별', action: '누르세요' },
      noGo: { name: '아군', look: '파란 동그라미', action: '참으세요' },
    },
    method: '적이면 키보드의 아무 키나 마우스 버튼을 누르세요. 아군이면 누르지 마세요.',
    notes: ['모양이 빠르게 이어서 나옵니다.'],
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '모양이 1초에 한 번쯤 나타났다 사라집니다. 깜빡이지는 않습니다.',
  },

  /** 반응 영역 안에 크게 띄우는 문구. 맞고 틀림은 연습에서만 알려 준다 */
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    commission: '아군이에요. 참아야 해요',
    miss: '적을 놓쳤어요',
    early: '너무 빨랐어요!',
  },

  run: {
    practiceHeading: '연습',
    mainHeading: '본측정',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    method: '적은 누르고, 아군은 참으세요.',
    arenaLabel:
      '반응 영역. 가운데에 적이 나타나면 키보드의 아무 키나 마우스 버튼을 누르고, 아군이 나타나면 누르지 마세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 지속 집중 ─────────────────────────────────────────────────────────────── */

export const VIGILANCE_COPY = {
  title: '지속 집중 테스트',

  intro: {
    lead: '가운데 원을 지켜보다가, 노랗게 켜지면 최대한 빨리 누르는 테스트입니다.',
    facts: (practice: number, minutes: number) => [`연습 ${practice}회`, `본측정 ${minutes}분`],
    method: '원이 켜지면 키보드의 아무 키나 마우스 버튼을 누르세요. 켜지기 전에는 누르지 마세요.',
    notes: ['원은 언제 켜질지 모릅니다. 남은 시간은 나오지 않습니다.'],
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '원이 몇 초에 한 번 노랗게 켜졌다가 누르면 꺼집니다. 깜빡이지는 않습니다.',
  },

  /** 반응 영역 안에 크게 띄우는 문구. "너무 빨랐어요"는 연습·본측정 모두 알려 준다 (pvtb-v2) */
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    early: '너무 빨랐어요!',
    timeout: '원이 켜지면 바로 누르세요',
  },

  run: {
    practiceHeading: '연습',
    mainHeading: '본측정',
    /** 본측정은 남은 시간을 보여 주지 않는다 */
    progress: (label: string, minutes: number | null) => (minutes === null ? label : `${label} · ${minutes}분`),
    method: '원이 노랗게 켜지면 누르세요.',
    arenaLabel:
      '반응 영역. 가운데 원이 노랗게 켜지면 키보드의 아무 키나 마우스 버튼을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 방해 속 판단 ──────────────────────────────────────────────────────────── */

export const FLANKER_COPY = {
  title: '방해 속 판단 테스트',

  intro: {
    lead: '화살표 다섯 개 가운데, 한가운데 화살표의 방향만 보고 빨리 누르는 테스트입니다.',
    /** 예시 그림 두 개. 그림을 못 보는 경우를 위해 설명을 함께 둔다 */
    examples: [
      { look: '모두 왼쪽', answer: '가운데가 왼쪽 → 왼쪽' },
      { look: '양옆은 왼쪽, 가운데만 오른쪽', answer: '가운데가 오른쪽 → 오른쪽' },
    ],
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    method: '← → 방향키나 마우스의 왼쪽·오른쪽 버튼을 누르세요. 양옆 화살표는 무시하세요.',
    notes: ['다른 키는 답으로 세지 않습니다.'],
  },

  /** 반응 영역 안에 크게 띄우는 문구. 맞고 틀림은 연습에서만 알려 준다 */
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    error: '반대 방향이에요. 가운데만 보세요',
    miss: '더 빨리 눌러 주세요',
    early: '너무 빨랐어요!',
    /** 답이 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '← 또는 → 키를 누르세요',
  },

  run: {
    practiceHeading: '연습',
    mainHeading: '본측정',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    method: '가운데 화살표 방향: ← 또는 → (마우스 왼쪽·오른쪽 버튼)',
    arenaLabel:
      '반응 영역. 가운데 화살표가 왼쪽이면 왼쪽 방향키나 마우스 왼쪽 버튼, 오른쪽이면 오른쪽 방향키나 마우스 오른쪽 버튼을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 위치 순서 기억 ────────────────────────────────────────────────────────── */

export const CORSI_COPY = {
  title: '위치 순서 기억 테스트',

  intro: {
    lead: '네모가 차례로 노랗게 켜지면, 다 켜진 뒤 같은 순서대로 누르는 테스트입니다.',
    facts: (practice: number, length: number) => [`연습 ${practice}번 (${length}개짜리)`, '시간 제한 없음'],
    method: '마우스로 네모를 누르거나, 키보드에서 같은 자리의 키를 누르세요.',
    keyMapTitle: '키보드 자리',
    keyMapNote: '숫자패드 7 8 9 / 4 5 6 / 1 2 3, 또는 Q W E / A S D / Z X C. 편한 쪽을 쓰세요.',
    notes: ['맞히면 순서가 한 칸씩 길어집니다. 같은 길이를 두 번 다 틀리면 끝납니다.'],
  },

  /** 반응 영역 안에 크게 띄우는 문구. 맞고 틀림은 연습에서만 알려 준다 */
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    watch: '잘 보세요',
    go: '순서대로 누르세요',
    correct: '맞았어요!',
    wrong: '순서가 달라요',
    /** 칸과 짝지은 키가 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '숫자패드 또는 Q W E · A S D · Z X C 키를 누르세요',
  },

  run: {
    practiceHeading: '연습',
    mainHeading: '본측정',
    /** 본측정은 전체 개수를 모른다 (맞히면 길어진다) */
    progress: (label: string, trialNo: number, total: number | null) =>
      total === null ? `${label} ${trialNo}번째` : `${label} ${trialNo} / ${total}`,
    method: '켜진 순서대로 누르세요. 마우스 또는 숫자패드·Q W E / A S D / Z X C',
    arenaLabel:
      '반응 영역. 3줄 3칸 네모가 차례로 켜지면, 끝난 뒤 같은 순서대로 누르세요. 마우스로 누르거나 숫자패드 7 8 9, 4 5 6, 1 2 3 또는 Q W E, A S D, Z X C 를 쓰세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 규칙 바꾸기 ───────────────────────────────────────────────────────────── */

export const RULE_SWITCH_COPY = {
  title: '규칙 바꾸기 테스트',

  intro: {
    lead: '가운데 그림과 짝이 맞는 아래 그림을 고르는 테스트입니다. 기준은 중간에 바뀝니다.',
    /** 예시 그림. 그림을 못 보는 경우를 위해 설명을 함께 둔다 */
    exampleTitle: '예시',
    exampleTargets: '아래 두 그림: 왼쪽 노란 동그라미, 오른쪽 파란 세모',
    exampleCard: '가운데 그림: 파란 동그라미',
    exampleAnswers: ['"색"이 나오면 → 파랑이 같은 오른쪽', '"모양"이 나오면 → 동그라미가 같은 왼쪽'],
    facts: (practice: number, main: number) => [`연습 ${practice}번`, `본측정 ${main}번`, '약 2분 30초'],
    steps: [
      '위에 "색"이 나오면 색이 같은 쪽, "모양"이 나오면 모양이 같은 쪽을 고르세요.',
      '← → 방향키를 누르거나, 마우스로 그림을 누르세요.',
    ],
    notes: ['서두르지 않아도 됩니다. 그림 밖을 누르거나 다른 키를 누르면 답으로 세지 않습니다.'],
  },

  /** 반응 영역 안에 크게 띄우는 문구. 맞고 틀림은 연습에서만 알려 준다 */
  arena: {
    intro: {
      practice: '연습! 위 낱말이 "색"이면 색이 같은 쪽, "모양"이면 모양이 같은 쪽을 고르세요.',
      preSwitch: '이제 측정합니다. 색 규칙: 색이 같은 쪽을 고르세요.',
      postSwitch: '규칙이 바뀝니다! 이제부터 모양 규칙: 모양이 같은 쪽을 고르세요.',
      mixed: '이제 두 규칙이 섞여 나옵니다. 위에 나오는 낱말을 보고 고르세요.',
    },
    retry: '한 번 더 해 볼게요.',
    ready: '준비되면 ← → 키를 누르거나 이 영역을 누르세요.',
    cue: { color: '색', shape: '모양' },
    correct: '맞았어요!',
    /** 연습에서 틀렸을 때. 규칙과 정답 쪽을 함께 알려 준다 ("색"·"모양" 모두 받침이 있어 "이") */
    error: (rule: string, side: string) => `틀렸어요. ${rule}이 같은 그림은 ${side}이에요`,
    sideNames: { left: '왼쪽', right: '오른쪽' },
    miss: '시간이 지났어요',
    early: '너무 빨랐어요!',
    end: '이 테스트를 마쳤습니다',
    /** 답이 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '← 또는 → 키를 누르세요',
  },

  run: {
    blockLabels: {
      practice: '연습',
      preSwitch: '본측정 1부',
      postSwitch: '본측정 2부',
      mixed: '본측정 3부',
    },
    practiceHeading: '연습',
    mainHeading: '본측정',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    method: '위 낱말(색·모양)대로 같은 쪽: 그림을 누르거나 ← →',
    targetKeys: { left: '←', right: '→' },
    arenaLabel:
      '반응 영역. 위에 나오는 낱말이 색이면 가운데 그림과 색이 같은 쪽, 모양이면 모양이 같은 쪽을 고르세요. 왼쪽 방향키나 오른쪽 방향키를 누르거나, 마우스로 아래 왼쪽 그림이나 오른쪽 그림을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 선택 반응속도 ─────────────────────────────────────────────────────────── */

export const CHOICE_REACTION_COPY = {
  title: '선택 반응속도 테스트',

  intro: {
    lead: '원에 나타난 글자의 키를 최대한 빨리 누르는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    /** 누르는 방법. 한/영 상태와 상관없이 키 위치로 판단한다는 것을 함께 알린다. */
    method: '화면에 나온 글자의 키를 누르세요. 한글 입력 상태여도 괜찮습니다.',
    notes: [
      '영문과 숫자 키 전체에서 무작위로 나옵니다.',
      '마우스 버튼에 키를 지정해 쓰셔도 됩니다. 하기 어려우면 건너뛰셔도 됩니다.',
    ],
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '글자는 한 번에 하나씩 나타나고 깜빡이지 않습니다.',
  },

  /** 반응 영역 안에 크게 띄우는 문구 */
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    wrong: '다른 키예요',
    falseStart: '너무 빨랐어요!',
    tooManyFalseStarts: '이번 회차는 넘어갑니다',
    miss: '시간이 지났어요',
  },

  run: {
    headings: {
      practice: '연습',
      main: '본측정',
    },
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    arenaLabel:
      '반응 영역. 가운데 원에 키 글자가 나타나면 키보드에서 그 키를 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 조준 클릭 (포인팅) ────────────────────────────────────────────────────── */

export const POINTING_COPY = {
  title: '조준 클릭 테스트',

  intro: {
    lead: '동그랗게 놓인 표적 중 노란 표적을 빠르고 정확하게 클릭하는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    method: '노란 표적을 클릭하세요. 클릭하면 맞은편 표적이 노랗게 바뀝니다.',
    /** 진행 방식. 빗나가도·시간이 지나도 넘어간다는 것을 미리 알린다 (멈춘 줄 알고 당황하지 않게). */
    flow: (seconds: number) => `빗나가거나 ${seconds}초가 지나도 다음 표적으로 넘어갑니다. 본측정 중간에 표적이 작아집니다.`,
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '클릭할 때마다 노란 표적의 위치가 바뀌지만 깜빡이지는 않습니다.',
  },

  /** 반응 영역 가운데에 띄우는 문구. 맨 위 노란 표적을 누르면 사라지고 측정이 시작된다. */
  arena: {
    practice: '연습! 맨 위 노란 표적을 클릭하면 시작합니다',
    large: '이제 측정합니다. 맨 위 노란 표적을 클릭하면 시작합니다',
    small: '표적이 작아집니다. 맨 위 노란 표적을 클릭하면 이어서 합니다',
  },

  run: {
    headings: {
      practice: '연습',
      large: '본측정',
      small: '본측정',
    },
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    arenaLabel:
      '조준 영역. 동그랗게 놓인 표적 중 노란 표적을 클릭하세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 정밀 조작 (M5) ────────────────────────────────────────────────────────── */

export const PRECISION_COPY = {
  title: '정밀 조작 테스트',

  intro: {
    lead: '작은 표적 클릭, 더블클릭, 끌어 놓기를 정확하게 해내는 테스트입니다.',
    /** 부분 목록. 회차 수는 config 에서 받는다. "이렇게 하세요"에 순서대로 보인다 */
    parts: (click: number, double: number, drag: number) => [
      `1부: 작은 표적 클릭 ${click}번`,
      `2부: 더블클릭 ${double}번`,
      `3부: 끌어 놓기 ${drag}번`,
    ],
    facts: ['부분마다 연습 2번', '약 3분 30초'],
    flow: (seconds: number) =>
      `빠르기보다 정확함이 중요합니다. 실패하면 성공할 때까지 다시 하고, ${seconds}초가 지나면 넘어갑니다.`,
    partSkipNote: '할 수 없는 부분은 그 부분만 건너뛸 수 있습니다.',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '표적의 위치가 바뀌지만 깜빡이지는 않습니다.',
  },

  /** 부분마다 시작 전 화면 */
  part: {
    heading: (index: number, total: number, name: string) => `${index} / ${total} · ${name}`,
    facts: (practice: number, main: number) => [`연습 ${practice}번`, `${main}번`],
  },

  parts: {
    click: {
      name: '작은 표적 클릭',
      how: '노란 원을 클릭하세요. 원은 매번 다른 자리에 나오고 점점 작아집니다. 버튼을 누르고 떼는 동안 커서가 원 안에 있어야 합니다.',
      method: '노란 원을 클릭',
    },
    double: {
      name: '더블클릭',
      how: '노란 원을 더블클릭하세요. 두 번을 0.5초 안에, 커서를 원 안에 둔 채 누르세요. 원은 매번 다른 자리에 나오고 점점 작아집니다.',
      method: '노란 원을 더블클릭',
    },
    drag: {
      name: '끌어 놓기',
      how: '노란 네모를 눌러 끌어서, 테두리 칸 안에 다 들어가게 놓으세요. 칸 밖에 놓으면 처음 자리로 돌아갑니다. 칸이 점점 좁아집니다.',
      method: '노란 네모를 끌어 칸 안에 놓기',
    },
  },

  /** 반응 영역 위쪽 문구 */
  arena: {
    practice: '연습입니다. 준비되면 아래 시작 버튼을 누르세요',
    main: '이제 측정합니다. 준비되면 아래 시작 버튼을 누르세요',
    /** 연습에서만 — 실패 이유 */
    slow: '조금 더 빠르게 두 번 눌러 주세요',
    moved: '두 번 누르는 동안 커서가 원 밖으로 나갔어요',
    dropped: '네모가 칸 안에 다 들어가게 놓아 주세요',
  },

  run: {
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    practiceLabel: '연습',
    mainLabel: '본측정',
    /** 반응 영역 가운데 시작 버튼 (Enter·Space 로도 누를 수 있다) */
    start: '시작',
    arenaLabel:
      '정밀 조작 영역. 노란 원을 클릭하거나 더블클릭하고, 노란 네모는 끌어서 테두리 칸 안에 놓으세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 표적 따라가기 (M4) ─────────────────────────────────────────────────────── */

export const TRACKING_COPY = {
  title: '표적 따라가기 테스트',

  intro: {
    lead: '움직이는 노란 원 위에 커서를 계속 올려 두는 테스트입니다.',
    facts: ['연습 10초', '느린 움직임 30초', '빠른 움직임 30초'],
    method: '커서를 원 위에 두고 따라가세요. 버튼은 누르지 않습니다.',
    flow: '원은 가운데 멈춰 있다가 천천히 움직이기 시작합니다. 놓쳐도 다시 따라가면 됩니다.',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '원이 계속 움직이지만 깜빡이지는 않습니다.',
  },

  method: '노란 원 위에 커서를 계속 두기',

  /** 반응 영역 위쪽 문구 */
  arena: {
    practice: '연습입니다. 준비되면 아래 시작 버튼을 누르세요',
    slow: '이제 측정합니다. 준비되면 아래 시작 버튼을 누르세요',
    fast: '이번에는 더 빠르게 움직입니다. 준비되면 아래 시작 버튼을 누르세요',
  },

  run: {
    progress: (label: string, secondsLeft: number) => `${label} · 남은 시간 ${secondsLeft}초`,
    practiceLabel: '연습',
    slowLabel: '느린 움직임',
    fastLabel: '빠른 움직임',
    start: '시작',
    arenaLabel: '표적 따라가기 영역. 움직이는 노란 원 위에 커서를 계속 두세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 자막 읽기 (K6) ─────────────────────────────────────────────────────────── */

export const SUBTITLE_COPY = {
  title: '자막 읽기 테스트',

  intro: {
    lead: '짧은 글을 읽고, 글이 사라진 뒤 질문에 답하는 테스트입니다.',
    facts: (total: number) => ['연습 1개', `글 ${total}개`, '시간 제한 없음'],
    steps: [
      '글을 끝까지 읽고 "다 읽었어요"(Space 키)를 누르세요. 글은 다시 볼 수 없습니다.',
      '질문이 나오면 숫자 키 1~4 나 마우스로 답을 고르세요.',
    ],
    notes: ['답을 모르면 4번 "잘 모르겠어요"를 고르세요.'],
  },

  /** 반응 영역 안 문구 */
  arena: {
    intro: {
      practice: '연습입니다. 준비되면 Space 키를 누르거나 이 영역을 누르세요',
      words: '이제 측정합니다 (1부). 준비되면 Space 키를 누르거나 이 영역을 누르세요',
      sentences: '2부입니다. 이번에는 조금 긴 글이 나옵니다. 준비되면 Space 키를 누르거나 이 영역을 누르세요',
    },
    done: '다 읽었어요 (Space)',
    unsure: '잘 모르겠어요',
    /** 연습에서만 */
    correct: '맞았어요',
    answer: (correct: string) => `정답은 "${correct}"입니다`,
    /** 지금 쓸 수 없는 키를 눌렀을 때 잠깐 */
    otherKey: {
      reading: '다 읽었으면 Space 키나 Enter 키를 누르세요',
      question: '1 · 2 · 3 · 4 키로 고르세요',
    },
  },

  run: {
    method: '글을 읽고 질문에 답하기',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    labels: { practice: '연습', words: '1부', sentences: '2부' },
    practiceHeading: '자막 읽기 · 연습',
    mainHeading: '자막 읽기 · 측정',
    arenaLabel:
      '자막 읽기 영역. 글을 다 읽으면 Space 키, 질문에는 숫자 키 1에서 4로 답합니다. 4번은 잘 모르겠어요입니다. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 지시 따르기 (K8) ──────────────────────────────────────────────────────── */


export const TOKEN_COPY = {
  title: '지시 따르기 테스트',

  intro: {
    lead: '글로 나오는 지시를 읽고, 그대로 조각을 누르는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}개`, `지시 ${main}개`, '시간 제한 없음'],
    /** 순서대로 한 가지씩. 화면에 나오는 버튼 이름을 그대로 쓴다 */
    steps: [
      '지시를 끝까지 읽고 "다 읽었어요"를 누르세요. 지시는 다시 볼 수 없습니다.',
      '조각이 나오면 지시대로 누르세요. 한 번 더 누르면 취소됩니다.',
      '다 했으면 "다 했어요"를 누르세요.',
    ],
    notes: [
      '조각은 동그라미·네모, 큰 것·작은 것, 빨강·노랑·파랑·검정·흰색입니다.',
      '키보드로는 Space 키로 "다 읽었어요", 화살표 키와 Space 키로 조각 누르기, Enter 키로 "다 했어요".',
    ],
  },

  /** 반응 영역 안 문구. 카드 하나에 문구 하나 + 버튼 하나 */
  arena: {
    intro: (part: 'practice' | 1 | 2 | 3 | 4 | 5 | 6, total: number): string => {
      switch (part) {
        case 'practice':
          return `연습 문제 ${total}개를 풀어 봅니다.`;
        case 1:
          return `이제 측정을 시작합니다. 지시는 모두 ${total}개입니다.`;
        case 2:
        case 4:
          return '이번부터는 큰 조각만 나옵니다.';
        case 3:
        case 5:
          return '이번부터는 작은 조각도 다시 나옵니다.';
        case 6:
          return '마지막 부분입니다. 큰 조각만 나옵니다.';
      }
    },
    buttons: {
      start: '시작 (Space)',
      continue: '계속 (Space)',
      retry: '다시 보기 (Space)',
      read: '다 읽었어요 (Space)',
    },
    finish: '다 했어요 (Enter)',
    /** 지시가 사라진 뒤 띠에 남는 안내 (지시 자체는 다시 보여 주지 않는다) */
    actHint: '지시대로 조각을 누르세요',
    /** 지금 쓸 수 없는 키를 눌렀을 때 잠깐 */
    otherKey: {
      card: 'Space 키나 Enter 키를 누르세요',
      acting: '방향키로 고르고 Space 키로 누르세요. 다 했으면 Enter 키',
    },
    /** 원문 절차: 틀리면 한 번 더 (1~5부분, 연습). 맞고 틀림을 말하지 않는다 */
    retry: '같은 지시를 한 번 더 보여 드릴게요.',
    /** 연습에서만 */
    correct: '맞았어요.',
    practiceMoveOn: '괜찮습니다. 다음으로 넘어갑니다.',
  },

  run: {
    progress: (label: string, current: number, total: number) => `${label} ${current} / ${total}`,
    practiceLabel: '연습',
    mainLabel: '측정',
    practiceHeading: '지시 따르기 · 연습',
    mainHeading: '지시 따르기 · 측정',
    arenaLabel:
      '지시 따르기 영역. 안내와 지시는 Space 키로 넘깁니다. 지시가 사라지면 화살표 키로 조각을 고르고 Space 키로 누르고, 다 했으면 Enter 키를 누릅니다. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 주변 시야 + 무작위 표적 클릭 (V4) ─────────────────────────────────────── */

export const VISUAL_FIELD_COPY = {
  title: '표적 찾기 테스트',

  intro: {
    lead: '화면 어딘가에 나타나는 노란 원을 찾아 클릭하는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    steps: ['가운데 ＋를 클릭하고 기다리세요.', '노란 원이 나타나면 클릭하세요.'],
    /** 진행 방식. 빗나가도 계속 누를 수 있고, 시간이 지나면 넘어간다는 것을 미리 알린다 */
    flow: (seconds: number) =>
      `원은 크기와 위치가 매번 다릅니다. 빗나가도 맞힐 때까지 누를 수 있고, ${seconds}초가 지나면 넘어갑니다.`,
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '노란 원이 한 번에 하나씩 나타나지만 깜빡이지는 않습니다.',
  },

  /** 시작점 아래 문구. 첫 시작점을 누르면 사라진다 */
  arena: {
    practice: '연습! 가운데 ＋를 클릭하면 시작합니다',
    main: '이제 측정합니다. 가운데 ＋를 클릭하면 시작합니다',
  },

  run: {
    method: '＋ 클릭 → 노란 원이 나타나면 클릭',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    practiceLabel: '연습',
    mainLabel: '본측정',
    heading: '표적 찾기 측정',
    arenaLabel:
      '표적 찾기 영역. 가운데 더하기 표시를 클릭하고, 노란 원이 나타나면 클릭하세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 보이는 범위 ───────────────────────────────────────────────────────────── */

export const FIELD_EXTENT_COPY = {
  title: '보이는 범위 테스트',

  intro: {
    lead: '가장자리에서 들어오는 작은 노란 점이 처음 보이는 순간 누르는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}회`, `본측정 ${main}회`],
    steps: ['눈은 가운데 십자에 두세요. 점을 따라가지 마세요.', '점이 보이면 키보드의 아무 키나 마우스 버튼을 누르세요.'],
    notes: ['두 눈을 모두 뜨고 하세요.'],
    /** 끝까지 안 보이는 경우를 미리 알린다 — 안 보여서 못 누르는 것이 정상적인 결과임을 */
    flow: '점이 가운데에 닿을 때까지 안 보이면 누르지 않아도 됩니다. 그대로 넘어갑니다.',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '작은 점이 천천히 움직일 뿐 깜빡이지는 않습니다.',
  },

  /** 십자 아래 문구. 시작 문구는 2초 뒤 사라진다 */
  arena: {
    practice: '연습! 가운데 십자를 보세요',
    main: '이제 측정합니다. 가운데 십자를 보세요',
    early: '점이 보일 때 누르세요',
  },

  run: {
    method: '가운데 십자를 보다가, 점이 보이면 누르세요',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    practiceLabel: '연습',
    mainLabel: '본측정',
    heading: '보이는 범위 측정',
    arenaLabel:
      '보이는 범위 측정 영역. 가운데 십자를 보다가 노란 점이 보이면 키보드의 아무 키나 마우스 버튼을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 보기 테스트 (V1 크기 · V2 대비) ─────────────────────────────────────── */

export const SEEING_COPY = {
  title: '보기 테스트',

  intro: {
    lead: "'C' 모양 고리가 트인 쪽을 고르는 테스트입니다. 세 부분을 이어서 합니다.",
    facts: (parts: number, minutes: number) => [`${parts}부분`, `약 ${minutes}분`],
    how: '트인 쪽 방향키를 누르거나, 그쪽 화살표 칸을 클릭하세요. 고리가 아예 안 보이면 Space 키나 "안 보여요" 칸을 누르세요.',
    notes: ['고리가 보이면 트인 쪽이 확실하지 않아도 짐작해서 고르세요.'],
    resumeLead: '이어서 합니다. 앞에서 끝낸 부분은 저장되어 있습니다.',
    start: '테스트 시작하기',
    resume: '이어서 하기',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '세 번째 부분은 바탕이 밝은 회색으로 바뀝니다. 깜빡이지는 않습니다.',
  },

  part: {
    heading: (index: number, total: number, name: string) => `${index} / ${total} · ${name}`,
    stoppedByUser: '이 부분을 그만두었습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 연습부터 다시 시작해 주세요.',
    stoppedByFocusLost:
      '다른 창이나 탭으로 이동해서 멈췄습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 연습부터 다시 시작해 주세요.',
  },

  parts: {
    size: {
      name: '작은 고리',
      how: '고리가 점점 작아집니다. 트인 쪽을 고르세요.',
    },
    contrastDark: {
      name: '흐린 고리 · 어두운 바탕',
      how: '이번엔 고리 크기는 그대로이고, 점점 흐려집니다.',
    },
    contrastLight: {
      name: '흐린 고리 · 밝은 바탕',
      how: '이번엔 바탕이 밝은 회색입니다. 고리가 점점 흐려집니다.',
    },
  },
  counts: (practice: number, max: number) => `연습 ${practice}회 → 최대 ${max}회`,

  run: {
    method: '트인 쪽: 방향키 또는 화살표 칸 클릭 · 안 보이면: Space',
    /** 답이 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '방향키(↑ ↓ ← →)나 Space 키를 누르세요',
    /** 오른쪽 아래 "안 보여요" 칸 */
    unseen: { label: '안 보여요', key: 'Space' },
    opening: { practice: '연습!', main: '이제 측정합니다' },
    progressPractice: (done: number, total: number) => `연습 ${done} / ${total}`,
    progressMax: (done: number, max: number) => `본측정 ${done} / 최대 ${max}`,
    /** 연습에서 답한 뒤. 맞고 틀림이 아니라 정답만 알려 준다 (받침에 맞춘 조사) */
    was: { up: '트인 곳은 위였어요', down: '트인 곳은 아래였어요', left: '트인 곳은 왼쪽이었어요', right: '트인 곳은 오른쪽이었어요' },
    arrows: { up: '↑', down: '↓', left: '←', right: '→' },
    arenaLabel:
      "보기 영역. 'C' 모양 고리가 트인 쪽을 방향키로 누르거나 화면 가장자리의 화살표 칸을 클릭하세요. 고리가 안 보이면 Space 키를 누르세요. Esc 키를 누르면 그만둡니다.",
  },
} as const;

/* ── 글자 보기 (V7) ────────────────────────────────────────────────────────── */

export const TEXT_COPY = {
  title: '글자 보기 테스트',

  intro: {
    lead: '글자 크기와 진하기를 직접 맞추고, 글자를 보여 주는 방식을 비교해 고르는 테스트입니다.',
    facts: (parts: number, minutes: number) => [`${parts}부분`, `약 ${minutes}분`, '맞고 틀림 없음'],
    steps: [
      '슬라이더는 방향키나 마우스, 또는 양옆의 − + 버튼으로 움직이세요.',
      '맞췄으면 "정하기" 버튼이나 Enter 키를 누르세요.',
    ],
    notes: ['− + 버튼을 꾹 누르면 계속 움직입니다.'],
    resumeLead: '이어서 합니다. 앞에서 끝낸 부분은 저장되어 있습니다.',
    start: '테스트 시작하기',
    resume: '이어서 하기',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '두 번째 부분에서 바탕이 밝은 회색으로 바뀌는 때가 있습니다. 깜빡이지는 않습니다.',
  },

  part: {
    heading: (index: number, total: number, name: string) => `${index} / ${total} · ${name}`,
    stoppedByUser: '이 부분을 그만두었습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 처음부터 다시 시작해 주세요.',
    stoppedByFocusLost:
      '다른 창이나 탭으로 이동해서 멈췄습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 처음부터 다시 시작해 주세요.',
  },

  parts: {
    size: {
      name: '글자 크기',
      how: '글자 크기를 맞춥니다. 처음 두 번은 "겨우 읽을 수 있는 가장 작은 크기", 다음 두 번은 "한눈에 편하게 읽히는 가장 작은 크기"입니다.',
    },
    contrast: {
      name: '글자 진하기',
      how: '이번엔 크기는 그대로 두고 진하기를 맞춥니다. "겨우 읽을 수 있는 가장 흐린 진하기"를 바탕을 바꿔 가며 찾습니다.',
    },
    style: {
      name: '표시 방식 고르기',
      how: '여러 색이 섞인 바탕 위에 같은 문장을 두 가지 방식으로 나란히 보여 드립니다. 더 잘 읽히는 쪽을 고르세요. 차이가 없으면 "비슷해요"를 고르세요. 글자 크기는 회차마다 바뀝니다.',
    },
  },
  counts: (rounds: number) => `${rounds}번 맞춥니다`,
  countsStyle: (rounds: number) => `${rounds}번 고릅니다`,

  run: {
    instruction: {
      sizeMinimum: '겨우 읽을 수 있는 가장 작은 크기로 맞추세요',
      sizeComfortable: '한눈에 편하게 읽히는 가장 작은 크기로 맞추세요',
      contrastMinimum: '겨우 읽을 수 있는 가장 흐린 진하기로 맞추세요',
    },
    /** 기준·바탕이 바뀌는 회차 앞에 영역 안에 띄우는 문구 */
    change: {
      comfortable: '이번엔 한눈에 편하게 읽히는 가장 작은 크기입니다',
      dark: '어두운 바탕입니다',
      light: '바탕이 밝아집니다',
      scene: '이번엔 여러 색이 섞인 바탕 위 글자입니다',
    },
    progress: (done: number, total: number) => `${done} / ${total}`,
    slider: { size: '글자 크기', contrast: '글자 진하기' },
    /** 슬라이더 양옆 − / + 버튼의 글자 (기호는 화면에만, 읽는 이름은 이 글자) */
    ends: { size: ['작게', '크게'], contrast: ['흐리게', '진하게'] },
    valueText: (step: number) => `${step}칸`,
    confirm: '정하기 (Enter)',
    limit: { size: '가장 크게 해도 읽기 어려워요', contrast: '가장 진하게 해도 읽기 어려워요' },
    arenaLabel: '글자 보기 영역. 아래 슬라이더로 글자를 조절하세요. Esc 키를 누르면 그만둡니다.',
    style: {
      instruction: '더 잘 읽히는 쪽을 고르세요',
      left: '왼쪽이 잘 읽혀요 (←)',
      same: '비슷해요 (↓)',
      right: '오른쪽이 잘 읽혀요 (→)',
      arenaLabel:
        '표시 방식 비교 영역. 왼쪽 화살표 키는 왼쪽, 오른쪽 화살표 키는 오른쪽, 아래 화살표 키는 비슷해요입니다. Esc 키를 누르면 그만둡니다.',
    },
  },
} as const;

/* ── 색 구분 (V3-1 · V3-2) ─────────────────────────────────────────────────── */

export const COLOR_COPY = {
  title: '색 구분 테스트',

  intro: {
    lead: '색이 다른 곳을 찾거나, 색이 바뀌는 순간을 알아채는 테스트입니다.',
    facts: (parts: number, minutes: number) => (parts > 1 ? [`${parts}부분`, `약 ${minutes}분`] : [`약 ${minutes}분`]),
    /** 시작 전 권장(색 필터 끄기)은 묻거나 기록하지 않는다 (2026-12-23 결정) */
    steps: [
      '화면 색을 바꾸는 기능(색 필터, 야간 모드 등)을 켜 두셨다면 끄고 시작하세요.',
      '부분마다 하는 방법을 먼저 안내합니다.',
    ],
    notes: ['고르는 부분에서 잘 모르겠으면 짐작해서 고르세요.'],
    resumeLead: '이어서 합니다. 앞에서 끝낸 부분은 저장되어 있습니다.',
    start: '테스트 시작하기',
    resume: '이어서 하기',
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '깜빡이는 화면은 없습니다.',
  },

  part: {
    heading: (index: number, total: number, name: string) => `${index} / ${total} · ${name}`,
    stoppedByUser: '이 부분을 그만두었습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 처음부터 다시 시작해 주세요.',
    stoppedByFocusLost:
      '다른 창이나 탭으로 이동해서 멈췄습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 처음부터 다시 시작해 주세요.',
  },

  parts: {
    plain: {
      name: '색 구분',
      how: '판 한쪽에 색이 조금 다른 둥근 영역이 있습니다. 테두리는 없습니다. 어느 쪽인지 고르세요.',
    },
    markers: {
      name: '작은 표시 찾기',
      how: '어두운 장면 위에 같은 모양의 표시 네 개가 있고, 하나만 색이 다릅니다. 그 표시가 있는 쪽을 고르세요.',
    },
    change: {
      name: '색 변화 알아채기',
      how: '가운데 원의 색이 바뀌는 순간, 키보드의 아무 키나 마우스 버튼을 최대한 빨리 누르세요.',
    },
    corrected: {
      // "도움이 되는지 본다"고 쓰지 않는다 — 기대가 답에 섞인다
      name: '색 구분 · 보정한 화면',
      how: '이번엔 색을 보정한 화면입니다. 방법은 같습니다.',
    },
  },
  counts: (practice: number, main: number) => (practice > 0 ? `연습 ${practice}회 → ${main}회` : `${main}회`),

  run: {
    method: '다른 영역: 방향키 또는 그쪽 클릭',
    /** 답이 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '방향키(↑ ↓ ← →)를 누르세요',
    methodMarkers: '색이 다른 표시: 방향키 또는 그쪽 클릭',
    opening: { practice: '연습!', main: '이제 측정합니다' },
    progressPractice: (done: number, total: number) => `연습 ${done} / ${total}`,
    progress: (done: number, total: number) => `${done} / ${total}`,
    /** 연습에서 답한 뒤. 맞고 틀림이 아니라 정답만 알려 준다 */
    was: { up: '다른 곳은 위였어요', down: '다른 곳은 아래였어요', left: '다른 곳은 왼쪽이었어요', right: '다른 곳은 오른쪽이었어요' },
    arrows: { up: '↑', down: '↓', left: '←', right: '→' },
    arenaLabel:
      '색 구분 영역. 판에서 색이 다른 영역이 있는 쪽을 방향키로 누르거나, 그쪽 판 또는 가장자리의 화살표 칸을 클릭하세요. Esc 키를 누르면 그만둡니다.',
  },

  /** 색 변화 알아채기 — 반응속도 테스트와 같은 엔진·문구 */
  change: {
    method: `색이 바뀌면: 아무 키나 마우스 버튼 ${TEST_COMMON_COPY.anyKey.short}`,
    falseStart: '너무 빨랐어요!',
    tooManyFalseStarts: '이번 회차는 넘어갑니다',
    miss: '시간이 지났어요',
    arenaLabel: '색 변화 영역. 가운데 원의 색이 바뀌면 키보드의 아무 키나 마우스 버튼을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 키 조합 ───────────────────────────────────────────────────────────────── */

export const KEY_COMBO_COPY = {
  title: '키 조합 테스트',

  intro: {
    lead: '화면에 나온 키 조합을 최대한 빨리 누르는 테스트입니다.',
    facts: (holdPractice: number, holdMain: number, seqPractice: number, seqMain: number) => [
      `1부 연습 ${holdPractice}회 · 본측정 ${holdMain}회`,
      `2부 연습 ${seqPractice}회 · 본측정 ${seqMain}회`,
    ],
    /** 부마다 누르는 방법. "이렇게 하세요"에 순서대로 보인다 */
    steps: [
      '1부: "Shift + W"처럼 나오면 두 키를 함께 누르세요. "클릭"은 마우스 왼쪽 버튼입니다.',
      '2부: "1 → 2 → 3"처럼 나오면 왼쪽부터 차례로 누르세요.',
    ],
    /** 한 손 사용·고정 키 사용자를 위한 안내 */
    notes: ['Shift 는 왼쪽·오른쪽 어느 쪽이든 됩니다. 고정 키(Sticky Keys)를 켜 둔 채로 해도 됩니다.'],
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '키 조합은 한 번에 하나씩 나타나고 깜빡이지 않습니다.',
  },

  /** 반응 영역 안에 크게 띄우는 문구 */
  arena: {
    holdPractice: '1부 연습! 키를 함께 누르세요',
    holdMain: '1부 측정을 시작합니다',
    sequencePractice: '2부 연습! 이번에는 순서대로 누르세요',
    sequenceMain: '2부 측정을 시작합니다',
    wrong: '다른 키예요',
    falseStart: '너무 빨랐어요!',
    tooManyFalseStarts: '이번 회차는 넘어갑니다',
    miss: '시간이 지났어요',
  },

  run: {
    headings: {
      holdPractice: '1부 연습',
      holdMain: '1부 본측정',
      sequencePractice: '2부 연습',
      sequenceMain: '2부 본측정',
    },
    /** 측정 화면 위에 계속 보이는 누르는 방법 (부마다) */
    method: {
      hold: '나온 키를 함께 누르세요',
      sequence: '나온 키를 왼쪽부터 차례로 누르세요',
    },
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    arenaLabel:
      '반응 영역. 가운데에 키 조합이 나타나면 그대로 누르세요. 1부는 함께, 2부는 왼쪽부터 차례로 누릅니다. Esc 키를 누르면 그만둡니다.',
  },
} as const;

/* ── 연타 ──────────────────────────────────────────────────────────────────── */

export const TAPPING_COPY = {
  title: '연타 테스트',

  intro: {
    /** 제목("연타 테스트")과 겹치지 않게 무엇을 연타하는지만 말한다 */
    lead: '스페이스바를 최대한 빠르게 연타합니다.',
    facts: (practiceSeconds: number) => [`연습 ${practiceSeconds}초`, '10초', '30초'],
    /** "이렇게 하세요". 세는 규칙 두 가지만 */
    method: '처음 누르는 순간부터 시간을 잽니다. 눌렀다 떼야 한 번으로 셉니다.',
    notes: ['엄지·손바닥 등 편한 방법으로 누르거나, 마우스 버튼에 스페이스바를 지정해도 됩니다.'],
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '깜빡이는 화면은 없습니다.',
  },

  /**
   * 반응 영역 안의 문구. 몇 초 동안 연타할지는 큰 숫자(clock)가 미리 보여 준다 —
   * 10초인지 30초인지 모르고 시작하면 힘 배분이 사람마다 달라진다.
   * 숫자는 라이브 리전이 아니므로 스크린리더에는 opening 앞에 시간을 숨겨 붙인다.
   */
  arena: {
    opening: (practice: boolean) => (practice ? '연습 · 스페이스바를 누르면 시작' : '스페이스바를 누르면 시작'),
    /** 스크린리더 전용 접두어 */
    openingSr: (seconds: number) => `${seconds}초 동안. `,
    rest: (nextSeconds: number) => `쉬세요 · 다음은 ${nextSeconds}초`,
    stop: '그만!',
  },

  run: {
    headings: {
      practice: '연습',
      burst: '본측정 1 / 2',
      sustained: '본측정 2 / 2',
    },
    countdown: (seconds: number) => `${seconds}초`,
    /** Space 가 아닌 키를 눌렀을 때 잠깐 */
    otherKey: 'Space 키를 누르세요',
    arenaLabel: '연타 영역. 스페이스바를 누르면 시작, Esc 키는 그만두기.',
  },
} as const;

/* ── 누르고 떼기 ────────────────────────────────────────────────────────────── */

export const HOLD_RELEASE_COPY = {
  title: '누르고 떼기 테스트',

  intro: {
    lead: '스페이스바를 누르고 있다가, 막대가 "떼기" 칸에 닿는 순간 떼는 테스트입니다.',
    facts: (practice: number, main: number) => [`연습 ${practice}번`, `본측정 ${main}번`],
    method: '스페이스바를 누르고 있으면 막대가 4초 동안 찹니다. 끝의 "떼기" 칸에 닿으면 바로 떼세요.',
    notes: ['마우스 버튼에 스페이스바를 지정해도 됩니다.'],
    /** 빛·점멸 민감 참여자에게만 — 무엇이 보이는지 한 문장. 앞뒤 공용 문장은 TEST_COMMON_COPY.intro */
    sensitiveNote: '깜빡이는 화면은 없습니다.',
  },

  /** 반응 영역 안의 문구 */
  arena: {
    opening: (practice: boolean) => (practice ? '연습 · 스페이스바를 누르세요' : '스페이스바를 누르세요'),
    ready: '스페이스바를 누르세요',
    full: '떼세요!',
    /** Space 가 아닌 키를 눌렀을 때 잠깐 */
    otherKey: 'Space 키를 누르세요',
    /** 막대 오른쪽 끝 칸의 글자 */
    endZone: '떼기',
  },

  run: {
    headings: {
      practice: '연습',
      main: '본측정',
    },
    /** 측정 화면 위에 계속 보이는 방법 */
    method: '"떼기" 칸에 닿으면 바로 떼세요',
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    arenaLabel: '반응 영역. 스페이스바를 누르고 있다가 막대가 끝에 닿으면 뗍니다. Esc 키는 그만두기.',
  },
} as const;

/* ── 청각 공통: 기준 크기 맞추기 ─────────────────────────────────────────────── */

/**
 * 청각 테스트 안내 화면의 "소리 크기 맞추기". 이후 모든 소리는 여기서 맞춘 크기를
 * 기준(0 dB)으로 그보다 작게만 낸다 (docs/test-candidates.md 4-2).
 */
export const AUDIO_SETUP_COPY = {
  heading: '먼저 소리 크기를 맞춰 주세요',
  how: '소리를 들으면서 기기 음량을 편하게 잘 들리는 크기로 맞추세요. 맞춘 뒤에는 청각 테스트가 끝날 때까지 바꾸지 마세요.',
  play: '소리 들어 보기',
  stop: '소리 멈추기',
  /** 소리를 켜고 끌 때 스크린리더에 한 번 알린다 */
  playing: '네 가지 소리가 1.5초마다 번갈아 납니다.',
  stopped: '소리를 멈췄습니다.',
  noAudio: '이 브라우저에서는 소리를 낼 수 없습니다. 이 테스트는 건너뛰어 주세요.',
  methodLegend: '어떻게 듣고 계신가요?',
  missingMethod: '어떻게 듣고 계신지 선택해 주세요.',
  errorTitle: '시작할 수 없습니다',
} as const;

export const LISTENING_METHOD_OPTIONS: readonly FieldOption<ListeningMethod>[] = [
  { value: 'speaker', label: '스피커' },
  { value: 'headphones', label: '이어폰·헤드폰' },
  { value: 'hearingAid', label: '보청기에 연결' },
  { value: 'cochlearImplant', label: '인공와우에 연결' },
  { value: 'other', label: '기타' },
];

/* ── 청각 테스트 (H1~H4 시리즈) ───────────────────────────────────────────── */

export const HEARING_COPY = {
  title: '청각 테스트',

  intro: {
    lead: '소리를 듣고 반응하는 테스트입니다. 여러 부분을 쉬지 않고 이어서 합니다.',
    facts: (parts: number, minutes: number) => [`${parts}부분`, `약 ${minutes}분`],
    /** 이어서 할 때(소리 크기는 이미 맞췄다) 안내 화면 첫 문장 */
    resumeLead: '이어서 합니다. 소리 크기는 처음 맞춘 그대로 두세요.',
    start: '테스트 시작하기',
    resume: '이어서 하기',
  },

  /** 부분 사이 안내 카드. 측정 영역 자리에 뜬다 */
  part: {
    heading: (index: number, total: number, name: string) => `${index} / ${total} · ${name}`,
    stoppedByUser: '이 부분을 그만두었습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 연습부터 다시 시작해 주세요.',
    stoppedByFocusLost:
      '다른 창이나 탭으로 이동해서 멈췄습니다. 앞에서 끝낸 부분은 저장되어 있습니다. 준비되면 연습부터 다시 시작해 주세요.',
  },

  parts: {
    reaction: {
      name: '소리 반응속도',
      how: '소리가 나는 순간 키보드의 아무 키나 마우스 버튼을 누르세요. 소리는 네 가지가 섞여 나옵니다.',
      counts: (practice: number, main: number) => `연습 ${practice}회 → ${main}회`,
    },
    direction: {
      name: '소리 방향',
      how: '소리가 왼쪽에서 들리면 ←, 오른쪽에서 들리면 → 키를 누르세요. 마우스는 왼쪽·오른쪽 버튼입니다. 헷갈리면 짐작해서 고르세요.',
      counts: (practice: number, max: number) => `연습 ${practice}회 → 최대 ${max}회`,
    },
    effectId: {
      name: '효과음 구분',
      how: '세 가지 효과음 중 어떤 소리가 났는지 1·2·3 키나 마우스로 고르세요. 연습에서는 무슨 소리였는지 알려 드립니다.',
      counts: (practice: number, main: number) => `연습 ${practice}회 → ${main}회`,
    },
    effectInNoise: {
      name: '소음 속 효과음 구분',
      how: '이번엔 "쏴아" 하는 소음이 잠깐 흐른 뒤 같은 효과음이 납니다. 어떤 소리였는지 고르세요. 안 들리면 짐작해서 고르세요.',
      counts: (practice: number, max: number) => `연습 ${practice}회 → 최대 ${max}회`,
    },
    quietTone: {
      name: '작은 소리 듣기',
      how: '"삐-삐-삐" 소리가 점점 작아집니다. 아주 작게라도 들리면 바로 키보드의 아무 키나 마우스 버튼을 누르세요.',
      counts: (heights: number) => `높이 ${heights}가지`,
    },
  },
} as const;

/** 효과음 3종의 표시. 키 번호 순서 = tests/audio.ts EFFECT_SOUNDS 순서 */
export const EFFECT_LABELS = {
  up: { key: '1', symbol: '↗', label: '올라가는 소리' },
  down: { key: '2', symbol: '↘', label: '내려가는 소리' },
  double: { key: '3', symbol: '••', label: '두 번 울리는 소리' },
} as const;

/** H2~H4 측정 영역 문구 */
export const HEARING_RUN_COPY = {
  opening: { practice: '연습!', main: '이제 측정합니다' },
  progressPractice: (done: number, total: number) => `연습 ${done} / ${total}`,
  progressMax: (done: number, max: number) => `본측정 ${done} / 최대 ${max}`,
  progressFixed: (done: number, total: number) => `본측정 ${done} / ${total}`,
  /** 소리 뒤 5초 동안 답이 없어 넘어갈 때 (본측정) */
  noResponse: '다음 소리로 넘어갑니다',
  direction: {
    method: '왼쪽이면 ←, 오른쪽이면 →',
    /** 답이 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '← 또는 → 키를 누르세요',
    left: '← 왼쪽',
    right: '오른쪽 →',
    /** 연습에서만. 맞고 틀림이 아니라 무슨 소리였는지 */
    was: (side: 'left' | 'right') => (side === 'left' ? '왼쪽 소리였어요' : '오른쪽 소리였어요'),
    arenaLabel:
      '소리 방향 영역. 왼쪽에서 들리면 왼쪽 화살표나 마우스 왼쪽 버튼, 오른쪽에서 들리면 오른쪽 화살표나 마우스 오른쪽 버튼. Esc 키는 그만두기.',
  },
  effect: {
    method: '들린 소리를 1·2·3 으로 고르세요',
    /** 답이 아닌 키를 눌렀을 때 잠깐 */
    otherKey: '1 · 2 · 3 키를 누르세요',
    was: (label: string) => `${label}였어요`,
    arenaLabel:
      '효과음 영역. 1 올라가는 소리, 2 내려가는 소리, 3 두 번 울리는 소리. 숫자 키나 마우스로 고르세요. Esc 키는 그만두기.',
  },
  tone: {
    method: `들리면 아무 키나 마우스 버튼 ${TEST_COMMON_COPY.anyKey.short}`,
    practiceMiss: '방금 소리가 났어요. 들리면 바로 누르세요',
    progressMain: (index: number, total: number) => `높이 ${index} / ${total}`,
    arenaLabel: '작은 소리 영역. 소리가 들리면 키보드의 아무 키나 마우스 버튼을 누르세요. Esc 키는 그만두기.',
  },
} as const;

/** H1 소리 반응속도 — 측정 영역 문구 */
export const SOUND_REACTION_COPY = {
  arena: {
    practice: '연습!',
    main: '이제 측정합니다',
    falseStart: '너무 빨랐어요!',
    tooManyFalseStarts: '이번 회차는 넘어갑니다',
    miss: '시간이 지났어요',
  },

  run: {
    practiceHeading: '연습',
    mainHeading: '본측정',
    method: `소리가 나면 아무 키나 마우스 버튼을 누르세요 ${TEST_COMMON_COPY.anyKey.short}`,
    progress: (label: string, done: number, total: number) => `${label} ${done} / ${total}`,
    arenaLabel: '반응 영역. 소리가 나면 키보드의 아무 키나 마우스 버튼을 누르세요. Esc 키를 누르면 그만둡니다.',
  },
} as const;
