import { DEMO_MASTER_CV, DEMO_USER } from '../mocks/cvMock.js';
import { MOCK_JOBS } from '../mocks/jobsMock.js';
import {
  fromMasterProfile,
  fromTailoredCV,
  scoreJob,
  toMasterProfile,
} from './contracts.js';

// Empty URL uses Vite's same-origin /api proxy, including on a phone over LAN.
export const API_BASE_URL = (import.meta.env?.VITE_API_URL || '').replace(
  /\/$/,
  ''
);

export async function requestApi(path, options = {}) {
  const multipart = options.body instanceof FormData;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: options.signal || controller.signal,
      headers: {
        ...(options.body && !multipart
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...options.headers,
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = payload.detail;
      const message = Array.isArray(detail)
        ? detail.map((item) => item.msg).join('; ')
        : detail?.message ||
          payload.message ||
          `Eroare API (${response.status})`;
      throw new Error(message);
    }
    return payload;
  } catch (error) {
    if (error.name === 'AbortError')
      throw new Error('Cererea a durat prea mult. Încearcă din nou.');
    if (error instanceof TypeError)
      throw new Error(
        'Nu se poate contacta backend-ul. Verifică serverul și conexiunea.'
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export const TOKEN_KEY = 'jobpilot_token';

// Accounts live in the backend `users` table; the JWT is kept in localStorage.
export async function login({
  fullName = '',
  email = '',
  password = '',
  isDemo = false,
  mode = 'login',
}) {
  if (isDemo) return { user: { ...DEMO_USER, id: 'demo_user' } };
  if (!email.trim() || !password)
    throw new Error('Completează emailul și parola.');
  if (mode === 'register' && !fullName.trim())
    throw new Error('Completează numele complet.');
  const result = await requestApi(`/api/auth/${mode}`, {
    method: 'POST',
    body: JSON.stringify(
      mode === 'register'
        ? { email: email.trim(), password, full_name: fullName.trim() }
        : { email: email.trim(), password }
    ),
  });
  try {
    localStorage.setItem(TOKEN_KEY, result.access_token);
  } catch {
    /* Optional storage */
  }
  return {
    user: {
      id: result.user.id,
      fullName: result.user.full_name || result.user.email,
      email: result.user.email,
      isDemo: false,
    },
  };
}
export const register = (credentials) =>
  login({ ...credentials, mode: 'register' });

const userId = (user) => user?.id || 'demo_user';
const convert = (result, user, fileName) => ({
  cv: fromMasterProfile(result.profile, { userId: userId(user), fileName }),
  warnings: result.warnings,
});

export async function uploadCV(file, user) {
  // Explicit demo action imports a real structured fictional CV, not a fake upload.
  if (!file) return saveCV(DEMO_MASTER_CV, user);
  if (!(file instanceof File))
    throw new Error('Alege un fișier PDF, DOCX sau TXT valid.');
  const body = new FormData();
  body.append('file', file);
  body.append('user_id', userId(user));
  body.append('mode', 'replace');
  return convert(
    await requestApi('/api/cv/upload', { method: 'POST', body }),
    user,
    file.name
  );
}

export async function importCVText(cvText, user, targetRole = '') {
  const result = await requestApi('/api/cv/import', {
    method: 'POST',
    body: JSON.stringify({
      user_id: userId(user),
      cv_text: cvText,
      mode: 'replace',
      target_roles: targetRole.trim() ? [targetRole.trim()] : [],
    }),
  });
  return convert(result, user);
}

export async function saveCV(cvData, user) {
  const result = await requestApi('/api/cv/profile', {
    method: 'PUT',
    body: JSON.stringify({
      user_id: userId(user),
      profile: toMasterProfile(cvData),
    }),
  });
  return convert(result, user, cvData.fileName);
}

export async function interviewStep(message, user) {
  const result = await requestApi('/api/interview', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId(user), message }),
  });
  return {
    cv: fromMasterProfile(result.profile, { userId: userId(user) }),
    agentReply: result.agent_reply,
  };
}

// Backend job (jobs table) -> UI job. Demo fixtures only add display extras.
function fromApiJob(job) {
  const sample = MOCK_JOBS.find((item) => item.id === job.id);
  return {
    ...(sample || {}),
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    workMode: job.work_mode,
    level: job.level,
    platform: job.platform || 'Anunț introdus',
    salary: job.salary,
    description: job.description,
    requirements: job.requirements,
    requiredSkills: job.required_skills,
    channel: job.apply_email ? 'email' : job.apply_url ? 'platform' : 'manual',
    applyTarget: job.apply_email || job.apply_url,
    isDemo: Boolean(sample),
    isCustom: Boolean(job.owner_id),
  };
}

const toApiMatch = (job) => ({
  job_id: job.id,
  overall_score: job.matchScore,
  skills_score: job.breakdown?.skills ?? null,
  matched_skills: job.matchedSkills,
  missing_skills: job.missingSkills,
  why_it_fits: job.whyItFits || '',
});

const toApiJob = (job) => ({
  id: job.id,
  title: job.title.trim(),
  company: job.company.trim(),
  location: job.location || '',
  work_mode: job.workMode || '',
  level: job.level || '',
  platform: job.platform || '',
  description: job.description.trim(),
  requirements: job.requirements || [],
  required_skills: job.requiredSkills || [],
});

// Jobs come from Supabase (shared catalog + jobs this user added). Scores are
// computed here from the CV and saved to job_matches so they persist.
export async function getMatchedJobs(masterCV, user) {
  const result = await requestApi(
    `/api/jobs?user_id=${encodeURIComponent(userId(user))}`
  );
  const jobs = result.jobs
    .map((job) => scoreJob(fromApiJob(job), masterCV))
    .sort((a, b) => b.matchScore - a.matchScore);
  if (masterCV?.skills?.length && jobs.length) {
    // Best effort: a failed score save must not hide the job list.
    requestApi('/api/jobs/matches', {
      method: 'PUT',
      body: JSON.stringify({
        user_id: userId(user),
        matches: jobs.map(toApiMatch),
      }),
    }).catch(() => {});
  }
  return { jobs };
}

export async function saveJob(job, user) {
  const saved = await requestApi('/api/jobs', {
    method: 'POST',
    body: JSON.stringify({
      user_id: userId(user),
      job: toApiJob(job),
      match: toApiMatch(job),
    }),
  });
  return fromApiJob(saved);
}

export async function tailorCV(
  masterCV,
  selectedJobs,
  user,
  onResult = () => {}
) {
  if (!masterCV?.isComplete)
    throw new Error(
      'Completează rolul dorit, skill-urile și cel puțin o experiență sau un proiect cu realizări.'
    );
  const tailoredCVs = [];
  // Sequential requests respect provider rate limits and preserve completed work.
  for (const job of selectedJobs) {
    const result = await requestApi('/api/tailor-job', {
      method: 'POST',
      body: JSON.stringify({
        user_id: userId(user),
        job_id: job.id,
        title: job.title,
        company: job.company,
        description: [job.description, ...(job.requirements || [])].join('\n'),
      }),
    });
    const item = fromTailoredCV(result, job, masterCV);
    tailoredCVs.push(item);
    onResult(item);
  }
  return { tailoredCVs };
}

export async function loadWorkspace(user) {
  const dashboard = await requestApi(
    `/api/dashboard/${encodeURIComponent(userId(user))}`
  );
  const profile = dashboard.profile;
  const hasProfile =
    profile.full_name ||
    profile.skills.length ||
    profile.experience.length ||
    profile.education.length;
  const cv = hasProfile
    ? fromMasterProfile(profile, { userId: userId(user) })
    : null;
  const tailoredByJobId = {};
  const applications = [];
  const savedJobs = [];
  for (const [id, application] of Object.entries(dashboard.applications)) {
    const data = application.job_data;
    const sample = MOCK_JOBS.find((item) => item.id === id);
    const job = {
      ...(sample || {}),
      id,
      title: data.title,
      company: data.company,
      description: data.description,
      isDemo: Boolean(sample),
      platform: sample?.platform || 'Anunț introdus',
      location: sample?.location || '',
      requirements: sample?.requirements || [],
      matchedSkills: application.tailored_cv.matched_skills,
      missingSkills: [],
      matchScore: application.tailored_cv.match_score,
      breakdown: {},
      whyItFits: application.tailored_cv.match_reasoning,
      workMode: sample?.workMode || '',
      level: sample?.level || '',
    };
    savedJobs.push(job);
    tailoredByJobId[id] = fromTailoredCV(application.tailored_cv, job, cv);
    applications.push({
      id: `application_${id}`,
      jobId: id,
      jobTitle: job.title,
      company: job.company,
      platform: job.platform,
      fileName: tailoredByJobId[id].fileName,
      matchScore: application.tailored_cv.match_score,
      status:
        {
          ready: 'Pregătit',
          applied: 'Trimis',
          interview: 'Interviu',
          rejected: 'Respins',
        }[application.status] || 'Pregătit',
      message: tailoredByJobId[id].coverMessage,
      channel: job.channel || 'manual',
      applyTarget: job.applyTarget || '',
    });
  }
  return { cv, tailoredByJobId, applications, savedJobs };
}

export async function answerQuestions(questions, user) {
  return requestApi('/api/answer-questions', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId(user), questions }),
  });
}

export async function sendApplications() {
  throw new Error(
    'Trimiterea automată și exportul PDF nu sunt încă disponibile. CV-ul este pregătit, nu trimis.'
  );
}
