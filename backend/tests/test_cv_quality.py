"""Tailored CVs keep all evidence; the PDF header shows only name and contact."""

import asyncio
import io
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from pypdf import PdfReader

from app import agents
from app.core.config import Settings
from app.schemas import Experience, JobInput, MasterProfile, TailoredCV
from app.services import llm_client
from app.services.llm_client import AIOutputError
from app.services.pdf_generator import create_cv_pdf, is_personal_link


def student():
    return MasterProfile(
        full_name="Ioana Marin",
        email="ioana@example.com",
        phone="+40 700 000 000",
        location_preference="Cluj-Napoca",
        summary="Studentă la Informatică cu proiecte web și voluntariat.",
        target_roles=["Programator"],
        links={
            "LinkedIn": "https://www.linkedin.com/in/ioana-marin",
            "GitHub": "https://github.com/ioanam",
            "Proiect Eco": "https://github.com/ioanam/eco-tracker",
        },
        skills=["Python", "React", "Comunicare"],
        experience=[
            Experience(
                kind="work",
                role="Intern IT",
                company="Firma SRL",
                period="2025",
                highlights=["am reparat calculatoare pentru 15 colegi"],
            ),
            Experience(
                kind="project",
                role="Eco Tracker",
                company="Proiect personal",
                period="2024",
                highlights=["aplicatie React care urmareste consumul de energie"],
            ),
            Experience(
                kind="volunteer",
                role="Voluntar",
                company="Asociația Zâmbet",
                period="2023",
                highlights=["am organizat ateliere pentru copii"],
            ),
        ],
        is_complete=True,
    )


def job():
    return JobInput(
        job_id="j1",
        title="Junior Frontend Developer",
        company="Web Co",
        description="React, comunicare cu echipa, suport utilizatori.",
    )


def draft(experiences=None, summary="Experiență cu aplicații React și suport IT."):
    return agents.TailorDraft(
        summary=summary,
        skill_indices=[1, 2, 0],
        experiences=experiences
        if experiences is not None
        else [
            {"experience_index": 0, "highlights": ["Suport IT pentru 15 colegi."]},
            {
                "experience_index": 1,
                "highlights": ["Dezvoltarea unei aplicații React."],
            },
            {"experience_index": 2, "highlights": ["Organizarea de ateliere."]},
        ],
        match_score=72,
        match_reasoning="React confirmat.",
    )


def test_tailoring_keeps_projects_and_volunteering(monkeypatch):
    generate = AsyncMock(side_effect=[draft(), agents.GroundingReview(supported=True)])
    monkeypatch.setattr(agents, "generate_json", generate)
    cv = asyncio.run(agents.tailor_cv_for_job(student(), job()))
    assert [item.kind for item in cv.experience] == ["work", "project", "volunteer"]
    assert cv.experience[1].highlights == ["Dezvoltarea unei aplicații React."]
    assert cv.matched_skills == ["React", "Comunicare", "Python"]
    assert cv.summary.startswith("Experiență cu aplicații React")
    assert generate.await_args_list[0].kwargs["model"] == Settings().anthropic_cv_model


def test_dropping_an_entry_is_rejected(monkeypatch):
    partial = draft(
        [{"experience_index": 0, "highlights": ["Suport IT pentru 15 colegi."]}]
    )
    monkeypatch.setattr(agents, "generate_json", AsyncMock(return_value=partial))
    with pytest.raises(AIOutputError):
        asyncio.run(agents.tailor_cv_for_job(student(), job()))


def test_unsupported_copy_is_revised_then_falls_back_to_master(monkeypatch):
    invented = draft(summary="Expert React cu 5 ani de experiență.")
    # "5" is not in the profile: rejected without an AI review, the revision
    # repeats it, so the master text is used.
    generate = AsyncMock(side_effect=[invented, invented])
    monkeypatch.setattr(agents, "generate_json", generate)
    cv = asyncio.run(agents.tailor_cv_for_job(student(), job()))
    profile = student()
    assert cv.summary == profile.summary
    assert cv.experience == profile.experience
    revision = generate.await_args_list[1].kwargs["messages"][-1]["content"]
    assert "5" in revision


def pdf_text(profile, tailored=None):
    reader = PdfReader(io.BytesIO(create_cv_pdf(profile, tailored)))
    return "\n".join(page.extract_text() for page in reader.pages)


def test_pdf_header_has_only_name_and_personal_links():
    text = pdf_text(student())
    header, _, rest = text.partition("PROFIL PROFESIONAL")
    assert "Ioana Marin" in header
    assert "Programator" not in text
    assert "linkedin.com/in/ioana-marin" in header
    assert "github.com/ioanam" in header
    assert "eco-tracker" not in header
    projects = rest[rest.index("PROIECTE") :]
    assert projects.index("Eco Tracker") < projects.index(
        "github.com/ioanam/eco-tracker"
    )
    assert "VOLUNTARIAT" in rest


def test_entry_link_is_printed_under_its_entry_in_tailored_pdf():
    profile = student()
    profile.links = {}
    profile.experience[1].link = "https://eco.example.com"
    tailored = TailoredCV(
        headline="Programator",
        summary="Rezumat.",
        matched_skills=["React"],
        experience=profile.experience,
        match_score=50,
        match_reasoning="-",
    )
    text = pdf_text(profile, tailored)
    assert "Programator" not in text
    assert text.index("Eco Tracker") < text.index("eco.example.com")


@pytest.mark.parametrize(
    "label,url,personal",
    [
        ("LinkedIn", "https://linkedin.com/in/a", True),
        ("GitHub", "https://github.com/a", True),
        ("GitHub", "https://github.com/a/repo", False),
        ("Portfolio", "https://ana.dev", True),
        ("Demo", "https://app.example.com/x", False),
    ],
)
def test_personal_link_classification(label, url, personal):
    assert is_personal_link(label, url) is personal


def test_structured_model_falls_back_to_default_on_refusal():
    refusal = SimpleNamespace(stop_reason="refusal", parsed_output=None)
    tool = SimpleNamespace(
        stop_reason="tool_use",
        content=[
            SimpleNamespace(
                type="tool_use",
                name="submit_groundingreview",
                input={"supported": True},
            )
        ],
    )
    messages = SimpleNamespace(
        parse=AsyncMock(return_value=refusal), create=AsyncMock(return_value=tool)
    )
    client = SimpleNamespace(messages=messages)
    client.with_options = lambda **_: client
    result = asyncio.run(
        llm_client.generate_json(
            system=[],
            messages=[{"role": "user", "content": "x"}],
            schema=agents.GroundingReview,
            settings=Settings(_env_file=None),
            client=client,
            model="claude-sonnet-5-5",
        )
    )
    assert result.supported
    assert messages.parse.await_args.kwargs["model"] == "claude-sonnet-5-5"
    assert messages.create.await_args.kwargs["model"] == "claude-haiku-5-5"


def test_legacy_link_bullet_becomes_entry_link():
    item = Experience(
        kind="project", role="App", highlights=["React app", "Link: https://x.dev"]
    )
    assert item.highlights == ["React app"]
    assert item.link == "https://x.dev"


def test_review_notes_marked_supported_do_not_reject():
    review = agents.GroundingReview(
        supported=False,
        checks=[
            {"claim": "Prototip livrat", "supported": True, "reason": "în profil"},
            {"claim": "Backend FastAPI", "supported": True},
        ],
    )
    assert review.problems() == []


def letter(message):
    return agents.PersonalApplication(subject="Candidatură", message=message)


def test_application_is_revised_once_after_fact_check(monkeypatch):
    generate = AsyncMock(
        side_effect=[
            letter("La facultate am învățat debugging."),
            agents.GroundingReview(
                checks=[{"claim": "a învățat debugging", "supported": False}]
            ),
            letter("Am dezvoltat o aplicație React."),
            agents.GroundingReview(
                checks=[{"claim": "aplicație React", "supported": True}]
            ),
        ]
    )
    monkeypatch.setattr(agents, "generate_json", generate)
    result = asyncio.run(agents.draft_application(student(), job()))
    assert result.message == "Am dezvoltat o aplicație React."
    feedback = generate.await_args_list[2].kwargs["messages"][-1]["content"]
    assert "debugging" in feedback


def test_application_falls_back_to_profile_facts(monkeypatch):
    rejected = agents.GroundingReview(checks=[{"claim": "x", "supported": False}])
    monkeypatch.setattr(
        agents,
        "generate_json",
        AsyncMock(side_effect=[letter("x"), rejected, letter("x"), rejected]),
    )
    result = asyncio.run(agents.draft_application(student(), job()))
    assert "Junior Frontend Developer" in result.message
    assert student().summary in result.message
    assert result.message.endswith("Ioana Marin")
