import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const CATALOG = JSON.parse(
  readFileSync(
    new URL('../../../backend/app/data/sample_jobs.json', import.meta.url),
    'utf8'
  )
);

function empty() {
  return {
    full_name: '',
    email: '',
    phone: '',
    summary: '',
    links: {},
    target_roles: [],
    location_preference: '',
    salary_expectation: '',
    skills: [],
    experience: [],
    education: [],
    is_complete: false,
  };
}
function candidate() {
  return {
    ...empty(),
    full_name: 'Ana Test',
    email: 'ana@example.com',
    target_roles: ['Python Developer'],
    skills: ['Python', 'FastAPI'],
    experience: [
      {
        kind: 'project',
        role: 'Campus API',
        company: '',
        period: '2025',
        highlights: ['Am creat un API FastAPI pentru 20 de colegi.'],
      },
    ],
    is_complete: true,
  };
}
async function backend(
  page,
  { initial = empty(), failTailor = false, badUpload = false } = {}
) {
  const state = {
    profile: initial,
    applications: {},
    tailorCalls: 0,
    uploaded: false,
    errors: [],
    customJobs: [],
  };
  page.on('pageerror', (error) => state.errors.push(error.message));
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body =
      request.method() === 'GET' || path.endsWith('/upload')
        ? null
        : request.postDataJSON();
    const respond = (json, status = 200) => route.fulfill({ status, json });
    if (path.startsWith('/api/dashboard/'))
      return respond({
        profile: state.profile,
        applications: state.applications,
      });
    if (path === '/api/cv/profile') {
      state.profile = {
        ...empty(),
        ...body.profile,
        is_complete: Boolean(
          body.profile.target_roles.length &&
          body.profile.skills.length &&
          body.profile.experience.length
        ),
      };
      return respond({
        profile: state.profile,
        source: 'json',
        missing_fields: [],
        warnings: [],
      });
    }
    if (path === '/api/cv/upload') {
      state.uploaded = request
        .headers()
        ['content-type'].includes('multipart/form-data; boundary=');
      if (badUpload)
        return respond(
          {
            detail: {
              code: 'invalid_cv_file',
              message: 'Fișierul PDF nu poate fi citit.',
            },
          },
          422
        );
      state.profile = candidate();
      return respond({
        profile: state.profile,
        source: 'txt',
        missing_fields: [],
        warnings: [],
      });
    }
    if (path === '/api/interview') {
      state.profile = candidate();
      return respond({
        profile: state.profile,
        agent_reply: 'Ce salariu dorești?',
      });
    }
    if (path === '/api/tailor-job') {
      state.tailorCalls++;
      if (failTailor)
        return respond(
          { detail: { message: 'Provider unavailable. Reîncearcă.' } },
          503
        );
      const tailored = {
        headline: state.profile.target_roles[0],
        summary: state.profile.experience[0].highlights[0],
        matched_skills: state.profile.skills,
        experience: state.profile.experience,
        match_score: 63,
        match_reasoning:
          'Python este relevant, Docker nu este menționat în profil.',
      };
      state.applications[body.job_id] = {
        job_data: body,
        tailored_cv: tailored,
        status: 'ready',
      };
      return respond(tailored);
    }
    if (path === '/api/answer-questions')
      return respond({
        answers: Object.fromEntries(
          body.questions.map((question) => [
            question,
            'Nespecificat în profil / Not provided in profile.',
          ])
        ),
      });
    if (path === '/api/jobs' && request.method() === 'GET')
      return respond({
        jobs: [...state.customJobs, ...CATALOG].map((job) => ({
          owner_id: null,
          ...job,
          match: null,
        })),
      });
    if (path === '/api/jobs' && request.method() === 'POST') {
      const saved = { ...body.job, owner_id: body.user_id };
      state.customJobs.unshift(saved);
      return respond({ ...saved, match: body.match }, 201);
    }
    if (path === '/api/jobs/matches')
      return respond({ saved: body.matches.length });
    return respond({ detail: { message: 'Unexpected route: ' + path } }, 404);
  });
  return state;
}
async function login(page) {
  await page.goto('/auth');
  await page
    .getByRole('button', { name: 'Continuă în mod demo', exact: true })
    .click();
  await expect(page).toHaveURL(/\/cv$/);
}
async function addJob(page) {
  await page.getByRole('link', { name: 'Joburi', exact: true }).click();
  await page.getByLabel('Titlu', { exact: true }).fill('Python Backend');
  await page.getByLabel('Companie', { exact: true }).fill('Example Hiring');
  await page
    .getByLabel('Descrierea jobului', { exact: true })
    .fill('API REST cu Python și FastAPI.');
  await page
    .getByLabel('Skill-uri cerute, separate prin virgulă (opțional)')
    .fill('Python, FastAPI, Docker');
  await page
    .getByRole('button', { name: 'Adaugă și selectează jobul' })
    .click();
}

test('demo profile → custom job → real-contract tailoring → answers → persisted reload', async ({
  page,
}) => {
  const state = await backend(page);
  await login(page);
  await page.getByRole('button', { name: /Încarcă CV-ul tău/ }).click();
  await page
    .getByRole('button', {
      name: 'Încarcă profilul demo (date fictive)',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'CV-ul tău principal' })
  ).toBeVisible();
  expect(state.profile.links.github).toBeTruthy();
  expect(
    state.profile.experience.some((item) => item.kind === 'project')
  ).toBeTruthy();
  await addJob(page);
  await page.getByRole('button', { name: 'Personalizează CV-urile' }).click();
  await expect(
    page.getByRole('heading', { name: 'CV-uri personalizate' })
  ).toBeVisible();
  await expect(page.getByText('Scor AI: 63%')).toBeVisible();
  expect(state.tailorCalls).toBe(1);
  await page
    .getByRole('button', { name: 'Pregătește aplicarea', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Aplicări pregătite' })
  ).toBeVisible();
  await expect(page.getByText('Pregătit', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Generează răspunsurile' }).click();
  await expect(page.getByText(/Not provided in profile/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Pregătit', { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBeTruthy();
  expect(state.errors).toEqual([]);
});

test('uploaded files use multipart, failures stay visible without a fake profile', async ({
  page,
}) => {
  const state = await backend(page, { badUpload: true });
  await login(page);
  await page.getByRole('button', { name: /Încarcă CV-ul tău/ }).click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'invalid.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('invalid'),
    });
  await expect(page.getByRole('alert')).toContainText(
    'Fișierul PDF nu poate fi citit.'
  );
  await expect(page.getByText('Atinge pentru a alege un fișier')).toBeVisible();
  expect(state.uploaded).toBeTruthy();
  expect(state.profile.full_name).toBe('');
  expect(state.errors).toEqual([]);
});

test('AI interview updates the saved profile and shows the next question', async ({
  page,
}) => {
  const state = await backend(page);
  await login(page);
  await page.getByRole('button', { name: 'Discută cu agentul AI' }).click();
  await page
    .getByLabel('Mesajul tău')
    .fill('Caut Python. Am creat un API FastAPI pentru 20 de colegi.');
  await page.getByRole('button', { name: 'Trimite mesajul' }).click();
  await expect(page.getByText('Ce salariu dorești?')).toBeVisible();
  await page.getByRole('button', { name: 'Vezi profilul pregătit' }).click();
  await expect(page.getByText('Campus API', { exact: true })).toBeVisible();
  expect(state.errors).toEqual([]);
});

test('tailoring errors do not create retry loops or a success screen', async ({
  page,
}) => {
  const state = await backend(page, { initial: candidate(), failTailor: true });
  await login(page);
  await expect(
    page.getByRole('heading', { name: 'CV-ul tău principal' })
  ).toBeVisible();
  await addJob(page);
  await page.getByRole('button', { name: 'Personalizează CV-urile' }).click();
  await expect(page.getByRole('alert')).toContainText('Provider unavailable');
  await expect(
    page.getByRole('button', { name: 'Personalizează CV-urile' })
  ).toBeEnabled();
  expect(state.tailorCalls).toBe(1);
  expect(Object.keys(state.applications)).toHaveLength(0);
  expect(state.errors).toEqual([]);
});

test('manual builder persists project facts, contact links and education', async ({ page }) => {
  const state = await backend(page);
  await login(page);
  await page.getByRole('button', { name: /Construiește CV pas cu pas/ }).click();
  await page.getByPlaceholder('Ex: Junior Frontend Developer').fill('Python Developer');
  await page.getByPlaceholder('github.com/utilizator').fill('https://github.com/example');
  await page.getByRole('button', { name: 'Continuă', exact: true }).click();
  await page.getByPlaceholder('Universitate / Facultate (ex: UTCN)').fill('Universitate');
  await page.getByPlaceholder('Specializare (ex: Calculatoare și IT)').fill('Informatică');
  await page.getByRole('button', { name: 'Continuă', exact: true }).click();
  await page.getByPlaceholder('Nume proiect (ex: CampusFlow)').fill('Campus API');
  await page.getByPlaceholder('Ce problemă rezolvă și ce impact a avut?').fill('API folosit de 20 de colegi.');
  await page.getByPlaceholder('Tehnologii (ex: React, Tailwind, SQL)').fill('Python, FastAPI');
  await page.getByRole('button', { name: 'Continuă', exact: true }).click();
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  await page.getByRole('button', { name: 'Continuă', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizează și salvează CV-ul' }).click();
  await expect(page.getByRole('heading', { name: 'CV-ul tău principal' })).toBeVisible();
  expect(state.profile.links.github).toBe('https://github.com/example');
  expect(state.profile.education[0]).toContain('Informatică');
  expect(state.profile.experience).toEqual([{ kind: 'project', role: 'Campus API', company: '', period: '', highlights: ['API folosit de 20 de colegi.', 'Tehnologii: Python, FastAPI'] }]);
  await page.reload();
  await expect(page.getByText('Campus API', { exact: true })).toBeVisible();
  await expect(page.getByText('Informatică', { exact: true })).toBeVisible();
  expect(state.errors).toEqual([]);
});
