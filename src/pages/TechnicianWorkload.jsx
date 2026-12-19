import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ClipboardList,
  Clock,
  UserX,
  Gauge,
  ArrowLeftRight,
  RefreshCw,
  AlertCircle,
  Loader2
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import AssignModal from '../components/workOrders/AssignModal';
import { getTechnicianWorkloadBoard } from '../api/workOrderApi';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function TechnicianWorkload() {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reassignTarget, setReassignTarget] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await getTechnicianWorkloadBoard(controller.signal);
        if (controller.signal.aborted) return;
        setBoard(res?.data || null);
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setError(
          err.response?.data?.error ||
            err.message ||
            'Failed to load technician workload board.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    });

    return () => controller.abort();
  }, [refreshTick]);

  const summary = board?.summary || {
    totalTechnicians: 0,
    openWorkOrders: 0,
    overdueCount: 0,
    unassignedCount: 0,
    orphanedCount: 0,
    avgPerTechnician: 0
  };
  const technicians = Array.isArray(board?.technicians) ? board.technicians : [];
  const orphanedWorkOrders = Array.isArray(board?.orphanedWorkOrders)
    ? board.orphanedWorkOrders
    : [];

  const maxOpenCount = Math.max(
    1,
    ...technicians.map((t) => t.openCount || 0)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            Technician Workload
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Open work orders per technician — spot overload, reassign in place. New work auto-assigns to the least-loaded technician.
          </p>
        </div>

        <button
          type="button"
          onClick={triggerRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="bg-rose-950/40 border border-rose-800/70 text-rose-200 rounded-lg px-4 py-3 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Technicians"
          value={summary.totalTechnicians}
          icon={Users}
          accentClass="text-slate-300"
        />
        <KpiCard
          title="Open work orders"
          value={summary.openWorkOrders}
          icon={ClipboardList}
          accentClass="text-sky-400"
        />
        <KpiCard
          title="Overdue"
          value={summary.overdueCount}
          icon={Clock}
          accentClass="text-rose-400"
        />
        <KpiCard
          title="Unassigned"
          value={summary.unassignedCount}
          icon={UserX}
          accentClass="text-emerald-400"
        />
        <KpiCard
          title="Avg per technician"
          value={summary.avgPerTechnician}
          icon={Gauge}
          accentClass="text-indigo-400"
        />
      </div>

      {/* Loading State */}
      {loading && !board ? (
        <div className="bg-surface-card border border-slate-800 rounded-lg p-10 flex items-center justify-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          Loading technician workload...
        </div>
      ) : technicians.length === 0 ? (
        <div className="bg-surface-card border border-slate-800 rounded-lg p-8 text-center text-sm text-slate-400">
          No active technicians found.
        </div>
      ) : (
        /* Technician Cards Grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {technicians.map((tech) => {
            const fillPct = Math.min(
              100,
              Math.round(((tech.openCount || 0) / maxOpenCount) * 100)
            );
            const hasOverdue = (tech.overdueCount || 0) > 0;

            return (
              <div
                key={tech.technicianId}
                className="bg-surface-card border border-slate-800 rounded-lg p-4 flex flex-col gap-3"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 font-semibold text-xs flex items-center justify-center shrink-0">
                      {getInitials(tech.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-semibold text-slate-100 truncate">
                          {tech.name}
                        </h2>
                        {tech.isNextAutoAssign && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            Next Auto-Assign
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {tech.baseAirport || '—'} · {tech.completedLast7Days || 0} completed last 7d
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-lg font-semibold text-slate-100 leading-none">
                      {tech.openCount}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1">open</p>
                  </div>
                </div>

                {/* Progress Bar + Breakdown */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        hasOverdue ? 'bg-rose-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${tech.openCount > 0 ? Math.max(8, fillPct) : 0}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] font-mono shrink-0">
                    <span className="text-slate-400">
                      {tech.inProgressCount} active
                    </span>
                    <span className={tech.overdueCount > 0 ? 'text-rose-400' : 'text-slate-500'}>
                      {tech.overdueCount} overdue
                    </span>
                    <span className={tech.criticalCount > 0 ? 'text-amber-400' : 'text-slate-500'}>
                      {tech.criticalCount} critical
                    </span>
                  </div>
                </div>

                {/* Work Orders List */}
                {tech.workOrders.length === 0 ? (
                  <div className="border-t border-slate-800/80 pt-3 text-xs text-slate-500 italic">
                    No open work orders assigned.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80 border-t border-slate-800/80">
                    {tech.workOrders.map((wo) => {
                      const dotColor =
                        wo.priority === 'CRITICAL'
                          ? 'bg-rose-400'
                          : wo.status === 'IN_PROGRESS'
                            ? 'bg-sky-400'
                            : 'bg-cyan-400';

                      return (
                        <div
                          key={wo.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                            <Link
                              to={`/work-orders/${wo.id}`}
                              className="font-mono font-medium text-slate-200 hover:text-sky-400 shrink-0"
                            >
                              {wo.woNumber}
                            </Link>
                            <span className="font-mono text-[11px] text-slate-400 shrink-0">
                              {wo.aircraftTail}
                            </span>
                            <span className="text-slate-300 truncate">
                              {wo.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {wo.isOverdue ? (
                              <span className="font-mono text-[11px] text-rose-400">
                                {wo.overdueDays}d overdue
                              </span>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-500">
                                {wo.ageDays}d open
                              </span>
                            )}

                            <button
                              type="button"
                              title="Reassign technician"
                              onClick={() =>
                                setReassignTarget({
                                  id: wo.id,
                                  woNumber: wo.woNumber,
                                  aircraftTail: wo.aircraftTail,
                                  assignedToId: tech.technicianId
                                })
                              }
                              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Orphaned Assignments Warning (if any) */}
      {orphanedWorkOrders.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-800/60 rounded-lg p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {orphanedWorkOrders.length} work order(s) assigned to inactive/removed technicians — please reassign:
            </span>
          </div>
          <div className="divide-y divide-amber-900/40">
            {orphanedWorkOrders.map((wo) => (
              <div
                key={wo.id}
                className="py-2 flex items-center justify-between gap-3 text-xs text-amber-100"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono font-medium">{wo.woNumber}</span>
                  <span className="font-mono text-amber-300/80">{wo.aircraftTail}</span>
                  <span className="truncate">{wo.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setReassignTarget({
                      id: wo.id,
                      woNumber: wo.woNumber,
                      aircraftTail: wo.aircraftTail,
                      assignedToId: ''
                    })
                  }
                  className="px-2.5 py-1 text-[11px] font-medium bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded text-amber-200 cursor-pointer shrink-0"
                >
                  Reassign
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reassign Modal (Reuses existing AssignModal) */}
      <AssignModal
        isOpen={Boolean(reassignTarget)}
        workOrder={reassignTarget}
        onClose={() => setReassignTarget(null)}
        onSuccess={() => {
          setReassignTarget(null);
          triggerRefresh();
        }}
      />
    </div>
  );
}
