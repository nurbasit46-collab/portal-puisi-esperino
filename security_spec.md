# Security Specification: Portal Pengumpulan Puisi & Antologi SMPN 1 Sukowono

## 1. Data Invariants
1. **Identity & Privilege Integrity**: Users cannot self-assign `guru` or `admin` roles in `/users/{uid}`. Only the verified bootstrapped admin (`nurbasit.46@guru.smp.belajar.id` with `email_verified == true`) or an existing admin can elevate roles or write `/admins/{uid}` and `/roster/{rosterId}`.
2. **PII Isolation**: `/users/{uid}` contains verified email addresses and is strictly readable only by the document owner (`uid == request.auth.uid`) or an Admin. `/roster/{rosterId}` contains zero email/phone/address PII.
3. **Submission Authorship & Grading Integrity**: A student creating `/poems/{poemId}` must match `authorUid == request.auth.uid`, start with `reviewStatus == 'menunggu'`, `curationStatus == 'masuk'`, and `totalScore == 0`. Students cannot alter rubric scores, teacher feedback, or curation status.
4. **Atomic Fingerprint Sync**: Creating `/poem_fingerprints/{poemId}` requires `/poems/{poemId}` to exist atomically via `existsAfter(...)`.
5. **Temporal Integrity & Terminal Lock**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. Once a poem reaches `curationStatus == 'terpilih'`, students cannot edit it (`isAdmin()` override retained).
6. **Path & Payload Bounds**: Every document ID must match `^[a-zA-Z0-9_-]{1,128}$`, and every string/array enforces strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: Student sends `{ uid: attackerUid, role: "admin", email: "s@smp.belajar.id", ... }` to `/users/{attackerUid}`. Must fail `PERMISSION_DENIED`.
2. **Role Self-Promotion on Update**: Student updates `/users/{studentUid}` with `role: "guru"`. Must fail `PERMISSION_DENIED`.
3. **Email Spoofing**: Unverified token (`email_verified: false`) claims `nurbasit.46@guru.smp.belajar.id` to write `/anthology_settings/2026-utama`. Must fail `PERMISSION_DENIED`.
4. **PII Scraping**: Signed-in student attempts `get` or `list` on `/users/{otherUid}`. Must fail `PERMISSION_DENIED`.
5. **Self-Grading Injection**: Student creates `/poems/{id}` with `totalScore: 100`, `reviewStatus: "dinilai"`, `curationStatus: "terpilih"`. Must fail `PERMISSION_DENIED`.
6. **Shadow Ghost Field**: Student creates `/poems/{id}` including an extra undeclared field `isVerified: true`. Must fail `PERMISSION_DENIED`.
7. **Identity Spoofing on Poem**: Student creates `/poems/{id}` with `authorUid: "teacher-uid-123"`. Must fail `PERMISSION_DENIED`.
8. **Score Tampering on Update**: Student updates their own poem with `affectedKeys` containing `totalScore` or `curationStatus`. Must fail `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Student edits `content` of their poem after `curationStatus` is `'terpilih'`. Must fail `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User submits `/poems/{id}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Must fail `PERMISSION_DENIED`.
11. **ID Poisoning / Denial of Wallet**: Attacker attempts `create` on `/poems/bad$id..with..chars` or 1.5KB ID or `content` > 12,000 chars. Must fail `PERMISSION_DENIED`.
12. **Orphaned Fingerprint Write**: Attacker creates `/poem_fingerprints/{fakeId}` without creating `/poems/{fakeId}` in the same atomic batch. Must fail `PERMISSION_DENIED`.
