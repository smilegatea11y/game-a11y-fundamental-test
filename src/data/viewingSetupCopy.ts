import type { FieldOption } from '../components/ui/OptionGroup';
import type { ViewingDistanceBand } from '../types/viewingSetup';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  화면 맞추기 문안 (SYSTEM_SPEC 4-0) — 시각 테스트 앞에서 한 번
 * ─────────────────────────────────────────────────────────────────────────────
 *  거리는 자로 재게 하지 않는다. 관찰자 없이 혼자 하는 참여자가 많아서, 몸을 기준으로
 *  고르게 한다. 손바닥(팔을 덜 뻗음)과 손끝(팔을 쭉 뻗음)으로 가까운 두 구간을 가른다.
 *  70cm 이상은 한 칸이다. 저시력 참여자는 멀리 앉지 않고(멀수록 글자가 안 보인다),
 *  시야장애만 있어 멀리 앉는 경우도 TV 거리까지 가는 일은 드물다 (2026-12-24 결정).
 *  정확한 거리를 아는 참여자는 "자로 재서 알고 있다"로 숫자를 적을 수 있다.
 *  자로 잰 값을 아는 경우(도와주는 사람이 있을 때)만 숫자로 받는다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const VIEWING_DISTANCE_OPTIONS: readonly FieldOption<ViewingDistanceBand>[] = [
  { value: 'under30', label: '화면에 얼굴을 바짝 대고 본다', caption: '약 30cm 미만' },
  { value: 'from30to50', label: '팔을 쭉 뻗지 않아도 손바닥이 화면에 닿는다', caption: '약 30~50cm' },
  { value: 'from50to70', label: '팔을 쭉 뻗어야 손끝이 화면에 닿는다', caption: '약 50~70cm' },
  { value: 'over70', label: '팔을 쭉 뻗어도 손끝이 화면에 닿지 않을 만큼 떨어져 있다', caption: '약 70cm 이상' },
  {
    value: 'measured',
    label: '자로 재서 거리를 알고 있다',
    caption: '옆에서 도와줄 사람이 있으면 정확히 잴 수 있습니다',
    revealsDetail: true,
  },
];

export const VIEWING_SETUP_COPY = {
  title: '화면 맞추기',
  lead: '시각 테스트를 시작하기 전에, 화면 크기와 화면까지의 거리를 한 번만 확인합니다.',
  zoomChanged: '화면 확대 설정이 처음 맞출 때와 달라졌습니다. 카드 크기를 다시 맞춰 주세요.',

  card: {
    heading: '1. 카드로 화면 크기 맞추기',
    body: '교통카드·체크카드·신분증처럼 지갑에 들어가는 카드를 하나 준비해 주세요. 카드를 아래 분홍 네모 위에 대고, 슬라이더로 네모를 카드와 같은 크기로 맞춰 주세요.',
    note: '카드 번호 같은 내용은 입력하지 않습니다. 크기만 맞추면 됩니다.',
    slider: '네모 크기',
    smaller: '작게',
    larger: '크게',
    sliderHint: '방향키로 조금씩, Page Up·Page Down 키로 크게 움직입니다.',
    valueText: (px: number) => `가로 ${px}픽셀`,
    skip: '카드가 없거나 맞추기 어려워요',
    skipped: '괜찮습니다. 기기 사양에 적어 주신 화면 정보로 대신합니다.',
  },

  distance: {
    heading: '2. 화면과의 거리',
    legend: '평소 게임할 때 화면과 얼굴의 거리',
    hint: '카드를 맞추느라 화면에 다가가셨다면, 평소 게임하는 자세로 돌아가서 골라 주세요.',
    cmLabel: '눈에서 화면까지 거리 (cm)',
    cmHint: '숫자만 적어 주세요. 예: 45',
    missing: '화면과의 거리를 골라 주세요.',
    cmMissing: '눈에서 화면까지 거리를 적어 주세요.',
    cmInvalid: '거리는 10에서 400 사이의 숫자(cm)로 적어 주세요.',
  },

  keepPosture: '시각 테스트를 하는 동안 지금 자세와 거리를 유지해 주세요.',
  submit: '확인하고 테스트 시작',
  errorTitle: '화면 맞추기를 마칠 수 없습니다',
} as const;
