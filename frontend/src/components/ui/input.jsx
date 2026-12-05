import { cn } from '@/lib/utils';

export function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      className={cn(
        'flex min-h-[48px] w-full rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] px-4 py-3 text-base text-[#1F2421] placeholder:text-[#5C6660]/70 transition-colors focus-visible:border-[#2A7B6F] focus-visible:bg-[#FAF8F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7B6F]/25 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        'flex min-h-[104px] w-full rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] px-4 py-3 text-base leading-relaxed text-[#1F2421] placeholder:text-[#5C6660]/70 transition-colors focus-visible:border-[#2A7B6F] focus-visible:bg-[#FAF8F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7B6F]/25 disabled:cursor-not-allowed disabled:opacity-50 resize-none',
        className
      )}
      {...props}
    />
  );
}
