import { judgmentCategories } from '../information-judgment-config';
import type { JudgmentCategoryId, PersonalJudgmentStandard } from '../types';

const categoryIds: JudgmentCategoryId[] = ['P', 'J', 'E', 'T', 'R'];

export function emptyJudgmentSelections(): Record<JudgmentCategoryId, string[]> {
  return { P: [], J: [], E: [], T: [], R: [] };
}

export function normalizePersonalJudgmentStandard(
  standard: PersonalJudgmentStandard
): PersonalJudgmentStandard {
  const userSelections = emptyJudgmentSelections();

  if (standard.userSelections && typeof standard.userSelections === 'object') {
    for (const categoryId of categoryIds) {
      const selectedOptions = standard.userSelections[categoryId];
      userSelections[categoryId] = Array.isArray(selectedOptions)
        ? [...new Set(selectedOptions)]
        : [];
    }
  } else {
    for (const optionId of standard.selectedOptionIds ?? []) {
      const category = judgmentCategories.find((item) =>
        item.options.some((option) => option.id === optionId)
      );
      const categoryId = category?.id ?? standard.categoryId;
      if (categoryId) userSelections[categoryId].push(optionId);
    }
  }

  return {
    id: standard.id,
    title: standard.title,
    criterion: standard.criterion,
    userSelections,
    updatedAt: standard.updatedAt,
    categoryId: standard.categoryId
  };
}
