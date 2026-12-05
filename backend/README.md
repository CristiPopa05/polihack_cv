# AI Job Hunter — backend

Python 3.11+. Run these commands from `backend/`:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Set ANTHROPIC_API_KEY in .env
uvicorn app.main:app --reload
```

`uvicorn main:app --reload` also works. From the repository root use
`uvicorn app.main:app --app-dir backend --reload`.
Swagger: http://127.0.0.1:8000/docs. Health: http://127.0.0.1:8000/health.
Server startup, health and dashboard work without an AI key. AI requests then
return HTTP 503 with an explicit configuration error; no fake AI data is generated.
`ANTHROPIC_MODEL` defaults to `claude-haiku-5-5` and can be overridden for the
models available to your Anthropic account.

## API

All request/response contracts are in Swagger and `app/schemas/`.
`user_id` defaults to `demo_user` on POST requests.

| Method | Route | Input / result |
| --- | --- | --- |
| GET | `/health` | `{"status":"ok"}` |
| POST | `/api/interview` | `{user_id?, message}` → `{agent_reply, profile}` |
| POST | `/api/cv/import` | `{user_id?, cv_text, mode?, target_roles?, ...}` → `CVImportResponse` |
| POST | `/api/cv/upload` | Multipart `file` (PDF/DOCX/TXT) + optional form fields → `CVImportResponse` |
| PUT | `/api/cv/profile` | `{user_id?, profile: MasterProfile}` → `CVImportResponse`, no AI call |
| POST | `/api/auth/register` | `{email, password, full_name}` → `{access_token, user}` (409 if email exists) |
| POST | `/api/auth/login` | `{email, password}` → `{access_token, user}` (401 if wrong) |
| GET | `/api/auth/me` | `Authorization: Bearer <token>` → `user` |
| GET | `/api/jobs?user_id=` | catalog + the user's own jobs, each with the user's saved `match` |
| POST | `/api/jobs` | `{user_id, job, match?}` → saved job (409 if the id belongs to another job) |
| PUT | `/api/jobs/matches` | `{user_id, matches: [...]}` → `{saved}` (unknown/other users' jobs skipped) |
| POST | `/api/tailor-job` | `{user_id?, job_id, title, company, description}` → `TailoredCV` |
| POST | `/api/answer-questions` | `{user_id?, questions: string[]}` → `{answers: Record<string,string>}` |
| GET | `/api/dashboard/{user_id}` | `{profile, applications}` |

```sh
curl -X POST http://127.0.0.1:8000/api/interview \
  -H 'Content-Type: application/json' \
  -d '{"message":"Sunt Ana. Caut un rol backend Python. Am creat un API FastAPI la un proiect universitar."}'

curl http://127.0.0.1:8000/api/dashboard/demo_user

curl -X POST http://127.0.0.1:8000/api/tailor-job \
  -H 'Content-Type: application/json' \
  -d '{"job_id":"backend-1","title":"Python Developer","company":"Example","description":"Build REST APIs using Python and FastAPI."}'

curl -X POST http://127.0.0.1:8000/api/answer-questions \
  -H 'Content-Type: application/json' \
  -d '{"questions":["Care este salariul dorit?","Când poți începe?"]}'
```

Errors use `{"detail":{"code":"...","message":"..."}}`; FastAPI input
validation errors use its standard HTTP 422 `detail` array. An incomplete profile
returns 409 on tailoring. Invalid AI output returns 502 without saving changes.
Provider/configuration/storage failures return 502 or 503 without exposing secrets.
CORS permits all origins, headers and methods, with credentials disabled.
This local demo has **no authentication**: `user_id` is an identifier, not access control.

## Start from an existing CV

Three entry paths save the same master profile used by `/api/tailor-job`:

1. Paste CV text with `POST /api/cv/import` (JSON).
2. Upload a PDF, DOCX or TXT using `POST /api/cv/upload` (`multipart/form-data`).
3. Enter/edit structured JSON with `PUT /api/cv/profile`, which works without an AI key.

Run the examples below from `backend/`:

```sh
# Paste an existing CV as JSON, with optional desired roles/preferences.
curl http://127.0.0.1:8000/api/cv/import \
  -H 'Content-Type: application/json' --data-binary @examples/cv_import.request.json

# Or upload a file. Repeat target_roles for multiple desired roles.
# Let curl/browser set the multipart Content-Type and boundary automatically.
curl http://127.0.0.1:8000/api/cv/upload \
  -F 'file=@examples/cv_sample.txt' \
  -F 'user_id=demo_user' -F 'mode=merge' \
  -F 'target_roles=Backend Python Developer'

# Or save/review the full JSON profile, without asking AI to parse it.
curl -X PUT http://127.0.0.1:8000/api/cv/profile \
  -H 'Content-Type: application/json' --data-binary @examples/profile_save.request.json

# Then use the same user_id to personalize for each job.
curl http://127.0.0.1:8000/api/tailor-job \
  -H 'Content-Type: application/json' --data-binary @examples/tailor_job.request.json
```

Text import/upload accepts `mode="merge"` (default) or `mode="replace"`.
Merge keeps existing facts and interview history, adding extracted details;
nonempty imported scalar fields update existing values. Replace replaces the
profile and clears interview history. `PUT /api/cv/profile` also replaces the
full profile and clears history, preventing old chat statements from restoring
facts the user manually removed. All three paths retain saved application snapshots.
Failures leave the stored profile unchanged. Original uploaded files are not retained.

Optional `target_roles`, `location_preference`, and `salary_expectation` describe
the user's stated preferences. An old job title/residence/salary is not treated
as a desired role/location/salary. If a desired role is missing from the CV,
provide it explicitly or continue via `/api/interview`.

The response contains `profile`, `source`, `missing_fields`, and `warnings`.
`missing_fields` lists fields required for tailoring: `target_roles`, `skills`,
and/or `experience`. `is_complete` is always computed by the server, including
for JSON profiles. Review extracted facts, then edit the full profile with PUT
or continue the interview. Tailoring does not overwrite the master profile.

Uploads: maximum 5 MiB, 30 PDF pages, 60000 extracted characters, and 20 MiB
expanded DOCX content. TXT must be UTF-8 (a BOM is accepted). Encrypted PDFs,
corrupt documents and empty files are rejected. Scanned/image-only PDFs need
OCR or pasted text; OCR is not included in this MVP. DOCX extraction includes
paragraphs, tables and standard header/footer text; it does not OCR images or
read floating text boxes. PDF extraction follows the document's text layer.
An extension/format mismatch is rejected by the corresponding parser.

File errors use HTTP 413 (too large), 415 (unsupported type), or 422 (unreadable,
encrypted, missing text or unrecognized CV). Invalid AI fields still return 502.

### JSON contracts for the frontend

`examples/` contains 11 complete fictional JSON request/response examples for
import, manual editing, upload responses, incomplete profiles, tailoring,
dashboard and form answers, plus a TXT CV. Upload itself uses multipart,
not a JSON file field. The `tailor_job.response.json` score is illustrative;
actual AI extraction, scoring and ordering may vary.

`contracts/` contains 12 standalone JSON Schemas (Draft 2020-12) and
`openapi.json`, including the upload multipart schema. Swagger publishes the
same contracts. Regenerate after changing public schemas/routes:

```sh
python scripts/export_contracts.py
```

Tests validate examples against Pydantic and check exports against current
models/OpenAPI so frontend contracts cannot silently drift.

## Truthfulness and AI output

Every agent calls the official `AsyncAnthropic` SDK with a Pydantic tool schema
and a forced `tool_choice`. The server validates the returned tool payload and
rejects truncated output or invalid references. Tool forcing alone does not
make arbitrary model output infallible.

The interview extracts user statements and merges nonempty fields, skills,
education and experiences without erasing prior information. Students can record
projects as experience with an empty company/period. Completion requires target
roles, skills and one experience/project containing a role and highlights.
Interview extraction still needs user review: natural-language extraction can
misinterpret a statement.

For stronger CV truthfulness, the tailoring tool selects indices into target
roles, skills, experiences and highlights. Python builds the CV exclusively from
those sources; summaries concatenate selected source facts. This deliberately
uses extractive personalization rather than unrestricted bullet rewriting.
The match score/reasoning is an AI estimate, not a promise of hiring success.
The master profile is in a system block with ephemeral prompt caching; actual
cache hits depend on the provider's minimum token thresholds.
Form answers select exact profile facts. Missing information returns
`Nespecificat în profil / Not provided in profile.` rather than guessed salary,
availability, work authorization or experience duration. Duplicate identical
questions collapse to one key in the response dictionary.

## Storage and extension points

**Supabase (recommended).** Set `DATABASE_URL` in `backend/.env` to the project's
*Session pooler* URI (Supabase → Connect). On startup the backend applies
`db/schema.sql` (idempotent: creates missing tables/columns, enables RLS) and
inserts the shared job catalog from `app/data/sample_jobs.json` without
overwriting rows already edited in Supabase. Tables:

| Table | Holds |
|---|---|
| `users` | accounts (email, scrypt password hash, name) |
| `master_profiles` | one master CV per user (JSON) |
| `interview_messages` | AI interview history |
| `jobs` | `source`: `catalog` (demo jobs), `user` (added by hand, `owner_id` set), `search` (results of `/api/jobs/search`, shared) |
| `job_matches` | per-user score for each job (search scores included) |
| `applications` | tailored CV per job, cover letter (`cover_message`/`cover_subject`) and status |

RLS is enabled with no policies: only the backend (`postgres` role) reads or
writes; Supabase's public REST API with the anon key sees nothing. Do not use the
Supabase JS client from the frontend without adding policies first.

**JSON fallback.** With `DATABASE_URL` empty, `data/store.json` is created on the first write; paths resolve relative to
`backend/`, including a configured `STORE_PATH`. Every user contains `history`,
`profile`, and `applications`. Each application contains `job_data`,
`tailored_cv`, and `status="ready"` (prepared, not submitted).
UTF-8 writes use a cross-process file lock, a temporary file, fsync and atomic
replacement. Reads/writes run off the event loop. Corrupted JSON is reported,
never silently overwritten. Delete the store **with the server stopped** to reset.

Run **one Uvicorn worker**. Interview turns are serialized per user within that
worker; file locking protects storage transactions across processes but does not
serialize an entire multi-request AI conversation across several workers.
The full history is currently sent on every interview turn; this MVP does not
compact long conversations.

Reserved placeholders remain for the teammate implementing PDF export and
scraping/submission: `app/services/pdf_generator.py` and `job_search.py`. Scraped
jobs should be inserted into the `jobs` table (`owner_id` null) so they appear
through `GET /api/jobs`. Import `MasterProfile`, `JobInput`, `TailoredCV` from
`app.schemas`; use `create_store()` or `get_user`, `update_interview`,
`save_application` from `app.storage`. Register future routers in `app/main.py`.
The React/Vite frontend from `main` is now integrated on `laza_backend`; see
`frontend/README.md`. Run `npm ci` and `npm run dev` from `frontend/` alongside
this server. Its default Vite proxy forwards `/api` requests to port 8000.
`MasterProfile` also accepts optional `summary` and `links` fields, and
`Experience.kind` distinguishes `work` (default) from `project`. Existing stored
profiles and request payloads remain valid.

## Checks

```sh
pip install -r requirements-dev.txt
python -m compileall -q app main.py
python -m pytest -q
```

Tests use mocked Anthropic messages and isolated temporary stores, so they don't
consume credits or need a real API key. Live AI behavior requires a configured
key, account access to the selected model and an actual provider call.

## Actualizare locală: parcurs profesional și PDF

Fluxul principal a devenit `onboarding AI → căutare reală → CV PDF → candidatură`.
Acest capitol înlocuiește mențiunile mai vechi de mai sus despre PDF/scraping
ca placeholders. `job_search.py` și `pdf_generator.py` sunt acum implementate.
Autentificarea publică și trimiterea efectivă a aplicațiilor rămân neimplementate.

Endpoint-uri noi:

| Method | Route | Rol |
| --- | --- | --- |
| POST | `/api/onboarding/start` | Întrebarea etapei active sau reluarea discuției |
| POST | `/api/jobs/search` | Anunțuri reale și starea fiecărei surse |
| GET | `/api/jobs/details/{job_id}?user_id=...` | Descrierea publică a unui anunț găsit |
| GET | `/api/cv/{user_id}/pdf?template=modern` | PDF Master; `classic` este al doilea template |
| GET | `/api/cv/{user_id}/pdf?job_id=...` | PDF personalizat; `download=true` pentru atașament |
| POST | `/api/applications/draft` | `{user_id, job_id}` → candidatură în stilul utilizatorului |
| PATCH | `/api/applications/status` | Actualizare explicită: ready/applied/interview/rejected |

Interviul acoperă orice ocupație și păstrează fragmentele de exprimare originale.
`experience_status=none` permite profiluri pentru primul loc de muncă fără să
inventeze experiență. Onboarding-ul verifică și numele/locația și cere cel puțin
un răspuns al utilizatorului înainte de căutarea din interfață.

Hipo și BestJobs folosesc paginile publice; eJobs folosește RSS-ul public.
LinkedIn are link de căutare și necesită integrare autorizată pentru import/API.
Nu sunt ocolite răspunsurile 403/429 sau autentificările. Anunțurile incomplete
nu sunt personalizate folosind cerințe presupuse. Cache: 5 minute.
Store-ul păstrează și anunțurile găsite, mesajul candidaturii și subiectul.

PDF-urile sunt generate cu ReportLab, pe o coloană, cu fonturi Lato incluse și
licența SIL OFL în `app/assets/fonts/`. Două template-uri, diacritice, paginare,
fără fotografii sau bare de skill-uri. `output/pdf/` conține exemple fictive
pentru verificarea vizuală locală; nu sunt încărcate automat pe GitHub.

Verificarea acestei revizii a fost limitată conform cererii: compilare, lint,
build, PDF-uri randate și un flux mobil real. Numărul de 77 de teste din raportul
anterior descrie versiunea anterioară, nu validarea completă a acestei revizii.
Nu s-a făcut commit sau push pentru această actualizare.

## Actualizare: plan de interviu în 8 etape

`app/services/interview_plan.py` stabilește etapele și completitudinea. Răspunsurile
API includ `progress`: procent, etape finalizate/rămase, secțiunea curentă și
competențe sugerate. AI-ul extrage informații și formulează întrebări de detaliu;
nu decide singur procentul și nu adaugă competențe sugerate fără confirmare.

- `POST /api/onboarding/section`: date structurate sau omiterea explicită a unei
  secțiuni opționale, conform `SectionAnswerRequest.schema.json`.
- `POST /api/cv/prepare`: după completarea etapelor, revizuiește rezumatul și
  contribuțiile profesionale, apoi le verifică factual înainte de salvare;
  păstrează discuția și exprimarea originală.
- `Experience.kind`: `work`, `project`, `volunteer`. Voluntariatul are organizație.
- Metadate persistente: `reviewed_sections`, `section_outcomes`,
  `interview_plan_version`. Limbile se confirmă opțional la competențe.

Acest plan înlocuiește condiția anterioară de onboarding bazată pe un singur
răspuns. Datele deja importate completează etapele pentru care există informații;
competențele se confirmă explicit. Ghid runtime: `app/knowledge/career_quality.md`.
Exportul actual include 19 JSON Schemas și OpenAPI, regenerate din modelele API.

## Compatibilitate ATS

Ambele template-uri păstrează o singură coloană, text selectabil Unicode și
numele/datele de contact în corpul paginii. Rolul, angajatorul și perioada au
linii separate; subsolul conține numai pagina, emisă după corp în ordinea PDF.
Nu există imagini, tabele, casete sau cuvinte-cheie ascunse. Formulările folosesc
competențele și calificările reale, fără a copia cerințe nesusținute din anunț.

Verificare offline limitată: `python scripts/check_cv_pdf.py` din `backend/`.
Generează exemple fictive în `output/pdf/` și verifică ambele template-uri pe
una/două pagini: date, diacritice, ordine, cronologie, dimensiune și excluderea
notelor private. PDF-urile au fost și randate/inspectate vizual. Aceste verificări
nu sunt certificare ATS, test al unui detector AI sau garanție de acceptare.

Referință: https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse

## Revizie editorială și design profesional

`/api/cv/prepare` folosește `prepare_master_profile`: rezumat neutru, concis și
revizuire individuală a contribuțiilor. Indexul experienței, numărul și ordinea
contribuțiilor sunt validate. Rolurile, angajatorii, perioadele și celelalte câmpuri
sunt copiate determinist. O verificare AI separată verifică afirmațiile, inclusiv
atribuirea activităților rolului corect; rezultatul este salvat numai dacă trece.
Discuția originală și mostrele de exprimare rămân păstrate. Aceasta este ghidare
prin instrucțiuni și exemple, nu fine-tuning al modelului Anthropic.

Template-urile au antet compact, contrast discret, titluri de secțiune cu linii
fine și experiență înaintea competențelor. Blocurile obișnuite de experiență
rămân împreună pe pagină; textul rămâne selectabil, pe o singură coloană.
Exemplele locale fictive sunt `output/pdf/cv-profesional-modern.pdf` și `classic`.

Verificări limitate suplimentare: `PYTHONPATH=backend backend/.venv/bin/python
-m pytest -q backend/tests/test_cv_editor.py` din rădăcina repository-ului.
