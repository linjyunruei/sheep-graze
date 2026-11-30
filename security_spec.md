# Firestore Security Specification — 《黃金嫩草保衛戰》線上多人連線

## 1. Data Invariants
1. **Room Identity & Ownership**: Every room `/rooms/{roomId}` must have a 6-character uppercase alphanumeric `roomCode` matching `{roomId}`, an immutable `hostUid` matching `request.auth.uid` on creation, and server-validated timestamps (`request.time`).
2. **Bounded Membership & Atomic Join**: `memberUids` is strictly bounded (`<= 18` players) and a new member can only join a `'waiting'` room by appending strictly `[request.auth.uid]` while atomically creating `/rooms/{roomId}/members/{request.auth.uid}` in the same write batch (`existsAfter`).
3. **Master Gate on All Subcollections**: Every subcollection write and single-doc read (`members`, `actions`, `playerSecrets`, `hostState`) verifies parent room state via `get(/databases/$(database)/documents/rooms/$(roomId))`.
4. **Terminal State Locking**: Once a room reaches `status == 'finished'`, no further updates to `/rooms/{roomId}` are permitted.
5. **No Secret Leakage**: Secret role assignments live exclusively in `/rooms/{roomId}/hostState/main` (host-only) and `/rooms/{roomId}/playerSecrets/{uid}` (owning player or host only). `publicState` on `/rooms/{roomId}` masks unrevealed roles until `GAME_OVER`.
6. **Verified Identity Only**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
7. **Query Enforcement**: Every `allow list` evaluates `resource.data` against `request.auth.uid` with zero `get()`/`exists()` calls.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified / Unauthenticated Room Create**: `request.auth == null` or `email_verified == false` attempting to create `/rooms/ABC123`.
2. **Host UID Spoofing**: User `attacker` creating `/rooms/ABC123` with `hostUid: "victim"`.
3. **Ghost Field / Shadow Create**: Creating `/rooms/ABC123` with an extra undeclared field `isAdminRoom: true`.
4. **Invalid Room Code ID Poisoning**: Creating `/rooms/invalid_1500_char_id...` failing `^[A-Z0-9]{6}$`.
5. **Client Timestamp Forgery**: Creating a room or action with `createdAt` set to a forged client timestamp instead of `request.time`.
6. **Non-Member Action Injection**: Outsider not in `room.memberUids` writing an action into `/rooms/ABC123/actions/act1`.
7. **Action Sender Spoofing**: Member A writing `/rooms/ABC123/actions/act2` with `senderUid: memberB`.
8. **Member List Scraping (`allow list` Bypass)**: Authenticated user running `getDocs(collection(db, 'rooms'))` without `array-contains` on `memberUids`.
9. **Secret Role Snooping**: Member A attempting `getDoc(doc(db, 'rooms', 'ABC123', 'playerSecrets', memberB))` or `hostState/main`.
10. **Non-Host GameState Hijack**: Non-host member attempting to update `publicState` or `status` on `/rooms/ABC123`.
11. **Post-Finish Mutation (Terminal State Breach)**: Host attempting to mutate `/rooms/ABC123` after `status == 'finished'`.
12. **Orphaned Join Without Member Doc**: Player appending their UID to `room.memberUids` without atomically creating `/rooms/ABC123/members/{uid}`.
