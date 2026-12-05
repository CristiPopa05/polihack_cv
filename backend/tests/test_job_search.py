import asyncio
import json

import httpx

from app.schemas.cv import MasterProfile
from app.schemas.job import JobListing
from app.services import job_search


def ejobs_page(jobs):
    """Build a minimal eJobs search page with Nuxt 'devalue' state."""
    data = []

    def add(value):
        data.append(value)
        return len(data) - 1

    for job in jobs:
        locations = [add({"address": add(address)}) for address in job["addresses"]]
        add(
            {
                "id": add(job["id"]),
                "title": add(job["title"]),
                "slug": add(job["slug"]),
                "company": add({"name": add(job["company"])}),
                "locations": add(locations),
                "salary": add(job.get("salary", "")),
            }
        )
    return (
        '<html><script id="__NUXT_DATA__" type="application/json">'
        + json.dumps(data)
        + "</script></html>"
    )


def test_ejobs_keeps_romanian_jobs_and_drops_jobs_abroad():
    html = ejobs_page(
        [
            {
                "id": 1,
                "title": "HR Specialist",
                "slug": "hr-specialist",
                "company": "Firma SRL",
                "addresses": ["Sector 1, București, România"],
                "salary": "6000 RON",
            },
            {
                "id": 2,
                "title": "Werkstudent im Bereich Human Resources (m/w/d)",
                "slug": "werkstudent",
                "company": "GmbH",
                "addresses": ["München, Germania"],
            },
            {
                "id": 3,
                "title": "Customer Support",
                "slug": "customer-support",
                "company": "Remote SRL",
                "addresses": ["Remote (de acasă)"],
            },
        ]
    )
    jobs = job_search.parse_ejobs(html)
    assert [job.title for job in jobs] == ["HR Specialist", "Customer Support"]
    assert jobs[0].company == "Firma SRL"
    assert jobs[0].location == "Sector 1, București"
    assert jobs[0].salary == "6000 RON"
    assert (
        jobs[0].apply_url == "https://www.ejobs.ro/user/locuri-de-munca/hr-specialist/1"
    )


def test_short_acronyms_count_in_ranking():
    profile = MasterProfile()
    it_job = JobListing(
        id="a",
        title="Internship IT Support",
        company="x",
        platform="hipo",
        apply_url="https://www.hipo.ro/a",
    )
    other = JobListing(
        id="b",
        title="Commercial Internship",
        company="x",
        platform="hipo",
        apply_url="https://www.hipo.ro/b",
    )

    def rank(job):
        return job_search.rank_job(job, profile, "Internship IT", "").match_score

    assert rank(it_job) > rank(other)
    # "it" inside another word must not count as the acronym.
    bait = other.model_copy(update={"title": "Internship Digital"})
    assert rank(bait) == rank(other)


def test_blocked_platform_is_reported_as_external(monkeypatch):
    async def blocked(client, url, *, robots=True):
        request = httpx.Request("GET", url)
        raise httpx.HTTPStatusError(
            "403", request=request, response=httpx.Response(403, request=request)
        )

    monkeypatch.setattr(job_search, "_get", blocked)
    job_search._CACHE.clear()
    result = asyncio.run(
        job_search.search_jobs(MasterProfile(), "vanzari", "", ["bestjobs"])
    )
    assert result["jobs"] == []
    assert result["sources"][0]["status"] == "external"
    assert result["sources"][0]["search_url"].startswith("https://www.bestjobs.eu/")


def test_ejobs_description_is_read_from_detail_page(monkeypatch):
    page = (
        '<div class="jobs-show-main-description__section">'
        + "Responsabilități: recrutare, onboarding și administrare personal. " * 4
        + "</div>"
    )

    async def fake_get(client, url, *, robots=True):
        return page

    monkeypatch.setattr(job_search, "_get", fake_get)
    job = JobListing(
        id="ejobs_x",
        title="HR",
        company="x",
        platform="ejobs",
        apply_url="https://www.ejobs.ro/user/locuri-de-munca/hr/1",
    )
    hydrated = asyncio.run(job_search.hydrate_job(job))
    assert hydrated.description_complete
    assert hydrated.description.startswith("Responsabilități")
