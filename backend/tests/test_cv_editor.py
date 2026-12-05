"""Focused integrity checks for the professional CV editing step."""

import asyncio
from unittest.mock import AsyncMock

import pytest

from app import agents
from app.schemas import Experience, MasterProfile
from app.services.llm_client import AIOutputError


def candidate():
    return MasterProfile(
        full_name="Ana Ștefănescu",
        target_roles=["Lucrător comercial"],
        skills=["Relații cu clienții"],
        experience=[
            Experience(
                role="Lucrător comercial",
                company="Magazin Exemplu",
                period="2023-2025",
                highlights=["am instruit 3 colegi noi"],
            )
        ],
        writing_samples=["am instruit 3 colegi noi"],
    )


def test_edit_preserves_identity_evidence_and_original(monkeypatch):
    original = candidate()
    snapshot = original.model_dump()
    generate = AsyncMock(
        side_effect=[
            agents.PreparedCopy(
                summary="Experiență în comerț și instruirea colegilor.",
                experience_copies=[
                    agents.ExperienceCopy(
                        experience_index=0, highlights=["Instruirea a 3 colegi noi."]
                    )
                ],
            ),
            agents.GroundingReview(supported=True),
        ]
    )
    monkeypatch.setattr(agents, "generate_json", generate)
    polished = asyncio.run(agents.prepare_master_profile(original))
    assert original.model_dump() == snapshot
    assert polished.experience[0].highlights == ["Instruirea a 3 colegi noi."]
    assert polished.writing_samples == original.writing_samples
    assert polished.model_dump(
        exclude={"experience", "summary"}
    ) == original.model_dump(exclude={"experience", "summary"})
    assert polished.experience[0].model_dump(
        exclude={"highlights"}
    ) == original.experience[0].model_dump(exclude={"highlights"})
    assert generate.await_count == 2


@pytest.mark.parametrize(
    "copies",
    [[], [agents.ExperienceCopy(experience_index=0, highlights=["Una", "Alta"])]],
)
def test_missing_or_dropped_evidence_is_not_saved(monkeypatch, copies):
    original = candidate()
    snapshot = original.model_dump()
    generate = AsyncMock(
        return_value=agents.PreparedCopy(
            summary="Profil profesional.", experience_copies=copies
        )
    )
    monkeypatch.setattr(agents, "generate_json", generate)
    with pytest.raises(AIOutputError):
        asyncio.run(agents.prepare_master_profile(original))
    assert original.model_dump() == snapshot
    assert generate.await_count == 1


def test_unsupported_copy_is_rejected_without_mutating_profile(monkeypatch):
    original = candidate()
    snapshot = original.model_dump()
    monkeypatch.setattr(
        agents,
        "generate_json",
        AsyncMock(
            side_effect=[
                agents.PreparedCopy(
                    summary="Manager de magazin.",
                    experience_copies=[
                        agents.ExperienceCopy(
                            experience_index=0,
                            highlights=["Coordonarea echipei comerciale."],
                        )
                    ],
                ),
                agents.GroundingReview(
                    supported=False,
                    unsupported_claims=["Coordonarea echipei nu este confirmată."],
                ),
            ]
        ),
    )
    with pytest.raises(AIOutputError):
        asyncio.run(agents.prepare_master_profile(original))
    assert original.model_dump() == snapshot
