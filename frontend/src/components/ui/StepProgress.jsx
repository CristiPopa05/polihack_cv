import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

export function StepProgress({
  currentStep,
  totalSteps,
  stepLabel,
  className,
}) {
  const safeTotal = Math.max(1, totalSteps);
  const percentage = Math.round((currentStep / safeTotal) * 100);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-teal text-[11px] font-bold text-primary-foreground tabular-nums">
            {currentStep}
          </span>
          <span>
            Pasul {currentStep} din {safeTotal}
            {stepLabel ? ` · ${stepLabel}` : ''}
          </span>
        </span>
        <span className="rounded-full bg-pink-soft px-2.5 py-1 font-bold text-primary-ink tabular-nums">
          {percentage}%
        </span>
      </div>
      <Progress value={percentage} />
    </div>
  );
}
