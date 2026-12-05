import { cn } from '@/lib/utils';

export function Switch({ checked, onCheckedChange, id, className, disabled }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-teal' : 'bg-pink',
        className
      )}
    >
      <span
        className={cn(
          'pointer-events-none block size-6 rounded-full bg-card shadow-[0_1px_2px_rgba(31,41,51,0.2)] transition-transform duration-200',
          checked ? 'translate-x-7' : 'translate-x-1'
        )}
      />
    </button>
  );
}
