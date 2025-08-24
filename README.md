# Holiday Calculator — Wizard (Next.js + Tailwind)

A single-card wizard that asks where you want to go, your desired trip lengths and months, and proposes **one best date per destination** using **Zurich public holidays** + a **weather comfort heuristic**. Export each trip as **ICS**.

## Stack
- Next.js (App Router) + React 18
- Tailwind CSS
- framer-motion for subtle animations
- TypeScript

## Run locally
```bash
npm install
npm run dev
# open http://localhost:3000
```

## Deploy (Vercel)
1. Create a new public GitHub repo and push this folder.
2. Go to https://vercel.com/import and pick your repo.
3. Framework: **Next.js**, Root directory: **/**, Build command: `next build`, Output: `.next` (defaults).
4. Deploy.

## Notes
- Holidays are a small, inline list for **ZH 2025**; swap with a holiday API/library later.
- Scores = **60% weather** + **40% holiday fit**. Weather uses a simple month heuristic (replace with climate normals later).
- One best window per destination (closest to desired length, allowing ±1 day).
