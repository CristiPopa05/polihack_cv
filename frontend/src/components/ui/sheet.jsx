import { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button3D } from '@/components/ui/Button3D';
import { cn } from '@/lib/utils';

export function Sheet({ open, onClose, title, subtitle, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[28px] border-t-2 border-x border-pink bg-card text-foreground shadow-2xl'
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col items-center border-b border-border px-5 pt-3 pb-3">
          <div className="mb-3 h-1.5 w-12 rounded-full bg-pink" />
          <div className="flex w-full items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-extrabold leading-snug text-foreground">
                {title}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-sm font-medium text-muted-foreground">
                  {subtitle}
                </p>
              ) : null}
            </div>
            <Button3D
              variant="secondary"
              shape="round"
              onClick={onClose}
              aria-label="Închide"
            >
              <X className="size-5" aria-hidden="true" />
            </Button3D>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="border-t border-border bg-card px-5 pt-3 safe-pb">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
