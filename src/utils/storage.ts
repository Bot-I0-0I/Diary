import type { DiarySettings, EncryptedBlob, VaultMeta } from '../types/diary';

const DB_NAME = 'pastelpage_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

export const KEYS = {
  VAULT_META: 'vault_meta',
  ENTRIES_ENC: 'entries_encrypted',
  SETTINGS: 'settings',
  BIO_WRAP_KEY: 'bio_wrap_key',
  BIO_WRAPPED_PASS: 'bio_wrapped_pass',
} as const;

export const DEFAULT_SETTINGS: DiarySettings = {
  autoLockMinutes: 5,
  lockOnTabBlur: false,
  coverTheme: 'sage',
  paperStyle: 'ruled',
  sidebarCollapsed: false,
  ownerName: '',
  biometricEnabled: false,
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

export async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result === undefined ? null : (req.result as T));
    req.onerror = () => reject(req.error);
  });
}

export async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function idbDelete(key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function idbClearAll(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadVaultMeta(): Promise<VaultMeta | null> {
  return idbGet<VaultMeta>(KEYS.VAULT_META);
}

export async function saveVaultMeta(meta: VaultMeta): Promise<void> {
  await idbSet(KEYS.VAULT_META, meta);
}

export async function loadEncryptedEntries(): Promise<EncryptedBlob | null> {
  return idbGet<EncryptedBlob>(KEYS.ENTRIES_ENC);
}

export async function saveEncryptedEntries(blob: EncryptedBlob): Promise<void> {
  await idbSet(KEYS.ENTRIES_ENC, blob);
}

export async function loadSettings(): Promise<DiarySettings> {
  const saved = await idbGet<Partial<DiarySettings> & { coverTheme?: string }>(KEYS.SETTINGS);
  const rawTheme = saved?.coverTheme;
  const migratedTheme: DiarySettings['coverTheme'] =
    rawTheme === 'sage' || rawTheme === 'espresso' || rawTheme === 'navy' || rawTheme === 'oatmeal'
      ? rawTheme
      : rawTheme === 'powder'
      ? 'navy'
      : 'sage';
  return {
    ...DEFAULT_SETTINGS,
    ...(saved || {}),
    coverTheme: migratedTheme,
  };
}

export async function saveSettings(settings: DiarySettings): Promise<void> {
  await idbSet(KEYS.SETTINGS, settings);
}

export async function saveBiometricEnvelope(wrapKey: CryptoKey, wrappedPass: EncryptedBlob): Promise<void> {
  await idbSet(KEYS.BIO_WRAP_KEY, wrapKey);
  await idbSet(KEYS.BIO_WRAPPED_PASS, wrappedPass);
}

export async function loadBiometricEnvelope(): Promise<{ wrapKey: CryptoKey; wrappedPass: EncryptedBlob } | null> {
  const wrapKey = await idbGet<CryptoKey>(KEYS.BIO_WRAP_KEY);
  const wrappedPass = await idbGet<EncryptedBlob>(KEYS.BIO_WRAPPED_PASS);
  if (!wrapKey || !wrappedPass) return null;
  return { wrapKey, wrappedPass };
}

export async function clearBiometricEnvelope(): Promise<void> {
  await idbDelete(KEYS.BIO_WRAP_KEY);
  await idbDelete(KEYS.BIO_WRAPPED_PASS);
}
