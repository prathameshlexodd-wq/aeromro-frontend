import { useState } from 'react';
import { LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const ROLE_STYLES = {
  ADMIN: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  MANAGER: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  TECHNICIAN: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  QA_OFFICER: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
};

function getInitials(nameOrEmail) {
  if (!nameOrEmail || typeof nameOrEmail !== 'string') return 'U';
  const cleaned = nameOrEmail.trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

export default function Navbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const role = String(user?.role || 'USER').trim().toUpperCase();
  const roleClass = ROLE_STYLES[role] || 'bg-slate-500/10 text-slate-300 border-slate-700';
  const displayName = user?.name || user?.email || 'Operator';
  const initials = getInitials(displayName);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="h-14 bg-surface-card border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-surface-elevated"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" strokeWidth={1.75} />
        </button>
        <span className="text-xs font-mono uppercase tracking-wider text-slate-400 hidden sm:inline">
          Aviation Maintenance &amp; Operations
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className={`px-2.5 py-0.5 rounded-md border font-mono text-[11px] font-medium ${roleClass}`}>
          {role}
        </span>

        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-800">
          <div className="w-8 h-8 rounded-md bg-surface-elevated border border-slate-700 flex items-center justify-center font-mono text-xs font-semibold text-slate-200">
            {initials}
          </div>
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-medium text-slate-200">{displayName}</p>
            {user?.email && user?.name && (
              <p className="text-[11px] text-slate-500">{user.email}</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md transition-colors cursor-pointer disabled:opacity-60"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">{loggingOut ? 'Signing Out...' : 'Sign Out'}</span>
        </button>
      </div>
    </header>
  );
}