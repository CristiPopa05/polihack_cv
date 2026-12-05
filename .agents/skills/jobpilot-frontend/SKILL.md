---
name: jobpilot-frontend
description: >-
  Mobile-first PWA frontend implementation guide, 60-30-10 warm tactile design
  system, shadcn (JS-only) setup, Cloudflare Workers API integration, mobile
  testing (QR/Tunnel), and Git workflow for JobPilot AI. Activate whenever
  building, styling, wiring API calls, testing, or deploying any frontend
  screen or component in `frontend/`.
---

# JobPilot AI — Frontend Mobile-First Skill (PWA)

Procedural guide for the **Frontend (Mobile-First / PWA)** role on **JobPilot AI**, tailored for **Antigravity IDE on Windows (PowerShell)**.

Works alongside active global skills:
- `caveman` — concise prompts, surgical file edits, zero fluff.
- `frontend-design` — airy, cohesive, anti-generic-AI visual craft.
- `shadcn` — accessible components configured strictly for JavaScript (`tsx: false`).
- `vercel-react-best-practices` — lean rendering, no unnecessary re-renders, strict separation between UI and API calls.

---

## 1. Non-Negotiable Tech Stack

| Concern | Standard | Forbidden |
| :--- | :--- | :--- |
| Language | **JavaScript only (`.js`, `.jsx`)** | TypeScript (`.ts`, `.tsx`), `tsconfig` migrations |
| Framework | **React + Vite** (mobile-first web / PWA) | Expo Go, React Native, Next.js SSR |
| Styling | **Tailwind CSS** | Inline style sprawl, heavy CSS frameworks |
| UI Kit | **shadcn/ui** (`"tsx": false` in `components.json`) | Extra UI libraries (MUI, AntD, Chakra) without approval |
| Icons | **`lucide-react`** (consistent rounded strokes) | Mixed icon packs |
| Motion | Short CSS transitions (`150ms–200ms`) + optional light `framer-motion` | Heavy/sluggish animations |
| Backend API | Plain `fetch` in `frontend/src/services/api.js` via `import.meta.env.VITE_API_URL` (Cloudflare Workers + manual SQL) | Supabase SDK, Firebase SDK, BaaS client libs |

> **Scaffold Note:** If the repo still contains empty `.ts`/`.tsx` placeholders from initial scaffolding, convert your owned frontend files to `.js`/`.jsx` (or verify with teammates before removing empty `tsconfig.json`) and never introduce TypeScript syntax.

---

## 2. UI/UX Direction (Anti-Generic AI)

**Reference apps:** Duolingo, Playtomic, Glovo, Wolt, Geotrivia.

1. **True Mobile-First (`360px–430px`):**
   - Single-column layout; wrap the main app shell in `max-w-md mx-auto min-h-dvh` on desktop so it feels native on mobile and centered on desktop.
   - Keep primary CTAs and navigation inside the **thumb zone** (sticky bottom bar or fixed bottom CTA with safe bottom padding).
   - Minimum tap target: **`44px–48px`** height/width on all interactive controls.
2. **One Clear Primary Action per Screen:**
   - Zero cluttered dashboards. Every screen guides the user to the single obvious next step.
3. **Anti-Generic AI Aesthetic:**
   - **NEVER** use dark black backgrounds with purple/neon glows, harsh "AI sparkle" gradients, glassmorphism clutter, or robotic copy.
4. **Immediate Tactile Feedback:**
   - Top progress bar during CV Builder steps.
   - Clear selected state on job cards (primary border + tint).
   - Snappy `150ms–200ms` transitions and physical 3D press feedback on main buttons.

---

## 3. Color System — 60-30-10 (NO `#FFFFFF`, NO `#000000`)

Define these CSS custom properties in `frontend/src/index.css` and map them in Tailwind. **Never use pure white (`#FFFFFF` / `bg-white`) or pure black (`#000000` / `text-black`).**

### 60% — Warm Neutral Surfaces & Text
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F6F3EC` | Main page background (warm off-white beige) |
| `--bg-surface` | `#FAF8F3` | Cards, sheets, modals, button light text |
| `--bg-muted` | `#EAE5D9` | Inputs, secondary pills, inactive chips |
| `--border-subtle` | `#DDD6C7` | Card/input 1px borders, dividers |
| `--text-primary` | `#262522` | Headings, body copy (warm charcoal) |
| `--text-secondary` | `#66625A` | Captions, metadata, helper labels (taupe) |

### 30% — Product Primary Color (Locked: Option B — Soft Indigo)
Use **Option B — Soft Indigo** across the entire product (navigation, active tabs, progress bars, selected card borders, focus rings):
- `--color-primary`: **`#4F63B8`** (Soft Indigo)
- `--color-primary-shadow`: **`#39498E`** (3D bottom border / pressed edge)

### 10% — Purposeful Accents (CTAs, Scores, Badges)
| Role | Hex | 3D Border | Usage |
| :--- | :--- | :--- | :--- |
| **Warm Orange** | `#F07B3F` | `#C65D28` | Primary CTA ("Aplică automat", "Continuă") |
| **Amber** | `#E9A93B` | `#BE8320` | High match score highlight (`80%+`), achievements |
| **Coral** | `#E56B6F` | `#BD4D51` | Alerts, errors, destructive/secondary actions |
| **Sky Blue** | `#5B9BD5` | `#3E78AD` | Info states, "În așteptare" status |
| **Lavender** | `#8E7CC3` | `#6D5BA1` | AI actions, CV tailoring / naturalization badges |

---

## 4. Typography & Tactile Component Patterns

### Typography (Google Fonts in `frontend/index.html`)
- **Headings:** `Plus Jakarta Sans` or `Nunito` (bold, friendly, tight tracking).
- **Body & Inputs:** `Inter` or `DM Sans`, **minimum `15px–16px` (`text-base`)** on inputs and body on mobile to prevent iOS Safari auto-zoom.

### 3D Tactile Button (Duolingo Style)
Use for all primary and high-emphasis buttons (`rounded-2xl`, `min-h-[48px]`):
```jsx
<button
  type="button"
  className="w-full min-h-[48px] rounded-2xl bg-[#F07B3F] text-[#FAF8F3] font-bold px-5 py-3 border-b-4 border-[#C65D28] active:border-b-0 active:translate-y-1 transition-all duration-150"
>
  Aplică automat la joburile selectate
</button>
```

### Job Card (Glovo / Playtomic Style)
- Surface `#FAF8F3`, `rounded-3xl`, `border border-[#DDD6C7]` (or `border-2 border-[var(--color-primary)]` when selected).
- Top row: role title + company + colored Match Score badge (e.g., `87% Match`).
- Middle: 2–3 concise match reasons / matched skill pills.
- Bottom: quick details trigger + clear select toggle (`min-h-[44px]`).

### Interactive CV Builder (Duolingo / Geotrivia Style)
- One focused question per step with a top progress bar (`var(--color-primary)`).
- Quick-answer chips (`rounded-full`, `bg-[#EAE5D9]`, `min-h-[44px]`) + clean text input (`bg-[#EAE5D9] border border-[#DDD6C7] text-[#262522] text-base`).
- Sticky thumb-zone **"Continuă"** button at the bottom.

---

## 5. JobPilot AI Screen Flow & API Contract

Keep all HTTP logic isolated in `frontend/src/services/api.js` using `import.meta.env.VITE_API_URL` and JWT `Authorization: Bearer <token>`.

1. **Auth (`/auth`)** — Clean 2-click Email/Password Login & Sign Up (`POST /api/auth/login`, `POST /api/auth/register`).
2. **CV Hub / Onboarding (`/`)** — Binary prompt *"Ai deja un CV?"*:
   - **Da -> Upload PDF/DOCX** (`POST /api/cv/upload`).
   - **Nu -> CV Builder în 3 minute** (`POST /api/cv/interview/message`, `POST /api/cv/interview/finalize`).
   - Structured Master CV preview (`GET/PUT /api/cv/me`) + CTA **"Găsește joburi potrivite"**.
3. **Job Feed (`/jobs`)** — Cards sorted by `% Match` with matched/missing skill chips and multi-select (`POST /api/jobs/search`, `GET /api/jobs`, `GET /api/jobs/{job_id}`). Sticky bottom bar: *"X joburi selectate — Personalizează CV"*.
4. **Tailor & Quick Preview (`/tailor`)** — Per-job tailored, natural, ATS-friendly CV preview, Before -> After score, changelog, PDF download (`POST /api/tailor/generate`, `GET /api/tailor`, `POST /api/tailor/{id}/refine`, `GET /api/tailor/{id}/pdf`).
5. **Auto-Apply & Status (`/applications` or integrated step in `/tailor`)** — Cover email quick preview + big CTA **"Aplică automat la joburile selectate"** (`POST /api/applications/draft`, `POST /api/applications/apply`) and status pills (`Trimis`, `În așteptare`, `Interviu` via `GET /api/applications`, `PATCH /api/applications/{id}`).

Check `PROJECT_BLUEPRINT.md` Sections 5, 6, and 12 for exact JSON payload schemas.

---

## 6. Setup, Mobile Testing & Deployment (Windows PowerShell)

### shadcn/ui Setup (JS-only)
Ensure `frontend/components.json` has `"tsx": false` before adding components:
```powershell
npx shadcn@latest add button card badge progress input dialog
```

### Local Network Phone Testing (QR Code)
1. Install and configure `vite-plugin-qrcode` in `frontend/vite.config.js`.
2. Start dev server exposed on LAN:
```powershell
npm run dev -- --host
```
3. Scan the QR code printed in PowerShell from the phone on the same Wi-Fi.

### External / 4G Testing (Cloudflare Tunnel)
```powershell
cloudflared tunnel --url http://localhost:5173
```

### Production Deploy (Cloudflare Pages)
- **Root directory:** `frontend`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:** `VITE_API_URL` (Cloudflare Workers API URL)

---

## 7. Git Hygiene & Team Boundaries

- Always work on your own frontend branch (e.g., `armean_frontend_v1`, `feat/frontend-ui`), **never** commit directly to `main`.
- Before starting work and before pushing:
```powershell
git fetch origin
git pull --rebase origin main
```
- **NEVER** modify teammates' files in `backend/` or Cloudflare Workers folders.
- Document any requested API payload or route changes in one shared place before assuming they exist on the backend.

---

## 8. Pre-Commit Verification Checklist

Before finishing any UI task, verify:
- [ ] Zero `.ts`/`.tsx` files or TypeScript syntax introduced in frontend code.
- [ ] Zero `#FFFFFF`, `#fff`, `bg-white`, `text-white`, `#000000`, `#000`, `bg-black`, `text-black` in components/CSS.
- [ ] Layout tested at `375px` mobile width (`max-w-md mx-auto` shell, no horizontal scroll, tap targets `>= 44px`).
- [ ] Primary buttons use tactile 3D classes (`rounded-2xl min-h-[48px] border-b-4 active:border-b-0 active:translate-y-1`).
- [ ] All API requests go through `frontend/src/services/api.js` using `import.meta.env.VITE_API_URL`.
- [ ] `npm run build` succeeds cleanly in `frontend/`.
