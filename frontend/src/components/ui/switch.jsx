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
        'relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7B6F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-50',
        checked
          ? 'border-[#1E5C53] bg-[#2A7B6F]'
          : 'border-[#D7D1C2] bg-[#ECE7DC]',
        className
      )}
    >
      <span
        className={cn(
          'pointer-events-none block size-6 rounded-full bg-[#FAF8F4] shadow-sm transition-transform duration-200',
          checked ? 'translate-x-6' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}
