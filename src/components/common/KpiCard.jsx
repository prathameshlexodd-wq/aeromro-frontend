export default function KpiCard({ title, value, subtitle, icon: Icon, accentClass = 'text-sky-400' }) {
  return (
    <div className="bg-surface-card border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-medium text-slate-400">{title}</span>
        {Icon && (
          <div className={`p-1.5 rounded-md bg-surface-elevated border border-slate-800 ${accentClass}`}>
            <Icon className="w-4 h-4" strokeWidth={1.75} />
          </div>
        )}
      </div>

      <div>
        <p className="font-mono tabular-nums text-2xl font-semibold text-slate-100 leading-none">
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-slate-500 mt-2">{subtitle}</p>
        )}
      </div>
    </div>
  );
}