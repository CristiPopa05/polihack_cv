import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, Check, FileText, LogOut, Play, Send } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { MobileShell } from '@/components/MobileShell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApp } from '@/context/AppContext';
import { JOURNEY_STEPS, TOTAL_STEPS, getJourneyProgress } from '@/lib/journey';
import { cn } from '@/lib/utils';

/* Geometria traseului șerpuit (px, într-o coloană fixă de 300px). */
const MAP_WIDTH = 300;
const SECTION_HEIGHT = 224;
const NODE_SIZE = 80;
const NODE_TOP = 84;
const LINK_WIDTH = 148;
const X_OFFSETS = [-64, 0, 64, 0]; // stânga → centru → dreapta → centru

const BANNER_TITLES = {
  cv: 'Construiește-ți CV-ul',
  jobs: 'Alege joburile potrivite',
  tailor: 'Adaptează CV-ul pe fiecare job',
  apply: 'Trimite aplicările pregătite',
};

function nodeCenter(index) {
  return {
    x: MAP_WIDTH / 2 + X_OFFSETS[index % X_OFFSETS.length],
    y: index * SECTION_HEIGHT + NODE_TOP + NODE_SIZE / 2,
  };
}

function segmentPath(from, to) {
  const midY = (from.y + to.y) / 2;
  return `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`;
}

function HeaderStat({ icon: Icon, value, label }) {
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex h-9 items-center gap-1 rounded-full bg-pink-soft px-2.5 text-[13px] font-bold text-foreground tabular-nums"
    >
      <Icon aria-hidden="true" className="size-4 text-primary-ink" strokeWidth={2.4} />
      {value}
    </span>
  );
}

function MapHeader({ cvPercent, selectedCount, sentCount, onLogout }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <AppLogo />
        <div className="flex items-center gap-1.5">
          <HeaderStat icon={FileText} value={`${cvPercent}%`} label={`CV completat ${cvPercent}%`} />
          <HeaderStat icon={Briefcase} value={selectedCount} label={`${selectedCount} joburi selectate`} />
          <HeaderStat icon={Send} value={sentCount} label={`${sentCount} aplicări trimise`} />
          <Button
            variant="ghost"
            size="icon"
            onClick={onLogout}
            aria-label="Ieșire din cont"
            title="Ieșire din cont"
            className="-mr-1.5 size-10"
          >
            <LogOut />
          </Button>
        </div>
      </div>
    </header>
  );
}

function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 320 136"
      role="img"
      aria-label="Ilustrație: CV-ul tău și o busolă pe drumul spre job"
      className="mx-auto h-[128px] w-full max-w-[320px]"
    >
      <ellipse cx="160" cy="78" rx="128" ry="52" fill="#FCE8F0" />
      <path
        d="M30 118 C 80 118, 70 70, 120 64 S 230 96, 286 34"
        fill="none"
        stroke="#F4B8D0"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="1 11"
      />
      {/* Dosar / CV */}
      <rect x="92" y="34" width="76" height="92" rx="14" fill="#E295B4" />
      <rect x="92" y="28" width="76" height="92" rx="14" fill="#FFFFFF" stroke="#F4B8D0" strokeWidth="2.5" />
      <circle cx="113" cy="52" r="9" fill="#FCE8F0" stroke="#F4B8D0" strokeWidth="2" />
      <rect x="128" y="46" width="28" height="5" rx="2.5" fill="#F4B8D0" />
      <rect x="128" y="55" width="18" height="4" rx="2" fill="#FCE8F0" />
      <rect x="104" y="72" width="52" height="5" rx="2.5" fill="#F4B8D0" />
      <rect x="104" y="83" width="44" height="5" rx="2.5" fill="#FCE8F0" />
      <rect x="104" y="94" width="48" height="5" rx="2.5" fill="#FCE8F0" />
      <circle cx="164" cy="32" r="12" fill="#1A7A76" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M158.5 32 L162.5 36 L169.5 28.5" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {/* Busolă 3D */}
      <circle cx="222" cy="88" r="30" fill="#125451" />
      <circle cx="222" cy="83" r="30" fill="#1A7A76" />
      <circle cx="222" cy="83" r="21" fill="none" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M231 72 L225 86 L213 94 L219 80 Z" fill="#F4B8D0" stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Steag la final de drum */}
      <path d="M286 34 V 8" stroke="#125451" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M287 9 L 306 15 L 287 22 Z" fill="#F4B8D0" stroke="#E295B4" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="56" cy="40" r="4" fill="#F4B8D0" />
      <circle cx="268" cy="118" r="3" fill="#F4B8D0" />
      <circle cx="44" cy="76" r="2.5" fill="#E295B4" />
    </svg>
  );
}

function StageBanner({ progress }) {
  const { activeStep, completedCount } = progress;
  const percent = Math.round((completedCount / TOTAL_STEPS) * 100);
  const stageLabel = activeStep
    ? `ETAPA ${activeStep.number} • ${activeStep.stage.toUpperCase()}`
    : 'TOATE ETAPELE • FINALIZATE';
  const title = activeStep ? BANNER_TITLES[activeStep.id] : 'Toate etapele sunt completate';
  const target = activeStep?.to || '/apply';

  return (
    <section
      aria-labelledby="map-stage-title"
      className="flex items-stretch overflow-hidden rounded-3xl border-b-[5px] border-pink-edge bg-pink"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2 py-4 pl-5 pr-3">
        <span className="text-[11px] font-extrabold tracking-[0.06em] text-primary-ink">
          {stageLabel}
        </span>
        <h1
          id="map-stage-title"
          className="font-display text-[19px] font-extrabold tracking-[-0.02em] leading-tight text-foreground text-balance"
        >
          {title}
        </h1>
        <div className="mt-1 flex items-center gap-2.5">
          <div
            role="progressbar"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={TOTAL_STEPS}
            aria-label="Progresul pe hartă"
            className="h-2.5 flex-1 overflow-hidden rounded-full bg-card"
          >
            <div
              className="h-full rounded-full bg-teal transition-all duration-500 ease-out"
              style={{ width: `${Math.max(percent, 4)}%` }}
            />
          </div>
          <span className="shrink-0 text-xs font-bold text-foreground tabular-nums">
            {completedCount}/{TOTAL_STEPS} etape
          </span>
        </div>
      </div>
      <div aria-hidden="true" className="my-3 w-px bg-pink-edge/70" />
      <Link
        to={target}
        aria-label={activeStep ? `Continuă cu pasul ${activeStep.number}: ${activeStep.label}` : 'Deschide aplicările'}
        className="flex w-[72px] shrink-0 items-center justify-center text-foreground transition-colors hover:bg-pink-edge/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="flex size-11 items-center justify-center rounded-full border-b-4 border-teal-edge bg-teal text-primary-foreground">
          <Play aria-hidden="true" className="size-5 translate-x-[1px]" fill="currentColor" />
        </span>
      </Link>
    </section>
  );
}

function StageDivider({ step }) {
  return (
    <div className="absolute inset-x-0 top-2 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      <span className="rounded-full bg-card px-1 text-[11px] font-bold tracking-[0.06em] text-muted-foreground">
        ETAPA {step.number} • {step.stage.toUpperCase()}
      </span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function MapNode({ step, index, state, detail, bubbleLabel }) {
  const Icon = step.icon;
  const center = nodeCenter(index);
  const isActive = state === 'active';
  const isDone = state === 'done';

  return (
    <Link
      to={step.to}
      aria-label={`Pasul ${step.number}: ${step.label}`}
      aria-current={isActive ? 'step' : undefined}
      className="group absolute flex flex-col items-center rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
      style={{
        left: center.x - LINK_WIDTH / 2,
        top: index * SECTION_HEIGHT + NODE_TOP - (isActive ? 50 : 0),
        width: LINK_WIDTH,
      }}
    >
      {isActive ? (
        <span className="relative mb-4 rounded-xl border-2 border-pink bg-card px-3 py-1.5 text-xs font-extrabold tracking-[0.06em] text-primary-ink">
          {bubbleLabel}
          <span
            aria-hidden="true"
            className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-pink bg-card"
          />
        </span>
      ) : null}

      <span className="relative flex size-20 items-center justify-center">
        {isActive ? (
          <span
            aria-hidden="true"
            className="absolute -inset-[11px] rounded-full border-[7px] border-pink"
          />
        ) : null}
        <span
          className={cn(
            'relative flex size-20 items-center justify-center rounded-full border-b-[6px] transition-[transform,border-width] duration-100 group-active:translate-y-1 group-active:border-b-0',
            isActive && 'border-teal-edge bg-teal text-primary-foreground',
            isDone && 'border-pink-edge bg-pink text-foreground',
            state === 'upcoming' && 'border-[3px] border-b-[6px] border-pink border-b-pink-edge bg-card text-muted-foreground group-hover:bg-pink-soft'
          )}
        >
          <Icon aria-hidden="true" className="size-8" strokeWidth={2.4} />
        </span>
        {isDone ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-full border-[3px] border-card bg-teal text-primary-foreground"
          >
            <Check className="size-3.5" strokeWidth={3.5} />
          </span>
        ) : null}
      </span>

      <span className="mt-3 font-display text-[15px] font-extrabold leading-tight text-foreground">
        {step.label}
      </span>
      <span
        className={cn(
          'mt-0.5 text-xs font-semibold leading-tight',
          isActive ? 'text-primary-ink' : 'text-muted-foreground'
        )}
      >
        {detail}
      </span>
    </Link>
  );
}

function MapSkeleton() {
  return (
    <div role="status" aria-label="Se încarcă harta" className="flex flex-col items-center gap-6 pt-2">
      <Skeleton className="h-[120px] w-full rounded-3xl" />
      <Skeleton className="h-[104px] w-full rounded-3xl" />
      {X_OFFSETS.map((offset, index) => (
        <Skeleton
          key={index}
          className="size-20 rounded-full"
          style={{ transform: `translateX(${offset}px)` }}
        />
      ))}
      <span className="sr-only">Se încarcă harta progresului…</span>
    </div>
  );
}

export function MapPage() {
  const {
    user,
    logoutUser,
    masterCV,
    selectedJobIds,
    tailoredByJobId,
    applicationHistory,
  } = useApp();
  const navigate = useNavigate();

  const progress = getJourneyProgress({
    masterCV,
    selectedJobIds,
    tailoredByJobId,
    applicationHistory,
  });

  const cvPercent = Math.round(Number(masterCV?.completeness) || 0);
  const firstName = (user?.fullName || '').trim().split(/\s+/)[0];

  const details = {
    cv: masterCV ? `${cvPercent}% complet` : 'Încarcă sau creează',
    jobs: selectedJobIds.length
      ? `${selectedJobIds.length} ${selectedJobIds.length === 1 ? 'selectat' : 'selectate'}`
      : 'Alege roluri',
    tailor: progress.tailoredCount
      ? `${progress.tailoredCount} ${progress.tailoredCount === 1 ? 'CV adaptat' : 'CV-uri adaptate'}`
      : 'CV per job',
    apply: progress.sentCount
      ? `${progress.sentCount} ${progress.sentCount === 1 ? 'trimisă' : 'trimise'}`
      : progress.preparedCount
        ? `${progress.preparedCount} ${progress.preparedCount === 1 ? 'pregătită' : 'pregătite'}`
        : 'Răspunsuri & trimitere',
  };

  const bubbleLabel = progress.completedCount === 0 ? 'ÎNCEPE' : 'CONTINUĂ';

  const handleLogout = () => {
    logoutUser();
    navigate('/auth');
  };

  const centers = JOURNEY_STEPS.map((_, index) => nodeCenter(index));
  const mapHeight = JOURNEY_STEPS.length * SECTION_HEIGHT;

  return (
    <MobileShell
      header={
        <MapHeader
          cvPercent={cvPercent}
          selectedCount={selectedJobIds.length}
          sentCount={progress.sentCount}
          onLogout={handleLogout}
        />
      }
      loadingFallback={<MapSkeleton />}
      contentClassName="pt-3"
    >
      <div className="flex flex-col">
        {/* Zonă hero: spațiere vizuală între logo și hartă */}
        <div className="flex flex-col gap-3 pb-6">
          <p className="text-center text-sm font-semibold text-muted-foreground">
            {firstName ? `Salut, ${firstName}! ` : ''}Drumul tău spre jobul potrivit
          </p>
          <HeroIllustration />
          <StageBanner progress={progress} />
        </div>

        {/* Harta verticală șerpuită */}
        <nav aria-label="Harta etapelor" className="relative mx-auto" style={{ width: MAP_WIDTH, height: mapHeight }}>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            width={MAP_WIDTH}
            height={mapHeight}
            viewBox={`0 0 ${MAP_WIDTH} ${mapHeight}`}
          >
            {centers.slice(0, -1).map((from, index) => {
              const to = centers[index + 1];
              const bothDone =
                progress.done[JOURNEY_STEPS[index].id] &&
                progress.done[JOURNEY_STEPS[index + 1].id];
              return (
                <path
                  key={index}
                  d={segmentPath(from, to)}
                  fill="none"
                  stroke={bothDone ? '#F4B8D0' : '#F3D5E1'}
                  strokeWidth={bothDone ? 6 : 5}
                  strokeLinecap="round"
                  strokeDasharray={bothDone ? undefined : '1 14'}
                />
              );
            })}
          </svg>

          {JOURNEY_STEPS.map((step, index) => {
            const state = progress.done[step.id]
              ? 'done'
              : progress.activeId === step.id
                ? 'active'
                : 'upcoming';
            return (
              <div key={step.id}>
                <div
                  className="absolute inset-x-0"
                  style={{ top: index * SECTION_HEIGHT, height: 32 }}
                >
                  <StageDivider step={step} />
                </div>
                <MapNode
                  step={step}
                  index={index}
                  state={state}
                  detail={details[step.id]}
                  bubbleLabel={bubbleLabel}
                />
              </div>
            );
          })}
        </nav>

        <p className="mx-auto mt-2 max-w-[280px] text-center text-xs leading-relaxed text-muted-foreground">
          Toate etapele rămân deschise — poți sări direct la orice pas.
        </p>
      </div>
    </MobileShell>
  );
}
