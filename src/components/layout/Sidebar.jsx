import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Plane,
  Activity,
  BarChart2,
  LayoutDashboard,
  Navigation,
  CalendarClock,
  Wrench,
  ClipboardCheck,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Command Center', to: '/command-center', icon: Activity, roles: ['ADMIN', 'MANAGER', 'TECHNICIAN', 'QA_OFFICER'] },
  { label: 'Operations Overview', to: '/overview', icon: BarChart2, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Fleet Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Flight Logs', to: '/flights', icon: Navigation, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Maintenance', to: '/maintenance', icon: CalendarClock, roles: ['ADMIN', 'MANAGER', 'TECHNICIAN', 'QA_OFFICER'] },
  { label: 'Work Orders', to: '/work-orders', icon: Wrench, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Workload', to: '/workload', icon: Users, roles: ['ADMIN', 'MANAGER'] },
  { label: 'My Tasks', to: '/my-tasks', icon: ClipboardCheck, roles: ['TECHNICIAN', 'ADMIN', 'MANAGER'] },
  { label: 'QA Queue', to: '/qa-queue', icon: ShieldCheck, roles: ['QA_OFFICER', 'ADMIN', 'MANAGER'] }
];

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const userRole = String(user?.role || '').trim().toUpperCase();
  const visibleLinks = NAV_ITEMS.filter((item) => item.roles.includes(userRole));

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen ? 'true' : undefined}
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-surface-card border-r border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-surface-elevated border border-slate-700/80 flex items-center justify-center text-sky-400">
              <Plane className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-slate-100 block leading-none">
                AeroMRO
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden text-slate-400 hover:text-slate-200 p-1 rounded-md"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Operations
          </p>

          {visibleLinks.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.to}>
                {item.to === '/dashboard' && (
                  <p className="px-3 pt-4 pb-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                    Fleet &amp; Operations
                  </p>
                )}

                <NavLink
                  to={item.to}
                  end
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-surface-elevated border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </NavLink>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}