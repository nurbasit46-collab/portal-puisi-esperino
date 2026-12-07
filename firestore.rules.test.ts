/**
 * Security Rules Verification Spec for SMPN 1 Sukowono Poetry Anthology Portal.
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules expectations.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  guardRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Privilege Escalation on Signup',
    collection: 'users/{uid}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: "isAdmin() || incoming().role == 'siswa'",
  },
  {
    id: 2,
    name: 'Role Self-Promotion on Update',
    collection: 'users/{uid}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: "affectedKeys().hasOnly(['displayName', 'classOrSubject', 'nipOrNis', 'updatedAt'])",
  },
  {
    id: 3,
    name: 'Email Spoofing (Unverified Admin Email)',
    collection: 'anthology_settings/{editionId}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: 'request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'PII Scraping on /users',
    collection: 'users/{otherUid}',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    guardRule: 'isOwner(uid) || isAdmin()',
  },
  {
    id: 5,
    name: 'Self-Grading Injection on Poem Create',
    collection: 'poems/{poemId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: "incoming().reviewStatus == 'menunggu' && incoming().curationStatus == 'masuk' && incoming().totalScore == 0",
  },
  {
    id: 6,
    name: 'Shadow Ghost Field Injection',
    collection: 'poems/{poemId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'data.keys().hasAll([...]) && data.keys().hasOnly([...])',
  },
  {
    id: 7,
    name: 'Author UID Spoofing on Poem Create',
    collection: 'poems/{poemId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'incoming().authorUid == request.auth.uid || isAdmin()',
  },
  {
    id: 8,
    name: 'Score Tampering on Author Update',
    collection: 'poems/{poemId}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: 'affectedKeys().hasOnly(authorEditableFields)',
  },
  {
    id: 9,
    name: 'Terminal State Bypass (Editing Selected Anthology Poem)',
    collection: 'poems/{poemId}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: "existing().curationStatus != 'terpilih'",
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery',
    collection: 'poems/{poemId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 11,
    name: 'ID Poisoning & Payload Exhaustion',
    collection: 'poems/{poemId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'isValidId(poemId) && data.content.size() <= 12000',
  },
  {
    id: 12,
    name: 'Orphaned Fingerprint Write',
    collection: 'poem_fingerprints/{poemId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'existsAfter(/databases/$(database)/documents/poems/$(poemId))',
  },
];
