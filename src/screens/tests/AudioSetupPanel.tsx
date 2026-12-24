import { useEffect, useRef, useState } from 'react';
import { LiveRegion } from '../../components/a11y/LiveRegion';
import { OptionGroup } from '../../components/ui/OptionGroup';
import { AUDIO_SETUP_COPY as C, LISTENING_METHOD_OPTIONS } from '../../data/testCopy';
import { playSound, SOUND_TYPES, unlockAudio } from '../../tests/audio';
import { PREVIEW_INTERVAL_MS } from '../../tests/soundReaction/config';
import type { ConsentValidationError } from '../../types/consent';
import type { ListeningMethod } from '../../types/tests';

export interface AudioSetupDraft {
  method: ListeningMethod | null;
}

/** 그룹 id. 선택지 id 는 OptionGroup 이 `그룹id-값` 으로 만든다 — 오류 요약 링크가 첫 선택지로 간다 */
export const audioSetupGroupId = (idPrefix: string) => `${idPrefix}-listen-method`;

export function validateAudioSetup(idPrefix: string, draft: AudioSetupDraft): ConsentValidationError[] {
  if (draft.method !== null) return [];
  const targetId = `${audioSetupGroupId(idPrefix)}-${LISTENING_METHOD_OPTIONS[0].value}`;
  return [{ key: 'method', targetId, message: C.missingMethod }];
}

interface AudioSetupPanelProps {
  idPrefix: string;
  draft: AudioSetupDraft;
  onChange: (draft: AudioSetupDraft) => void;
  /** 제출에 실패했을 때만 넘긴다 */
  errors: readonly ConsentValidationError[];
}

/**
 * 청각 테스트 안내 화면의 "소리 크기 맞추기" (docs/test-candidates.md 4-2). 시리즈 맨 처음 한 번만 한다.
 *
 * - "소리 들어 보기"는 누를 때마다 켜고 끄는 버튼(aria-pressed)이다. 켜 두면 네 소리가
 *   1.5초마다 돌아가며 나고(모두 측정과 같은 기준 크기), 참여자는 그동안 기기 음량을 맞춘다. 패널이 사라지면(연습 시작 등) 멈춘다
 * - 듣는 방법(소리가 들어오는 경로)은 라디오. 블루투스·직접 연결의 출력 지연을 해석하는 데 필요하다.
 *   좌우는 묻지 않는다 — 3단계 장애정보에 이미 있다 (types/tests.ts AudioSetup)
 * - 화면 글자 크기 등은 셸 기준을 따른다 — 이 패널은 측정 자극이 아니다
 */
export function AudioSetupPanel({ idPrefix, draft, onChange, errors }: AudioSetupPanelProps) {
  const errorOf = (key: string) => errors.find((e) => e.key === key)?.message ?? null;

  return (
    <section className="section audio-setup" aria-labelledby={`${idPrefix}-audio-heading`}>
      <h2 className="section__heading" id={`${idPrefix}-audio-heading`}>
        {C.heading}
      </h2>
      <p>{C.how}</p>

      <AudioPreviewToggle />

      <OptionGroup
        type="radio"
        groupId={audioSetupGroupId(idPrefix)}
        legend={C.methodLegend}
        error={errorOf('method')}
        options={LISTENING_METHOD_OPTIONS}
        selected={draft.method === null ? [] : [draft.method]}
        onToggle={(v, checked) => checked && onChange({ method: v })}
      />
    </section>
  );
}

/**
 * "소리 들어 보기" 켜고 끄기. 처음 맞출 때(AudioSetupPanel)와 이어서 할 때(크기만 다시 확인)
 * 둘 다 쓴다.
 */
export function AudioPreviewToggle() {
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [announce, setAnnounce] = useState('');
  const timerRef = useRef<number | undefined>(undefined);

  const stop = () => {
    if (timerRef.current !== undefined) window.clearInterval(timerRef.current);
    timerRef.current = undefined;
  };
  useEffect(() => stop, []);

  const toggle = () => {
    if (playing) {
      stop();
      setPlaying(false);
      setAnnounce(C.stopped);
      return;
    }
    // 버튼 클릭 처리 안에서 깨워야 소리가 난다 (자동재생 제한)
    const ctx = unlockAudio();
    if (!ctx) {
      setUnavailable(true);
      return;
    }
    let next = 0;
    const playNext = () => {
      playSound(ctx, SOUND_TYPES[next % SOUND_TYPES.length], 0);
      next += 1;
    };
    playNext();
    timerRef.current = window.setInterval(playNext, PREVIEW_INTERVAL_MS);
    setPlaying(true);
    setAnnounce(C.playing);
  };

  return (
    <>
      <div className="audio-setup__play">
        <button type="button" className="btn btn--secondary" aria-pressed={playing} onClick={toggle}>
          <span aria-hidden="true">{playing ? '■ ' : '▶ '}</span>
          {playing ? C.stop : C.play}
        </button>
      </div>
      {unavailable && (
        <p className="field__error">
          <span aria-hidden="true">⚠ </span>
          {C.noAudio}
        </p>
      )}
      <LiveRegion message={announce} />
    </>
  );
}
