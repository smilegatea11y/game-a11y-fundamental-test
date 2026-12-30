import type { FieldOption, OptionSection } from '../components/ui/OptionGroup';
import type {
  AudioOutput,
  InputDevice,
  OperatingSystem,
  RefreshRate,
  Resolution,
  ScreenSize,
} from '../types/deviceSpec';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  기기 사양 문안 (SYSTEM_SPEC 3-4)
 * ─────────────────────────────────────────────────────────────────────────────
 *  확인 방법 안내는 **항상 보이는 캡션**으로 넣는다. 호버 툴팁은 마우스가
 *  없으면 열 수 없고, 스크린리더에서 읽히는 시점이 일정하지 않다.
 *  각 그룹의 hint 로 넘겨 화면에 그대로 노출된다.
 *
 *  "모르겠음"을 넣은 이유: 해상도·주사율은 모르는 사람이 많다. 추측을 강요하면
 *  틀린 값이 들어와 측정 해석을 망친다. 모른다는 사실 자체가 유효한 데이터다.
 *  스펙의 모니터 크기 캡션도 "정확히 모르면 대략적인 크기를"이라고 열어두고 있다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** Linux 등 그 밖의 운영체제는 "기타"에 적는다. 측정 대상 기기는 대부분 Windows·macOS 다. */
export const OS_OPTIONS: readonly FieldOption<OperatingSystem>[] = [
  { value: 'win10', label: 'Windows 10' },
  { value: 'win11', label: 'Windows 11' },
  { value: 'macos', label: 'macOS' },
  { value: 'other', label: '기타', revealsDetail: true },
  { value: 'unknown', label: '모르겠음' },
];

/**
 * 노트북 내장 화면을 첫 선택지로 둔다.
 * 외장 모니터 인치 구간만 나열하면 노트북 사용자가 고를 항목이 없다.
 */
export const SCREEN_SIZE_OPTIONS: readonly FieldOption<ScreenSize>[] = [
  { value: 'laptopBuiltIn', label: '노트북 내장 화면' },
  { value: 'under21', label: '21인치 미만' },
  { value: 'from21to24', label: '21~24인치' },
  { value: 'from25to27', label: '25~27인치' },
  { value: 'from28to32', label: '28~32인치' },
  { value: 'over32', label: '32인치 초과' },
  { value: 'unknown', label: '모르겠음' },
];

export const RESOLUTION_OPTIONS: readonly FieldOption<Resolution>[] = [
  { value: 'fhd', label: '1920 × 1080 (FHD)' },
  { value: 'qhd', label: '2560 × 1440 (QHD)' },
  { value: 'uhd4k', label: '3840 × 2160 (4K)' },
  { value: 'other', label: '기타 (직접 입력)', revealsDetail: true },
  { value: 'unknown', label: '모르겠음' },
];

export const REFRESH_RATE_OPTIONS: readonly FieldOption<RefreshRate>[] = [
  { value: 'hz60', label: '60Hz' },
  { value: 'hz90', label: '90Hz' },
  { value: 'hz120', label: '120Hz' },
  { value: 'hz144', label: '144Hz' },
  { value: 'hz240', label: '240Hz' },
  { value: 'unknown', label: '모르겠음' },
];

/**
 * 게임할 때 쓰는 입력장치 — 네 묶음 (2026-12-28 정리).
 *
 * - 트랙볼·터치패드·헤드 마우스·아이트래커는 모두 "커서를 움직이는 장치"라 마우스와 한 묶음이다.
 *   그래도 따로 고르게 둔다 — 손을 쓰는 방식이 달라 측정값 해석이 달라진다
 * - 적응형 컨트롤러는 스위치·조이스틱을 꽂는 허브 역할도 하는 컨트롤러라 컨트롤러 묶음에,
 *   스위치는 몸으로 직접 누르는 장치라 따로 둔다. 함께 쓰면 둘 다 고른다
 * - 화면 터치는 휴대폰·태블릿 게임과 헷갈리지 않게 "터치스크린 모니터·노트북"으로 한정한다.
 *   이 연구는 PC 전용이다 (lib/deviceSupport.ts)
 * - 노트북 터치패드는 화면 터치와 헷갈리기 쉬워 따로 둔다
 */
export const INPUT_DEVICE_SECTIONS: readonly OptionSection<InputDevice>[] = [
  {
    heading: '키보드',
    options: [
      { value: 'keyboard', label: '일반 키보드' },
      {
        value: 'specialKeyboard',
        label: '특수 키보드·키패드',
        caption: '예: 한손 키보드, 게임용 키패드, 큰 키 키보드, 키가드를 씌운 키보드',
      },
      {
        value: 'onScreenKeyboard',
        label: '화상 키보드',
        caption: '화면에 띄운 자판을 마우스·스위치·아이트래커 등으로 누릅니다',
      },
    ],
  },
  {
    heading: '마우스 등 커서를 움직이는 장치',
    options: [
      { value: 'mouse', label: '마우스', caption: '버티컬 마우스 포함' },
      { value: 'trackball', label: '트랙볼', caption: '공을 손가락이나 손바닥으로 굴려 커서를 움직이는 마우스' },
      {
        value: 'touchpad',
        label: '노트북 터치패드',
        caption: '자판 아래 평평한 판을 손가락으로 문질러 커서를 움직입니다. 화면을 직접 누르는 것과는 다릅니다',
      },
      { value: 'headMouse', label: '헤드 마우스', caption: '머리 움직임으로 커서를 움직입니다' },
      { value: 'eyeTracker', label: '아이트래커', caption: '눈길로 커서를 움직입니다' },
    ],
  },
  {
    heading: '게임 컨트롤러',
    options: [
      { value: 'gamepad', label: '일반 게임패드', caption: 'Xbox·PlayStation 등 일반 컨트롤러' },
      {
        value: 'adaptiveController',
        label: '적응형 컨트롤러',
        caption:
          '버튼 배치를 바꾸거나 스위치·조이스틱을 꽂아 쓰는 컨트롤러. 예: Xbox 적응형 컨트롤러, PlayStation Access 컨트롤러',
      },
    ],
  },
  {
    heading: '그 밖의 조작 방법',
    options: [
      {
        value: 'switch',
        label: '스위치',
        caption:
          '눌러서 쓰는 버튼형 장치로, 스위치 연결 장치(허브)나 적응형 컨트롤러에 꽂아 씁니다. 적응형 컨트롤러에 꽂아 쓰시면 둘 다, 발이나 입으로 쓰시면 아래 항목도 함께 선택해 주세요',
      },
      { value: 'footDevice', label: '발로 조작하는 장치', caption: '예: 발 페달, 발 마우스' },
      {
        value: 'mouthDevice',
        label: '입으로 조작하는 장치',
        caption: '예: 입에 물고 누르는 마우스 스틱, 불거나 빨아서 누르는 스위치',
      },
      { value: 'voiceControl', label: '음성 명령', caption: '말로 게임을 조작하는 프로그램' },
      {
        value: 'touchScreen',
        label: '화면 직접 터치',
        caption: '터치스크린 모니터·노트북 화면을 손으로 누릅니다. 휴대폰·태블릿 게임은 해당하지 않습니다',
      },
      { value: 'other', label: '기타 (직접 입력)', revealsDetail: true },
    ],
  },
];

/** 묶음을 펼친 전체 목록 (화면 순서 그대로) */
export const INPUT_DEVICE_OPTIONS: readonly FieldOption<InputDevice>[] = INPUT_DEVICE_SECTIONS.flatMap(
  (section) => section.options,
);

/**
 * "소리를 쓰지 않음"을 넣는다.
 * 스펙의 3택(스피커/유선/무선)만 두면 청각장애 참여자가 거짓 응답을 하게 된다.
 */
export const AUDIO_OUTPUT_OPTIONS: readonly FieldOption<AudioOutput>[] = [
  { value: 'builtInSpeaker', label: '기기 내장 스피커' },
  { value: 'externalSpeaker', label: '외부 스피커' },
  { value: 'wiredHeadset', label: '유선 이어폰·헤드셋' },
  { value: 'wirelessHeadset', label: '무선 이어폰·헤드셋' },
  { value: 'noSound', label: '소리를 쓰지 않음' },
];

export const DEVICE_SPEC_COPY = {
  /*
   * 이 기기는 두 가지 역할을 한다 — 여기서 테스트를 치르고, 평소 게임도 이
   * 기기로 한다. 나중에 이 기기로 찍은 플레이 영상을 측정값과 함께 보기 때문에,
   * "지금 보고 있는 화면"과 "평소 게임하는 환경"이 같아야 두 자료가 맞물린다.
   */
  primaryHeading: '테스트와 게임을 함께 하는 기기',
  primaryIntro:
    '지금 이 화면을 보고 계신 기기이자, 평소 게임을 하시는 기기의 사양을 알려주세요. 이 기기에서 측정한 값과 이 기기로 찍은 플레이 영상을 함께 놓고 보기 때문에, 두 가지가 같은 환경이어야 결과를 제대로 해석할 수 있습니다. 평소 게임하시는 기기가 따로 있다면 가능하면 그 기기에서 진행해 주세요.',

  os: {
    legend: '운영체제',
    otherLabel: '운영체제 직접 입력',
    missing: '운영체제를 선택해 주세요.',
    otherMissing: '운영체제를 직접 입력해 주세요.',
  },

  screenSize: {
    legend: '화면 크기',
    /*
     * 스티커는 뒷면에 있어 휠체어 사용자나 저시력 참여자가 읽기 어렵고,
     * 영수증은 몇 년 전 산 모니터에는 없다. 화면 안에서 확인하는 방법과
     * 직접 재는 방법을 먼저 적고, 스티커는 마지막에 둔다.
     */
    hint: '확인 방법: (1) Windows 는 설정 → 시스템 → 디스플레이 → 고급 디스플레이, macOS 는  메뉴 → 이 Mac에 관하여 에서 모니터·노트북 모델명을 볼 수 있습니다. 그 모델명을 검색하면 인치가 나옵니다. (2) 줄자가 있으면 화면의 왼쪽 아래 모서리에서 오른쪽 위 모서리까지 대각선을 재고(테두리 제외) 2.54로 나누면 인치입니다. (3) 모니터 뒷면 스티커에도 적혀 있습니다. 정확히 모르시면 대략적인 크기를 고르셔도 됩니다.',
    modelLabel: '모니터 또는 노트북 모델명 (선택)',
    modelHint:
      '적어주시면 인치·해상도·주사율을 저희가 확인할 수 있어 도움이 됩니다. 예: LG 27GP850, 삼성 갤럭시북3 NT750XFG, MacBook Air M2 13인치. 모르시면 비워두셔도 됩니다.',
    missing: '화면 크기를 선택해 주세요.',
  },

  resolution: {
    legend: '해상도',
    hint: '확인 방법: 바탕화면에서 마우스 우클릭 → 디스플레이 설정 → "디스플레이 해상도" 항목에서 확인 (예: 1920x1080). macOS 는 시스템 설정 → 디스플레이에서 확인합니다.',
    otherLabel: '해상도 직접 입력',
    otherHint: '예: 3440 x 1440',
    missing: '해상도를 선택해 주세요.',
    otherMissing: '해상도를 직접 입력해 주세요.',
  },

  refreshRate: {
    legend: '주사율',
    hint: '확인 방법: 디스플레이 설정 → 고급 디스플레이 설정 → "화면 주사율" 항목에서 확인. 단위는 Hz(헤르츠)입니다. 대부분의 일반 모니터는 60Hz 입니다.',
    missing: '주사율을 선택해 주세요.',
  },

  /*
   * 게임용 보조기기를 따로 묻던 질문을 없애고 여기로 합쳤다.
   * 적응형 컨트롤러·스위치·아이트래커·헤드 마우스가 이미 이 목록에 있어서,
   * 같은 기기를 두 번 적게 만드는 질문이었다. 목록에 없는 것은 아래
   * "그 외 기기·보조기기"에 모델명으로 적는다.
   */
  inputDevices: {
    legend: '게임할 때 쓰는 입력장치',
    hint: '게임을 조작할 때 실제로 쓰시는 것을 모두 선택해 주세요. 보조기기도 여기에 포함됩니다. 여러 장치를 이어서 쓰시면(예: 적응형 컨트롤러에 스위치를 꽂아 씀) 모두 선택해 주세요.',
    otherLabel: '입력장치 직접 입력',
    missing: '게임할 때 쓰는 입력장치를 하나 이상 선택해 주세요.',
    otherMissing: '입력장치를 직접 입력해 주세요.',
  },

  audioOutput: {
    legend: '오디오 출력 방식',
    hint: '무선 기기는 소리가 조금 늦게 나오기 때문에, 반응속도 측정값을 해석할 때 이 값을 함께 봅니다.',
    missing: '오디오 출력 방식을 선택해 주세요.',
  },

  extraDevices: {
    heading: '그 외 게임에 쓰는 기기·보조기기',
    intro:
      '게임기·태블릿처럼 이 기기 말고 게임에 쓰는 기기나, 위에서 고른 보조기기의 모델명을 적어주세요. 없으면 비워두셔도 됩니다.',
    label: (index: number) => `기기 ${index} 모델명`,
    hint: '예: PlayStation 5, Nintendo Switch OLED, iPad Air, Xbox 적응형 컨트롤러, Tobii 아이트래커',
    addButton: '기기 추가',
    removeButton: (index: number) => `기기 ${index} 삭제`,
    added: (index: number) => `기기 ${index} 입력란이 추가되었습니다.`,
    // 숫자 뒤 조사는 읽는 법에 따라 갈린다(1을·2를). 조사가 필요 없는 문장으로 쓴다
    removed: (index: number) => `기기 ${index} 입력란을 삭제했습니다.`,
    emptyMissing: (index: number) => `기기 ${index}의 모델명을 입력하거나 삭제해 주세요.`,
  },

  submitHint: {
    ready: '입력이 모두 끝났습니다. 역량 테스트로 이동합니다.',
    remaining: (n: number) => `아직 입력하지 않은 항목이 ${n}건 있습니다.`,
  },
} as const;
