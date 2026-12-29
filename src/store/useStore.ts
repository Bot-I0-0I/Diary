import { create } from 'zustand';
import type {
  ActiveModal,
  DiaryAttachment,
  DiaryEntry,
  DiarySettings,
  MoodId,
  VaultMeta,
} from '../types/diary';
import {
  createVaultMeta,
  decryptJson,
  encryptJson,
  unlockVaultWithPassphrase,
} from '../utils/crypto';
import { createDemoEntries } from '../utils/demoData';
import { sortEntriesChronologically, toDateKey } from '../utils/diaryStats';
import {
  DEFAULT_SETTINGS,
  idbClearAll,
  loadEncryptedEntries,
  loadSettings,
  loadVaultMeta,
  saveEncryptedEntries,
  saveSettings,
  saveVaultMeta,
} from '../utils/storage';
import { disableBiometricUnlock } from '../utils/webauthn';

interface DiaryStoreState {
  // Boot & vault
  isBooted: boolean;
  hasVault: boolean;
  isUnlocked: boolean;
  isOpeningBook: boolean;
  vaultMeta: VaultMeta | null;
  cryptoKey: CryptoKey | null; // cleared immediately on lock

  // Data
  entries: DiaryEntry[];
  settings: DiarySettings;
  activeEntryId: string | null;

  // Filters & navigation
  searchQuery: string;
  bookmarkedOnly: boolean;
  activeTagFilter: string | null;
  activeMoodFilter: MoodId | null;

  // Modals & UI
  activeModal: ActiveModal;
  toastMessage: string | null;
  saveStatus: 'idle' | 'saving' | 'saved';
  hudCollapsed: boolean;
  focusTitleSignal: number;
  lastActivityAt: number;
  pointerTilt: { x: number; y: number };

  // Actions
  boot: () => Promise<void>;
  setupNewVault: (passphrase: string, ownerName: string, initialMood?: MoodId) => Promise<void>;
  unlockWithPassphrase: (passphrase: string) => Promise<boolean>;
  unlockWithRecoveredPassphrase: (passphrase: string) => Promise<boolean>;
  lock: () => void;
  finishOpeningAnimation: () => void;

  // Entry CRUD
  persistEntries: (nextEntries: DiaryEntry[]) => Promise<void>;
  createEntry: (opts?: { dateKey?: string; mood?: MoodId; title?: string; content?: string }) => Promise<DiaryEntry>;
  updateEntry: (id: string, patch: Partial<Omit<DiaryEntry, 'id' | 'createdAt'>>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  toggleBookmark: (id: string) => Promise<void>;
  addAttachment: (entryId: string, attachment: DiaryAttachment) => Promise<void>;
  removeAttachment: (entryId: string, attachmentId: string) => Promise<void>;
  setActiveEntryId: (id: string | null) => void;
  jumpToDate: (dateKey: string) => Promise<void>;

  // Filters
  setSearchQuery: (q: string) => void;
  setBookmarkedOnly: (v: boolean) => void;
  setActiveTagFilter: (tag: string | null) => void;
  setActiveMoodFilter: (mood: MoodId | null) => void;
  clearFilters: () => void;

  // Settings & UI
  updateSettings: (patch: Partial<DiarySettings>) => Promise<void>;
  setActiveModal: (modal: ActiveModal) => void;
  showToast: (msg: string) => void;
  setHudCollapsed: (v: boolean) => void;
  touchActivity: () => void;
  setPointerTilt: (x: number, y: number) => void;
  importEncryptedBackup: (vault: VaultMeta, entriesBlob: { iv: string; ciphertext: string }, settings?: Partial<DiarySettings>) => Promise<void>;
  resetAllData: () => Promise<void>;
}

let toastTimer: number | null = null;
let saveDebounceTimer: number | null = null;

export const useStore = create<DiaryStoreState>((set, get) => ({
  isBooted: false,
  hasVault: false,
  isUnlocked: false,
  isOpeningBook: false,
  vaultMeta: null,
  cryptoKey: null,

  entries: [],
  settings: DEFAULT_SETTINGS,
  activeEntryId: null,

  searchQuery: '',
  bookmarkedOnly: false,
  activeTagFilter: null,
  activeMoodFilter: null,

  activeModal: 'none',
  toastMessage: null,
  saveStatus: 'idle',
  hudCollapsed: false,
  focusTitleSignal: 0,
  lastActivityAt: Date.now(),
  pointerTilt: { x: 0, y: 0 },

  boot: async () => {
    try {
      const [meta, settings] = await Promise.all([loadVaultMeta(), loadSettings()]);
      set({
        isBooted: true,
        hasVault: !!meta,
        vaultMeta: meta,
        settings,
      });
    } catch {
      set({ isBooted: true, hasVault: false, vaultMeta: null, settings: DEFAULT_SETTINGS });
    }
  },

  setupNewVault: async (passphrase, ownerName, initialMood = 'calm') => {
    const { meta, key } = await createVaultMeta(passphrase);
    const demoEntries = createDemoEntries();
    if (demoEntries[1]) {
      demoEntries[1].mood = initialMood;
    }
    const sorted = sortEntriesChronologically(demoEntries);
    const enc = await encryptJson(key, sorted);
    const nextSettings: DiarySettings = {
      ...get().settings,
      ownerName: ownerName.trim(),
    };

    await Promise.all([
      saveVaultMeta(meta),
      saveEncryptedEntries(enc),
      saveSettings(nextSettings),
    ]);

    set({
      hasVault: true,
      vaultMeta: meta,
      cryptoKey: key,
      entries: sorted,
      settings: nextSettings,
      activeEntryId: sorted[sorted.length - 1]?.id ?? null,
      isOpeningBook: true,
      isUnlocked: true,
      lastActivityAt: Date.now(),
      saveStatus: 'saved',
    });
  },

  unlockWithPassphrase: async (passphrase) => {
    const { vaultMeta } = get();
    if (!vaultMeta) return false;
    const key = await unlockVaultWithPassphrase(passphrase, vaultMeta);
    if (!key) return false;

    const enc = await loadEncryptedEntries();
    let entries: DiaryEntry[] = [];
    if (enc) {
      entries = await decryptJson<DiaryEntry[]>(key, enc);
    }
    const sorted = sortEntriesChronologically(entries);

    set({
      cryptoKey: key,
      entries: sorted,
      activeEntryId: sorted[sorted.length - 1]?.id ?? null,
      isOpeningBook: true,
      isUnlocked: true,
      lastActivityAt: Date.now(),
      activeModal: 'none',
    });
    return true;
  },

  unlockWithRecoveredPassphrase: async (passphrase) => {
    return get().unlockWithPassphrase(passphrase);
  },

  lock: () => {
    if (saveDebounceTimer) {
      window.clearTimeout(saveDebounceTimer);
      saveDebounceTimer = null;
    }
    // Zero out in-memory key and plaintext entries on lock
    set({
      cryptoKey: null,
      entries: [],
      activeEntryId: null,
      isUnlocked: false,
      isOpeningBook: false,
      activeModal: 'none',
      searchQuery: '',
      bookmarkedOnly: false,
      activeTagFilter: null,
      activeMoodFilter: null,
      saveStatus: 'idle',
    });
  },

  finishOpeningAnimation: () => {
    set({ isOpeningBook: false });
  },

  persistEntries: async (nextEntries) => {
    const { cryptoKey } = get();
    if (!cryptoKey) return;
    set({ saveStatus: 'saving' });
    const enc = await encryptJson(cryptoKey, nextEntries);
    await saveEncryptedEntries(enc);
    set({ saveStatus: 'saved' });
  },

  createEntry: async (opts) => {
    const now = Date.now();
    const dateKey = opts?.dateKey || toDateKey();
    const entry: DiaryEntry = {
      id: `entry-${now}-${Math.random().toString(36).slice(2, 7)}`,
      dateKey,
      createdAt: now,
      updatedAt: now,
      title: opts?.title ?? '',
      content: opts?.content ?? '',
      mood: opts?.mood ?? 'calm',
      tags: [],
      bookmarked: false,
      attachments: [],
    };
    const next = sortEntriesChronologically([...get().entries, entry]);
    set({
      entries: next,
      activeEntryId: entry.id,
      searchQuery: '',
      bookmarkedOnly: false,
      activeTagFilter: null,
      activeMoodFilter: null,
      activeModal: 'none',
      focusTitleSignal: get().focusTitleSignal + 1,
      lastActivityAt: now,
    });
    await get().persistEntries(next);
    get().showToast('New page added to your journal.');
    return entry;
  },

  updateEntry: async (id, patch) => {
    const now = Date.now();
    const next = sortEntriesChronologically(
      get().entries.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now } : e))
    );
    set({ entries: next, lastActivityAt: now, saveStatus: 'saving' });
    if (saveDebounceTimer) window.clearTimeout(saveDebounceTimer);
    saveDebounceTimer = window.setTimeout(() => {
      void get().persistEntries(get().entries);
    }, 280);
  },

  deleteEntry: async (id) => {
    const current = get().entries;
    const idx = current.findIndex((e) => e.id === id);
    const next = current.filter((e) => e.id !== id);
    let nextActive: string | null = null;
    if (next.length > 0) {
      nextActive = next[Math.min(Math.max(0, idx), next.length - 1)].id;
    }
    set({ entries: next, activeEntryId: nextActive, lastActivityAt: Date.now() });
    await get().persistEntries(next);
    get().showToast('Page removed from diary.');
  },

  toggleBookmark: async (id) => {
    const current = get().entries;
    const target = current.find((e) => e.id === id);
    if (!target) return;
    const next = current.map((e) => (e.id === id ? { ...e, bookmarked: !e.bookmarked, updatedAt: Date.now() } : e));
    set({ entries: next, lastActivityAt: Date.now() });
    await get().persistEntries(next);
    get().showToast(!target.bookmarked ? 'Ribbon bookmark saved.' : 'Bookmark removed.');
  },

  addAttachment: async (entryId, attachment) => {
    const next = get().entries.map((e) =>
      e.id === entryId
        ? { ...e, attachments: [...e.attachments, attachment], updatedAt: Date.now() }
        : e
    );
    set({ entries: next, lastActivityAt: Date.now() });
    await get().persistEntries(next);
  },

  removeAttachment: async (entryId, attachmentId) => {
    const next = get().entries.map((e) =>
      e.id === entryId
        ? { ...e, attachments: e.attachments.filter((a) => a.id !== attachmentId), updatedAt: Date.now() }
        : e
    );
    set({ entries: next, lastActivityAt: Date.now() });
    await get().persistEntries(next);
  },

  setActiveEntryId: (id) => set({ activeEntryId: id, lastActivityAt: Date.now() }),

  jumpToDate: async (dateKey) => {
    const existing = get().entries.find((e) => e.dateKey === dateKey);
    if (existing) {
      set({
        activeEntryId: existing.id,
        searchQuery: '',
        bookmarkedOnly: false,
        activeTagFilter: null,
        activeMoodFilter: null,
        activeModal: 'none',
        lastActivityAt: Date.now(),
      });
      return;
    }
    await get().createEntry({ dateKey });
    get().showToast(`Started a new page for ${dateKey}.`);
  },

  setSearchQuery: (q) => set({ searchQuery: q, lastActivityAt: Date.now() }),
  setBookmarkedOnly: (v) => set({ bookmarkedOnly: v, lastActivityAt: Date.now() }),
  setActiveTagFilter: (tag) => set({ activeTagFilter: tag, lastActivityAt: Date.now() }),
  setActiveMoodFilter: (mood) => set({ activeMoodFilter: mood, lastActivityAt: Date.now() }),
  clearFilters: () => {
    const { entries, activeEntryId } = get();
    const validActive = entries.some((e) => e.id === activeEntryId)
      ? activeEntryId
      : entries[entries.length - 1]?.id ?? null;
    set({
      searchQuery: '',
      bookmarkedOnly: false,
      activeTagFilter: null,
      activeMoodFilter: null,
      activeEntryId: validActive,
      lastActivityAt: Date.now(),
    });
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next, lastActivityAt: Date.now() });
    await saveSettings(next);
  },

  setActiveModal: (modal) => set({ activeModal: modal, lastActivityAt: Date.now() }),

  showToast: (msg) => {
    set({ toastMessage: msg });
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      set({ toastMessage: null });
    }, 3000);
  },

  setHudCollapsed: (v) => set({ hudCollapsed: v }),
  touchActivity: () => set({ lastActivityAt: Date.now() }),
  setPointerTilt: (x, y) => set({ pointerTilt: { x, y } }),

  importEncryptedBackup: async (vault, entriesBlob, incomingSettings) => {
    await saveVaultMeta(vault);
    await saveEncryptedEntries(entriesBlob);
    const rawTheme = String((incomingSettings?.coverTheme ?? get().settings.coverTheme) || 'sage');
    const coverTheme: DiarySettings['coverTheme'] =
      rawTheme === 'espresso' || rawTheme === 'navy' || rawTheme === 'oatmeal' || rawTheme === 'sage'
        ? rawTheme
        : rawTheme === 'powder'
          ? 'navy'
          : 'sage';
    const mergedSettings: DiarySettings = {
      ...DEFAULT_SETTINGS,
      ...get().settings,
      ...(incomingSettings || {}),
      coverTheme,
      biometricEnabled: false,
      biometricCredentialId: undefined,
    };
    await saveSettings(mergedSettings);
    await disableBiometricUnlock();
    // Lock so user enters the backup's passphrase to decrypt
    set({
      vaultMeta: vault,
      hasVault: true,
      settings: mergedSettings,
      cryptoKey: null,
      entries: [],
      isUnlocked: false,
      isOpeningBook: false,
      activeEntryId: null,
      activeModal: 'none',
    });
    get().showToast('Encrypted backup imported. Enter its passphrase to unlock.');
  },

  resetAllData: async () => {
    await idbClearAll();
    set({
      hasVault: false,
      vaultMeta: null,
      cryptoKey: null,
      entries: [],
      settings: DEFAULT_SETTINGS,
      activeEntryId: null,
      isUnlocked: false,
      isOpeningBook: false,
      activeModal: 'none',
    });
  },
}));
