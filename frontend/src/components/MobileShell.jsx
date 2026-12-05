import { LogOut, Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BottomNav } from '@/components/ui/BottomNav';
import { useApp } from '@/context/AppContext';

export function MobileShell({ children, showNav = true }) {
  const { user, logoutUser } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => {
    logoutUser();
    navigate('/auth');
  };

  return (
    <div className="min-h-dvh w-full bg-[#EAE5D9] sm:py-4">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#F5F2EB] text-[#1F2421] sm:min-h-[calc(100dvh-2rem)] sm:overflow-hidden sm:rounded-[2rem] sm:border sm:border-[#E4DFD3] sm:shadow-xl">
        {showNav ? (
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E4DFD3] bg-[#F5F2EB]/95 px-4 py-3 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-[#2A7B6F] border-b-2 border-[#1E5C53] text-[#FAF8F4]">
                <Compass className="size-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-display text-[15px] font-extrabold leading-tight text-[#1F2421]">
                  JobPilot AI
                </span>
                <span className="text-[11px] font-medium text-[#5C6660] leading-tight">
                  {user?.fullName || 'Mod Demo'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Ieșire din cont"
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#5C6660] hover:bg-[#ECE7DC] hover:text-[#1F2421] cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Ieșire</span>
            </button>
          </header>
        ) : null}

        <main className={showNav ? 'flex-1 px-4 pt-4 pb-28' : 'flex-1'}>
          {children}
        </main>

        {showNav ? <BottomNav /> : null}
      </div>
    </div>
  );
}
