import { cn } from '@/lib/utils';

export function Empty({ className, ...props }) {
  return (
    <div
      data-slot="empty"
      className={cn(
        'flex flex-col items-center justify-center gap-4 rounded-3xl border border-border bg-card px-6 py-10 text-center',
        className
      )}
      {...props}
    />
  );
}

export function EmptyHeader({ className, ...props }) {
  return (
    <div
      data-slot="empty-header"
      className={cn('flex max-w-xs flex-col items-center gap-2', className)}
      {...props}
    />
  );
}

export function EmptyMedia({ className, ...props }) {
  return (
    <div
      data-slot="empty-media"
      className={cn(
        'flex size-14 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink [&_svg]:size-6',
        className
      )}
      {...props}
    />
  );
}

export function EmptyTitle({ className, ...props }) {
  return (
    <h3
      data-slot="empty-title"
      className={cn(
        'font-display text-base font-bold tracking-tight text-foreground',
        className
      )}
      {...props}
    />
  );
}

export function EmptyDescription({ className, ...props }) {
  return (
    <p
      data-slot="empty-description"
      className={cn('text-sm leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  );
}

export function EmptyContent({ className, ...props }) {
  return (
    <div
      data-slot="empty-content"
      className={cn('flex flex-wrap items-center justify-center gap-2', className)}
      {...props}
    />
  );
}
