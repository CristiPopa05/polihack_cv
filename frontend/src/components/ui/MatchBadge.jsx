import { cn } from '@/lib/utils';

/* Scor bun (≥85) = verde-petrol plin; mediu (75–84) = roz pastel; restul = alb cu contur roz. */
export function MatchBadge({ score, size = 'default', className }) {
  const numericScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));

  const tier =
    numericScore >= 85
      ? { container: 'bg-teal text-primary-foreground', dot: 'bg-primary-foreground' }
      : numericScore >= 75
        ? { container: 'bg-pink-soft text-primary-ink', dot: 'bg-teal' }
        : { container: 'border border-pink bg-card text-muted-foreground', dot: 'bg-pink-edge' };

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full font-sans font-bold tabular-nums leading-none',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-[13px]',
        tier.container,
        className
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', tier.dot)} />
      {numericScore}% potrivire
    </span>
  );
}
