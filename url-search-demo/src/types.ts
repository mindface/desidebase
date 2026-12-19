export interface ScaleOption {
  value: string;
  label: string;
  score: number;
}

export interface IntakeQuestion {
  id: string;
  label: string;
  help?: string;
  options: ScaleOption[];
}

export interface SubjectType {
  id: string;
  label: string;
  description?: string;
  packs: string[];
  promptQuestions?: string[];
}

export interface IntakeSchema {
  schema_version: string;
  kind: 'intake-schema';
  title: string;
  deepScoreThreshold?: number;
  questions: IntakeQuestion[];
  subjectTypes: SubjectType[];
}

export interface StoredSchema {
  id: 'intake-schema';
  schema: IntakeSchema;
  updatedAt: string;
  source: 'bundled' | 'upload';
  filename?: string;
}

export interface AdditionalQuestion {
  id: string;
  question: string;
  answer: string;
  reason: string;
}

export interface IntakeState {
  answers: Record<string, string>;
  additionalQuestions: AdditionalQuestion[];
}

export interface IntakeHistoryEntry {
  id: string;
  recordedAt: string;
  answers: Record<string, string>;
  deepScore: number;
  isDeepCase: boolean;
  note: string;
}

export interface Subject {
  id: string;
  type: string;
  label: string;
  notes: string;
  archived: boolean;
}

export interface EvidenceEntry {
  selected?: boolean;
  source?: string;
  content?: string;
  confirmedRange?: string;
  unconfirmedRange?: string;
  conditions?: string;
  exceptions?: string;
  [key: string]: string | boolean | undefined;
}

export interface Snapshot {
  id: string;
  observedAt: string;
  sourceVersion: string;
  changeType: string;
  metricName: string;
  value: string;
  unit: string;
  definition: string;
  measurementMethod: string;
  verificationStatus: string;
  target: string;
  period: string;
  location: string;
  conditions: string;
  [key: string]: string;
}

export interface Comparison {
  id: string;
  fromSnapshotId: string;
  toSnapshotId: string;
  comparability: string;
  differences: string;
  usableMetrics: string;
  excludedMetrics: string;
  reason: string;
  [key: string]: string;
}

export interface CognitiveRecord {
  id: string;
  recordedAt: string;
  visibleDetailLevel: string;
  understandingLevel: string;
  selectionStrictness: string;
  known: string;
  unknown: string;
  nextAction: string;
}

export interface Impact {
  id: string;
  targetName: string;
  targetType: string;
  impact: string;
  status: string;
  reason: string;
  checkedAt: string;
}

export interface ChangeRecord {
  id: string;
  changedAt: string;
  changedItem: string;
  changeType: string;
  before: string;
  after: string;
  source: string;
  assessmentStatus: string;
  impacts: Impact[];
}

export interface EvolutionState {
  detailLevel: string;
  comparability: string;
  variability: string;
  selectionStrictness: string;
  snapshots: Snapshot[];
  comparisons: Comparison[];
  cognitiveHistory: CognitiveRecord[];
  changes: ChangeRecord[];
}

export interface VerificationState {
  status: string;
  actor?: string;
  date?: string;
  subject?: string;
  method?: string;
  conditions?: string;
  result?: string;
  reproduction?: string;
  count?: string;
  unknowns?: string;
  [key: string]: string | undefined;
}

export interface UnderstandingState {
  level: string;
  notes: string;
}

export interface FinalState {
  factLevel: string;
  verificationState: string;
  understandingLevel: string;
  usageLevel: string;
  scope: string;
  additionalVerification: string;
  decision: string;
  reason: string;
  next: string;
  [key: string]: string;
}

export interface EvaluationRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  answeredSchemaVersion: string;
  intake: IntakeState;
  intakeHistory: IntakeHistoryEntry[];
  subjects: Subject[];
  fields: Record<string, string>;
  checks: Record<string, boolean>;
  evidence: Record<string, EvidenceEntry>;
  verification: VerificationState;
  understanding: UnderstandingState;
  final: FinalState;
  evolution: EvolutionState;
}

export interface EvaluationExport {
  kind: 'evaluation-export';
  schema_version: string;
  exportedAt: string;
  intakeSchema?: IntakeSchema;
  records: EvaluationRecord[];
}

export type LedgerSectionId =
  | 'intake'
  | 'basic'
  | 'conditions'
  | 'current'
  | 'scene'
  | 'causal'
  | 'fitness'
  | 'evidence'
  | 'provider'
  | 'verification'
  | 'understanding'
  | 'evolution'
  | 'final';

export interface LedgerGroup {
  id: LedgerSectionId;
  title: string;
  note: string;
  fields: Array<[string, string]>;
  checks: string[];
}

export interface Source {
  source_id: string;
  name: string;
  stage?: string;
  tier?: string;
  url?: string | null;
  verify_by?: string;
}

export interface Catalog {
  schema_version?: string;
  sources: Source[];
}

export type JudgmentCategoryId = 'P' | 'J' | 'E' | 'T' | 'R';

export type SituationStatus =
  | 'confirmed'
  | 'partially_confirmed'
  | 'inferred'
  | 'unconfirmed'
  | 'unknown';

export interface JudgmentSituation {
  selectedOptions: string[];
  status: SituationStatus;
  evidenceSource: string;
  notes: string;
  referenceStandards: PersonalJudgmentStandard[];
}

export interface PersonalJudgmentStandard {
  id: string;
  title: string;
  criterion: string;
  userSelections: Record<JudgmentCategoryId, string[]>;
  updatedAt: string;
  categoryId?: JudgmentCategoryId;
  selectedOptionIds?: string[];
}

export interface JudgmentInformationSource {
  id: string;
  url: string;
  title: string;
  publisher: string;
  author: string;
  publishedAt: string;
  notes: string;
  categoryIds: JudgmentCategoryId[];
  retrievedAt?: string;
}

export type PublicReviewStatus =
  | 'unchecked'
  | 'confirmed'
  | 'partially_confirmed'
  | 'unconfirmed'
  | 'not_applicable';

export interface PublicReviewCheck {
  status: PublicReviewStatus;
  note: string;
  checkedAt: string;
}

export interface PublicReviewReference {
  id: string;
  url: string;
  title: string;
  note: string;
}

export interface PublicPicoDescription {
  patient: string;
  intervention: string;
  comparison: string;
  outcome: string;
}

export interface PublicPicoReview {
  study: PublicPicoDescription;
  personal: PublicPicoDescription;
  applicability: 'unknown' | 'matched' | 'partially_matched' | 'not_matched';
  note: string;
}

export interface PublicCategoryReview {
  selectedProcesses: string[];
  checks: Record<string, PublicReviewCheck>;
  references: PublicReviewReference[];
  pico?: PublicPicoReview;
}

export type PublicInformationReview = Record<JudgmentCategoryId, PublicCategoryReview>;

export interface InformationJudgmentSnapshot {
  recordedAt: string;
  informationId: string;
  title: string;
  information: string;
  source: string;
  informationSources: JudgmentInformationSource[];
  appliedStandards: PersonalJudgmentStandard[];
  detailLevel: number;
  userSelections: Record<JudgmentCategoryId, string[]>;
  situation: Record<JudgmentCategoryId, JudgmentSituation>;
  publicInformationReview: PublicInformationReview;
  checkedPrompts: Record<string, boolean>;
  uncheckedItems: string;
  reason: string;
}

export interface InformationJudgmentRecord extends InformationJudgmentSnapshot {
  id: string;
  createdAt: string;
  updatedAt: string;
  history: InformationJudgmentSnapshot[];
}

export interface StoredPersonalJudgmentStandards {
  id: 'personal-judgment-standards';
  updatedAt: string;
  standards: PersonalJudgmentStandard[];
}
