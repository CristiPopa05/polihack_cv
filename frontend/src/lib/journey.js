import { Briefcase, FileText, Send, Wand2 } from 'lucide-react';

/* Definițiile vizuale ale celor 4 etape din harta poveste. Doar UI — fără logică de business. */
export const JOURNEY_STEPS = [
  {
    id: 'cv',
    to: '/cv',
    number: 1,
    label: 'CV',
    title: 'CV-ul tău',
    stage: 'Profil',
    icon: FileText,
  },
  {
    id: 'jobs',
    to: '/jobs',
    number: 2,
    label: 'Joburi',
    title: 'Joburi potrivite',
    stage: 'Potrivire',
    icon: Briefcase,
  },
  {
    id: 'tailor',
    to: '/tailor',
    number: 3,
    label: 'Adaptare',
    title: 'Adaptare CV',
    stage: 'Personalizare',
    icon: Wand2,
  },
  {
    id: 'apply',
    to: '/apply',
    number: 4,
    label: 'Aplicări',
    title: 'Aplicări',
    stage: 'Trimitere',
    icon: Send,
  },
];

export const TOTAL_STEPS = JOURNEY_STEPS.length;

/* Derivă progresul din state-ul existent al aplicației (read-only). */
export function getJourneyProgress({
  masterCV,
  selectedJobIds = [],
  tailoredByJobId = {},
  applicationHistory = [],
}) {
  const tailoredCount = Object.keys(tailoredByJobId).length;
  // Statusurile din backend: ready → applied → interview / rejected.
  const SENT = ['applied', 'interview', 'rejected', 'Trimis'];
  const sentCount = applicationHistory.filter((item) => SENT.includes(item.status)).length;
  const preparedCount = applicationHistory.length;

  const done = {
    cv: Boolean(masterCV?.isComplete),
    jobs: selectedJobIds.length > 0 || tailoredCount > 0,
    tailor: tailoredCount > 0,
    apply: sentCount > 0,
  };

  const activeStep = JOURNEY_STEPS.find((step) => !done[step.id]) || null;
  const completedCount = JOURNEY_STEPS.filter((step) => done[step.id]).length;

  return {
    done,
    activeId: activeStep?.id || null,
    activeStep,
    completedCount,
    tailoredCount,
    sentCount,
    preparedCount,
  };
}
