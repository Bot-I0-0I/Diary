import { useEffect, useRef, useState } from 'react';
import { AlignLeft, Download, Fingerprint, Grid, ShieldAlert, Square, Upload, X } from 'lucide-react';
import {
  COVER_THEMES,
  type AutoLockMinutes,
  type BackupEnvelope,
  type PaperStyle,
} from '../../types/diary';
import { isValidBackupEnvelope, unlockVaultWithPassphrase } from '../../utils/crypto';
import { loadEncryptedEntries } from '../../utils/storage';
import {
  disableBiometricUnlock,
  isPlatformBiometricsAvailable,
  registerBiometricUnlock,
} from '../../utils/webauthn';
import { useStore } from '../../store/useStore';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  onClose: () => void;
}

const PAPER_OPTIONS: Array<{ id: PaperStyle; label: string }> = [
  { id: 'ruled', label: 'Ruled lines' },
  { id: 'dotted', label: 'Dot grid' },
  { id: 'plain', label: 'Plain ivory' },
];

export function SettingsModal({ onClose }: SettingsModalProps) {
  const settings = useStore((s) => s.settings);
  const vaultMeta = useStore((s) => s.vaultMeta);
  const updateSettings = useStore((s) => s.updateSettings);
  const importEncryptedBackup = useStore((s) => s.importEncryptedBackup);
  const resetAllData = useStore((s) => s.resetAllData);
  const showToast = useStore((s) => s.showToast);

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioPass, setBioPass] = useState('');
  const [bioError, setBioError] = useState<string | null>(null);
  const [showBioPrompt, setShowBioPrompt] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void isPlatformBiometricsAvailable().then(setBioAvailable);
  }, []);

  const handleExport = async () => {
    if (!vaultMeta) return;
    const encEntries = await loadEncryptedEntries();
    if (!encEntries) {
      showToast('No saved entries found to export.');
      return;
    }
    const envelope: BackupEnvelope = {
      app: 'PastelPage',
      version: 1,
      exportedAt: new Date().toISOString(),
      vault: vaultMeta,
      entries: encEntries,
      settings: {
        ...settings,
        biometricEnabled: false,
        biometricCredentialId: undefined,
      },
    };
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pastelpage-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Encrypted backup downloaded.');
  };

  const handleImportFile = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    try {
      const text = await files[0].text();
      const parsed = JSON.parse(text) as unknown;
      if (!isValidBackupEnvelope(parsed)) {
        showToast('Invalid PastelPage encrypted backup file.');
        return;
      }
      await importEncryptedBackup(parsed.vault, parsed.entries, parsed.settings);
    } catch {
      showToast('Could not read backup file.');
    }
    if (importInputRef.current) importInputRef.current.value = '';
  };

  const handleEnableBiometrics = async () => {
    if (!vaultMeta) return;
    setBioError(null);
    const key = await unlockVaultWithPassphrase(bioPass, vaultMeta);
    if (!key) {
      setBioError('Passcode did not match.');
      return;
    }
    try {
      const credId = await registerBiometricUnlock(settings.ownerName || 'PastelPage', bioPass);
      await updateSettings({ biometricEnabled: true, biometricCredentialId: credId });
      setBioPass('');
      setShowBioPrompt(false);
      showToast('Biometric unlock enabled.');
    } catch (err) {
      setBioError(err instanceof Error ? err.message : 'Could not enable biometrics.');
    }
  };

  const handleDisableBiometrics = async () => {
    await disableBiometricUnlock();
    await updateSettings({ biometricEnabled: false, biometricCredentialId: undefined });
    showToast('Biometric unlock turned off.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24201C]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Diary settings"
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-[#FAF7F2] rounded-2xl border border-[#DFD8CD] shadow-[0_28px_60px_-20px_rgba(34,27,20,0.34)] p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cover & paper customization */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[#24201C]">Journal Binding</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COVER_THEMES.map((t) => {
              const active = settings.coverTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void updateSettings({ coverTheme: t.id })}
                  className={`p-2.5 rounded-xl border text-center transition ${
                    active ? 'border-[#3F5B4B] ring-1 ring-[#3F5B4B]' : 'border-[#DFD8CD] hover:border-[#B9AE9F]'
                  }`}
                  style={{ backgroundColor: t.accentBg }}
                >
                  <div
                    className="w-full h-6 rounded-md mb-1.5"
                    style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.spine})` }}
                  />
                  <span className="text-[11px] font-medium text-[#24201C]">{t.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          <div>
            <div className="text-xs text-[#6B6258] mb-1.5">Default page paper</div>
            <div className="grid grid-cols-3 gap-2">
              {PAPER_OPTIONS.map((opt) => {
                const active = (settings.paperStyle || 'ruled') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void updateSettings({ paperStyle: opt.id })}
                    className={`h-9 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                      active
                        ? 'bg-[#E7EDE8] border-[#3F5B4B] text-[#283F32]'
                        : 'bg-white border-[#DFD8CD] text-[#5C544B] hover:bg-[#F1ECE3]'
                    }`}
                  >
                    {opt.id === 'ruled' ? (
                      <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : opt.id === 'dotted' ? (
                      <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="settings-owner" className="block text-xs text-[#6B6258] mb-1">
              Cover inscription name
            </label>
            <input
              id="settings-owner"
              type="text"
              maxLength={26}
              value={settings.ownerName}
              onChange={(e) => void updateSettings({ ownerName: e.target.value })}
              placeholder="Quiet Daily Reflections"
              className="w-full h-10 px-3 rounded-lg border border-[#D4CCC0] bg-white text-sm text-[#24201C] focus:outline-none focus:border-[#3F5B4B]"
            />
          </div>
        </section>

        {/* Privacy & Auto-Lock */}
        <section className="pt-4 border-t border-[#E5DDD0] space-y-3">
          <h3 className="text-sm font-semibold text-[#24201C]">Privacy & Auto-Lock</h3>
          <div>
            <label htmlFor="autolock-select" className="block text-xs text-[#6B6258] mb-1">
              Idle auto-lock timer
            </label>
            <select
              id="autolock-select"
              value={settings.autoLockMinutes}
              onChange={(e) => void updateSettings({ autoLockMinutes: Number(e.target.value) as AutoLockMinutes })}
              className="w-full h-10 px-3 rounded-lg border border-[#D4CCC0] bg-white text-sm text-[#24201C]"
            >
              <option value={1}>Lock after 1 minute idle</option>
              <option value={5}>Lock after 5 minutes idle</option>
              <option value={15}>Lock after 15 minutes idle</option>
              <option value={0}>Manual lock only</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg bg-[#F1ECE3] cursor-pointer">
            <span className="text-xs font-medium text-[#3D362F]">Lock immediately when switching tabs</span>
            <input
              type="checkbox"
              checked={settings.lockOnTabBlur}
              onChange={(e) => void updateSettings({ lockOnTabBlur: e.target.checked })}
              className="w-4 h-4 accent-[#3F5B4B]"
            />
          </label>

          {/* Biometrics */}
          <div className="p-3.5 rounded-lg bg-[#E7EDE8] border border-[#C8D8CC] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-medium text-[#283F32]">
                <Fingerprint className="w-4 h-4" aria-hidden="true" />
                <span>Biometric unlock (Face ID / Touch ID)</span>
              </span>
              {settings.biometricEnabled ? (
                <button
                  type="button"
                  onClick={() => void handleDisableBiometrics()}
                  className="text-xs font-medium text-[#8E3C24] hover:underline"
                >
                  Turn off
                </button>
              ) : bioAvailable ? (
                <button
                  type="button"
                  onClick={() => setShowBioPrompt((v) => !v)}
                  className="text-xs font-medium text-[#3F5B4B] hover:underline"
                >
                  Enable
                </button>
              ) : (
                <span className="text-[11px] text-[#5C6E63]">Unavailable</span>
              )}
            </div>
            {showBioPrompt && !settings.biometricEnabled && (
              <div className="space-y-2 pt-2 border-t border-[#C8D8CC]">
                <input
                  type="password"
                  value={bioPass}
                  onChange={(e) => setBioPass(e.target.value)}
                  placeholder="Confirm Master Passcode to pair"
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#B8CBBF] text-xs"
                />
                {bioError && <p className="text-xs text-[#7B3422]">{bioError}</p>}
                <button
                  type="button"
                  onClick={() => void handleEnableBiometrics()}
                  className="h-8 px-3 rounded-lg bg-[#3F5B4B] text-white text-xs font-medium"
                >
                  Register Device Biometrics
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Encrypted Backup & PWA */}
        <section className="pt-4 border-t border-[#E5DDD0] space-y-3">
          <h3 className="text-sm font-semibold text-[#24201C]">Encrypted Backup</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="h-10 px-3 rounded-lg bg-[#E7EDE8] border border-[#C8D8CC] text-[#283F32] text-xs font-medium hover:bg-[#D9E4DB] transition flex items-center justify-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Encrypted JSON</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => void handleImportFile(e.target.files)}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="h-10 px-3 rounded-lg bg-[#E9F1F4] border border-[#C7DCE4] text-[#244A5B] text-xs font-medium hover:bg-[#DAE8EE] transition flex items-center justify-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Encrypted JSON</span>
            </button>
          </div>
          <PWAInstallButton compact />
        </section>

        {/* Reset */}
        <section className="pt-4 border-t border-[#E5DDD0]">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-medium text-[#8E3C24] hover:underline flex items-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Erase local journal & reset passcode</span>
            </button>
          ) : (
            <div className="p-3.5 rounded-lg bg-[#F6EBE6] border border-[#E3C8BC] flex items-center justify-between gap-3 text-xs">
              <span className="text-[#6D3725] font-medium">This permanently erases all local encrypted pages.</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-md bg-white border border-[#E3C8BC] text-[#4D453D]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void resetAllData()}
                  className="px-2.5 py-1.5 rounded-md bg-[#8E3C24] text-white font-medium"
                >
                  Erase All
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
