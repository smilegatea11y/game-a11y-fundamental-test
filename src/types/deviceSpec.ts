/**
 * 기기 사양 (SYSTEM_SPEC 3-4).
 *
 * 값은 코드(영문 키)로 저장하고 화면 라벨은 data/deviceSpecFields.ts 에 둔다.
 */

export type OperatingSystem = 'win10' | 'win11' | 'macos' | 'linux' | 'other' | 'unknown';

export type ScreenSize =
  | 'laptopBuiltIn'
  | 'under21'
  | 'from21to24'
  | 'from25to27'
  | 'from28to32'
  | 'over32'
  | 'unknown';

export type Resolution = 'fhd' | 'qhd' | 'uhd4k' | 'other' | 'unknown';

export type RefreshRate = 'hz60' | 'hz90' | 'hz120' | 'hz144' | 'hz240' | 'unknown';

/**
 * 게임할 때 쓰는 입력장치 (2026-12-28 정리). 화면에서는 네 묶음으로 나눠 보여준다
 * (data/deviceSpecFields.ts INPUT_DEVICE_SECTIONS).
 */
export type InputDevice =
  // 키보드
  | 'keyboard'
  | 'specialKeyboard'
  | 'onScreenKeyboard'
  // 마우스 등 커서를 움직이는 장치
  | 'mouse'
  | 'trackball'
  | 'touchpad'
  | 'headMouse'
  | 'eyeTracker'
  // 게임 컨트롤러
  | 'gamepad'
  | 'adaptiveController'
  // 그 밖의 조작 방법
  | 'switch'
  | 'footDevice'
  | 'mouthDevice'
  | 'voiceControl'
  | 'touchScreen'
  | 'other';

export type AudioOutput = 'builtInSpeaker' | 'externalSpeaker' | 'wiredHeadset' | 'wirelessHeadset' | 'noSound';

/**
 * 그 외 기기·보조기기 — 모델명만 받는다. 모델명에 기기 종류가 이미 담긴다.
 *
 * 게임용 보조기기를 따로 묻던 질문을 여기로 합쳤다. 조작에 쓰는 보조기기는
 * 대부분 입력장치 목록(적응형 컨트롤러·스위치·아이트래커·헤드 마우스)에
 * 이미 있어서, 같은 기기를 두 곳에 적게 만드는 질문이었다.
 */
export interface ExtraDevice {
  /** 반복 폼 항목 식별자. DOM id 와 React key 에 쓴다. */
  id: string;
  modelName: string;
}

export interface DeviceSpec {
  /* ── 주 기기 (테스트를 진행하는 환경) ─────────────────────────────────── */
  operatingSystem: OperatingSystem | null;
  operatingSystemOther: string;

  screenSize: ScreenSize | null;
  /** 모니터·노트북 모델명 (선택). 인치를 모를 때 이것으로 확인할 수 있다. */
  screenModelName: string;

  resolution: Resolution | null;
  resolutionOther: string;

  refreshRate: RefreshRate | null;

  inputDevices: InputDevice[];
  inputDeviceOther: string;

  /*
   * 화면과의 거리는 여기서 묻지 않는다. 시각 테스트 앞의 "화면 맞추기"에서 더 잘게 묻는다
   * (types/viewingSetup.ts). 두 곳에서 같은 것을 묻지 않기 위해 옮겼다 (2026-12-24).
   */

  audioOutput: AudioOutput | null;

  /* ── 그 외 기기·보조기기 (선택, 여러 대) ──────────────────────────────── */
  extraDevices: ExtraDevice[];
}

export const EMPTY_DEVICE_SPEC: DeviceSpec = {
  operatingSystem: null,
  operatingSystemOther: '',
  screenSize: null,
  screenModelName: '',
  resolution: null,
  resolutionOther: '',
  refreshRate: null,
  inputDevices: [],
  inputDeviceOther: '',
  audioOutput: null,
  extraDevices: [],
};
