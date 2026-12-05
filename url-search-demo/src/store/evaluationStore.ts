import { create } from "zustand";

type EvaluationState = {
  currentRecordId: string | null;
  selectedSubjectId: string | null;
  isEditing: boolean;
  isSaving: boolean;

  setCurrentRecordId: (id: string | null) => void;
  setSelectedSubjectId: (id: string | null) => void;
  setEditing: (value: boolean) => void;
  setSaving: (value: boolean) => void;
};

export const useEvaluationStore =
  create<EvaluationState>((set) => ({
    currentRecordId: null,
    selectedSubjectId: null,
    isEditing: false,
    isSaving: false,

    setCurrentRecordId: (id) =>
      set({ currentRecordId: id }),

    setSelectedSubjectId: (id) =>
      set({ selectedSubjectId: id }),

    setEditing: (value) =>
      set({ isEditing: value }),

    setSaving: (value) =>
      set({ isSaving: value }),
  }));