import { useEffect } from 'react';
import { X } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F2421]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[2rem] border-t border-x border-[#E4DFD3] bg-[#FAF8F4] text-[#1F2421] shadow-2xl'
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col items-center pt-3 pb-2 px-5 border-b border-[#E4DFD3]">
          <div className="mb-3 h-1.5 w-12 rounded-full bg-[#E4DFD3]" />
          <div className="flex w-full items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold text-[#1F2421] leading-snug">
                {title}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-sm text-[#5C6660]">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ECE7DC] text-[#5C6660] hover:bg-[#E4DFD3] hover:text-[#1F2421] cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="border-t border-[#E4DFD3] bg-[#FAF8F4] px-5 pt-3 safe-pb">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
