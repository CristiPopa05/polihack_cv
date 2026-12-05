import { memo, useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  Loader2,
  MapPin,
  Plus,
  Search,
  SearchX,
  Sparkles,
  Wallet,
  Wand2,
  X,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input, Textarea } from '@/components/ui/input';
import { MatchBadge } from '@/components/ui/MatchBadge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

const FILTERS = [
  { id: 'all', label: 'Toate' },
  { id: 'remote', label: 'Remote' },
  { id: 'junior', label: 'Internship / Junior' },
  { id: 'high', label: 'Scor > 80%' },
];

const EMPTY_DRAFT = {
  title: '',
  company: '',
  description: '',
  skillText: '',
};

function matchesFilter(job, filterId) {
  if (filterId === 'remote') return job.workMode === 'Remote';
  if (filterId === 'junior') {
    return job.level === 'Internship' || job.level === 'Junior';
  }
  if (filterId === 'high') return Number(job.matchScore) > 80;
  return true;
}

function matchesSearch(job, normalizedQuery) {
  if (!normalizedQuery) return true;
  const haystack = [
    job.title,
    job.company,
    job.location,
    job.platform,
    ...(job.matchedSkills || []),
    ...(job.missingSkills || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(normalizedQuery);
}

function getCompanyInitials(company) {
  const words = String(company || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'JP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function JobsPageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Se încarcă lista de joburi"
      className="flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-60" />
        </div>
        <Skeleton className="h-11 w-28 rounded-full" />
      </div>
      <Skeleton className="h-12 w-full rounded-full" />
      <div className="flex gap-2">
        <Skeleton className="h-11 w-20 rounded-full" />
        <Skeleton className="h-11 w-24 rounded-full" />
        <Skeleton className="h-11 w-32 rounded-full" />
      </div>
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-3.5 w-3/5" />
            <div className="flex gap-1.5">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <Skeleton className="h-8 w-24 rounded-lg" />
              <Skeleton className="h-11 w-28 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Se încarcă joburile potrivite…</span>
    </div>
  );
}

const JobCard = memo(function JobCard({
  job,
  isSelected,
  onInspect,
  onToggleSelect,
}) {
  const initials = getCompanyInitials(job.company);
  const visibleSkills = (job.matchedSkills || []).slice(0, 3);
  const hiddenSkillsCount = Math.max(
    0,
    (job.matchedSkills || []).length - visibleSkills.length
  );

  return (
    <article
      className={cn(
        'flex flex-col rounded-3xl border transition-colors duration-150',
        isSelected
          ? 'border-2 border-teal bg-pink-soft/55'
          : 'border-border bg-card hover:border-pink'
      )}
    >
      <button
        type="button"
        onClick={() => onInspect(job)}
        className="flex w-full flex-col gap-3 rounded-t-3xl p-4 pb-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* Top Row: Company Identity + Match Score */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-2xl font-display text-xs font-extrabold tracking-tight transition-colors',
                isSelected
                  ? 'bg-teal text-primary-foreground'
                  : 'bg-pink-soft text-primary-ink'
              )}
            >
              {initials}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-bold text-foreground">
                {job.company}
              </span>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="truncate">
                  {job.isDemo ? 'Demo' : job.platform || 'Anunț'}
                </span>
                {job.level ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{job.level}</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <MatchBadge score={job.matchScore} size="sm" />
        </div>

        {/* Title & Metadata */}
        <div className="flex flex-col gap-1.5">
          <h2 className="font-display text-base font-extrabold tracking-[-0.015em] leading-[1.35] text-foreground">
            {job.title}
          </h2>

          {job.location || job.salary || job.postedAgo ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
              {job.location ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-primary-ink"
                  />
                  <span>{job.location}</span>
                </span>
              ) : null}
              {job.salary ? (
                <span className="font-semibold text-foreground tabular-nums">
                  {job.salary}
                </span>
              ) : null}
              {job.postedAgo ? (
                <span className="text-xs text-muted-foreground">
                  {job.postedAgo}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Matched Skills (capped to 3 for scannability) */}
        {visibleSkills.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleSkills.map((skill) => (
              <Badge key={skill} variant="secondary">
                {skill}
              </Badge>
            ))}
            {hiddenSkillsCount > 0 ? (
              <Badge variant="outline" className="tabular-nums">
                +{hiddenSkillsCount}
              </Badge>
            ) : null}
          </div>
        ) : null}
      </button>

      <div className="px-4">
        <Separator />
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onInspect(job)}
          className="-ml-2 text-muted-foreground hover:text-foreground"
        >
          Vezi detalii
          <ChevronRight data-icon="inline-end" aria-hidden="true" />
        </Button>

        <Button
          variant={isSelected ? 'soft' : 'secondary'}
          size="sm"
          onClick={() => onToggleSelect(job)}
          aria-pressed={isSelected}
          aria-label={
            isSelected
              ? `Deselectează ${job.title}`
              : `Selectează ${job.title}`
          }
          className="rounded-full px-4"
        >
          {isSelected ? (
            <>
              <Check data-icon="inline-start" aria-hidden="true" />
              Selectat
            </>
          ) : (
            <>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Selectează
            </>
          )}
        </Button>
      </div>
    </article>
  );
});

export function JobsPage() {
  const {
    jobs,
    addJob,
    masterCV,
    selectedJobIds,
    toggleSelectJob,
    selectJobsPreset,
    generateTailoredForSelected,
    tailoringLoading,
  } = useApp();
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [inspectJob, setInspectJob] = useState(null);
  const [jobDraft, setJobDraft] = useState(EMPTY_DRAFT);
  const [showDemoNotice, setShowDemoNotice] = useState(true);

  const addJobSectionRef = useRef(null);
  const titleInputRef = useRef(null);

  const selectedJobSet = useMemo(
    () => new Set(selectedJobIds),
    [selectedJobIds]
  );

  const filterCounts = useMemo(() => {
    const counts = { all: jobs.length, remote: 0, junior: 0, high: 0 };
    for (const job of jobs) {
      if (job.workMode === 'Remote') counts.remote += 1;
      if (job.level === 'Internship' || job.level === 'Junior') {
        counts.junior += 1;
      }
      if (Number(job.matchScore) > 80) counts.high += 1;
    }
    return counts;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const normalizedQuery = deferredSearch.trim().toLowerCase();
    return jobs.filter(
      (job) =>
        matchesFilter(job, activeFilter) && matchesSearch(job, normalizedQuery)
    );
  }, [jobs, activeFilter, deferredSearch]);

  const handleToggleSelect = useCallback(
    (job) => {
      toggleSelectJob(job.id);
    },
    [toggleSelectJob]
  );

  const handleInspect = useCallback((job) => {
    setInspectJob(job);
  }, []);

  const handleClearSelection = useCallback(() => {
    selectJobsPreset([]);
    toast('Selecția a fost golită.');
  }, [selectJobsPreset]);

  const handleResetFilters = useCallback(() => {
    setActiveFilter('all');
    setSearchQuery('');
  }, []);

  const handleJumpToAddJob = useCallback(() => {
    addJobSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
    window.setTimeout(() => {
      titleInputRef.current?.focus({ preventScroll: true });
    }, 350);
  }, []);

  const handleAddManualJob = (event) => {
    event.preventDefault();
    const trimmedTitle = jobDraft.title.trim();
    const trimmedCompany = jobDraft.company.trim();
    const trimmedDescription = jobDraft.description.trim();
    if (!trimmedTitle || !trimmedCompany || !trimmedDescription) return;

    addJob({
      ...jobDraft,
      title: trimmedTitle,
      company: trimmedCompany,
      description: trimmedDescription,
      requiredSkills: jobDraft.skillText
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean),
    });
    setJobDraft(EMPTY_DRAFT);
    setActiveFilter('all');
    setSearchQuery('');
    toast.success('Anunț adăugat și selectat', {
      description: `${trimmedTitle} · ${trimmedCompany}`,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePersonalize = async () => {
    try {
      await generateTailoredForSelected();
      toast.success('CV-urile au fost adaptate', {
        description: 'Poți verifica modificările în ecranul de adaptare.',
      });
      navigate('/tailor');
    } catch (err) {
      toast.error(err?.message || 'Nu am putut personaliza CV-urile.');
    }
  };

  const inspectIsSelected = inspectJob
    ? selectedJobSet.has(inspectJob.id)
    : false;

  const hasActiveFilters = activeFilter !== 'all' || searchQuery.trim() !== '';

  return (
    <MobileShell
      title="Joburi potrivite"
      step={2}
      loadingFallback={<JobsPageSkeleton />}
    >
      <div
        className={cn(
          'flex flex-col gap-4',
          selectedJobIds.length > 0 ? 'pb-36' : 'pb-4'
        )}
      >
        {/* Page Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] leading-tight text-foreground text-balance">
              Joburi potrivite
            </h1>
            <p className="text-sm leading-snug text-muted-foreground">
              Alege rolurile pentru care adaptăm CV-ul.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleJumpToAddJob}
            className="shrink-0 rounded-full"
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            Anunț nou
          </Button>
        </div>

        {/* Search + Filter Strip */}
        <div className="flex flex-col gap-2.5">
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 size-[18px] text-primary-ink"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Caută rol, companie sau skill…"
              aria-label="Caută joburi după rol, companie sau skill"
              className="h-12 w-full rounded-full border-2 border-border bg-pink-soft/75 pl-11 pr-11 text-base font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground transition-colors focus-visible:border-teal focus-visible:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal/15"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Șterge căutarea"
                className="absolute right-1 flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-pink/50 hover:text-foreground cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filtrează joburile"
            className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5"
          >
            {FILTERS.map((filter) => {
              const active = activeFilter === filter.id;
              const count = filterCounts[filter.id];
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-[13px] font-bold transition-[background-color,transform,border-width] duration-150 active:translate-y-[1px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-teal border-b-4 border-b-teal-edge bg-teal text-primary-foreground'
                      : 'border-pink border-b-4 border-b-pink-edge bg-card text-foreground hover:bg-pink-soft'
                  )}
                >
                  <span>{filter.label}</span>
                  <span
                    className={cn(
                      'text-xs tabular-nums',
                      active
                        ? 'text-primary-foreground/85'
                        : 'text-muted-foreground'
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet Dismissible Catalog Context Banner */}
        {showDemoNotice ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-pink-soft py-2.5 pl-3.5 pr-1.5 text-xs leading-snug text-muted-foreground">
            <div className="flex items-start gap-2">
              <Info
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary-ink"
              />
              <p>
                Catalog <strong className="font-bold text-foreground">Demo</strong>.
                Poți adăuga un anunț real mai jos — personalizarea folosește
                AI-ul real.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDemoNotice(false)}
              aria-label="Ascunde nota informativă"
              className="-my-1.5 -mr-1 flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-pink/50 hover:text-foreground cursor-pointer"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Job List or Real Empty State */}
        <section aria-label="Rezultate joburi" className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {filteredJobs.length}{' '}
              {filteredJobs.length === 1 ? 'job afișat' : 'joburi afișate'}
            </span>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="-my-2.5 inline-flex min-h-[44px] items-center px-1 text-xs font-bold text-primary-ink hover:underline cursor-pointer"
              >
                Resetează filtrele
              </button>
            ) : null}
          </div>

          {filteredJobs.length > 0 ? (
            <div className="flex flex-col gap-3">
              {filteredJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  isSelected={selectedJobSet.has(job.id)}
                  onInspect={handleInspect}
                  onToggleSelect={handleToggleSelect}
                />
              ))}
            </div>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <SearchX aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Niciun job nu corespunde filtrului</EmptyTitle>
                <EmptyDescription>
                  Încearcă un alt termen de căutare, resetează filtrele sau
                  adaugă manual un anunț real mai jos.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="primary" onClick={handleResetFilters}>
                  Resetează filtrele
                </Button>
                <Button variant="secondary" onClick={handleJumpToAddJob}>
                  Adaugă anunț real
                </Button>
              </EmptyContent>
            </Empty>
          )}
        </section>

        {/* Custom Job Form */}
        <section
          id="add-job-section"
          ref={addJobSectionRef}
          aria-labelledby="add-job-heading"
          className="scroll-mt-20 pt-2"
        >
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
                >
                  <Briefcase className="size-5" />
                </span>
                <div className="flex flex-col">
                  <CardTitle id="add-job-heading">
                    Adaugă un anunț de job
                  </CardTitle>
                  <CardDescription>
                    Lipește descrierea unui rol real pentru adaptare dedicată.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <form
                onSubmit={handleAddManualJob}
                className="flex flex-col gap-3.5 pt-2"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-[13px] font-bold text-foreground">
                    Titlu
                    <Input
                      ref={titleInputRef}
                      required
                      placeholder="Ex: Junior Frontend Developer"
                      value={jobDraft.title}
                      onChange={(event) =>
                        setJobDraft((draft) => ({
                          ...draft,
                          title: event.target.value,
                        }))
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-[13px] font-bold text-foreground">
                    Companie
                    <Input
                      required
                      placeholder="Ex: Veridion Labs"
                      value={jobDraft.company}
                      onChange={(event) =>
                        setJobDraft((draft) => ({
                          ...draft,
                          company: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1.5 text-[13px] font-bold text-foreground">
                  Descrierea jobului
                  <Textarea
                    required
                    maxLength={60000}
                    placeholder="Responsabilități, tehnologii și cerințe principale…"
                    value={jobDraft.description}
                    onChange={(event) =>
                      setJobDraft((draft) => ({
                        ...draft,
                        description: event.target.value,
                      }))
                    }
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[13px] font-bold text-foreground">
                  Skill-uri cerute, separate prin virgulă (opțional)
                  <Input
                    placeholder="React, JavaScript, SQL, Git"
                    value={jobDraft.skillText}
                    onChange={(event) =>
                      setJobDraft((draft) => ({
                        ...draft,
                        skillText: event.target.value,
                      }))
                    }
                  />
                </label>

                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  className="mt-1 w-full"
                >
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Adaugă și selectează jobul
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Floating Selection Bar — ancorată curat jos (fără BottomNav) */}
      {selectedJobIds.length > 0 ? (
        <div className="fixed bottom-3 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 px-4 safe-pb">
          <div className="flex flex-col gap-2.5 rounded-3xl border-2 border-pink bg-card/98 p-3.5 shadow-[0_14px_34px_-10px_rgba(31,41,51,0.18)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 whitespace-nowrap font-display text-[14px] font-extrabold text-foreground tabular-nums">
                  {selectedJobIds.length}{' '}
                  {selectedJobIds.length === 1
                    ? 'job selectat'
                    : 'joburi selectate'}
                </span>
                {!masterCV?.isComplete ? (
                  <span className="truncate text-xs font-semibold text-warning">
                    · Completează CV-ul mai întâi
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleClearSelection}
                aria-label="Golește selecția"
                className="-my-2 -mr-1 inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-muted-foreground hover:bg-pink-soft hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" aria-hidden="true" />
                Golește
              </button>
            </div>

            <Button
              variant="primary"
              size="lg"
              disabled={tailoringLoading || !masterCV?.isComplete}
              onClick={handlePersonalize}
              className="w-full"
            >
              {tailoringLoading ? (
                <>
                  <Loader2
                    data-icon="inline-start"
                    aria-hidden="true"
                    className="animate-spin"
                  />
                  Adaptăm CV-urile…
                </>
              ) : (
                <>
                  <Wand2 data-icon="inline-start" aria-hidden="true" />
                  Personalizează CV-urile
                </>
              )}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Native Mobile Bottom Drawer (vaul) for Job Details & Match Breakdown */}
      <Drawer
        open={Boolean(inspectJob)}
        onOpenChange={(open) => {
          if (!open) setInspectJob(null);
        }}
      >
        <DrawerContent>
          {inspectJob ? (
            <>
              <DrawerHeader className="border-b border-border">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <DrawerTitle>{inspectJob.title}</DrawerTitle>
                    <DrawerDescription className="mt-1">
                      {[
                        inspectJob.company,
                        inspectJob.location,
                        inspectJob.isDemo ? 'Demo' : inspectJob.platform,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </DrawerDescription>
                  </div>
                  <DrawerClose asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Închide detaliile"
                      className="-mr-1.5 -mt-1 shrink-0"
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </DrawerClose>
                </div>
              </DrawerHeader>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-6">
                <div className="flex flex-col gap-5">
                  {/* Quick Metadata Facts */}
                  {inspectJob.salary ||
                  inspectJob.workMode ||
                  inspectJob.postedAgo ? (
                    <div className="flex flex-wrap gap-2">
                      {inspectJob.salary ? (
                        <Badge
                          variant="secondary"
                          className="py-1.5 tabular-nums"
                        >
                          <Wallet
                            aria-hidden="true"
                            className="size-3.5 text-primary-ink"
                          />
                          {inspectJob.salary}
                        </Badge>
                      ) : null}
                      {inspectJob.workMode ? (
                        <Badge variant="secondary" className="py-1.5">
                          <MapPin
                            aria-hidden="true"
                            className="size-3.5 text-primary-ink"
                          />
                          {inspectJob.workMode}
                        </Badge>
                      ) : null}
                      {inspectJob.postedAgo ? (
                        <Badge variant="outline" className="py-1.5">
                          <Clock
                            aria-hidden="true"
                            className="size-3.5 text-muted-foreground"
                          />
                          {inspectJob.postedAgo}
                        </Badge>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Match Breakdown Panel */}
                  <div className="flex flex-col gap-3.5 rounded-3xl border border-border bg-pink-soft/75 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-extrabold text-foreground">
                        Potrivire cu profilul tău
                      </span>
                      <MatchBadge score={inspectJob.matchScore} />
                    </div>

                    {inspectJob.whyItFits ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {inspectJob.whyItFits}
                      </p>
                    ) : null}

                    {inspectJob.breakdown ? (
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          {
                            label: 'Skill-uri',
                            value: inspectJob.breakdown.skills,
                          },
                          {
                            label: 'Experiență',
                            value: inspectJob.breakdown.experience,
                          },
                          {
                            label: 'Rol & Nivel',
                            value: inspectJob.breakdown.roleFit,
                          },
                        ].map((metric) => {
                          const hasNumber = Number.isFinite(metric.value);
                          return (
                            <div
                              key={metric.label}
                              className="flex flex-col justify-between gap-1.5 rounded-2xl border border-border bg-card p-2.5"
                            >
                              {hasNumber ? (
                                <p className="font-display text-base font-extrabold leading-tight text-foreground tabular-nums">
                                  {metric.value}%
                                </p>
                              ) : (
                                <p className="text-xs font-semibold leading-5 text-muted-foreground">
                                  După AI
                                </p>
                              )}
                              <Progress
                                value={hasNumber ? metric.value : 0}
                                className="h-1.5"
                              />
                              <p className="text-[11px] font-semibold text-muted-foreground">
                                {metric.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  {/* Matched vs Missing Skills */}
                  <div className="flex flex-col gap-4">
                    {inspectJob.matchedSkills?.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <CheckCircle2
                            aria-hidden="true"
                            className="size-4 text-primary-ink"
                          />
                          Skill-uri potrivite din CV
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {inspectJob.matchedSkills.map((skill) => (
                            <Badge key={skill} variant="solid">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {inspectJob.missingSkills?.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                          <AlertCircle
                            aria-hidden="true"
                            className="size-4 text-warning"
                          />
                          Lipsesc din profil (nu vor fi inventate)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {inspectJob.missingSkills.map((skill) => (
                            <Badge key={skill} variant="outline">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <Separator />

                  {/* Full Job Description */}
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-display text-sm font-extrabold text-foreground">
                      Descrierea jobului
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {inspectJob.description}
                    </p>
                  </div>

                  {inspectJob.requirements?.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <h3 className="font-display text-sm font-extrabold text-foreground">
                        Cerințe cheie
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {inspectJob.requirements.map((req) => (
                          <li
                            key={req}
                            className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-2 size-1.5 shrink-0 rounded-full bg-teal"
                            />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </div>

              <DrawerFooter>
                <Button
                  variant={inspectIsSelected ? 'secondary' : 'primary'}
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    const wasSelected = inspectIsSelected;
                    const jobTitle = inspectJob.title;
                    toggleSelectJob(inspectJob.id);
                    setInspectJob(null);
                    if (wasSelected) {
                      toast('Job eliminat din selecție', {
                        description: jobTitle,
                      });
                    } else {
                      toast.success('Job selectat pentru adaptare CV', {
                        description: jobTitle,
                      });
                    }
                  }}
                >
                  {inspectIsSelected ? (
                    <>
                      <Check data-icon="inline-start" aria-hidden="true" />
                      Selectat · Elimină din selecție
                    </>
                  ) : (
                    <>
                      <Sparkles data-icon="inline-start" aria-hidden="true" />
                      Selectează pentru personalizare CV
                    </>
                  )}
                </Button>
              </DrawerFooter>
            </>
          ) : (
            <DrawerHeader>
              <DrawerTitle className="sr-only">Detalii job</DrawerTitle>
            </DrawerHeader>
          )}
        </DrawerContent>
      </Drawer>
    </MobileShell>
  );
}
