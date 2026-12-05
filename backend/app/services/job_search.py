"""Romanian public job sources. No fabricated listings, logins or block bypasses."""

import asyncio
import hashlib
import json
import re
import time
import unicodedata
from urllib.parse import quote, urlencode, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup

from ..schemas.cv import MasterProfile
from ..schemas.job import JobListing

AGENT = "JobPilot/1.0 (public Romanian career listings)"
HOSTS = {
    "www.hipo.ro",
    "hipo.ro",
    "www.bestjobs.eu",
    "bestjobs.eu",
    "www.ejobs.ro",
    "ejobs.ro",
}
_CACHE = {}
_ROBOTS = {}


def normalized(text):
    return "".join(
        char
        for char in unicodedata.normalize("NFKD", text.lower())
        if not unicodedata.combining(char)
    )


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", normalized(text)).strip("-")


def search_links(query, location):
    return {
        "ejobs": "https://www.ejobs.ro/locuri-de-munca/" + slug(query),
        "hipo": "https://www.hipo.ro/locuri-de-munca/cautajob/Toate-Domeniile/Toate-Orasele/"
        + quote(slug(query)),
        "bestjobs": "https://www.bestjobs.eu/ro/locuri-de-munca/"
        + quote(query.strip().replace(" ", "+"), safe="+"),
        "linkedin": "https://www.linkedin.com/jobs/search/?"
        + urlencode({"keywords": query, "location": location or "România"}),
    }


async def _get(client, url, *, robots=True):
    host = urlsplit(url).hostname
    if host not in HOSTS or urlsplit(url).scheme != "https":
        raise ValueError("Unsupported source")
    if robots:
        cached = _ROBOTS.get(host)
        if not cached or time.monotonic() - cached[0] > 3600:
            response = await client.get(f"https://{host}/robots.txt")
            response.raise_for_status()
            parser = RobotFileParser()
            parser.parse(response.text.splitlines())
            cached = (time.monotonic(), parser)
            _ROBOTS[host] = cached
        if not cached[1].can_fetch("JobPilot", url):
            raise ValueError("Source does not allow automated access to this page")
    for _ in range(3):
        async with client.stream("GET", url) as response:
            if response.is_redirect:
                url = urljoin(url, response.headers.get("location", ""))
                if (
                    urlsplit(url).hostname not in HOSTS
                    or urlsplit(url).scheme != "https"
                ):
                    raise ValueError("Unsupported redirect")
                continue
            response.raise_for_status()
            chunks = []
            size = 0
            async for chunk in response.aiter_bytes():
                size += len(chunk)
                if size > 3 * 1024 * 1024:
                    raise ValueError("Source page too large")
                chunks.append(chunk)
            return b"".join(chunks).decode("utf-8", errors="replace")
    raise ValueError("Too many redirects")


def _listing(platform, url, title, company="", location="", description="", **extra):
    if urlsplit(url).hostname not in HOSTS or urlsplit(url).scheme != "https":
        raise ValueError("Unsupported listing URL")
    return JobListing(
        id=platform + "_" + hashlib.sha256(url.encode()).hexdigest()[:20],
        title=title[:250],
        company=company[:250] or "Angajator neprecizat în sursă",
        location=location[:250],
        description=description[:12000],
        platform=platform,
        apply_url=url,
        **extra,
    )


def parse_hipo(html):
    soup = BeautifulSoup(html, "html.parser")
    listings = []
    for anchor in soup.select(".job-item a.job-title[href]"):
        card = anchor.find_parent(class_="job-item")
        url = urljoin("https://www.hipo.ro", anchor["href"])
        if "/locuri_de_munca/" not in url:
            continue
        company_link = card.select_one(
            'a[href*="vizualizareFirma"], a.company-name, .company-name'
        )
        # The public listing URL encodes the employer as a path segment.
        parts = urlsplit(url).path.split("/")
        from urllib.parse import unquote

        company = (
            company_link.get_text(" ", strip=True)
            if company_link
            else unquote(parts[-2]).replace("-", " ")
        )
        text = card.get_text(" ", strip=True)
        location_node = card.select_one(".job-location, .location")
        if location_node is None:
            icon = card.select_one(".fa-map-marker-alt")
            location_node = icon.parent if icon else None
        location = location_node.get_text(" ", strip=True) if location_node else ""
        listings.append(
            _listing(
                "hipo", url, anchor.get_text(" ", strip=True), company, location, text
            )
        )
    return listings


def parse_bestjobs(html):
    soup = BeautifulSoup(html, "html.parser")
    listings = []
    seen = set()
    for anchor in soup.select('a[href*="/loc-de-munca/"]'):
        url = urljoin("https://www.bestjobs.eu", anchor["href"])
        if url in seen:
            continue
        title = anchor.get("aria-label") or anchor.get_text(" ", strip=True)
        if not title:
            continue
        seen.add(url)
        card = anchor.parent
        company_node = card.select_one("span.truncate.font-semibold")
        location_node = card.select_one('a[href*="locuri-de-munca-in-"]')
        listings.append(
            _listing(
                "bestjobs",
                url,
                title,
                company_node.get_text(" ", strip=True) if company_node else "",
                location_node.get_text(" ", strip=True) if location_node else "",
                card.get_text(" ", strip=True),
            )
        )
    return listings


def _nuxt_resolver(data):
    """Nuxt pages embed state as a flat 'devalue' array of index references."""

    def resolve(index, depth=0):
        if depth > 12 or not isinstance(index, int) or not 0 <= index < len(data):
            return None
        value = data[index]
        if isinstance(value, dict):
            return {key: resolve(ref, depth + 1) for key, ref in value.items()}
        if isinstance(value, list):
            if value and value[0] in (
                "Reactive",
                "ShallowReactive",
                "Ref",
                "ShallowRef",
            ):
                return resolve(value[1], depth + 1)
            return [resolve(ref, depth + 1) for ref in value]
        return value

    return resolve


def _in_romania(address):
    text = normalized(address)
    return "romania" in text or "remote" in text


def parse_ejobs(html):
    """Results of the public eJobs search page (Romanian jobs only)."""
    node = BeautifulSoup(html, "html.parser").select_one("#__NUXT_DATA__")
    if node is None or not node.string:
        raise ValueError("eJobs search page format changed")
    data = json.loads(node.string)
    resolve = _nuxt_resolver(data)
    listings = []
    for index, raw in enumerate(data):
        if not (
            isinstance(raw, dict) and {"id", "title", "slug", "locations"} <= raw.keys()
        ):
            continue
        job = resolve(index)
        if not isinstance(job, dict) or not job.get("id") or not job.get("slug"):
            continue
        addresses = [
            place.get("address", "")
            for place in job.get("locations") or []
            if isinstance(place, dict)
        ]
        # eJobs also lists jobs abroad (Germany, Poland…); keep Romania/remote only.
        if not any(_in_romania(address) for address in addresses):
            continue
        company = job.get("company") if isinstance(job.get("company"), dict) else {}
        location = "; ".join(
            address.removesuffix(", România") for address in addresses if address
        )
        listings.append(
            _listing(
                "ejobs",
                f"https://www.ejobs.ro/user/locuri-de-munca/{job['slug']}/{job['id']}",
                str(job.get("title") or ""),
                str(company.get("name") or ""),
                location,
                published_at=str(job.get("creationDate") or ""),
                salary=str(job.get("salary") or ""),
            )
        )
    return listings[:40]


SHORT_TERMS = {"it", "hr", "qa", "ui", "ux", "pr", "bi"}


def rank_job(job, profile, query, location):
    text = normalized(job.title + " " + job.description + " " + job.location)
    matched = [skill for skill in profile.skills if normalized(skill) in text]
    # Short acronyms (IT, HR, QA…) carry most of the meaning in queries like "Internship IT".
    role_terms = [
        term
        for term in re.findall(r"\w+", normalized(query))
        if len(term) > 2 or term in SHORT_TERMS
    ]
    title_words = set(re.findall(r"\w+", normalized(job.title)))
    role_overlap = sum(
        (term in title_words)
        if term in SHORT_TERMS
        else (term in normalized(job.title))
        for term in role_terms
    ) / max(1, len(role_terms))
    # This is explicitly a preliminary relevance estimate, not the AI hiring score.
    score = round(60 * role_overlap + 30 * len(matched) / max(1, len(profile.skills)))
    if location and normalized(location) in normalized(job.location):
        score += 10
    return job.model_copy(
        update={
            "matched_skills": matched,
            "match_score": min(100, score),
            "match_reasoning": "Relevanță preliminară după titlu și competențele declarate; evaluarea AI folosește descrierea completă.",
        }
    )


async def search_jobs(
    profile: MasterProfile, query: str, location: str, platforms: list[str]
):
    query = query.strip() or (profile.target_roles[0] if profile.target_roles else "")
    location = location.strip() or profile.location_preference
    urls = search_links(query, location)
    statuses = []
    listings = []
    async with httpx.AsyncClient(
        timeout=12, headers={"User-Agent": AGENT}, follow_redirects=False
    ) as client:

        async def source(platform):
            if platform == "linkedin":
                return [], {
                    "platform": platform,
                    "status": "external",
                    "search_url": urls[platform],
                    "message": "Căutare directă pe LinkedIn; preluarea automată necesită o integrare autorizată.",
                }
            key = (platform, normalized(query))
            cached = _CACHE.get(key)
            try:
                if cached and time.monotonic() - cached[0] < 300:
                    items = cached[1]
                else:
                    html = await _get(client, urls[platform])
                    items = await asyncio.to_thread(
                        {
                            "ejobs": parse_ejobs,
                            "hipo": parse_hipo,
                            "bestjobs": parse_bestjobs,
                        }[platform],
                        html,
                    )
                    if len(_CACHE) > 48:
                        _CACHE.clear()
                    _CACHE[key] = (time.monotonic(), items)
                return items, {
                    "platform": platform,
                    "status": "live",
                    "search_url": urls[platform],
                    "count": len(items),
                    "message": "Anunțuri preluate din pagina publică a platformei.",
                }
            except (httpx.HTTPError, ValueError) as exc:
                if isinstance(
                    exc, httpx.HTTPStatusError
                ) and exc.response.status_code in (401, 403, 429):
                    # The site refuses automated access; we do not get around it.
                    return [], {
                        "platform": platform,
                        "status": "external",
                        "search_url": urls[platform],
                        "message": "Platforma nu permite căutarea automată. Deschide căutarea direct pe site.",
                    }
                return [], {
                    "platform": platform,
                    "status": "unavailable",
                    "search_url": urls[platform],
                    "message": "Platforma nu a furnizat rezultate acum. Poți continua căutarea direct pe site.",
                }

        results = await asyncio.gather(
            *(
                source(platform)
                for platform in dict.fromkeys(platforms)
                if platform in urls
            )
        )
        for items, status in results:
            listings.extend(items)
            statuses.append(status)
    unique = {job.id: rank_job(job, profile, query, location) for job in listings}
    jobs = sorted(unique.values(), key=lambda job: job.match_score, reverse=True)[:50]
    return {
        "jobs": [job.model_dump() for job in jobs],
        "sources": statuses,
        "query": query,
        "location": location,
    }


async def hydrate_job(job: JobListing) -> JobListing:
    if job.description_complete:
        return job
    async with httpx.AsyncClient(
        timeout=12, headers={"User-Agent": AGENT}, follow_redirects=False
    ) as client:
        try:
            html = await _get(client, job.apply_url)
            soup = BeautifulSoup(html, "html.parser")
            for script in soup.select('script[type="application/ld+json"]'):
                try:
                    structured = json.loads(script.string or script.get_text())
                except (ValueError, TypeError):
                    continue
                entries = structured if isinstance(structured, list) else [structured]
                for entry in entries:
                    if (
                        not isinstance(entry, dict)
                        or entry.get("@type") != "JobPosting"
                    ):
                        continue
                    text = BeautifulSoup(
                        entry.get("description", ""), "html.parser"
                    ).get_text("\n", strip=True)
                    if len(text) > 120:
                        return job.model_copy(
                            update={
                                "description": text[:20000],
                                "description_complete": True,
                            }
                        )
            sections = soup.select(".jobs-show-main-description__section")
            if sections:
                text = "\n\n".join(
                    section.get_text("\n", strip=True) for section in sections
                )
                if len(text) > 120:
                    return job.model_copy(
                        update={
                            "description": text[:20000],
                            "description_complete": True,
                        }
                    )
            content = soup.select_one(
                ".job-description, #job-description, .job_details, .job-details, [itemprop=description]"
            )
            if content is None and job.platform == "hipo":
                content = soup.select_one(
                    ".jd, .job-description-container, .job-content"
                )
            if content:
                text = content.get_text("\n", strip=True)
                if len(text) > 120:
                    return job.model_copy(
                        update={
                            "description": text[:20000],
                            "description_complete": True,
                        }
                    )
        except (httpx.HTTPError, ValueError):
            pass
    return job
