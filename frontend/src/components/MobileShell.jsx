import { PageTopBar } from '@/components/PageTopBar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

function DefaultWorkspaceSkeleton() {
  return (
    <div
      role="status"
      aria-label="Se încarcă datele profilului"
      className="flex flex-col gap-4 pt-1"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-64" />
      </div>
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
      <span className="sr-only">Se încarcă profilul salvat…</span>
    </div>
  );
}

/*
  Shell mobil comun (max 430px). Fără bară de navigație jos.
  - showNav=false  → ecran „gol” (ex. /auth)
  - header         → header personalizat (ex. harta /)
  - altfel         → Top Bar sticky cu „Înapoi la hartă”, titlu și Pasul n/4
*/
export function MobileShell({
  children,
  showNav = true,
  title,
  step,
  header,
  loadingFallback,
  contentClassName,
}) {
  const { error, clearError, reloadWorkspace, workspaceLoading } = useApp();

  return (
    <div className="min-h-dvh w-full bg-background sm:bg-pink-soft/60 sm:py-6">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background text-foreground sm:min-h-[calc(100dvh-3rem)] sm:overflow-hidden sm:rounded-[2rem] sm:border sm:border-border">
        {showNav ? header || <PageTopBar title={title} step={step} /> : null}

        <main
          className={cn(
            showNav ? 'flex-1 px-4 pt-5 pb-10' : 'flex-1',
            contentClassName
          )}
        >
          {showNav && error ? (
            <div
              role="alert"
              className="mb-4 rounded-3xl border-2 border-pink bg-pink-soft p-4 text-sm text-foreground"
            >
              <p className="font-semibold leading-relaxed text-destructive">{error}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={reloadWorkspace}>
                  Reîncearcă încărcarea
                </Button>
                <Button size="sm" variant="secondary" onClick={clearError}>
                  Închide
                </Button>
              </div>
            </div>
          ) : null}

          {workspaceLoading && showNav
            ? loadingFallback || <DefaultWorkspaceSkeleton />
            : children}
        </main>
      </div>
    </div>
  );
}
