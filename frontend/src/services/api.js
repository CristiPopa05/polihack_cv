import {
  fromMasterProfile,
  fromTailoredCV,
  toMasterProfile,
} from "./contracts.js";

export const API_BASE_URL = (import.meta.env?.VITE_API_URL || "").replace(
  /\/$/,
  "",
);
const uid = (user) => user?.id || "demo_user";

export async function requestApi(path, options = {}) {
  const { binary = false, timeoutMs = 120000, ...requestOptions } = options;
  const multipart = requestOptions.body instanceof FormData;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...requestOptions,
      signal: requestOptions.signal || controller.signal,
      headers: {
        ...(requestOptions.body && !multipart
          ? { "Content-Type": "application/json" }
          : {}),
        ...requestOptions.headers,
      },
    });
    if (response.ok && binary) return response.arrayBuffer();
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = payload.detail;
      throw new Error(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join("; ")
          : detail?.message ||
              payload.message ||
              `Eroare API (${response.status})`,
      );
    }
    return payload;
  } catch (error) {
    if (error.name === "AbortError")
      throw new Error("Cererea a durat prea mult. Poți încerca din nou.");
    if (error instanceof TypeError)
      throw new Error(
        "Nu se poate contacta serverul. Verifică conexiunea și încearcă din nou.",
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export const TOKEN_KEY = "jobpilot_token";

// Accounts live in the backend `users` table (Supabase); the JWT stays in localStorage.
export async function login({
  fullName = "",
  email = "",
  password = "",
  mode = "login",
}) {
  if (!email.trim() || !password)
    throw new Error("Completează emailul și parola.");
  if (mode === "register" && !fullName.trim())
    throw new Error("Completează numele tău.");
  const result = await requestApi(`/api/auth/${mode}`, {
    method: "POST",
    body: JSON.stringify(
      mode === "register"
        ? { email: email.trim(), password, full_name: fullName.trim() }
        : { email: email.trim(), password },
    ),
  });
  try {
    localStorage.setItem(TOKEN_KEY, result.access_token);
  } catch {
    /* Optional browser storage. */
  }
  return {
    user: {
      id: result.user.id,
      fullName: result.user.full_name || result.user.email,
      email: result.user.email,
    },
  };
}
export const register = (credentials) =>
  login({ ...credentials, mode: "register" });
const convert = (result, user, fileName) => ({
  cv: fromMasterProfile(result.profile, { userId: uid(user), fileName }),
  warnings: result.warnings,
});

export async function uploadCV(file, user) {
  if (!(file instanceof File))
    throw new Error("Alege un fișier PDF, DOCX sau TXT.");
  const body = new FormData();
  body.append("file", file);
  body.append("user_id", uid(user));
  body.append("mode", "replace");
  return convert(
    await requestApi("/api/cv/upload", { method: "POST", body }),
    user,
    file.name,
  );
}
export async function importCVText(cvText, user) {
  return convert(
    await requestApi("/api/cv/import", {
      method: "POST",
      body: JSON.stringify({
        user_id: uid(user),
        cv_text: cvText,
        mode: "replace",
      }),
    }),
    user,
  );
}
export async function saveCV(cvData, user) {
  return convert(
    await requestApi("/api/cv/profile", {
      method: "PUT",
      body: JSON.stringify({
        user_id: uid(user),
        profile: toMasterProfile(cvData),
      }),
    }),
    user,
  );
}
export async function startInterview(user) {
  const result = await requestApi("/api/onboarding/start", {
    method: "POST",
    body: JSON.stringify({
      user_id: uid(user),
      full_name: user.fullName,
      email: user.email || "",
    }),
  });
  return {
    ...result,
    cv: fromMasterProfile(result.profile, { userId: uid(user) }),
  };
}
export async function interviewStep(message, user) {
  const result = await requestApi("/api/interview", {
    method: "POST",
    body: JSON.stringify({ user_id: uid(user), message }),
  });
  return {
    ...result,
    cv: fromMasterProfile(result.profile, { userId: uid(user) }),
    agentReply: result.agent_reply,
  };
}
export async function saveInterviewSection(section, values, user) {
  const result = await requestApi("/api/onboarding/section", {
    method: "POST",
    body: JSON.stringify({ user_id: uid(user), section, ...values }),
  });
  return {
    ...result,
    cv: fromMasterProfile(result.profile, { userId: uid(user) }),
  };
}
export async function prepareMasterCV(user) {
  const result = await requestApi("/api/cv/prepare", {
    method: "POST",
    body: JSON.stringify({ user_id: uid(user) }),
  });
  return {
    ...result,
    cv: fromMasterProfile(result.profile, { userId: uid(user) }),
  };
}
export function mapJob(job) {
  return {
    ...job,
    applyUrl: job.apply_url,
    matchScore: job.match_score,
    matchedSkills: job.matched_skills || [],
    missingSkills: [],
    requirements: [],
    descriptionComplete: job.description_complete,
    workMode: "",
    level: "",
    breakdown: {},
    whyItFits: job.match_reasoning || "",
    isDemo: false,
  };
}
export async function getMatchedJobs(
  masterCV,
  user,
  query = "",
  location = "",
) {
  const result = await requestApi("/api/jobs/search", {
    method: "POST",
    body: JSON.stringify({ user_id: uid(user), query, location }),
  });
  return { ...result, jobs: result.jobs.map(mapJob) };
}
export async function getJobDetails(id, user) {
  return mapJob(
    await requestApi(
      `/api/jobs/details/${encodeURIComponent(id)}?user_id=${encodeURIComponent(uid(user))}`,
    ),
  );
}
export async function tailorCV(masterCV, jobs, user, onResult = () => {}) {
  if (!masterCV?.isComplete)
    throw new Error("Completează întâi profilul împreună cu agentul.");
  const tailoredCVs = [];
  for (const job of jobs) {
    const result = await requestApi("/api/tailor-job", {
      method: "POST",
      body: JSON.stringify({
        user_id: uid(user),
        job_id: job.id,
        title: job.title,
        company: job.company,
        description: job.description || job.title,
        platform: job.platform || "",
        location: job.location || "",
        apply_url: job.applyUrl || "",
      }),
    });
    const item = fromTailoredCV(result, job, masterCV);
    tailoredCVs.push(item);
    onResult(item);
  }
  return { tailoredCVs };
}
export function pdfPath(
  user,
  { jobId = "", template = "modern", download = false } = {},
) {
  return `/api/cv/${encodeURIComponent(uid(user))}/pdf?${new URLSearchParams({ template, ...(jobId ? { job_id: jobId } : {}), ...(download ? { download: "true" } : {}) })}`;
}
export function pdfDownloadUrl(user, options) {
  return API_BASE_URL + pdfPath(user, { ...options, download: true });
}
export function fetchPdf(user, options) {
  return requestApi(pdfPath(user, options), { binary: true });
}

export async function loadWorkspace(user) {
  const dashboard = await requestApi(
    `/api/dashboard/${encodeURIComponent(uid(user))}`,
  );
  const profile = dashboard.profile;
  const cv =
    profile.full_name || profile.skills.length || profile.experience.length
      ? fromMasterProfile(profile, { userId: uid(user) })
      : null;
  const tailoredByJobId = {};
  const applications = [];
  const savedJobs = [];
  for (const [id, application] of Object.entries(dashboard.applications)) {
    const data = application.job_data;
    const job = mapJob({
      id,
      title: data.title,
      company: data.company,
      description: data.description,
      platform: data.platform,
      location: data.location,
      apply_url: data.apply_url,
      match_score: application.tailored_cv.match_score,
      matched_skills: application.tailored_cv.matched_skills,
      match_reasoning: application.tailored_cv.match_reasoning,
      description_complete: true,
    });
    savedJobs.push(job);
    tailoredByJobId[id] = fromTailoredCV(application.tailored_cv, job, cv);
    applications.push({
      id: `application_${id}`,
      jobId: id,
      jobTitle: data.title,
      company: data.company,
      platform: data.platform,
      applyUrl: data.apply_url,
      matchScore: application.tailored_cv.match_score,
      status: application.status,
      message: application.cover_letter,
      subject: application.subject,
      tailored: application.tailored_cv,
    });
  }
  return { cv, tailoredByJobId, applications, savedJobs };
}
export async function prepareApplication(jobId, user) {
  return requestApi("/api/applications/draft", {
    method: "POST",
    body: JSON.stringify({ user_id: uid(user), job_id: jobId }),
  });
}
// Agentul deschide site-ul anunțului (Chrome local) și trimite CV-ul + mesajul.
// status: submitted | filled | needs_login | needs_user | unsupported
export async function submitApplication(jobId, user, mode = "submit") {
  return requestApi("/api/applications/submit", {
    method: "POST",
    // The agent may wait a few minutes while the user logs in on the site.
    timeoutMs: 6 * 60 * 1000,
    body: JSON.stringify({ user_id: uid(user), job_id: jobId, mode }),
  });
}
export async function openPlatformLogin(platform) {
  return requestApi("/api/automation/login", {
    method: "POST",
    body: JSON.stringify({ platform }),
  });
}
export async function updateApplicationStatus(jobId, status, user) {
  return requestApi("/api/applications/status", {
    method: "PATCH",
    body: JSON.stringify({ user_id: uid(user), job_id: jobId, status }),
  });
}
// Compatibility for callers integrating employer form questions later; the main
// product flow prepares the application automatically instead of asking the user
// to compose generic form questions.
export async function answerQuestions(questions, user) {
  return requestApi("/api/answer-questions", {
    method: "POST",
    body: JSON.stringify({ user_id: uid(user), questions }),
  });
}
