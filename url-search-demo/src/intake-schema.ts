import bundled from '../../tooljson/intake-schema.json';
import type { IntakeQuestion, IntakeSchema, ScaleOption, SubjectType } from './types';

const DEFAULT_SUBJECT_TYPES: SubjectType[] = [
  { id: 'general', label: '一般・未分類', packs: ['core'] },
  { id: 'person-org', label: '人・組織', packs: ['core', 'scene'] },
  { id: 'metric', label: '数値・指標', packs: ['core', 'metric'] },
  { id: 'causal', label: '因果・効果', packs: ['core', 'scene', 'causal'] },
  { id: 'rule', label: '制度・規則', packs: ['core', 'conditions'] }
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseOption(value: unknown, index: number): ScaleOption {
  const option = asRecord(value);
  if (!option) throw new Error(`${index + 1}件目の選択肢がオブジェクトではありません。`);
  const optionValue = String(option.value ?? '').trim();
  const label = String(option.label ?? '').trim();
  const score = Number(option.score);
  if (!optionValue || !label) throw new Error(`${index + 1}件目の選択肢に value と label が必要です。`);
  if (!Number.isFinite(score)) throw new Error(`${index + 1}件目の選択肢の score が数値ではありません。`);
  return { value: optionValue, label, score };
}

function parseQuestion(value: unknown, index: number): IntakeQuestion {
  const question = asRecord(value);
  if (!question) throw new Error(`${index + 1}件目の質問がオブジェクトではありません。`);
  const id = String(question.id ?? '').trim();
  const label = String(question.label ?? '').trim();
  if (!id || !label) throw new Error(`${index + 1}件目の質問に id と label が必要です。`);
  if (!Array.isArray(question.options) || question.options.length < 2) {
    throw new Error(`質問「${id}」には2件以上の選択肢が必要です。`);
  }
  const options = question.options.map(parseOption);
  const values = new Set(options.map((option) => option.value));
  if (values.size !== options.length) throw new Error(`質問「${id}」の選択肢 value が重複しています。`);
  const help = String(question.help ?? '').trim();
  return { id, label, help: help || undefined, options };
}

function parseSubjectType(value: unknown, index: number): SubjectType {
  const type = asRecord(value);
  if (!type) throw new Error(`${index + 1}件目の対象タイプがオブジェクトではありません。`);
  const id = String(type.id ?? '').trim();
  const label = String(type.label ?? '').trim();
  if (!id || !label) throw new Error(`${index + 1}件目の対象タイプに id と label が必要です。`);
  const packs = Array.isArray(type.packs) ? type.packs.map((pack) => String(pack)) : ['core'];
  const promptQuestions = Array.isArray(type.promptQuestions)
    ? type.promptQuestions.map((item) => String(item)).filter(Boolean)
    : [];
  return {
    id,
    label,
    description: String(type.description ?? '').trim() || undefined,
    packs: packs.length ? packs : ['core'],
    promptQuestions
  };
}

export function parseIntakeSchema(raw: unknown): IntakeSchema {
  const data = asRecord(raw);
  if (!data) throw new Error('JSON のルートがオブジェクトではありません。');
  if (data.kind !== undefined && data.kind !== 'intake-schema') {
    throw new Error('kind は intake-schema である必要があります。');
  }
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error('questions 配列が必要です。');
  }
  if (data.questions.length > 12) throw new Error('質問は12件までです。');
  const questions = data.questions.map(parseQuestion);
  const ids = new Set(questions.map((question) => question.id));
  if (ids.size !== questions.length) throw new Error('質問 id が重複しています。');
  const subjectTypes = Array.isArray(data.subjectTypes) && data.subjectTypes.length
    ? data.subjectTypes.map(parseSubjectType)
    : DEFAULT_SUBJECT_TYPES;
  const threshold = data.deepScoreThreshold === undefined ? undefined : Number(data.deepScoreThreshold);
  if (threshold !== undefined && !Number.isFinite(threshold)) {
    throw new Error('deepScoreThreshold は数値である必要があります。');
  }
  return {
    schema_version: String(data.schema_version ?? '1.0.0'),
    kind: 'intake-schema',
    title: String(data.title ?? '最初の状態確認').trim() || '最初の状態確認',
    deepScoreThreshold: threshold,
    questions,
    subjectTypes
  };
}

export const defaultIntakeSchema = parseIntakeSchema(bundled);

export function maxIntakeScore(schema: IntakeSchema): number {
  return schema.questions.reduce((sum, question) => {
    const scores = question.options.map((option) => option.score);
    return sum + (scores.length ? Math.max(...scores) : 0);
  }, 0);
}

export function deepScoreThreshold(schema: IntakeSchema): number {
  if (schema.deepScoreThreshold !== undefined) return schema.deepScoreThreshold;
  return Math.ceil(maxIntakeScore(schema) * 0.4);
}

export function optionScore(question: IntakeQuestion, value: string): number {
  return question.options.find((option) => option.value === value)?.score ?? 0;
}

export function optionLabel(question: IntakeQuestion, value: string): string {
  return question.options.find((option) => option.value === value)?.label ?? value;
}

export function computeDeepScore(schema: IntakeSchema, answers: Record<string, string>): number {
  return schema.questions.reduce((sum, question) => sum + optionScore(question, answers[question.id] ?? ''), 0);
}

export function isIntakeComplete(schema: IntakeSchema, answers: Record<string, string>): boolean {
  return schema.questions.every((question) => Boolean(answers[question.id]));
}

export function answersSignature(answers: Record<string, string>): string {
  return JSON.stringify(Object.keys(answers).sort().map((key) => [key, answers[key]]));
}
