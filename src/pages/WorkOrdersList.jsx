import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  UserPlus
} from 'lucide-react';
import { getWorkOrders } from '../api/workOrderApi';
import StatusBadge from '../components/common/StatusBadge';
import CreateWorkOrderModal from '../components/workOrders/CreateWorkOrderModal';
import AssignModal from '../components/workOrders/AssignModal';

const STATUS_FILTERS = ['ALL', 'ASSIGNED', 'IN_PROGRESS', 'QA_REVIEW', 'COMPLETED'];
const PRIORITY_FILTERS = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const ASSIGNABLE_STATUSES = new Set(['ASSIGNED', 'IN_PROGRESS']);
const PAGE_LIMIT = 10;

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export default function WorkOrdersList() {
  const [workOrders, setWorkOrders] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalRecords: 0,
    totalPages: 1
  });

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null);

  const controllerRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchWorkOrders = useCallback(async () => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const currentId = ++requestIdRef.current;

    try {
      const res = await getWorkOrders(
        {
          page,
          limit: PAGE_LIMIT,
          status: statusFilter,
          priority: priorityFilter,
          search: appliedSearch
        },
        controller.signal
      );

      if (controller.signal.aborted || currentId !== requestIdRef.current) return;

      setWorkOrders(Array.isArray(res?.data) ? res.data : []);
      const p = res?.pagination || {};
      const totalRecords = Number.isInteger(p.totalRecords) && p.totalRecords >= 0 ? p.totalRecords : 0;
      const totalPages = Number.isInteger(p.totalPages) && p.totalPages >= 1 ? p.totalPages : 1;
      const syncedPage = Number.isInteger(p.page) && p.page >= 1 ? Math.min(p.page, totalPages) : 1;

      setPagination({ page: syncedPage, limit: PAGE_LIMIT, totalRecords, totalPages });
      if (syncedPage !== page) setPage(syncedPage);
    } catch (err) {
      if (
        err.name === 'CanceledError' ||
        err.code === 'ERR_CANCELED' ||
        controller.signal.aborted ||
        currentId !== requestIdRef.current
      ) {
        return;
      }
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to load work orders.';
      setErrorMessage(msg);
    } finally {
      if (!controller.signal.aborted && currentId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [page, statusFilter, priorityFilter, appliedSearch]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchWorkOrders();
    });
    return () => {
      cancelled = true;
      if (controllerRef.current) controllerRef.current.abort();
    };
  }, [fetchWorkOrders]);

  const handleStatusChange = (nextStatus) => {
    if (nextStatus === statusFilter) return;
    setLoading(true);
    setErrorMessage('');
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handlePriorityChange = (nextPriority) => {
    if (nextPriority === priorityFilter) return;
    setLoading(true);
    setErrorMessage('');
    setPriorityFilter(nextPriority);
    setPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const nextSearch = searchInput.trim();
    setErrorMessage('');
    if (nextSearch === appliedSearch && page === 1) {
      setRefreshing(true);
      fetchWorkOrders();
      return;
    }
    setLoading(true);
    setPage(1);
    setAppliedSearch(nextSearch);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    setErrorMessage('');
    fetchWorkOrders();
  };

  const handlePageChange = (nextPage) => {
    if (nextPage === page) return;
    setLoading(true);
    setErrorMessage('');
    setPage(nextPage);
  };

  const handleCreateSuccess = (created) => {
    const woNum = created?.woNumber || 'Work order';
    setSuccessMessage(`${woNum} created successfully.`);
    setRefreshing(true);
    setErrorMessage('');
    if (page !== 1 || statusFilter !== 'ALL' || priorityFilter !== 'ALL' || appliedSearch) {
      setStatusFilter('ALL');
      setPriorityFilter('ALL');
      setSearchInput('');
      setAppliedSearch('');
      setPage(1);
    } else {
      fetchWorkOrders();
    }
  };

  const handleAssignSuccess = (updated, mode) => {
    const woNum = updated?.woNumber || 'Work order';
    const techName = updated?.assignedToName || 'technician';
    setSuccessMessage(
      mode === 'auto'
        ? `${woNum} auto-assigned to least-loaded technician '${techName}'.`
        : `${woNum} assigned to '${techName}'.`
    );
    setRefreshing(true);
    setErrorMessage('');
    fetchWorkOrders();
  };

  const isBusy = loading || refreshing;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight">
            Work Orders Management
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Track maintenance jobs, priorities, technician allocation, and checklist progress.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-surface-card hover:bg-surface-elevated border border-slate-800 rounded-md transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSuccessMessage('');
              setIsCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Create Work Order</span>
          </button>
        </div>
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-4 py-3 text-sm text-emerald-400"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            className="text-xs text-emerald-300 hover:text-emerald-200 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-sm text-rose-400"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isBusy}
            className="px-2.5 py-1 text-xs font-medium rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-surface-card border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((st) => {
              const isActive = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-sky-600 text-white'
                      : 'bg-surface-elevated text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {st.replaceAll('_', ' ')}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => handlePriorityChange(e.target.value)}
              className="bg-surface-canvas border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              {PRIORITY_FILTERS.map((p) => (
                <option key={p} value={p}>
                  {p === 'ALL' ? 'All Priorities' : p}
                </option>
              ))}
            </select>

            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search WO# or title..."
                className="bg-surface-canvas border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 w-44"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md cursor-pointer disabled:opacity-60"
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Work Orders</h2>
          <span className="font-mono text-xs text-slate-500">({pagination.totalRecords})</span>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 rounded-md bg-surface-elevated animate-pulse" />
            ))}
          </div>
        ) : workOrders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-300">No work orders found</p>
            <p className="text-xs text-slate-500 mt-1">
              Create a new work order or adjust your active filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4 font-medium">WO #</th>
                  <th className="py-3 px-4 font-medium">Aircraft</th>
                  <th className="py-3 px-4 font-medium">Title</th>
                  <th className="py-3 px-4 font-medium">Priority</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Assigned To</th>
                  <th className="py-3 px-4 font-medium">Created</th>
                  <th className="py-3 px-4 font-medium text-right">Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {workOrders.map((wo) => {
                  const canAssign = ASSIGNABLE_STATUSES.has(String(wo.status).toUpperCase());
                  return (
                    <tr key={wo.id} className="hover:bg-surface-elevated/40 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <Link
                          to={`/work-orders/${encodeURIComponent(wo.id)}`}
                          className="text-sky-400 hover:text-sky-300 hover:underline"
                        >
                          {wo.woNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {wo.aircraftTail ? (
                          <Link
                            to={`/aircraft/${encodeURIComponent(wo.aircraftTail)}`}
                            className="text-slate-200 hover:text-sky-400 hover:underline"
                          >
                            {wo.aircraftTail}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-200 max-w-xs truncate">
                        {wo.title}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={wo.priority} />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={wo.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                        {wo.assignedToName || <span className="text-slate-500">Unassigned</span>}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                        {formatDate(wo.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canAssign ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSuccessMessage('');
                              setAssignTarget(wo);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 rounded-md transition-colors cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>{wo.assignedToName ? 'Reassign' : 'Assign'}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>
              Page <span className="font-mono text-slate-200">{pagination.page}</span> of{' '}
              <span className="font-mono text-slate-200">{pagination.totalPages}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(Math.max(1, pagination.page - 1))}
                disabled={pagination.page <= 1 || isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-elevated border border-slate-800 text-slate-300 hover:text-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(Math.min(pagination.totalPages, pagination.page + 1))}
                disabled={pagination.page >= pagination.totalPages || isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-elevated border border-slate-800 text-slate-300 hover:text-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}
      </div>

      <CreateWorkOrderModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      <AssignModal
        isOpen={Boolean(assignTarget)}
        workOrder={assignTarget}
        onClose={() => setAssignTarget(null)}
        onSuccess={handleAssignSuccess}
      />
    </div>
  );
}