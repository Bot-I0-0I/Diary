import { useEffect, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, Fingerprint, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { MOODS, type MoodId } from '../../types/diary';
import { useStore } from '../../store/useStore';
import {
  isPlatformBiometricsAvailable,
  registerBiometricUnlock,
  verifyBiometricAndRecoverPassphrase,
} from '../../utils/webauthn';

export function LockScreen() {
  const hasVault = useStore((s) => s.hasVault);
  const settings = useStore((s) => s.settings);
  const setupNewVault = useStore((s) => s.setupNewVault);
  const unlockWithPassphrase = useStore((s) => s.unlockWithPassphrase);
  const unlockWithRecoveredPassphrase = useStore((s) => s.unlockWithRecoveredPassphrase);
  const updateSettings = useStore((s) => s.updateSettings);
  const showToast = useStore((s) => s.showToast);

  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [ownerName, setOwnerName] = useState(settings.ownerName || '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioChoice, setBioChoice] = useState<'enable' | 'skip'>('skip');
  const [selectedMood, setSelectedMood] = useState<MoodId>('calm');

  useEffect(() => {
    void isPlatformBiometricsAvailable().then(setBioAvailable);
  }, []);

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim()) {
      setError('Enter your passcode or PIN to open your journal.');
      return;
    }
    setBusy(true);
    setError(null);
    const ok = await unlockWithPassphrase(passphrase);
    setBusy(false);
    if (!ok) {
      setError('That passcode did not match. Please try again.');
      return;
    }
    setPassphrase('');
  };

  const handleBiometricUnlock = async () => {
    if (!settings.biometricCredentialId) return;
    setBusy(true);
    setError(null);
    try {
      const recovered = await verifyBiometricAndRecoverPassphrase(settings.biometricCredentialId);
      const ok = await unlockWithRecoveredPassphrase(recovered);
      if (!ok) {
        setError('Biometric verification succeeded, but the vault key changed. Please use your passcode.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Biometric unlock was cancelled. Enter your passcode below.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStep1Next = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = passphrase.trim();
    if (cleaned.length < 4) {
      setError('Choose a passcode or PIN of at least 4 characters.');
      return;
    }
    if (cleaned !== confirmPassphrase.trim()) {
      setError('Both passcode fields need to match.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleFinishOnboarding = async () => {
    setBusy(true);
    setError(null);
    try {
      const cleanPass = passphrase.trim();
      await setupNewVault(cleanPass, ownerName, selectedMood);
      if (bioChoice === 'enable' && bioAvailable) {
        try {
          const credId = await registerBiometricUnlock(ownerName || 'PastelPage', cleanPass);
          await updateSettings({ biometricEnabled: true, biometricCredentialId: credId });
          showToast('Biometric unlock enabled for this device.');
        } catch {
          showToast('Journal created. You can enable biometrics anytime in Settings.');
        }
      }
      setPassphrase('');
      setConfirmPassphrase('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your encrypted journal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 min-h-screen w-full flex flex-col items-center justify-end lg:justify-center px-4 pt-16 pb-5 lg:py-10 pointer-events-none">
      {/* Quiet top-left editorial wordmark */}
      <div className="fixed top-5 left-5 lg:top-7 lg:left-10 z-20 pointer-events-auto">
        <span className="font-editorial text-xl lg:text-2xl font-semibold tracking-tight text-[#24201C] px-3 py-1 rounded-lg bg-[#FAF7F2]/85 border border-[#DFD7CA]/80">
          PastelPage
        </span>
      </div>

      {/* Main layout: 3D sunlit desk journal breathes cleanly on the left/center */}
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
        <div className="hidden lg:flex lg:col-span-7 flex-col justify-end h-[520px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 w-full max-w-md mx-auto lg:ml-auto bg-[#FAF7F2]/96 rounded-2xl p-5 sm:p-7 border border-[#DDD5C7] shadow-[0_24px_60px_-20px_rgba(34,27,20,0.34)] pointer-events-auto"
        >
          {hasVault ? (
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6B6258] mb-2">
                <Lock className="w-3.5 h-3.5 text-[#3F5B4B]" aria-hidden="true" />
                <span>Encrypted locally on this device</span>
              </div>
              <h1 className="font-editorial text-3xl font-semibold text-[#24201C] leading-tight">
                {settings.ownerName ? `Welcome back, ${settings.ownerName}` : 'Unlock your journal'}
              </h1>
              <p className="mt-2 text-sm text-[#5C544B] leading-relaxed">
                Your entries, sketches, and voice notes stay sealed right on this device with AES-GCM encryption.
              </p>

              <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="unlock-passcode" className="block text-xs font-medium text-[#4D453D] mb-1.5">
                    Passphrase or PIN
                  </label>
                  <input
                    id="unlock-passcode"
                    type="password"
                    autoFocus
                    value={passphrase}
                    onChange={(e) => {
                      setPassphrase(e.target.value);
                      setError(null);
                    }}
                    placeholder="Enter your passcode"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D4CCC0] text-sm text-[#24201C] placeholder:text-[#988E82] focus:outline-none focus:ring-2 focus:ring-[#3F5B4B]/40 focus:border-[#3F5B4B]"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-xl bg-[#3F5B4B] text-[#FAF7F2] font-medium text-sm hover:bg-[#31493B] active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Opening journal…' : 'Open Journal'}</span>
                </button>
              </form>

              {settings.biometricEnabled && settings.biometricCredentialId && (
                <div className="mt-4 pt-4 border-t border-[#E6DFD3]">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleBiometricUnlock}
                    className="w-full h-11 rounded-xl bg-[#E7EDE8] text-[#283F32] font-medium text-sm hover:bg-[#D9E4DB] transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Fingerprint className="w-4 h-4" aria-hidden="true" />
                    <span>Unlock with Face ID / Fingerprint</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              {/* 3-Step Onboarding */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs text-[#6B6258] font-tabular">Step {step} of 3</span>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {[1, 2, 3].map((n) => (
                    <span
                      key={n}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        n <= step ? 'w-6 bg-[#3F5B4B]' : 'w-2 bg-[#DBD3C6]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.form
                    key="onboard-1"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleStep1Next}
                    className="space-y-3.5"
                  >
                    <div>
                      <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-[#24201C] leading-tight">
                        Set up your private journal
                      </h1>
                      <p className="mt-1.5 text-sm text-[#5C544B]">
                        Create a local passcode or 4–8 digit PIN to encrypt every entry on your device.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="owner-name" className="block text-xs font-medium text-[#4D453D] mb-1">
                        Name on the cover (optional)
                      </label>
                      <input
                        id="owner-name"
                        type="text"
                        maxLength={26}
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="e.g. Clara"
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D4CCC0] text-sm text-[#24201C] placeholder:text-[#988E82] focus:outline-none focus:ring-2 focus:ring-[#3F5B4B]/40 focus:border-[#3F5B4B]"
                      />
                    </div>

                    <div>
                      <label htmlFor="new-passcode" className="block text-xs font-medium text-[#4D453D] mb-1">
                        Master passcode or PIN
                      </label>
                      <input
                        id="new-passcode"
                        type="password"
                        required
                        value={passphrase}
                        onChange={(e) => {
                          setPassphrase(e.target.value);
                          setError(null);
                        }}
                        placeholder="At least 4 characters or digits"
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D4CCC0] text-sm text-[#24201C] placeholder:text-[#988E82] focus:outline-none focus:ring-2 focus:ring-[#3F5B4B]/40 focus:border-[#3F5B4B]"
                      />
                    </div>

                    <div>
                      <label htmlFor="confirm-passcode" className="block text-xs font-medium text-[#4D453D] mb-1">
                        Confirm passcode
                      </label>
                      <input
                        id="confirm-passcode"
                        type="password"
                        required
                        value={confirmPassphrase}
                        onChange={(e) => {
                          setConfirmPassphrase(e.target.value);
                          setError(null);
                        }}
                        placeholder="Re-enter passcode"
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D4CCC0] text-sm text-[#24201C] placeholder:text-[#988E82] focus:outline-none focus:ring-2 focus:ring-[#3F5B4B]/40 focus:border-[#3F5B4B]"
                      />
                    </div>

                    {error && (
                      <p role="alert" className="text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl bg-[#3F5B4B] text-[#FAF7F2] font-medium text-sm hover:bg-[#31493B] transition flex items-center justify-center gap-2"
                    >
                      <span>Continue</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </motion.form>
                )}

                {step === 2 && (
                  <motion.div
                    key="onboard-2"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div>
                      <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-[#24201C]">
                        Optional quick unlock
                      </h1>
                      <p className="mt-1.5 text-sm text-[#5C544B]">
                        {bioAvailable
                          ? 'Pair Face ID, Touch ID, or your device passcode as a shortcut. Your Master Passcode always works as a backup.'
                          : 'This browser does not expose a built-in biometric sensor, so your passcode will unlock your journal every time.'}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {bioAvailable && (
                        <button
                          type="button"
                          onClick={() => setBioChoice('enable')}
                          className={`w-full p-4 rounded-xl border text-left transition flex items-center justify-between ${
                            bioChoice === 'enable'
                              ? 'bg-[#E7EDE8] border-[#3F5B4B] text-[#24201C]'
                              : 'bg-white border-[#DDD5C7] text-[#4D453D] hover:bg-[#F5F1E9]'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Fingerprint className="w-5 h-5 text-[#3F5B4B]" aria-hidden="true" />
                            <span>
                              <span className="block text-sm font-medium">Enable biometric unlock</span>
                              <span className="block text-xs text-[#6B6258]">Uses platform authenticator</span>
                            </span>
                          </span>
                          {bioChoice === 'enable' && <Check className="w-4 h-4 text-[#3F5B4B]" />}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setBioChoice('skip')}
                        className={`w-full p-4 rounded-xl border text-left transition flex items-center justify-between ${
                          bioChoice === 'skip'
                            ? 'bg-[#E7EDE8] border-[#3F5B4B] text-[#24201C]'
                            : 'bg-white border-[#DDD5C7] text-[#4D453D] hover:bg-[#F5F1E9]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <ShieldCheck className="w-5 h-5 text-[#3F5B4B]" aria-hidden="true" />
                          <span>
                            <span className="block text-sm font-medium">Passcode only for now</span>
                            <span className="block text-xs text-[#6B6258]">Change anytime in Settings</span>
                          </span>
                        </span>
                        {bioChoice === 'skip' && <Check className="w-4 h-4 text-[#3F5B4B]" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="h-11 px-4 rounded-xl border border-[#D4CCC0] text-sm font-medium text-[#4D453D] hover:bg-[#F3EFE7] transition"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="flex-1 h-11 rounded-xl bg-[#3F5B4B] text-[#FAF7F2] font-medium text-sm hover:bg-[#31493B] transition flex items-center justify-center gap-2"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="onboard-3"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div>
                      <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-[#24201C]">
                        How are you arriving today?
                      </h1>
                      <p className="mt-1.5 text-sm text-[#5C544B]">
                        Choose a mood for your opening page. Two sample entries are included so you can try flipping right away.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MOODS.map((m) => {
                        const active = selectedMood === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMood(m.id)}
                            className={`h-10 px-3 rounded-lg text-sm font-medium transition border flex items-center justify-center gap-2 ${
                              active ? 'ring-1 ring-[#24201C]/20' : 'hover:opacity-90'
                            }`}
                            style={{
                              backgroundColor: m.bg,
                              color: m.text,
                              borderColor: active ? m.text : m.border,
                            }}
                          >
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.dot }} />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {error && (
                      <p role="alert" className="text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
                        {error}
                      </p>
                    )}

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        disabled={busy}
                        className="h-11 px-4 rounded-xl border border-[#D4CCC0] text-sm font-medium text-[#4D453D] hover:bg-[#F3EFE7] transition"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleFinishOnboarding}
                        className="flex-1 h-11 rounded-xl bg-[#3F5B4B] text-[#FAF7F2] font-medium text-sm hover:bg-[#31493B] transition flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <span>{busy ? 'Creating vault…' : 'Open My Journal'}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
