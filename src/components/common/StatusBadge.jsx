const STATUS_STYLES = {
  ACTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  COMPLETED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  IN_MAINTENANCE: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  IN_PROGRESS: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  DUE: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  GROUNDED: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  OVERDUE: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  CRITICAL: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  QA_REVIEW: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  ASSIGNED: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  SCHEDULED: 'bg-slate-500/10 text-slate-300 border-slate-600/40',
  RETIRED: 'bg-slate-500/10 text-slate-400 border-slate-700'
};

export default function StatusBadge({ status }) {
  const normalized = String(status || 'UNKNOWN').trim().toUpperCase();
  const styleClass =
    STATUS_STYLES[normalized] || 'bg-slate-500/10 text-slate-300 border-slate-700';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[11px] font-medium tracking-tight ${styleClass}`}
    >
      {normalized.replaceAll('_', ' ')}
    </span>
  );
}