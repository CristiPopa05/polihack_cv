"""Submit a prepared application on the job site, in a visible local Chrome window.

The browser uses its own persistent profile (backend/data/browser-profile), so the
user logs in to eJobs/Hipo once, directly on those sites; no passwords pass through
this app. The agent never bypasses anti-bot checks or captchas: when one appears,
or a login is needed, or the form is not understood, it stops and leaves the window
open for the user to finish.
"""

import asyncio
import re
import tempfile
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

Status = Literal["submitted", "filled", "needs_login", "needs_user", "unsupported"]

LOGIN_URLS = {
    "hipo": "https://www.hipo.ro/locuri-de-munca/login",
    "ejobs": "https://www.ejobs.ro/",
}
# Sites that refuse automated browsers outright: the user applies by hand.
UNSUPPORTED = {"bestjobs": "BestJobs nu permite aplicarea automată. Aplică manual."}

APPLY_TEXT = re.compile(
    r"^\s*(aplic[aă]|apply|candideaz[aă]|trimite\s+cv|vreau\s+s[aă]\s+aplic)", re.I
)
SKIP_APPLY = re.compile(r"linkedin|facebook|google", re.I)
SUBMIT_TEXT = re.compile(
    r"(trimite|aplic[aă]|apply|send|submit|candideaz[aă]|finalizeaz[aă])", re.I
)
SUCCESS_TEXT = re.compile(
    r"(mul[tț]umim|ai aplicat|aplicat cu succes|candidatura (ta )?a fost|aplicarea (ta )?a fost"
    r"|cv-ul (t[aă]u )?a fost trimis|thank you for (your )?appl|application (has been |was )?"
    r"(sent|submitted|received)|successfully applied)",
    re.I,
)
CHALLENGE_TEXT = re.compile(
    r"(attention required|just a moment|verify you are human|nu sunt robot|captcha)",
    re.I,
)


@dataclass
class SubmitResult:
    status: Status
    message: str
    url: str = ""

    # Set when a login or anti-bot check stopped the flow on this page.
    page: object = field(default=None, repr=False, compare=False)

    def as_dict(self) -> dict:
        data = asdict(self)
        data.pop("page", None)
        return data


def platform_of(url: str) -> str:
    host = (urlsplit(url).hostname or "").lower()
    for name in ("hipo", "ejobs", "bestjobs"):
        if name in host:
            return name
    return host


@dataclass
class Applicant:
    full_name: str
    email: str
    phone: str
    message: str
    subject: str
    pdf: bytes
    pdf_name: str


class BrowserApplier:
    def __init__(
        self,
        profile_dir: Path,
        *,
        channel: str | None = "chrome",
        headless: bool = False,
        wait_ms: int = 2500,
        wait_for_user_s: float = 240,
        poll_s: float = 2,
    ):
        self.profile_dir = profile_dir
        self.channel = channel
        self.headless = headless
        self.wait_ms = wait_ms
        # How long to wait for the user to log in / pass a check in the window.
        self.wait_for_user_s = wait_for_user_s
        self.poll_s = poll_s
        self._lock = asyncio.Lock()
        self._playwright = None
        self._context = None

    async def _ctx(self):
        if self._context is not None:
            try:
                self._context.pages  # noqa: B018 - raises if the window was closed
                await self._context.cookies()
                return self._context
            except Exception:
                self._context = None
        if self._playwright is None:
            from playwright.async_api import async_playwright

            self._playwright = await async_playwright().start()
        self.profile_dir.mkdir(parents=True, exist_ok=True)
        options = {"headless": self.headless, "viewport": None}
        if self.channel:
            options["channel"] = self.channel
        self._context = await self._playwright.chromium.launch_persistent_context(
            str(self.profile_dir), **options
        )
        return self._context

    async def close(self):
        if self._context is not None:
            try:
                await self._context.close()
            except Exception:
                pass
            self._context = None
        if self._playwright is not None:
            await self._playwright.stop()
            self._playwright = None

    async def open_login(self, platform: str) -> SubmitResult:
        url = LOGIN_URLS.get(platform)
        if not url:
            return SubmitResult(
                "unsupported", UNSUPPORTED.get(platform, "Site necunoscut.")
            )
        async with self._lock:
            page = await (await self._ctx()).new_page()
            await page.goto(url, wait_until="domcontentloaded")
            await page.bring_to_front()
        return SubmitResult(
            "needs_login",
            "S-a deschis fereastra site-ului. Loghează-te o dată; sesiunea rămâne salvată.",
            url,
        )

    async def submit(
        self, url: str, applicant: Applicant, *, dry_run: bool = False
    ) -> SubmitResult:
        platform = platform_of(url)
        if platform in UNSUPPORTED:
            return SubmitResult("unsupported", UNSUPPORTED[platform], url)
        async with self._lock:
            page = await (await self._ctx()).new_page()
            try:
                return await self._apply(page, url, applicant, dry_run)
            except Exception as exc:  # leave the page for the user
                return SubmitResult(
                    "needs_user",
                    "Agentul nu a putut termina singur ("
                    + type(exc).__name__
                    + "). Fereastra a rămas deschisă: finalizează acolo.",
                    page.url,
                )

    # --- the generic flow -------------------------------------------------

    async def _settle(self, page):
        try:
            await page.wait_for_load_state("domcontentloaded", timeout=15000)
        except Exception:
            pass
        await page.wait_for_timeout(self.wait_ms)

    async def _blocked(self, page) -> SubmitResult | None:
        title = await page.title()
        text = await page.evaluate(
            "document.body ? document.body.innerText.slice(0, 3000) : ''"
        )
        if CHALLENGE_TEXT.search(title) or (
            CHALLENGE_TEXT.search(text) and len(text) < 1500
        ):
            await page.bring_to_front()
            return SubmitResult(
                "needs_user",
                "Site-ul cere o verificare anti-robot. Rezolv-o în fereastra Chrome, apoi apasă din nou „Trimite automat”.",
                page.url,
                page,
            )
        if await page.locator("input[type=password]:visible").count():
            await page.bring_to_front()
            return SubmitResult(
                "needs_login",
                "Site-ul cere login. Loghează-te o dată în fereastra Chrome, apoi apasă din nou „Trimite automat”.",
                page.url,
                page,
            )
        return None

    async def _apply(self, page, url, applicant: Applicant, dry_run) -> SubmitResult:
        """Run the flow; on a login or anti-bot check, wait for the user, then resume."""
        result = None
        for _attempt in range(3):
            result = await self._attempt(page, url, applicant, dry_run)
            stopped_on = result.page
            if stopped_on is None or self.wait_for_user_s <= 0:
                return result
            if not await self._await_user(stopped_on):
                minutes = max(1, round(self.wait_for_user_s / 60))
                span = "1 minut" if minutes == 1 else f"{minutes} minute"
                what = (
                    f"Nu te-ai conectat pe site în {span}."
                    if result.status == "needs_login"
                    else f"Verificarea anti-robot nu a fost trecută în {span}."
                )
                return SubmitResult(
                    result.status,
                    what + " Fereastra Chrome a rămas deschisă: termină acolo, "
                    "apoi apasă din nou „Trimite automat”.",
                    stopped_on.url if not stopped_on.is_closed() else url,
                )
            page = stopped_on  # resume in the same tab, now logged in / verified
        return result

    async def _await_user(self, page) -> bool:
        """Wait (window in front) until the login / check is done by the user."""
        loop = asyncio.get_running_loop()
        deadline = loop.time() + self.wait_for_user_s
        await page.bring_to_front()
        while loop.time() < deadline:
            await asyncio.sleep(self.poll_s)
            if page.is_closed():
                return False
            try:
                if await self._blocked(page) is None:
                    await self._settle(page)
                    if await self._blocked(page) is None:
                        return True
            except Exception:
                continue  # the page is navigating
        return False

    async def _attempt(self, page, url, applicant: Applicant, dry_run) -> SubmitResult:
        await page.goto(url, wait_until="domcontentloaded", timeout=45000)
        await self._settle(page)
        if blocked := await self._blocked(page):
            return blocked
        if await self._already_applied(page):
            await page.close()
            return SubmitResult("submitted", "Ai aplicat deja la acest anunț.", url)

        form = await self._find_form(page)
        if form is None:
            apply = await self._apply_button(page)
            if apply is None:
                await page.bring_to_front()
                return SubmitResult(
                    "needs_user",
                    "Nu am găsit butonul de aplicare. Fereastra e deschisă: aplică manual.",
                    page.url,
                )
            context = page.context
            before = len(context.pages)
            await apply.click()
            await self._settle(page)
            if len(context.pages) > before:  # the site opened the form in a new tab
                page = context.pages[-1]
                await self._settle(page)
            if blocked := await self._blocked(page):
                return blocked
            if await self._success(page):
                await page.close()
                return SubmitResult("submitted", "Candidatura a fost trimisă.", url)
            form = await self._find_form(page)
        if form is None:
            await page.bring_to_front()
            return SubmitResult(
                "needs_user",
                "Formularul de aplicare nu a fost recunoscut. Finalizează în fereastra deschisă.",
                page.url,
            )

        await self._fill(form, applicant)
        submit = await self._submit_button(form)
        if submit is None:
            await page.bring_to_front()
            return SubmitResult(
                "needs_user",
                "Am completat formularul, dar nu am găsit butonul de trimitere. Verifică și trimite din fereastră.",
                page.url,
            )
        if dry_run:
            await page.bring_to_front()
            return SubmitResult(
                "filled",
                "Am completat formularul. Verifică în fereastră și apasă tu „Trimite”.",
                page.url,
            )
        await submit.click()
        await self._settle(page)
        if blocked := await self._blocked(page):
            return blocked
        if await self._success(page):
            await page.close()
            return SubmitResult("submitted", "Candidatura a fost trimisă.", url)
        await page.bring_to_front()
        return SubmitResult(
            "needs_user",
            "Am apăsat „Trimite”, dar site-ul nu a confirmat. Verifică în fereastra deschisă.",
            page.url,
        )

    async def _already_applied(self, page) -> bool:
        text = await page.evaluate("document.body ? document.body.innerText : ''")
        return bool(re.search(r"\bai aplicat\b|you (have )?applied", text, re.I))

    async def _success(self, page) -> bool:
        text = await page.evaluate("document.body ? document.body.innerText : ''")
        return bool(SUCCESS_TEXT.search(text))

    async def _apply_button(self, page):
        candidates = page.locator(
            "a:visible, button:visible, input[type=submit]:visible, [role=button]:visible"
        )
        for index in range(await candidates.count()):
            item = candidates.nth(index)
            label = (
                await item.inner_text() or await item.get_attribute("value") or ""
            ).strip()
            if APPLY_TEXT.search(label) and not SKIP_APPLY.search(label):
                return item
        return None

    async def _find_form(self, page):
        """The application form: one that takes a CV file or a message."""
        forms = page.locator("form")
        for index in range(await forms.count()):
            form = forms.nth(index)
            if await form.locator("input[type=password]").count():
                continue
            if await form.locator("input[type=file], textarea").count():
                return form
        return None

    async def _fill(self, form, applicant: Applicant):
        files = form.locator("input[type=file]")
        if await files.count():
            folder = Path(tempfile.mkdtemp(prefix="cv-"))
            path = folder / applicant.pdf_name
            path.write_bytes(applicant.pdf)
            await files.first.set_input_files(str(path))
        areas = form.locator("textarea:visible")
        if await areas.count():
            await areas.first.fill(applicant.message)
        first, _, last = applicant.full_name.strip().partition(" ")
        inputs = form.locator(
            "input:visible:not([type=file]):not([type=hidden]):not([type=checkbox])"
            ":not([type=radio]):not([type=submit]):not([type=button])"
        )
        for index in range(await inputs.count()):
            field = inputs.nth(index)
            if (await field.input_value()).strip():
                continue
            hint = " ".join(
                [
                    (await field.get_attribute(attr)) or ""
                    for attr in (
                        "name",
                        "id",
                        "placeholder",
                        "type",
                        "aria-label",
                        "autocomplete",
                    )
                ]
            ).lower()
            value = ""
            if "mail" in hint:
                value = applicant.email
            elif re.search(r"phone|telefon|tel\b|mobil", hint):
                value = applicant.phone
            elif re.search(r"complet|full.?name|nume.?(si|și).?prenume|fullname", hint):
                value = applicant.full_name
            elif re.search(r"prenume|first|given", hint):
                value = first
            elif re.search(r"\bnume\b|last|family|surname", hint) and last:
                value = last
            elif re.search(r"name|nume", hint):
                value = applicant.full_name
            elif re.search(r"subject|subiect", hint):
                value = applicant.subject
            if value:
                await field.fill(value)
        # Required consent boxes (terms / GDPR): the user asked the agent to apply.
        boxes = form.locator("input[type=checkbox][required]:visible")
        for index in range(await boxes.count()):
            if not await boxes.nth(index).is_checked():
                await boxes.nth(index).check()

    async def _submit_button(self, form):
        buttons = form.locator(
            "button:visible, input[type=submit]:visible, [role=button]:visible"
        )
        fallback = None
        for index in range(await buttons.count()):
            item = buttons.nth(index)
            label = (
                await item.inner_text() or await item.get_attribute("value") or ""
            ).strip()
            if SUBMIT_TEXT.search(label):
                return item
            if (await item.get_attribute("type")) == "submit" and fallback is None:
                fallback = item
        return fallback
