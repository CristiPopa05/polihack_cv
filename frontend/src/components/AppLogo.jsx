import { Compass } from 'lucide-react';
import { cn } from '@/lib/utils';

export function AppLogo({ size = 'default', showName = true, subtitle, className }) {
  const large = size === 'lg';
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'flex shrink-0 items-center justify-center rounded-2xl border-b-4 border-teal-edge bg-teal text-primary-foreground',
          large ? 'size-14' : 'size-10'
        )}
      >
        <Compass className={large ? 'size-7' : 'size-5'} strokeWidth={2.4} />
      </span>
      {showName ? (
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              'font-display font-extrabold tracking-[-0.02em] leading-tight text-foreground',
              large ? 'text-2xl' : 'text-[17px]'
            )}
          >
            <span className="text-pink">S</span>i<span className="text-teal">V</span>i
          </span>
          {subtitle ? (
            <span className="truncate text-xs font-medium leading-tight text-muted-foreground">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
