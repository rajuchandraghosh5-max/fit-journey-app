# RAJ FIT JOURNEY — Payload-First Security Specification

## 1. Data Invariants
1. **Strict Role Separation**: Only the verified Trainer (`rajuchandraghosh5@gmail.com` with `email_verified == true` or a record in `/admins/{uid}`) may read/write all client records, assign `coachingPrograms`, assign `dietPlans`, mutate `exercises`, or upgrade user `role` / `subscriptionStatus`.
2. **Self-Assigned Role Prevention**: During `/users/{userId}` creation by a non-trainer, `role` MUST be `'general_user'` and `subscriptionStatus` MUST be `'free'`. Users can never self-elevate to `'trainer'` or `'coaching_client'`.
3. **Personal Coaching Data Isolation**: A coaching client can only `get` or `list` documents in `/coachingPrograms`, `/dietPlans`, and `/clients` where `clientId == request.auth.uid` (or `linkedUserId == request.auth.uid`).
4. **General User Isolation**: A general user can only `get`, `list`, `create`, `update`, or `delete` their own `/selfWorkouts`, `/workoutLogs`, `/progressLogs`, `/personalGoals`, and `/coachingInquiries` (`userId == request.auth.uid`).
5. **Temporal & Immutability Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on updates. `updatedAt` must equal `request.time` on writes. Ownership keys (`uid`, `userId`, `trainerId`) are immutable after creation.
6. **Terminal State Locking**: Completed `/workoutLogs` (`status == 'completed'`) and achieved `/personalGoals` (`status == 'achieved'`) cannot be mutated by non-trainers.
7. **Strict Keys & Volumetric Guards**: Every collection validates `hasAll` + `hasOnly` on creation, `affectedKeys().hasOnly(...)` on update, `isValidId()` on single-document IDs, `.size()` bounds on every string and array, and valid numeric ranges.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Elevation to Trainer on Signup** (`POST /users/attacker_uid`): `{ role: "trainer", subscriptionStatus: "active", ... }` -> MUST return `PERMISSION_DENIED`.
2. **Privilege Escalation via Profile Update** (`PATCH /users/user_uid`): `{ role: "coaching_client" }` -> MUST return `PERMISSION_DENIED`.
3. **Shadow Field Injection** (`PATCH /users/user_uid`): `{ displayName: "Alex", isVerifiedAdmin: true }` -> MUST return `PERMISSION_DENIED`.
4. **Cross-Client Coaching Plan Exfiltration** (`GET /coachingPrograms/prog_other` as `user_a` when `clientId == "user_b"`) -> MUST return `PERMISSION_DENIED`.
5. **Client Self-Modifying Assigned Diet Plan** (`PATCH /dietPlans/diet_1` as `coaching_client`) -> MUST return `PERMISSION_DENIED`.
6. **Unverified Admin Email Spoof** (`GET /clients/client_1` with `email: "rajuchandraghosh5@gmail.com", email_verified: false`) -> MUST return `PERMISSION_DENIED`.
7. **Identity Spoofing in Workout Log** (`POST /workoutLogs/log_1` as `user_a` with `userId: "user_b"`) -> MUST return `PERMISSION_DENIED`.
8. **Backdated Timestamp Tampering** (`POST /progressLogs/entry_1` with `createdAt: Timestamp(2020-01-01)`) -> MUST return `PERMISSION_DENIED`.
9. **ID Poisoning Attack** (`PUT /selfWorkouts/<200-char-invalid-chars>`) -> MUST return `PERMISSION_DENIED`.
10. **Denial-of-Wallet Oversized Payload** (`POST /coachingInquiries/inq_1` with `message` > 1000 chars) -> MUST return `PERMISSION_DENIED`.
11. **Terminal State Mutation** (`PATCH /personalGoals/goal_done` where `existing.status == "achieved"` as non-trainer) -> MUST return `PERMISSION_DENIED`.
12. **Unscoped List Scraping** (`LIST /progressLogs` without `where("userId", "==", request.auth.uid)`) -> MUST return `PERMISSION_DENIED`.
