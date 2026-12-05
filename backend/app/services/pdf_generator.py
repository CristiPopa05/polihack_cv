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
    role = ParagraphStyle(
        "Role",
        parent=body,
        fontSize=12,
        leading=17,
        textColor=accent,
        alignment=align,
        spaceAfter=9,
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

    # Identity/contact information is ordinary body text, emitted first.
    story = [p(profile.full_name or "Profil profesional", title)]
    headline = tailored.headline if tailored else ", ".join(profile.target_roles)
    if headline:
        story.append(p(headline, role))
    contact_values = [("Email", profile.email), ("Telefon", profile.phone)]
    contact_line = "   |   ".join(
        f"{label}: {value}" for label, value in contact_values if value.strip()
    )
    if contact_line:
        story.append(p(contact_line, contact))
    if profile.location_preference.strip():
        story.append(p(f"Locație: {profile.location_preference}", contact))
    for label, value in profile.links.items():
        if value.strip():
            story.append(p(f"{label}: {value}", contact))
    story += [
        Spacer(1, 4 * mm),
        HRFlowable(width="100%", thickness=1.5 if modern else 0.6, color=accent),
        Spacer(1, 1 * mm),
    ]
    summary = tailored.summary if tailored else profile.summary
    if summary.strip():
        story += [heading("Profil profesional"), p(summary)]

    experiences = tailored.experience if tailored else profile.experience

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
        if not items:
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
