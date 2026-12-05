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
      <div className="flex items-center justify-between text-xs font-semibold text-[#5C6660]">
        <span>
          Pasul {currentStep} din {safeTotal}
          {stepLabel ? ` • ${stepLabel}` : ''}
        </span>
        <span className="font-display font-bold text-[#2A7B6F]">
          {percentage}%
        </span>
      </div>
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-[#ECE7DC] border border-[#E4DFD3]"
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-[#2A7B6F] transition-all duration-300 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
