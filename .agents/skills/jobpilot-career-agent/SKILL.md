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

The preparation endpoint uses `prepare_master_profile` to edit the summary and
highlights together. Preserve source indices, contribution counts, all identity
and employment metadata, and the original conversation. Reject incomplete edits
or unsupported claims before storage. Check role-specific attribution, not just
whether a claim appears somewhere in the profile. Use examples in the runtime
guide only for style; they are never candidate evidence. This workflow improves
prompting and review, not the underlying provider's trained model weights.

For ATS-friendly PDFs keep one column, selectable Unicode text, ordinary section
headings and name/contact details in the page body. Avoid tables, text boxes,
photos, icons, hidden keywords and repeated identity in headers/footers. Retain
truthful source terminology. Verify both templates with text extraction as well
as rendered page inspection, including multi-page CVs. Parser checks are local
compatibility checks, never certification by an ATS or a guarantee of hiring.
Run the limited regression check with `python scripts/check_cv_pdf.py` from
`backend/`; do not call a live AI provider for PDF formatting checks.

Useful primary references:
- https://europass.europa.eu/en/create-europass-cv
- https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse
- https://eures.europa.eu/four-tips-writing-cv-when-you-have-limited-experience-2021-02-26_en
