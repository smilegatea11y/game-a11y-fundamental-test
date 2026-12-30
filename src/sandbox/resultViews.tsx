import type { ReactNode } from 'react';
import type {
  ChoiceBlockSummary,
  ChoiceReactionResult,
  ComboKind,
  HoldReleaseResult,
  KeyComboResult,
  PointingResult,
  TappingResult,
  ReactionTimeResult,
  DirectionResult,
  EffectIdResult,
  EffectInNoiseResult,
  HearingResult,
  QuietToneResult,
  StaircaseSummary,
  SoundReactionResult,
  TestDataMap,
  TestId,
  SeeingPartResult,
  SeeingResult,
  TextPartResult,
  TextStyleResult,
  TextResult,
  ColorChangeResult,
  ColorPartResult,
  ColorResult,
  GoNoGoResult,
  VigilanceResult,
  FlankerResult,
  CorsiResult,
  RuleSwitchResult,
  RuleBlockSummary,
  PrecisionResult,
  PrecisionSizeSummary,
  PrecisionDoubleSizeSummary,
  PrecisionDragSizeSummary,
  TrackingResult,
  SubtitleResult,
  TokenResult,
  FieldExtentResult,
  VisualFieldGroupSummary,
  VisualFieldResult,
} from '../types/tests';

/**
 * 개발용 단독 화면의 결과 표시. 테스트마다 결과 모양이 달라서 테스트별로 둔다.
 * 새 테스트를 만들면 RESULT_VIEWS 에 한 줄 추가한다 (빠뜨리면 컴파일 오류).
 *
 * 참여자 화면에는 결과 수치를 보여주지 않는다. 이 파일은 src/sandbox 안에만 있고
 * 배포 빌드에 들어가지 않는다.
 */

const ms = (v: number | null) => (v === null ? '-' : `${v} ms`);

function Summary({ id, title, rows }: { id: string; title: string; rows: [string, ReactNode][] }) {
  return (
    <section className="section" aria-labelledby={`${id}-heading`}>
      <h2 className="section__heading" id={`${id}-heading`}>
        {title}
      </h2>
      <dl className="detail-list">
        {rows.map(([term, value]) => (
          <div className="detail-list__row" key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function TrialsTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <section className="section" aria-labelledby="sb-trials-heading">
      <h2 className="section__heading" id="sb-trials-heading">
        회차별 기록
      </h2>
      <div className="sandbox-table-wrap">
        <table className="sandbox-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th scope="col" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([first, ...rest], i) => (
              <tr key={i}>
                <th scope="row">{first}</th>
                {rest.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function envRows(data: TestDataMap[TestId], runCount: number): [string, ReactNode][] {
  const env = data.environment;
  return [
    ['화면 갱신 간격', ms(env.frameIntervalMs)],
    ['배율 · 창 크기', `${env.devicePixelRatio} · ${env.viewportWidth}×${env.viewportHeight}`],
    ['측정 조건', data.protocol],
    ['본측정 시작 횟수', `${runCount}회`],
  ];
}

function ReactionTimeView({ data, runCount }: { data: ReactionTimeResult; runCount: number }) {
  const { summary } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['중앙값', ms(summary.medianMs)],
          ['평균', ms(summary.meanMs)],
          ['표준편차', ms(summary.sdMs)],
          ['최소 / 최대', `${ms(summary.minMs)} / ${ms(summary.maxMs)}`],
          ['반응 / 놓침 / 무효', `${summary.hitCount} / ${summary.missCount} / ${summary.invalidCount}`],
          ['신호 전 입력', `${summary.falseStartCount}회`],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '결과', '반응시간', '대기 시간', '신호 전 입력', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          t.outcome,
          ms(t.rtMs),
          ms(t.foreperiodMs),
          t.falseStarts,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

const blockRows = (label: string, b: ChoiceBlockSummary): [string, ReactNode][] => [
  [`${label} 중앙값 (맞힌 회차)`, ms(b.medianMs)],
  [`${label} 평균 · 표준편차`, `${ms(b.meanMs)} · ${ms(b.sdMs)}`],
  [
    `${label} 맞음 / 틀림 / 놓침 / 무효`,
    `${b.hitCount} / ${b.errorCount} / ${b.missCount} / ${b.invalidCount} (전체 ${b.trialCount})`,
  ],
  [`${label} 오답률`, b.errorRate === null ? '-' : `${(b.errorRate * 100).toFixed(1)}%`],
  [`${label} 신호 전 입력`, `${b.falseStartCount}회`],
];

const label = (code: string | null) => (code === null ? '-' : code.replace(/^Key|^Digit/, ''));

function ChoiceReactionView({ data, runCount }: { data: ChoiceReactionResult; runCount: number }) {
  const { summary } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ...blockRows(`전체 (키 ${summary.choices}개)`, summary),
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '키 수', '신호', '결과', '누른 키', '반응시간', '대기 시간', '신호 전 입력', '입력 코드']}
        rows={data.trials.map((t) => [
          `${t.choices}-${t.index}`,
          t.choices,
          label(t.target),
          t.outcome,
          label(t.response),
          ms(t.rtMs),
          ms(t.foreperiodMs),
          t.falseStarts,
          t.inputDetail ?? '-',
        ])}
      />
    </>
  );
}

const px = (v: number | null) => (v === null ? '-' : `${v} px`);
const pct = (v: number | null) => (v === null ? '-' : `${(v * 100).toFixed(1)}%`);

function PointingView({ data, runCount }: { data: PointingResult; runCount: number }) {
  const { summary } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['처리량 (블록 평균)', summary.throughputBps === null ? '-' : `${summary.throughputBps} bits/s`],
          ['오류율 (빗나감)', pct(summary.errorRate)],
          ['시간 초과', `${summary.timeoutCount}회`],
          ['평균 이동 시간', ms(summary.meanMovementMs)],
          ['표적 재진입 (회차 평균)', summary.meanTargetReEntries ?? '-'],
          ['경로 흔들림 MV (회차 평균)', px(summary.meanVariabilityPx)],
          ...envRows(data, runCount),
        ]}
      />
      <section className="section" aria-labelledby="sb-blocks-heading">
        <h2 className="section__heading" id="sb-blocks-heading">
          표적 크기별
        </h2>
        <div className="sandbox-table-wrap">
          <table className="sandbox-table">
            <thead>
              <tr>
                <th scope="col">크기</th>
                <th scope="col">거리</th>
                <th scope="col">ID / IDe</th>
                <th scope="col">유효 폭 · 유효 거리</th>
                <th scope="col">평균 이동 시간</th>
                <th scope="col">처리량</th>
                <th scope="col">맞음 / 빗나감 / 초과</th>
              </tr>
            </thead>
            <tbody>
              {summary.blocks.map((b) => (
                <tr key={b.targetWidthPx}>
                  <th scope="row">{b.targetWidthPx}px</th>
                  <td>{px(b.amplitudePx)}</td>
                  <td>
                    {b.nominalId} / {b.effectiveId ?? '-'}
                  </td>
                  <td>
                    {px(b.effectiveWidthPx)} · {px(b.effectiveAmplitudePx)}
                  </td>
                  <td>{ms(b.meanMovementMs)}</td>
                  <td>{b.throughputBps === null ? '-' : `${b.throughputBps} bits/s`}</td>
                  <td>
                    {b.hitCount} / {b.missCount} / {b.timeoutCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <TrialsTable
        headers={[
          '회차',
          '결과',
          '이동 시간',
          '첫 진입',
          '끝점 (축 / 수직)',
          '경로 길이',
          '재진입',
          'MDC / ODC',
          'MV / ME / MO',
          '표본',
        ]}
        rows={data.trials.map((t) => [
          `${t.targetWidthPx}-${t.index}`,
          t.afterTimeout ? `${t.outcome} (초과 뒤)` : t.outcome,
          ms(t.movementMs),
          ms(t.path.firstEntryMs),
          t.endAlongPx === null ? '-' : `${t.endAlongPx} / ${t.endAcrossPx}`,
          px(t.path.lengthPx),
          Math.max(t.path.targetEntries - 1, 0),
          `${t.path.perpendicularChanges} / ${t.path.axialChanges}`,
          `${t.path.variabilityPx ?? '-'} / ${t.path.errorPx ?? '-'} / ${t.path.offsetPx ?? '-'}`,
          t.path.sampleCount,
        ])}
      />
    </>
  );
}

const KIND_LABEL: Record<ComboKind, string> = {
  near2: '가까운 2키',
  far2: '먼 2키',
  three: '3키',
  keyMouse: '키 + 클릭',
  seqNear: '순서 (가까움)',
  seqFar: '순서 (멂)',
};

const comboLabel = (target: string[], part: 'hold' | 'sequence') =>
  target.map((t) => (t === 'Mouse0' ? '클릭' : t.replace(/^Key|^Digit/, ''))).join(part === 'hold' ? ' + ' : ' → ');

function KeyComboView({ data, runCount }: { data: KeyComboResult; runCount: number }) {
  const { summary } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[['신호 전 입력', `${summary.falseStartCount}회`], ...envRows(data, runCount)]}
      />
      <section className="section" aria-labelledby="sb-kinds-heading">
        <h2 className="section__heading" id="sb-kinds-heading">
          종류별
        </h2>
        <div className="sandbox-table-wrap">
          <table className="sandbox-table">
            <thead>
              <tr>
                <th scope="col">종류</th>
                <th scope="col">첫 입력까지 (중앙값)</th>
                <th scope="col">실행 시간 (중앙값)</th>
                <th scope="col">성공 / 오답 / 초과 / 무효</th>
                <th scope="col">중간에 뗌</th>
                <th scope="col">고정 키</th>
              </tr>
            </thead>
            <tbody>
              {summary.kinds.map((k) => (
                <tr key={k.kind}>
                  <th scope="row">{KIND_LABEL[k.kind]}</th>
                  <td>{ms(k.medianRtMs)}</td>
                  <td>{ms(k.medianExecMs)}</td>
                  <td>
                    {k.hitCount} / {k.errorCount} / {k.missCount} / {k.invalidCount} (전체 {k.trialCount})
                  </td>
                  <td>{k.earlyReleaseCount}</td>
                  <td>{k.shiftLatchedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <TrialsTable
        headers={['회차', '조합', '결과', '첫 입력까지', '실행 시간', '키 사이', '중간에 뗌', '고정 키', '오답 입력', '입력 기록']}
        rows={data.trials.map((t) => [
          `${t.part === 'hold' ? '1부' : '2부'}-${t.index}`,
          comboLabel(t.target, t.part),
          t.outcome,
          ms(t.rtMs),
          ms(t.execMs),
          t.interKeyMs === null ? '-' : t.interKeyMs.map((v) => `${v}`).join(', '),
          t.earlyReleases,
          t.shiftLatched ? '예' : '-',
          t.wrongInput ?? '-',
          t.events.map((e) => `${e.type === 'down' ? '↓' : '↑'}${e.input}@${e.atMs}`).join(' '),
        ])}
      />
    </>
  );
}

const TAP_BLOCK_LABEL = { burst: '10초', sustained: '30초' } as const;

function TappingView({ data, runCount }: { data: TappingResult; runCount: number }) {
  const { summary } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['10초 초당 횟수', summary.burstTapsPerSecond ?? '-'],
          ['10초 간격 변동계수', summary.burstCvInterval ?? '-'],
          ['30초 초당 횟수', summary.sustainedTapsPerSecond ?? '-'],
          ['30초 감소율 (앞 ⅓ 대비 뒤 ⅓)', summary.sustainedDecline ?? '-'],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회', '횟수', '초당', '간격 평균 · 표준편차', '변동계수', '누르고 있던 시간 (중앙값)', '앞 ⅓ / 뒤 ⅓', '감소율', '다른 키']}
        rows={data.blocks.map((b) => [
          TAP_BLOCK_LABEL[b.key],
          b.tapCount,
          b.tapsPerSecond,
          `${ms(b.meanIntervalMs)} · ${ms(b.sdIntervalMs)}`,
          b.cvInterval ?? '-',
          ms(b.medianPressMs),
          `${b.firstThirdCount} / ${b.lastThirdCount}`,
          b.declineRatio ?? '-',
          b.otherKeyCount,
        ])}
      />
    </>
  );
}

function HoldReleaseView({ data, runCount }: { data: HoldReleaseResult; runCount: number }) {
  const { summary } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['끝까지 누름', `${summary.reachedCount} / ${summary.trialCount}`],
          ['가장 짧게 누른 시간', ms(summary.minHeldMs)],
          ['떼기 칸에 닿은 뒤 떼기까지 (중앙값)', ms(summary.medianReleaseLatencyMs)],
          ['떼기 칸에 닿은 뒤 떼기까지 (최대)', ms(summary.maxReleaseLatencyMs)],
          ['떼기 칸 (입구 → 끝)', `${data.barMs} → ${data.barMs + data.releaseZoneMs} ms`],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회', '누른 시간', '끝까지', '칸에 닿은 뒤 떼기까지', '다른 키']}
        rows={data.trials.map((t) => [
          t.index,
          ms(t.heldMs),
          t.reachedEnd ? '예' : '일찍 뗌',
          ms(t.releaseLatencyMs),
          t.otherKeyCount,
        ])}
      />
    </>
  );
}

const LISTEN_LABEL = {
  speaker: '스피커',
  headphones: '이어폰·헤드폰',
  hearingAid: '보청기 연결',
  cochlearImplant: '인공와우 연결',
  other: '기타',
} as const;

const SOUND_LABEL = { low: '낮은 둥', mid: '중간 띵', high: '높은 삐', noise: '잡음 칙' } as const;

/** H1 — 청각 시리즈의 한 부분 */
function SoundReactionPart({ data, runCount }: { data: SoundReactionResult; runCount: number }) {
  const { audio, summary } = data;
  return (
    <>
      <Summary
        id="sb-reaction-summary"
        title="H1 소리 반응속도 — 요약"
        rows={[
          ['중앙값 (전체)', ms(summary.medianMs)],
          ...data.bySound.map((b): [string, ReactNode] => [
            `중앙값 · ${SOUND_LABEL[b.sound]}`,
            `${ms(b.medianMs)} (반응 ${b.hitCount}/${b.trialCount}, 놓침 ${b.missCount})`,
          ]),
          ['평균', ms(summary.meanMs)],
          ['표준편차', ms(summary.sdMs)],
          ['최소 / 최대', `${ms(summary.minMs)} / ${ms(summary.maxMs)}`],
          ['반응 / 놓침 / 무효', `${summary.hitCount} / ${summary.missCount} / ${summary.invalidCount}`],
          ['신호 전 입력', `${summary.falseStartCount}회`],
          ...envRows(data, runCount),
        ]}
      />
      <Summary
        id="sb-reaction-audio"
        title="H1 소리 반응속도 — 소리 환경"
        rows={[
          ['소리 시각 잡는 방법', audio.onsetClock],
          ['출력 지연 (output / base)', `${ms(audio.outputLatencyMs)} / ${ms(audio.baseLatencyMs)}`],
          ['샘플레이트', audio.sampleRate ?? '-'],
        ]}
      />
      <TrialsTable
        headers={['회차', '소리', '결과', '반응시간', '대기 시간', '신호 전 입력', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          SOUND_LABEL[t.sound],
          t.outcome,
          ms(t.rtMs),
          ms(t.foreperiodMs),
          t.falseStarts,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

const PART_LABEL = {
  reaction: 'H1 소리 반응속도',
  direction: 'H2 소리 방향',
  effectId: 'H3-1 효과음 구분 (소음 없이)',
  effectInNoise: 'H3-2 효과음 구분 (소음 속)',
  quietTone: 'H4 작은 소리',
} as const;

const EFFECT_LABEL = { up: '↗ 올라가는', down: '↘ 내려가는', double: '•• 두 번' } as const;
const EAR_LABEL = { left: '왼쪽', right: '오른쪽' } as const;
const db = (v: number | null) => (v === null ? '-' : `${v} dB`);
const yes = (b: boolean) => (b ? '○' : '✕');

function staircaseRows(sc: StaircaseSummary, unit: string): [string, ReactNode][] {
  return [
    [`역치 (${unit})`, db(sc.thresholdDb)],
    ['반전 지점', sc.reversalLevels.join(', ') || '-'],
    ['역치에 쓴 반전', `${sc.reversalsUsed}개`],
    ['끝난 이유', sc.stoppedBy === 'reversals' ? '반전 수' : sc.stoppedBy === 'floor' ? '하한에서 연달아 맞힘' : '횟수 상한'],
    ['하한 도달 / 상한에서 틀림', `${sc.reachedMin ? '예' : '아니오'} / ${sc.missedAtMax ? '예' : '아니오'}`],
  ];
}

/** 부분 결과마다 표 제목 id 가 겹치지 않게 TrialsTable 을 따로 둔다 */
function PartTrials({ id, title, headers, rows }: { id: string; title: string; headers: string[]; rows: ReactNode[][] }) {
  return (
    <section className="section" aria-labelledby={`${id}-heading`}>
      <h2 className="section__heading" id={`${id}-heading`}>
        {title}
      </h2>
      <div className="sandbox-table-wrap">
        <table className="sandbox-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th scope="col" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([first, ...rest], i) => (
              <tr key={i}>
                <th scope="row">{first}</th>
                {rest.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DirectionPart({ data }: { data: DirectionResult }) {
  const s = data.summary;
  const rows = (trials: DirectionResult['trials'], tag: string) =>
    trials.map((t) => [
      `${tag}${t.index}`,
      t.deltaDb === null ? '한쪽만' : db(t.deltaDb),
      EAR_LABEL[t.target],
      t.answer === null ? '응답 없음' : EAR_LABEL[t.answer],
      yes(t.correct),
      ms(t.rtMs),
      t.earlyInputs,
      t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
    ]);
  return (
    <>
      <Summary
        id="sb-dir"
        title={PART_LABEL.direction}
        rows={[
          ...staircaseRows(data.staircase, '좌우 차이'),
          ['왼쪽 정답', `${s.leftCorrect} / ${s.leftCount}`],
          ['오른쪽 정답', `${s.rightCorrect} / ${s.rightCount}`],
          ['응답 없음', `${s.noResponseCount}회`],
          ['연습 정답', `${data.practice.filter((t) => t.correct).length} / ${data.practice.length}`],
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id="sb-dir-trials"
        title={`${PART_LABEL.direction} — 회차`}
        headers={['회차', '좌우 차이', '정답', '답', '맞음', '걸린 시간', '소리 전 입력', '입력']}
        rows={[...rows(data.practice, '연습 '), ...rows(data.trials, '')]}
      />
    </>
  );
}

function effectRows(trials: EffectIdResult['trials'], tag: string) {
  return trials.map((t) => [
    `${tag}${t.index}`,
    t.snrDb === null ? '소음 없음' : db(t.snrDb),
    EFFECT_LABEL[t.target],
    t.answer === null ? '응답 없음' : EFFECT_LABEL[t.answer],
    yes(t.correct),
    ms(t.rtMs),
    t.earlyInputs,
    t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
  ]);
}
const EFFECT_HEADERS = ['회차', 'SNR', '정답', '답', '맞음', '걸린 시간', '소리 전 입력', '입력'];

function bySoundRows(summary: EffectIdResult['summary']): [string, ReactNode][] {
  return [
    ['전체 정답', `${summary.correctCount} / ${summary.trialCount}`],
    ['응답 없음', `${summary.noResponseCount}회`],
    ...summary.bySound.map((b): [string, ReactNode] => [EFFECT_LABEL[b.sound], `${b.correctCount} / ${b.trialCount}`]),
  ];
}

function EffectIdPart({ data }: { data: EffectIdResult }) {
  return (
    <>
      <Summary id="sb-eid" title={PART_LABEL.effectId} rows={[...bySoundRows(data.summary), ['측정 조건', data.protocol]]} />
      <PartTrials
        id="sb-eid-trials"
        title={`${PART_LABEL.effectId} — 회차`}
        headers={EFFECT_HEADERS}
        rows={[...effectRows(data.practice, '연습 '), ...effectRows(data.trials, '')]}
      />
    </>
  );
}

function EffectInNoisePart({ data }: { data: EffectInNoiseResult }) {
  return (
    <>
      <Summary
        id="sb-enoise"
        title={PART_LABEL.effectInNoise}
        rows={[
          ...staircaseRows(data.staircase, 'SNR'),
          ['배경 잡음', db(data.noiseDb)],
          ...bySoundRows(data.summary),
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id="sb-enoise-trials"
        title={`${PART_LABEL.effectInNoise} — 회차`}
        headers={EFFECT_HEADERS}
        rows={[...effectRows(data.practice, '연습 '), ...effectRows(data.trials, '')]}
      />
    </>
  );
}

const TONE_STATUS = {
  found: '찾음',
  notHeardAtReference: '기준 크기에서도 안 들림',
  belowFloor: '하한까지 들림',
  maxTrials: '횟수 상한',
} as const;

function QuietTonePart({ data }: { data: QuietToneResult }) {
  return (
    <>
      <Summary
        id="sb-tone"
        title={PART_LABEL.quietTone}
        rows={[
          ...data.thresholds.map((t): [string, ReactNode] => [
            `${t.hz} Hz`,
            `${db(t.thresholdDb)} · ${TONE_STATUS[t.status]} · 들린 지점 ${t.ascendingHits.join(', ') || '-'} · ${t.presentations}회 · 소리 없이 누름 ${t.falseAlarms}`,
          ]),
          ['소리 없이 누름 (전체)', `${data.falseAlarmCount}회`],
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id="sb-tone-trials"
        title={`${PART_LABEL.quietTone} — 회차`}
        headers={['회차', '높이', '크기', '들림', '걸린 시간']}
        rows={[
          ...data.practice.map((t) => [`연습 ${t.index}`, `${t.hz} Hz`, db(t.levelDb), yes(t.heard), ms(t.rtMs)]),
          ...data.trials.map((t) => [t.index, `${t.hz} Hz`, db(t.levelDb), yes(t.heard), ms(t.rtMs)]),
        ]}
      />
    </>
  );
}

function HearingView({ data }: { data: HearingResult; runCount: number }) {
  const { parts } = data;
  return (
    <>
      <Summary
        id="sb-hearing"
        title="청각 테스트"
        rows={[
          ['듣는 방법', LISTEN_LABEL[data.audioSetup.method]],
          ['시리즈 구성', data.protocol],
          ...Object.entries(parts).map(([id, p]): [string, ReactNode] => [
            PART_LABEL[id as keyof typeof PART_LABEL],
            p === undefined
              ? '-'
              : p.status === 'completed'
                ? `완료 · 본측정 시작 ${p.runCount}회`
                : `건너뜀${p.skipReason ? ` (${p.skipReason})` : ''}`,
          ]),
        ]}
      />
      {parts.reaction?.status === 'completed' && (
        <SoundReactionPart data={parts.reaction.data} runCount={parts.reaction.runCount} />
      )}
      {parts.direction?.status === 'completed' && <DirectionPart data={parts.direction.data} />}
      {parts.effectId?.status === 'completed' && <EffectIdPart data={parts.effectId.data} />}
      {parts.effectInNoise?.status === 'completed' && <EffectInNoisePart data={parts.effectInNoise.data} />}
      {parts.quietTone?.status === 'completed' && <QuietTonePart data={parts.quietTone.data} />}
    </>
  );
}

const FIELD_LABEL: Record<string, string> = {
  all: '전체',
  left: '왼쪽',
  right: '오른쪽',
  up: '위',
  down: '아래',
  upLeft: '왼쪽 위',
  upRight: '오른쪽 위',
  downLeft: '왼쪽 아래',
  downRight: '오른쪽 아래',
  near: '가까이',
  far: '가장자리',
  large: '큰 원',
  small: '작은 원',
};

function FieldGroupTable({ id, title, groups }: { id: string; title: string; groups: VisualFieldGroupSummary[] }) {
  return (
    <PartTrials
      id={id}
      title={title}
      headers={['묶음', '맞힘', '찾기·반응 중앙값', '옮기기 중앙값', '맞히기까지 중앙값']}
      rows={groups.map((g) => [
        FIELD_LABEL[g.key] ?? g.key,
        `${g.hitCount} / ${g.trialCount}`,
        ms(g.medianOnsetMs),
        ms(g.medianMovementMs),
        ms(g.medianHitMs),
      ])}
    />
  );
}

function VisualFieldView({ data, runCount }: { data: VisualFieldResult; runCount: number }) {
  const { summary: s, environment: env } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['맞힘', `${s.hitCount} / ${s.trialCount}회 (시간 초과 ${s.timeoutCount}회)`],
          ['빗나간 클릭', `${s.missClickCount}회`],
          ['찾기·반응 중앙값', ms(s.medianOnsetMs)],
          ['옮기기 중앙값', ms(s.medianMovementMs)],
          ['맞히기까지 중앙값', ms(s.medianHitMs)],
          ['반응 영역', `${env.arenaWidthPx}×${env.arenaHeightPx}`],
          [
            '화면 · 쓸 수 있는 화면 · 창 바깥',
            `${env.screenWidthPx}×${env.screenHeightPx} · ${env.screenAvailWidthPx}×${env.screenAvailHeightPx} · ${env.windowOuterWidthPx}×${env.windowOuterHeightPx}`,
          ],
          ...envRows(data, runCount),
        ]}
      />
      <FieldGroupTable id="sb-vf-side" title="쪽별 (대각선은 두 쪽에 다 들어감)" groups={s.bySide} />
      <FieldGroupTable id="sb-vf-dir" title="방향별" groups={s.byDirection} />
      <FieldGroupTable
        id="sb-vf-ecc-size"
        title="거리·크기별"
        groups={[...s.byEccentricity, ...s.bySize]}
      />
      <TrialsTable
        headers={['회차', '방향 · 거리 · 크기', '위치(가운데 기준)', '결과', '찾기·반응', '옮기기', '맞히기까지', '빗나감 · 미리', '경로 길이 · 재진입']}
        rows={data.trials.map((t) => [
          t.index,
          `${FIELD_LABEL[t.direction]} · ${FIELD_LABEL[t.eccentricity]} · ${t.targetSizePx}px`,
          `${t.targetXPx}, ${t.targetYPx} (${t.targetXRatio}, ${t.targetYRatio})`,
          t.outcome === 'hit' ? '맞힘' : '시간 초과',
          ms(t.onsetMs),
          ms(t.movementMs),
          ms(t.hitMs),
          `${t.missClicks} · ${t.earlyClicks}`,
          `${t.path.lengthPx}px · ${Math.max(t.path.targetEntries - 1, 0)}`,
        ])}
      />
    </>
  );
}

const DIR_LABEL: Record<string, string> = { up: '위', down: '아래', left: '왼쪽', right: '오른쪽' };
const SEEING_PART_LABEL: Record<string, string> = {
  size: '작은 고리',
  contrastDark: '흐린 고리 · 어두운 바탕',
  contrastLight: '흐린 고리 · 밝은 바탕',
};

function SeeingPart({ data }: { data: SeeingPartResult }) {
  const isSize = data.part === 'size';
  const id = `sb-see-${data.part}`;
  return (
    <>
      <Summary
        id={id}
        title={SEEING_PART_LABEL[data.part]}
        rows={[
          [
            isSize ? '역치 (지름)' : '역치 (대비)',
            isSize
              ? data.thresholdDiameterPx === null ? '-' : `${data.thresholdDiameterPx} px`
              : data.thresholdContrastPct === null ? '-' : `${data.thresholdContrastPct}%`,
          ],
          ['이 화면의 한계', isSize ? `${data.floorValue} px` : `${data.floorValue}%`],
          ['맞힘 · 응답 없음', `${data.correctCount} / ${data.trials.length} · ${data.noResponseCount}`],
          ['바탕 회색값', data.backgroundGray],
          ...staircaseRows(data.staircase, '데시로그'),
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id={`${id}-trials`}
        title={`${SEEING_PART_LABEL[data.part]} · 회차`}
        headers={['회차', '값(데시로그)', '지름', '고리 회색 · 대비', '정답', '답', '걸린 시간']}
        rows={data.trials.map((t) => [
          t.index,
          t.level,
          `${t.diameterPx} px`,
          `${t.ringGray} · ${t.contrastPct}%`,
          DIR_LABEL[t.target],
          t.answer === null ? '응답 없음' : `${DIR_LABEL[t.answer]} ${t.correct ? '✓' : '✗'}`,
          ms(t.rtMs),
        ])}
      />
    </>
  );
}

function SeeingView({ data }: { data: SeeingResult; runCount: number }) {
  const parts = data.parts;
  return (
    <>
      <Summary
        id="sb-summary"
        title="부분"
        rows={(['size', 'contrastDark', 'contrastLight'] as const).map((p) => [
          SEEING_PART_LABEL[p],
          parts[p] === undefined ? '-' : parts[p]?.status === 'completed' ? `완료 (시작 ${parts[p]?.runCount}회)` : '건너뜀',
        ])}
      />
      {(['size', 'contrastDark', 'contrastLight'] as const).map((p) => {
        const record = parts[p];
        return record?.status === 'completed' ? <SeeingPart data={record.data} key={p} /> : null;
      })}
    </>
  );
}

const TEXT_PART_LABEL: Record<string, string> = { size: '글자 크기', contrast: '글자 진하기', style: '표시 방식 고르기' };
const TEXT_STYLE_LABEL: Record<string, string> = {
  plain: '글자만',
  outline: '외곽선',
  plate: '반투명 판',
  yellow: '노란 글자',
};
const TEXT_SIZE_SOURCE_LABEL: Record<string, string> = {
  fromMinimum: '겨우 읽힘',
  fromComfortable: '편하게 읽힘 ÷ 1.5 (겨우 읽힘 없음)',
  default: '기본값 (크기 결과 없음)',
};
const TEXT_SIZE_TIER_LABEL: Record<string, string> = { small: '작게 (× 1)', large: '크게 (× 1.5)' };

function TextStylePart({ data }: { data: TextStyleResult }) {
  const id = 'sb-txt-style';
  return (
    <>
      <Summary
        id={id}
        title="표시 방식 고르기 (방식별: 고른 횟수 / 나온 횟수 · 비슷해요)"
        rows={[
          ...(['small', 'large'] as const).flatMap((tier) =>
            Object.entries(data.byStyle[tier]).map(([style, t]): [string, ReactNode] => [
              `${TEXT_SIZE_TIER_LABEL[tier]} · ${TEXT_STYLE_LABEL[style]}`,
              `${t.chosen} / ${t.shown} · 비슷해요 ${t.same}`,
            ]),
          ),
          ['기준 크기', `${data.baseFontSizePx} px (${TEXT_SIZE_SOURCE_LABEL[data.fontSizeSource]})`],
          ['목표 크기', `작게 ${data.targetFontSizesPx.small} px · 크게 ${data.targetFontSizesPx.large} px`],
          ['측정용 글꼴', data.fontLoaded ? '불러옴' : '못 불러옴 (기본 글꼴)'],
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id={`${id}-trials`}
        title="표시 방식 고르기 · 회차"
        headers={['회차', '문장', '왼쪽 · 오른쪽', '고른 것', '크기', '걸린 시간 · 입력']}
        rows={data.trials.map((t) => [
          t.index,
          t.phrase,
          `${TEXT_STYLE_LABEL[t.left]} · ${TEXT_STYLE_LABEL[t.right]}`,
          t.chosen === null ? '비슷해요' : `${TEXT_STYLE_LABEL[t.chosen]} (${t.choice === 'left' ? '왼쪽' : '오른쪽'})`,
          `${TEXT_SIZE_TIER_LABEL[t.sizeTier]} ${t.fontSizePx}px`,
          `${ms(t.durationMs)} · ${t.inputKind ?? '-'}`,
        ])}
      />
    </>
  );
}
const TEXT_SETTING_LABEL: Record<string, string> = {
  minimum: '겨우 읽힘',
  comfortable: '편하게 읽힘 (가장 작은)',
  dark: '어두운 바탕',
  light: '밝은 바탕',
  scene: '게임 장면 바탕',
};

function TextPart({ data }: { data: TextPartResult }) {
  const isSize = data.part === 'size';
  const id = `sb-txt-${data.part}`;
  return (
    <>
      <Summary
        id={id}
        title={`${TEXT_PART_LABEL[data.part]} (두 번 맞춘 값의 기하평균)`}
        rows={[
          ...Object.entries(data.bySetting).map(([key, v]): [string, ReactNode] => [
            TEXT_SETTING_LABEL[key],
            v === undefined || v.value === null
              ? '-'
              : `${isSize ? `${v.value} px` : `${v.value}% (대비비 ${v.contrastRatio}:1)`}${v.atLimit ? ' · 끝 값에서 어려움' : ''}`,
          ]),
          ...(isSize
            ? []
            : [['고정 글자 크기', `${data.fixedFontSizePx} px (${data.fixedFontSizeSource === 'fromSize' ? '크기 결과' : '기본값'})`] as [string, ReactNode]]),
          ['측정용 글꼴', data.fontLoaded ? '불러옴' : '못 불러옴 (기본 글꼴)'],
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id={`${id}-trials`}
        title={`${TEXT_PART_LABEL[data.part]} · 회차`}
        headers={['회차', '기준 · 바탕', '시작', '문장', '시작 → 고른 값', '크기 · 회색 · 대비', '조절 횟수(버튼) · 걸린 시간']}
        rows={data.adjustments.map((t) => [
          t.index,
          `${TEXT_SETTING_LABEL[t.criterion]} · ${TEXT_SETTING_LABEL[t.background]}`,
          t.direction === 'fromEasy' ? '쉬운 쪽' : '어려운 쪽',
          t.phrase,
          `${t.startValue} → ${t.finalValue}${t.atLimit ? ' (어려워요)' : ''}`,
          `${t.fontSizePx}px · ${t.textGray} · ${t.contrastPct}% · ${t.contrastRatio}:1`,
          `${t.adjustCount}(${t.buttonAdjustCount ?? 0}) · ${ms(t.durationMs)} · ${t.inputKind ?? '-'}`,
        ])}
      />
    </>
  );
}

function TextView({ data }: { data: TextResult; runCount: number }) {
  const parts = data.parts;
  return (
    <>
      <Summary
        id="sb-summary"
        title="부분"
        rows={(['size', 'contrast', 'style'] as const).map((p) => [
          TEXT_PART_LABEL[p],
          parts[p] === undefined ? '-' : parts[p]?.status === 'completed' ? `완료 (시작 ${parts[p]?.runCount}회)` : '건너뜀',
        ])}
      />
      {(['size', 'contrast', 'style'] as const).map((p) => {
        const record = parts[p];
        if (record?.status !== 'completed') return null;
        return record.data.part === 'style' ? (
          <TextStylePart data={record.data} key={p} />
        ) : (
          <TextPart data={record.data} key={p} />
        );
      })}
    </>
  );
}

const COLOR_PAIR_LABEL: Record<string, string> = {
  redGreen: '빨강↔초록',
  greenOrange: '초록↔주황',
  bluePurple: '파랑↔보라',
  blueGreen: '파랑↔초록',
  yellowGray: '노랑↔회색',
  blueYellow: '파랑↔노랑 (비교)',
  lightness: '밝기만 다름 (비교)',
};
const COLOR_GROUP_LABEL = { redGreen: '적록 쌍', blueYellow: '청황 쌍', control: '비교 쌍' } as const;
const COLOR_PART_LABEL: Record<string, string> = {
  plain: 'V3-1 색 구분',
  markers: '작은 표시 찾기',
  change: '색 변화 알아채기',
  corrected: 'V3-2 보정한 화면',
};
const COLOR_PART_ORDER = ['plain', 'markers', 'change', 'corrected'] as const;
const cellText = (c: { correct: number; total: number; medianRtMs: number | null } | undefined) =>
  c === undefined ? '-' : `${c.correct}/${c.total} · ${ms(c.medianRtMs)}`;

function ColorPart({ data }: { data: ColorPartResult }) {
  const id = `sb-col-${data.part}`;
  return (
    <>
      <Summary
        id={id}
        title={`${COLOR_PART_LABEL[data.part]} (맞힘/회차 · 맞힌 회차 걸린 시간 중앙값)`}
        rows={[
          ...(Object.keys(COLOR_GROUP_LABEL) as (keyof typeof COLOR_GROUP_LABEL)[])
            .filter((g) => data.byGroup[g] !== undefined)
            .map((g): [string, ReactNode] => [COLOR_GROUP_LABEL[g], cellText(data.byGroup[g])]),
          ...(data.bySize
            ? [
                ['크게', cellText(data.bySize.large)] as [string, ReactNode],
                ['작게', cellText(data.bySize.small)] as [string, ReactNode],
              ]
            : []),
          ...Object.entries(data.byPair).map(([pair, levels]): [string, ReactNode] => [
            COLOR_PAIR_LABEL[pair],
            data.part === 'markers'
              ? cellText(levels?.normal)
              : `보통 ${cellText(levels?.normal)} / 어두운 ${cellText(levels?.dark)}`,
          ]),
          ['맞힘', `${data.correctCount} / ${data.trials.length}`],
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id={`${id}-trials`}
        title={`${COLOR_PART_LABEL[data.part]} · 회차`}
        headers={['회차', '쌍', '밝기 · 크기', '바탕 · 다른 영역', '정답', '답', '걸린 시간']}
        rows={data.trials.map((t) => [
          t.index,
          COLOR_PAIR_LABEL[t.pair],
          t.markerPx !== undefined ? `${t.markerPx}px` : t.level === 'normal' ? '보통' : '어두운',
          `${t.fieldHex} · ${t.regionHex}`,
          DIR_LABEL[t.target],
          t.answer === null ? '응답 없음' : `${DIR_LABEL[t.answer]} ${t.correct ? '✓' : '✗'}`,
          ms(t.rtMs),
        ])}
      />
    </>
  );
}

const changeText = (c: { total: number; hitCount: number; missCount: number; medianRtMs: number | null } | undefined) =>
  c === undefined ? '-' : `누름 ${c.hitCount}/${c.total} · 놓침 ${c.missCount} · ${ms(c.medianRtMs)}`;

function ColorChangePart({ data }: { data: ColorChangeResult }) {
  return (
    <>
      <Summary
        id="sb-col-change"
        title={`${COLOR_PART_LABEL.change} (맞게 누른 회차 반응시간 중앙값)`}
        rows={[
          ...(Object.keys(COLOR_GROUP_LABEL) as (keyof typeof COLOR_GROUP_LABEL)[])
            .filter((g) => data.byGroup[g] !== undefined)
            .map((g): [string, ReactNode] => [COLOR_GROUP_LABEL[g], changeText(data.byGroup[g])]),
          ...Object.entries(data.byPair).map(([pair, c]): [string, ReactNode] => [COLOR_PAIR_LABEL[pair], changeText(c)]),
          ['측정 조건', data.protocol],
        ]}
      />
      <PartTrials
        id="sb-col-change-trials"
        title={`${COLOR_PART_LABEL.change} · 회차`}
        headers={['회차', '쌍', '바뀌기 전 → 후', '결과', '반응시간', '대기', '너무 빨리']}
        rows={data.trials.map((t) => [
          t.index,
          COLOR_PAIR_LABEL[t.pair],
          `${t.fromHex} → ${t.toHex}`,
          t.outcome === 'hit' ? '누름' : t.outcome === 'miss' ? '놓침' : '무효',
          ms(t.rtMs),
          ms(t.foreperiodMs),
          t.falseStarts,
        ])}
      />
    </>
  );
}

function ColorView({ data }: { data: ColorResult; runCount: number }) {
  const parts = data.parts;
  const status = (p: (typeof COLOR_PART_ORDER)[number]) => {
    const r = parts[p];
    if (r === undefined) return '-';
    if (r.status === 'completed') return `완료 (시작 ${r.runCount}회)`;
    return r.status === 'skipped' ? '건너뜀' : '배정 안 됨';
  };
  return (
    <>
      <Summary
        id="sb-summary"
        title="부분"
        rows={COLOR_PART_ORDER.map((p) => [COLOR_PART_LABEL[p], status(p)])}
      />
      {COLOR_PART_ORDER.map((p) => {
        const record = parts[p];
        if (record?.status !== 'completed') return null;
        const d = record.data;
        return d.part === 'change' ? <ColorChangePart data={d} key={p} /> : <ColorPart data={d} key={p} />;
      })}
    </>
  );
}

const GNG_OUTCOME_LABEL: Record<string, string> = {
  hit: '누름',
  miss: '놓침',
  correctReject: '참음',
  commission: '잘못 누름',
  early: '너무 빠름 (100ms 안)',
};

function GoNoGoView({ data, runCount }: { data: GoNoGoResult; runCount: number }) {
  const { summary: s } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['잘못 누름 (아군에 누름)', `${s.commissionCount} / ${s.noGoCount} (${pct(s.commissionRate)})`],
          ['놓침 (적을 안 누름)', `${s.missCount} / ${s.goCount} (${pct(s.omissionRate)})`],
          ['적 반응시간 중앙값 · 평균 · 표준편차', `${ms(s.goMedianMs)} · ${ms(s.goMeanMs)} · ${ms(s.goSdMs)}`],
          ['잘못 누른 반응시간 중앙값', ms(s.commissionMedianMs)],
          ['너무 빠름 · 빈 화면에서 누름', `${s.earlyCount}회 · ${s.strayPressCount}회`],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '모양', '결과', '반응시간', '빈 화면', '빈 화면 누름 · 더 누름', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          t.kind === 'go' ? '적' : '아군',
          GNG_OUTCOME_LABEL[t.outcome],
          ms(t.rtMs),
          ms(t.itiMs),
          `${t.pressesBefore} · ${t.extraPresses}`,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

const FE_STATUS_LABEL = { edge: '화면 끝까지 보임', seen: '경계 잡힘', notSeen: '가운데까지 안 보임' } as const;
const FE_KIND_LABEL = { boundary: '경계', repeat: '다시 재기', reaction: '반응시간' } as const;

function FieldExtentView({ data, runCount }: { data: FieldExtentResult; runCount: number }) {
  const { summary: s } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['보이는 화면 면적 (주요 값)', pct(s.visibleAreaRatio)],
          [
            '쪽별 평균 비율 (왼 · 오른 · 위 · 아래)',
            `${pct(s.sideRatios.left)} · ${pct(s.sideRatios.right)} · ${pct(s.sideRatios.upper)} · ${pct(s.sideRatios.lower)}`,
          ],
          ['점 · 속도', `${data.dotPx} px · ${data.speedPxPerS} px/초`],
          ['반응시간 중앙값 (유효 개수) · 보정 거리', `${ms(s.rtMedianMs)} (${s.rtValidCount}/4) · ${px(s.rtCorrectionPx)}`],
          ['화면 끝까지 보임 · 가운데까지 안 보임', `${s.edgeCount}방향 · ${s.notSeenCount}방향`],
          ['다시 잰 값 차이 평균', px(s.repeatMeanAbsDiffPx)],
          ['점이 나오기 전에 누름', `${s.earlyPressCount}회`],
          ['반응 영역 (위쪽 여백)', `${data.environment.arenaWidthPx}×${data.environment.arenaHeightPx} (${data.environment.arenaTopPx})`],
          [
            '창 최대화 · 영역 가운데의 모니터 가운데 대비 어긋남 (근사)',
            `${data.environment.windowFillsScreen ? '예' : '아니오'} · 가로 ${data.environment.arenaCenterOffsetXPx} px, 세로 ${data.environment.arenaCenterOffsetYPx} px`,
          ],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['방향', '상태', '경계 (보정)', '누른 곳', '가장자리', '비율', '좌표 (오른쪽·위 +)', '다시 잰 경계 · 차이']}
        rows={s.meridians.map((m) => [
          `${m.angleDeg}°`,
          FE_STATUS_LABEL[m.status],
          px(m.boundaryPx),
          px(m.rawDistancePx),
          px(m.edgeDistancePx),
          m.boundaryRatio === null ? '-' : `${(m.boundaryRatio * 100).toFixed(1)}%`,
          m.boundaryX === null ? '-' : `${m.boundaryX}, ${m.boundaryY}`,
          m.repeatBoundaryPx === null && m.repeatDiffPx === null ? '-' : `${px(m.repeatBoundaryPx)} · ${px(m.repeatDiffPx)}`,
        ])}
      />
      <TrialsTable
        headers={['회차', '종류', '방향', '대기', '출발', '결과', '걸린 시간', '누른 곳', '전에 누름', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          FE_KIND_LABEL[t.kind],
          `${t.angleDeg}°`,
          ms(t.foreperiodMs),
          px(t.startDistancePx),
          t.outcome === 'seen' ? '보임' : '안 보임',
          ms(t.elapsedMs),
          px(t.pressDistancePx),
          t.pressesBefore,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

const VIG_OUTCOME_LABEL: Record<VigilanceResult['trials'][number]['outcome'], string> = {
  response: '누름',
  early: '너무 빠름 (100ms 안)',
  timeout: '30초 무반응',
};

const speed = (value: number | null) => (value === null ? '-' : `${value.toFixed(3)}/초`);

function VigilanceView({ data, runCount }: { data: VigilanceResult; runCount: number }) {
  const { summary: s } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['길이 · 신호 · 유효 반응', `${ms(s.elapsedMs)} · ${s.stimulusCount}회 · ${s.validCount}회`],
          ['1/RT 평균 (주요 값)', speed(s.meanSpeed)],
          ['가장 느린 10% 1/RT · 가장 빠른 10% RT', `${speed(s.slowest10Speed)} · ${ms(s.fastest10Ms)}`],
          ['반응시간 중앙값 · 평균', `${ms(s.medianMs)} · ${ms(s.meanMs)}`],
          ['끊김 355ms 이상 (500ms 이상) · 그중 30초 무반응', `${s.lapseCount}회 (${s.lapseStandardCount}회) · ${s.timeoutCount}회`],
          ['너무 빠름 · 그중 신호 없이 누름', `${s.falseStartCount}회 · ${s.noStimulusPressCount}회`],
          ['수행 점수', pct(s.performanceScore)],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['분', '신호', '유효 반응', '중앙값', '1/RT 평균', '끊김']}
        rows={s.byMinute.map((m) => [m.minute, m.stimulusCount, m.validCount, ms(m.medianMs), speed(m.meanSpeed), m.lapseCount])}
      />
      <TrialsTable
        headers={['회차', '나온 때', '결과', '반응시간', '빈 화면', '빈 화면 누름', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          ms(t.onsetElapsedMs),
          VIG_OUTCOME_LABEL[t.outcome],
          ms(t.rtMs),
          ms(t.isiMs),
          t.pressesBefore,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

const FLK_OUTCOME_LABEL: Record<FlankerResult['trials'][number]['outcome'], string> = {
  correct: '맞힘',
  error: '반대 방향',
  miss: '놓침 (1.7초)',
  early: '너무 빠름 (100ms 안)',
};
const FLK_DIR = { left: '←', right: '→' } as const;

function FlankerView({ data, runCount }: { data: FlankerResult; runCount: number }) {
  const { summary: s } = data;
  const cond = (c: typeof s.congruent) =>
    `${c.correctCount}/${c.trialCount} 맞힘 (오답률 ${pct(c.errorRate)}) · 중앙값 ${ms(c.medianMs)} · 평균 ${ms(c.meanMs)} · 표준편차 ${ms(c.sdMs)}`;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['방해받은 정도 — 반응시간 (불일치 − 일치, 중앙값 · 평균)', `${ms(s.interferenceMedianMs)} · ${ms(s.interferenceMeanMs)}`],
          ['방해받은 정도 — 오답률 (불일치 − 일치)', pct(s.interferenceErrorRate)],
          ['일치', cond(s.congruent)],
          ['불일치', cond(s.incongruent)],
          ['전체 중앙값 · 오답률', `${ms(s.overallMedianMs)} · ${pct(s.overallErrorRate)}`],
          ['너무 빠름 · 화살표 없을 때 누름 · 다른 키', `${s.earlyCount}회 · ${s.strayPressCount}회 · ${s.otherPressCount}회`],
          ['화살표 크기 · 간격', `${data.arrowWidthPx} px · ${data.arrowGapPx} px`],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '조건', '가운데', '누름', '결과', '반응시간', '+ 시간', '전에 누름 · 다른 키', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          t.congruency === 'congruent' ? '일치' : '불일치',
          FLK_DIR[t.target],
          t.response === null ? '-' : FLK_DIR[t.response],
          FLK_OUTCOME_LABEL[t.outcome],
          ms(t.rtMs),
          ms(t.fixationMs),
          `${t.pressesBefore} · ${t.otherPresses}`,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

/** 칸 번호 0~8 을 사람이 읽는 자리로 (1~9, 왼쪽 위부터) */
const corsiSeq = (seq: number[]) => (seq.length === 0 ? '-' : seq.map((b) => b + 1).join(' '));
const CORSI_END_LABEL = { twoFailures: '한 길이를 둘 다 틀림', maxLength: '최대 길이(9)까지 마침' } as const;

function CorsiView({ data, runCount }: { data: CorsiResult; runCount: number }) {
  const { summary: s } = data;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['기억 폭 (주요 값)', s.span],
          ['맞힌 회차 · 전체 회차', `${s.correctTrialCount} / ${s.trialCount}`],
          ['합산 점수 (기억 폭 × 맞힌 회차)', s.totalScore],
          ['마지막 길이 · 끝난 이유', `${s.lastLength} · ${CORSI_END_LABEL[s.endedBy]}`],
          ['첫 번째 누름까지 중앙값', ms(s.firstPressMedianMs)],
          ['켜지는 동안 누른 횟수', `${s.pressesDuringShowCount}회`],
          ['판 · 블록 · 간격', `3×3 격자 · ${data.blockPx} px · ${data.blockGapPx} px`],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '길이', '길이 안 순번', '켜진 순서 (칸 1~9)', '누른 순서', '결과', '앞에서 맞은 개수', '누른 시각 (누적)', '켜질 때 누름', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          t.length,
          t.trialInLength,
          corsiSeq(t.sequence),
          corsiSeq(t.responses),
          t.correct ? '맞힘' : '틀림',
          t.correctPrefix,
          t.pressTimesMs.map((v) => Math.round(v)).join(' · ') || '-',
          t.pressesDuringShow,
          t.inputs[0] ?? '-',
        ])}
      />
    </>
  );
}

const RSW_OUTCOME_LABEL: Record<RuleSwitchResult['trials'][number]['outcome'], string> = {
  correct: '맞힘',
  error: '반대쪽 (다른 규칙대로)',
  miss: '놓침 (10초)',
  early: '너무 빠름 (100ms 안)',
};
const RSW_BLOCK_LABEL = { practice: '연습', preSwitch: '바꾸기 전', postSwitch: '바꾼 뒤', mixed: '섞기' } as const;
const RSW_DIM_LABEL = { color: '색', shape: '모양' } as const;
const RSW_SIDE = { left: '←', right: '→' } as const;
const RSW_STOP_LABEL = {
  practice: '연습에서 멈춤',
  preSwitch: '바꾸기 전에서 멈춤',
  postSwitch: '바꾼 뒤에서 멈춤',
} as const;

function RuleSwitchView({ data, runCount }: { data: RuleSwitchResult; runCount: number }) {
  const { summary: s } = data;
  const block = (b: RuleBlockSummary | null) =>
    b === null ? '-' : `${b.correctCount}/${b.trialCount} 맞힘 · 중앙값 ${ms(b.medianMs)} · 평균 ${ms(b.meanMs)}`;
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[
          ['끝난 곳', s.stoppedAt === null ? '끝까지 마침' : RSW_STOP_LABEL[s.stoppedAt]],
          ['본측정 맞힌 수 (원문 재료 1)', `${s.correctCount} / 40`],
          ['섞기 드문 기준 정답 중앙값 (원문 재료 2)', ms(s.nonDominantMedianMs)],
          ['전환 비용 (바뀐 회차 − 이어진 회차, 중앙값)', ms(s.mixed?.switchCostMedianMs ?? null)],
          ['연습 묶음 수', `${s.practiceSeries}`],
          ['바꾸기 전 (색)', block(s.preSwitch)],
          ['바꾼 뒤 (모양) · 예전 규칙대로 고름', `${block(s.postSwitch)} · ${s.postSwitchPerseverationCount ?? '-'}회`],
          ['섞기 전체', block(s.mixed?.all ?? null)],
          ['섞기 흔한 기준 (모양)', block(s.mixed?.dominant ?? null)],
          ['섞기 드문 기준 (색)', block(s.mixed?.nonDominant ?? null)],
          ['섞기 바뀐 회차 · 이어진 회차', `${block(s.mixed?.switchTrials ?? null)} / ${block(s.mixed?.repeatTrials ?? null)}`],
          ['놓침 · 너무 빠름 · 그림 전 누름 · 다른 키', `${s.missCount}회 · ${s.earlyCount}회 · ${s.strayPressCount}회 · ${s.otherPressCount}회`],
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '블록', '규칙', '그림', '정답', '누름', '결과', '반응시간', '전환', '전에 누름 · 다른 키', '입력']}
        rows={[...data.practiceTrials, ...data.trials].map((t) => [
          t.index,
          t.block === 'practice' ? `연습 ${t.series}묶음` : RSW_BLOCK_LABEL[t.block],
          RSW_DIM_LABEL[t.dimension],
          t.stimulus,
          RSW_SIDE[t.answer],
          t.response === null ? '-' : RSW_SIDE[t.response],
          RSW_OUTCOME_LABEL[t.outcome],
          ms(t.rtMs),
          t.transition === null ? '-' : t.transition === 'switch' ? '바뀜' : '이어짐',
          `${t.pressesBefore} · ${t.otherPresses}`,
          t.inputKind === null ? '-' : `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

const PRC_DIR = { right: '→', down: '↓', left: '←', up: '↑' } as const;

function PrecisionView({ data, runCount }: { data: PrecisionResult; runCount: number }) {
  const { click, double, drag } = data.parts;
  const base = (b: PrecisionSizeSummary) =>
    `${b.successCount}/${b.trialCount} 성공 · 바로 성공 ${b.firstTryCount} · 중앙값 ${ms(b.medianTimeMs)} · 밖 누름 ${b.misses} · 미끄러짐 ${b.slips}`;
  const rows: [string, ReactNode][] = [];
  if (click.status === 'skipped') rows.push(['1부 작은 표적', '건너뜀']);
  else click.bySize.forEach((b) => rows.push([`1부 작은 표적 ${b.sizePx}px`, base(b)]));
  if (double.status === 'skipped') rows.push(['2부 더블클릭', '건너뜀']);
  else
    double.bySize.forEach((b: PrecisionDoubleSizeSummary) =>
      rows.push([
        `2부 더블클릭 ${b.sizePx}px`,
        `${base(b)} · 느림 ${b.slow} · 움직임 ${b.moved} · 간격 ${ms(b.medianIntervalMs)} · 사이 이동 ${b.medianMovePx ?? '-'}px`,
      ]),
    );
  if (drag.status === 'skipped') rows.push(['3부 끌어 놓기', '건너뜀']);
  else
    drag.bySize.forEach((b: PrecisionDragSizeSummary) =>
      rows.push([
        `3부 끌어 놓기 여유 ${b.sizePx}px`,
        `${base(b)} · 칸 밖 ${b.drops} (도중 ${b.earlyDrops}) · 끌기 ${ms(b.medianDragMs)}`,
      ]),
    );

  const trialRows: ReactNode[][] = [
    ...(click.status === 'completed'
      ? click.trials.map((t) => ['1부', t.index, `${t.sizePx}px · 거리 ${t.distancePx}px`, t.outcome === 'success' ? '성공' : '시간 초과', ms(t.timeMs), t.presses, `${t.misses} · ${t.slips}`, '-'])
      : []),
    ...(double.status === 'completed'
      ? double.trials.map((t) => [
          '2부',
          t.index,
          `${t.sizePx}px · 거리 ${t.distancePx}px`,
          t.outcome === 'success' ? '성공' : '시간 초과',
          ms(t.timeMs),
          t.presses,
          `${t.misses} · ${t.slips}`,
          `느림 ${t.slow} · 움직임 ${t.moved} · 간격 ${ms(t.intervalMs)} · 이동 ${t.movePx ?? '-'}px`,
        ])
      : []),
    ...(drag.status === 'completed'
      ? drag.trials.map((t) => [
          '3부',
          t.index,
          `여유 ${t.tolerancePx}px · ${PRC_DIR[t.direction]} ${t.distancePx}px`,
          t.outcome === 'success' ? '성공' : '시간 초과',
          ms(t.timeMs),
          t.presses,
          `${t.misses} · ${t.slips}`,
          `칸 밖 ${t.drops} (도중 ${t.earlyDrops}) · 끌기 ${ms(t.dragMs)}`,
        ])
      : []),
  ];

  return (
    <>
      <Summary id="sb-summary" title="요약" rows={[...rows, ...envRows(data, runCount)]} />
      <TrialsTable
        headers={['부분', '회차', '조건', '결과', '걸린 시간', '누름', '밖 누름 · 미끄러짐', '부분별']}
        rows={trialRows}
      />
    </>
  );
}

const TRK_SPEED = { slow: '느림', fast: '빠름' } as const;

function TrackingView({ data, runCount }: { data: TrackingResult; runCount: number }) {
  const px = (v: number | null) => (v === null ? '-' : `${v}px`);
  const rows: [string, ReactNode][] = data.runs.map((r) => [
    `${TRK_SPEED[r.speed]} (표적 평균 ${r.targetMeanSpeedPxPerS ?? '-'}px/초)`,
    `평균 오차 ${px(r.meanErrorPx)} · RMS ${px(r.rmsErrorPx)} · 원 안 ${r.onTargetRatio === null ? '-' : `${Math.round(r.onTargetRatio * 1000) / 10}%`} · 지연 ${ms(r.lagMs)} (뺀 오차 ${px(r.laggedMeanErrorPx)}) · 경로 비율 ${r.pathRatio ?? '-'}`,
  ]);
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[[`표적 지름`, `${data.targetSizePx}px`], ...rows, ...envRows(data, runCount)]}
      />
      <TrialsTable
        headers={['속도', '채점 시간', '표본 수', '구간별 평균 오차 (10초씩)']}
        rows={data.runs.map((r) => [
          TRK_SPEED[r.speed],
          ms(r.scoredMs),
          r.sampleCount,
          r.segmentMeanErrorPx.map(px).join(' · '),
        ])}
      />
    </>
  );
}

const SUB_PART = { words: '1부 낱말', sentences: '2부 문장' } as const;
const SUB_VERSION = { plain: '쉬운 판', hard: '어려운 판' } as const;
const SUB_CHOICE = { correct: '맞음', wrong: '틀림', unsure: '모르겠어요' } as const;

function SubtitleView({ data, runCount }: { data: SubtitleResult; runCount: number }) {
  const rows: [string, ReactNode][] = data.summary.map((c) => [
    `${SUB_PART[c.part]} · ${SUB_VERSION[c.version]}`,
    `${c.correct}/${c.count} 맞음 · 틀림 ${c.wrong} · 모르겠어요 ${c.unsure} · 읽은 시간 ${ms(c.medianReadMs)} (글자당 ${ms(c.medianReadMsPerChar)}) · 답한 시간 ${ms(c.medianAnswerMs)}`,
  ]);
  return (
    <>
      <Summary
        id="sb-summary"
        title="요약"
        rows={[['세트 · 묶음 · 문항 판', `${data.itemSet}세트 · ${data.list} · ${data.itemsVersion}`], ...rows, ...envRows(data, runCount)]}
      />
      <TrialsTable
        headers={['회차', '부분', '문항', '판', '글자 수', '읽은 시간', '답한 시간', '답', '고른 자리 · 정답 자리', '입력']}
        rows={data.trials.map((t) => [
          t.index,
          SUB_PART[t.part],
          t.itemId,
          SUB_VERSION[t.version],
          t.charCount,
          ms(t.readMs),
          ms(t.answerMs),
          SUB_CHOICE[t.choice],
          `${t.chosenPosition} · ${t.correctPosition}`,
          `${t.inputKind} (${t.inputDetail})`,
        ])}
      />
    </>
  );
}

function TokenView({ data, runCount }: { data: TokenResult; runCount: number }) {
  const rows: [string, ReactNode][] = data.parts.map((p) => [
    `${p.part}부분`,
    `${p.score}/${p.maxScore}점 (${p.items}문항, 처음에 맞음 ${p.firstTryCorrect}) · 읽은 시간 ${ms(p.medianReadMs)} · 누른 시간 ${ms(p.medianActMs)}`,
  ]);
  return (
    <>
      <Summary
        id="tk-summary"
        title="요약"
        rows={[
          ['합계', `${data.totalScore}/${data.maxScore}점${data.discontinued ? ' · 다섯 문항 잇달아 틀려 그만둠' : ''}`],
          ['지시문 판', data.itemsVersion],
          ...rows,
          ...envRows(data, runCount),
        ]}
      />
      <TrialsTable
        headers={['회차', '부분', '원문 번호', '점수', '시도', '누른 조각', '읽은 시간', '첫 누름', '누른 시간', '취소', '입력']}
        rows={data.trials.flatMap((t) =>
          t.attempts.map((a, i) => [
            i === 0 ? t.index : '',
            i === 0 ? t.part : '',
            i === 0 ? t.itemNo : '',
            i === 0 ? t.score : '',
            `${i + 1}번째 ${a.correct ? '맞음' : '틀림'}`,
            a.selected.join(', ') || '없음',
            ms(a.readMs),
            ms(a.firstSelectMs),
            ms(a.actMs),
            a.cancels,
            a.inputKinds.join(' · '),
          ]),
        )}
      />
    </>
  );
}

const RESULT_VIEWS: { [K in TestId]: (props: { data: TestDataMap[K]; runCount: number }) => ReactNode } = {
  reactionTime: ReactionTimeView,
  choiceReaction: ChoiceReactionView,
  pointing: PointingView,
  keyCombo: KeyComboView,
  tapping: TappingView,
  holdRelease: HoldReleaseView,
  hearing: HearingView,
  visualField: VisualFieldView,
  fieldExtent: FieldExtentView,
  seeing: SeeingView,
  text: TextView,
  color: ColorView,
  goNoGo: GoNoGoView,
  vigilance: VigilanceView,
  flanker: FlankerView,
  corsi: CorsiView,
  ruleSwitch: RuleSwitchView,
  precision: PrecisionView,
  tracking: TrackingView,
  subtitle: SubtitleView,
  token: TokenView,
};

export function CompletedResult({
  testId,
  data,
  runCount,
}: {
  testId: TestId;
  data: TestDataMap[TestId];
  runCount: number;
}) {
  // testId 와 data 는 같은 테스트에서 나온 짝이다 (SandboxRunner 가 보장).
  const View = RESULT_VIEWS[testId] as (props: { data: TestDataMap[TestId]; runCount: number }) => ReactNode;
  return (
    <>
      <View data={data} runCount={runCount} />
      <details className="sandbox-raw">
        <summary>저장될 원본 데이터 (JSON)</summary>
        <pre>{JSON.stringify(data, null, 2)}</pre>
      </details>
    </>
  );
}
