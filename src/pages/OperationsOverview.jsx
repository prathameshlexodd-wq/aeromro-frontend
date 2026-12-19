import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Gauge,
  PlaneLanding,
  HeartPulse,
  Wrench,
  ClipboardList,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  ArrowRight
} from 'lucide-react';
import {
  getFleetMetrics,
  getFleetAttentionList,
  getMaintenanceSchedule
} from '../api/fleetApi';
import { getWorkOrderSummary } from '../api/workOrderApi';

const CHECK_LABELS = {
  LINE: 'Line Check',
  LINE_CHECK: 'Line Check',
  A_CHECK: 'A-Check',
  B_CHECK: 'B-Check',
  C_CHECK: 'C-Check',
  D_CHECK: 'D-Check',
  ENGINE_INSPECTION: 'Engine Inspection',
  COMPONENT_REPLACEMENT: 'Component Replacement'
};

function clampScore(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(100, Math.max(0, n)));
}

function getAttentionReason(ac) {
  const checks = Array.isArray(ac?.maintenanceChecks) ? ac.maintenanceChecks : [];
  const overdue = checks.find((c) => c.status === 'OVERDUE');
  if (overdue) {
    const label = CHECK_LABELS[overdue.checkType] || overdue.checkType;
    return `${label} overdue — schedule or complete work order`;
  }
  const due = checks.find((c) => c.status === 'DUE');
  if (due) {
    const label = CHECK_LABELS[due.checkType] || due.checkType;
    return `${label} due — maintenance action required`;
  }
  if (ac.status === 'GROUNDED') return 'Aircraft currently GROUNDED';
  if (ac.status === 'IN_MAINTENANCE') return 'Currently in maintenance hangar';
  const fh = Number(ac.totalFlightHours ?? 0);
  return `Active in fleet • ${Number.isFinite(fh) ? fh.toFixed(1) : '0.0'} FH logged`;
}

function getDotColor(ac) {
  const checks = Array.isArray(ac?.maintenanceChecks) ? ac.maintenanceChecks : [];
  if (ac.status === 'GROUNDED' || checks.some((c) => c.status === 'OVERDUE')) {
    return 'bg-rose-400';
  }
  if (ac.status === 'IN_MAINTENANCE' || checks.some((c) => c.status === 'DUE')) {
    return 'bg-amber-400';
  }
  return 'bg-emerald-400';
}

function PipelineBar({ label, count, maxCount, barClass }) {
  const pct = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0;
  return (
    <div className="grid grid-cols-[120px_1fr_36px] items-center gap-4">
      <span className="text-xs text-slate-300">{label}</span>
      <div className="h-2 bg-surface-elevated rounded-full overflow-hidden border border-slate-800/80">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="font-mono text-xs text-slate-200 text-right">{count}</span>
    </div>
  );
}

export default function OperationsOverview() {
  const [metrics, setMetrics] = useState({
    totalAircraft: 0,
    activeAircraft: 0,
    groundedAircraft: 0,
    inMaintenanceAircraft: 0,
    averageHealthScore: 0
  });
  const [maintSummary, setMaintSummary] = useState({
    dueCount: 0,
    overdueCount: 0,
    inProgressCount: 0
  });
  const [attentionList, setAttentionList] = useState([]);
  const [attentionError, setAttentionError] = useState(false);
  const [woPipeline, setWoPipeline] = useState({
    ASSIGNED: 0,
    IN_PROGRESS: 0,
    QA_REVIEW: 0,
    COMPLETED: 0
  });
  const [woPriority, setWoPriority] = useState({
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const fetchOverview = useCallback(async ({ isRefresh = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const [metricsRes, attentionRes, maintRes, woRes] = await Promise.allSettled([
        getFleetMetrics(controller.signal),
        getFleetAttentionList(controller.signal),
        getMaintenanceSchedule({ tab: 'ACTIVE', page: 1, limit: 1 }, controller.signal),
        getWorkOrderSummary(controller.signal)
      ]);

      if (controller.signal.aborted || reqId !== requestIdRef.current) return;

      const failedParts = [];

      if (metricsRes.status === 'fulfilled') {
        const m = metricsRes.value?.data || metricsRes.value || {};
        setMetrics({
          totalAircraft: Number(m.totalAircraft) || 0,
          activeAircraft: Number(m.activeAircraft) || 0,
          groundedAircraft: Number(m.groundedAircraft) || 0,
                inMaintenanceAircraft: Number(m.aircraftInMaintenance ?? m.inMaintenanceAircraft) || 0,
          averageHealthScore: clampScore(m.averageFleetHealth ?? m.averageHealthScore ?? m.averageHealth)
        });
      } else {
        failedParts.push('fleet metrics');
      }

      if (attentionRes.status === 'fulfilled') {
        const list = Array.isArray(attentionRes.value?.data) ? attentionRes.value.data : [];
        setAttentionList(list);
        setAttentionError(false);
      } else {
        setAttentionList([]);
        setAttentionError(true);
        failedParts.push('attention list');
      }

      if (maintRes.status === 'fulfilled') {
        const s = maintRes.value?.summary || maintRes.value?.data?.summary || {};
        setMaintSummary({
          dueCount: Number(s.dueCount) || 0,
          overdueCount: Number(s.overdueCount) || 0,
          inProgressCount: Number(s.inProgressCount) || 0
        });
      } else {
        failedParts.push('maintenance summary');
      }

      if (woRes.status === 'fulfilled') {
        const summaryData = woRes.value?.data || {};
        const pipe = summaryData.pipeline || {};
        const prio = summaryData.activePriority || {};

        setWoPipeline({
          ASSIGNED: Number(pipe.ASSIGNED) || 0,
          IN_PROGRESS: Number(pipe.IN_PROGRESS) || 0,
          QA_REVIEW: Number(pipe.QA_REVIEW) || 0,
          COMPLETED: Number(pipe.COMPLETED) || 0
        });
        setWoPriority({
          CRITICAL: Number(prio.CRITICAL) || 0,
          HIGH: Number(prio.HIGH) || 0,
          MEDIUM: Number(prio.MEDIUM) || 0,
          LOW: Number(prio.LOW) || 0
        });
      } else {
        failedParts.push('work orders');
      }

      if (failedParts.length > 0) {
        setError(`Partial data unavailable (${failedParts.join(', ')}).`);
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchOverview();
    });
    return () => {
      cancelled = true;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchOverview]);

  const availabilityPct =
    metrics.totalAircraft > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((metrics.activeAircraft / metrics.totalAircraft) * 100))
        )
      : 0;

  const openWorkOrders = woPipeline.ASSIGNED + woPipeline.IN_PROGRESS;
  const maxPipeCount = Math.max(
    1,
    woPipeline.ASSIGNED,
    woPipeline.IN_PROGRESS,
    woPipeline.QA_REVIEW,
    woPipeline.COMPLETED
  );
  const maxPrioCount = Math.max(
    1,
    woPriority.CRITICAL,
    woPriority.HIGH,
    woPriority.MEDIUM,
    woPriority.LOW
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight flex items-center gap-2">
            <Activity className="w-5 h-5 text-sky-400" strokeWidth={1.75} />
            Operations Overview
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            A single pane of everything happening across the fleet right now.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchOverview({ isRefresh: true })}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium bg-surface-card hover:bg-surface-elevated border border-slate-800 text-slate-200 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => fetchOverview({ isRefresh: true })}
            className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
            Fleet Availability
          </p>
          <p className="text-2xl font-semibold font-mono text-emerald-400 mt-1.5">
            {availabilityPct}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {metrics.activeAircraft}/{metrics.totalAircraft} active
          </p>
        </div>

        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <PlaneLanding className="w-3.5 h-3.5 text-rose-400" strokeWidth={1.75} />
            Grounded
          </p>
          <p
            className={`text-2xl font-semibold font-mono mt-1.5 ${
              metrics.groundedAircraft > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {metrics.groundedAircraft}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {metrics.inMaintenanceAircraft} in maintenance
          </p>
        </div>

        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <HeartPulse className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
            Avg Health
          </p>
          <p
            className={`text-2xl font-semibold font-mono mt-1.5 ${
              metrics.averageHealthScore >= 80
                ? 'text-emerald-400'
                : metrics.averageHealthScore >= 60
                  ? 'text-amber-400'
                  : 'text-rose-400'
            }`}
          >
            {metrics.averageHealthScore}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">out of 100</p>
        </div>

        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />
            Maintenance Due
          </p>
          <p className="text-2xl font-semibold font-mono text-amber-400 mt-1.5">
            {maintSummary.dueCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {maintSummary.overdueCount} overdue
          </p>
        </div>

        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.75} />
            Open Work Orders
          </p>
          <p className="text-2xl font-semibold font-mono text-sky-400 mt-1.5">
            {openWorkOrders}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {woPipeline.IN_PROGRESS} in progress
          </p>
        </div>

        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.75} />
            Awaiting QA
          </p>
          <p className="text-2xl font-semibold font-mono text-slate-100 mt-1.5">
            {woPipeline.QA_REVIEW}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {woPipeline.COMPLETED} completed
          </p>
        </div>
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Work Order Pipeline
          </h2>
          <Link
            to="/work-orders"
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-400 transition-colors"
          >
            <span>View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          <PipelineBar
            label="Assigned"
            count={woPipeline.ASSIGNED}
            maxCount={maxPipeCount}
            barClass="bg-sky-500"
          />
          <PipelineBar
            label="In progress"
            count={woPipeline.IN_PROGRESS}
            maxCount={maxPipeCount}
            barClass="bg-amber-400"
          />
          <PipelineBar
            label="QA review"
            count={woPipeline.QA_REVIEW}
            maxCount={maxPipeCount}
            barClass="bg-cyan-400"
          />
          <PipelineBar
            label="Completed"
            count={woPipeline.COMPLETED}
            maxCount={maxPipeCount}
            barClass="bg-emerald-500"
          />
        </div>
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Aircraft Needing Attention
          </h2>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-400 transition-colors"
          >
            <span>View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-10 bg-surface-elevated/60 rounded animate-pulse"
              />
            ))}
          </div>
        ) : attentionError ? (
          <p className="text-xs text-rose-400 py-4 text-center">
            Unable to load aircraft attention list. Please retry.
          </p>
        ) : attentionList.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            All active aircraft are healthy with no urgent alerts.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {attentionList.map((ac) => {
              const score = clampScore(ac.healthScore);
              const scoreColor =
                score >= 85
                  ? 'text-emerald-400'
                  : score >= 65
                    ? 'text-amber-400'
                    : 'text-rose-400';

              return (
                <Link
                  key={ac.id}
                  to={`/aircraft/${encodeURIComponent(ac.tailNumber)}`}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-surface-elevated/40 px-2 -mx-2 rounded transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${getDotColor(ac)}`} />
                    <span className="font-mono text-xs font-semibold text-slate-100 w-24 shrink-0">
                      {ac.tailNumber}
                    </span>
                    <span className="text-xs text-slate-500 w-28 truncate shrink-0 hidden sm:block">
                      {ac.model}
                    </span>
                    <span className="text-xs text-slate-300 truncate">
                      {getAttentionReason(ac)}
                    </span>
                  </div>

                  <span className={`font-mono text-xs font-semibold shrink-0 ${scoreColor}`}>
                    {score}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Active Work Orders by Priority
          </h2>
          <Link
            to="/work-orders"
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-400 transition-colors"
          >
            <span>View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          <PipelineBar
            label="Critical"
            count={woPriority.CRITICAL}
            maxCount={maxPrioCount}
            barClass="bg-rose-500"
          />
          <PipelineBar
            label="High"
            count={woPriority.HIGH}
            maxCount={maxPrioCount}
            barClass="bg-amber-400"
          />
          <PipelineBar
            label="Medium"
            count={woPriority.MEDIUM}
            maxCount={maxPrioCount}
            barClass="bg-sky-400"
          />
          <PipelineBar
            label="Low"
            count={woPriority.LOW}
            maxCount={maxPrioCount}
            barClass="bg-slate-500"
          />
        </div>
      </div>
    </div>
  );
}