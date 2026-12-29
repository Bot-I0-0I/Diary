import type { BackupEnvelope, EncryptedBlob, VaultMeta } from '../types/diary';

export const PBKDF2_ITERATIONS = 150_000;
export const VERIFIER_SENTINEL = 'PASTELPAGE_VAULT_OK_V1';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API is unavailable in this environment.');
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function generateSalt(length = 16): Uint8Array {
  const salt = new Uint8Array(length);
  getCrypto().getRandomValues(salt);
  return salt;
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const c = getCrypto();
  const keyMaterial = await c.subtle.importKey(
    'raw',
    textEncoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return c.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptString(key: CryptoKey, plaintext: string): Promise<EncryptedBlob> {
  const c = getCrypto();
  const iv = new Uint8Array(12);
  c.getRandomValues(iv);
  const encrypted = await c.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    textEncoder.encode(plaintext)
  );
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptString(key: CryptoKey, blob: EncryptedBlob): Promise<string> {
  const c = getCrypto();
  const iv = base64ToBytes(blob.iv);
  const ciphertext = base64ToBytes(blob.ciphertext);
  const decrypted = await c.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );
  return textDecoder.decode(decrypted);
}

export async function encryptJson<T>(key: CryptoKey, value: T): Promise<EncryptedBlob> {
  return encryptString(key, JSON.stringify(value));
}

export async function decryptJson<T>(key: CryptoKey, blob: EncryptedBlob): Promise<T> {
  const json = await decryptString(key, blob);
  return JSON.parse(json) as T;
}

export async function createVaultMeta(passphrase: string): Promise<{ meta: VaultMeta; key: CryptoKey }> {
  const salt = generateSalt(16);
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);
  const verifier = await encryptString(key, VERIFIER_SENTINEL);
  const now = Date.now();
  return {
    meta: {
      salt: bytesToBase64(salt),
      iterations: PBKDF2_ITERATIONS,
      verifier,
      createdAt: now,
      updatedAt: now,
    },
    key,
  };
}

export async function unlockVaultWithPassphrase(
  passphrase: string,
  meta: VaultMeta
): Promise<CryptoKey | null> {
  try {
    const salt = base64ToBytes(meta.salt);
    const key = await deriveKey(passphrase, salt, meta.iterations);
    const check = await decryptString(key, meta.verifier);
    if (check !== VERIFIER_SENTINEL) return null;
    return key;
  } catch {
    return null;
  }
}

export function isValidBackupEnvelope(raw: unknown): raw is BackupEnvelope {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'PastelPage' || obj.version !== 1) return false;
  if (typeof obj.exportedAt !== 'string') return false;
  const vault = obj.vault as Record<string, unknown> | undefined;
  if (!vault || typeof vault.salt !== 'string' || typeof vault.iterations !== 'number') return false;
  const verifier = vault.verifier as Record<string, unknown> | undefined;
  if (!verifier || typeof verifier.iv !== 'string' || typeof verifier.ciphertext !== 'string') return false;
  const entries = obj.entries as Record<string, unknown> | undefined;
  if (!entries || typeof entries.iv !== 'string' || typeof entries.ciphertext !== 'string') return false;
  return true;
}
