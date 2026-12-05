---
name: jobpilot-career-agent
description: Maintain JobPilot's structured career interview, factual CV writing and PDF coverage. Use when editing onboarding questions, progress, candidate skills, volunteering or CV quality in this repository; not for unrelated frontend or external job-platform automation.
---

# JobPilot career agent

Paths below are relative to the repository root. Read `backend/app/services/interview_plan.py` for the maintained stage plan and
`backend/app/knowledge/career_quality.md` for the guide loaded by the runtime AI.
Do not duplicate the stage order or calculate progress independently in React.

Keep contact/location inputs deterministic. Use AI to extract narrative answers
and ask occupation-specific follow-ups. Distinguish an unanswered section from
an explicitly declined or non-applicable section. Suggested skills become profile
facts only after confirmation. Preserve the wording supplied by the candidate.
Volunteering must retain organization, role, period and real contribution.

When changing public fields, update exported schemas using
`backend/scripts/export_contracts.py`. Check PDF output for omitted sections,
readability, diacritics and page breaks; avoid adding progress/UI metadata to the
PDF. Reuse the project's frontend and PDF workflows where relevant. Keep edits
within the requested scope and preserve the user's current publication rules.

Useful primary references:
- https://europass.europa.eu/en/create-europass-cv
- https://eures.europa.eu/four-tips-writing-cv-when-you-have-limited-experience-2021-02-26_en
