import type { ComponentType } from 'react';
import type { TestId } from '../../types/tests';
import type { TestScreenProps } from './common';
import { ChoiceReactionTest } from './ChoiceReactionTest';
import { HearingTest } from './HearingTest';
import { HoldReleaseTest } from './HoldReleaseTest';
import { KeyComboTest } from './KeyComboTest';
import { PointingTest } from './PointingTest';
import { PrecisionTest } from './PrecisionTest';
import { TrackingTest } from './TrackingTest';
import { SubtitleTest } from './SubtitleTest';
import { TokenTest } from './TokenTest';
import { TappingTest } from './TappingTest';
import { ReactionTimeTest } from './ReactionTimeTest';
import { ColorTest } from './ColorTest';
import { GoNoGoTest } from './GoNoGoTest';
import { FieldExtentTest } from './FieldExtentTest';
import { VigilanceTest } from './VigilanceTest';
import { FlankerTest } from './FlankerTest';
import { CorsiTest } from './CorsiTest';
import { RuleSwitchTest } from './RuleSwitchTest';
import { SeeingTest } from './SeeingTest';
import { TextTest } from './TextTest';
import { VisualFieldTest } from './VisualFieldTest';

/**
 * 테스트 id → 화면. 새 테스트를 만들면 여기에 연결한다 (types/tests.ts 상단 참고).
 * 타입이 TestDataMap 의 모든 키를 요구하므로 빠뜨리면 컴파일 오류가 난다.
 *
 * 본 흐름(TestsScreen)과 개발용 단독 화면(src/sandbox)이 같은 목록을 쓴다.
 */
export const TEST_COMPONENTS: { [K in TestId]: ComponentType<TestScreenProps<K>> } = {
  reactionTime: ReactionTimeTest,
  choiceReaction: ChoiceReactionTest,
  pointing: PointingTest,
  keyCombo: KeyComboTest,
  tapping: TappingTest,
  holdRelease: HoldReleaseTest,
  hearing: HearingTest,
  visualField: VisualFieldTest,
  fieldExtent: FieldExtentTest,
  seeing: SeeingTest,
  text: TextTest,
  color: ColorTest,
  goNoGo: GoNoGoTest,
  vigilance: VigilanceTest,
  flanker: FlankerTest,
  corsi: CorsiTest,
  ruleSwitch: RuleSwitchTest,
  precision: PrecisionTest,
  tracking: TrackingTest,
  subtitle: SubtitleTest,
  token: TokenTest,
};
