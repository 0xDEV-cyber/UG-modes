# UG MODS Football Quiz — Setup & Deployment Guide

## Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite.
- **Game Engine**: Pure, platform-independent TypeScript modules under `src/engine/` (`types.ts`, `quizEngine.ts`, `whatsappAdapter.ts`). Zero React or messaging-platform dependencies.
- **Active Cloud Persistence**: Firebase Authentication (Google Sign-In) & Cloud Firestore with hardened rules (`firestore.rules`).
- **Supabase SQL Blueprint**: A complete PostgreSQL schema with Row Level Security policies is provided in `docs/supabase_schema.sql` if you later self-host on Supabase.
- **Future WhatsApp Cloud API Integration**: `src/engine/whatsappAdapter.ts` defines the private 1:1 conversation contract (`handlePrivateMessage`). When you connect a WhatsApp Cloud API webhook, route inbound private messages directly into the same `quizEngine` scoring, question bank, and player database. Do not assume group API support.

## Local Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Run unit tests for the quiz engine:
   ```bash
   npx tsx --test src/engine/quizEngine.test.ts
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Deploying to Netlify
1. Push the repository to GitHub/GitLab.
2. In Netlify, create a new site from the repository:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
3. Add a SPA fallback redirect (already configured in `public/_redirects`: `/* /index.html 200`).
4. Add your Netlify domain under **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works on your live URL.

## Optional: Configuring Supabase
1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** and run `docs/supabase_schema.sql`.
3. Enable Google / Email providers in **Authentication → Providers**.
4. Implement a thin repository adapter matching the methods in `src/services/quizStore.ts` using `@supabase/supabase-js` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Important Disclaimer
Points, XP, levels, and achievement badges earned in **UG MODS Football Quiz** are strictly **recreational game scores** for fun and competition. They carry zero monetary value and cannot be redeemed for money, goods, or prizes.
