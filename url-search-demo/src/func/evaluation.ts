import { computeDeepScore, deepScoreThreshold, isIntakeComplete } from '../intake-schema';
import { alwaysVisible, evidenceLevels, ledgerGroups, pendingImpactStatuses, providerFields } from '../ledger-config';
import type {
  ChangeRecord,
  CognitiveRecord,
  Comparison,
  EvaluationRecord,
  Impact,
  IntakeHistoryEntry,
  IntakeSchema,
  LedgerSectionId,
  Snapshot,
  Subject
} from '../types';

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function migrateAnswers(intake: Record<string, unknown>): Record<string, string> {
  const nested = asRecord(intake.answers);
  const answers: Record<string, string> = {};
  for (const [key, value] of Object.entries(nested)) {
    if (typeof value === 'string') answers[key] = value;
  }
  for (const key of ['purpose', 'impact', 'urgency', 'certainty', 'complexity']) {
    if (answers[key] === undefined && typeof intake[key] === 'string') answers[key] = intake[key] as string;
  }
  return answers;
}

export function blankRecord(schema: IntakeSchema): EvaluationRecord {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: '',
    answeredSchemaVersion: schema.schema_version,
    intake: { answers: {}, additionalQuestions: [] },
    intakeHistory: [],
    subjects: [],
    fields: {},
    checks: {},
    evidence: {},
    verification: { status: 'V0' },
    understanding: { level: 'T1', notes: '' },
    final: {
      factLevel: '',
      verificationState: 'V0',
      understandingLevel: 'T1',
      usageLevel: 'U0',
      scope: '',
      additionalVerification: '',
      decision: '保留',
      reason: '',
      next: ''
    },
    evolution: {
      detailLevel: 'D0',
      comparability: '比較不可',
      variability: '変化なし',
      selectionStrictness: '仮説利用',
      snapshots: [],
      comparisons: [],
      cognitiveHistory: [],
      changes: []
    }
  };
}

export function normalizeRecord(record: Partial<EvaluationRecord> | Record<string, unknown>, schema: IntakeSchema): EvaluationRecord {
  const base = blankRecord(schema);
  const raw = record as Record<string, unknown>;
  const intakeRaw = asRecord(raw.intake);
  const evolutionRaw = asRecord(raw.evolution);
  const additionalQuestions = Array.isArray(intakeRaw.additionalQuestions)
    ? intakeRaw.additionalQuestions
        .map((item) => {
          const row = asRecord(item);
          return {
            id: String(row.id || crypto.randomUUID()),
            question: String(row.question ?? ''),
            answer: String(row.answer ?? ''),
            reason: String(row.reason ?? '')
          };
        })
    : [];
  const intakeHistory = Array.isArray(raw.intakeHistory)
    ? raw.intakeHistory.map((item) => {
        const row = asRecord(item);
        return {
          id: String(row.id || crypto.randomUUID()),
          recordedAt: String(row.recordedAt ?? ''),
          answers: Object.fromEntries(
            Object.entries(asRecord(row.answers)).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
          ),
          deepScore: Number(row.deepScore) || 0,
          isDeepCase: Boolean(row.isDeepCase),
          note: String(row.note ?? '')
        } satisfies IntakeHistoryEntry;
      })
    : [];
  const subjects = Array.isArray(raw.subjects)
    ? raw.subjects.map((item) => {
        const row = asRecord(item);
        return {
          id: String(row.id || crypto.randomUUID()),
          type: String(row.type ?? 'general'),
          label: String(row.label ?? ''),
          notes: String(row.notes ?? ''),
          archived: Boolean(row.archived)
        } satisfies Subject;
      })
    : [];
  const snapshots = Array.isArray(evolutionRaw.snapshots) ? (evolutionRaw.snapshots as Snapshot[]) : [];
  const comparisons = Array.isArray(evolutionRaw.comparisons) ? (evolutionRaw.comparisons as Comparison[]) : [];
  const cognitiveHistory = Array.isArray(evolutionRaw.cognitiveHistory)
    ? (evolutionRaw.cognitiveHistory as CognitiveRecord[])
    : [];
  const changes = (Array.isArray(evolutionRaw.changes) ? evolutionRaw.changes : []).map((item) => {
    const change = asRecord(item);
    return {
      ...(change as unknown as ChangeRecord),
      id: String(change.id || crypto.randomUUID()),
      impacts: Array.isArray(change.impacts) ? (change.impacts as Impact[]) : []
    };
  });
  return {
    ...base,
    ...(raw as Partial<EvaluationRecord>),
    id: String(raw.id || base.id),
    createdAt: String(raw.createdAt || base.createdAt),
    updatedAt: String(raw.updatedAt ?? ''),
    answeredSchemaVersion: String(raw.answeredSchemaVersion || schema.schema_version),
    intake: {
      answers: migrateAnswers(intakeRaw),
      additionalQuestions
    },
    intakeHistory,
    subjects,
    fields: (raw.fields as Record<string, string>) ?? {},
    checks: (raw.checks as Record<string, boolean>) ?? {},
    evidence: (raw.evidence as EvaluationRecord['evidence']) ?? {},
    verification: { ...base.verification, ...(raw.verification as EvaluationRecord['verification']) },
    understanding: { ...base.understanding, ...(raw.understanding as EvaluationRecord['understanding']) },
    final: { ...base.final, ...(raw.final as EvaluationRecord['final']) },
    evolution: {
      ...base.evolution,
      ...(evolutionRaw as Partial<EvaluationRecord['evolution']>),
      snapshots,
      comparisons,
      cognitiveHistory,
      changes
    }
  };
}

export function intakeStatus(schema: IntakeSchema, answers: Record<string, string>): {
  complete: boolean;
  deepScore: number;
  isDeepCase: boolean;
  threshold: number;
} {
  const complete = isIntakeComplete(schema, answers);
  const deepScore = computeDeepScore(schema, answers);
  const threshold = deepScoreThreshold(schema);
  return { complete, deepScore, threshold, isDeepCase: complete && deepScore >= threshold };
}

export function activePacks(record: EvaluationRecord, schema: IntakeSchema): Set<string> {
  const packs = new Set<string>(['core']);
  for (const subject of record.subjects) {
    if (subject.archived) continue;
    const type = schema.subjectTypes.find((item) => item.id === subject.type);
    for (const pack of type?.packs ?? ['core']) packs.add(pack);
  }
  return packs;
}

export function visibleSections(record: EvaluationRecord, schema: IntakeSchema): Set<LedgerSectionId> {
  const { complete, isDeepCase } = intakeStatus(schema, record.intake.answers);
  const packs = activePacks(record, schema);
  const visible = new Set<LedgerSectionId>(alwaysVisible);
  const purpose = record.intake.answers.purpose ?? '';
  const purposeScore = schema.questions.find((question) => question.id === 'purpose')?.options.find((option) => option.value === purpose)?.score ?? 0;
  const hasEvolutionData =
    record.evolution.snapshots.length > 0 ||
    record.evolution.comparisons.length > 0 ||
    record.evolution.changes.length > 0 ||
    record.evolution.cognitiveHistory.length > 0;

  if (!complete) return visible;

  if (isDeepCase || purposeScore >= 2) {
    visible.add('evidence');
    visible.add('provider');
    visible.add('verification');
    visible.add('understanding');
  }
  if (isDeepCase || packs.has('scene')) visible.add('scene');
  if (isDeepCase || packs.has('causal')) visible.add('causal');
  if (isDeepCase || packs.has('metric') || hasEvolutionData) visible.add('evolution');
  return visible;
}

export function groupHasAnswers(record: EvaluationRecord, group: (typeof ledgerGroups)[number]): boolean {
  const hasField = group.fields.some(([key]) => Boolean(record.fields[key]));
  const hasCheck = group.checks.some((item) => record.checks[item]);
  return hasField || hasCheck;
}

export function evidenceHasAnswers(record: EvaluationRecord): boolean {
  return evidenceLevels.some(([code]) => {
    const entry = record.evidence[code];
    if (!entry) return false;
    return Boolean(entry.selected || entry.source || entry.content);
  });
}

export function providerHasAnswers(record: EvaluationRecord): boolean {
  return providerFields.some(([key]) => Boolean(record.fields[`provider_${key}`]));
}

export function pendingImpacts(record: EvaluationRecord): Impact[] {
  return record.evolution.changes
    .flatMap((change) => change.impacts ?? [])
    .filter((impact) => impact.targetName && pendingImpactStatuses.includes(impact.status));
}

export function maybeRecordIntakeHistory(record: EvaluationRecord, schema: IntakeSchema, note = ''): EvaluationRecord {
  const { complete, deepScore, isDeepCase } = intakeStatus(schema, record.intake.answers);
  if (!complete) return record;
  const last = record.intakeHistory.at(-1);
  const current = JSON.stringify(record.intake.answers);
  if (last && JSON.stringify(last.answers) === current) return record;
  const entry: IntakeHistoryEntry = {
    id: crypto.randomUUID(),
    recordedAt: new Date().toISOString(),
    answers: { ...record.intake.answers },
    deepScore,
    isDeepCase,
    note
  };
  return { ...record, intakeHistory: [...record.intakeHistory, entry] };
}

export function addSubject(record: EvaluationRecord, schema: IntakeSchema, typeId: string, label: string, notes: string): EvaluationRecord {
  const type = schema.subjectTypes.find((item) => item.id === typeId) ?? schema.subjectTypes[0];
  const subject: Subject = {
    id: crypto.randomUUID(),
    type: type.id,
    label: label.trim() || type.label,
    notes,
    archived: false
  };
  const extra = (type.promptQuestions ?? [])
    .filter((question) => !record.intake.additionalQuestions.some((item) => item.question === question))
    .map((question) => ({
      id: crypto.randomUUID(),
      question,
      answer: '',
      reason: `対象「${subject.label}」（${type.label}）の追加に伴い表示`
    }));
  return {
    ...record,
    subjects: [...record.subjects, subject],
    intake: {
      ...record.intake,
      additionalQuestions: [...record.intake.additionalQuestions, ...extra]
    }
  };
}

export function newSnapshot(): Snapshot {
  return {
    id: crypto.randomUUID(),
    observedAt: new Date().toISOString().slice(0, 16),
    sourceVersion: '',
    changeType: '初回観測',
    metricName: '',
    value: '',
    unit: '',
    definition: '',
    measurementMethod: '',
    verificationStatus: 'V0',
    target: '',
    period: '',
    location: '',
    conditions: ''
  };
}

export function newComparison(): Comparison {
  return {
    id: crypto.randomUUID(),
    fromSnapshotId: '',
    toSnapshotId: '',
    comparability: '比較不可',
    differences: '',
    usableMetrics: '',
    excludedMetrics: '',
    reason: ''
  };
}

export function newCognitiveRecord(): CognitiveRecord {
  return {
    id: crypto.randomUUID(),
    recordedAt: new Date().toISOString().slice(0, 16),
    visibleDetailLevel: 'D0',
    understandingLevel: 'T1',
    selectionStrictness: '仮説利用',
    known: '',
    unknown: '',
    nextAction: ''
  };
}

export function newChange(): ChangeRecord {
  return {
    id: crypto.randomUUID(),
    changedAt: new Date().toISOString().slice(0, 16),
    changedItem: '',
    changeType: '数値変更',
    before: '',
    after: '',
    source: '',
    assessmentStatus: '未確認',
    impacts: []
  };
}

export function newImpact(): Impact {
  return {
    id: crypto.randomUUID(),
    targetName: '',
    targetType: '指標',
    impact: '未確認',
    status: '未確認',
    reason: '',
    checkedAt: ''
  };
}
