import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fromMasterProfile,
  fromTailoredCV,
  scoreJob,
  toMasterProfile,
} from '../src/services/contracts.js';
import { requestApi, tailorCV } from '../src/services/api.js';

const cv = {
  fullName: 'Ana Test',
  email: 'ana@example.com',
  phone: '',
  summary: 'Profil declarat.',
  github: 'https://github.com/example',
  linkedin: '',
  location: 'Remote',
  salaryExpectation: '2000 EUR',
  targetRole: 'Python Developer',
  targetRoles: ['Python Developer', 'Backend Engineer'],
  skills: ['Python', 'FastAPI'],
  education: [
    {
      institution: 'Universitate',
      degree: 'Informatică',
      period: '2023–2027',
      highlights: 'Proiect software',
    },
  ],
  experience: [
    {
      role: 'Intern',
      organization: 'Example',
      period: '2025',
      impact: 'API pentru 20 de colegi.\nAm scris teste.',
    },
  ],
  projects: [
    {
      name: 'Campus API',
      organization: 'University Lab',
      description: 'Am creat API-ul.',
      tech: 'Python, FastAPI',
      link: 'https://example.com',
      period: '2024',
    },
  ],
};
const backend = {
  headline: 'Python Developer',
  summary: 'API pentru 20 de colegi.',
  matched_skills: ['Python'],
  experience: [
    {
      kind: 'project',
      role: 'Campus API',
      company: '',
      period: '2024',
      highlights: ['Am creat API-ul.'],
    },
  ],
  match_score: 42,
  match_reasoning: 'Python este relevant, lipsesc alte cerințe.',
};

test('UI → API → UI preserves projects, links, multi-role preferences and education', () => {
  const profile = toMasterProfile(cv);
  assert.equal(profile.experience[1].kind, 'project');
  const restored = fromMasterProfile({ ...profile, is_complete: true });
  const again = toMasterProfile(restored);
  assert.deepEqual(again, profile);
  assert.equal(restored.projects[0].tech, cv.projects[0].tech);
  assert.equal(restored.projects[0].link, cv.projects[0].link);
});
test('imported single-string education and arbitrary links are preserved', () => {
  const profile = {
    ...toMasterProfile(cv),
    education: ['Universitatea Tehnică — 2025'],
    links: { portfolio: 'https://example.com' },
  };
  assert.deepEqual(
    toMasterProfile(fromMasterProfile(profile)).education,
    profile.education
  );
  assert.equal(
    toMasterProfile(fromMasterProfile(profile)).links.portfolio,
    'https://example.com'
  );
});
test('tailored UI uses exact returned facts and never increases the provider score', () => {
  const mapped = fromTailoredCV(
    backend,
    { id: 'j1', company: 'Hiring', title: 'Developer', matchScore: 90 },
    cv
  );
  assert.equal(mapped.afterScore, 42);
  assert.equal(mapped.naturalSummary, backend.summary);
  assert.deepEqual(
    mapped.adaptedHighlights.map((item) => item.naturalText),
    ['Am creat API-ul.']
  );
  assert.deepEqual(mapped.emphasizedSkills, ['Python']);
  assert.ok(mapped.fileName.endsWith('.json'));
  assert.ok(!mapped.coverMessage.includes('NordicSoft'));
});
test('keyword estimates do not force high scores or show undeclared skills', () => {
  const job = scoreJob(
    { requiredSkills: ['Python', 'React', 'SQL', 'Docker'] },
    cv
  );
  assert.equal(job.matchScore, 25);
  assert.deepEqual(job.matchedSkills, ['Python']);
  assert.deepEqual(job.missingSkills, ['React', 'SQL', 'Docker']);
});
test('multipart upload leaves Content-Type boundary to the browser', async (context) => {
  let captured;
  context.mock.method(globalThis, 'fetch', async (_url, options) => {
    captured = options;
    return Response.json({ ok: true });
  });
  const body = new FormData();
  body.append('file', new Blob(['CV']), 'cv.txt');
  await requestApi('/api/cv/upload', { method: 'POST', body });
  assert.equal(captured.headers['Content-Type'], undefined);
  assert.equal(captured.body, body);
});
test('backend error details are readable and do not silently fall back to mock success', async (context) => {
  context.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { detail: { code: 'ai_unavailable', message: 'Provider unavailable' } },
      { status: 503 }
    )
  );
  await assert.rejects(
    requestApi('/api/interview', { method: 'POST', body: '{}' }),
    /Provider unavailable/
  );
});
test('per-job tailoring calls the live route with the selected user and preserves partial results', async (context) => {
  const calls = [];
  const partial = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    return calls.length === 1
      ? Response.json(backend)
      : Response.json({ detail: { message: 'Retry later' } }, { status: 503 });
  });
  await assert.rejects(
    tailorCV(
      { ...cv, isComplete: true },
      [
        { id: 'one', title: 'Python', company: 'A', description: 'FastAPI' },
        { id: 'two', title: 'Python', company: 'B', description: 'APIs' },
      ],
      { id: 'local_test' },
      (item) => partial.push(item)
    ),
    /Retry later/
  );
  assert.equal(calls[0].url, '/api/tailor-job');
  assert.equal(calls[0].body.user_id, 'local_test');
  assert.equal(calls[1].body.job_id, 'two');
  assert.equal(partial.length, 1);
  assert.equal(partial[0].afterScore, 42);
});
