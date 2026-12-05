import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Loader2,
  MapPin,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { MatchBadge } from '@/components/ui/MatchBadge';
import { Input, Textarea } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

const FILTERS = [
  { id: 'all', label: 'Toate' },
  { id: 'remote', label: 'Remote' },
  { id: 'junior', label: 'Internship / Junior' },
  { id: 'high', label: 'Scor > 80%' },
];

export function JobsPage() {
  const {
    jobs,
    addJob,
    masterCV,
    selectedJobIds,
    toggleSelectJob,
    generateTailoredForSelected,
    tailoringLoading,
  } = useApp();
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] = useState('all');
  const [inspectJob, setInspectJob] = useState(null);
  const [jobDraft, setJobDraft] = useState({
    title: '',
    company: '',
    description: '',
    skillText: '',
  });
  const addManualJob = (event) => {
    event.preventDefault();
    addJob({
      ...jobDraft,
      requiredSkills: jobDraft.skillText
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean),
    });
    setJobDraft({ title: '', company: '', description: '', skillText: '' });
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (activeFilter === 'remote') return job.workMode === 'Remote';
      if (activeFilter === 'junior') {
        return job.level === 'Internship' || job.level === 'Junior';
      }
      if (activeFilter === 'high') return job.matchScore > 80;
      return true;
    });
  }, [jobs, activeFilter]);

  const handlePersonalize = async () => {
    try {
      await generateTailoredForSelected();
      navigate('/tailor');
    } catch {
      /* Shared API error; selection is preserved. */
    }
  };

  return (
    <MobileShell>
      <div
        className={cn(
          'flex flex-col gap-4',
          selectedJobIds.length > 0 && 'pb-24'
        )}
      >
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
            Joburi potrivite
          </h1>
          <p className="mt-0.5 text-sm text-[#5C6660]">
            Selectează joburile care îți plac, iar agentul adaptează CV-ul
            pentru fiecare.
          </p>
        </div>

        <p className="rounded-2xl bg-[#EBF3F8] p-3 text-sm text-[#367093]">
          Catalogul de mai jos conține anunțuri demonstrative. Poți introduce un
          anunț real; personalizarea folosește AI-ul real și profilul salvat.
          Scorurile inițiale sunt estimări după skill-uri.
        </p>
        <form
          onSubmit={addManualJob}
          className="flex flex-col gap-3 rounded-3xl border border-[#E4DFD3] bg-[#FAF8F4] p-4"
        >
          <h2 className="font-display font-bold">Adaugă un anunț de job</h2>
          <label className="text-sm font-semibold">
            Titlu
            <Input
              required
              value={jobDraft.title}
              onChange={(event) =>
                setJobDraft((draft) => ({
                  ...draft,
                  title: event.target.value,
                }))
              }
            />
          </label>
          <label className="text-sm font-semibold">
            Companie
            <Input
              required
              value={jobDraft.company}
              onChange={(event) =>
                setJobDraft((draft) => ({
                  ...draft,
                  company: event.target.value,
                }))
              }
            />
          </label>
          <label className="text-sm font-semibold">
            Descrierea jobului
            <Textarea
              required
              maxLength={60000}
              value={jobDraft.description}
              onChange={(event) =>
                setJobDraft((draft) => ({
                  ...draft,
                  description: event.target.value,
                }))
              }
            />
          </label>
          <label className="text-sm font-semibold">
            Skill-uri cerute, separate prin virgulă (opțional)
            <Input
              value={jobDraft.skillText}
              onChange={(event) =>
                setJobDraft((draft) => ({
                  ...draft,
                  skillText: event.target.value,
                }))
              }
            />
          </label>
          <Button3D type="submit" variant="surface" fullWidth>
            Adaugă și selectează jobul
          </Button3D>
        </form>
        {/* Filter pills */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {FILTERS.map((filter) => {
            const active = activeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                className={cn(
                  'min-h-[40px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-all cursor-pointer',
                  active
                    ? 'border-[#1E5C53] bg-[#2A7B6F] text-[#FAF8F4]'
                    : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#5C6660] hover:bg-[#ECE7DC] hover:text-[#1F2421]'
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        {/* Job Cards */}
        <div className="flex flex-col gap-3">
          {filteredJobs.map((job) => {
            const isSelected = selectedJobIds.includes(job.id);

            return (
              <article
                key={job.id}
                className={cn(
                  'rounded-3xl border-2 bg-[#FAF8F4] p-4 transition-all',
                  isSelected
                    ? 'border-[#2A7B6F] bg-[#E5F1EE]/30'
                    : 'border-[#E4DFD3]'
                )}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setInspectJob(job)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectJob(job);
                    }
                  }}
                  className="flex flex-col gap-3 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="blue">
                        {job.isDemo ? 'Demo' : job.platform}
                      </Badge>
                      <Badge variant="neutral">{job.level}</Badge>
                    </div>
                    <MatchBadge score={job.matchScore} size="sm" />
                  </div>

                  <div>
                    <h2 className="font-display text-[17px] font-extrabold leading-snug text-[#1F2421]">
                      {job.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#5C6660]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1F2421]">
                        <Building2 className="size-3.5 text-[#2A7B6F]" />
                        {job.company}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {job.location}
                      </span>
                    </div>
                    {job.salary ? (
                      <p className="mt-1.5 text-xs font-semibold text-[#2A7B6F]">
                        {job.salary}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {job.matchedSkills.slice(0, 4).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-[#ECE7DC] px-2.5 py-1 text-[11px] font-semibold text-[#1F2421]"
                      >
                        {skill}
                      </span>
                    ))}
                    {job.matchedSkills.length > 4 ? (
                      <span className="rounded-full bg-[#ECE7DC] px-2.5 py-1 text-[11px] font-semibold text-[#5C6660]">
                        +{job.matchedSkills.length - 4}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E4DFD3] pt-3">
                  <button
                    type="button"
                    onClick={() => setInspectJob(job)}
                    className="inline-flex min-h-[42px] items-center gap-1 rounded-xl px-2 text-xs font-bold text-[#5C6660] hover:bg-[#ECE7DC] hover:text-[#1F2421] cursor-pointer"
                  >
                    Vezi detalii scor
                    <ChevronRight className="size-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleSelectJob(job.id)}
                    className={cn(
                      'inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-b-2 px-4 text-sm font-bold transition-all active:translate-y-0.5 cursor-pointer',
                      isSelected
                        ? 'border-[#1E5C53] bg-[#2A7B6F] text-[#FAF8F4]'
                        : 'border-[#D5CFC0] bg-[#ECE7DC] text-[#1F2421] hover:bg-[#E4DFD3]'
                    )}
                  >
                    {isSelected ? (
                      <>
                        <Check className="size-4 stroke-[2.6]" />
                        Selectat
                      </>
                    ) : (
                      'Selectează'
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Glovo-style Floating Bottom Selection Bar */}
      {selectedJobIds.length > 0 ? (
        <div className="fixed bottom-[76px] left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-4">
          <div className="flex items-center justify-between gap-3 rounded-3xl border-2 border-[#2A7B6F] bg-[#FAF8F4] p-3 shadow-xl">
            <div className="pl-1">
              <p className="font-display text-sm font-extrabold text-[#1F2421]">
                {selectedJobIds.length}{' '}
                {selectedJobIds.length === 1
                  ? 'job selectat'
                  : 'joburi selectate'}
              </p>
              <p className="text-[11px] font-medium text-[#5C6660]">
                {masterCV?.isComplete
                  ? 'Gata de personalizare'
                  : 'Completează mai întâi profilul'}
              </p>
            </div>
            <Button3D
              variant="cta"
              size="sm"
              disabled={tailoringLoading || !masterCV?.isComplete}
              onClick={handlePersonalize}
              className="shrink-0"
            >
              {tailoringLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Adaptăm...
                </>
              ) : (
                <>
                  <Wand2 className="size-4" />
                  Personalizează CV-urile
                </>
              )}
            </Button3D>
          </div>
        </div>
      ) : null}

      {/* Job Details & Match Breakdown Drawer */}
      <Sheet
        open={Boolean(inspectJob)}
        onClose={() => setInspectJob(null)}
        title={inspectJob?.title || ''}
        subtitle={
          inspectJob
            ? `${inspectJob.company} • ${inspectJob.location} • ${inspectJob.platform}`
            : ''
        }
        footer={
          inspectJob ? (
            <Button3D
              variant={
                selectedJobIds.includes(inspectJob.id) ? 'primary' : 'cta'
              }
              fullWidth
              onClick={() => {
                toggleSelectJob(inspectJob.id);
                setInspectJob(null);
              }}
            >
              {selectedJobIds.includes(inspectJob.id) ? (
                <>
                  <Check className="size-5" />
                  Selectat • Atinge pentru a deselecta
                </>
              ) : (
                <>
                  <Sparkles className="size-5" />
                  Selectează pentru personalizare CV
                </>
              )}
            </Button3D>
          ) : null
        }
      >
        {inspectJob ? (
          <div className="flex flex-col gap-5">
            {/* Score Summary Card */}
            <div className="rounded-3xl border border-[#2A7B6F]/30 bg-[#E5F1EE]/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-[#1E5C53]">
                  Explicația scorului
                </span>
                <MatchBadge score={inspectJob.matchScore} />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#1F2421]">
                {inspectJob.whyItFits}
              </p>

              <div className="mt-3.5 grid grid-cols-3 gap-2">
                {[
                  { label: 'Skill-uri', value: inspectJob.breakdown.skills },
                  {
                    label: 'Experiență',
                    value: inspectJob.breakdown.experience,
                  },
                  { label: 'Rol & Nivel', value: inspectJob.breakdown.roleFit },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl bg-[#FAF8F4] p-2.5 text-center border border-[#E4DFD3]"
                  >
                    <p className="font-display text-base font-extrabold text-[#2A7B6F]">
                      {Number.isFinite(metric.value)
                        ? `${metric.value}%`
                        : 'Nedisponibil'}
                    </p>
                    <p className="text-[11px] font-medium text-[#5C6660]">
                      {metric.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Matched vs Missing */}
            <div className="flex flex-col gap-3">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1E5C53]">
                  <CheckCircle2 className="size-4 text-[#2A7B6F]" />
                  Ce se potrivește din CV-ul tău
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {inspectJob.matchedSkills.map((skill) => (
                    <Badge key={skill} variant="default">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>

              {inspectJob.missingSkills?.length > 0 ? (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#9A6A15]">
                    <AlertCircle className="size-4 text-[#E5A93B]" />
                    Ce lipsește (nu va fi inventat în CV)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectJob.missingSkills.map((skill) => (
                      <Badge key={skill} variant="amber">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Full Job Description */}
            <div>
              <h3 className="font-display text-sm font-bold text-[#1F2421]">
                Descrierea jobului
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5C6660]">
                {inspectJob.description}
              </p>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold text-[#1F2421]">
                Cerințe cheie
              </h3>
              <ul className="mt-2 flex flex-col gap-2">
                {inspectJob.requirements.map((req) => (
                  <li
                    key={req}
                    className="flex items-start gap-2 text-sm text-[#5C6660]"
                  >
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#2A7B6F]" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </Sheet>
    </MobileShell>
  );
}
