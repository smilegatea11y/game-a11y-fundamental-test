/**
 * 참여자 고유 ID 생성 (SYSTEM_SPEC 3-1).
 *
 * 형식: `GA11Y-[경로코드][연도 2자리]-[무작위 6자리]`
 * 예:   `GA11Y-P26-7KQ3XM`
 *
 * ── 왜 순번이 아니라 무작위인가 ──────────────────────────────────────────
 * ID 는 관리자가 나눠 주지 않고 참여자 브라우저가 기본정보 화면 끝에서 만든다.
 * 순번(001, 002…)을 매기려면 "지금까지 몇 개가 나갔는지"를 알아야 하는데,
 * 이 사이트는 서버가 없어서 참여자 브라우저끼리 서로를 모른다. 순번으로 만들면
 * 모든 패널 참여자가 GA11Y-P26-001 을 받는다.
 *
 * 무작위 6자리는 31^6 ≈ 8억 8,700만 가지다. 한 경로·한 해에 1,000명이 받아도
 * 둘이 겹칠 확률은 약 0.06% 이고, 겹치면 관리대장의 검사 열이 잡는다.
 *
 * ── ID 에 넣지 않는 것 ──────────────────────────────────────────────────
 * 성별·연령대·장애유형으로 ID 를 만들지 않는다. 조합이 몇 백 가지뿐이라
 * 쉽게 겹치고, ID 에서 거꾸로 그 정보를 알아낼 수 있다. ID 는 파일명과 이메일
 * 제목에 그대로 노출되므로 민감정보를 담으면 그 자체가 새 노출 경로가 된다.
 */

/**
 * 참여 경로코드. P 패널 / A 앨라이 / G 글로벌 법규 대응 당사자 자문 / T 게임 접근성 테스터 / O 기타.
 * 코드를 추가하면 basicInfoFields 의 PATH_CODE_BY_ENROLLMENT, SYSTEM_SPEC 3-1,
 * 관리대장 엑셀의 경로코드 표를 함께 바꾼다.
 */
export type PathCode = 'P' | 'A' | 'G' | 'T' | 'O';

/**
 * 무작위 자리에 쓰는 글자 31종.
 *
 * 0·O, 1·I·L 을 뺐다. 참여자가 ID 를 이메일에 옮겨 적거나 문의할 때 불러 줄 때
 * 가장 많이 틀리는 짝이다. 저시력 참여자에게는 특히 구분이 어렵다.
 */
export const ID_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const RANDOM_LENGTH = 6;

/** 생성한 ID 가 맞는 모양인지. 저장된 초안을 다시 읽을 때 쓴다. */
export const PARTICIPANT_ID_PATTERN = new RegExp(
  `^GA11Y-[PAGTO]\\d{2}-[${ID_ALPHABET}]{${RANDOM_LENGTH}}$`,
);

export const PARTICIPANT_ID_EXAMPLE = 'GA11Y-P26-7KQ3XM';

export function isValidParticipantId(value: string): boolean {
  return PARTICIPANT_ID_PATTERN.test(value);
}

/**
 * 고르게 섞인 무작위 글자 n 개.
 *
 * `byte % 31` 을 그대로 쓰면 256 이 31 로 나누어떨어지지 않아 앞쪽 8글자가
 * 조금 더 자주 나온다(편향). 248 이상인 바이트는 버리고 다시 뽑는다.
 * Math.random 은 쓰지 않는다 — 예측 가능하고 브라우저마다 품질이 다르다.
 */
function randomChars(n: number): string {
  const limit = 256 - (256 % ID_ALPHABET.length); // 248
  let out = '';
  const buf = new Uint8Array(n * 2);
  while (out.length < n) {
    crypto.getRandomValues(buf);
    for (const byte of buf) {
      if (byte >= limit) continue;
      out += ID_ALPHABET[byte % ID_ALPHABET.length];
      if (out.length === n) break;
    }
  }
  return out;
}

/** 경로코드와 발급 시점으로 새 ID 를 만든다. 연도는 만든 해다. */
export function generateParticipantId(pathCode: PathCode, issuedAt: Date = new Date()): string {
  const year = String(issuedAt.getFullYear() % 100).padStart(2, '0');
  return `GA11Y-${pathCode}${year}-${randomChars(RANDOM_LENGTH)}`;
}

/**
 * 화면리더가 한 글자씩 읽도록 띄어 쓴 형태.
 *
 * "7KQ3XM" 을 그대로 두면 화면리더가 단어처럼 이어 읽어 받아 적을 수 없다.
 * 하이픈은 기호 이름으로 읽히지 않는 경우가 있어 말로 바꾼다.
 */
export function spellOutId(id: string): string {
  return id
    .split('')
    .map((ch) => (ch === '-' ? '하이픈' : ch))
    .join(' ');
}
