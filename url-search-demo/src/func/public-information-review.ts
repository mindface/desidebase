import type {
  JudgmentCategoryId,
  PublicCategoryReview,
  PublicInformationReview
} from '../types';

const categoryIds: JudgmentCategoryId[] = ['P', 'J', 'E', 'T', 'R'];

function blankCategoryReview(): PublicCategoryReview {
  return { selectedProcesses: [], checks: {}, references: [] };
}

export function blankPublicInformationReview(): PublicInformationReview {
  return { P: blankCategoryReview(), J: blankCategoryReview(), E: blankCategoryReview(), T: blankCategoryReview(), R: blankCategoryReview() };
}

export function normalizePublicInformationReview(
  review?: Partial<PublicInformationReview> | null
): PublicInformationReview {
  const empty = blankPublicInformationReview();
  return Object.fromEntries(categoryIds.map((categoryId) => {
    const categoryReview = review?.[categoryId];
    return [categoryId, {
      ...empty[categoryId],
      ...categoryReview,
      selectedProcesses: [...(categoryReview?.selectedProcesses ?? [])],
      checks: { ...(categoryReview?.checks ?? {}) },
      references: (categoryReview?.references ?? []).map((reference) => ({ ...reference })),
      ...(categoryReview?.pico ? {
        pico: {
          ...categoryReview.pico,
          study: { ...categoryReview.pico.study },
          personal: { ...categoryReview.pico.personal }
        }
      } : {})
    }];
  })) as PublicInformationReview;
}
