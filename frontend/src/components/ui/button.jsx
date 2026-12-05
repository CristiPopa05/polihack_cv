import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/*
  3D tactile buttons on the 60-30-10 palette:
  primary  → verde-petrol #1A7A76 cu muchie #125451
  secondary/outline → alb cu contur roz #F4B8D0 și muchie #E295B4
  soft     → roz pastel #FCE8F0 (stare „selectat”)
*/
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-sans text-sm font-bold transition-[background-color,transform,border-width,filter] duration-150 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          'bg-teal text-primary-foreground border-b-4 border-teal-edge hover:brightness-[0.96] active:translate-y-[2px] active:border-b-2',
        primary:
          'bg-teal text-primary-foreground border-b-4 border-teal-edge hover:brightness-[0.96] active:translate-y-[2px] active:border-b-2',
        secondary:
          'bg-card text-foreground border-2 border-pink border-b-4 border-b-pink-edge hover:bg-pink-soft active:translate-y-[2px] active:border-b-2',
        outline:
          'bg-card text-foreground border-2 border-pink border-b-4 border-b-pink-edge hover:bg-pink-soft active:translate-y-[2px] active:border-b-2',
        soft:
          'bg-pink-soft text-primary-ink border-2 border-pink border-b-4 border-b-pink-edge hover:bg-pink/60 active:translate-y-[2px] active:border-b-2',
        ghost:
          'text-muted-foreground hover:bg-pink-soft hover:text-foreground',
        destructive:
          'bg-destructive text-destructive-foreground border-b-4 border-[#8A1A45] hover:brightness-[0.96] active:translate-y-[2px] active:border-b-2',
      },
      size: {
        default: 'min-h-[46px] px-4 py-2.5',
        sm: 'min-h-[44px] px-3.5 text-[13px]',
        lg: 'min-h-[52px] px-5 text-[15px]',
        icon: 'size-11 p-0 rounded-full',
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

export { buttonVariants };
