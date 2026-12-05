import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getApplicationHistory,
  getMatchedJobs,
  login as apiLogin,
  register as apiRegister,
  saveCV as apiSaveCV,
  sendApplications as apiSendApplication,
  tailorCV as apiTailorCV,
  uploadCV as apiUploadCV,
} from '@/services/api';
import { MOCK_JOBS } from '@/mocks/jobsMock';
import { INITIAL_APPLICATION_HISTORY } from '@/mocks/applicationsMock';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [masterCV, setMasterCV] = useState(null);
  const [jobs, setJobs] = useState(MOCK_JOBS);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [tailoredByJobId, setTailoredByJobId] = useState({});
  const [tailoringLoading, setTailoringLoading] = useState(false);
  const [applyQueue, setApplyQueue] = useState([]);
  const [applicationHistory, setApplicationHistory] = useState(
    INITIAL_APPLICATION_HISTORY
  );

  useEffect(() => {
    let active = true;
    getApplicationHistory().then(({ applications }) => {
      if (active) {
        setApplicationHistory(applications);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshJobs = useCallback(async (cvSnapshot) => {
    setJobsLoading(true);
    try {
      const { jobs: matched } = await getMatchedJobs(cvSnapshot);
      setJobs(matched);
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const loginUser = useCallback(async (credentials) => {
    const res = await apiLogin(credentials);
    try {
      localStorage.setItem('jobpilot_token', res.access_token);
    } catch {
      // Ignore storage quota / private mode issues
    }
    setUser(res.user);
    return res.user;
  }, []);

  const registerUser = useCallback(async (payload) => {
    const res = await apiRegister(payload);
    try {
      localStorage.setItem('jobpilot_token', res.access_token);
    } catch {
      // Ignore storage quota / private mode issues
    }
    setUser(res.user);
    return res.user;
  }, []);

  const logoutUser = useCallback(() => {
    try {
      localStorage.removeItem('jobpilot_token');
    } catch {
      // Ignore
    }
    setUser(null);
    setMasterCV(null);
    setSelectedJobIds([]);
    setTailoredByJobId({});
    setApplyQueue([]);
  }, []);

  const handleUploadCV = useCallback(
    async (file) => {
      const { cv } = await apiUploadCV(file, user);
      setMasterCV(cv);
      refreshJobs(cv);
      return cv;
    },
    [user, refreshJobs]
  );

  const handleSaveCV = useCallback(
    async (cvData) => {
      const { cv } = await apiSaveCV(cvData);
      setMasterCV(cv);
      refreshJobs(cv);
      return cv;
    },
    [refreshJobs]
  );

  const toggleSelectJob = useCallback((jobId) => {
    setSelectedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId]
    );
  }, []);

  const selectJobsPreset = useCallback((ids) => {
    setSelectedJobIds(ids);
  }, []);

  const generateTailoredForSelected = useCallback(
    async (overrideIds = null) => {
      const ids = overrideIds || selectedJobIds;
      const targetJobs = jobs.filter((job) => ids.includes(job.id));
      if (targetJobs.length === 0) return [];

      setTailoringLoading(true);
      try {
        const { tailoredCVs } = await apiTailorCV(masterCV, targetJobs);
        setTailoredByJobId((prev) => {
          const next = { ...prev };
          tailoredCVs.forEach((item) => {
            next[item.jobId] = item;
          });
          return next;
        });
        return tailoredCVs;
      } finally {
        setTailoringLoading(false);
      }
    },
    [jobs, masterCV, selectedJobIds]
  );

  const updateTailoredCV = useCallback((jobId, updater) => {
    setTailoredByJobId((prev) => {
      const current = prev[jobId];
      if (!current) return prev;
      const updated =
        typeof updater === 'function' ? updater(current) : { ...current, ...updater };
      return { ...prev, [jobId]: updated };
    });
  }, []);

  const prepareApplicationQueue = useCallback(() => {
    const items = selectedJobIds
      .map((jobId) => {
        const tailored = tailoredByJobId[jobId];
        const job = jobs.find((entry) => entry.id === jobId);
        if (!tailored || !job) return null;
        return {
          id: `queue_${jobId}`,
          jobId,
          jobTitle: job.title,
          company: job.company,
          platform: job.platform,
          channel: job.channel,
          applyTarget: job.applyTarget,
          fileName: tailored.fileName,
          matchScore: tailored.afterScore,
          naturalMode: tailored.naturalMode,
          message: tailored.coverMessage,
          status: 'În coadă',
        };
      })
      .filter(Boolean);

    setApplyQueue(items);
    return items;
  }, [jobs, selectedJobIds, tailoredByJobId]);

  const updateQueueMessage = useCallback((jobId, message) => {
    setApplyQueue((prev) =>
      prev.map((item) => (item.jobId === jobId ? { ...item, message } : item))
    );
  }, []);

  const removeQueueItem = useCallback((jobId) => {
    setApplyQueue((prev) => prev.filter((item) => item.jobId !== jobId));
  }, []);

  const sendQueuedApplications = useCallback(async () => {
    const pendingItems = applyQueue.filter((item) => item.status !== 'Trimis');
    if (pendingItems.length === 0) return;

    for (const item of pendingItems) {
      setApplyQueue((prev) =>
        prev.map((entry) =>
          entry.jobId === item.jobId
            ? { ...entry, status: 'Se trimite...' }
            : entry
        )
      );

      const { application } = await apiSendApplication(item);

      setApplyQueue((prev) =>
        prev.map((entry) =>
          entry.jobId === item.jobId
            ? { ...entry, status: 'Trimis', sentAt: application.sentAt }
            : entry
        )
      );

      setApplicationHistory((prev) => {
        const filtered = prev.filter((hist) => hist.jobId !== item.jobId);
        return [application, ...filtered];
      });
    }
  }, [applyQueue]);

  const retryFailedApplication = useCallback(async (historyId) => {
    const target = applicationHistory.find((item) => item.id === historyId);
    if (!target) return;

    setApplicationHistory((prev) =>
      prev.map((item) =>
        item.id === historyId ? { ...item, status: 'În așteptare' } : item
      )
    );

    const { application } = await apiSendApplication(target);

    setApplicationHistory((prev) =>
      prev.map((item) =>
        item.id === historyId
          ? {
              ...item,
              status: 'Trimis',
              errorReason: undefined,
              sentAt: application.sentAt,
            }
          : item
      )
    );
  }, [applicationHistory]);

  const value = useMemo(
    () => ({
      user,
      masterCV,
      jobs,
      jobsLoading,
      selectedJobIds,
      tailoredByJobId,
      tailoringLoading,
      applyQueue,
      applicationHistory,
      loginUser,
      registerUser,
      logoutUser,
      handleUploadCV,
      handleSaveCV,
      toggleSelectJob,
      selectJobsPreset,
      generateTailoredForSelected,
      updateTailoredCV,
      prepareApplicationQueue,
      updateQueueMessage,
      removeQueueItem,
      sendQueuedApplications,
      retryFailedApplication,
    }),
    [
      user,
      masterCV,
      jobs,
      jobsLoading,
      selectedJobIds,
      tailoredByJobId,
      tailoringLoading,
      applyQueue,
      applicationHistory,
      loginUser,
      registerUser,
      logoutUser,
      handleUploadCV,
      handleSaveCV,
      toggleSelectJob,
      selectJobsPreset,
      generateTailoredForSelected,
      updateTailoredCV,
      prepareApplicationQueue,
      updateQueueMessage,
      removeQueueItem,
      sendQueuedApplications,
      retryFailedApplication,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp trebuie folosit în interiorul AppProvider');
  }
  return ctx;
}
