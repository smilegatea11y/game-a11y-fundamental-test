import { useCallback, useMemo, useState } from 'react';
import { INPUT_DEVICE_OPTIONS } from '../data/deviceSpecFields';
import { SESSION_SCHEMA_VERSION } from '../lib/sessionStore';
import type { SessionDraft } from '../lib/sessionStore';
import type { useSession } from '../state/useSession';
import { EMPTY_DEVICE_SPEC } from '../types/deviceSpec';
import { EMPTY_DISABILITY_INFO } from '../types/disability';
import type { DisabilityInfo } from '../types/disability';
import { EMPTY_TESTS_STATE } from '../types/tests';

export interface SandboxConditions {
  /** 빛·점멸 민감 안내가 뜨는 참여자를 흉내 낸다 */
  lightSensitive: boolean;
  /** 장애 정보에서 "파랑과 노랑을 구분하기 어려움"을 고른 참여자 (색 구분 V3-2 가 빠진다) */
  colorBlueYellow: boolean;
}

function makeDisability(conditions: SandboxConditions): DisabilityInfo | null {
  if (!conditions.lightSensitive && !conditions.colorBlueYellow) return null;
  return {
    ...EMPTY_DISABILITY_INFO,
    registration: 'unregistered',
    affectedAreas: [
      ...(conditions.colorBlueYellow ? (['visionAspects'] as const) : []),
      ...(conditions.lightSensitive ? (['epilepsyAspects'] as const) : []),
    ],
    aspectsByGroup: conditions.colorBlueYellow ? { visionAspects: ['colorVision'] } : {},
    colorVisionType: conditions.colorBlueYellow ? 'blueYellow' : null,
  };
}

function makeDraft(conditions: SandboxConditions): SessionDraft {
  const at = new Date().toISOString();
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    sessionId: 'sandbox',
    createdAt: at,
    updatedAt: at,
    currentStep: 'tests',
    consent: null,
    basicInfo: null,
    disability: makeDisability(conditions),
    // 모든 입력 기기를 고른 것으로 둔다 — 기기별 누르는 방법을 다 확인할 수 있게.
    deviceSpec: { ...EMPTY_DEVICE_SPEC, inputDevices: INPUT_DEVICE_OPTIONS.map((o) => o.value) },
    tests: EMPTY_TESTS_STATE,
    log: [],
  };
}

/**
 * 개발용 단독 테스트 화면의 가짜 세션.
 *
 * 실제 useSession 과 모양이 같아서 테스트 화면을 그대로 끼울 수 있다.
 * **localStorage 에 아무것도 쓰지 않는다** — 참여자 초안(gaft.session)을
 * 덮어쓰거나 지우면 안 되기 때문이다. 새로고침하면 사라진다.
 */
export function useSandboxSession(conditions: SandboxConditions): ReturnType<typeof useSession> {
  const [draft, setDraft] = useState<SessionDraft>(() => makeDraft(conditions));

  // 조건이 바뀌면 초안을 새로 만든다 (렌더 중 비교 — effect 로 한 박자 늦추지 않는다).
  const [applied, setApplied] = useState(conditions);
  if (applied.lightSensitive !== conditions.lightSensitive || applied.colorBlueYellow !== conditions.colorBlueYellow) {
    setApplied(conditions);
    setDraft(makeDraft(conditions));
  }

  const save = useCallback<ReturnType<typeof useSession>['save']>((patch) => {
    setDraft((current) => ({ ...current, ...patch, updatedAt: new Date().toISOString() }));
  }, []);

  return useMemo(
    () => ({
      draft,
      consent: draft.consent,
      log: draft.log,
      // 'idle' 이면 저장 상태 표시가 비어 있다. 실제로 저장하지 않으므로 맞는 표시다.
      saveState: 'idle' as const,
      saveError: null,
      storageAvailable: false,
      grantConsent: () => draft,
      save,
      enterStep: () => undefined,
      reset: () => setDraft(makeDraft(conditions)),
    }),
    [draft, save, conditions],
  );
}
