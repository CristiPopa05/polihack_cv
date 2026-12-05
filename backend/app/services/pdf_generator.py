"""Editorial, single-column CV layouts with selectable Unicode text."""

import re
from io import BytesIO
from pathlib import Path
from threading import Lock
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
)

from ..schemas import MasterProfile, TailoredCV

_FONT_LOCK = Lock()


def _fonts():
    with _FONT_LOCK:
        if "LatoCV" not in pdfmetrics.getRegisteredFontNames():
            root = Path(__file__).resolve().parents[1] / "assets/fonts"
            pdfmetrics.registerFont(TTFont("LatoCV", str(root / "Lato-Regular.ttf")))
            pdfmetrics.registerFont(TTFont("LatoCV-Bold", str(root / "Lato-Bold.ttf")))
            pdfmetrics.registerFontFamily(
                "LatoCV",
                normal="LatoCV",
                bold="LatoCV-Bold",
                italic="LatoCV",
                boldItalic="LatoCV-Bold",
            )


class SectionHeading(Paragraph):
    """Ordinary extractable heading with a quiet rule in the remaining space."""

    def draw(self):
        super().draw()
        label_width = pdfmetrics.stringWidth(
            self.getPlainText(), self.style.fontName, self.style.fontSize
        )
        start = label_width + 12
        if start < self.width - 12:
            self.canv.saveState()
            self.canv.setStrokeColor(colors.HexColor("#D9DEE5"))
            self.canv.setLineWidth(0.45)
            self.canv.line(
                start,
                self.height - self.style.fontSize * 0.6,
                self.width,
                self.height - self.style.fontSize * 0.6,
            )
            self.canv.restoreState()


_PERSONAL_HOSTS = ("linkedin.com", "behance.net", "dribbble.com", "medium.com")
_CODE_HOSTS = ("github.com", "gitlab.com", "bitbucket.org")
_PERSONAL_LABELS = ("linkedin", "portfolio", "website", "site", "blog", "personal")


def _host_and_path(url: str) -> tuple[str, list[str]]:
    bare = re.sub(r"^[a-z]+://", "", url.strip(), flags=re.IGNORECASE)
    host, _, path = bare.partition("/")
    host = host.lower().removeprefix("www.")
    return host, [part for part in path.split("?")[0].split("/") if part]


def is_personal_link(label: str, url: str) -> bool:
    """Profile links (LinkedIn, GitHub account, portfolio) belong in the header;
    links to a specific repository, app or demo belong under that project."""
    host, path = _host_and_path(url)
    if any(host.endswith(code) for code in _CODE_HOSTS):
        return len(path) <= 1
    if any(host.endswith(personal) for personal in _PERSONAL_HOSTS):
        return True
    name = label.strip().lower()
    return any(word in name for word in _PERSONAL_LABELS) and len(path) <= 1


def display_url(url: str) -> str:
    return re.sub(r"^https?://(www\.)?", "", url.strip(), flags=re.IGNORECASE).rstrip(
        "/"
    )


def _words(value: str) -> set[str]:
    return {
        word for word in re.split(r"[^a-z0-9ăâîșțşţ]+", value.lower()) if len(word) > 2
    }


def attach_project_links(experiences: list, links: dict[str, str]) -> tuple[list, list]:
    """Move non-personal links from the header onto the entry they describe.

    Returns (entries with links, leftover (label, url) pairs without a match).
    """
    entries = [item.model_copy() for item in experiences]
    leftover = []
    for label, url in links.items():
        if not url.strip() or is_personal_link(label, url):
            continue
        if any(display_url(item.link) == display_url(url) for item in entries):
            continue
        _, path = _host_and_path(url)
        clues = _words(label) | _words(" ".join(path))
        match = next(
            (
                item
                for item in entries
                if not item.link.strip()
                and item.kind == "project"
                and clues & _words(item.role + " " + item.company)
            ),
            None,
        )
        if match is None:
            leftover.append((label, url))
        else:
            match.link = url
    return entries, leftover


def create_cv_pdf(
    profile: MasterProfile, tailored: TailoredCV | None = None, template: str = "modern"
) -> bytes:
    _fonts()
    buffer = BytesIO()
    modern = template == "modern"
    ink = colors.HexColor("#18212E")
    accent = colors.HexColor("#344F6C") if modern else ink
    muted = colors.HexColor("#526071")
    align = TA_LEFT if modern else TA_CENTER
    body = ParagraphStyle(
        "Body",
        fontName="LatoCV",
        fontSize=9.6,
        leading=14.2,
        textColor=ink,
        spaceAfter=4,
        alignment=TA_LEFT,
        splitLongWords=True,
        allowWidows=0,
        allowOrphans=0,
    )
    title = ParagraphStyle(
        "Name",
        parent=body,
        fontName="LatoCV-Bold",
        fontSize=30 if modern else 28,
        leading=35,
        textColor=ink,
        alignment=align,
        spaceAfter=5,
        keepWithNext=True,
    )
    contact = ParagraphStyle(
        "Contact",
        parent=body,
        fontSize=8.5,
        leading=12.5,
        textColor=muted,
        alignment=align,
        spaceAfter=2,
        keepWithNext=True,
    )
    section = ParagraphStyle(
        "Section",
        parent=body,
        fontName="LatoCV-Bold",
        fontSize=8.6,
        leading=12,
        textColor=accent,
        spaceBefore=12,
        spaceAfter=7,
        keepWithNext=True,
    )
    entry = ParagraphStyle(
        "Entry",
        parent=body,
        fontName="LatoCV-Bold",
        fontSize=10.6,
        leading=15,
        spaceBefore=2,
        spaceAfter=2,
        keepWithNext=True,
    )
    metadata = ParagraphStyle(
        "Metadata",
        parent=body,
        fontSize=8.7,
        leading=12.5,
        textColor=muted,
        spaceAfter=6,
        keepWithNext=True,
    )
    bullet = ParagraphStyle(
        "Bullet", parent=body, leftIndent=9, firstLineIndent=-9, spaceAfter=3
    )

    def clean(value):
        return str(value).replace("\u2011", "-").replace("–", "-").replace("—", "-")

    def p(value, style=body):
        return Paragraph(
            "<br/>".join(escape(line) for line in clean(value).splitlines()), style
        )

    def heading(value):
        return SectionHeading(escape(value.upper()), section)

    def link(url, label=None):
        href = url if re.match(r"^https?://", url, re.IGNORECASE) else "https://" + url
        return f'<a href="{escape(href)}" color="#344F6C">{escape(label or display_url(url))}</a>'

    # Header: only the name, then one contact line. No role/title under the name;
    # project links never go here (they are printed under their project).
    story = [p(profile.full_name or "Curriculum vitae", title)]
    contact_parts = [
        escape(clean(value))
        for value in [profile.email, profile.phone, profile.location_preference]
        if value.strip()
    ]
    contact_parts += [
        link(url)
        for label, url in profile.links.items()
        if url.strip() and is_personal_link(label, url)
    ]
    if contact_parts:
        story.append(Paragraph("   |   ".join(contact_parts), contact))
    story += [
        Spacer(1, 4 * mm),
        HRFlowable(width="100%", thickness=1.5 if modern else 0.6, color=accent),
        Spacer(1, 1 * mm),
    ]
    summary = tailored.summary if tailored else profile.summary
    if summary.strip():
        story += [heading("Profil profesional"), p(summary)]

    experiences, loose_links = attach_project_links(
        tailored.experience if tailored else profile.experience, profile.links
    )

    def recent(item):
        if any(
            word in item.period.lower() for word in ["prezent", "present", "current"]
        ):
            return 10000
        years = re.findall(r"(?:19|20)\d{2}", item.period)
        return max(map(int, years), default=0)

    for kind, label in [
        ("work", "Experiență profesională"),
        ("project", "Proiecte"),
        ("volunteer", "Voluntariat"),
    ]:
        items = sorted(
            (item for item in experiences if item.kind == kind),
            key=recent,
            reverse=True,
        )
        extra = loose_links if kind == "project" else []
        if not items and not extra:
            continue
        story.append(heading(label))
        for item in items:
            blocks = []
            if item.role.strip():
                blocks.append(p(item.role, entry))
            # One reading line; dates stay attached to their employer.
            details = "  |  ".join(
                value for value in [item.company, item.period] if value.strip()
            )
            if details:
                blocks.append(p(details, metadata))
            if item.link.strip():
                blocks.append(Paragraph(link(item.link), metadata))
            for highlight in item.highlights:
                note = re.match(
                    r"(?:site[- ]ul\s+nu\s+a\s+fost\s+programat|nu\s+am\s+programat|(?:notă|nota|clarificare)\s*:)",
                    highlight.strip(),
                    re.IGNORECASE,
                )
                if highlight.strip() and not note:
                    blocks.append(p("- " + highlight.strip(), bullet))
            if blocks:
                # Normal entries move as a unit. Exceptionally long entries can
                # still split through ReportLab's KeepTogether fallback.
                story += [KeepTogether(blocks), Spacer(1, 5)]
        for link_label, url in extra:
            story.append(
                Paragraph(f"{escape(clean(link_label))}: {link(url)}", metadata)
            )

    # Empty sections and generic first-job filler are deliberately omitted.
    # The candidate's own summary explains their direction when relevant.
    for label, items in [
        ("Educație", profile.education),
        ("Calificări și certificări", profile.certifications),
    ]:
        values = [value for value in items if value.strip()]
        if values:
            story.append(heading(label))
            story.extend(p(value) for value in values)
    skills = tailored.matched_skills if tailored else profile.skills
    if skills:
        story += [heading("Competențe"), p("; ".join(skills))]
    if profile.languages:
        story += [heading("Limbi cunoscute"), p("; ".join(profile.languages))]

    def footer(canvas, document):
        canvas.saveState()
        canvas.setFillColor(muted)
        canvas.setFont("LatoCV", 7.5)
        canvas.drawRightString(191 * mm, 12 * mm, str(document.page))
        canvas.restoreState()

    document = SimpleDocTemplate(
        buffer,
        pagesize=(210 * mm, 297 * mm),
        rightMargin=19 * mm,
        leftMargin=19 * mm,
        topMargin=18 * mm,
        bottomMargin=20 * mm,
        title=(profile.full_name or "CV") + " - Curriculum vitae",
        author=profile.full_name or "",
    )
    document.afterPage = lambda: footer(document.canv, document)
    document.build(story)
    return buffer.getvalue()
