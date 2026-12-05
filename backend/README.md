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

`data/store.json` is created on the first write; paths resolve relative to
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

Reserved placeholders remain untouched for the teammate implementing PDF export
and scraping/submission: `app/services/pdf_generator.py`, `job_search.py`, and
`app/api/jobs.py`. Import `MasterProfile`, `JobInput`, `TailoredCV` from
`app.schemas`; use `JsonStore` or `get_user`, `update_interview`,
`save_application` from `app.storage`. Register future routers in `app/main.py`.
The frontend remains an empty scaffold and is outside this backend task.

## Checks

```sh
pip install -r requirements-dev.txt
python -m compileall -q app main.py
python -m pytest -q
```

Tests use mocked Anthropic messages and isolated temporary stores, so they don't
consume credits or need a real API key. Live AI behavior requires a configured
key, account access to the selected model and an actual provider call.
