import { DEMO_MASTER_CV, DEMO_USER } from '../mocks/cvMock.js';
import { MOCK_JOBS } from '../mocks/jobsMock.js';
import { buildTailoredCVForJob } from '../mocks/tailorMock.js';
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

// Explicit opt-in mock mode for running frontend standalone without backend.
// Always false by default so real backend errors never fall back silently.
const IS_MOCK_API = import.meta.env?.VITE_MOCK_API === 'true';
const mockStore = {
  profiles: {},
  applications: {},
};

const mockWait = (ms = 260) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function isProfileComplete(profile) {
  return Boolean(
    profile?.target_roles?.length &&
      profile?.skills?.length &&
      profile?.experience?.length
  );
}

function getMockProfile(uid) {
  return mockStore.profiles[uid] || null;
}

function saveMockProfile(uid, rawCV, fileName) {
  const profile = toMasterProfile(rawCV);
  const completed = { ...profile, is_complete: isProfileComplete(profile) };
  mockStore.profiles[uid] = completed;
  return {
    cv: fromMasterProfile(completed, { userId: uid, fileName }),
    warnings: [],
  };
}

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
  if (IS_MOCK_API) {
    await mockWait(420);
    return saveMockProfile(
      userId(user),
      {
        ...DEMO_MASTER_CV,
        fullName: user?.fullName || DEMO_MASTER_CV.fullName,
        email: user?.email || DEMO_MASTER_CV.email,
        fileName: file.name,
      },
      file.name
    );
  }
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
  if (IS_MOCK_API) {
    await mockWait(380);
    return saveMockProfile(
      userId(user),
      {
        ...DEMO_MASTER_CV,
        fullName: user?.fullName || DEMO_MASTER_CV.fullName,
        email: user?.email || DEMO_MASTER_CV.email,
        targetRole: targetRole.trim() || DEMO_MASTER_CV.targetRole,
        summary: cvText.trim().slice(0, 320) || DEMO_MASTER_CV.summary,
        fileName: 'CV_importat_text.txt',
      },
      'CV_importat_text.txt'
    );
  }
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
  if (IS_MOCK_API) {
    await mockWait(300);
    return saveMockProfile(userId(user), cvData, cvData.fileName);
  }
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
  if (IS_MOCK_API) {
    await mockWait(360);
    const uid = userId(user);
    const existing = getMockProfile(uid);
    const seed = existing
      ? fromMasterProfile(existing, { userId: uid })
      : {
          ...DEMO_MASTER_CV,
          fullName: user?.fullName || DEMO_MASTER_CV.fullName,
          email: user?.email || DEMO_MASTER_CV.email,
        };
    const saved = saveMockProfile(
      uid,
      {
        ...seed,
        summary: message.trim() || seed.summary,
      },
      seed.fileName
    );
    return {
      cv: saved.cv,
      agentReply:
        'Super, am salvat informațiile în profilul tău demo! Ce tehnologii sau proiecte personale ai vrea să punem în evidență pentru joburile dorite?',
    };
  }
  const result = await requestApi('/api/interview', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId(user), message }),
  });
  return {
    cv: fromMasterProfile(result.profile, { userId: userId(user) }),
    agentReply: result.agent_reply,
  };
}

export async function getMatchedJobs(masterCV) {
  return {
    jobs: MOCK_JOBS.map((job) =>
      scoreJob({ ...job, isDemo: true }, masterCV)
    ).sort((a, b) => b.matchScore - a.matchScore),
  };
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
  if (IS_MOCK_API) {
    const uid = userId(user);
    mockStore.applications[uid] = mockStore.applications[uid] || {};
    for (const job of selectedJobs) {
      await mockWait(340);
      const mockTailored = buildTailoredCVForJob(masterCV, job);
      const backendShaped = {
        headline: job.title,
        summary: mockTailored.naturalSummary,
        matched_skills: mockTailored.emphasizedSkills,
        experience: mockTailored.adaptedHighlights.map((hl) => ({
          kind: 'experience',
          role: hl.section,
          company: job.company,
          period: '',
          highlights: [hl.naturalText],
        })),
        match_score: mockTailored.afterScore,
        match_reasoning:
          job.whyItFits ||
          `Profilul tău acoperă cerințele cheie pentru ${job.title} la ${job.company}.`,
      };
      mockStore.applications[uid][job.id] = {
        job_data: {
          title: job.title,
          company: job.company,
          description: job.description || '',
        },
        tailored_cv: backendShaped,
        status: 'ready',
      };
      const item = fromTailoredCV(backendShaped, job, masterCV);
      tailoredCVs.push(item);
      onResult(item);
    }
    return { tailoredCVs };
  }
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
  if (IS_MOCK_API) {
    await mockWait(180);
    const uid = userId(user);
    const profile = getMockProfile(uid);
    const cv = profile ? fromMasterProfile(profile, { userId: uid }) : null;
    const savedApps = mockStore.applications[uid] || {};
    const tailoredByJobId = {};
    const applications = [];
    const savedJobs = [];
    for (const [id, application] of Object.entries(savedApps)) {
      const sample = MOCK_JOBS.find((item) => item.id === id);
      const job = {
        ...(sample || {}),
        id,
        title: application.job_data.title,
        company: application.job_data.company,
        description: application.job_data.description,
        isDemo: Boolean(sample),
        platform: sample?.platform || 'Anunț introdus',
        location: sample?.location || '',
        requirements: sample?.requirements || [],
        matchedSkills: application.tailored_cv.matched_skills,
        missingSkills: [],
        matchScore: application.tailored_cv.match_score,
        breakdown: sample?.breakdown || {},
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
        status: 'Pregătit',
        message: tailoredByJobId[id].coverMessage,
        channel: job.channel || 'manual',
        applyTarget: job.applyTarget || '',
      });
    }
    return { cv, tailoredByJobId, applications, savedJobs };
  }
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
  if (IS_MOCK_API) {
    await mockWait(320);
    const profile = getMockProfile(userId(user));
    const answers = Object.fromEntries(
      questions.map((question) => {
        const lower = question.toLowerCase();
        if (lower.includes('salariu')) {
          return [
            question,
            profile?.salary_expectation ||
              'Nespecificat în profil (poți adăuga intervalul dorit în profilul Master).',
          ];
        }
        if (lower.includes('începe') || lower.includes('incepe')) {
          return [
            question,
            'Disponibil pentru discuții și start în 1–2 săptămâni, cu program flexibil pentru facultate.',
          ];
        }
        return [
          question,
          `Bazat pe profilul lui ${profile?.full_name || user?.fullName || 'candidat'}: experiență practică în ${(profile?.skills || ['React', 'JavaScript']).slice(0, 4).join(', ')}.`,
        ];
      })
    );
    return { answers };
  }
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
