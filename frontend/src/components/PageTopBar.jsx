import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TOTAL_STEPS } from '@/lib/journey';
import { cn } from '@/lib/utils';

/* Top bar sticky pentru paginile secundare: înapoi la hartă + titlu + indicator de pas. */
export function PageTopBar({ title, step }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
      <div className="flex items-center gap-3 px-4 py-2.5">
        <Link
          to="/"
          aria-label="Înapoi la hartă"
          title="Înapoi la hartă"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-pink border-b-4 border-b-pink-edge bg-card text-foreground transition-[background-color,transform,border-width] duration-150 hover:bg-pink-soft active:translate-y-[2px] active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-[11px] font-semibold leading-tight text-muted-foreground">
            Înapoi la hartă
          </span>
          <span className="truncate font-display text-base font-extrabold tracking-[-0.015em] leading-tight text-foreground">
            {title}
          </span>
        </div>

        {step ? (
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="rounded-full bg-pink-soft px-2.5 py-1 text-xs font-bold text-primary-ink tabular-nums">
              Pasul {step}/{TOTAL_STEPS}
            </span>
            <span aria-hidden="true" className="flex gap-1">
              {Array.from({ length: TOTAL_STEPS }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    'h-1.5 w-3.5 rounded-full',
                    index < step ? 'bg-teal' : 'bg-pink'
                  )}
                />
              ))}
            </span>
          </div>
        ) : null}
      </div>
    </header>
  );
}
