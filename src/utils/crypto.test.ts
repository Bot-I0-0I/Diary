import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVaultMeta,
  decryptJson,
  encryptJson,
  isValidBackupEnvelope,
  unlockVaultWithPassphrase,
} from './crypto';

test('encryptJson and decryptJson round-trip successfully', async () => {
  const { key, meta } = await createVaultMeta('soft-linen-42');
  const payload = { title: 'Morning Tea', tags: ['calm', 'tea'], count: 3 };
  const blob = await encryptJson(key, payload);
  assert.notEqual(blob.ciphertext, JSON.stringify(payload));
  const decrypted = await decryptJson<typeof payload>(key, blob);
  assert.deepEqual(decrypted, payload);

  const unlockedKey = await unlockVaultWithPassphrase('soft-linen-42', meta);
  assert.ok(unlockedKey !== null);
  const wrongKey = await unlockVaultWithPassphrase('wrong-pin', meta);
  assert.equal(wrongKey, null);
});

test('two encryptions of same plaintext yield unique IVs and ciphertexts', async () => {
  const { key } = await createVaultMeta('1234');
  const a = await encryptJson(key, { text: 'hello' });
  const b = await encryptJson(key, { text: 'hello' });
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ciphertext, b.ciphertext);
});

test('isValidBackupEnvelope validates shape accurately', async () => {
  const { key, meta } = await createVaultMeta('9988');
  const entries = await encryptJson(key, []);
  const valid = {
    app: 'PastelPage',
    version: 1,
    exportedAt: new Date().toISOString(),
    vault: meta,
    entries,
    settings: { autoLockMinutes: 5, lockOnTabBlur: true, coverTheme: 'sage', ownerName: 'A', biometricEnabled: false },
  };
  assert.equal(isValidBackupEnvelope(valid), true);
  assert.equal(isValidBackupEnvelope({ app: 'Other', version: 1 }), false);
  assert.equal(isValidBackupEnvelope(null), false);
});
