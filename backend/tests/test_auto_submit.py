"""The submit agent against local pages that imitate a job site (real headless browser)."""

import asyncio
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.schemas import JobInput, MasterProfile, TailoredCV
from app.services.auto_submit import Applicant, BrowserApplier, SubmitResult

pytest.importorskip("playwright")

JOB = """<html><body><h1>Frontend developer</h1>
<a href="/form.html" class="btn">Aplică acum</a> <a href="#">Apply with LinkedIn</a></body></html>"""
FORM = """<html><body><form action="/thanks.html" method="get">
<input name="nume_complet" placeholder="Nume"><input type="email" name="email">
<input name="telefon"><input type="file" name="cv" accept=".pdf">
<textarea name="mesaj"></textarea>
<label><input type="checkbox" name="gdpr" required> Accept</label>
<button type="submit">Trimite candidatura</button></form>
<script>
document.querySelector('form').addEventListener('submit', (e) => {
  const f = e.target;
  localStorage.setItem('sent', JSON.stringify({
    name: f.nume_complet.value, email: f.email.value, phone: f.telefon.value,
    file: f.cv.files[0] && f.cv.files[0].name, message: f.mesaj.value, gdpr: f.gdpr.checked}));
});
</script></body></html>"""
THANKS = "<html><body><p>Mulțumim! Candidatura ta a fost trimisă.</p></body></html>"
LOGIN = (
    """<html><body><h1>Frontend</h1><a href="/login.html">Aplică</a></body></html>"""
)
LOGIN_FORM = """<html><body><form><input type="email"><input type="password"></form></body></html>"""
# Login that completes on its own after a moment (stands in for the user typing).
AUTH_JOB = """<html><body><h1>Frontend</h1><a id="go">Aplică</a>
<script>document.getElementById('go').href =
  localStorage.getItem('auth') ? '/form.html' : '/login-slow.html';</script></body></html>"""
LOGIN_SLOW = """<html><body><form><input type="email"><input type="password"></form>
<script>setTimeout(() => { localStorage.setItem('auth', '1'); location.href = '/'; }, 800);
</script></body></html>"""
# Anti-bot check that the "user" passes after a moment; then the ad itself loads.
CHECKED_JOB = """<html><head><title>Job</title></head><body><script>
if (!localStorage.getItem('cf')) {
  document.title = 'Just a moment...';
  document.body.innerText = 'Verify you are human';
  setTimeout(() => { localStorage.setItem('cf', '1'); location.reload(); }, 800);
} else {
  document.body.innerHTML = '<h1>Frontend</h1><a href="/form.html">Aplică acum</a>';
}</script></body></html>"""
INDEX = "<html><body>Acasă</body></html>"
CHALLENGE = "<html><head><title>Attention Required! | Cloudflare</title></head><body>Verify you are human</body></html>"


@pytest.fixture(scope="module")
def site(tmp_path_factory):
    root = tmp_path_factory.mktemp("site")
    for name, html in {
        "job.html": JOB,
        "form.html": FORM,
        "thanks.html": THANKS,
        "job-login.html": LOGIN,
        "login.html": LOGIN_FORM,
        "challenge.html": CHALLENGE,
        "job-auth.html": AUTH_JOB,
        "login-slow.html": LOGIN_SLOW,
        "job-checked.html": CHECKED_JOB,
        "index.html": INDEX,
    }.items():
        (root / name).write_text(
            html.replace("<html>", '<html><meta charset="utf-8">', 1), encoding="utf-8"
        )
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    handler.log_message = lambda *a: None
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_address[1]}"
    server.shutdown()


def applicant():
    return Applicant(
        full_name="Ana Pop",
        email="ana@example.com",
        phone="0700000000",
        message="Bună ziua, aplic pentru rol.",
        subject="Candidatură",
        pdf=b"%PDF-1.4 test",
        pdf_name="CV_Ana_Pop.pdf",
    )


def run(tmp_path, coro_fn, wait_for_user_s=0):
    async def go():
        applier = BrowserApplier(
            tmp_path / "profile",
            channel=None,
            headless=True,
            wait_ms=200,
            wait_for_user_s=wait_for_user_s,
            poll_s=0.2,
        )
        try:
            return await coro_fn(applier)
        finally:
            await applier.close()

    try:
        return asyncio.run(go())
    except Exception as exc:  # no browser installed on this machine
        if "Executable doesn't exist" in str(exc):
            pytest.skip("Playwright browser not installed")
        raise


def test_fills_and_submits_application_form(site, tmp_path):
    async def flow(applier):
        result = await applier.submit(site + "/job.html", applicant())
        page = await (await applier._ctx()).new_page()
        await page.goto(site + "/thanks.html")
        sent = await page.evaluate("localStorage.getItem('sent')")
        return result, sent

    result, sent = run(tmp_path, flow)
    assert result.status == "submitted", result
    import json

    data = json.loads(sent)
    assert data == {
        "name": "Ana Pop",
        "email": "ana@example.com",
        "phone": "0700000000",
        "file": "CV_Ana_Pop.pdf",
        "message": "Bună ziua, aplic pentru rol.",
        "gdpr": True,
    }


def test_fill_mode_stops_before_sending(site, tmp_path):
    result = run(
        tmp_path, lambda a: a.submit(site + "/job.html", applicant(), dry_run=True)
    )
    assert result.status == "filled"


def test_login_wall_is_handed_to_the_user(site, tmp_path):
    result = run(tmp_path, lambda a: a.submit(site + "/job-login.html", applicant()))
    assert result.status == "needs_login"


def test_anti_bot_check_is_never_bypassed(site, tmp_path):
    result = run(tmp_path, lambda a: a.submit(site + "/challenge.html", applicant()))
    assert result.status == "needs_user"
    assert "anti-robot" in result.message


def test_waits_for_login_then_submits(site, tmp_path):
    result = run(
        tmp_path,
        lambda a: a.submit(site + "/job-auth.html", applicant()),
        wait_for_user_s=10,
    )
    assert result.status == "submitted", result


def test_waits_for_anti_bot_check_then_submits(site, tmp_path):
    result = run(
        tmp_path,
        lambda a: a.submit(site + "/job-checked.html", applicant()),
        wait_for_user_s=10,
    )
    assert result.status == "submitted", result


def test_gives_up_after_waiting_and_keeps_window(site, tmp_path):
    result = run(
        tmp_path,
        lambda a: a.submit(site + "/job-login.html", applicant()),
        wait_for_user_s=1,
    )
    assert result.status == "needs_login"
    assert "Nu te-ai conectat" in result.message
    assert "page" not in result.as_dict()


def test_bestjobs_is_not_automated(tmp_path):
    result = run(
        tmp_path,
        lambda a: a.submit("https://www.bestjobs.eu/loc-de-munca/x", applicant()),
    )
    assert result.status == "unsupported"


@pytest.fixture
def api(tmp_path):
    app = create_app(
        Settings(_env_file=None, anthropic_api_key="", store_path=tmp_path / "s.json")
    )
    with TestClient(app) as client:
        yield client, app


def save_application(app, cover_letter="Bună ziua"):
    store = app.state.store
    store.update_interview(
        "u1",
        [],
        MasterProfile(full_name="Ana Pop", email="ana@example.com", is_complete=True),
    )
    job = JobInput(
        user_id="u1",
        job_id="j1",
        title="Frontend",
        company="Firma",
        description="React",
        platform="hipo",
        apply_url="https://www.hipo.ro/locuri-de-munca/locuri_de_munca/1/x",
    )
    cv = TailoredCV(
        headline="",
        summary="s",
        matched_skills=[],
        experience=[],
        match_score=50,
        match_reasoning="r",
    )
    store.save_application("u1", "j1", job, cv)
    if cover_letter:
        store.update_application(
            "u1", "j1", {"cover_letter": cover_letter, "subject": "S"}
        )


def test_submit_endpoint_marks_application_sent(api):
    client, app = api
    save_application(app)
    app.state.applier = SimpleNamespace(
        submit=AsyncMock(return_value=SubmitResult("submitted", "ok")),
        close=AsyncMock(),
    )
    response = client.post(
        "/api/applications/submit", json={"user_id": "u1", "job_id": "j1"}
    )
    assert response.json()["status"] == "submitted"
    args = app.state.applier.submit.await_args
    assert args.args[0].startswith("https://www.hipo.ro/")
    assert args.args[1].pdf.startswith(b"%PDF") and args.args[1].message == "Bună ziua"
    assert app.state.store.get_user("u1")["applications"]["j1"]["status"] == "applied"


def test_submit_endpoint_keeps_ready_when_user_must_finish(api):
    client, app = api
    save_application(app)
    app.state.applier = SimpleNamespace(
        submit=AsyncMock(return_value=SubmitResult("needs_login", "login")),
        close=AsyncMock(),
    )
    response = client.post(
        "/api/applications/submit", json={"user_id": "u1", "job_id": "j1"}
    )
    assert response.json()["status"] == "needs_login"
    assert app.state.store.get_user("u1")["applications"]["j1"]["status"] == "ready"


def test_submit_requires_prepared_message(api):
    client, app = api
    save_application(app, cover_letter="")
    app.state.applier = SimpleNamespace(submit=AsyncMock(), close=AsyncMock())
    response = client.post(
        "/api/applications/submit", json={"user_id": "u1", "job_id": "j1"}
    )
    assert response.status_code == 409
    app.state.applier.submit.assert_not_awaited()
