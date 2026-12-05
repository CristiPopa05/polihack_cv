---
description: Non-negotiable mobile-first frontend rules, 60-30-10 warm color palette, JS-only stack, and team Git boundaries for JobPilot AI.
---

# JobPilot AI — Frontend Mobile-First Rules

Apply these rules strictly whenever creating, editing, or reviewing files under `frontend/`.

1. **JavaScript Only (NO TypeScript):**
   - Generate exclusively `.js` and `.jsx` files. Never write TypeScript types, interfaces, generics, or `.ts`/`.tsx` files.
   - Configure `shadcn/ui` with `"tsx": false` in `components.json`.

2. **True Mobile-First PWA (`360px–430px`):**
   - Design for single-column mobile screens first; constrain the desktop shell with `max-w-md mx-auto`.
   - Enforce minimum `44px–48px` tap targets on all buttons, chips, and interactive rows.
   - Place primary CTAs in the thumb zone (sticky bottom bar / fixed bottom button) with one clear primary action per screen.
   - Keep mobile body/input font size at least `15px–16px` (`text-base`) to avoid iOS Safari auto-zoom.

3. **60-30-10 Warm Color Palette (NO `#FFFFFF` and NO `#000000`):**
   - Never use pure `#FFFFFF`, `#fff`, `bg-white`, `text-white`, `#000000`, `#000`, `bg-black`, or `text-black`.
   - Never use generic dark-mode AI aesthetics (black + neon purple glow, harsh gradients, AI sparkles).
   - **60% Neutrals:** Canvas `#F6F3EC`, Cards/Surface `#FAF8F3`, Inputs `#EAE5D9`, Borders `#DDD6C7`, Primary Text `#262522`, Secondary Text `#66625A`.
   - **30% Primary (Locked — Soft Indigo):** `#4F63B8` (3D border: `#39498E`).
   - **10% Accents:** CTA Orange `#F07B3F` (`#C65D28`), Amber `#E9A93B` (`#BE8320`), Coral `#E56B6F` (`#BD4D51`), Sky Blue `#5B9BD5` (`#3E78AD`), Lavender `#8E7CC3` (`#6D5BA1`).

4. **Tactile Duolingo-Style Components:**
   - Primary buttons MUST use rounded 3D press styling: `rounded-2xl min-h-[48px] font-bold border-b-4 active:border-b-0 active:translate-y-1 transition-all`.
   - Job cards use `#FAF8F3`, `rounded-3xl`, `1px solid #DDD6C7`, match score badge, and clear selection border in the primary color.
   - Typography: `Plus Jakarta Sans` / `Nunito` for headings; `Inter` / `DM Sans` for body.

5. **Minimal Dependencies & Isolated API Layer:**
   - Use only `shadcn/ui` (JS), Tailwind CSS, and `lucide-react` (plus `framer-motion` only if needed for light `150ms–200ms` transitions). Do not install extra UI libraries or BaaS SDKs (no Supabase/Firebase client SDKs).
   - Isolate all backend calls (`fetch` to Cloudflare Workers / team API) inside `frontend/src/services/api.js` using `import.meta.env.VITE_API_URL`.

6. **Concise Edits & Teammate File Boundaries:**
   - Keep replies and edits terse and targeted (compatible with the `caveman` skill).
   - Never modify teammates' files in `backend/` or Workers folders, and avoid unrequested refactors outside the current frontend task.
   - Follow Windows PowerShell syntax (no `&&` chaining) and stay on the frontend feature branch (never push directly to `main`).
