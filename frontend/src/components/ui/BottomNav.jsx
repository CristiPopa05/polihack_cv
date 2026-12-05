import { NavLink } from 'react-router-dom';
import { Briefcase, FileText, Send, Wand2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';

const NAV_ITEMS = [
  { to: '/cv', label: 'Profil & CV', icon: FileText },
  { to: '/jobs', label: 'Joburi', icon: Briefcase },
  { to: '/tailor', label: 'CV pentru job', icon: Wand2 },
  { to: '/apply', label: 'Aplicări', icon: Send },
];

export function BottomNav() {
  const { selectedJobIds, applyQueue } = useApp();
  const pendingQueueCount = applyQueue.filter(
    (item) => item.status !== 'Trimis'
  ).length;

  return (
    <nav
      aria-label="Navigare principală"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-[#E4DFD3] bg-[#FAF8F4]/95 backdrop-blur-md safe-pb"
    >
      <div className="grid grid-cols-4 gap-1 px-2 pt-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          let badgeCount = 0;
          if (to === '/tailor' && selectedJobIds.length > 0) {
            badgeCount = selectedJobIds.length;
          } else if (to === '/apply' && pendingQueueCount > 0) {
            badgeCount = pendingQueueCount;
          }

          return (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-xs font-semibold transition-colors',
                  isActive
                    ? 'bg-[#E5F1EE] text-[#1E5C53]'
                    : 'text-[#5C6660] hover:bg-[#ECE7DC]/70 hover:text-[#1F2421]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon
                      className={cn(
                        'size-5 transition-transform',
                        isActive && 'scale-105 stroke-[2.3]'
                      )}
                    />
                    {badgeCount > 0 ? (
                      <span className="absolute -top-1.5 -right-2.5 flex min-w-[18px] items-center justify-center rounded-full bg-[#E87A3E] px-1 text-[10px] font-bold leading-[18px] text-[#FAF8F4]">
                        {badgeCount}
                      </span>
                    ) : null}
                  </span>
                  <span className="leading-none">{label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
