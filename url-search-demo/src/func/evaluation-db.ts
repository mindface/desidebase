import type { EvaluationExport, EvaluationRecord, IntakeSchema, StoredSchema } from './types';

const DATABASE_NAME = 'information-availability-ledger';
const DATABASE_VERSION = 2;
const EVALUATION_STORE = 'evaluations';
const SCHEMA_STORE = 'schemas';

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
