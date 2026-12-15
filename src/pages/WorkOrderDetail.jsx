import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckSquare,
  Square,
  Send,
  Play,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Plane,
  User,
  Clock,
  ClipboardList
} from 'lucide-react';
import {
  getWorkOrderById,
  startWorkOrder,
  toggleWorkOrderTask,
  sendWorkOrderToQa
} from '../api/workOrderApi';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';

const PRIORITY_STYLES = {
  CRITICAL: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  HIGH: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  MEDIUM: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  LOW: 'bg-slate-500/10 text-slate-300 border-slate-600/40'
};

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function WorkOrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [workOrder, setWorkOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [togglingTaskId, setTogglingTaskId] = useState(null);
  const [starting, setStarting] = useState(false);
  const [submittingQa, setSubmittingQa] = useState(false);

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const userRole = String(user?.role || '').trim().toUpperCase();
  const canExecute = ['TECHNICIAN', 'ADMIN', 'MANAGER'].includes(userRole);

  const fetchDetail = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!id) return;
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestIdRef.current;

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setWorkOrder(null);
      }
      setError('');

      try {
        const res = await getWorkOrderById(id, controller.signal);
        if (reqId !== requestIdRef.current) return;

        const wo = res?.data ?? res;
        if (!wo || typeof wo !== 'object') {
          throw new Error('Work order details could not be parsed.');
        }
        setWorkOrder(wo);
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        if (reqId !== requestIdRef.current) return;
        const msg =
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load work order details.';
        setError(msg);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchDetail();
    });
    return () => {
      cancelled = true;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchDetail]);

  const tasks = Array.isArray(workOrder?.tasks)
    ? [...workOrder.tasks].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    : [];
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => Boolean(t.isCompleted)).length;
  const rawProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
  const progressPct = Number.isFinite(rawProgress)
    ? Math.round(Math.min(100, Math.max(0, rawProgress)))
    : 0;

  const isAssigned = workOrder?.status === 'ASSIGNED';
  const isInProgress = workOrder?.status === 'IN_PROGRESS';
  const canToggleTasks = canExecute && isInProgress && !submittingQa && !starting;
  const canSendToQa =
    canExecute && isInProgress && totalTasks > 0 && progressPct === 100;

  const priority = String(workOrder?.priority || 'MEDIUM').toUpperCase();
  const priorityStyle = PRIORITY_STYLES[priority] || PRIORITY_STYLES.MEDIUM;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    if (userRole === 'TECHNICIAN') {
      navigate('/my-tasks');
    } else if (userRole === 'QA_OFFICER') {
      navigate('/qa-queue');
    } else {
      navigate('/work-orders');
    }
  };

  const handleStartWork = async () => {
    if (!workOrder?.id || !canExecute || !isAssigned || starting || submittingQa) return;
    setStarting(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await startWorkOrder(workOrder.id);
      if (res?.data && typeof res.data === 'object') {
        setWorkOrder(res.data);
      } else {
        await fetchDetail({ isRefresh: true });
      }
      setSuccessMsg(
        res?.message || `Work order '${workOrder.woNumber}' is now IN_PROGRESS.`
      );
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Could not start work order.';
      setError(msg);
    } finally {
      setStarting(false);
    }
  };

  const handleToggleTask = async (task) => {
    if (!task?.id || togglingTaskId || submittingQa || starting) return;
    if (!canExecute || workOrder?.status !== 'IN_PROGRESS') return;

    setTogglingTaskId(task.id);
    setError('');
    setSuccessMsg('');

    try {
      const res = await toggleWorkOrderTask(task.id);
      const toggled = res?.data?.toggledTask || res?.toggledTask;

      if (toggled && typeof toggled === 'object') {
        setWorkOrder((prev) => {
          if (!prev) return prev;
          const nextTasks = Array.isArray(prev.tasks)
            ? prev.tasks.map((t) => (t.id === toggled.id ? { ...t, ...toggled } : t))
            : [];
          return { ...prev, tasks: nextTasks };
        });
      } else {
        await fetchDetail({ isRefresh: true });
      }
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to update checklist task.';
      setError(msg);
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleSendToQa = async () => {
    if (!workOrder?.id || !canSendToQa || starting || togglingTaskId || submittingQa) return;
    setSubmittingQa(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await sendWorkOrderToQa(workOrder.id);
      if (res?.data && typeof res.data === 'object') {
        setWorkOrder((prev) => ({
          ...prev,
          ...res.data,
          tasks: Array.isArray(res.data.tasks) ? res.data.tasks : prev?.tasks || []
        }));
      } else {
        await fetchDetail({ isRefresh: true });
      }
      setSuccessMsg(
        res?.message || `Work order '${workOrder.woNumber}' submitted to QA Review.`
      );
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to submit work order to QA.';
      setError(msg);
    } finally {
      setSubmittingQa(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          Back
        </button>

        <button
          type="button"
          onClick={() => fetchDetail({ isRefresh: true })}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium bg-surface-card hover:bg-surface-elevated border border-slate-800 text-slate-200 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          Refresh
        </button>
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
            onClick={() => fetchDetail({ isRefresh: true })}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 bg-surface-card border border-slate-800 rounded-lg animate-pulse" />
          <div className="h-64 bg-surface-card border border-slate-800 rounded-lg animate-pulse" />
        </div>
      ) : !workOrder ? (
        <div className="bg-surface-card border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-400">
          Work order not found.
        </div>
      ) : (
        <>
          {/* Header Card */}
          <div className="bg-surface-card border border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-sky-400">
                    {workOrder.woNumber}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[10px] font-medium ${priorityStyle}`}
                  >
                    {priority}
                  </span>
                  <StatusBadge status={workOrder.status} />
                  {workOrder.category && (
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-elevated border border-slate-800 text-slate-400">
                      {workOrder.category}
                    </span>
                  )}
                </div>

                <h1 className="text-lg font-semibold text-slate-100">
                  {workOrder.title}
                </h1>
                {workOrder.description && (
                  <p className="text-sm text-slate-400">{workOrder.description}</p>
                )}
              </div>

              {/* Primary Lifecycle Actions */}
              {canExecute && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {isAssigned && (
                    <button
                      type="button"
                      disabled={starting}
                      onClick={handleStartWork}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" strokeWidth={2} />
                      {starting ? 'Starting...' : 'Start Work'}
                    </button>
                  )}

                  {isInProgress && (
                    <button
                      type="button"
                      disabled={!canSendToQa || submittingQa || Boolean(togglingTaskId)}
                      onClick={handleSendToQa}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {submittingQa ? 'Submitting...' : 'Send to QA'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Aircraft Tail
                </span>
                <p className="font-mono text-slate-200 font-medium mt-1">
                  {workOrder.aircraftTail || '—'}
                </p>
              </div>
              <div>
                <span className="text-slate-500 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Assigned Technician
                </span>
                <p className="text-slate-200 font-medium mt-1">
                  {workOrder.assignedToName || 'Unassigned'}
                </p>
              </div>
              <div>
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Started At
                </span>
                <p className="font-mono text-slate-300 mt-1">
                  {formatDateTime(workOrder.startedAt)}
                </p>
              </div>
              <div>
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Submitted / Completed
                </span>
                <p className="font-mono text-slate-300 mt-1">
                  {workOrder.completedAt
                    ? formatDateTime(workOrder.completedAt)
                    : formatDateTime(workOrder.submittedForQaAt)}
                </p>
              </div>
            </div>
          </div>

          {/* QA Rejection Banner (if returned for rework) */}
          {workOrder.rejectionNotes && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-4 flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 text-rose-400 shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-rose-300">
                  Returned by QA ({workOrder.rejectedByName || 'QA Officer'})
                </p>
                <p className="text-rose-200/90">{workOrder.rejectionNotes}</p>
                {workOrder.rejectedAt && (
                  <p className="font-mono text-[11px] text-rose-400/80">
                    Rejected on {formatDateTime(workOrder.rejectedAt)}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Checklist Execution Card */}
          <div className="bg-surface-card border border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-sky-400" strokeWidth={1.75} />
                  Maintenance Task Checklist
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isAssigned
                    ? 'Start this work order first to unlock checklist execution.'
                    : isInProgress
                      ? 'Complete all tasks (100%) to enable Send to QA.'
                      : `Checklist is locked in ${workOrder.status} status.`}
                </p>
              </div>

              <div className="text-right">
                <span className="font-mono text-sm font-semibold text-slate-100">
                  {completedTasks}/{totalTasks} Tasks
                </span>
                <span
                  className={`ml-2 font-mono text-xs px-2 py-0.5 rounded border ${
                    progressPct === 100
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                      : 'bg-sky-500/10 text-sky-400 border-sky-500/25'
                  }`}
                >
                  {progressPct}%
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 bg-surface-elevated rounded-full overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all duration-300 ${
                  progressPct === 100 ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Task List */}
            {tasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
                No checklist tasks found for this work order.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg overflow-hidden">
                {tasks.map((task) => {
                  const isDone = Boolean(task.isCompleted);
                  const isBusy = togglingTaskId === task.id;

                  return (
                    <button
                      key={task.id}
                      type="button"
                      disabled={!canToggleTasks || Boolean(togglingTaskId)}
                      onClick={() => handleToggleTask(task)}
                      className={`w-full text-left px-4 py-3.5 flex items-start justify-between gap-4 transition-colors ${
                        canToggleTasks
                          ? 'hover:bg-surface-elevated/60 cursor-pointer'
                          : 'cursor-default opacity-85'
                      } ${isDone ? 'bg-emerald-500/[0.03]' : 'bg-surface-card'}`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 shrink-0">
                          {isDone ? (
                            <CheckSquare
                              className="w-4 h-4 text-emerald-400"
                              strokeWidth={2}
                            />
                          ) : (
                            <Square
                              className={`w-4 h-4 ${
                                canToggleTasks ? 'text-slate-400' : 'text-slate-600'
                              }`}
                              strokeWidth={1.75}
                            />
                          )}
                        </span>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-500">
                              #{task.sequence}
                            </span>
                            <span
                              className={`text-sm ${
                                isDone
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-100'
                              }`}
                            >
                              {task.taskDescription}
                            </span>
                          </div>
                          {task.notes && (
                            <p className="text-xs text-slate-500 mt-1">{task.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {isBusy ? (
                          <span className="font-mono text-[11px] text-sky-400">
                            Saving...
                          </span>
                        ) : isDone && task.completedAt ? (
                          <span className="font-mono text-[11px] text-emerald-400">
                            {formatDateTime(task.completedAt)}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-500">
                            {isDone ? 'Done' : 'Pending'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}