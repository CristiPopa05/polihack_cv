import { cn } from '@/lib/utils';

const fieldBase =
  'flex w-full rounded-2xl border-2 border-border bg-card px-4 text-base font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground transition-colors hover:border-pink focus-visible:border-teal focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal/15 disabled:cursor-not-allowed disabled:opacity-50';

export function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldBase, 'min-h-[48px] py-2.5', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldBase,
        'min-h-[104px] py-3 leading-relaxed resize-y',
        className
      )}
      {...props}
    />
  );
}
