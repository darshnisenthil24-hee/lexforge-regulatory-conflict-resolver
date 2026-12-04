# LexForge Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **User Profile Isolation**: `/users/{userId}` contains PII (`email`) and may only be read, created, or updated by `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`). Users cannot self-escalate `role` to `admin`.
2. **Corpus Document Ownership**: `/corpus_documents/{docId}` documents belong strictly to their creator (`userId == request.auth.uid`), with bounded plain-text statutory content (`<= 120,000` chars) and allowed jurisdictions.
3. **Compliance Analysis Integrity**: `/analyses/{analysisId}` records must carry immutable `userId` and `createdAt`, bounded `jurisdictions` list (1-5 items), and valid `status`/`verificationMode`/`riskLevel` enums. Once `status == 'archived'`, non-admin users cannot mutate substantive fields.
4. **Simulated Amendment Referential Integrity**: `/amendments/{amendmentId}` MUST reference an existing `/analyses/{analysisId}` owned by `request.auth.uid` (verified via `get()`), and `isHypothetical` MUST be `true`.
5. **Immutable Audit Trail**: `/audit_logs/{logId}` is strictly append-only (`allow create` only; `allow update, delete: if false`) scoped to `userId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Read `/analyses/a1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: Create `/analyses/a1` with `userId: "victim_uid"` while signed in as `"attacker_uid"` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role**: Create `/users/attacker_uid` with `role: "admin"` -> `PERMISSION_DENIED`.
4. **PII Cross-Tenant Read**: `get(/users/victim_uid)` while signed in as `"attacker_uid"` -> `PERMISSION_DENIED`.
5. **Blanket Collection Scraping**: `list(/analyses)` without `where("userId", "==", uid)` -> `PERMISSION_DENIED`.
6. **Shadow Ghost Field Injection**: Create `/corpus_documents/d1` with extra `isSystemVerified: true` field -> `PERMISSION_DENIED`.
7. **ID Poisoning (1.5KB Document ID)**: Create `/analyses/<1500-char-id>` -> `PERMISSION_DENIED`.
8. **Invalid Characters in ID**: Create `/analyses/../../etc/passwd` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create `/analyses/a1` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Owner Reassignment on Update**: Update `/analyses/a1` changing `userId` -> `PERMISSION_DENIED`.
11. **Non-Hypothetical Amendment Spoofing**: Create `/amendments/m1` with `isHypothetical: false` -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Update or delete `/audit_logs/l1` by owner -> `PERMISSION_DENIED`.
