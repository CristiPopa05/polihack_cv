import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7B6F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F2EB] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#2A7B6F] text-[#FAF8F4] hover:bg-[#246A5F]',
        cta: 'bg-[#E87A3E] text-[#FAF8F4] hover:bg-[#DC6E32]',
        outline:
          'border border-[#E4DFD3] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#ECE7DC]',
        secondary: 'bg-[#ECE7DC] text-[#1F2421] hover:bg-[#E4DFD3]',
        ghost: 'text-[#5C6660] hover:bg-[#ECE7DC] hover:text-[#1F2421]',
        destructive: 'bg-[#DF5E56] text-[#FAF8F4] hover:bg-[#CF5048]',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2.5',
        sm: 'min-h-[38px] rounded-xl px-3 text-xs',
        lg: 'min-h-[50px] px-5 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
