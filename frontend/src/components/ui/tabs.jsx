import { cn } from '@/lib/utils';

export function Tabs({ items, value, onValueChange, className, ariaLabel }) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('flex items-center gap-1 rounded-2xl bg-pink-soft p-1', className)}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              'min-h-[44px] flex-1 rounded-xl px-3.5 text-sm font-bold transition-colors cursor-pointer',
              active
                ? 'bg-card text-foreground shadow-[0_1px_2px_rgba(31,41,51,0.08)]'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
