import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      className={cn('animate-pulse rounded-2xl bg-pink-soft', className)}
      {...props}
    />
  );
}
