# UG MODS Football Quiz — Setup & Deployment Guide

## Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite.
- **Game Engine**: Pure, platform-independent TypeScript modules under `src/engine/` (`types.ts`, `quizEngine.ts`, `emailAuth.ts`, `whatsappAdapter.ts`). Zero React or messaging-platform dependencies.
- **Authentication**: **Firebase Email & Password Authentication** (free tier — no billing required, no Google Sign-In). Includes Sign In, Registration with unique username, Forgot Password reset emails, and optional Email Verification.
- **Database & Security**: Cloud Firestore with hardened rules in `firestore.rules`:
  - Private `email` is isolated inside `users/{uid}` and never exposed on `publicProfiles/{uid}` or leaderboards.
  - Unique username reservations enforced on `usernames/{usernameLower}`.
  - Quiz attempts locked on creation (`quizAttempts/{attemptId}`) to prevent duplicate scoring.
  - Administrator access strictly requires a verified email (`email_verified == true`) plus bootstrap admin email or `/admins/{uid}` document.
- **Supabase SQL Blueprint**: A PostgreSQL schema with Row Level Security policies is retained in `docs/supabase_schema.sql` if you later self-host on Supabase.
- **Future WhatsApp Cloud API Integration**: `src/engine/whatsappAdapter.ts` defines the private 1:1 conversation contract (`handlePrivateMessage`).

## Firebase Setup (Email/Password — Free Tier)
1. In [Firebase Console](https://console.firebase.google.com/) for project **`gen-lang-client-0962443866`**, open **Authentication → Sign-in method**.
2. Confirm **Email/Password** is **Enabled** and **Google** (and **Phone** if not needed) are **Disabled**.
3. Under **Authentication → Settings → Authorized domains**, make sure your preview domain, `localhost`, and Netlify production domain are listed.

## Authorizing an Admin Account
- Sign in using Email/Password with `arigyewisdom7@gmail.com` (bootstrap admin), click **Send Verification Email**, verify your inbox link, then click **I Have Verified — Check Again** on the **Admin** page.
- To add another admin later, create a document at `/admins/{uid}` in Firestore (`ai-studio-b0b12114-cc42-4066-9a37-82c99163a03a`) with `uid` (string) and `createdAt` (timestamp) for that user's verified email account.

## Local Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Run unit tests:
   ```bash
   npx tsx --test src/engine/quizEngine.test.ts src/engine/emailAuth.test.ts
   ```
3. Start the dev server (port 3000):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Deploying to Netlify
1. Push the repository to GitHub/GitLab.
2. Build command: `npm run build` | Publish directory: `dist`.
3. `public/_redirects` already provides SPA fallback (`/* /index.html 200`).
4. Add your Netlify domain to **Firebase Console → Authentication → Settings → Authorized domains**.

## Important Disclaimer
Points, XP, levels, and achievement badges earned in **UG MODS Football Quiz** are strictly **recreational game scores** for fun and competition. They carry zero monetary value and cannot be redeemed for money, goods, or prizes.
