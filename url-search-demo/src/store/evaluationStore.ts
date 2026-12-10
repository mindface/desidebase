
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

// export const useEvaluationStore =
//   create<EvaluationState>((set) => ({
//     currentRecordId: null,
//     selectedSubjectId: null,
//     isEditing: false,
//     isSaving: false,

//     setCurrentRecordId: (id: string | null) =>
//       set({ currentRecordId: id }),

//     setSelectedSubjectId: (id: string) =>
//       set({ selectedSubjectId: id }),

//     setEditing: (value: boolean) =>
//       set({ isEditing: value }),

//     setSaving: (value: boolean) =>
//       set({ isSaving: value }),
//   }));