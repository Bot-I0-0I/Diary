import { base64ToBytes, bytesToBase64, decryptString, encryptString } from './crypto';
import { clearBiometricEnvelope, loadBiometricEnvelope, saveBiometricEnvelope } from './storage';

export async function isPlatformBiometricsAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBiometricUnlock(
  ownerLabel: string,
  passphrase: string
): Promise<string> {
  const available = await isPlatformBiometricsAvailable();
  if (!available) {
    throw new Error('This device or browser does not support platform biometrics. Your passcode will still unlock your diary.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'PastelPage Diary' },
      user: {
        id: userId,
        name: ownerLabel || 'PastelPage Owner',
        displayName: ownerLabel || 'PastelPage Owner',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 45_000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Biometric registration was cancelled.');
  }

  // Generate a non-extractable device AES-GCM key to wrap the passphrase only in IndexedDB
  const wrapKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  const wrappedPass = await encryptString(wrapKey, passphrase);
  await saveBiometricEnvelope(wrapKey, wrappedPass);

  return bytesToBase64(new Uint8Array(credential.rawId));
}

export async function verifyBiometricAndRecoverPassphrase(credentialIdBase64: string): Promise<string> {
  const envelope = await loadBiometricEnvelope();
  if (!envelope) {
    throw new Error('Biometric data is missing on this device. Please unlock with your passcode.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const rawId = base64ToBytes(credentialIdBase64);
  const allowId = new Uint8Array(rawId.byteLength);
  allowId.set(rawId);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: allowId.buffer,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 45_000,
    },
  });

  if (!assertion) {
    throw new Error('Biometric unlock cancelled.');
  }

  return decryptString(envelope.wrapKey, envelope.wrappedPass);
}

export async function disableBiometricUnlock(): Promise<void> {
  await clearBiometricEnvelope();
}
