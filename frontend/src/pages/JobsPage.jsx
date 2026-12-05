import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Check, Loader2, MapPin, Search } from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Sheet } from '@/components/ui/sheet';
import { useApp } from '@/context/AppContext';
import { getJobDetails } from '@/services/api';

const LABELS = {
  ejobs: 'eJobs',
  hipo: 'Hipo',
  bestjobs: 'BestJobs',
  linkedin: 'LinkedIn',
};
export function JobsPage() {
  const {
    user,
    masterCV,
    readyForSearch,
    jobs,
    sources,
    jobsLoading,
    jobsLoaded,
    searchJobs,
    updateJob,
    selectedJobIds,
    toggleSelectJob,
    generateTailoredForSelected,
    tailoringLoading,
  } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState(masterCV?.targetRole || '');
  const [location, setLocation] = useState(masterCV?.location || '');
  const [details, setDetails] = useState(null);
  const [opening, setOpening] = useState('');
  const [localError, setLocalError] = useState('');
  const [platform, setPlatform] = useState('all');
  const started = useRef(false);
  useEffect(() => {
    if (readyForSearch && !jobsLoaded && !started.current) {
      started.current = true;
      searchJobs().catch(() => {
        started.current = false;
      });
    }
  }, [readyForSearch, jobsLoaded, searchJobs]);
  const search = async (event) => {
    event.preventDefault();
    setLocalError('');
    try {
      await searchJobs(query, location);
    } catch {
      /* Shared error. */
    }
  };
  const open = async (job, select = false) => {
    setOpening(job.id);
    setLocalError('');
    try {
      const full = job.descriptionComplete
        ? job
        : await getJobDetails(job.id, user);
      updateJob(full);
      if (select && full.descriptionComplete) toggleSelectJob(full.id);
      else setDetails(full);
    } catch (error) {
      setLocalError(error.message);
    } finally {
      setOpening('');
    }
  };
  const generate = async () => {
    try {
      await generateTailoredForSelected();
      navigate('/tailor');
    } catch {
      /* Selection and partial results preserved. */
    }
  };
  const visible = jobs.filter(
    (job) => platform === 'all' || job.platform === platform
  );
  return (
    <MobileShell title="Joburi potrivite" step={2}>
      <div
        className={`flex flex-col gap-4 ${selectedJobIds.length ? 'pb-28' : ''}`}
      >
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">
            Piața muncii din România
          </p>
          <h1 className="font-display text-2xl font-extrabold">
            Următorul pas pentru tine
          </h1>
          <p className="mt-2 text-base text-muted-foreground">
            Anunțuri reale, căutate după rolul și preferințele tale. Din orice
            domeniu, nu doar IT.
          </p>
        </div>
        {!readyForSearch ? (
          <div className="rounded-3xl bg-pink-soft p-5">
            <p className="mb-4">
              Spune-i întâi agentului ce muncă îți dorești și unde ai vrea să
              lucrezi.
            </p>
            <Button3D fullWidth onClick={() => navigate('/cv')}>
              Continuă discuția cu agentul
            </Button3D>
          </div>
        ) : (
          <>
            <form
              onSubmit={search}
              className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4"
            >
              <label className="text-sm font-bold">
                Rol sau ocupație
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="De exemplu: asistent medical, contabil, lucrător comercial"
                />
              </label>
              <label className="text-sm font-bold">
                Oraș / zonă
                <Input
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="București, Cluj-Napoca, remote…"
                />
              </label>
              <Button3D type="submit" fullWidth disabled={jobsLoading}>
                {jobsLoading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <Search className="size-5" />
                )}
                {jobsLoading
                  ? 'Căutăm anunțuri reale…'
                  : 'Actualizează căutarea'}
              </Button3D>
            </form>
            <div className="grid grid-cols-2 gap-2">
              {sources.map((source) => (
                <a
                  key={source.platform}
                  href={source.search_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={source.message}
                  className="flex min-h-[68px] flex-col justify-center rounded-2xl border border-border bg-card px-3 py-2"
                >
                  <span className="flex items-center justify-between text-sm font-bold">
                    {LABELS[source.platform]}
                    <ArrowUpRight className="size-4" />
                  </span>
                  <span className="mt-1 text-xs text-muted-foreground">
                    {source.status === 'live'
                      ? `${source.count} anunțuri preluate`
                      : 'Caută direct pe platformă'}
                  </span>
                </a>
              ))}
            </div>
            {sources.length > 0 && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Scorul din listă estimează relevanța, nu șansa de angajare.
                RSS-ul eJobs oferă anunțuri recente, uneori fără toate
                detaliile; LinkedIn se deschide pe platformă. Locația se
                verifică în anunțul original.
              </p>
            )}
            {localError && (
              <p
                role="alert"
                className="rounded-2xl bg-destructive-soft p-3 text-sm text-destructive"
              >
                {localError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {[
                ['all', 'Toate'],
                ['hipo', 'Hipo'],
                ['bestjobs', 'BestJobs'],
                ['ejobs', 'eJobs'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setPlatform(value)}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${platform === value ? 'border-primary bg-pink-soft text-primary-ink' : 'border-border'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {!jobsLoading && jobsLoaded && !visible.length && (
              <div className="rounded-3xl border border-border p-5">
                <p className="font-bold">
                  Nu avem încă rezultate pentru această căutare.
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Încearcă denumirea uzuală a ocupației sau deschide căutarea pe
                  platformele de mai sus. Nu înlocuim rezultatele lipsă cu
                  anunțuri fictive.
                </p>
              </div>
            )}
            {visible.map((job) => (
              <article
                key={job.id}
                className={`flex flex-col gap-3 rounded-3xl border-2 bg-card p-4 ${selectedJobIds.includes(job.id) ? 'border-primary' : 'border-border'}`}
              >
                <div className="flex items-center justify-between">
                  <Badge variant="soft">{LABELS[job.platform]}</Badge>
                  <span className="text-xs font-bold text-muted-foreground">
                    {job.matchScore}% relevanță
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold leading-snug">
                    {job.title}
                  </h2>
                  <p className="mt-1 text-sm font-semibold text-primary">
                    {job.company}
                  </p>
                  {job.location && (
                    <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="size-4" />
                      {job.location}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button3D
                    variant="secondary"
                    size="sm"
                    disabled={Boolean(opening)}
                    onClick={() => open(job)}
                  >
                    {opening === job.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : null}
                    Vezi detalii
                  </Button3D>
                  <Button3D
                    variant={
                      selectedJobIds.includes(job.id) ? 'primary' : 'secondary'
                    }
                    size="sm"
                    disabled={Boolean(opening) || tailoringLoading}
                    onClick={() =>
                      selectedJobIds.includes(job.id)
                        ? toggleSelectJob(job.id)
                        : open(job, true)
                    }
                  >
                    {selectedJobIds.includes(job.id) ? (
                      <>
                        <Check className="size-4" />
                        Selectat
                      </>
                    ) : (
                      'Alege pentru CV'
                    )}
                  </Button3D>
                </div>
              </article>
            ))}
          </>
        )}
        {selectedJobIds.length > 0 && (
          <div className="fixed bottom-[78px] left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-4">
            <div className="rounded-3xl border border-primary bg-card p-3 shadow-lg">
              <Button3D
                fullWidth
                disabled={tailoringLoading}
                onClick={generate}
              >
                {tailoringLoading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : null}
                {tailoringLoading
                  ? 'Pregătim CV-urile…'
                  : `Personalizează pentru ${selectedJobIds.length} ${selectedJobIds.length === 1 ? 'job' : 'joburi'}`}
              </Button3D>
            </div>
          </div>
        )}
        <Sheet
          open={Boolean(details)}
          onClose={() => setDetails(null)}
          title={details?.title || ''}
          subtitle={details?.company || ''}
        >
          {details && (
            <div className="flex flex-col gap-4">
              <p className="whitespace-pre-wrap text-base leading-relaxed">
                {details.description ||
                  'Platforma publică doar titlul în fluxul accesibil. Deschide anunțul original pentru detalii.'}
              </p>
              {!details.descriptionComplete && (
                <p className="rounded-2xl bg-warning-soft p-3 text-sm text-warning">
                  Nu avem descrierea completă. Nu generăm un CV presupunând
                  cerințele jobului.
                </p>
              )}
              <a
                href={details.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-border bg-pink-soft px-4 font-bold text-primary-ink"
              >
                Deschide anunțul original
                <ArrowUpRight className="size-4" />
              </a>
              {details.descriptionComplete && (
                <Button3D
                  fullWidth
                  onClick={() => {
                    if (!selectedJobIds.includes(details.id))
                      toggleSelectJob(details.id);
                    setDetails(null);
                  }}
                >
                  Selectează pentru personalizare
                </Button3D>
              )}
            </div>
          )}
        </Sheet>
      </div>
    </MobileShell>
  );
}
