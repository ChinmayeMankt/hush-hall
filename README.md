# Hush Hall

A quiet virtual library where you take a numbered desk, write what you are studying, and focus next to other people without chat or feeds. Body doubling for students: presence without pressure, gentle Pomodoro breaks, and a seat you come back to.

**Live:** https://hush-hall.vercel.app

<!-- Demo GIF / screenshot goes here: ![Hush Hall demo](docs/demo.gif) -->

## Highlights

- **3D reading hall** with anime VRM characters at numbered desks (react-three-fiber + @pixiv/three-vrm), optional walk-around mode, and a light **2D desk grid** fallback when WebGL is unavailable.
- **Quiet presence**: real students and clearly labelled AI companions, silent nods, join requests the receiver accepts or declines, block / report / hide controls.
- **Ambient audio**: an original music playlist that loops in order, plus Web Audio rain, waves, fire and noise beds.
- **Study rooms with live voice** over LiveKit: consent first, muted by default, push to talk, never recorded.
- **Android app** as a Trusted Web Activity (`android/`), prepared for Google Play but not submitted.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript
- three.js, @react-three/fiber, @react-three/drei, @pixiv/three-vrm
- Supabase (Postgres with row level security, Realtime presence, anonymous guest sign-in)
- LiveKit (study-room voice)
- Vercel (hosting, preview deployments per branch)

## Repository layout

- `app/`: the Next.js app. See **[app/README.md](app/README.md)** for running it locally, the 3D hall, the music playlist, and deeper technical notes.
- `supabase/migrations/`: database schema and rules, applied in order (`0001_…` onwards).
- `supabase/tests/`: SQL checks for the migrations.
- `android/`: the Trusted Web Activity wrapper.
- `docs/`: product brief, stack, setup, assets and Play Store notes.

## Quick start

```bash
cd app
npm install
npm run dev   # http://localhost:3123 (demo mode with no env vars)
```

Copy `app/.env.example` to `app/.env.local` and fill it in to use a real Supabase project and LiveKit (see `docs/SETUP.md`).
