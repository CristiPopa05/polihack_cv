import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const button3DVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-2xl font-display font-bold tracking-tight transition-all duration-150 select-none cursor-pointer border-b-4 active:border-b-0 active:translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7B6F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F2EB] disabled:opacity-55 disabled:pointer-events-none',
  {
    variants: {
      variant: {
        cta: 'bg-[#E87A3E] text-[#FAF8F4] border-[#C45D25] hover:bg-[#DF7034]',
        primary: 'bg-[#2A7B6F] text-[#FAF8F4] border-[#1E5C53] hover:bg-[#256E63]',
        lavender: 'bg-[#8B78C9] text-[#FAF8F4] border-[#6C5AA6] hover:bg-[#7F6CBF]',
        coral: 'bg-[#DF5E56] text-[#FAF8F4] border-[#B7433C] hover:bg-[#D3534B]',
        surface:
          'bg-[#FAF8F4] text-[#1F2421] border border-[#E4DFD3] border-b-4 border-b-[#D5CFC0] hover:bg-[#F5F2EB]',
      },
      size: {
        default: 'min-h-[50px] px-5 py-3 text-[15px]',
        sm: 'min-h-[42px] px-4 py-2 text-sm rounded-xl',
        lg: 'min-h-[54px] px-6 py-3.5 text-base',
      },
    },
    defaultVariants: {
      variant: 'cta',
      size: 'default',
    },
  }
);

export function Button3D({
  className,
  variant,
  size,
  type = 'button',
  fullWidth = false,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        button3DVariants({ variant, size }),
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
