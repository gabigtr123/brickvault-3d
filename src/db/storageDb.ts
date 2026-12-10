import type {
  AppSettings,
  LoosePartRecord,
  OwnedSetRecord,
  SavedMOC,
} from '../types/lego';
import { partKey } from '../data/legoCatalog';

const DB_NAME = 'BrickVault3D_DB';
const DB_VERSION = 1;

const STORES = {
  ownedSets: 'ownedSets',
  looseParts: 'looseParts',
  mocs: 'mocs',
  settings: 'settings',
} as const;

export interface DatabaseSnapshot {
  ownedSets: OwnedSetRecord[];
  looseParts: LoosePartRecord[];
  mocs: SavedMOC[];
  settings: AppSettings;
}

const DEFAULT_SETTINGS: AppSettings = {
  rebrickableApiKey: '',
  defaultBaseplateSize: 16,
  apiBaseUrl: '',
};

const STARTER_OWNED_SETS: OwnedSetRecord[] = [
  {
    code: '10281',
    addedAt: new Date().toISOString(),
    quantity: 1,
  },
];

const STARTER_LOOSE_PARTS: LoosePartRecord[] = [
  { key: partKey('3001', 4), partId: '3001', colorId: 4, quantity: 14 },
  { key: partKey('3001', 1), partId: '3001', colorId: 1, quantity: 10 },
  { key: partKey('3001', 14), partId: '3001', colorId: 14, quantity: 10 },
  { key: partKey('3001', 15), partId: '3001', colorId: 15, quantity: 12 },
  { key: partKey('3003', 4), partId: '3003', colorId: 4, quantity: 12 },
  { key: partKey('3003', 71), partId: '3003', colorId: 71, quantity: 16 },
  { key: partKey('3004', 0), partId: '3004', colorId: 0, quantity: 12 },
  { key: partKey('3004', 15), partId: '3004', colorId: 15, quantity: 12 },
  { key: partKey('3005', 14), partId: '3005', colorId: 14, quantity: 15 },
  { key: partKey('3020', 2), partId: '3020', colorId: 2, quantity: 10 },
  { key: partKey('3039', 4), partId: '3039', colorId: 4, quantity: 8 },
  { key: partKey('3068', 71), partId: '3068', colorId: 71, quantity: 10 },
  { key: partKey('3062', 41), partId: '3062', colorId: 41, quantity: 8 },
];

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.ownedSets)) {
        db.createObjectStore(STORES.ownedSets, { keyPath: 'code' });
      }
      if (!db.objectStoreNames.contains(STORES.looseParts)) {
        db.createObjectStore(STORES.looseParts, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.mocs)) {
        db.createObjectStore(STORES.mocs, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

function putItem<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteItem(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearStore(db: IDBDatabase, storeName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadDatabase(): Promise<DatabaseSnapshot> {
  const db = await openDB();
  let ownedSets = await getAll<OwnedSetRecord>(db, STORES.ownedSets);
  let looseParts = await getAll<LoosePartRecord>(db, STORES.looseParts);
  const mocs = await getAll<SavedMOC>(db, STORES.mocs);
  const settingsRows = await getAll<AppSettings & { id: string }>(db, STORES.settings);

  const initializedFlag = localStorage.getItem('brickvault_seeded_v1');
  if (!initializedFlag && ownedSets.length === 0 && looseParts.length === 0) {
    for (const s of STARTER_OWNED_SETS) {
      await putItem(db, STORES.ownedSets, s);
    }
    for (const p of STARTER_LOOSE_PARTS) {
      await putItem(db, STORES.looseParts, p);
    }
    localStorage.setItem('brickvault_seeded_v1', '1');
    ownedSets = STARTER_OWNED_SETS;
    looseParts = STARTER_LOOSE_PARTS;
  }

  const settings: AppSettings = settingsRows[0]
    ? {
        rebrickableApiKey: settingsRows[0].rebrickableApiKey ?? '',
        defaultBaseplateSize: settingsRows[0].defaultBaseplateSize ?? 16,
        apiBaseUrl: settingsRows[0].apiBaseUrl ?? '',
      }
    : DEFAULT_SETTINGS;

  return { ownedSets, looseParts, mocs, settings };
}

export async function saveOwnedSet(record: OwnedSetRecord): Promise<void> {
  const db = await openDB();
  await putItem(db, STORES.ownedSets, record);
}

export async function removeOwnedSet(code: string): Promise<void> {
  const db = await openDB();
  await deleteItem(db, STORES.ownedSets, code);
}

export async function saveLoosePart(record: LoosePartRecord): Promise<void> {
  const db = await openDB();
  if (record.quantity <= 0) {
    await deleteItem(db, STORES.looseParts, record.key);
  } else {
    await putItem(db, STORES.looseParts, record);
  }
}

export async function saveMOC(moc: SavedMOC): Promise<void> {
  const db = await openDB();
  await putItem(db, STORES.mocs, moc);
}

export async function removeMOC(id: string): Promise<void> {
  const db = await openDB();
  await deleteItem(db, STORES.mocs, id);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDB();
  await putItem(db, STORES.settings, { id: 'app', ...settings });
}

export async function importDatabaseSnapshot(snapshot: DatabaseSnapshot): Promise<void> {
  const db = await openDB();
  await clearStore(db, STORES.ownedSets);
  await clearStore(db, STORES.looseParts);
  await clearStore(db, STORES.mocs);

  for (const s of snapshot.ownedSets ?? []) {
    await putItem(db, STORES.ownedSets, s);
  }
  for (const p of snapshot.looseParts ?? []) {
    await putItem(db, STORES.looseParts, p);
  }
  for (const m of snapshot.mocs ?? []) {
    await putItem(db, STORES.mocs, m);
  }
  if (snapshot.settings) {
    await putItem(db, STORES.settings, { id: 'app', ...snapshot.settings });
  }
  localStorage.setItem('brickvault_seeded_v1', '1');
}

export async function resetToStarterData(): Promise<DatabaseSnapshot> {
  localStorage.removeItem('brickvault_seeded_v1');
  const db = await openDB();
  await clearStore(db, STORES.ownedSets);
  await clearStore(db, STORES.looseParts);
  await clearStore(db, STORES.mocs);
  return loadDatabase();
}
