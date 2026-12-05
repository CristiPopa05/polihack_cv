# PoliHack AI Career Copilot — Multi-Agent Project Blueprint

> **Backend MVP override (2026-12-05):** The current user request supersedes the older backend stack, contracts and agent ownership plan below. The implemented backend uses FastAPI/Pydantic v2, official Anthropic `AsyncAnthropic` (`claude-haiku-5-5` by default), forced tool outputs, and atomic JSON storage rather than SQLAlchemy/Gemini/JWT. Current public schemas live in `backend/app/schemas/{cv,job,tailor}.py`; orchestration in `app/agents.py`, storage in `app/storage.py`, SDK integration in `app/services/llm_client.py`, and configuration in `app/core/config.py`. `backend/main.py` is a compatibility entry point. The current routes are `/health`, `/api/interview`, `/api/tailor-job`, `/api/answer-questions`, `/api/dashboard/{user_id}`, `POST /api/cv/import` (CV text), `POST /api/cv/upload` (PDF/DOCX/TXT) and `PUT /api/cv/profile` (structured JSON). Existing CVs are imported into the same master profile used for per-job tailoring. Public JSON Schemas/OpenAPI and examples are exported in `backend/contracts/` and `backend/examples/`. Refer to `backend/README.md` and Swagger for the active API. The React/Vite frontend from commit `38e2bfe` on `main` is integrated with this backend on `laza_backend`. See `frontend/README.md` for current adapters, setup and tests. Optional profile `summary`/`links` and experience `kind` preserve UI data. Real authentication, live job discovery, PDF generation and external application submission remain future modules; local demo sessions/catalogue are explicitly labeled. CV parsing/upload, AI interview, manual editing, tailoring and application answers use the real API. Sections below describe the earlier, broader product plan and are not the current implementation contract.

> **Purpose of this document:** Single Source of Truth for a team of AI coding agents (and human teammates) building the **AI CV & Job-Matching Copilot** from the scaffolded empty repository. Every agent MUST read this entire specification before writing code, respect the **Canonical Data Contracts**, and only modify files inside its assigned **Ownership Boundary**.

---

## 1. Product Vision & Core User Flow

Build an AI-powered career web application with an **ultra-simple, low-friction UI** that takes a user from zero (or an old CV) to **job-specific, ATS-optimized tailored CVs** in minutes.

### End-to-End Flow

1. **Simple Authentication (`/auth`)**
   - Minimal sign-up / log-in screen (Email + Password, JWT-based session).
   - No bloated onboarding forms — immediately redirects to the Main Workspace.

2. **Main Hub — Master CV Creation (`/`)**
   - Two equal, crystal-clear entry paths:
     - **Path A — Upload or Paste Existing CV**: Upload a `.pdf` / `.docx` / `.txt` or paste raw text. AI extracts and normalizes everything into a structured **Master CV**.
     - **Path B — Guided AI Interview (Preliminary Questions)**: A conversational AI career coach asks smart, adaptive preliminary questions (1–2 questions at a time) to build the user's Master CV from scratch (target role, experience, projects, quantifiable impact, tech stack, education, languages, preferences).
   - Once built or parsed, the user reviews/edits their **Master CV** in a live structured preview and clicks **"Find Matching Jobs"**.

3. **AI Job Discovery & Match Scoring (`/jobs`)**
   - The backend searches job platforms / job APIs (with graceful fallback to curated/mocked realistic listings if external API keys aren't configured in dev/demo) based on the user's target roles, skills, location, and work-mode preference.
   - For every retrieved job description (JD), the **Match Engine** computes a **0–100% Match Score** with a transparent breakdown:
     - Matched hard skills & tools
     - Missing skills / gaps
     - Role/seniority & location fit
     - Concise 1–2 sentence *"Why this fits you"* summary
   - Jobs are listed sorted by Match Score descending. The user can inspect any JD breakdown and **select one or more jobs** (checkboxes / multi-select) for tailoring.

4. **Per-Job Tailored CV Generation (`/tailor`)**
   - For each selected job, the **CV Tailoring Agent** takes the user's **Master CV** + the exact **Job Description** and generates a **job-specific Tailored CV**:
     - Rewrites the **Professional Summary** to mirror the target role & company focus.
     - Reorders and emphasizes the most relevant experience & projects.
     - Reframes bullet points using the JD's exact keywords and domain terminology **without inventing fake experience**.
     - Computes **Before vs. After Match Score** and lists a clear **Tailoring Changelog** (what changed and why).
   - The user can inspect the side-by-side comparison, request quick refinements via chat (e.g., *"Make it fit on 1 page"* or *"Emphasize my Python/FastAPI project more"*), and **export as a clean, ATS-friendly PDF**.

---

## 2. CV Engineering Rules (Mandatory AI System Knowledge)

All AI agents (`cv_parser`, `cv_interviewer`, `cv_tailor`, `pdf_generator`) MUST enforce these industry-standard CV principles:

1. **Strict Anti-Hallucination Policy (Truthfulness First)**
   - **NEVER** fabricate companies, job titles, degrees, dates, certifications, or metrics.
   - Only reframe, reorder, condense, or highlight skills and accomplishments already supported by the Master CV (or explicitly confirmed by the user during the interview).
   - If a job requires a skill the user does not have, list it in `missing_skills` — do **not** silently inject it into the CV.

2. **Impact-Driven Bullet Points (XYZ / STAR Formula)**
   - Convert passive task descriptions (*"Worked on backend API"*) into impact bullets:
     - **Formula:** `Action Verb + What you built/did + Quantifiable Result/Metric (or concrete outcome) + Tools/Tech used`
     - Example: *"Built an asynchronous FastAPI ingestion pipeline handling 10k+ daily records, reducing processing latency by 35% using Redis and PostgreSQL."*
   - During the **Preliminary Interview**, if a user gives a vague answer (*"I made a website for school"*), the AI interviewer MUST ask a targeted follow-up to extract **tech stack, role, scope, and measurable impact** (users, speed, grade/award, automation saved).

3. **ATS-Friendly Structure & Formatting**
   - Single-column layout in the exported PDF (no multi-column tables, no skill rating bars/stars, no decorative icons/images that break ATS parsers, no profile photo by default unless requested).
   - Standard section headings: `Summary`, `Skills`, `Experience`, `Projects`, `Education`, `Certifications`, `Languages`.
   - Categorized skills (e.g., `Languages`, `Frameworks & Libraries`, `Cloud & DevOps`, `Databases`, `AI / ML`, `Tools`).
   - Target length: **1 page** for students/juniors/mid-level; max **2 pages** for senior profiles.

4. **Adaptive Preliminary Interview Strategy**
   - Do **not** dump a 15-question form in chat.
   - Run through progressive stages, tracking completeness (`0–100%`) in state:
     1. **Target & Identity**: Name, location, target role(s), seniority, preferred work mode (remote/hybrid/on-site), links (GitHub, LinkedIn, Portfolio).
     2. **Skills & Core Stack**: Primary languages, frameworks, tools, spoken languages.
     3. **Work Experience / Internships / Freelance**: Roles, timelines, key responsibilities + follow-ups for metrics/impact.
     4. **Projects (Crucial for Students/Hackathon Devs)**: 2–4 strong projects, problem solved, architecture/stack, live/GitHub link, impact.
     5. **Education & Achievements**: University, degree, expected/graduation year, hackathons, awards, certifications.
   - Stop asking once completeness reaches a solid baseline or the user clicks **"Finish & Build CV"**.

---

## 3. Tech Stack

| Layer | Technology | Why |
| :--- | :--- | :--- |
| **Frontend** | React 18 + TypeScript + Vite + Tailwind CSS + `lucide-react` | Fast HMR, zero SSR friction, clean component architecture |
| **Backend** | Python 3.11+ + FastAPI + Pydantic v2 + SQLAlchemy (SQLite default) | Native AI ecosystem, strict typed contracts, fast hackathon iteration |
| **Auth** | JWT (`PyJWT` / `python-jose`) + `passlib[bcrypt]` | Stateless, simple, zero external auth vendor setup required |
| **LLM Provider** | Google Gemini (`google-genai`) or OpenAI-compatible wrapper via `llm_client.py` | Structured JSON outputs + fast chat responses |
| **CV Parsing** | `pymupdf` (`fitz`) + `python-docx` | Reliable text extraction from uploaded PDF/DOCX files |
| **PDF Export** | `weasyprint` (HTML/CSS -> PDF) or `reportlab` fallback | Crisp, ATS-clean single-column PDF generation |
| **Job Discovery** | Pluggable adapters (`JSearch` / `Adzuna` / `Remotive` / `Arbeitnow` + deterministic mock fallback) | Works live with API keys AND never breaks during a hackathon demo |

---

## 4. Exact Repository Structure (Pre-Scaffolded Files)

All files below already exist as empty placeholders. **Do not rename or duplicate them without updating this blueprint.**

```text
polihack_cv/
├── PROJECT_BLUEPRINT.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py
│       ├── main.py                  # FastAPI app, CORS, router registration, DB init
│       ├── core/
│       │   ├── __init__.py
│       │   ├── config.py            # Pydantic Settings (.env loading)
│       │   ├── database.py          # SQLAlchemy engine, SessionLocal, Base, get_db
│       │   └── security.py          # Password hashing, JWT encode/decode, get_current_user
│       ├── models/
│       │   ├── __init__.py
│       │   └── db_models.py         # User, MasterCVRecord, InterviewSession, JobRecord, TailoredCVRecord
│       ├── schemas/
│       │   ├── __init__.py
│       │   ├── auth.py              # Register, Login, Token, UserOut
│       │   ├── cv.py                # MasterCV, ExperienceItem, ProjectItem, InterviewTurn
│       │   ├── job.py               # JobSearchRequest, JobListing, MatchBreakdown
│       │   └── tailor.py            # TailorRequest, TailoredCVResponse, RefineRequest
│       ├── api/
│       │   ├── __init__.py
│       │   ├── auth.py              # /api/auth/*
│       │   ├── cv.py                # /api/cv/* and /api/cv/interview/*
│       │   ├── jobs.py              # /api/jobs/*
│       │   └── tailor.py            # /api/tailor/*
│       └── services/
│           ├── __init__.py
│           ├── llm_client.py        # Unified async LLM client (JSON mode + chat mode + mock fallback)
│           ├── cv_parser.py         # PDF/DOCX/text -> MasterCV JSON
│           ├── cv_interviewer.py    # Conversational CV builder + completeness tracker
│           ├── job_search.py        # External job API adapters + normalization + demo dataset
│           ├── job_matcher.py       # Hybrid skill + semantic scoring & gap analysis
│           ├── cv_tailor.py         # JD-driven CV rewriting + before/after score + changelog
│           └── pdf_generator.py     # ATS-friendly HTML/CSS -> PDF bytes
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── main.tsx
        ├── App.tsx                  # Router + AuthGuard + Layout
        ├── index.css                # Tailwind directives + clean typography tokens
        ├── types/
        │   └── index.ts             # Exact TS mirrors of backend Pydantic schemas
        ├── services/
        │   └── api.ts               # Typed fetch/axios client with JWT interceptor
        ├── context/
        │   └── AuthContext.tsx      # Auth state, login, register, logout, user persistence
        ├── components/
        │   ├── Navbar.tsx           # Minimal top bar (CV Hub | Jobs | Tailored CVs | Logout)
        │   ├── CVUploader.tsx       # Drag-and-drop PDF/DOCX or paste text
        │   ├── CVInterviewChat.tsx  # Interactive AI chat with progress bar & quick replies
        │   ├── CVPreview.tsx        # Editable/structured Master CV live card
        │   ├── JobCard.tsx          # Job listing card with match badge & selection checkbox
        │   ├── MatchBreakdownModal.tsx # Detailed score breakdown (matched/missing skills, JD)
        │   └── TailoredCVDiff.tsx   # Side-by-side Master vs Tailored view + changelog + PDF download
        └── pages/
            ├── AuthPage.tsx         # Clean Login / Sign Up toggle card
            ├── HomePage.tsx         # Dual-path CV Hub (Upload vs AI Interview) + Live Preview
            ├── JobsPage.tsx         # Search controls, filters, match-sorted job list, multi-select CTA
            └── TailorPage.tsx       # Batch/per-job tailored CV workspace, chat refinement, PDF export
```

---

## 5. Canonical Data Contracts (Single Source of Truth)

Backend Pydantic schemas (`backend/app/schemas/*.py`) and Frontend TypeScript interfaces (`frontend/src/types/index.ts`) **MUST** match these exact field names and types.

### 5.1 Auth Schemas (`auth.py`)

```json
// UserRegisterRequest
{
  "email": "alex@example.com",
  "password": "securepassword123",
  "full_name": "Alex Popescu"
}

// UserLoginRequest
{
  "email": "alex@example.com",
  "password": "securepassword123"
}

// AuthResponse
{
  "access_token": "jwt_token_here",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "email": "alex@example.com",
    "full_name": "Alex Popescu"
  }
}
```

### 5.2 Master CV Schema (`cv.py`)

```json
{
  "id": 1,
  "user_id": 1,
  "full_name": "Alex Popescu",
  "email": "alex@example.com",
  "phone": "+40 712 345 678",
  "location": "Cluj-Napoca, Romania",
  "links": {
    "linkedin": "https://linkedin.com/in/alexpopescu",
    "github": "https://github.com/alexpopescu",
    "portfolio": "https://alexpopescu.dev"
  },
  "target_roles": ["Junior Full-Stack Developer", "Backend Python Engineer"],
  "seniority": "junior",
  "work_mode_preference": "hybrid",
  "summary": "Computer Science student with hands-on experience building FastAPI and React applications...",
  "skills": {
    "languages": ["Python", "TypeScript", "SQL"],
    "frameworks": ["FastAPI", "React", "Tailwind CSS"],
    "databases": ["PostgreSQL", "SQLite", "Redis"],
    "tools_cloud": ["Docker", "Git", "GCP"]
  },
  "experience": [
    {
      "role": "Software Engineering Intern",
      "company": "TechCorp",
      "location": "Cluj-Napoca",
      "start_date": "2025-07",
      "end_date": "2025-09",
      "is_current": false,
      "bullets": [
        "Built REST endpoints in FastAPI serving 5k daily requests with <80ms p95 latency."
      ],
      "technologies": ["Python", "FastAPI", "PostgreSQL"]
    }
  ],
  "projects": [
    {
      "name": "PoliHack AI Copilot",
      "role": "Backend & AI Lead",
      "url": "https://github.com/alexpopescu/polihack_cv",
      "description": "AI agent matching CVs against job descriptions and tailoring resumes.",
      "bullets": [
        "Implemented hybrid skill + embedding job scoring achieving 90% relevance on test JDs."
      ],
      "technologies": ["Python", "FastAPI", "Gemini API", "React"]
    }
  ],
  "education": [
    {
      "institution": "Technical University of Cluj-Napoca",
      "degree": "B.Sc. Computer Science",
      "start_date": "2023",
      "end_date": "2027",
      "highlights": ["Top 10% cohort", "PoliHack Finalist"]
    }
  ],
  "certifications": ["AWS Certified Cloud Practitioner"],
  "languages": [
    { "name": "Romanian", "level": "Native" },
    { "name": "English", "level": "C1" }
  ],
  "completeness_score": 92
}
```

### 5.3 Interview Chat Schemas (`cv.py`)

```json
// InterviewMessageRequest
{
  "session_id": "uuid-or-null-to-start",
  "message": "I built a React dashboard for a university hackathon."
}

// InterviewMessageResponse
{
  "session_id": "uuid",
  "assistant_reply": "Nice! What backend or database powered it, and did it win anything or serve real users?",
  "quick_suggestions": ["Used FastAPI + PostgreSQL", "Won 2nd place out of 30 teams", "Skip to next section"],
  "completeness_score": 45,
  "current_stage": "projects",
  "is_ready_to_finalize": false,
  "draft_cv": { "...MasterCV partial object..." }
}
```

### 5.4 Job Search & Match Breakdown Schemas (`job.py`)

```json
// JobSearchRequest
{
  "query": "Junior Python Backend Developer",
  "location": "Romania",
  "remote_only": false,
  "min_match_score": 50,
  "platforms": ["remotive", "arbeitnow", "jsearch"]
}

// JobListingWithMatch
{
  "id": "job_abc123",
  "title": "Junior Backend Engineer (Python / FastAPI)",
  "company": "CloudScale SRL",
  "location": "Cluj-Napoca (Hybrid)",
  "work_mode": "hybrid",
  "platform": "JSearch",
  "apply_url": "https://example.com/jobs/123",
  "posted_at": "2026-12-03",
  "salary_range": "1500 - 2200 EUR",
  "description": "Full raw job description text...",
  "requirements": ["Python 3.11+", "FastAPI", "PostgreSQL", "Docker", "REST APIs"],
  "match": {
    "overall_score": 84,
    "skills_score": 88,
    "experience_score": 78,
    "role_fit_score": 90,
    "matched_skills": ["Python", "FastAPI", "PostgreSQL", "REST APIs"],
    "missing_skills": ["Docker", "Kubernetes"],
    "match_summary": "Strong match on Python/FastAPI stack and backend internship experience; Docker exposure can be highlighted from projects."
  }
}
```

### 5.5 Tailored CV Schemas (`tailor.py`)

```json
// TailorBatchRequest
{
  "job_ids": ["job_abc123", "job_def456"]
}

// TailoredCVResponse
{
  "id": 10,
  "job_id": "job_abc123",
  "job_title": "Junior Backend Engineer (Python / FastAPI)",
  "company": "CloudScale SRL",
  "before_score": 84,
  "after_score": 94,
  "matched_keywords": ["Python", "FastAPI", "PostgreSQL", "REST APIs", "Asyncio"],
  "remaining_gaps": ["Kubernetes"],
  "tailoring_notes": [
    "Rewrote summary to emphasize backend API latency optimization.",
    "Moved 'PoliHack AI Copilot' above older frontend projects to match FastAPI focus.",
    "Aligned internship bullet terminology with JD ('REST endpoints' -> 'scalable RESTful microservices')."
  ],
  "tailored_cv": { "...full MasterCV-shaped JSON tailored for this job..." },
  "created_at": "2026-12-05T19:30:00Z"
}

// TailorRefineRequest
{
  "instruction": "Keep it strictly under 1 page and emphasize PostgreSQL indexing."
}
```

---

## 6. REST API Endpoints

Base prefix: `/api` (all endpoints except `/api/auth/register`, `/api/auth/login`, and `/api/health` require `Authorization: Bearer <jwt>`).

| Group | Method & Path | Purpose |
| :--- | :--- | :--- |
| **System** | `GET /api/health` | Health check (`{"status": "ok"}`) |
| **Auth** | `POST /api/auth/register` | Create user account, return JWT + user |
| **Auth** | `POST /api/auth/login` | Authenticate user, return JWT + user |
| **Auth** | `GET /api/auth/me` | Return current authenticated user |
| **CV** | `GET /api/cv/me` | Get user's current Master CV (or 404 if none yet) |
| **CV** | `PUT /api/cv/me` | Save/update Master CV manually from preview editor |
| **CV** | `POST /api/cv/upload` | Multipart file (`pdf`/`docx`/`txt`) or raw text -> parse & save Master CV |
| **Interview** | `POST /api/cv/interview/message` | Send a turn to the AI CV Interviewer, returns reply + updated `draft_cv` |
| **Interview** | `POST /api/cv/interview/finalize` | Commit `draft_cv` as the user's active Master CV |
| **Jobs** | `POST /api/jobs/search` | Search platforms + score against user's Master CV + cache in DB |
| **Jobs** | `GET /api/jobs` | List previously fetched & scored jobs for current user |
| **Jobs** | `GET /api/jobs/{job_id}` | Get full JD + match breakdown for one job |
| **Tailor** | `POST /api/tailor/generate` | Generate tailored CVs for `job_ids[]` |
| **Tailor** | `GET /api/tailor` | List all tailored CVs generated by the user |
| **Tailor** | `GET /api/tailor/{tailored_id}` | Get a single tailored CV + diff notes |
| **Tailor** | `POST /api/tailor/{tailored_id}/refine` | Chat-refine an existing tailored CV |
| **Tailor** | `GET /api/tailor/{tailored_id}/pdf` | Stream generated ATS-friendly PDF (`application/pdf`) |

---

## 7. Key Implementation Details for Backend Services

### 7.1 `llm_client.py` (Resilience First)
- Read `LLM_PROVIDER` (`gemini` or `openai`) and `LLM_API_KEY` from `config.py`.
- Provide two main async methods:
  - `generate_json(system_prompt: str, user_prompt: str, schema_model: type[BaseModel]) -> BaseModel`
  - `chat(messages: list[dict], system_prompt: str) -> str`
- **Important for Hackathon Reliability:** If `LLM_API_KEY` is missing or empty, expose a clean `MOCK_MODE` flag or informative error rather than crashing on startup. Never hardcode API keys.

### 7.2 `job_search.py` (Multi-Source + Zero-Failure Fallback)
- Support at least **2 zero-key public APIs** (e.g., **Remotive** `https://remotive.com/api/remote-jobs` and **Arbeitnow** `https://www.arbeitnow.com/api/job-board-api`) plus optional **JSearch (RapidAPI)** / **Adzuna** when env keys are set.
- Normalize every external job into the canonical `JobListing` format.
- Include a curated **20+ realistic local/tech fallback dataset** (Romania + Remote EU tech jobs: Python, React, Full-Stack, AI/ML, DevOps, Data) that activates if external network calls fail or return too few results during live hackathon judging.

### 7.3 `job_matcher.py` (Fast, Explainable Scoring)
- Combine:
  - **Deterministic Keyword/Skill Overlap (50%)**: Normalize skills (`React.js` == `react`, `Postgres` == `postgresql`), compare against extracted JD requirements.
  - **LLM / Semantic Fit Scoring (50%)**: Batch or per-job evaluation of role fit, seniority alignment, domain relevance, and concise `match_summary`.
- Always clamp scores to `0–100` and sort descending.

### 7.4 `cv_tailor.py` & `pdf_generator.py`
- `cv_tailor.py` must return both `tailored_cv` AND `tailoring_notes` + recalculated `after_score`.
- `pdf_generator.py` renders an HTML template with crisp single-column typography (e.g., Inter/Helvetica, clear section dividers, zero multi-column tables, clean margins `14mm`), converted to PDF bytes via `weasyprint` (with a `reportlab` fallback if system GTK/Pango libs are missing on a machine).

---

## 8. UI / UX Guidelines (Frontend)

Keep the interface **effortless, uncluttered, and demo-ready**:
- **Color & Visual Hierarchy**: Clean light mode (`slate-50` background, `white` cards, `indigo-600` primary accent, semantic score badges: `>=80%` emerald green, `60–79%` amber, `<60%` slate/rose).
- **Zero Dead Ends**:
  - If user has no Master CV yet -> HomePage highlights the two cards: **"Upload Existing CV"** and **"Build with AI Questions"**.
  - Once Master CV exists -> HomePage shows the interactive **CV Preview** on the right and an **"Edit via AI Chat / Re-upload"** panel on the left, plus a prominent **"Find Matching Jobs ->"** CTA button.
  - On **JobsPage** -> Top filter bar (role query, location, remote toggle, min match slider), clean job cards with score ring/badge, matched/missing skill pills, **"View Match Details"** modal, and checkboxes + floating bottom action bar: **"3 jobs selected — Generate Tailored CVs"**.
  - On **TailorPage** -> Left sidebar of generated job CVs; main workspace shows **Before -> After Score**, **What Changed (Changelog)**, **Side-by-Side or Clean ATS Preview**, quick refinement input, and **"Download PDF"**.

---

## 9. Multi-Agent Parallel Execution Playbook

To avoid merge conflicts, **5 agents can run in parallel** using strict file ownership.

### Ownership Matrix

| Agent | Role | Owned Files (EXCLUSIVE WRITE ACCESS) | Read-Only Dependencies |
| :--- | :--- | :--- | :--- |
| **Agent 1** | **Backend Core, Auth & Contracts** | `backend/requirements.txt`, `backend/.env.example`, `backend/app/main.py`, `backend/app/core/*`, `backend/app/models/*`, `backend/app/schemas/*`, `backend/app/api/auth.py`, `backend/app/services/llm_client.py` | `PROJECT_BLUEPRINT.md` |
| **Agent 2** | **AI CV Builder, Parser & Tailor** | `backend/app/services/cv_parser.py`, `backend/app/services/cv_interviewer.py`, `backend/app/services/cv_tailor.py`, `backend/app/services/pdf_generator.py`, `backend/app/api/cv.py`, `backend/app/api/tailor.py` | `PROJECT_BLUEPRINT.md`, `backend/app/schemas/*`, `backend/app/models/*`, `backend/app/services/llm_client.py`, `backend/app/services/job_matcher.py` |
| **Agent 3** | **Job Discovery & Match Scorer** | `backend/app/services/job_search.py`, `backend/app/services/job_matcher.py`, `backend/app/api/jobs.py` | `PROJECT_BLUEPRINT.md`, `backend/app/schemas/*`, `backend/app/models/*`, `backend/app/services/llm_client.py` |
| **Agent 4** | **Frontend Core, Auth & CV Hub** | `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts`, `frontend/index.html`, `frontend/.env.example`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/types/index.ts`, `frontend/src/services/api.ts`, `frontend/src/context/AuthContext.tsx`, `frontend/src/components/Navbar.tsx`, `frontend/src/components/CVUploader.tsx`, `frontend/src/components/CVInterviewChat.tsx`, `frontend/src/components/CVPreview.tsx`, `frontend/src/pages/AuthPage.tsx`, `frontend/src/pages/HomePage.tsx` | `PROJECT_BLUEPRINT.md` |
| **Agent 5** | **Frontend Jobs & Tailor UI** | `frontend/src/components/JobCard.tsx`, `frontend/src/components/MatchBreakdownModal.tsx`, `frontend/src/components/TailoredCVDiff.tsx`, `frontend/src/pages/JobsPage.tsx`, `frontend/src/pages/TailorPage.tsx` | `PROJECT_BLUEPRINT.md`, `frontend/src/types/index.ts`, `frontend/src/services/api.ts` |

### Execution Order
1. **Wave 1 (Foundations — run in parallel):**
   - **Agent 1** writes `schemas/*`, `models/*`, `core/*`, `llm_client.py`, `api/auth.py`, `main.py` (stubbing or conditionally importing `cv`, `jobs`, `tailor` routers).
   - **Agent 4** writes `package.json`, `tsconfig.json`, `vite.config.ts`, `types/index.ts`, `services/api.ts`, `AuthContext.tsx`, `App.tsx`, `Navbar.tsx`, `AuthPage.tsx`, `HomePage.tsx` + CV components.
2. **Wave 2 (Feature Engines — run in parallel once `schemas/*` and `types/index.ts` exist):**
   - **Agent 2** builds CV Parser, Conversational Interviewer, CV Tailor, PDF Generator, and `/api/cv` + `/api/tailor` routers.
   - **Agent 3** builds Job Search (public APIs + fallback dataset), Match Scorer, and `/api/jobs` router.
   - **Agent 5** builds `JobsPage`, `TailorPage`, `JobCard`, `MatchBreakdownModal`, `TailoredCVDiff`.
3. **Wave 3 (Integration & Smoke Test):**
   - Wire routers in `backend/app/main.py` (`cv`, `jobs`, `tailor`).
   - Run backend (`uvicorn app.main:app --reload`) and frontend (`npm run dev`).
   - Verify end-to-end flow: Register -> AI Interview or Upload CV -> Search Jobs -> Select 2 Jobs -> Generate Tailored CVs -> Download PDFs.

---

## 10. Ready-to-Use Prompts for Each Agent

Copy-paste the corresponding prompt when launching each agent:

### Prompt for Agent 1 (Backend Core & Auth)
> Read `PROJECT_BLUEPRINT.md` completely. You are **Agent 1 (Backend Core, Auth & Contracts)**. Implement ONLY your assigned files in `backend/`: `requirements.txt`, `.env.example`, `app/core/*`, `app/models/db_models.py`, `app/schemas/*`, `app/services/llm_client.py`, `app/api/auth.py`, and `app/main.py`. Ensure all schemas match Section 5 of `PROJECT_BLUEPRINT.md` 1:1. Include a graceful mock fallback in `llm_client.py` if `LLM_API_KEY` is unset. Verify FastAPI starts cleanly with `uvicorn`.

### Prompt for Agent 2 (AI CV Builder, Parser & Tailor)
> Read `PROJECT_BLUEPRINT.md` completely. You are **Agent 2 (AI CV Engine)**. Implement ONLY `backend/app/services/cv_parser.py`, `cv_interviewer.py`, `cv_tailor.py`, `pdf_generator.py`, and `backend/app/api/cv.py`, `tailor.py`. Strictly enforce the CV engineering & anti-hallucination rules in Section 2. Use the schemas from `app/schemas/` and `llm_client.py` (with clean fallback behavior if in mock mode).

### Prompt for Agent 3 (Job Discovery & Match Scorer)
> Read `PROJECT_BLUEPRINT.md` completely. You are **Agent 3 (Job Discovery & Match Engine)**. Implement ONLY `backend/app/services/job_search.py`, `job_matcher.py`, and `backend/app/api/jobs.py`. Integrate free public APIs (Remotive, Arbeitnow) + optional JSearch/Adzuna env keys + a realistic 20-job fallback dataset so search never fails during a demo. Compute transparent 0–100% scores with matched/missing skills and short summaries.

### Prompt for Agent 4 (Frontend Core, Auth & CV Hub)
> Read `PROJECT_BLUEPRINT.md` completely. You are **Agent 4 (Frontend Core & CV Hub)**. Implement ONLY your assigned files in `frontend/` (`package.json`, config files, `types/index.ts`, `services/api.ts`, `AuthContext.tsx`, `App.tsx`, `Navbar.tsx`, `AuthPage.tsx`, `HomePage.tsx`, `CVUploader.tsx`, `CVInterviewChat.tsx`, `CVPreview.tsx`). Ensure `types/index.ts` and `services/api.ts` expose all endpoints needed by Agent 5 (`JobsPage`, `TailorPage`). Make the UI super clean, modern, and effortless to use.

### Prompt for Agent 5 (Frontend Jobs & Tailored CV Workspace)
> Read `PROJECT_BLUEPRINT.md` completely and inspect `frontend/src/types/index.ts` and `frontend/src/services/api.ts`. You are **Agent 5 (Frontend Jobs & Tailor Workspace)**. Implement ONLY `JobCard.tsx`, `MatchBreakdownModal.tsx`, `TailoredCVDiff.tsx`, `JobsPage.tsx`, and `TailorPage.tsx`. Support multi-job selection, clear match-score visualizations, before/after score comparison, tailoring changelog display, chat refinement, and PDF download.

---

## 11. Hackathon MVP vs. Stretch Goals

- **MVP (Must work cleanly for Demo):**
  - Sign up / Login
  - Upload CV (PDF/text) OR build via 4–6 adaptive AI interview questions
  - Search jobs & display ranked Match Scores (`0–100%`) with matched/missing skills
  - Select 2+ jobs -> generate tailored CVs -> inspect diff/changelog -> download clean ATS PDF
- **Stretch Goals (Only after MVP works end-to-end):**
  - Live URL job description importer (paste a LinkedIn/eJobs/BestJobs link or raw JD)
  - Cover Letter / Recruiter outreach message generator per selected job
  - Application tracker status (`Saved`, `Applied`, `Interview`)
  - Streaming SSE responses for AI chat and batch tailoring progress

---

## 12. Project Direction Addendum — JobPilot AI Alignment (Non-Destructive Extensions)

> **Note:** This section extends Sections 1–11 to align the blueprint with the **JobPilot AI** product pitch (README) and the **Mobile-First Frontend Design System & Team Stack** without removing any existing specifications above.

### 12.1 Product Identity & Extended Core Flow (Step 5: Auto-Apply)

- **Product Name (Provisional):** **JobPilot AI** — AI career agent that handles CV creation/extraction, job discovery & match scoring, human-like ATS CV tailoring, and **automated job application (Auto-Apply)**.
- **Onboarding & Auth Additions:**
  - Keep fast 2-click Email + Password onboarding; optionally support **Google / LinkedIn OAuth** as quick-login providers.
  - Clear binary entry prompt: *"Ai deja un CV?"* -> **Da (Upload PDF/DOCX)** | **Nu (Hai să-l facem împreună în 3 minute)** via guided interactive questions covering experience, projects, education, **technical skills + soft skills**, and measurable results.
- **Step 5 — Automated Application & Status Tracking (`/applications` / Quick Preview -> Launch):**
  1. **Quick Preview**: After selecting jobs (click/swipe/multi-select) and generating per-job tailored CVs, the user can quickly preview each tailored CV and the generated short cover email (*mesaj de intenție*).
  2. **Auto-Apply Launch CTA**: Prominent action button — **"Aplică automat la joburile selectate"** (*"Auto-Apply to Selected Jobs"*).
  3. **Automated Email Dispatch**: Backend sends the tailored cover email with the generated ATS-friendly **PDF CV attached** via email provider (**Resend / Nodemailer / SMTP / Gmail API**). For live hackathon demos, support an optional `test_recipient_email` override so applications can be sent live to a jury email address.
  4. **Application Status Dashboard**: Track every application with clear visual status badges:
     - `pending` (*În așteptare*)
     - `sent` (*Trimis*)
     - `interview` (*Interviu*)
     - `rejected` (*Respins* — optional)

### 12.2 Human-like CV & Cover Email Naturalization Rules (Extension to Section 2)

5. **Natural, Authentic Tone & Anti-AI-Cliché Policy**
   - Tailored CVs and cover emails MUST sound natural, concise, and genuinely human — **avoid** generic AI buzzwords and clichés (e.g., *"passionate rockstar"*, *"results-driven visionary"*, *"leveraging cutting-edge synergies"*, *"delve into"*, overly formal robotic openings).
   - Preserve both **hard/technical skills** and relevant **soft skills** backed by concrete context from the user's Master CV.
   - Maintain strict **ATS-friendly structure** alongside natural phrasing so resumes pass automated screening filters cleanly.

### 12.3 Extended Data Contracts (Soft Skills & Auto-Apply)

#### Master CV Optional Extension (`skills.soft_skills`)
Add optional `soft_skills: string[]` inside `MasterCV.skills` (backward-compatible with Section 5.2):
```json
"skills": {
  "languages": ["Python", "JavaScript", "SQL"],
  "frameworks": ["React", "FastAPI", "Tailwind CSS"],
  "databases": ["PostgreSQL", "SQLite"],
  "tools_cloud": ["Cloudflare Workers", "Docker", "Git"],
  "soft_skills": ["Team collaboration", "Technical communication", "Problem solving"]
}
```

#### Auto-Apply & Application Tracking Schemas
```json
// CoverEmailDraftRequest
{
  "tailored_cv_id": 10,
  "tone": "natural"
}

// CoverEmailDraftResponse
{
  "tailored_cv_id": 10,
  "job_id": "job_abc123",
  "recipient_email": "jobs@cloudscale.ro",
  "subject": "Application for Junior Backend Engineer — Alex Popescu",
  "body": "Hi CloudScale team,\n\nI saw your opening for a Junior Backend Engineer..."
}

// AutoApplyRequest (single or batch)
{
  "applications": [
    {
      "tailored_cv_id": 10,
      "job_id": "job_abc123",
      "recipient_email": "jury-demo@example.com",
      "subject": "Application for Junior Backend Engineer — Alex Popescu",
      "body": "Hi CloudScale team,..."
    }
  ]
}

// ApplicationRecord
{
  "id": 101,
  "user_id": 1,
  "job_id": "job_abc123",
  "tailored_cv_id": 10,
  "job_title": "Junior Backend Engineer (Python / FastAPI)",
  "company": "CloudScale SRL",
  "recipient_email": "jury-demo@example.com",
  "subject": "Application for Junior Backend Engineer — Alex Popescu",
  "body": "Hi CloudScale team,...",
  "channel": "email",
  "status": "sent",
  "sent_at": "2026-12-05T19:45:00Z",
  "created_at": "2026-12-05T19:44:30Z"
}

// ApplicationStatusUpdateRequest
{
  "status": "interview"
}
```

### 12.4 Extended REST API Endpoints (Auto-Apply & Applications)

| Group | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Applications** | `POST /api/applications/draft` | Generate a natural cover email draft for a tailored CV + job |
| **Applications** | `POST /api/applications/apply` | Send real email(s) with tailored PDF CV attached (Resend / SMTP / Gmail API) and create `ApplicationRecord`s |
| **Applications** | `GET /api/applications` | List user's job applications and statuses (`pending`, `sent`, `interview`) |
| **Applications** | `PATCH /api/applications/{application_id}` | Update application status in tracker |

### 12.5 Updated Hackathon MVP Scope (Extension to Section 11)

To deliver a complete **JobPilot AI** live demo in 24–48 hours, the core MVP includes:
1. Full **CV Builder** via guided questions + **Upload PDF/DOCX**.
2. Live feed of **5–10 real jobs** (via API + fallback) with live **Match Score (%)** and key match reasons.
3. Generation of a **personalized, natural, ATS-friendly PDF CV** for a selected job (with Quick Preview).
4. **Live Auto-Apply email dispatch** with the tailored PDF CV attached (sent to a jury test email address during the demo) + status reflected in the dashboard (`Trimis` / `În așteptare` / `Interviu`).

### 12.6 Team Frontend & Infrastructure Addendum (Mobile-First PWA + Cloudflare)

When working on the **Mobile-First Frontend role** alongside teammates' Cloudflare backend:
- **Frontend Stack (Team Standard):** Strict **JavaScript (`.js`, `.jsx`)** (no TypeScript), **React + Vite** (mobile-first PWA), **Tailwind CSS**, **shadcn/ui** (`tsx: false` in `components.json`), **`lucide-react`**, optional **Framer Motion** for subtle Duolingo-like micro-transitions.
- **API Integration:** Plain `fetch` isolated in `frontend/src/services/api.js` pointing to `import.meta.env.VITE_API_URL` (supporting the team's **Cloudflare Workers + manual SQL** backend or FastAPI backend interchangeably; no Supabase/Firebase client SDKs in frontend).
- **UI/UX Direction (Anti-Generic AI):**
  - Inspiration: Duolingo, Playtomic, Glovo, Wolt, Geotrivia.
  - Real **mobile-first** (`360px–430px`, `max-w-md mx-auto` shell on desktop, `44px–48px` minimum tap targets, thumb-zone bottom bar / fixed CTA, one clear primary action per screen).
  - **60-30-10 Warm Color System (Strictly NO pure `#FFFFFF` or `#000000`):**
    - **60% Neutrals:** Canvas `#F6F3EC`, Surfaces/Cards `#FAF8F3`, Inputs `#EAE5D9`, Borders `#DDD6C7`, Primary Text `#262522`, Secondary Text `#66625A`.
    - **30% Primary (pick ONE product-wide — Selected: Option B):** Option A Teal `#1F8A8C` (3D border `#166668`) | **Option B Soft Indigo `#4F63B8` (3D border `#39498E`) [SELECTED]** | Option C Sage Green `#4E8C6F` (3D border `#376951`).
    - **10% Accents:** Warm Orange CTA `#F07B3F` (`#C65D28`), Amber high-match `#E9A93B` (`#BE8320`), Coral alerts `#E56B6F` (`#BD4D51`), Sky Blue info/in-progress `#5B9BD5` (`#3E78AD`), Lavender AI/CV tailoring `#8E7CC3` (`#6D5BA1`).
  - **Tactile Components & Typography:** 3D pressable buttons (`rounded-2xl min-h-[48px] border-b-4 active:border-b-0 active:translate-y-1 transition-all`), `rounded-3xl` job cards with match badge & selection state, step-by-step chip-based CV builder with top progress bar; **Plus Jakarta Sans / Nunito** headings + **Inter / DM Sans** body (`15px–16px` min on mobile to prevent iOS Safari auto-zoom).
- **Testing & Deployment:** Local mobile preview via `vite-plugin-qrcode` (`npm run dev -- --host`), 4G external testing via `cloudflared tunnel --url http://localhost:5173`, production deploy on **Cloudflare Pages** (`npm run build`, output `dist`, env `VITE_API_URL`).
- **Workspace Agent Rules & Skills:** Maintained in `.agents/rules/frontend-mobile-first.md` and `.agents/skills/jobpilot-frontend/SKILL.md`.

