import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const button3DVariants = cva(
  "inline-flex items-center justify-center gap-2 font-sans font-bold transition-[background-color,transform,border-width,filter] duration-150 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50 disabled:pointer-events-none active:translate-y-[2px] [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          'bg-teal text-primary-foreground border-b-4 border-teal-edge hover:brightness-[0.96] active:border-b-2',
        secondary:
          'bg-card text-foreground border-2 border-pink border-b-4 border-b-pink-edge hover:bg-pink-soft active:border-b-2',
        outline:
          'bg-card text-foreground border-2 border-pink border-b-4 border-b-pink-edge hover:bg-pink-soft active:border-b-2',
        soft:
          'bg-pink-soft text-primary-ink border-2 border-pink border-b-4 border-b-pink-edge hover:bg-pink/60 active:border-b-2',
      },
      shape: {
        pill: 'rounded-2xl',
        round: 'rounded-full size-11 p-0 shrink-0',
      },
      size: {
        sm: 'min-h-[44px] px-4 py-2 text-[13px]',
        default: 'min-h-[48px] px-5 py-2.5 text-sm',
        lg: 'min-h-[52px] px-6 py-3 text-[15px]',
        icon: 'size-11 p-0',
      },
    },
    compoundVariants: [
      {
        shape: 'round',
        size: ['sm', 'default', 'lg', 'icon'],
        className: 'min-h-0 size-11 px-0 py-0',
      },
    ],
    defaultVariants: {
      variant: 'primary',
      shape: 'pill',
      size: 'default',
    },
  }
);

export function Button3D({
  className,
  variant = 'primary',
  shape = 'pill',
  size = 'default',
  type = 'button',
  fullWidth = false,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        button3DVariants({ variant, shape, size }),
        fullWidth && shape !== 'round' && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
