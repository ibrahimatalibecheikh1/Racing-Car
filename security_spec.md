# Security Specification — Racing Car 2027 Cloud Save & Leaderboard

## 1. Data Invariants
1. **Owner-Only Cloud Save**: `/saves/{userId}` can ONLY be read, created, updated, or deleted when `request.auth != null`, `request.auth.token.email_verified == true`, `isValidId(userId)`, and `request.auth.uid == userId`.
2. **Public Non-PII Leaderboard**: `/leaderboard/{userId}` stores ZERO PII (no email, phone, photo URL, or address). Anyone can read public entries (`resource.data.isPublic == true`), while writes strictly require `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
3. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` can NEVER be modified on update. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Strict Field Allowlisting**: Every write rejects ghost/shadow fields via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
5. **Bounded Types & Sizes**: Every string enforces `.size()` limits; every numeric counter enforces sensible bounds; every array enforces `.size() <= MAX` and checks element 0 type when non-empty.

## 2. The "Dirty Dozen" Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Unauthenticated write to `/saves/alice` (no auth).
2. Unverified email write to `/saves/alice` (`email_verified: false`).
3. Cross-user read: Bob reading `/saves/alice`.
4. Identity spoofing: Bob creating `/saves/bob` with `ownerId: "alice"`.
5. Shadow field injection: Alice updating `/saves/alice` with `isAdmin: true`.
6. Timestamp tampering: Alice creating `/saves/alice` with client timestamp `createdAt` != `request.time`.
7. Immutable `ownerId` overwrite on `/leaderboard/alice` update.
8. Private/unflagged leaderboard list bypass (`isPublic: false` on create).
9. Oversized ID injection (`userId` > 128 chars or containing invalid chars).
10. Array poisoning: `ownedCarIds` array with > 24 items or non-string element `[0]`.
11. Negative/overflow numeric poisoning: `coins: -100` or `coins: 999999999`.
12. Cross-user delete: Bob deleting `/leaderboard/alice`.
