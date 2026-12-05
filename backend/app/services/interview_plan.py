"""Deterministic CV coverage; AI adapts follow-ups, never invents completion."""

import unicodedata
from pathlib import Path

from ..schemas import MasterProfile

STEPS = [
    ("contact", "Date de contact", "Nume, telefon și email"),
    ("direction", "Rol și locație", "Ce muncă îți dorești și unde"),
    ("experience", "Experiență", "Roluri, angajatori și contribuții"),
    ("projects", "Proiecte", "Inițiative și rezultate concrete"),
    ("volunteering", "Voluntariat", "Organizație, rol și activități"),
    ("education", "Studii și calificări", "Instituție, pregătire și perioadă"),
    ("skills", "Competențe", "Ce știi să faci în practică"),
    ("preferences", "Preferințe", "Program și disponibilitate"),
]
KEYS = {key for key, _, _ in STEPS}
OPTIONAL = {"projects", "volunteering", "education", "preferences"}
QUESTIONS = {
    "contact": "Hai să completăm datele de contact pentru CV: numele, numărul de telefon și adresa de email. Poți folosi doar emailul dacă nu dorești să incluzi telefonul.",
    "direction": "Ce rol sau tip de muncă îți dorești, în ce oraș ai vrea să lucrezi și preferi la sediu, hibrid sau remote?",
    "experience": "Ai avut un loc de muncă, un internship sau o activitate plătită? Spune-mi rolul, angajatorul, perioada și ce făceai concret. Dacă este primul tău job, spune-mi asta.",
    "projects": "Ai făcut proiecte personale, școlare sau inițiative practice? Povestește unul: ce ai făcut tu și care a fost rezultatul. Nu trebuie să fie un proiect IT.",
    "volunteering": "Ai făcut voluntariat? La ce organizație sau eveniment, în ce perioadă și ce responsabilități ai avut?",
    "education": "Ce studii sau cursuri ai urmat? Include instituția, specializarea și perioada. Dacă ai calificări relevante pentru rol, le putem adăuga aici.",
    "skills": "Ce competențe ai folosit în practică și te-ar ajuta în rolul dorit? Confirmă doar ce știi cu adevărat și adaugă propriile exemple.",
    "preferences": "Ce program de lucru preferi și de când ai putea începe? Dacă dorești, poți preciza și salariul așteptat, cu moneda și net/brut.",
}


def _has_kind(profile, kind):
    return any(
        item.kind == kind
        and item.role.strip()
        and any(text.strip() for text in item.highlights)
        and (kind != "volunteer" or bool(item.company.strip()))
        for item in profile.experience
    )


def section_complete(profile: MasterProfile, key: str) -> bool:
    reviewed = key in profile.reviewed_sections
    outcome = profile.section_outcomes.get(key)
    if key == "contact":
        return bool(
            profile.full_name.strip()
            and (profile.email.strip() or profile.phone.strip())
            and (reviewed or (profile.phone.strip() and profile.email.strip()))
        )
    if key == "direction":
        return bool(
            any(role.strip() for role in profile.target_roles)
            and profile.location_preference.strip()
        )
    if key == "experience":
        return _has_kind(profile, "work") or profile.experience_status == "none"
    if key == "projects":
        return _has_kind(profile, "project") or (
            reviewed and outcome in {"none", "skipped"}
        )
    if key == "volunteering":
        return _has_kind(profile, "volunteer") or (
            reviewed and outcome in {"none", "skipped"}
        )
    if key == "education":
        return (
            any(text.strip() for text in profile.education)
            or bool(profile.certifications)
            or (reviewed and outcome in {"none", "skipped"})
        )
    if key == "skills":
        return (
            any(text.strip() for text in profile.skills)
            and "skills" in profile.reviewed_sections
        )
    if key == "preferences":
        values = [
            profile.work_mode,
            profile.employment_type,
            profile.availability,
            profile.salary_expectation,
        ]
        return sum(bool(value.strip()) for value in values) >= 2 or (
            reviewed and outcome in {"confirmed", "none", "skipped"}
        )
    return False


def next_section(profile: MasterProfile) -> str | None:
    return next(
        (key for key, _, _ in STEPS if not section_complete(profile, key)), None
    )


def suggested_skills(profile: MasterProfile) -> list[str]:
    text = " ".join([*profile.target_roles, profile.industry]).lower()
    text = "".join(
        char
        for char in unicodedata.normalize("NFKD", text)
        if not unicodedata.combining(char)
    )
    groups = [
        (
            ("vanz", "comerc", "retail", "casier", "magazin"),
            [
                "Relații cu clienții",
                "Vânzări consultative",
                "Operare casă de marcat",
                "Gestionarea stocurilor",
                "Aranjarea mărfii",
                "Negociere",
            ],
        ),
        (
            ("medical", "asistent medical", "sanat", "farmac", "infirmier", "sanitar"),
            [
                "Comunicare cu pacienții",
                "Igienă și prevenția infecțiilor",
                "Documentare medicală",
                "Lucru în echipă",
                "Atenție la detalii",
            ],
        ),
        (
            ("sofer", "logist", "depozit", "transport"),
            [
                "Planificarea rutelor",
                "Gestionarea documentelor de transport",
                "Recepția mărfii",
                "Inventariere",
                "Organizarea depozitului",
            ],
        ),
        (
            ("contab", "financ", "admin", "secretar"),
            [
                "Microsoft Excel",
                "Gestionarea documentelor",
                "Introducere și verificare date",
                "Facturare",
                "Organizarea activității",
            ],
        ),
        (
            ("bucatar", "ospatar", "hotel", "turism", "restaurant"),
            [
                "Servirea clienților",
                "Igienă alimentară",
                "Gestionarea comenzilor",
                "Organizare în perioade aglomerate",
                "Lucru în echipă",
            ],
        ),
        (
            ("electric", "mecanic", "construct", "instal"),
            [
                "Citirea documentației tehnice",
                "Folosirea uneltelor specifice",
                "Identificarea defecțiunilor",
                "Măsurători",
                "Respectarea normelor de lucru",
            ],
        ),
        (
            ("profesor", "educat", "invat", "trainer"),
            [
                "Planificarea activităților",
                "Explicarea conceptelor",
                "Evaluarea progresului",
                "Comunicare cu elevii",
                "Gestionarea grupurilor",
            ],
        ),
        (
            ("software", "program", "develop", "it ", "python", "frontend", "backend"),
            [
                "Git",
                "Testare software",
                "SQL",
                "API-uri REST",
                "Depanare",
                "Documentare tehnică",
            ],
        ),
        (
            ("intern", "part-time", "student", "junior"),
            [
                "Lucru în echipă",
                "Comunicare",
                "Microsoft Office / Google Workspace",
                "Organizare și punctualitate",
                "Învățare rapidă",
                "Limba engleză",
            ],
        ),
    ]
    for terms, skills in groups:
        if any(term in text for term in terms):
            return list(dict.fromkeys([*profile.skills, *skills]))[:14]
    return list(
        dict.fromkeys(
            [
                *profile.skills,
                "Comunicare",
                "Organizare",
                "Lucru în echipă",
                "Atenție la detalii",
                "Rezolvarea problemelor",
            ]
        )
    )[:14]


def progress_state(profile: MasterProfile) -> dict:
    current = next_section(profile)
    steps = []
    for key, label, description in STEPS:
        complete = section_complete(profile, key)
        outcome = profile.section_outcomes.get(key)
        detail = (
            "Confirmat: nu se aplică"
            if complete and outcome == "none"
            else "Omis la alegerea ta"
            if complete and outcome == "skipped"
            else "Informații disponibile"
            if complete
            else description
        )
        steps.append(
            {
                "key": key,
                "label": label,
                "description": detail,
                "status": "completed"
                if complete
                else "current"
                if key == current
                else "pending",
            }
        )
    completed = sum(step["status"] == "completed" for step in steps)
    return {
        "percent": int(100 * completed / len(STEPS) + 0.5),
        "completed": completed,
        "total": len(STEPS),
        "remaining": len(STEPS) - completed,
        "current_section": current,
        "current_label": next(
            (label for key, label, _ in STEPS if key == current), "CV pregătit"
        ),
        "question": QUESTIONS.get(
            current,
            "Profilul este complet. Putem pregăti CV-ul și verifica template-ul PDF.",
        ),
        "can_skip": current in OPTIONAL,
        "can_mark_none": current in {"experience", "projects", "volunteering"},
        "suggested_skills": suggested_skills(profile) if current == "skills" else [],
        "steps": steps,
    }


def confirm_section(profile, section, outcome):
    if section not in KEYS:
        raise ValueError("Unknown interview section")
    kind = {
        "experience": "work",
        "projects": "project",
        "volunteering": "volunteer",
    }.get(section)
    if kind and outcome in {"none", "skipped"}:
        if _has_kind(profile, kind):
            outcome = "confirmed"  # Existing affirmative evidence is not erased by an ambiguous AI result.
        else:
            profile.experience = [
                item for item in profile.experience if item.kind != kind
            ]
    profile.reviewed_sections = list(
        dict.fromkeys([*profile.reviewed_sections, section])
    )
    profile.section_outcomes = {**profile.section_outcomes, section: outcome}
    profile.interview_plan_version = 1
    if section == "experience" and outcome == "none":
        profile.experience_status = "none"
    return profile


def agent_guidance() -> str:
    return (
        Path(__file__).resolve().parents[1] / "knowledge/career_quality.md"
    ).read_text(encoding="utf-8")
