# UG MODS Football Quiz — Security Specification

## 1. Data Invariants
1. Every document ID in single-document reads/writes matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
2. Private PII (`email`) lives strictly in `/users/{uid}` and is readable only by its owner or an authorized administrator.
3. Public leaderboard records live in `/publicProfiles/{uid}` and contain zero PII.
4. Players can never self-assign `role: "admin"` or create documents in `/admins/{uid}`.
5. Admin access requires both `request.auth.token.email_verified == true` for the bootstrapped admin email (`arigyewisdom7@gmail.com`) or membership in `/admins/{uid}`.
6. Only administrators can create, edit, deactivate, or delete `/categories`, `/questions`, `/levels`, or `/badges`.
7. Completed `/quizAttempts/{attemptId}` records are immutable once written (`status: "completed"`) to prevent duplicate scoring from repeated submissions (only admins may intervene if corrections are needed).
8. Player scores in `/publicProfiles/{uid}` cannot exceed sane per-submission increments (`totalPoints` delta bounded to `<= 200` per quiz attempt, matching max 20 questions x 10 pts) and can never decrease by client tampering.
9. All `createdAt` / `updatedAt` / `unlockedAt` timestamps must equal `request.time`.
10. Every `create` payload passes both `hasAll` and `hasOnly` key checks; every `update` action branch enforces `diff().affectedKeys().hasOnly(...)`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-Admin Registration**: `POST /users/u1` with `{ role: "admin", ... }` -> DENIED.
2. **Unverified Admin Email Spoof**: Request with `email: "arigyewisdom7@gmail.com"`, `email_verified: false` -> DENIED.
3. **Shadow Ghost Field**: `POST /publicProfiles/u1` adding `{ isVerified: true }` -> DENIED.
4. **Cross-User PII Read**: User `u2` reading `/users/u1` -> DENIED.
5. **Blanket User List Scraping**: User `u2` listing `/users` -> DENIED.
6. **Duplicate Quiz Rescore**: Updating `/quizAttempts/u1_sess1` after `status == "completed"` -> DENIED.
7. **Forged Score Jump**: Updating `/publicProfiles/u1` jumping `totalPoints` by `+10000` in one write -> DENIED.
8. **Forged Question Edit**: Non-admin updating `/questions/q1` `correctIndex` -> DENIED.
9. **ID Poisoning**: Creating `/questions/` with 200-char ID or invalid chars `../../evil` -> DENIED.
10. **Client-Spoofed Timestamp**: Creating `/quizAttempts/u1_s1` with `createdAt: "2020-01-01T00:00:00Z"` -> DENIED.
11. **Value Poisoning**: Updating `/publicProfiles/u1` with `bio` as a 50KB string or boolean -> DENIED.
12. **Impersonated Achievement**: User `u2` writing `/playerAchievements/u1_first_win` with `uid: "u1"` -> DENIED.
