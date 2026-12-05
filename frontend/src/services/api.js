import { DEMO_MASTER_CV, DEMO_USER } from '@/mocks/cvMock';
import { MOCK_JOBS } from '@/mocks/jobsMock';
import { buildTailoredCVForJob } from '@/mocks/tailorMock';
import { INITIAL_APPLICATION_HISTORY } from '@/mocks/applicationsMock';

/**
 * Singurul punct de integrare între Frontend și Backend (Cloudflare Workers + SQL).
 *
 * Când backend-ul este gata, setați VITE_API_URL în frontend/.env
 * (ex: VITE_API_URL=https://api.jobpilot.workers.dev) și înlocuiți blocurile mock
 * de mai jos cu apeluri fetch către API_BASE_URL.
 */
export const API_BASE_URL = import.meta.env.VITE_API_URL || '';

function wait(ms = 400) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getAuthToken() {
  try {
    return localStorage.getItem('jobpilot_token') || '';
  } catch {
    return '';
  }
}

/**
 * Helper pregătit pentru apelurile reale către Cloudflare Workers.
 * Va fi folosit la activarea integrării reale.
 */
export async function requestApi(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({}));
    throw new Error(errorPayload.message || `Eroare API (${response.status})`);
  }

  return response.json();
}

/**
 * Autentificare utilizator
 *
 * TODO: POST /api/auth/login
 * Request JSON:
 * {
 *   "email": "alex.popescu@student.utcluj.ro",
 *   "password": "********"
 * }
 * Response JSON (200 OK):
 * {
 *   "access_token": "jwt_token",
 *   "token_type": "bearer",
 *   "user": { "id": "usr_1", "fullName": "Alex Popescu", "email": "alex@..." }
 * }
 */
export async function login({ email, password, isDemo = false }) {
  await wait(isDemo ? 320 : 450);

  if (isDemo) {
    return {
      access_token: 'demo_jwt_token_jobpilot',
      token_type: 'bearer',
      user: DEMO_USER,
    };
  }

  if (!email || !password) {
    throw new Error('Completează adresa de email și parola.');
  }

  const inferredName = email
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

  return {
    access_token: 'mock_jwt_token_login',
    token_type: 'bearer',
    user: {
      id: `usr_${Date.now()}`,
      fullName: inferredName || 'Utilizator JobPilot',
      email,
      isDemo: false,
    },
  };
}

/**
 * Creare cont nou
 *
 * TODO: POST /api/auth/register
 * Request JSON:
 * {
 *   "fullName": "Alex Popescu",
 *   "email": "alex.popescu@student.utcluj.ro",
 *   "password": "********"
 * }
 * Response JSON (201 Created):
 * {
 *   "access_token": "jwt_token",
 *   "token_type": "bearer",
 *   "user": { "id": "usr_1", "fullName": "Alex Popescu", "email": "alex@..." }
 * }
 */
export async function register({ fullName, email, password }) {
  await wait(480);

  if (!fullName?.trim() || !email?.trim() || !password?.trim()) {
    throw new Error('Te rugăm să completezi toate câmpurile.');
  }

  return {
    access_token: 'mock_jwt_token_register',
    token_type: 'bearer',
    user: {
      id: `usr_${Date.now()}`,
      fullName: fullName.trim(),
      email: email.trim(),
      isDemo: false,
    },
  };
}

/**
 * Încărcare CV (PDF/DOCX) și extragere structurată cu AI
 *
 * TODO: POST /api/cv/upload (multipart/form-data cu câmpul "file")
 * Request: FormData { file: File (.pdf | .docx) }
 * Response JSON (200 OK):
 * {
 *   "cv": {
 *     "id": "cv_1",
 *     "fileName": "CV.pdf",
 *     "completeness": 94,
 *     "fullName": "...",
 *     "email": "...",
 *     "phone": "...",
 *     "location": "...",
 *     "targetRole": "...",
 *     "github": "...",
 *     "linkedin": "...",
 *     "summary": "...",
 *     "education": [{ "id": "...", "institution": "...", "degree": "...", "period": "...", "highlights": "..." }],
 *     "projects": [{ "id": "...", "name": "...", "description": "...", "tech": "...", "link": "..." }],
 *     "skills": ["React", "JavaScript"],
 *     "experience": [{ "id": "...", "role": "...", "organization": "...", "period": "...", "impact": "..." }]
 *   }
 * }
 */
export async function uploadCV(file, userOverride = null) {
  await wait(550);

  const fileName = file?.name || DEMO_MASTER_CV.fileName;
  return {
    cv: {
      ...DEMO_MASTER_CV,
      fileName,
      fullName: userOverride?.fullName || DEMO_MASTER_CV.fullName,
      email: userOverride?.email || DEMO_MASTER_CV.email,
      updatedAt: 'Actualizat acum',
    },
  };
}

/**
 * Salvare sau actualizare CV principal construit pas cu pas / editat manual
 *
 * TODO: PUT /api/cv/me
 * Request JSON:
 * {
 *   "fullName": "...", "email": "...", "phone": "...", "location": "...",
 *   "targetRole": "...", "github": "...", "linkedin": "...", "summary": "...",
 *   "education": [...], "projects": [...], "skills": [...], "experience": [...]
 * }
 * Response JSON (200 OK):
 * {
 *   "cv": { "...MasterCV salvat cu id, completeness și updatedAt..." }
 * }
 */
export async function saveCV(cvData) {
  await wait(420);

  let score = 45;
  if (cvData.fullName && cvData.email) score += 15;
  if (cvData.education?.some((item) => item.institution)) score += 10;
  if (cvData.projects?.some((item) => item.name)) score += 10;
  if (cvData.skills?.length >= 3) score += 10;
  if (cvData.experience?.some((item) => item.role)) score += 10;

  return {
    cv: {
      ...cvData,
      id: cvData.id || `cv_${Date.now()}`,
      fileName:
        cvData.fileName ||
        `CV_${(cvData.fullName || 'Profil').replace(/\s+/g, '_')}.pdf`,
      completeness: Math.min(100, score),
      updatedAt: 'Salvat acum',
    },
  };
}

/**
 * Descoperire joburi compatibile și scoruri de potrivire
 *
 * TODO: GET /api/jobs?filter=all|remote|junior|high_match
 * (sau POST /api/jobs/search cu { "cvId": "...", "filters": {...} })
 * Response JSON (200 OK):
 * {
 *   "jobs": [
 *     {
 *       "id": "job_01",
 *       "title": "Junior Frontend Developer (React)",
 *       "company": "Veridion Labs",
 *       "location": "București / Remote",
 *       "workMode": "Remote",
 *       "level": "Junior",
 *       "platform": "LinkedIn",
 *       "salary": "5.500 – 7.200 RON net",
 *       "channel": "email",
 *       "applyTarget": "talent@veridionlabs.ro",
 *       "matchScore": 93,
 *       "breakdown": { "skills": 95, "experience": 88, "roleFit": 94 },
 *       "matchedSkills": ["React", "JavaScript"],
 *       "missingSkills": ["Testing Library"],
 *       "whyItFits": "...",
 *       "description": "...",
 *       "requirements": ["..."]
 *     }
 *   ]
 * }
 */
export async function getMatchedJobs(masterCV = null) {
  await wait(420);

  const userSkills = new Set(
    (masterCV?.skills || []).map((skill) => skill.toLowerCase())
  );

  if (userSkills.size === 0) {
    return { jobs: MOCK_JOBS };
  }

  const enriched = MOCK_JOBS.map((job) => {
    const dynamicMatched = job.matchedSkills.filter((skill) =>
      userSkills.has(skill.toLowerCase())
    );
    const bonus = Math.min(4, Math.max(-4, dynamicMatched.length - 4));
    const adjustedScore = Math.max(65, Math.min(97, job.matchScore + bonus));

    return {
      ...job,
      matchScore: adjustedScore,
    };
  }).sort((a, b) => b.matchScore - a.matchScore);

  return { jobs: enriched };
}

/**
 * Generare CV-uri personalizate și naturalizate (ATS-safe) pentru joburile selectate
 *
 * TODO: POST /api/tailor/generate
 * Request JSON:
 * {
 *   "cvId": "cv_master_01",
 *   "jobIds": ["job_01", "job_02"],
 *   "naturalMode": true
 * }
 * Response JSON (200 OK):
 * {
 *   "tailoredCVs": [
 *     {
 *       "jobId": "job_01",
 *       "fileName": "CV_Alex_Popescu_Veridion_Labs.pdf",
 *       "beforeScore": 93,
 *       "afterScore": 97,
 *       "naturalMode": true,
 *       "naturalScore": 96,
 *       "atsSafe": true,
 *       "naturalSummary": "...",
 *       "adaptedHighlights": [...],
 *       "emphasizedSkills": [...],
 *       "keywordsAdded": [...],
 *       "changesLog": [...],
 *       "coverMessage": "..."
 *     }
 *   ]
 * }
 */
export async function tailorCV(masterCV, selectedJobs) {
  await wait(580);

  const tailoredCVs = selectedJobs.map((job) =>
    buildTailoredCVForJob(masterCV, job)
  );

  return { tailoredCVs };
}

/**
 * Trimitere automată a aplicației pentru un job (Email direct / Platformă)
 *
 * TODO: POST /api/applications/apply
 * Request JSON:
 * {
 *   "jobId": "job_01",
 *   "tailoredFileName": "CV_Alex_Popescu_Veridion_Labs.pdf",
 *   "channel": "email",
 *   "applyTarget": "talent@veridionlabs.ro",
 *   "message": "Bună echipa...",
 *   "naturalMode": true
 * }
 * Response JSON (200 OK):
 * {
 *   "application": {
 *     "id": "app_123",
 *     "jobId": "job_01",
 *     "status": "Trimis",
 *     "sentAt": "2026-12-05T19:55:00Z"
 *   }
 * }
 */
export async function sendApplications(applicationItem) {
  await wait(520);

  const now = new Date();
  const timeLabel = `Astăzi, ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  return {
    application: {
      ...applicationItem,
      id: applicationItem.id || `app_${Date.now()}_${applicationItem.jobId}`,
      status: 'Trimis',
      sentAt: timeLabel,
    },
  };
}

/**
 * Istoric complet al aplicărilor utilizatorului
 *
 * TODO: GET /api/applications
 * Query opțional: ?status=Trimis|În așteptare|Eroare
 * Response JSON (200 OK):
 * {
 *   "applications": [
 *     {
 *       "id": "app_hist_01",
 *       "jobId": "job_hist_1",
 *       "jobTitle": "Junior React Developer",
 *       "company": "ClujPay Systems",
 *       "platform": "LinkedIn",
 *       "channel": "email",
 *       "applyTarget": "jobs@clujpay.ro",
 *       "fileName": "CV_Alex_Popescu_ClujPay.pdf",
 *       "matchScore": 91,
 *       "status": "Trimis",
 *       "sentAt": "Ieri, 14:22",
 *       "message": "..."
 *     }
 *   ]
 * }
 */
export async function getApplicationHistory() {
  await wait(320);
  return { applications: INITIAL_APPLICATION_HISTORY };
}
