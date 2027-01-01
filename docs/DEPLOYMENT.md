# UG MODS Football Quiz — Setup & Deployment Guide

## Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite.
- **Game Engine**: Pure, platform-independent TypeScript modules under `src/engine/` (`types.ts`, `quizEngine.ts`, `phoneAuth.ts`, `whatsappAdapter.ts`). Zero React or messaging-platform dependencies.
- **Authentication**: **Firebase Phone Authentication** (6-digit SMS OTP with reCAPTCHA verification). Defaults to Ugandan (`+256`) numbers while supporting international E.164 phone numbers. Google Sign-In has been removed.
- **Database & Security**: Cloud Firestore with hardened rules in `firestore.rules` (enforcing `phone_number` verification, strict PII isolation of phone numbers on `users/{uid}`, zero PII on `publicProfiles/{uid}` and leaderboards, atomic username reservations on `usernames/{usernameLower}`, and terminal-state locking on `quizAttempts/{attemptId}`).
- **Supabase SQL Blueprint**: A complete PostgreSQL schema with Row Level Security policies is retained in `docs/supabase_schema.sql` if you later choose to self-host on Supabase.
- **Future WhatsApp Cloud API Integration**: `src/engine/whatsappAdapter.ts` defines the private 1:1 conversation contract (`handlePrivateMessage`). It is not wired to OTP delivery or any unofficial WhatsApp API.

## Required Firebase Console Setup (Phone Authentication)
1. Open the [Firebase Console](https://console.firebase.google.com/) and select project **`gen-lang-client-0962443866`**.
2. Go to **Authentication → Sign-in method** and enable **Phone**.
3. Go to **Authentication → Settings → Authorized domains** and make sure your localhost, preview domain, and production Netlify domain are listed.
4. *(Recommended for testing without SMS charges)* Under **Authentication → Sign-in method → Phone → Phone numbers for testing**, add test numbers such as `+256772123456` with a fixed 6-digit code like `123456`.
5. For real SMS delivery in production, ensure your Firebase project has a billing plan (Blaze) enabled and check SMS region policy allowlists (including Uganda `+256`).

## Authorizing an Admin Account
Admin access is strictly enforced by Firestore security rules via `/admins/{uid}`:
1. Sign in to the app with your admin phone number (6-digit SMS OTP).
2. Open the **Admin** page to view your Firebase Auth `uid`.
3. In Firebase Console → **Firestore Database** (database `ai-studio-b0b12114-cc42-4066-9a37-82c99163a03a`), create a document at `/admins/{uid}` with:
   - `uid` (string): exact Firebase Auth UID
   - `createdAt` (timestamp): current time
   - `phoneNumber` (string, optional): E.164 admin phone number
4. Reload the app — you now have access to Questions, Categories, Players, Statistics, and **Sync Starter Catalog**.

## Local Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Run unit tests for the quiz engine and phone auth helpers:
   ```bash
   npx tsx --test src/engine/quizEngine.test.ts src/engine/phoneAuth.test.ts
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
Because Firebase Phone Auth and Cloud Firestore run securely from the client SDK, the frontend deploys directly as a static site on Netlify:
1. Push the repository to GitHub/GitLab.
2. In Netlify:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
3. `public/_redirects` already configures SPA fallback (`/* /index.html 200`).
4. Add your Netlify domain to **Firebase Console → Authentication → Settings → Authorized domains**.

## Important Disclaimer
Points, XP, levels, and achievement badges earned in **UG MODS Football Quiz** are strictly **recreational game scores** for fun and competition. They carry zero monetary value and cannot be redeemed for money, goods, or prizes.
