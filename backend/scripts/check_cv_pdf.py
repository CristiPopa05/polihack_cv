"""Small offline PDF regression check; does not certify external ATS behavior."""

import sys
from io import BytesIO
from pathlib import Path

from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.schemas import Experience, MasterProfile  # noqa: E402
from app.services.pdf_generator import create_cv_pdf  # noqa: E402


def main():
    output = Path(__file__).resolve().parents[2] / "output/pdf"
    output.mkdir(parents=True, exist_ok=True)
    profile = MasterProfile(
        full_name="Ana Ștefănescu",
        email="ana@example.com",
        phone="+40 700 000 000",
        location_preference="București",
        target_roles=["Lucrător comercial"],
        summary="Experiență în relații cu clienții, operarea casei de marcat și gestiunea stocurilor.",
        skills=[
            "Relații cu clienții",
            "Operare casă de marcat",
            "Gestionarea stocurilor",
        ],
        links={"Portofoliu": "https://example.com/ana"},
        experience=[
            Experience(
                kind="work",
                role="Lucrător comercial",
                company="Magazin Exemplu",
                period="2023-2025",
                highlights=[
                    "Am instruit 3 colegi noi.",
                    "Am verificat stocurile și am pregătit comenzile.",
                ],
            ),
            Experience(
                kind="volunteer",
                role="Voluntar",
                company="Asociația Vecini Împreună",
                period="2022",
                highlights=["Am pregătit pachete și am îndrumat participanții."],
            ),
        ],
        education=["Liceul Economic Exemplu, Comerț, 2019-2023"],
        certifications=["Curs de relații cu clienții, 2024"],
        languages=["Română - nativ", "Engleză - B1"],
        writing_samples=["NOTĂ PRIVATĂ CARE NU TREBUIE PUBLICATĂ"],
        salary_expectation="SALARIU PRIVAT",
    )
    long_profile = profile.model_copy(deep=True)
    long_profile.experience = [
        Experience(
            kind="work",
            role=f"Lucrător comercial {i}",
            company=f"Magazin Exemplu {i}",
            period=f"{2020 + i}-{2021 + i}",
            highlights=[
                f"Activitatea {n}: pregătirea comenzilor și comunicarea cu clienții magazinului."
                for n in range(1, 7)
            ],
        )
        for i in range(5)
    ]
    for template in ["modern", "classic"]:
        for label, candidate in [("scurt", profile), ("extins", long_profile)]:
            data = create_cv_pdf(candidate, template=template)
            reader = PdfReader(BytesIO(data))
            text = "\n".join(page.extract_text() for page in reader.pages)
            assert text.lstrip().startswith(candidate.full_name), (
                "Identity must be first in reading order"
            )
            for value in [
                candidate.email,
                candidate.phone,
                candidate.location_preference,
                *candidate.skills,
                *candidate.education,
                *candidate.certifications,
                *candidate.languages,
                *candidate.links.values(),
            ]:
                assert value in text, f"Missing or damaged text: {value}"
            for item in candidate.experience:
                for value in [item.role, item.company, item.period, *item.highlights]:
                    assert value in text, f"Missing experience: {value}"
            assert text.count(candidate.full_name) == 1, (
                "Identity repeated in extracted footer"
            )
            assert not any(page.images for page in reader.pages), (
                "CV must contain real text, not images"
            )
            assert len(data) < 2_500_000, (
                "PDF exceeds Greenhouse documented parse-size threshold"
            )
            assert "NOTĂ PRIVATĂ" not in text and "SALARIU PRIVAT" not in text
            assert (
                text.index("Email:")
                < text.index("EXPERIENȚĂ PROFESIONALĂ")
                < text.index("COMPETENȚE")
            )
            if label == "extins":
                assert len(reader.pages) >= 2, "Fixture must exercise multi-page layout"
                assert text.index("Magazin Exemplu 4") < text.index("Magazin Exemplu 0")
            else:
                assert len(reader.pages) == 1
            path = output / f"cv-ats-{template}-{label}.pdf"
            path.write_bytes(data)
            print(
                f"PASS {path.name}: {len(reader.pages)} pages; text, order, contacts, privacy and size checked"
            )


if __name__ == "__main__":
    main()
