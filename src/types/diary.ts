export type MoodId = 'happy' | 'calm' | 'grateful' | 'tired' | 'stressed' | 'excited';

export interface MoodMeta {
  id: MoodId;
  label: string;
  bg: string;
  text: string;
  dot: string;
  border: string;
  accent: string;
}

export const MOODS: MoodMeta[] = [
  { id: 'happy', label: 'Happy', bg: '#FBF3E2', text: '#734F12', dot: '#B07B27', border: '#E7D5AE', accent: '#B07B27' },
  { id: 'calm', label: 'Calm', bg: '#E9F1F4', text: '#244A5B', dot: '#3B6578', border: '#C7DCE4', accent: '#3B6578' },
  { id: 'grateful', label: 'Grateful', bg: '#E7EFE9', text: '#264835', dot: '#3D664D', border: '#C5DACB', accent: '#3D664D' },
  { id: 'tired', label: 'Tired', bg: '#EEECEF', text: '#423F4B', dot: '#6A6576', border: '#D7D3DA', accent: '#6A6576' },
  { id: 'stressed', label: 'Stressed', bg: '#F6EBE6', text: '#6D3725', dot: '#9A523B', border: '#E3C8BC', accent: '#9A523B' },
  { id: 'excited', label: 'Excited', bg: '#F9EFE4', text: '#7A3E14', dot: '#B56128', border: '#E7CFB5', accent: '#B56128' },
];

export const MOOD_MAP: Record<MoodId, MoodMeta> = MOODS.reduce((acc, m) => {
  acc[m.id] = m;
  return acc;
}, {} as Record<MoodId, MoodMeta>);

export type CoverThemeId = 'sage' | 'espresso' | 'navy' | 'oatmeal';

export interface CoverTheme {
  id: CoverThemeId;
  name: string;
  primary: string;
  spine: string;
  ribbon: string;
  foil: string;
  inkOnCover: string;
  accentBg: string;
}

export const COVER_THEMES: CoverTheme[] = [
  {
    id: 'sage',
    name: 'Forest Sage',
    primary: '#4A6655',
    spine: '#2E4337',
    ribbon: '#A68653',
    foil: '#E8D5B0',
    inkOnCover: '#F4ECE0',
    accentBg: '#E7EDE8',
  },
  {
    id: 'espresso',
    name: 'Espresso Leather',
    primary: '#4B3A2E',
    spine: '#31251C',
    ribbon: '#C4A572',
    foil: '#E8D3AE',
    inkOnCover: '#F4EBE0',
    accentBg: '#EFE9E2',
  },
  {
    id: 'navy',
    name: 'Slate Navy',
    primary: '#35485E',
    spine: '#233142',
    ribbon: '#B89B6B',
    foil: '#E7D6B6',
    inkOnCover: '#F1EEE8',
    accentBg: '#E6EBF0',
  },
  {
    id: 'oatmeal',
    name: 'Oatmeal Linen',
    primary: '#D7CEBE',
    spine: '#9E927E',
    ribbon: '#4F6959',
    foil: '#4B4035',
    inkOnCover: '#3A3229',
    accentBg: '#F1ECE3',
  },
];

export type PaperStyle = 'ruled' | 'dotted' | 'plain';

export type AttachmentType = 'photo' | 'doodle' | 'voice';

export interface DiaryAttachment {
  id: string;
  type: AttachmentType;
  dataUrl: string;
  mimeType: string;
  caption?: string;
  rotationDeg?: number;
  durationSec?: number;
  createdAt: number;
}

export interface DiaryEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD in local time
  createdAt: number; // ms timestamp
  updatedAt: number;
  title: string;
  content: string;
  mood: MoodId;
  tags: string[];
  bookmarked: boolean;
  attachments: DiaryAttachment[];
  isDemo?: boolean;
}

export type AutoLockMinutes = 1 | 5 | 15 | 0; // 0 = manual only

export interface DiarySettings {
  autoLockMinutes: AutoLockMinutes;
  lockOnTabBlur: boolean;
  coverTheme: CoverThemeId;
  paperStyle: PaperStyle;
  sidebarCollapsed: boolean;
  ownerName: string;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
}

export interface EncryptedBlob {
  iv: string; // base64
  ciphertext: string; // base64
}

export interface VaultMeta {
  salt: string; // base64 PBKDF2 salt
  iterations: number;
  verifier: EncryptedBlob;
  biometricWrappedPass?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BackupEnvelope {
  app: 'PastelPage';
  version: 1;
  exportedAt: string;
  vault: VaultMeta;
  entries: EncryptedBlob;
  settings: DiarySettings;
}

export interface DiaryStatsSummary {
  currentStreak: number;
  longestStreak: number;
  totalEntries: number;
  totalWords: number;
  bookmarkedCount: number;
  moodCounts: Record<MoodId, number>;
  uniqueDays: number;
  entryDates: string[];
}

export type LanguageModelAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';

export interface AISuggestionResult {
  mood: MoodId;
  tags: string[];
  summary: string;
}

export type ActiveModal =
  | 'none'
  | 'index'
  | 'calendar'
  | 'doodle'
  | 'voice'
  | 'ai'
  | 'tasks'
  | 'settings'
  | 'stats';
