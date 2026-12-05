import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-pink-soft text-primary-ink',
        solid: 'bg-teal text-primary-foreground',
        secondary: 'bg-pink-soft text-foreground',
        subtle: 'bg-pink-soft text-muted-foreground',
        outline: 'border border-pink bg-card text-muted-foreground',
        success: 'bg-pink-soft text-primary-ink',
        warning: 'border border-pink bg-card text-warning',
        destructive: 'bg-destructive-soft text-destructive',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { badgeVariants };
