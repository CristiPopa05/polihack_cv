"""Profile merging and server-owned completeness rules shared by all entry paths."""

from ..schemas import MasterProfile


def missing_fields(profile: MasterProfile) -> list[str]:
    missing = []
    if not any(role.strip() for role in profile.target_roles):
        missing.append("target_roles")
    if not any(skill.strip() for skill in profile.skills):
        missing.append("skills")
    if profile.experience_status != "none" and not any(
        item.role.strip() and any(h.strip() for h in item.highlights)
        for item in profile.experience
    ):
        missing.append("experience")
    return missing


def normalize_profile(profile: MasterProfile) -> MasterProfile:
    return profile.model_copy(
        update={"is_complete": not missing_fields(profile)}, deep=True
    )


def merge_profile(current: MasterProfile, extracted: MasterProfile) -> MasterProfile:
    merged = current.model_dump()
    for key in (
        "full_name",
        "email",
        "phone",
        "summary",
        "location_preference",
        "salary_expectation",
        "industry",
        "work_mode",
        "employment_type",
        "availability",
    ):
        value = getattr(extracted, key).strip()
        if value:
            merged[key] = value
    merged["links"] = {
        **current.links,
        **{
            key: value.strip()
            for key, value in extracted.links.items()
            if value.strip()
        },
    }
    for key in ("target_roles", "skills", "education", "languages", "certifications"):
        merged[key] = list(
            dict.fromkeys(
                [
                    *merged[key],
                    *[v.strip() for v in getattr(extracted, key) if v.strip()],
                ]
            )
        )
    if extracted.experience_status != "unknown":
        merged["experience_status"] = extracted.experience_status
    merged["writing_samples"] = current.writing_samples[:]
    merged["reviewed_sections"] = current.reviewed_sections[:]
    merged["section_outcomes"] = dict(current.section_outcomes)
    merged["interview_plan_version"] = current.interview_plan_version
    experiences = [item.model_copy(deep=True) for item in current.experience]
    for new in extracted.experience:
        identity = (
            new.kind,
            new.role.casefold(),
            new.company.casefold(),
            new.period.casefold(),
        )
        old = next(
            (
                item
                for item in experiences
                if (
                    item.kind,
                    item.role.casefold(),
                    item.company.casefold(),
                    item.period.casefold(),
                )
                == identity
            ),
            None,
        )
        if old is None and new.kind == "volunteer":
            old = next(
                (
                    item
                    for item in experiences
                    if item.role.casefold() == new.role.casefold()
                    and item.company.casefold() == new.company.casefold()
                    and item.period.casefold() == new.period.casefold()
                ),
                None,
            )
            if old is not None:
                old.kind = "volunteer"
        if old is None:
            experiences.append(new.model_copy(deep=True))
        else:
            old.highlights = list(dict.fromkeys([*old.highlights, *new.highlights]))
    merged["experience"] = [item.model_dump() for item in experiences]
    return normalize_profile(MasterProfile.model_validate(merged))
