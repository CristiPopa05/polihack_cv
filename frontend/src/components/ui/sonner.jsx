import { Toaster as Sonner } from 'sonner';

export function Toaster({ ...props }) {
  return (
    <Sonner
      theme="light"
      position="top-center"
      offset={72}
      mobileOffset={{ top: 72 }}
      duration={2400}
      toastOptions={{
        classNames: {
          toast:
            'group toast font-sans rounded-2xl border-2 border-pink bg-card text-foreground shadow-[0_12px_32px_-8px_rgba(31,41,51,0.16)] px-4 py-3 text-sm',
          title: 'font-bold text-foreground',
          description: 'text-muted-foreground text-xs',
          actionButton:
            'rounded-xl bg-teal text-primary-foreground text-xs font-bold px-3 py-1.5',
          cancelButton:
            'rounded-xl bg-pink-soft text-foreground text-xs font-semibold px-3 py-1.5',
          success: 'border-teal',
          error: 'border-destructive',
        },
      }}
      {...props}
    />
  );
}
