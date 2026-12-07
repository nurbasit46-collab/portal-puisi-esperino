import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'guru' | 'siswa';
export type ParticipantRole = 'siswa' | 'guru';
export type DuplicateStatus = 'unik' | 'mirip' | 'duplikat';
export type ReviewStatus = 'menunggu' | 'dinilai' | 'revisi';
export type CurationStatus = 'masuk' | 'kandidat' | 'terpilih' | 'ditolak';

export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  displayNameMin: 2,
  displayNameMax: 100,
  classOrSubjectMax: 60,
  nipOrNisMax: 40,
  titleMin: 2,
  titleMax: 140,
  themeMin: 2,
  themeMax: 60,
  contentMin: 10,
  contentMax: 12000,
  authorNoteMax: 500,
  teacherFeedbackMax: 1500,
  anthologySectionMax: 80,
  lineHashesMax: 60,
  shingleHashesMax: 100,
  bookTitleMin: 2,
  bookTitleMax: 150,
  subtitleMax: 200,
  academicYearMax: 40,
  publisherNameMax: 120,
  forewordTitleMax: 120,
  forewordTextMax: 4000,
  forewordAuthorMax: 120,
  deadlineMax: 40,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'nurbasit.46@guru.smp.belajar.id';
export const DEFAULT_EDITION_ID = '2026-utama';

export const STUDENT_CLASSES = [
  '7A', '7B', '7C', '7D',
  '8A', '8B', '8C', '8D',
  '9A', '9B', '9C', '9D',
] as const;

export const TEACHER_SUBJECTS = [
  'Guru Bahasa Indonesia',
  'Guru Bahasa Inggris',
  'Guru IPA',
  'Guru IPS',
  'Guru Matematika',
  'Guru PPKn',
  'Guru PAI',
  'Guru Seni Budaya',
  'Guru PJOK',
  'Guru Prakarya / Informatika',
  'Guru BK',
] as const;

export const POEM_THEMES = [
  'Alam & Lingkungan Desa',
  'Pendidikan & Guru',
  'Perjuangan & Cita-cita',
  'Keluarga & Kasih Sayang',
  'Budaya & Kearifan Lokal',
  'Refleksi & Spiritualitas',
  'Persahabatan & Remaja',
] as const;

export const ANTHOLOGY_SECTIONS = [
  'Bagian I: Suara Pendidik',
  'Bagian II: Jejak Cita Pelajar',
  'Bagian III: Harmoni Alam Sukowono',
  'Bagian IV: Doa dan Perjalanan',
] as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  classOrSubject: string;
  nipOrNis: string;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface RosterMember {
  rosterId: string;
  fullName: string;
  participantRole: ParticipantRole;
  classOrSubject: string;
  nipOrNis: string;
  createdBy: string;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface PoemSubmission {
  poemId: string;
  authorUid: string;
  authorName: string;
  authorRole: ParticipantRole;
  classOrSubject: string;
  rosterId: string;
  title: string;
  theme: string;
  content: string;
  authorNote: string;
  wordCount: number;
  lineCount: number;
  normalizedHash: string;
  duplicateStatus: DuplicateStatus;
  similarityScore: number;
  matchedPoemId: string;
  matchedTitle: string;
  matchedAuthorName: string;
  reviewStatus: ReviewStatus;
  curationStatus: CurationStatus;
  rubricDiksi: number;
  rubricTema: number;
  rubricKeaslian: number;
  rubricIrama: number;
  totalScore: number;
  teacherFeedback: string;
  gradedByUid: string;
  gradedByName: string;
  anthologySection: string;
  anthologyOrder: number;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface PoemFingerprint {
  poemId: string;
  schoolCode: 'SMPN1SUKOWONO';
  authorUid: string;
  normalizedHash: string;
  lineHashes: string[];
  shingleHashes: string[];
  createdAt?: Timestamp | Date;
}

export interface AnthologySettings {
  editionId: string;
  bookTitle: string;
  subtitle: string;
  academicYear: string;
  publisherName: string;
  forewordTitle: string;
  forewordText: string;
  forewordAuthor: string;
  submissionDeadline: string;
  updatedBy: string;
  updatedAt?: Timestamp | Date;
}

export interface RosterComplianceItem {
  member: RosterMember;
  submitted: boolean;
  poems: PoemSubmission[];
}
