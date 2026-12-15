import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Check,
  Plane,
  User,
  Clock,
  ArrowRight,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { getQaReviewQueue, approveWorkOrderQa } from '../api/workOrderApi';
import StatusBadge from '../components/common/StatusBadge';
import QaRejectModal from '../components/qa/QaRejectModal';

const PRIORITY_FILTERS = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const PRIORITY_STYLES = {
  CRITICAL: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  HIGH: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  MEDIUM: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  LOW: 'bg-slate-500/10 text-slate-300 border-slate-600/40'
};
const PAGE_LIMIT = 10;

function formatDateTime(iso) {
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

export default function QaQueue() {
  const [queue, setQueue] = useState([]);
  const [summary, setSummary] = useState({
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    TOTAL: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalFilteredRecords: 0,
    totalPages: 1
  });

  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [tailInput, setTailInput] = useState('');
  const [appliedTail, setAppliedTail] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [approvingId, setApprovingId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const fetchQaQueue = useCallback(
    async ({ isRefresh = false } = {}) => {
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
        const res = await getQaReviewQueue(
          {
            page,
            limit: PAGE_LIMIT,
            priority: priorityFilter,
            aircraftTail: appliedTail
          },
          controller.signal
        );
        if (reqId !== requestIdRef.current) return;

        const list = Array.isArray(res?.data) ? res.data : [];
        const sum = res?.entireQueueSummary || {};
        const pag = res?.pagination || {};

        setQueue(list);
        setSummary({
          CRITICAL: Number(sum.CRITICAL) || 0,
          HIGH: Number(sum.HIGH) || 0,
          MEDIUM: Number(sum.MEDIUM) || 0,
          LOW: Number(sum.LOW) || 0,
          TOTAL: Number(sum.TOTAL) || 0
        });
        setPagination({
          page: Number(pag.page) || page,
          limit: Number(pag.limit) || PAGE_LIMIT,
          totalFilteredRecords: Number(pag.totalFilteredRecords) || 0,
          totalPages: Math.max(1, Number(pag.totalPages) || 1)
        });
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        if (reqId !== requestIdRef.current) return;
        const msg =
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load QA review queue.';
        setError(msg);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, priorityFilter, appliedTail]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchQaQueue();
    });
    return () => {
      cancelled = true;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchQaQueue]);

  const handlePriorityChange = (next) => {
    if (next === priorityFilter) return;
    setPriorityFilter(next);
    setPage(1);
  };

  const handleTailSearch = (e) => {
    e.preventDefault();
    const cleaned = tailInput.trim().toUpperCase();
    if (cleaned === appliedTail && page === 1) {
      fetchQaQueue({ isRefresh: true });
      return;
    }
    setAppliedTail(cleaned);
    setPage(1);
  };

  const handleApprove = async (wo) => {
    if (!wo?.id || approvingId) return;
    setApprovingId(wo.id);
    setError('');
    setSuccessMsg('');

    try {
      const res = await approveWorkOrderQa(wo.id, {});
      const rtsStatus = res?.fleetSync?.aircraftStatus;
      const baseMsg =
        res?.message || `Work order '${wo.woNumber}' approved and marked COMPLETED.`;
      setSuccessMsg(
        rtsStatus
          ? `${baseMsg} Aircraft ${wo.aircraftTail} status: ${rtsStatus}.`
          : baseMsg
      );
      await fetchQaQueue({ isRefresh: true });
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to approve work order.';
      setError(msg);
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectSuccess = async (res) => {
    const msg =
      res?.message ||
      `Work order '${rejectTarget?.woNumber || ''}' returned to technician for rework.`;
    setRejectTarget(null);
    setSuccessMsg(msg);
    await fetchQaQueue({ isRefresh: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sky-400" strokeWidth={1.75} />
            QA Inspection Queue
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Verify completed maintenance checklists, approve return-to-service, or return for rework.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchQaQueue({ isRefresh: true })}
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">Awaiting QA</p>
          <p className="text-2xl font-semibold font-mono text-sky-400 mt-1">
            {summary.TOTAL}
          </p>
        </div>
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">Critical Priority</p>
          <p className="text-2xl font-semibold font-mono text-rose-400 mt-1">
            {summary.CRITICAL}
          </p>
        </div>
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">High Priority</p>
          <p className="text-2xl font-semibold font-mono text-amber-400 mt-1">
            {summary.HIGH}
          </p>
        </div>
        <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
          <p className="text-xs text-slate-400">Medium / Low</p>
          <p className="text-2xl font-semibold font-mono text-slate-200 mt-1">
            {summary.MEDIUM + summary.LOW}
          </p>
        </div>
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRIORITY_FILTERS.map((p) => {
            const active = priorityFilter === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => handlePriorityChange(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-surface-elevated border border-transparent'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleTailSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={tailInput}
              onChange={(e) => setTailInput(e.target.value)}
              placeholder="Filter by tail (e.g. VT-)"
              className="pl-8 pr-3 py-1.5 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
          >
            Filter
          </button>
        </form>
      </div>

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
            onClick={() => fetchQaQueue({ isRefresh: true })}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 bg-surface-card border border-slate-800 rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : queue.length === 0 ? (
        <div className="bg-surface-card border border-slate-800 rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-slate-300">QA Queue is clear</p>
          <p className="text-xs text-slate-500 mt-1">
            No work orders are currently awaiting QA inspection for the selected filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((wo) => {
            const priority = String(wo.priority || 'MEDIUM').toUpperCase();
            const priorityStyle = PRIORITY_STYLES[priority] || PRIORITY_STYLES.MEDIUM;
            const tasksArr = Array.isArray(wo.tasks) ? wo.tasks : [];
            const totalTasks = wo.taskSummary?.totalTasks ?? tasksArr.length;
            const completedTasks =
              wo.taskSummary?.completedTasks ??
              tasksArr.filter((t) => Boolean(t?.isCompleted)).length;
            const rawPct =
              wo.taskSummary?.completionPercentage ??
              (totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0);
            const pct = Number.isFinite(Number(rawPct))
              ? Math.round(Math.min(100, Math.max(0, Number(rawPct))))
              : 0;
            const isApproving = approvingId === wo.id;

            return (
              <div
                key={wo.id}
                className="bg-surface-card border border-slate-800 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/work-orders/${encodeURIComponent(wo.id)}`}
                      className="font-mono text-sm font-semibold text-sky-400 hover:underline"
                    >
                      {wo.woNumber}
                    </Link>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[10px] font-medium ${priorityStyle}`}
                    >
                      {priority}
                    </span>
                    <StatusBadge status={wo.status} />
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                      Checklist {completedTasks}/{totalTasks} ({pct}%)
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-100">
                    {wo.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                      <Plane className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                      {wo.aircraftTail || '—'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                      {wo.assignedToName || 'Unassigned'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                      Submitted {formatDateTime(wo.submittedForQaAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Link
                    to={`/work-orders/${encodeURIComponent(wo.id)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-surface-elevated hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors"
                  >
                    <span>Inspect Checklist</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </Link>

                  <button
                    type="button"
                    disabled={Boolean(approvingId)}
                    onClick={() => setRejectTarget(wo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Reject & Return
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(approvingId)}
                    onClick={() => handleApprove(wo)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    {isApproving ? 'Approving...' : 'Approve & Complete'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
          <span className="font-mono">
            Page {pagination.page} of {pagination.totalPages} ({pagination.totalFilteredRecords} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-surface-card border border-slate-800 text-slate-300 hover:bg-surface-elevated disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-surface-card border border-slate-800 text-slate-300 hover:bg-surface-elevated disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {rejectTarget && (
        <QaRejectModal
          key={rejectTarget.id}
          workOrder={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onSuccess={handleRejectSuccess}
        />
      )}
    </div>
  );
}