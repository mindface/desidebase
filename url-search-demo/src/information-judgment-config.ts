import type { JudgmentCategoryId, SituationStatus } from './types';

export interface JudgmentOption {
  id: string;
  label: string;
}

export interface JudgmentPrompt {
  id: string;
  label: string;
  minDetail: number;
}

export interface JudgmentCategory {
  id: JudgmentCategoryId;
  title: string;
  description: string;
  options: JudgmentOption[];
  prompts: JudgmentPrompt[];
}

export const judgmentCategories: JudgmentCategory[] = [
  {
    id: 'P',
    title: '提示主体',
    description: '誰が情報を提示したのかを記録します。主体の属性だけで正確性を確定しません。',
    options: [
      { id: 'P01', label: '組織・協会・団体' },
      { id: 'P02', label: '企業・メーカー・事業者' },
      { id: 'P03', label: '公的機関' },
      { id: 'P04', label: '専門家・研究者' },
      { id: 'P05', label: '個人・第三者' },
      { id: 'P06', label: '自分自身で確認・測定・記録' },
      { id: 'P07', label: '提示主体が不明' },
      { id: 'P08', label: '複数の主体' }
    ],
    prompts: [
      { id: 'P_sender', label: '発信者を特定できる', minDetail: 2 },
      { id: 'P_affiliation', label: '所属・専門分野を確認できる', minDetail: 2 },
      { id: 'P_origin', label: '情報の公開元を確認できる', minDetail: 2 },
      { id: 'P_original', label: '元の情報源まで遡れる', minDetail: 3 },
      { id: 'P_interest', label: '発信者の利害関係を確認した', minDetail: 3 },
      { id: 'P_purpose', label: '広告・販売・宣伝などの目的を確認した', minDetail: 3 },
      { id: 'P_date', label: '公開日・更新日を確認できる', minDetail: 2 }
    ]
  },
  {
    id: 'J',
    title: '自分の判断起因',
    description: '自分が何を根拠に判断したかを記録し、判断の正確性とは分けて扱います。',
    options: [
      { id: 'J01', label: '自分が直接経験・観察した内容' },
      { id: 'J02', label: '自分に近しい人の経験' },
      { id: 'J03', label: '過去の経験を現在の対象に適用' },
      { id: 'J04', label: '通常の判断基準を適用したが、今回は根拠未確認' },
      { id: 'J05', label: '他者から聞き、実物・記録・実態を確認できる' },
      { id: 'J06', label: '他者から聞いた情報のみ' },
      { id: 'J07', label: '自分で資料・データ・エビデンスを確認' },
      { id: 'J08', label: '複数の情報や経験を組み合わせた' },
      { id: 'J09', label: '直感・印象・推測' },
      { id: 'J10', label: '判断の起因を特定できない' }
    ],
    prompts: [
      { id: 'J_observed', label: '実際に対象を観察した', minDetail: 2 },
      { id: 'J_measured', label: '自分で操作・測定した', minDetail: 2 },
      { id: 'J_record', label: '記録を残した', minDetail: 2 },
      { id: 'J_compare', label: '他の条件と比較した', minDetail: 3 },
      { id: 'J_reproduce', label: '同じ結果を再現できた', minDetail: 4 },
      { id: 'J_difference', label: '過去の経験と今回の対象との差を確認した', minDetail: 3 },
      { id: 'J_hearsay', label: '他者の説明をそのまま受け入れていないか確認した', minDetail: 3 }
    ]
  },
  {
    id: 'E',
    title: '情報構成根拠',
    description: '情報自体が何によって構成・裏付けられているかを記録します。',
    options: [
      { id: 'E01', label: '数値化された情報・統計・指数' },
      { id: 'E02', label: '社会・経済・制度などの定量情報' },
      { id: 'E03', label: '物理的に観測・測定できる情報' },
      { id: 'E04', label: '実験・研究・調査によって得られた情報' },
      { id: 'E05', label: '治験・品質試験・市場検証などの検証プロセス' },
      { id: 'E06', label: '数理モデル・理論・シミュレーション' },
      { id: 'E07', label: '経験・事例・観察結果' },
      { id: 'E08', label: '意見・解釈・予測・主張' },
      { id: 'E09', label: '根拠を特定できない' },
      { id: 'E10', label: '複数の根拠の組み合わせ' }
    ],
    prompts: [
      { id: 'E_data', label: '元データが存在する', minDetail: 2 },
      { id: 'E_method', label: '測定方法が公開されている', minDetail: 3 },
      { id: 'E_sample', label: '調査対象・サンプル数が明確', minDetail: 3 },
      { id: 'E_control', label: '比較対象が明確', minDetail: 3 },
      { id: 'E_claim', label: '検証結果と主張内容が対応している', minDetail: 3 },
      { id: 'E_recheck', label: '第三者が再検証できる', minDetail: 4 },
      { id: 'E_replication', label: '他の研究・調査でも同様の結果がある', minDetail: 4 },
      { id: 'E_estimate', label: '推定値と実測値が区別されている', minDetail: 3 },
      { id: 'E_qualitative', label: '定量化できない要素が含まれるか確認した', minDetail: 3 }
    ]
  },
  {
    id: 'T',
    title: '時間・適用条件',
    description: '検証済みであることと、現在の対象に適用できることを分けて記録します。',
    options: [
      { id: 'T01', label: '現在の対象・条件に対応している' },
      { id: 'T02', label: '過去の情報で、現在も有効か未確認' },
      { id: 'T03', label: '特定の条件・環境でのみ成立する' },
      { id: 'T04', label: '検証対象と自分が判断する対象が異なる' },
      { id: 'T05', label: '長期的な検証が不足している' },
      { id: 'T06', label: '新しい反証・異なる検証結果が存在する' },
      { id: 'T07', label: '情報の有効期間を判断できない' },
      { id: 'T08', label: '適用条件を特定できない' }
    ],
    prompts: [
      { id: 'T_date', label: '公開日・更新日を確認した', minDetail: 2 },
      { id: 'T_period', label: '検証された期間を確認した', minDetail: 3 },
      { id: 'T_region', label: '対象となった地域・環境を確認した', minDetail: 3 },
      { id: 'T_population', label: '対象者・対象物の条件を確認した', minDetail: 3 },
      { id: 'T_current', label: '現在の状況との差を確認した', minDetail: 3 },
      { id: 'T_exceptions', label: '適用できない条件を確認した', minDetail: 4 },
      { id: 'T_change', label: '情報が変更される可能性を確認した', minDetail: 4 }
    ]
  },
  {
    id: 'R',
    title: '確認・認識状況',
    description: '情報の実態とユーザーの認識の差を記録します。未確認を推定で補完しません。',
    options: [
      { id: 'R01', label: '確認済み：対象の内容を実際に確認' },
      { id: 'R02', label: '一部確認済み：一部の条件・根拠だけ確認' },
      { id: 'R03', label: '概略認識：大まかな意味や概要を認識' },
      { id: 'R04', label: '推定：他の情報や経験から推定' },
      { id: 'R05', label: '未確認：対象の内容を確認していない' },
      { id: 'R06', label: '不明：確認状況を特定できない' }
    ],
    prompts: [
      { id: 'R_original', label: '原資料を確認した', minDetail: 2 },
      { id: 'R_data', label: '元の数値・データを確認した', minDetail: 3 },
      { id: 'R_match', label: '説明と元資料が一致するか確認した', minDetail: 3 },
      { id: 'R_meaning', label: '情報の意味を理解している', minDetail: 2 },
      { id: 'R_conditions', label: '適用条件を理解している', minDetail: 3 },
      { id: 'R_unknowns', label: '未確認の内容を認識している', minDetail: 2 },
      { id: 'R_reason', label: '確認できない理由を把握している', minDetail: 3 }
    ]
  }
];

export const situationStatuses: Array<{ value: SituationStatus; label: string }> = [
  { value: 'confirmed', label: 'confirmed：確認できた' },
  { value: 'partially_confirmed', label: 'partially_confirmed：一部確認できた' },
  { value: 'inferred', label: 'inferred：情報から推定した' },
  { value: 'unconfirmed', label: 'unconfirmed：未確認' },
  { value: 'unknown', label: 'unknown：不明' }
];

export const detailLevels = [
  { value: 1, label: '概略確認：大まかな分類を選択' },
  { value: 2, label: '分類確認：主体・起因・根拠を具体化' },
  { value: 3, label: '条件確認：利害関係・適用条件・検証方法を確認' },
  { value: 4, label: '検証確認：原資料・再現性・反証まで確認' }
];
