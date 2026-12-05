import { cn } from '@/lib/utils';

export function Progress({ value = 0, className }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-pink-soft', className)}
    >
      <div
        className="h-full rounded-full bg-teal transition-all duration-300 ease-out"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
