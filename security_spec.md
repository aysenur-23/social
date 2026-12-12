# Kare Stüdyo — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document across `projects`, `brandTemplates`, `contentItems`, `performanceLogs`, and `competitorProfiles` MUST belong to a verified authenticated user (`request.auth.token.email_verified == true`) with `ownerId == request.auth.uid`.
2. Child entities (`brandTemplates`, `contentItems`, `performanceLogs`, `competitorProfiles`) MUST reference an existing parent `projectId` owned by `request.auth.uid` on creation (Master Gate).
3. `ownerId`, `projectId`, and `createdAt` are strictly immutable after creation.
4. `createdAt` and `updatedAt` MUST strictly equal `request.time` (server timestamps).
5. Published `contentItems` (`status == 'published'`) are terminal-locked against client mutations.
6. Every document ID MUST pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). Every string and array enforces explicit `.size()` boundaries.
7. List queries MUST enforce `resource.data.ownerId == request.auth.uid` without `get()`/`exists()` inside `allow list`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Read/Write**: Read `/projects/p1` with `auth = null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/projects/p1` with `email_verified = false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Create `/projects/p1` with `ownerId: "victim_uid"` while signed in as `"attacker_uid"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create `/projects/p1` with extra ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Create `/projects/<200-char-junk-id>` -> `PERMISSION_DENIED`.
6. **Orphaned Child Record**: Create `/contentItems/c1` pointing to a non-existent or another user's `projectId` -> `PERMISSION_DENIED`.
7. **Cross-Tenant List Scraping**: List `/contentItems` without matching `ownerId == request.auth.uid` -> `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Update `/contentItems/c1` changing `projectId` or `ownerId` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create `/projects/p1` with client-forged `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Terminal State Mutation**: Update `/contentItems/c_published` where `existing().status == 'published'` -> `PERMISSION_DENIED`.
11. **Value Poisoning**: Update `/contentItems/c1` setting `status: 12345` or oversized 300KB string in `title` -> `PERMISSION_DENIED`.
12. **Array Overflow**: Create `/contentItems/c1` with > 25 hashtags or > 10 scenes -> `PERMISSION_DENIED`.
