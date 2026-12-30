import { useCallback, useMemo, useState } from 'react';
import {
  ASPECT_GROUP_BY_TYPE,
  ASPECT_GROUP_MAP,
  ASPECT_GROUP_ORDER,
  DISABILITY_COPY as C,
  OPTIONAL_ASPECT_GROUPS_BY_TYPE,
} from '../data/disabilityFields';
import { EMPTY_DISABILITY_INFO, sideKey } from '../types/disability';
import type {
  AspectGroup,
  BodySide,
  ColorVisionType,
  DisabilityInfo,
  DisabilityRegistration,
  DisabilitySeverity,
  DisabilityType,
} from '../types/disability';
import type { ConsentValidationError } from '../types/consent';

/** DOM id 를 한 곳에 모아둔다. 오류 요약이 이 id 로 포커스를 옮긴다. */
export const disabilityDomId = {
  registration: 'dis-registration',
  affectedAreas: 'dis-areas',
  primaryTypes: 'dis-types',
  secondaryTypes: 'dis-types-more',
  developmentalDetail: 'dis-types-developmental-input',
  severity: 'dis-severity',
  aspects: (group: AspectGroup) => `dis-aspects-${group}`,
  aspectOther: (group: AspectGroup) => `dis-aspects-${group}-other-input`,
  aspectSide: (group: AspectGroup, aspect: string) => `dis-side-${group}-${aspect}`,
  colorType: 'dis-color-type',
  narrative: 'dis-narrative',
} as const;

/**
 * 더 이상 묻지 않는 그룹의 2단계 값을 버린다.
 *
 * 1단계에서 무엇을 고르든(법정 유형이든 영역이든) 결국 "어떤 양상 그룹을
 * 띄울지"가 바뀌고, 그때 사라진 그룹의 값이 남아 있으면 참여자가 보지도 않은
 * 답이 CSV 에 실린다. 두 경로가 같은 정리 규칙을 써야 하므로 한 곳에 둔다.
 */
/**
 * 법정 유형에서 띄울 그룹. required = 하나 이상 골라야 하는 그룹,
 * all = 비워 둘 수 있는 그룹(OPTIONAL_ASPECT_GROUPS_BY_TYPE)까지 합친 것
 */
function groupsForTypes(types: readonly DisabilityType[]): { required: Set<AspectGroup>; all: Set<AspectGroup> } {
  const required = new Set(types.map((t) => ASPECT_GROUP_BY_TYPE[t]));
  const all = new Set(required);
  for (const t of types) for (const g of OPTIONAL_ASPECT_GROUPS_BY_TYPE[t] ?? []) all.add(g);
  return { required, all };
}

function pruneAspects(prev: DisabilityInfo, stillNeeded: Set<AspectGroup>): DisabilityInfo {
  const aspectsByGroup: DisabilityInfo['aspectsByGroup'] = {};
  const aspectOtherByGroup: DisabilityInfo['aspectOtherByGroup'] = {};
  for (const group of stillNeeded) {
    if (prev.aspectsByGroup[group] !== undefined) {
      aspectsByGroup[group] = prev.aspectsByGroup[group];
    }
    if (prev.aspectOtherByGroup[group] !== undefined) {
      aspectOtherByGroup[group] = prev.aspectOtherByGroup[group];
    }
  }

  const aspectSideByKey: Record<string, BodySide> = {};
  for (const [key, side] of Object.entries(prev.aspectSideByKey)) {
    const [group] = key.split(':');
    if (stillNeeded.has(group as AspectGroup)) aspectSideByKey[key] = side;
  }

  // 색각 종류는 시각 그룹의 "색을 구분하기 어려움"에 딸린 값이다
  const colorVisionType = stillNeeded.has('visionAspects') ? prev.colorVisionType : null;

  return { ...prev, aspectsByGroup, aspectOtherByGroup, aspectSideByKey, colorVisionType };
}

export function useDisabilityForm(initial: DisabilityInfo | null) {
  const [value, setValue] = useState<DisabilityInfo>(initial ?? EMPTY_DISABILITY_INFO);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  /**
   * 2단계에 띄울 양상 그룹.
   *
   * 등록자는 고른 법정 유형에서, 미등록자는 직접 고른 영역에서 나온다.
   * 지체장애와 뇌병변장애는 같은 그룹을 가리키므로 둘을 모두 선택해도
   * 질문은 한 번만 나온다. 순서는 ASPECT_GROUP_ORDER 를 따라
   * 화면 배치가 선택 순서에 따라 흔들리지 않게 한다.
   * 뇌병변장애는 인지·시각 그룹도 함께 띄운다 (비워 둘 수 있음 — optionalGroups).
   */
  const activeGroups = useMemo<AspectGroup[]>(() => {
    const needed =
      value.registration === 'unregistered' ? new Set(value.affectedAreas) : groupsForTypes(value.types).all;
    return ASPECT_GROUP_ORDER.filter((g) => needed.has(g));
  }, [value.registration, value.types, value.affectedAreas]);

  /** 띄우기는 하지만 비워 둘 수 있는 그룹 (등록자 경로에서만 생긴다) */
  const optionalGroups = useMemo<AspectGroup[]>(() => {
    if (value.registration === 'unregistered') return [];
    const { required, all } = groupsForTypes(value.types);
    return ASPECT_GROUP_ORDER.filter((g) => all.has(g) && !required.has(g));
  }, [value.registration, value.types]);

  /**
   * 등록 여부를 바꾼다. 반대편 경로의 값을 버리는 것이 핵심이다.
   *
   * 등록자로 답하다가 미등록으로 바꾸면 정도·법정 유형이 남아 있으면 안 되고,
   * 그 반대도 마찬가지다. 남겨두면 화면에 보이지 않는 값이 CSV 로 나간다.
   */
  const setRegistration = useCallback((registration: DisabilityRegistration) => {
    setValue((prev) => {
      if (prev.registration === registration) return prev;
      const cleared: DisabilityInfo = {
        ...prev,
        registration,
        severity: registration === 'registered' ? prev.severity : null,
        types: registration === 'registered' ? prev.types : [],
        developmentalDetail: registration === 'registered' ? prev.developmentalDetail : '',
        affectedAreas: registration === 'unregistered' ? prev.affectedAreas : [],
      };
      const stillNeeded =
        registration === 'unregistered'
          ? new Set(cleared.affectedAreas)
          : groupsForTypes(cleared.types).all;
      return pruneAspects(cleared, stillNeeded);
    });
  }, []);

  /**
   * 미등록자 경로 — 영역을 켜고 끈다.
   *
   * 끄면 그 영역의 2단계 값도 함께 버린다. 배타 선택은 없다 —
   * "영향 없음" 선택지를 두지 않기로 했으므로 서로 배타인 짝이 없다.
   */
  const toggleAffectedArea = useCallback((area: AspectGroup, checked: boolean) => {
    setValue((prev) => {
      const affectedAreas = checked
        ? [...prev.affectedAreas, area]
        : prev.affectedAreas.filter((a) => a !== area);
      return pruneAspects({ ...prev, affectedAreas }, new Set(affectedAreas));
    });
  }, []);

  /**
   * 등록자 경로 — 법정 유형을 켜거나 끈다.
   *
   * 끌 때 딸린 값을 함께 버린다. 남겨두면 더 이상 묻지 않는 그룹의 양상이
   * CSV 에 실린다. 버릴 범위 판단이 화면과 훅 두 곳에 흩어지면 어긋나므로
   * pruneAspects 한 곳에서만 한다.
   */
  const toggleType = useCallback((type: DisabilityType, checked: boolean) => {
    setValue((prev) => {
      const types = checked ? [...prev.types, type] : prev.types.filter((t) => t !== type);
      const stillNeeded = groupsForTypes(types).all;
      // 발달장애를 끄면 딸린 자유 입력도 버린다. 보이지 않는 값이 CSV 로 나가면 안 된다.
      const developmentalDetail = types.includes('developmental') ? prev.developmentalDetail : '';
      return pruneAspects({ ...prev, types, developmentalDetail }, stillNeeded);
    });
  }, []);

  const setDevelopmentalDetail = useCallback((text: string) => {
    setValue((prev) => ({ ...prev, developmentalDetail: text }));
  }, []);

  const setSeverity = useCallback((severity: DisabilitySeverity) => {
    setValue((prev) => ({ ...prev, severity }));
  }, []);

  /** 세부 양상을 켜거나 끈다. 끄면 딸린 자유 입력·좌우 값도 버린다. */
  const toggleAspect = useCallback((group: AspectGroup, aspect: string, checked: boolean) => {
    setValue((prev) => {
      const current = prev.aspectsByGroup[group] ?? [];
      const next = checked ? [...current, aspect] : current.filter((a) => a !== aspect);

      const aspectOtherByGroup = { ...prev.aspectOtherByGroup };
      if (!checked && aspect === 'other') delete aspectOtherByGroup[group];

      const aspectSideByKey = { ...prev.aspectSideByKey };
      if (!checked) delete aspectSideByKey[sideKey(group, aspect)];

      const clearsColorType = !checked && group === 'visionAspects' && aspect === 'colorVision';

      return {
        ...prev,
        aspectsByGroup: { ...prev.aspectsByGroup, [group]: next },
        aspectOtherByGroup,
        aspectSideByKey,
        colorVisionType: clearsColorType ? null : prev.colorVisionType,
      };
    });
  }, []);

  const setAspectOther = useCallback((group: AspectGroup, text: string) => {
    setValue((prev) => ({
      ...prev,
      aspectOtherByGroup: { ...prev.aspectOtherByGroup, [group]: text },
    }));
  }, []);

  const setAspectSide = useCallback((group: AspectGroup, aspect: string, side: BodySide) => {
    setValue((prev) => ({
      ...prev,
      aspectSideByKey: { ...prev.aspectSideByKey, [sideKey(group, aspect)]: side },
    }));
  }, []);

  const setColorVisionType = useCallback((colorVisionType: ColorVisionType) => {
    setValue((prev) => ({ ...prev, colorVisionType }));
  }, []);

  const setNarrative = useCallback((text: string) => {
    setValue((prev) => ({ ...prev, narrative: text }));
  }, []);

  /* ── 검증 ─────────────────────────────────────────────────────────────── */

  /** 화면 순서(위 → 아래)와 같은 순서로 오류를 담는다. */
  const errors = useMemo<ConsentValidationError[]>(() => {
    const list: ConsentValidationError[] = [];

    /*
     * 1단계. 오류 순서는 화면 순서와 같아야 하므로 갈림길 → 갈래별 질문 순으로 담는다.
     * 갈림길에 답하기 전에는 아래 질문이 화면에 없으므로 검증하지 않는다 —
     * 보이지도 않는 항목을 오류 요약에 올리면 눌러도 갈 곳이 없다.
     */
    if (value.registration === null) {
      list.push({
        key: 'registration',
        targetId: `${disabilityDomId.registration}-registered`,
        message: C.step1.registrationMissing,
      });
    } else if (value.registration === 'registered') {
      if (value.severity === null) {
        list.push({
          key: 'severity',
          targetId: `${disabilityDomId.severity}-severe`,
          message: C.step1.severityMissing,
        });
      }
      if (value.types.length === 0) {
        list.push({
          key: 'types',
          targetId: `${disabilityDomId.primaryTypes}-vision`,
          message: C.step1.typeMissing,
        });
      }
      if (value.types.includes('developmental') && value.developmentalDetail.trim() === '') {
        list.push({
          key: 'developmental-detail',
          targetId: disabilityDomId.developmentalDetail,
          message: C.step1.developmentalMissing,
        });
      }
    } else if (value.affectedAreas.length === 0) {
      list.push({
        key: 'affectedAreas',
        targetId: `${disabilityDomId.affectedAreas}-visionAspects`,
        message: C.step1.areasMissing,
      });
    }

    // 2단계 — 노출된 그룹마다
    for (const group of activeGroups) {
      const spec = ASPECT_GROUP_MAP[group];
      const selected = value.aspectsByGroup[group] ?? [];

      if (selected.length === 0) {
        if (optionalGroups.includes(group)) continue; // 비워 둘 수 있는 그룹
        list.push({
          key: `aspects-${group}`,
          targetId: `${disabilityDomId.aspects(group)}-${spec.options[0].value}`,
          message: C.step2.aspectMissing(spec.title),
        });
        continue;
      }

      if (selected.includes('other') && (value.aspectOtherByGroup[group] ?? '').trim() === '') {
        list.push({
          key: `aspect-other-${group}`,
          targetId: disabilityDomId.aspectOther(group),
          message: C.step2.otherMissing(spec.title),
        });
      }

      // 좌우 구분이 필요한 양상을 골랐으면 방향도 받아야 한다.
      for (const option of spec.options) {
        if (!option.needsSide || !selected.includes(option.value)) continue;
        if (value.aspectSideByKey[sideKey(group, option.value)] === undefined) {
          list.push({
            key: `aspect-side-${group}-${option.value}`,
            targetId: `${disabilityDomId.aspectSide(group, option.value)}-right`,
            message: C.step2.sideMissing(option.label),
          });
        }
      }

      for (const option of spec.options) {
        if (!option.needsColorType || !selected.includes(option.value)) continue;
        if (value.colorVisionType === null) {
          list.push({
            key: 'color-type',
            targetId: `${disabilityDomId.colorType}-redGreen`,
            message: C.step2.colorTypeMissing,
          });
        }
      }
    }

    // 3단계는 선택이므로 검증하지 않는다. (스펙 3-3: "선택, 권장")
    return list;
  }, [value, activeGroups, optionalGroups]);

  const errorFor = useCallback(
    (key: string): string | null => {
      if (!submitAttempted) return null;
      return errors.find((e) => e.key === key)?.message ?? null;
    },
    [errors, submitAttempted],
  );

  /** 저장·CSV 에 쓸 정규 형태. */
  const normalized = useMemo<DisabilityInfo>(() => {
    const aspectOtherByGroup: DisabilityInfo['aspectOtherByGroup'] = {};
    for (const [group, text] of Object.entries(value.aspectOtherByGroup)) {
      if (text !== undefined) aspectOtherByGroup[group as AspectGroup] = text.trim();
    }
    return {
      ...value,
      aspectOtherByGroup,
      developmentalDetail: value.developmentalDetail.trim(),
      narrative: value.narrative.trim(),
    };
  }, [value]);

  return {
    value,
    normalized,
    activeGroups,
    optionalGroups,
    setRegistration,
    toggleAffectedArea,
    toggleType,
    setDevelopmentalDetail,
    setSeverity,
    toggleAspect,
    setAspectOther,
    setAspectSide,
    setColorVisionType,
    setNarrative,
    errors,
    errorFor,
    isComplete: errors.length === 0,
    submitAttempted,
    setSubmitAttempted,
  };
}
