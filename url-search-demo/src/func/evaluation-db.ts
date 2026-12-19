import type {
  EvaluationExport,
  EvaluationRecord,
  InformationJudgmentRecord,
  InformationJudgmentSnapshot,
  IntakeSchema,
  PersonalJudgmentStandard,
  StoredPersonalJudgmentStandards,
  StoredSchema
} from '../types';
import { normalizePersonalJudgmentStandard } from './personal-judgment-standard';

const DATABASE_NAME = 'information-availability-ledger';
const DATABASE_VERSION = 4;
const EVALUATION_STORE = 'evaluations';
const SCHEMA_STORE = 'schemas';
const JUDGMENT_STORE = 'information-judgments';
const PERSONAL_STANDARDS_STORE = 'personal-standards';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(EVALUATION_STORE)) {
        database.createObjectStore(EVALUATION_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(SCHEMA_STORE)) {
        database.createObjectStore(SCHEMA_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(JUDGMENT_STORE)) {
        database.createObjectStore(JUDGMENT_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(PERSONAL_STANDARDS_STORE)) {
        database.createObjectStore(PERSONAL_STANDARDS_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB を開けませんでした。'));
  });
}

async function run<T>(storeName: string, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const request = action(transaction.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB 操作に失敗しました。'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error('トランザクションに失敗しました。'));
  });
}

export const evaluationDb = {
  list: () => run<EvaluationRecord[]>(EVALUATION_STORE, 'readonly', (store) => store.getAll()),
  save: (record: EvaluationRecord) => run(EVALUATION_STORE, 'readwrite', (store) => store.put(record)),
  remove: (id: string) => run(EVALUATION_STORE, 'readwrite', (store) => store.delete(id)),
  getIntakeSchema: () => run<StoredSchema | undefined>(SCHEMA_STORE, 'readonly', (store) => store.get('intake-schema')),
  saveIntakeSchema: async (schema: IntakeSchema, source: StoredSchema['source'], filename?: string) => {
    const stored: StoredSchema = {
      id: 'intake-schema',
      schema,
      updatedAt: new Date().toISOString(),
      source,
      filename
    };
    await run(SCHEMA_STORE, 'readwrite', (store) => store.put(stored));
    return stored;
  },
  clearIntakeSchema: () => run(SCHEMA_STORE, 'readwrite', (store) => store.delete('intake-schema'))
};

function judgmentSnapshot(record: InformationJudgmentRecord): InformationJudgmentSnapshot {
  return {
    recordedAt: record.updatedAt,
    informationId: record.informationId,
    title: record.title,
    information: record.information,
    source: record.source,
    informationSources: structuredClone(record.informationSources ?? []),
    appliedStandards: structuredClone(record.appliedStandards ?? []),
    detailLevel: record.detailLevel,
    userSelections: structuredClone(record.userSelections),
    situation: structuredClone(record.situation),
    publicInformationReview: structuredClone(record.publicInformationReview),
    checkedPrompts: structuredClone(record.checkedPrompts),
    uncheckedItems: record.uncheckedItems,
    reason: record.reason
  };
}

export const informationJudgmentDb = {
  list: () => run<InformationJudgmentRecord[]>(JUDGMENT_STORE, 'readonly', (store) => store.getAll()),
  save: async (record: InformationJudgmentRecord): Promise<InformationJudgmentRecord> => {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(JUDGMENT_STORE, 'readwrite');
      const store = transaction.objectStore(JUDGMENT_STORE);
      const request = store.get(record.id);
      let savedRecord: InformationJudgmentRecord | undefined;

      request.onsuccess = () => {
        const existing = request.result as InformationJudgmentRecord | undefined;
        savedRecord = {
          ...record,
          history: existing
            ? [...(existing.history ?? []), judgmentSnapshot(existing)]
            : record.history
        };
        store.put(savedRecord);
      };
      request.onerror = () => transaction.abort();
      transaction.oncomplete = () => {
        database.close();
        if (savedRecord) resolve(savedRecord);
        else reject(new Error('情報判断記録を保存できませんでした。'));
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error ?? new Error('情報判断記録を保存できませんでした。'));
      };
      transaction.onabort = () => {
        database.close();
        reject(transaction.error ?? request.error ?? new Error('情報判断記録の保存が中断されました。'));
      };
    });
  },
  remove: (id: string) => run(JUDGMENT_STORE, 'readwrite', (store) => store.delete(id)),
  getPersonalStandards: async () => {
    const stored = await run<StoredPersonalJudgmentStandards | undefined>(
      PERSONAL_STANDARDS_STORE,
      'readonly',
      (store) => store.get('personal-judgment-standards')
    );
    return stored
      ? { ...stored, standards: stored.standards.map(normalizePersonalJudgmentStandard) }
      : undefined;
  },
  savePersonalStandards: async (standards: PersonalJudgmentStandard[]) => {
    const stored: StoredPersonalJudgmentStandards = {
      id: 'personal-judgment-standards',
      updatedAt: new Date().toISOString(),
      standards: standards.map(normalizePersonalJudgmentStandard)
    };
    await run(PERSONAL_STANDARDS_STORE, 'readwrite', (store) => store.put(stored));
    return stored;
  }
};

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function evaluationExport(records: EvaluationRecord[], intakeSchema?: IntakeSchema): EvaluationExport {
  return {
    kind: 'evaluation-export',
    schema_version: '1.0.0',
    exportedAt: new Date().toISOString(),
    intakeSchema,
    records
  };
}
