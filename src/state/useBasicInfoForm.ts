import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ACCESSIBILITY_FEATURE_OPTIONS,
  BASIC_INFO_COPY,
  PATH_CODE_BY_ENROLLMENT,
} from '../data/basicInfoFields';
import { generateParticipantId, isValidParticipantId } from '../lib/participantId';
import { EMPTY_BASIC_INFO } from '../types/basicInfo';
import type { AccessibilityFeature, BasicInfo, Genre } from '../types/basicInfo';
import type { ConsentValidationError } from '../types/consent';

/**
 * DOM id 를 한 곳에 모아둔다. 오류 요약이 이 id 로 포커스를 옮긴다.
 *
 * 조건부 자유 입력란은 모두 `-input` 으로 끝낸다.
 * OptionGroup 은 선택지 id 를 `그룹id-선택지값` 으로 만드는데, 자유 입력란 id 가
 * 그 형태와 겹치면 중복 id 가 된다. 실제로 `basic-path-other`(기타 선택지)와
 * 참여 경로 자유 입력란이 충돌해 htmlFor 연결과 오류 요약의 포커스 대상이
 * 엉뚱한 요소를 가리켰다. 접미사를 고정해 구조적으로 막는다.
 */
export const basicInfoDomId = {
  gender: 'basic-gender',
  ageBracket: 'basic-age',
  enrollmentPath: 'basic-path',
  enrollmentPathOther: 'basic-path-other-input',
  gamePlayYears: 'basic-play-years',
  gameStyle: 'basic-play-style',
  genres: 'basic-genres',
  genreOther: 'basic-genres-other-input',
  weeklyPlaytime: 'basic-playtime',
  dailyAssistiveDevice: 'basic-assistive',
  dailyAssistiveDeviceNames: 'basic-assistive-names-input',
  accessibilityFeatures: 'basic-a11y-features',
  accessibilityFeatureOther: 'basic-a11y-features-other-input',
  /** 고유 ID 가 없을 때 오류 요약이 포커스를 옮기는 곳. */
  idGenerate: 'basic-id-generate',
  /** 만든 ID 를 보여 주는 곳. 만든 직후 포커스가 여기로 온다. */
  idResult: 'basic-id-result',
} as const;

/** 그룹의 첫 선택지 id — 오류 요약이 라디오/체크박스로 포커스를 옮길 때 쓴다. */
const firstOptionId = (groupId: string, firstValue: string) => `${groupId}-${firstValue}`;

const EXCLUSIVE_FEATURES = new Set<AccessibilityFeature>(
  ACCESSIBILITY_FEATURE_OPTIONS.filter((o) => o.exclusive).map((o) => o.value),
);

export function useBasicInfoForm(initial: BasicInfo | null) {
  const [value, setValue] = useState<BasicInfo>(initial ?? EMPTY_BASIC_INFO);
  const valueRef = useRef(value);
  valueRef.current = value;
  const [submitAttempted, setSubmitAttempted] = useState(false);

  /**
   * 참여 경로를 바꿔서 이미 만든 ID 가 지워졌는지.
   * 지워진 사실을 그 자리에서 알려야 참여자가 "왜 ID 가 사라졌지?"를 겪지 않는다.
   */
  const [idResetByPath, setIdResetByPath] = useState(false);

  /** 필드 하나를 바꾼다. onChange 가 호출될 때마다 화면이 즉시 저장한다. */
  const setField = useCallback(<K extends keyof BasicInfo>(key: K, next: BasicInfo[K]) => {
    setValue((prev) => ({ ...prev, [key]: next }));
  }, []);

  const toggleGenre = useCallback((genre: Genre, checked: boolean) => {
    setValue((prev) => ({
      ...prev,
      genres: checked ? [...prev.genres, genre] : prev.genres.filter((g) => g !== genre),
      // 기타를 해제하면 자유 입력값도 버린다. 남겨두면 CSV 에 유령 값이 실린다.
      genreOther: !checked && genre === 'other' ? '' : prev.genreOther,
    }));
  }, []);

  /**
   * 접근성 기능 — "사용 안 함"은 배타 선택.
   * 자막과 "사용 안 함"이 동시에 체크되면 데이터가 모순이다.
   */
  const toggleAccessibilityFeature = useCallback(
    (feature: AccessibilityFeature, checked: boolean) => {
      setValue((prev) => {
        if (!checked) {
          return {
            ...prev,
            accessibilityFeatures: prev.accessibilityFeatures.filter((f) => f !== feature),
            // 기타를 해제하면 자유 입력값도 버린다. 남겨두면 CSV 에 유령 값이 실린다.
            accessibilityFeatureOther:
              feature === 'other' ? '' : prev.accessibilityFeatureOther,
          };
        }
        // "사용 안 함"으로 덮어쓸 때도 기타 입력값을 함께 버린다.
        if (EXCLUSIVE_FEATURES.has(feature)) {
          return { ...prev, accessibilityFeatures: [feature], accessibilityFeatureOther: '' };
        }
        return {
          ...prev,
          accessibilityFeatures: [
            ...prev.accessibilityFeatures.filter((f) => !EXCLUSIVE_FEATURES.has(f)),
            feature,
          ],
        };
      });
    },
    [],
  );

  /**
   * 참여 경로를 바꾸면 이미 만든 ID 를 지운다. ID 의 경로코드가 새 경로와
   * 맞지 않게 되기 때문이다. ID 는 아직 어디에도 보내지 않았으므로 다시
   * 만들어도 잃는 것이 없다.
   */
  const setEnrollmentPath = useCallback((path: BasicInfo['enrollmentPath']) => {
    // 알림 상태는 갱신 함수 밖에서 정한다. 갱신 함수는 두 번 실행될 수 있다.
    const current = valueRef.current;
    if (path !== current.enrollmentPath && current.participantId !== '') setIdResetByPath(true);
    setValue((prev) => {
      const pathChanged = path !== prev.enrollmentPath;
      return {
        ...prev,
        enrollmentPath: path,
        enrollmentPathOther: path === 'other' ? prev.enrollmentPathOther : '',
        participantId: pathChanged ? '' : prev.participantId,
        participantIdIssuedAt: pathChanged ? '' : prev.participantIdIssuedAt,
      };
    });
  }, []);

  const setDailyAssistiveDeviceUse = useCallback((use: BasicInfo['dailyAssistiveDeviceUse']) => {
    setValue((prev) => ({
      ...prev,
      dailyAssistiveDeviceUse: use,
      dailyAssistiveDeviceNames: use === 'yes' ? prev.dailyAssistiveDeviceNames : '',
    }));
  }, []);

  /* ── 검증 ─────────────────────────────────────────────────────────────── */

  /** 화면 순서(위 → 아래)와 같은 순서로 오류를 담는다. */
  const errors = useMemo<ConsentValidationError[]>(() => {
    const list: ConsentValidationError[] = [];
    const C = BASIC_INFO_COPY;

    if (value.gender === null) {
      list.push({
        key: 'gender',
        targetId: firstOptionId(basicInfoDomId.gender, 'male'),
        message: C.gender.missing,
      });
    }

    if (value.ageBracket === null) {
      list.push({
        key: 'ageBracket',
        targetId: firstOptionId(basicInfoDomId.ageBracket, 'age20s'),
        message: C.ageBracket.missing,
      });
    }

    if (value.enrollmentPath === null) {
      list.push({
        key: 'enrollmentPath',
        targetId: firstOptionId(basicInfoDomId.enrollmentPath, 'panel'),
        message: C.enrollmentPath.missing,
      });
    } else if (value.enrollmentPath === 'other' && value.enrollmentPathOther.trim() === '') {
      list.push({
        key: 'enrollmentPathOther',
        targetId: basicInfoDomId.enrollmentPathOther,
        message: C.enrollmentPath.otherMissing,
      });
    }

    if (value.gamePlayYears === null) {
      list.push({
        key: 'gamePlayYears',
        targetId: firstOptionId(basicInfoDomId.gamePlayYears, 'under1'),
        message: C.gamePlayYears.missing,
      });
    }

    if (value.gameStyle === null) {
      list.push({
        key: 'gameStyle',
        targetId: firstOptionId(basicInfoDomId.gameStyle, 'casual'),
        message: C.gameStyle.missing,
      });
    }

    if (value.genres.length === 0) {
      list.push({
        key: 'genres',
        targetId: firstOptionId(basicInfoDomId.genres, 'fps'),
        message: C.genres.missing,
      });
    } else if (value.genres.includes('other') && value.genreOther.trim() === '') {
      list.push({
        key: 'genreOther',
        targetId: basicInfoDomId.genreOther,
        message: C.genres.otherMissing,
      });
    }

    if (value.weeklyPlaytime === null) {
      list.push({
        key: 'weeklyPlaytime',
        targetId: firstOptionId(basicInfoDomId.weeklyPlaytime, 'under5'),
        message: C.weeklyPlaytime.missing,
      });
    }

    if (value.dailyAssistiveDeviceUse === null) {
      list.push({
        key: 'dailyAssistiveDeviceUse',
        targetId: firstOptionId(basicInfoDomId.dailyAssistiveDevice, 'yes'),
        message: C.dailyAssistiveDevice.missing,
      });
    }

    if (value.accessibilityFeatures.length === 0) {
      list.push({
        key: 'accessibilityFeatures',
        targetId: firstOptionId(basicInfoDomId.accessibilityFeatures, 'subtitles'),
        message: C.accessibilityFeatures.missing,
      });
    } else if (
      value.accessibilityFeatures.includes('other') &&
      value.accessibilityFeatureOther.trim() === ''
    ) {
      list.push({
        key: 'accessibilityFeatureOther',
        targetId: basicInfoDomId.accessibilityFeatureOther,
        message: C.accessibilityFeatures.otherMissing,
      });
    }

    // 고유 ID 는 화면 맨 아래에서 만들므로 오류도 맨 마지막에 둔다.
    if (!isValidParticipantId(value.participantId)) {
      list.push({
        key: 'participantId',
        targetId: basicInfoDomId.idGenerate,
        message: C.participantId.missing,
      });
    }

    return list;
  }, [value]);

  /**
   * 고유 ID 를 만든다.
   *
   * 다른 항목이 다 채워져 있어야 만든다. 경로코드가 참여 경로에서 나오고,
   * "다 입력한 뒤 마지막에 만든다"는 흐름이어야 참여자가 순서를 헷갈리지 않는다.
   * 빠진 항목이 있으면 만들지 않고 false 를 돌려준다 — 화면이 오류 요약을 띄우고
   * 첫 빠진 항목으로 이동시킨다.
   *
   * 이미 만든 ID 가 있으면 그대로 둔다. 한 번 본 ID 가 버튼을 다시 누를 때마다
   * 바뀌면, 적어 둔 사람과 결과 파일의 ID 가 달라질 수 있다.
   */
  const generateId = useCallback((): boolean => {
    const blocking = errors.filter((e) => e.key !== 'participantId');
    if (blocking.length > 0) return false;
    if (value.enrollmentPath === null) return false;
    if (isValidParticipantId(value.participantId)) return true;

    const issuedAt = new Date();
    const id = generateParticipantId(PATH_CODE_BY_ENROLLMENT[value.enrollmentPath], issuedAt);
    setValue((prev) => ({ ...prev, participantId: id, participantIdIssuedAt: issuedAt.toISOString() }));
    setIdResetByPath(false);
    return true;
  }, [errors, value.enrollmentPath, value.participantId]);

  const errorFor = useCallback(
    (key: string): string | null => {
      if (!submitAttempted) return null;
      return errors.find((e) => e.key === key)?.message ?? null;
    },
    [errors, submitAttempted],
  );

  /** 저장·CSV 에 쓸 정규 형태. */
  const normalized = useMemo<BasicInfo>(
    () => ({
      ...value,
      enrollmentPathOther: value.enrollmentPathOther.trim(),
      genreOther: value.genreOther.trim(),
      dailyAssistiveDeviceNames: value.dailyAssistiveDeviceNames.trim(),
      accessibilityFeatureOther: value.accessibilityFeatureOther.trim(),
    }),
    [value],
  );

  return {
    value,
    normalized,
    setField,
    setEnrollmentPath,
    setDailyAssistiveDeviceUse,
    toggleGenre,
    toggleAccessibilityFeature,
    generateId,
    idResetByPath,
    errors,
    errorFor,
    isComplete: errors.length === 0,
    submitAttempted,
    setSubmitAttempted,
  };
}
