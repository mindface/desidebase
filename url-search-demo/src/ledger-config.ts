import type { LedgerGroup, LedgerSectionId } from './types';

export const basicFields: Array<[string, string]> = [
  ['informationId', '情報ID'],
  ['name', '情報名称'],
  ['summary', '情報の概要'],
  ['acquiredAt', '情報取得日'],
  ['occurredAt', '情報の発生時期'],
  ['place', '情報の発生場所'],
  ['provider', '情報の提供者'],
  ['originalSource', '情報の原典'],
  ['path', '情報の伝達経路'],
  ['domain', '情報の対象領域'],
  ['reviewer', '情報の確認者'],
  ['history', '情報の更新履歴']
];

export const ledgerGroups: LedgerGroup[] = [
  {
    id: 'conditions',
    title: '前提条件の確認',
    note: '情報が成立するために必要な条件を記録します。',
    fields: [
      ['subject', '対象'],
      ['time', '時間'],
      ['location', '場所'],
      ['actor', '主体'],
      ['environment', '環境'],
      ['resources', '資源'],
      ['constraints', '制約'],
      ['applicationConditions', '適用条件'],
      ['exclusionConditions', '除外条件'],
      ['unconfirmedConditions', '未確認条件']
    ],
    checks: ['自分で確認した', '原典で確認した', '説明者から確認した', '類似事例から推定した', '論理的に導出した', '未確認']
  },
  {
    id: 'current',
    title: '現状の情報',
    note: '確認できた事実と、説明・推測・予測を分けます。',
    fields: [
      ['currentDescription', '現状の説明'],
      ['confirmedFacts', '確認された事実'],
      ['statedFacts', '説明されている事実'],
      ['underVerification', '検証中の情報'],
      ['estimates', '推定されている情報'],
      ['hypotheses', '仮説'],
      ['forecast', '予測'],
      ['unknowns', '不明な情報'],
      ['referenceTime', '情報の基準日時'],
      ['updatePotential', '情報の更新可能性']
    ],
    checks: ['実際に確認した', '証拠資料を確認した', '第三者による確認がある', '検証結果が公開されている', '再現結果がある', '現状との整合性を確認した']
  },
  {
    id: 'scene',
    title: '発生場所・主体・場面・目的・効果',
    note: '期待した効果と、実際に確認された結果を分けます。',
    fields: [
      ['where', 'どこで'],
      ['who', '誰が'],
      ['scene', 'どの場面で'],
      ['when', 'いつ'],
      ['target', '何を対象に'],
      ['purpose', '何を目的に'],
      ['used', '何を使用して'],
      ['expectedEffect', 'どのような効果を期待したか'],
      ['actualEffect', '実際に確認された効果'],
      ['secondaryEffect', '副次的な効果'],
      ['loss', '発生した損失'],
      ['successConditions', '効果が成立した条件'],
      ['failureConditions', '効果が成立しなかった条件']
    ],
    checks: ['目的と実際の結果を区別した', '期待効果と確認済み効果を区別した', '副次的な効果を確認した', '損失・副作用を確認した', '効果の測定方法を確認した']
  },
  {
    id: 'causal',
    title: '別の情報との因果関係',
    note: '同時発生だけを因果関係として扱いません。',
    fields: [
      ['causeInfo', '原因となる情報'],
      ['event', '対象となる事象'],
      ['resultInfo', '結果となる情報'],
      ['relatedInfo', '関連する別の情報'],
      ['affectingConditions', '影響を与える条件'],
      ['affectedConditions', '影響を受ける条件'],
      ['causalExplanation', '因果関係の説明'],
      ['causalEvidence', '因果関係を示す証拠'],
      ['timeline', '時系列上の関係'],
      ['otherCauses', '他の原因の可能性'],
      ['correlationDistinction', '相関関係との区別'],
      ['causalUnknowns', '因果関係の未確認部分']
    ],
    checks: ['時系列を確認した', '原因と結果を区別した', '他の原因を検討した', '介在する条件を確認した', '比較対象を確認した', '実験・統計・観察などの根拠がある', '因果関係は未確認']
  },
  {
    id: 'fitness',
    title: '選択対象との適合性',
    note: '情報自体が正しくても、今回の選択対象へ適合するとは限りません。',
    fields: [
      ['selectionTarget', '選択対象'],
      ['selectionPurpose', '選択目的'],
      ['neededEffect', '必要な効果'],
      ['infoApplicationConditions', '情報の適用条件'],
      ['commonConditions', '対象との共通条件'],
      ['differentConditions', '対象との相違条件'],
      ['neededInformation', '必要な追加情報'],
      ['applicationExpectedEffect', '適用による期待効果'],
      ['anticipatedLoss', '想定される損失'],
      ['alternatives', '代替手段'],
      ['fitness', '最終的な適合性']
    ],
    checks: []
  }
];

export const evidenceLevels: Array<[string, string]> = [
  ['L1', '自分が確認した経験'],
  ['L2', '自分が確認した類似経験'],
  ['L3', '学術情報'],
  ['L4', '商業情報'],
  ['L5', '規格情報'],
  ['L6', '論理的理解']
];

export const evidenceFields: Array<[string, string]> = [
  ['source', '根拠の出典'],
  ['content', '確認した内容'],
  ['confirmedRange', '確認できた範囲'],
  ['unconfirmedRange', '確認できなかった範囲'],
  ['conditions', '適用条件'],
  ['exceptions', '反証・例外']
];

export const providerFields: Array<[string, string]> = [
  ['organization', '特定の専門機関'],
  ['standardBody', '規格を提供する組織'],
  ['individual', '個人'],
  ['society', '社会'],
  ['independent', '第三者による独立確認']
];

export const verificationFields: Array<[string, string]> = [
  ['actor', '検証主体'],
  ['date', '検証日時'],
  ['subject', '検証対象'],
  ['method', '検証方法'],
  ['conditions', '検証条件'],
  ['result', '検証結果'],
  ['reproduction', '再現条件'],
  ['count', '再現回数・対象'],
  ['unknowns', '未確認事項']
];

export const finalChecks = [
  '情報の発生元を確認した',
  '情報の伝達経路を確認した',
  '説明主体を確認した',
  '前提条件を確認した',
  '現状の情報を確認した',
  '目的と実際の結果を区別した',
  '発生場所・主体・場面を確認した',
  '因果関係を確認した',
  '根拠レベルを確認した',
  '検証状態を確認した',
  '理論の理解可能性を確認した',
  '適用範囲と例外を確認した',
  '選択対象との適合性を確認した',
  '未確認情報を記録した'
];

export const detailLevels: Array<[string, string]> = [
  ['D0', '未分類'],
  ['D1', '属性あり'],
  ['D2', '測定条件あり'],
  ['D3', '検証・再現条件あり']
];

export const comparabilityLevels = ['比較不可', '参考比較', '条件付き比較', '直接比較可能'];
export const changeTypes = ['初回観測', '数値変更', '条件変更', '定義変更', '対象変更', '訂正', 'その他'];
export const impactKinds = ['直接影響', '間接影響', '判定への影響', '影響なし', '未確認'];
export const impactStatuses = ['未確認', '確認中', '確認済み', '再計算が必要', '再検証が必要', '保留', '対応不要'];
export const pendingImpactStatuses = ['未確認', '確認中', '再計算が必要', '再検証が必要', '保留'];

export const alwaysVisible: LedgerSectionId[] = ['intake', 'basic', 'conditions', 'current', 'fitness', 'final'];
