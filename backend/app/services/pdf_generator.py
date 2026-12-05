"""Unicode, single-column CV PDFs with two editable template choices."""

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


def create_cv_pdf(
    profile: MasterProfile, tailored: TailoredCV | None = None, template: str = "modern"
) -> bytes:
    _fonts()
    buffer = BytesIO()
    accent = colors.HexColor("#2A7B6F" if template == "modern" else "#39475B")
    ink = colors.HexColor("#263238")
    muted = colors.HexColor("#59666A")
    body = ParagraphStyle(
        "Body",
        fontName="LatoCV",
        fontSize=10.2,
        leading=14.5,
        textColor=ink,
        spaceAfter=5,
        alignment=TA_LEFT,
        splitLongWords=True,
    )
    title = ParagraphStyle(
        "Name",
        parent=body,
        fontName="LatoCV-Bold",
        fontSize=27 if template == "modern" else 25,
        leading=32,
        alignment=TA_LEFT if template == "modern" else TA_CENTER,
        textColor=accent,
        spaceAfter=6,
    )
    role = ParagraphStyle(
        "Role",
        parent=body,
        fontSize=12,
        leading=18,
        spaceAfter=7,
        alignment=TA_LEFT if template == "modern" else TA_CENTER,
    )
    contact = ParagraphStyle(
        "Contact",
        parent=body,
        fontSize=9,
        leading=13,
        textColor=muted,
        alignment=TA_LEFT if template == "modern" else TA_CENTER,
    )
    section = ParagraphStyle(
        "Section",
        parent=body,
        fontName="LatoCV-Bold",
        fontSize=11,
        leading=16,
        textColor=accent,
        spaceBefore=13,
        spaceAfter=6,
        keepWithNext=True,
    )
    entry = ParagraphStyle(
        "Entry",
        parent=body,
        fontName="LatoCV-Bold",
        fontSize=11,
        leading=15,
        spaceBefore=5,
        keepWithNext=True,
    )
    metadata = ParagraphStyle(
        "Metadata",
        parent=body,
        fontSize=9,
        leading=13,
        textColor=muted,
        spaceAfter=5,
        keepWithNext=True,
    )
    bullet = ParagraphStyle(
        "Bullet", parent=body, leftIndent=10, firstLineIndent=-7, spaceAfter=4
    )

    def p(value, style=body):
        value = str(value).replace("\u2011", "-").replace("–", "-").replace("—", "-")
        return Paragraph(
            "<br/>".join(escape(line) for line in value.splitlines()), style
        )

    # Keep identity first in the actual page body, not in a canvas header.
    # This preserves a simple reading order for resume parsers and copy/paste.
    story = [p(profile.full_name or "Profil profesional", title)]
    headline = tailored.headline if tailored else ", ".join(profile.target_roles)
    if headline:
        story.append(p(headline, role))
    for label, value in [
        ("Email", profile.email),
        ("Telefon", profile.phone),
        ("Locație", profile.location_preference),
    ]:
        if value.strip():
            story.append(p(f"{label}: {value}", contact))
    for label, value in profile.links.items():
        if value.strip():
            story.append(p(f"{label}: {value}", contact))
    story += [
        Spacer(1, 4 * mm),
        HRFlowable(
            width="100%", thickness=1.5 if template == "modern" else 0.6, color=accent
        ),
        Spacer(1, 2 * mm),
    ]
    summary = tailored.summary if tailored else profile.summary
    if summary:
        story += [p("Profil profesional", section), p(summary)]
    skills = tailored.matched_skills if tailored else profile.skills
    if skills:
        story += [p("Competențe", section), p("; ".join(skills))]
    experiences = tailored.experience if tailored else profile.experience
    for kind, heading in [
        ("work", "Experiență profesională"),
        ("project", "Proiecte"),
        ("volunteer", "Voluntariat"),
    ]:
        items = [item for item in experiences if item.kind == kind]
        if not items:
            continue
        story.append(p(heading, section))

        def recent(item):
            if any(
                word in item.period.lower()
                for word in ["prezent", "present", "current"]
            ):
                return 10000
            years = re.findall(r"(?:19|20)\d{2}", item.period)
            return max(map(int, years), default=0)

        items = sorted(items, key=recent, reverse=True)
        for item in items:
            story.append(p(item.role, entry))
            details = "\n".join(value for value in [item.company, item.period] if value)
            if details:
                story.append(p(details, metadata))
            for highlight in item.highlights:
                # Source clarifications are retained in the profile, but are not
                # affirmative CV contributions (e.g. "I did not program it").
                note = re.match(
                    r"(?:site[- ]ul\s+nu\s+a\s+fost\s+programat|nu\s+am\s+programat|(?:notă|nota|clarificare)\s*:)",
                    highlight.strip(),
                    re.IGNORECASE,
                )
                if highlight.strip() and not note:
                    story.append(p("- " + highlight, bullet))
    if profile.experience_status == "none" and not experiences:
        story += [
            p("Obiectiv profesional", section),
            p(
                "În căutarea primului loc de muncă; competențele și pregătirea sunt prezentate mai sus."
            ),
        ]
    for heading, items in [
        ("Educație", profile.education),
        ("Calificări și certificări", profile.certifications),
        ("Limbi cunoscute", profile.languages),
    ]:
        if items:
            story.append(p(heading, section))
            story.extend(p(item) for item in items)
    if len(story) < 6:
        story.append(
            p(
                "Secțiunile se completează pe baza CV-ului și a discuției cu agentul.",
                contact,
            )
        )

    def footer(canvas, document):
        canvas.saveState()
        canvas.setFillColor(muted)
        canvas.setFont("LatoCV", 8)
        canvas.setStrokeColor(colors.HexColor("#DCE3E1"))
        canvas.setLineWidth(0.4)
        canvas.line(17 * mm, 16 * mm, 193 * mm, 16 * mm)
        # A page number only: repeating the candidate name in the footer can
        # interrupt extracted work history on multi-page documents.
        canvas.drawRightString(193 * mm, 11 * mm, str(document.page))
        canvas.restoreState()

    document = SimpleDocTemplate(
        buffer,
        pagesize=(210 * mm, 297 * mm),
        rightMargin=17 * mm,
        leftMargin=17 * mm,
        topMargin=17 * mm,
        bottomMargin=19 * mm,
        title=(profile.full_name or "CV") + " - Curriculum vitae",
        author=profile.full_name or "",
    )
    # Emit page numbers after the page body, so a plain text extractor sees
    # the candidate's name first rather than a leading footer/page number.
    document.afterPage = lambda: footer(document.canv, document)
    document.build(story)
    return buffer.getvalue()
