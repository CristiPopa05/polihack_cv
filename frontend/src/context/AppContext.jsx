import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  getJobDetails,
  getMatchedJobs,
  importCVText,
  interviewStep,
  loadWorkspace,
  startInterview,
  login as apiLogin,
  saveCV as apiSaveCV,
  tailorCV as apiTailorCV,
  uploadCV as apiUploadCV,
  prepareApplication,
  submitApplication,
  openPlatformLogin,
  updateApplicationStatus,
  saveInterviewSection,
  prepareMasterCV,
} from "@/services/api";

const AppContext = createContext(null);
const IDLE_AUTO_APPLY = {
  running: false,
  steps: [],
  prepared: 0,
  submitted: 0,
  waiting: 0,
  error: "",
};
const MIN_AUTO_SCORE = 30;
const SESSION_KEY = "jobpilot_local_session";
function storedUser() {
  try {
    const user = JSON.parse(localStorage.getItem(SESSION_KEY));
    return user?.id && user?.fullName ? user : null;
  } catch {
    return null;
  }
}
export function AppProvider({ children }) {
  const [user, setUser] = useState(storedUser);
  const [masterCV, setMasterCV] = useState(null);
  const [conversation, setConversation] = useState([]);
  const [readyForSearch, setReadyForSearch] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const [interviewProgress, setInterviewProgress] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [sources, setSources] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsLoaded, setJobsLoaded] = useState(false);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [tailoredByJobId, setTailoredByJobId] = useState({});
  const [tailoringLoading, setTailoringLoading] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(Boolean(user));
  const [applicationHistory, setApplicationHistory] = useState([]);
  const [error, setError] = useState("");
  const [autoApplyState, setAutoApplyState] = useState(IDLE_AUTO_APPLY);
  const [submitResults, setSubmitResults] = useState({});
  const [revision, setRevision] = useState(0);
  const currentUser = useRef(user);
  currentUser.current = user;
  const tailorFlight = useRef(null);
  const searchFlight = useRef(null);
  const startFlight = useRef(null);
  const report = useCallback(
    (err) => setError(err.message || "Cererea nu a putut fi finalizată."),
    [],
  );
  const acceptInterview = useCallback((state) => {
    setMasterCV(state.cv);
    setConversation(state.history || []);
    setReadyForSearch(Boolean(state.ready_for_search));
    setMissingFields(state.missing_fields || []);
    setInterviewProgress(state.progress || null);
  }, []);
  const beginInterview = useCallback(async () => {
    if (!user) return;
    if (startFlight.current) return startFlight.current;
    const owner = user.id;
    const pending = startInterview(user)
      .then((state) => {
        if (currentUser.current?.id === owner) acceptInterview(state);
        return state;
      })
      .catch((err) => {
        report(err);
        throw err;
      })
      .finally(() => {
        if (startFlight.current === pending) startFlight.current = null;
      });
    startFlight.current = pending;
    return pending;
  }, [user, acceptInterview, report]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    setWorkspaceLoading(true);
    Promise.all([loadWorkspace(user), beginInterview()])
      .then(([workspace]) => {
        if (!active) return;
        setTailoredByJobId(workspace.tailoredByJobId);
        setApplicationHistory(workspace.applications);
        setJobs(workspace.savedJobs);
        setError("");
      })
      .catch((err) => {
        if (active) report(err);
      })
      .finally(() => {
        if (active) setWorkspaceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, revision, beginInterview, report]);
  const loginUser = useCallback(async (credentials) => {
    const result = await apiLogin(credentials);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(result.user));
    } catch {
      /* Optional browser storage. */
    }
    setWorkspaceLoading(true);
    setError("");
    setUser(result.user);
    return result.user;
  }, []);
  const logoutUser = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem("jobpilot_token");
    } catch {
      /* Optional browser storage. */
    }
    setUser(null);
    setMasterCV(null);
    setConversation([]);
    setInterviewProgress(null);
    setReadyForSearch(false);
    setJobs([]);
    setSources([]);
    setSelectedJobIds([]);
    setTailoredByJobId({});
    setApplicationHistory([]);
    setAutoApplyState(IDLE_AUTO_APPLY);
    setSubmitResults({});
    setError("");
    setWorkspaceLoading(false);
    setJobsLoaded(false);
    setJobsLoading(false);
    setTailoringLoading(false);
    tailorFlight.current = null;
    searchFlight.current = null;
    startFlight.current = null;
  }, []);
  const profileChanged = useCallback((cv) => {
    setMasterCV(cv);
    setJobsLoaded(false);
    setSelectedJobIds([]);
    setTailoredByJobId({});
  }, []);
  const handleUploadCV = useCallback(
    async (file) => {
      setError("");
      try {
        const { cv } = await apiUploadCV(file, user);
        profileChanged(cv);
        await beginInterview();
        return cv;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, profileChanged, beginInterview, report],
  );
  const handleImportText = useCallback(
    async (text) => {
      setError("");
      try {
        const { cv } = await importCVText(text, user);
        profileChanged(cv);
        await beginInterview();
        return cv;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, profileChanged, beginInterview, report],
  );
  const handleSaveCV = useCallback(
    async (draft) => {
      setError("");
      try {
        const { cv } = await apiSaveCV(draft, user);
        profileChanged(cv);
        await beginInterview();
        return cv;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, profileChanged, beginInterview, report],
  );
  const handleInterview = useCallback(
    async (message) => {
      setError("");
      try {
        const result = await interviewStep(message, user);
        acceptInterview(result);
        setJobsLoaded(false);
        return result;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, acceptInterview, report],
  );
  const handleSectionAnswer = useCallback(
    async (section, values) => {
      setError("");
      try {
        const result = await saveInterviewSection(section, values, user);
        acceptInterview(result);
        setJobsLoaded(false);
        return result;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, acceptInterview, report],
  );
  const handlePrepareMaster = useCallback(async () => {
    setError("");
    try {
      const result = await prepareMasterCV(user);
      acceptInterview(result);
      return result;
    } catch (err) {
      report(err);
      throw err;
    }
  }, [user, acceptInterview, report]);
  const searchJobs = useCallback(
    async (query = "", location = "") => {
      if (searchFlight.current) return searchFlight.current;
      setJobsLoading(true);
      setError("");
      const owner = user.id;
      const pending = getMatchedJobs(masterCV, user, query, location)
        .then((result) => {
          if (currentUser.current?.id === owner) {
            setJobs(result.jobs);
            setSources(result.sources);
            setJobsLoaded(true);
            setSelectedJobIds([]);
          }
          return result;
        })
        .catch((err) => {
          report(err);
          throw err;
        })
        .finally(() => {
          if (searchFlight.current === pending) searchFlight.current = null;
          if (currentUser.current?.id === owner) setJobsLoading(false);
        });
      searchFlight.current = pending;
      return pending;
    },
    [user, masterCV, report],
  );
  const updateJob = useCallback(
    (job) =>
      setJobs((items) =>
        items.map((item) => (item.id === job.id ? job : item)),
      ),
    [],
  );
  const toggleSelectJob = useCallback(
    (id) =>
      setSelectedJobIds((items) =>
        items.includes(id)
          ? items.filter((item) => item !== id)
          : [...items, id],
      ),
    [],
  );
  const recordTailored = useCallback((job, item) => {
    setTailoredByJobId((previous) => ({ ...previous, [item.jobId]: item }));
    setApplicationHistory((items) => [
      {
        id: `application_${item.jobId}`,
        jobId: item.jobId,
        jobTitle: item.jobTitle,
        company: item.company,
        platform: item.platform,
        applyUrl: job?.applyUrl || "",
        matchScore: item.afterScore,
        status: "ready",
        message: "",
        subject: "",
        tailored: item.backendCV,
      },
      ...items.filter((entry) => entry.jobId !== item.jobId),
    ]);
  }, []);
  const generateTailoredForSelected = useCallback(
    (overrideIds, force = false) => {
      if (tailorFlight.current) return tailorFlight.current;
      const ids = overrideIds || selectedJobIds;
      const targets = jobs.filter(
        (job) => ids.includes(job.id) && (force || !tailoredByJobId[job.id]),
      );
      if (!targets.length) return Promise.resolve([]);
      setError("");
      setTailoringLoading(true);
      const owner = user.id;
      const pending = apiTailorCV(masterCV, targets, user, (item) => {
        if (currentUser.current?.id !== owner) return;
        recordTailored(
          targets.find((entry) => entry.id === item.jobId),
          item,
        );
      })
        .then(({ tailoredCVs }) => tailoredCVs)
        .catch((err) => {
          report(err);
          throw err;
        })
        .finally(() => {
          if (tailorFlight.current === pending) tailorFlight.current = null;
          if (currentUser.current?.id === owner) setTailoringLoading(false);
        });
      tailorFlight.current = pending;
      return pending;
    },
    [
      jobs,
      masterCV,
      selectedJobIds,
      tailoredByJobId,
      user,
      report,
      recordTailored,
    ],
  );
  const preparePersonalApplication = useCallback(
    async (id) => {
      setError("");
      try {
        const result = await prepareApplication(id, user);
        setApplicationHistory((items) =>
          items.map((item) =>
            item.jobId === id
              ? {
                  ...item,
                  message: result.cover_letter,
                  subject: result.subject,
                }
              : item,
          ),
        );
        return result;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, report],
  );
  const sendApplication = useCallback(
    async (jobId, mode = "submit") => {
      setError("");
      try {
        const result = await submitApplication(jobId, user, mode);
        setSubmitResults((items) => ({ ...items, [jobId]: result }));
        if (result.status === "submitted")
          setApplicationHistory((items) =>
            items.map((item) =>
              item.jobId === jobId ? { ...item, status: "applied" } : item,
            ),
          );
        return result;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, report],
  );
  const connectPlatform = useCallback(
    async (platform) => {
      setError("");
      try {
        return await openPlatformLogin(platform);
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [report],
  );
  /*
    Agentul automat: caută joburi, alege cele mai potrivite (cu descriere completă),
    adaptează CV-ul și scrie mesajul pentru fiecare. Trimiterea rămâne la utilizator.
  */
  const autoApply = useCallback(
    async ({ count = 3, autoSubmit = true } = {}) => {
      if (autoApplyState.running) return null;
      if (!masterCV?.isComplete) {
        const message =
          "Completează întâi CV-ul (pasul 1), ca agentul să aibă date pentru candidaturi.";
        setAutoApplyState({ ...IDLE_AUTO_APPLY, error: message });
        throw new Error(message);
      }
      const owner = user.id;
      const alive = () => currentUser.current?.id === owner;
      const steps = [];
      const step = (text, state = "running") => {
        if (steps.length && steps[steps.length - 1].state === "running")
          steps[steps.length - 1] = {
            ...steps[steps.length - 1],
            state: "done",
          };
        steps.push({ text, state });
        if (alive())
          setAutoApplyState((value) => ({ ...value, steps: [...steps] }));
      };
      setError("");
      setAutoApplyState({ ...IDLE_AUTO_APPLY, running: true });
      let prepared = 0;
      let submitted = 0;
      let waiting = 0;
      try {
        let pool = jobs;
        if (!jobsLoaded || !pool.length) {
          step("Caut joburi potrivite profilului tău…");
          pool = (await searchJobs()).jobs;
        }
        const taken = new Set(applicationHistory.map((item) => item.jobId));
        const candidates = pool
          .filter(
            (job) =>
              !taken.has(job.id) && (job.matchScore ?? 100) >= MIN_AUTO_SCORE,
          )
          .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
        const picks = [];
        for (const job of candidates) {
          if (picks.length >= count || !alive()) break;
          let full = job;
          if (!job.descriptionComplete) {
            step(`Citesc anunțul: ${job.title}`);
            try {
              full = await getJobDetails(job.id, user);
              updateJob(full);
            } catch {
              continue;
            }
          }
          if (full.descriptionComplete) picks.push(full);
        }
        if (!picks.length)
          throw new Error(
            "Nu am găsit joburi noi potrivite, cu descriere completă. Încearcă altă căutare în pasul 2.",
          );
        setSelectedJobIds(picks.map((job) => job.id));
        setTailoringLoading(true);
        for (const [index, job] of picks.entries()) {
          if (!alive()) break;
          const label = `${job.company} (${index + 1}/${picks.length})`;
          step(`Adaptez CV-ul pentru ${label}`);
          await apiTailorCV(masterCV, [job], user, (item) => {
            if (alive()) recordTailored(job, item);
          });
          step(`Scriu mesajul de candidatură pentru ${label}`);
          try {
            const letter = await prepareApplication(job.id, user);
            if (alive())
              setApplicationHistory((items) =>
                items.map((item) =>
                  item.jobId === job.id
                    ? {
                        ...item,
                        message: letter.cover_letter,
                        subject: letter.subject,
                      }
                    : item,
                ),
              );
          } catch {
            /* The CV is ready; the message can be regenerated on the Apply page. */
            prepared += 1;
            continue;
          }
          prepared += 1;
          if (autoSubmit && job.applyUrl && alive()) {
            step(
              `Trimit candidatura pe ${job.platform || "site"}: ${label}. Dacă în Chrome apare login sau o verificare, fă-le acolo; agentul continuă singur.`,
            );
            try {
              const result = await submitApplication(job.id, user);
              if (alive())
                setSubmitResults((items) => ({ ...items, [job.id]: result }));
              if (result.status === "submitted") {
                submitted += 1;
                if (alive())
                  setApplicationHistory((items) =>
                    items.map((item) =>
                      item.jobId === job.id
                        ? { ...item, status: "applied" }
                        : item,
                    ),
                  );
              } else {
                waiting += 1;
              }
            } catch {
              waiting += 1;
            }
          }
        }
        step(
          autoSubmit
            ? `Gata: ${submitted} din ${prepared} trimise automat.` +
                (waiting
                  ? ` ${waiting} ${waiting === 1 ? "așteaptă" : "așteaptă"} un pas de la tine (login sau verificare pe site).`
                  : "")
            : `Gata: ${prepared} ${prepared === 1 ? "candidatură pregătită" : "candidaturi pregătite"}. Verifică și trimite.`,
          "done",
        );
        if (alive())
          setAutoApplyState({
            running: false,
            steps: [...steps],
            prepared,
            submitted,
            waiting,
            error: "",
          });
        return { prepared, submitted, waiting };
      } catch (err) {
        if (alive())
          setAutoApplyState({
            running: false,
            steps: steps.map((item) =>
              item.state === "running" ? { ...item, state: "failed" } : item,
            ),
            prepared,
            error: err.message || "Agentul nu a putut termina.",
          });
        throw err;
      } finally {
        if (alive()) setTailoringLoading(false);
      }
    },
    [
      autoApplyState.running,
      masterCV,
      user,
      jobs,
      jobsLoaded,
      searchJobs,
      applicationHistory,
      updateJob,
      recordTailored,
    ],
  );
  const markApplication = useCallback(
    async (id, status) => {
      setError("");
      try {
        await updateApplicationStatus(id, status, user);
        setApplicationHistory((items) =>
          items.map((item) => (item.jobId === id ? { ...item, status } : item)),
        );
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, report],
  );
  return (
    <AppContext.Provider
      value={{
        user,
        masterCV,
        conversation,
        readyForSearch,
        missingFields,
        interviewProgress,
        handleSectionAnswer,
        handlePrepareMaster,
        jobs,
        sources,
        jobsLoading,
        jobsLoaded,
        workspaceLoading,
        error,
        clearError: () => setError(""),
        reloadWorkspace: () => setRevision((value) => value + 1),
        selectedJobIds,
        tailoredByJobId,
        tailoringLoading,
        applicationHistory,
        applyQueue: [],
        loginUser,
        logoutUser,
        beginInterview,
        handleUploadCV,
        handleImportText,
        handleSaveCV,
        handleInterview,
        searchJobs,
        updateJob,
        toggleSelectJob,
        generateTailoredForSelected,
        preparePersonalApplication,
        markApplication,
        autoApply,
        sendApplication,
        connectPlatform,
        submitResults,
        autoApplyState,
        resetAutoApply: () => setAutoApplyState(IDLE_AUTO_APPLY),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp trebuie folosit în AppProvider");
  return context;
}
