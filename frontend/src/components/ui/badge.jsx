import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#E5F1EE] text-[#1E5C53]',
        neutral: 'bg-[#ECE7DC] text-[#5C6660]',
        cta: 'bg-[#FDEFE6] text-[#C45D25]',
        amber: 'bg-[#FCF4E3] text-[#9A6A15]',
        coral: 'bg-[#FBECEB] text-[#B7433C]',
        blue: 'bg-[#EBF3F8] text-[#367093]',
        lavender: 'bg-[#F1EEF9] text-[#6C5AA6]',
        outline: 'border border-[#E4DFD3] bg-[#FAF8F4] text-[#5C6660]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
