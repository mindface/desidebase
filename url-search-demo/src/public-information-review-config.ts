import type { JudgmentCategoryId } from './types';

export type PublicReviewProcessId = 'ejim-10' | 'ejim-advanced' | 'caa-claims' | 'caa-internet';

export interface PublicReviewItemDefinition {
  id: string;
  label: string;
}

export interface PublicReviewCategoryDefinition {
  description: string;
  items: PublicReviewItemDefinition[];
}

export interface PublicReviewProcessDefinition {
  id: PublicReviewProcessId;
  title: string;
  description: string;
  references: Array<{ title: string; url: string }>;
  categories: Partial<Record<JudgmentCategoryId, PublicReviewCategoryDefinition>>;
}

const ejimBasic = 'https://www.ejim.mhlw.go.jp/public/hint/';
const ejimAdvanced = 'https://www.ejim.mhlw.go.jp/public/hint2/c01.html';
const consumerAffairsQa = 'https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/representation/';
const consumerAffairsInternet = 'https://www.caa.go.jp/policies/policy/representation/fair_labeling/representation_regulation/internet';

export const publicReviewStatuses = [
  { value: 'confirmed', label: '確認できた' },
  { value: 'partially_confirmed', label: '一部確認できた' },
  { value: 'unconfirmed', label: '未確認' },
  { value: 'not_applicable', label: '該当しない' }
] as const;

export const publicReviewProcesses: PublicReviewProcessDefinition[] = [
  {
    id: 'ejim-10',
    title: '厚生労働省 eJIM · 情報を見極めるための10か条',
    description: '根拠、偏り、数字、分母、原因、因果関係、比較、ネット情報、出どころ、両面を確認します。',
    references: [{ title: 'eJIM「情報の見極め方」', url: ejimBasic }],
    categories: {
      P: {
        description: '情報の出どころをたどります。',
        items: [{ id: 'source-origin', label: '情報の出どころ・元の発信者を確認した' }]
      },
      J: {
        description: '情報の偏りや一方向の説明に注意します。',
        items: [
          { id: 'bias', label: '情報のかたよりや発信者の利害を確認した' },
          { id: 'multiple-causes', label: '出来事に複数の原因があり得るか検討した' },
          { id: 'both-sides', label: '物事の良い面・悪い面の両方を確認した' }
        ]
      },
      E: {
        description: '根拠の種類、数値、因果、比較を確認します。',
        items: [
          { id: 'evidence', label: '主張を支える具体的な根拠を確認した' },
          { id: 'number-tricks', label: '数字の示し方・単位・割合に誤解がないか確認した' },
          { id: 'denominator', label: '数字の分母・対象人数・発生頻度を確認した' },
          { id: 'causes', label: 'ほかに考えられる原因を確認した' },
          { id: 'causality', label: '相関と因果関係を区別した' },
          { id: 'comparison', label: '比較対象と比較条件を確認した' }
        ]
      },
      R: {
        description: 'ネット情報をうのみにせず、元の情報源を確認します。',
        items: [
          { id: 'online-source', label: 'ネット上の情報だけで判断せず、元情報を確認した' },
          { id: 'trace-origin', label: '情報の出どころを確認した' }
        ]
      }
    }
  },
  {
    id: 'ejim-advanced',
    title: '厚生労働省 eJIM · もう一歩進んだ見極め方（PICO）',
    description: '情報のスクリーニング、偏り、研究条件、PICO、自分への適用可能性を段階的に確認します。',
    references: [{ title: 'eJIM「もう一歩進んだ情報の見極め方」', url: ejimAdvanced }],
    categories: {
      J: {
        description: '研究の偏り、利益相反、反証や複数研究を確認します。',
        items: [
          { id: 'drawbacks', label: 'メリットだけでなくデメリットも確認した' },
          { id: 'conflict', label: '研究実施者の利益相反を確認した' },
          { id: 'counterevidence', label: '結果を覆す新しい研究・反証を確認した' },
          { id: 'replication', label: '複数の研究や診療ガイドラインで支持されているか確認した' }
        ]
      },
      E: {
        description: '研究の有無・対象・設計とPICOの要素を確認します。',
        items: [
          { id: 'reason-explanation', label: 'その情報が有用とされる理由の説明があるか確認した' },
          { id: 'specific-study', label: '具体的な研究に基づく説明か確認した' },
          { id: 'human-study', label: '研究対象が人か確認した' },
          { id: 'pico-study', label: '研究のPICO（対象・介入・比較・結果）が明確か確認した' }
        ]
      },
      T: {
        description: '研究対象と自分の状況・条件の違いを見ます。',
        items: [
          { id: 'pico-person', label: '研究対象（P）は自分と似ているか確認した' },
          { id: 'pico-intervention', label: '介入（I）は自分が実行・入手できるか確認した' },
          { id: 'pico-comparison', label: '比較（C）となる他の選択肢があるか確認した' },
          { id: 'pico-outcome', label: '結果（O）は自分にとって重要か確認した' },
          { id: 'pico-fit', label: '研究のPICOと自分のPICOの一致・不一致を記録した' }
        ]
      },
      R: {
        description: '情報を活用する前に、研究の根拠と自分への適用可能性を整理します。',
        items: [
          { id: 'screening-reason', label: '情報を活用できる理由・できない理由を確認した' },
          { id: 'pico-understood', label: 'PICOの各要素を原資料で確認した' }
        ]
      }
    }
  },
  {
    id: 'caa-claims',
    title: '消費者庁 · 表示の客観的根拠',
    description: '試験・調査などの根拠が表示内容に対応しているか、体験談やサンプルの偏りも含めて確認します。',
    references: [{ title: '消費者庁「表示に関するQ&A」', url: consumerAffairsQa }],
    categories: {
      P: {
        description: '表示を行う事業者・主体を確認します。',
        items: [{ id: 'display-operator', label: '表示主体・広告主・関係事業者を確認した' }]
      },
      J: {
        description: '専門家の見解や体験談の収集方法・偏りを確認します。',
        items: [
          { id: 'expert-opinion', label: '専門家の見解の根拠・対象範囲を確認した' },
          { id: 'testimonials', label: '体験談の集め方・サンプル数・偏りを確認した' }
        ]
      },
      E: {
        description: '客観的根拠と表示内容の対応を確認します。',
        items: [
          { id: 'objective-evidence', label: '試験・調査・学術文献など客観的根拠を確認した' },
          { id: 'claim-match', label: '根拠が表示内容・主張の範囲に対応しているか確認した' },
          { id: 'test-method', label: '試験・調査の方法、対象、条件を確認した' }
        ]
      },
      T: {
        description: '根拠が対象の商品・サービス・表示条件に適用できるか確認します。',
        items: [{ id: 'evidence-scope', label: '根拠の対象・条件と表示対象が一致するか確認した' }]
      },
      R: {
        description: '表示と根拠資料の原文を照合します。',
        items: [{ id: 'source-checked', label: '引用された文献・試験・調査の原資料を確認した' }]
      }
    }
  },
  {
    id: 'caa-internet',
    title: '消費者庁 · インターネット上の広告表示',
    description: '更新可能なウェブ表示、重要な条件、表示と実態の差、比較条件を確認します。',
    references: [{ title: '消費者庁「インターネット上の広告表示」', url: consumerAffairsInternet }],
    categories: {
      P: {
        description: 'ウェブ上の表示主体や広告であることを確認します。',
        items: [{ id: 'ad-identity', label: '広告・販売主体と情報提供者を確認した' }]
      },
      J: {
        description: '表示の見せ方による誤認や、重要条件の見落としを確認します。',
        items: [{ id: 'screen-presentation', label: '画面上の表示位置・スクロール先も含め全体を確認した' }]
      },
      E: {
        description: '広告の比較表現と、表示内容を裏付ける根拠を確認します。',
        items: [
          { id: 'comparison-conditions', label: '比較対象・比較条件が同一か確認した' },
          { id: 'actual-difference', label: '表示内容と商品・サービスの実態との差を確認した' }
        ]
      },
      T: {
        description: '変更されるウェブ表示の更新時点と重要条件を確認します。',
        items: [
          { id: 'web-updated', label: 'ページの公開日・更新日を確認した' },
          { id: 'important-terms', label: '取引条件・制約など重要な条件を確認した' }
        ]
      },
      R: {
        description: '広告表示だけでなく、契約条件や実際の内容を照合します。',
        items: [{ id: 'ad-reality', label: '広告の表示と実際の提供内容を照合した' }]
      }
    }
  }
];
