import { cn } from '@/lib/utils';

export function MatchBadge({ score, size = 'default', className }) {
  const numericScore = Number(score) || 0;

  let tone = 'bg-[#FBECEB] text-[#B7433C] border-[#DF5E56]/30';
  let dot = 'bg-[#DF5E56]';

  if (numericScore >= 85) {
    tone = 'bg-[#E5F1EE] text-[#1E5C53] border-[#2A7B6F]/30';
    dot = 'bg-[#2A7B6F]';
  } else if (numericScore >= 75) {
    tone = 'bg-[#FCF4E3] text-[#9A6A15] border-[#E5A93B]/35';
    dot = 'bg-[#E5A93B]';
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border font-display font-bold leading-none',
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs',
        tone,
        className
      )}
    >
      <span className={cn('size-2 rounded-full', dot)} />
      {numericScore}% potrivire
    </span>
  );
}
