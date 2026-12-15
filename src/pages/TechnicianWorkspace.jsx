import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Wrench,
  Play,
  Clock,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ClipboardList,
  Plane,
  ArrowRight
} from 'lucide-react';
import { getMyWorkQueue, startWorkOrder } from '../api/workOrderApi';
import StatusBadge from '../components/common/StatusBadge';

const PRIORITY_STYLES = {
  CRITICAL: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  HIGH: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  MEDIUM: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  LOW: 'bg-slate-500/10 text-slate-300 border-slate-600/40'
};

const TABS = [
  { key: 'ACTIVE', label: 'Active Queue' },
  { key: 'QA_REVIEW', label: 'In QA Review' },
  { key: 'COMPLETED', label: 'Completed' }
];

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '00h 00m 00s';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m`;
  }
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

function formatTimestamp(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function LiveTimeTracker({ startedAt }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return undefined;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const startMs = startedAt ? new Date(startedAt).getTime() : NaN;
  if (Number.isNaN(startMs)) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-surface-elevated border border-slate-800 text-xs text-slate-400">
        <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" strokeWidth={1.75} />
        <span>Start time unavailable</span>
      </div>
    );
  }

  const elapsedMs = Math.max(0, now - startMs);

  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-md bg-amber-500/5 border border-amber-500/20">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
        <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" strokeWidth={1.75} />
        <span className="text-[11px] font-medium text-amber-300">Elapsed Time</span>
      </div>
      <div className="text-right">
        <span className="font-mono text-xs font-semibold text-amber-200 block leading-none">
          {formatDuration(elapsedMs)}
        </span>
        <span className="font-mono text-[10px] text-slate-500">
          Started {formatTimestamp(startedAt)}
        </span>
      </div>
    </div>
  );
}

function WorkOrderCard({ wo, startingId, onStartWork, showStartAction = false }) {
  const priority = String(wo.priority || 'MEDIUM').toUpperCase();
  const priorityStyle = PRIORITY_STYLES[priority] || PRIORITY_STYLES.MEDIUM;
  const totalTasks = wo.progress?.totalTasks ?? (Array.isArray(wo.tasks) ? wo.tasks.length : 0);
  const completedTasks =
    wo.progress?.completedTasks ??
    (Array.isArray(wo.tasks) ? wo.tasks.filter((t) => t.isCompleted).length : 0);

  const rawProgress = Number(
    wo.progress?.progressPercentage ??
      (totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0)
  );
  const progressPct = Number.isFinite(rawProgress)
    ? Math.round(Math.min(100, Math.max(0, rawProgress)))
    : 0;

  const isAssigned = wo.status === 'ASSIGNED';
  const isInProgress = wo.status === 'IN_PROGRESS';
  const isStarting = startingId === wo.id;

  return (
    <div className="bg-surface-card border border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors">
      <div className="space-y-3">
        {/* Top Row: WO# + Badges */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-mono text-xs font-semibold text-sky-400 block">
              {wo.woNumber}
            </span>
            <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-400">
              <Plane className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
              <span className="font-mono text-slate-200 font-medium">
                {wo.aircraftTail || '—'}
              </span>
              {wo.category && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    {wo.category}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[10px] font-medium ${priorityStyle}`}
            >
              {priority}
            </span>
            <StatusBadge status={wo.status} />
          </div>
        </div>

        {/* Title & Description */}
        <div>
          <h3 className="text-sm font-semibold text-slate-100 leading-snug">
            {wo.title}
          </h3>
          {wo.description && (
            <p className="text-xs text-slate-400 mt-1 line-clamp-2">
              {wo.description}
            </p>
          )}
        </div>

        {/* Checklist Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
              Checklist Progress
            </span>
            <span className="font-mono text-slate-200">
              {completedTasks}/{totalTasks} ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-1.5 bg-surface-elevated rounded-full overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                progressPct === 100 ? 'bg-emerald-500' : 'bg-sky-500'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Live Time Tracker for IN_PROGRESS */}
        {isInProgress && <LiveTimeTracker startedAt={wo.startedAt} />}
      </div>

            {/* Footer Action */}
      <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-slate-500">
          Created {formatTimestamp(wo.createdAt)}
        </span>

        <div className="flex items-center gap-2">
          {showStartAction && isAssigned && (
            <button
              type="button"
              disabled={Boolean(startingId)}
              onClick={() => onStartWork(wo)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" strokeWidth={2} />
              {isStarting ? 'Starting...' : 'Start Work'}
            </button>
          )}

          <Link
            to={`/work-orders/${encodeURIComponent(wo.id)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-surface-elevated hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors"
          >
            <span>Open Checklist</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Link>
        </div>
      
      </div>
    </div>
  );
}

export default function TechnicianWorkspace() {
  const [queue, setQueue] = useState({
    inProgress: [],
    upNext: [],
    qaReview: [],
    completed: []
  });
  const [summary, setSummary] = useState({
    totalActive: 0,
    inProgressCount: 0,
    upNextCount: 0,
    qaReviewCount: 0,
    completedCount: 0
  });
  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [startingId, setStartingId] = useState(null);

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const fetchQueue = useCallback(async ({ isRefresh = false } = {}) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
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
      const res = await getMyWorkQueue(controller.signal);
      if (reqId !== requestIdRef.current) return;

      const data = res?.data || {};
      const sum = res?.summary || {};

      setQueue({
        inProgress: Array.isArray(data.inProgress) ? data.inProgress : [],
        upNext: Array.isArray(data.upNext) ? data.upNext : [],
        qaReview: Array.isArray(data.qaReview) ? data.qaReview : [],
        completed: Array.isArray(data.completed) ? data.completed : []
      });

      setSummary({
        totalActive: Number(sum.totalActive) || 0,
        inProgressCount: Number(sum.inProgressCount) || 0,
        upNextCount: Number(sum.upNextCount) || 0,
        qaReviewCount: Number(sum.qaReviewCount) || 0,
        completedCount: Number(sum.completedCount) || 0
      });
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      if (reqId !== requestIdRef.current) return;
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to load your assigned work queue.';
      setError(msg);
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
      if (!cancelled) fetchQueue();
    });
    return () => {
      cancelled = true;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchQueue]);

  const handleStartWork = async (wo) => {
    if (!wo?.id || startingId) return;
    setStartingId(wo.id);
    setError('');
    setSuccessMsg('');

    try {
      const res = await startWorkOrder(wo.id);
      setSuccessMsg(
        res?.message ||
          `Work order '${wo.woNumber}' started. Status is now IN_PROGRESS.`
      );
      await fetchQueue({ isRefresh: true });
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Could not start work order.';
      setError(msg);
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight flex items-center gap-2">
            <Wrench className="w-5 h-5 text-sky-400" strokeWidth={1.75} />
            Technician Workspace
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            View assigned maintenance jobs, start work, and track active floor time.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchQueue({ isRefresh: true })}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium bg-surface-card hover:bg-surface-elevated border border-slate-800 text-slate-200 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          Refresh Queue
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">Active Assigned</p>
          <p className="text-2xl font-semibold font-mono text-slate-100 mt-1">
            {summary.totalActive}
          </p>
        </div>
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">In Progress</p>
          <p className="text-2xl font-semibold font-mono text-amber-400 mt-1">
            {summary.inProgressCount}
          </p>
        </div>
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">Up Next</p>
          <p className="text-2xl font-semibold font-mono text-sky-400 mt-1">
            {summary.upNextCount}
          </p>
        </div>
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">In QA Review</p>
          <p className="text-2xl font-semibold font-mono text-emerald-400 mt-1">
            {summary.qaReviewCount}
          </p>
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => fetchQueue({ isRefresh: true })}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.key;
          const count =
            tab.key === 'ACTIVE'
              ? summary.totalActive
              : tab.key === 'QA_REVIEW'
                ? summary.qaReviewCount
                : summary.completedCount;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-2 ${
                isSelected
                  ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-surface-card border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-surface-elevated text-slate-300">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-52 bg-surface-card border border-slate-800 rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : activeTab === 'ACTIVE' ? (
        <div className="space-y-8">
          {/* In Progress Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                In Progress ({queue.inProgress.length})
              </h2>
            </div>
            {queue.inProgress.length === 0 ? (
              <div className="bg-surface-card border border-slate-800 rounded-lg p-6 text-center text-xs text-slate-500">
                No jobs currently in progress. Start an assigned job below to begin tracking time.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {queue.inProgress.map((wo) => (
                  <WorkOrderCard
                    key={wo.id}
                    wo={wo}
                    startingId={startingId}
                    onStartWork={handleStartWork}
                    showStartAction={false}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Up Next (Assigned) Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                Up Next — Assigned ({queue.upNext.length})
              </h2>
            </div>
            {queue.upNext.length === 0 ? (
              <div className="bg-surface-card border border-slate-800 rounded-lg p-6 text-center text-xs text-slate-500">
                No pending assigned jobs in your queue.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {queue.upNext.map((wo) => (
                  <WorkOrderCard
                    key={wo.id}
                    wo={wo}
                    startingId={startingId}
                    onStartWork={handleStartWork}
                    showStartAction={true}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : activeTab === 'QA_REVIEW' ? (
        queue.qaReview.length === 0 ? (
          <div className="bg-surface-card border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-500">
            No work orders currently waiting for QA review.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {queue.qaReview.map((wo) => (
              <WorkOrderCard
                key={wo.id}
                wo={wo}
                startingId={startingId}
                onStartWork={handleStartWork}
                showStartAction={false}
              />
            ))}
          </div>
        )
      ) : queue.completed.length === 0 ? (
        <div className="bg-surface-card border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-500">
          No completed work orders yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {queue.completed.map((wo) => (
            <WorkOrderCard
              key={wo.id}
              wo={wo}
              startingId={startingId}
              onStartWork={handleStartWork}
              showStartAction={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}