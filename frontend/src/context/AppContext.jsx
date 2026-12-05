import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  answerQuestions,
  getMatchedJobs,
  importCVText,
  interviewStep,
  loadWorkspace,
  login as apiLogin,
  saveJob as apiSaveJob,
  saveCV as apiSaveCV,
  tailorCV as apiTailorCV,
  uploadCV as apiUploadCV,
} from '@/services/api';
import { scoreJob } from '@/services/contracts';

const AppContext = createContext(null);
const SESSION_KEY = 'jobpilot_local_session';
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
  const [jobs, setJobs] = useState([]);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [tailoredByJobId, setTailoredByJobId] = useState({});
  const [tailoringLoading, setTailoringLoading] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(Boolean(user));
  const [applyQueue, setApplyQueue] = useState([]);
  const [applicationHistory, setApplicationHistory] = useState([]);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const currentUser = useRef(user);
  currentUser.current = user;
  const inFlight = useRef(null);

  const report = useCallback(
    (err) => setError(err.message || 'Cererea nu a putut fi finalizată.'),
    []
  );
  useEffect(() => {
    if (!user) return;
    let active = true;
    setWorkspaceLoading(true);
    loadWorkspace(user)
      .then(async (workspace) => {
        const { jobs: samples } = await getMatchedJobs(workspace.cv, user);
        if (!active) return;
        setMasterCV(workspace.cv);
        setJobs([
          ...workspace.savedJobs,
          ...samples.filter(
            (job) => !workspace.savedJobs.some((saved) => saved.id === job.id)
          ),
        ]);
        setTailoredByJobId(workspace.tailoredByJobId);
        setApplicationHistory(workspace.applications);
        setError('');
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
  }, [user, revision, report]);

  const loginUser = useCallback(async (credentials) => {
    const result = await apiLogin(credentials);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(result.user));
    } catch {
      /* Optional local persistence */
    }
    setWorkspaceLoading(true);
    setError('');
    setUser(result.user);
    return result.user;
  }, []);
  const logoutUser = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('jobpilot_token');
    } catch {
      /* Optional storage */
    }
    setUser(null);
    setMasterCV(null);
    setJobs([]);
    setSelectedJobIds([]);
    setTailoredByJobId({});
    setApplyQueue([]);
    setApplicationHistory([]);
    setError('');
    setWorkspaceLoading(false);
    setTailoringLoading(false);
    inFlight.current = null;
  }, []);

  const acceptCV = useCallback(async (cv, owner) => {
    if (currentUser.current?.id !== owner.id) return cv;
    setMasterCV(cv);
    setSelectedJobIds([]);
    setTailoredByJobId({});
    setApplyQueue([]);
    const { jobs: saved } = await getMatchedJobs(cv, owner);
    if (currentUser.current?.id === owner.id)
      setJobs((previous) => [
        ...previous
          .filter(
            (job) => !job.isDemo && !saved.some((item) => item.id === job.id)
          )
          .map((job) => scoreJob(job, cv)),
        ...saved,
      ]);
    return cv;
  }, []);
  const handleUploadCV = useCallback(
    async (file) => {
      setError('');
      try {
        const { cv } = await apiUploadCV(file, user);
        return await acceptCV(cv, user);
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, acceptCV, report]
  );
  const handleSaveCV = useCallback(
    async (draft) => {
      setError('');
      try {
        const { cv } = await apiSaveCV(draft, user);
        return await acceptCV(cv, user);
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, acceptCV, report]
  );
  const handleImportText = useCallback(
    async (text, role) => {
      setError('');
      try {
        const { cv } = await importCVText(text, user, role);
        return await acceptCV(cv, user);
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, acceptCV, report]
  );
  const handleInterview = useCallback(
    async (message) => {
      setError('');
      try {
        const result = await interviewStep(message, user);
        await acceptCV(result.cv, user);
        return result;
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, acceptCV, report]
  );
  const addJob = useCallback(
    (draft) => {
      const job = scoreJob(
        {
          ...draft,
          id: `custom_${crypto.randomUUID()}`,
          platform: 'Anunț introdus',
          isDemo: false,
          location: '',
          workMode: '',
          level: '',
          requirements: [],
          requiredSkills: draft.requiredSkills || [],
        },
        masterCV
      );
      // Shown immediately, then saved to the jobs table; rolled back on failure.
      setJobs((previous) => [job, ...previous]);
      setSelectedJobIds((previous) => [...previous, job.id]);
      const owner = user;
      return apiSaveJob(job, owner).catch((err) => {
        if (currentUser.current?.id !== owner?.id) return;
        setJobs((previous) => previous.filter((item) => item.id !== job.id));
        setSelectedJobIds((previous) => previous.filter((id) => id !== job.id));
        report(err);
      });
    },
    [masterCV, user, report]
  );
  const toggleSelectJob = useCallback(
    (id) =>
      setSelectedJobIds((previous) =>
        previous.includes(id)
          ? previous.filter((item) => item !== id)
          : [...previous, id]
      ),
    []
  );
  const selectJobsPreset = useCallback((ids) => setSelectedJobIds(ids), []);

  const generateTailoredForSelected = useCallback(
    (idsOverride) => {
      if (inFlight.current) return inFlight.current;
      const ids = idsOverride || selectedJobIds;
      const targets = jobs.filter(
        (job) => ids.includes(job.id) && !tailoredByJobId[job.id]
      );
      if (!targets.length) return Promise.resolve([]);
      setError('');
      setTailoringLoading(true);
      const owner = user.id;
      const promise = apiTailorCV(masterCV, targets, user, (item) => {
        if (currentUser.current?.id !== owner) return;
        setTailoredByJobId((previous) => ({ ...previous, [item.jobId]: item }));
        setApplicationHistory((previous) => [
          {
            id: `application_${item.jobId}`,
            jobId: item.jobId,
            jobTitle: item.jobTitle,
            company: item.company,
            fileName: item.fileName,
            matchScore: item.afterScore,
            status: 'Pregătit',
            platform: item.platform,
            message: item.coverMessage,
          },
          ...previous.filter((entry) => entry.jobId !== item.jobId),
        ]);
      })
        .then(({ tailoredCVs }) => tailoredCVs)
        .catch((err) => {
          if (currentUser.current?.id === owner) report(err);
          throw err;
        })
        .finally(() => {
          if (inFlight.current === promise) inFlight.current = null;
          if (currentUser.current?.id === owner) setTailoringLoading(false);
        });
      inFlight.current = promise;
      return promise;
    },
    [jobs, masterCV, selectedJobIds, tailoredByJobId, user, report]
  );

  const prepareApplicationQueue = useCallback(() => {
    const items = selectedJobIds
      .map((id) => tailoredByJobId[id])
      .filter(Boolean)
      .map((item) => ({
        id: `queue_${item.jobId}`,
        jobId: item.jobId,
        jobTitle: item.jobTitle,
        company: item.company,
        platform: item.platform,
        channel: item.channel,
        applyTarget: item.applyTarget,
        fileName: item.fileName,
        matchScore: item.afterScore,
        message: item.coverMessage,
        status: 'Pregătit',
      }));
    setApplyQueue(items);
    return items;
  }, [selectedJobIds, tailoredByJobId]);
  const requestAnswers = useCallback(
    async (questions) => {
      setError('');
      try {
        return await answerQuestions(questions, user);
      } catch (err) {
        report(err);
        throw err;
      }
    },
    [user, report]
  );
  const unavailable = useCallback(async () => {
    report(
      new Error(
        'Trimiterea automată nu este încă implementată. Nu a fost trimisă nicio aplicație.'
      )
    );
  }, [report]);

  const value = {
    user,
    masterCV,
    jobs,
    jobsLoading: workspaceLoading,
    workspaceLoading,
    error,
    clearError: () => setError(''),
    reloadWorkspace: () => setRevision((value) => value + 1),
    selectedJobIds,
    tailoredByJobId,
    tailoringLoading,
    applyQueue,
    applicationHistory,
    loginUser,
    registerUser: loginUser,
    logoutUser,
    handleUploadCV,
    handleSaveCV,
    handleImportText,
    handleInterview,
    toggleSelectJob,
    selectJobsPreset,
    generateTailoredForSelected,
    prepareApplicationQueue,
    addJob,
    requestAnswers,
    updateTailoredCV: () => {}, // Source-backed results are read-only; edit the master profile instead.
    updateQueueMessage: (id, message) =>
      setApplyQueue((items) =>
        items.map((item) => (item.jobId === id ? { ...item, message } : item))
      ),
    removeQueueItem: (id) =>
      setApplyQueue((items) => items.filter((item) => item.jobId !== id)),
    sendQueuedApplications: unavailable,
    retryFailedApplication: unavailable,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp trebuie folosit în AppProvider');
  return context;
}
