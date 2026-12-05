import { CheckCircle2, Circle, ChevronDown } from 'lucide-react';
import { useApp } from '@/context/AppContext';
export function CVProgress() {
  const { interviewProgress: progress } = useApp();
  if (!progress?.steps) return null;
  return (
    <section
      aria-label="Progresul CV-ului"
      className="sticky top-[64px] z-20 rounded-3xl border border-border bg-surface-subtle p-4 shadow-sm"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-display text-sm font-extrabold">Datele CV-ului</p>
        <span className="font-display text-lg font-extrabold text-primary">
          {progress.percent}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Completarea datelor pentru CV"
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${progress.completed} din ${progress.total} secțiuni confirmate`}
        className="h-2.5 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {progress.completed}/{progress.total} secțiuni confirmate
        </span>
        <span>
          {progress.remaining
            ? `Mai ai ${progress.remaining} ${progress.remaining === 1 ? 'secțiune' : 'secțiuni'}`
            : 'Pregătit pentru creare'}
        </span>
      </div>
      <details className="mt-1">
        <summary className="flex min-h-[38px] cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-primary">
          <span>
            {progress.current_section
              ? `Acum: ${progress.current_label}`
              : 'Toate secțiunile sunt confirmate'}
          </span>
          <ChevronDown className="size-4" />
        </summary>
        <ol className="mt-2 flex max-h-[250px] flex-col gap-2 overflow-auto">
          {progress.steps.map((step) => (
            <li key={step.key} className="flex items-start gap-2 py-1">
              {step.status === 'completed' ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <Circle
                  className={`mt-0.5 size-4 shrink-0 ${step.status === 'current' ? 'text-warning' : 'text-muted-foreground'}`}
                />
              )}
              <div>
                <p className="text-xs font-bold">{step.label}</p>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
