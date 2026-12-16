import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Plus,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { getMaintenanceSchedule } from '../api/fleetApi';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';
import ScheduleCheckModal from '../components/fleet/ScheduleCheckModal';

const TABS = [
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'ALL', label: 'All' }
];

const CHECK_TYPE_FILTERS = [
  { value: 'ALL', label: 'All types' },
  { value: 'LINE_CHECK', label: 'Line Check' },
  { value: 'A_CHECK', label: 'A-Check' },
  { value: 'B_CHECK', label: 'B-Check' },
  { value: 'C_CHECK', label: 'C-Check' },
  { value: 'D_CHECK', label: 'D-Check' },
  { value: 'ENGINE_INSPECTION', label: 'Engine Inspection' },
  { value: 'COMPONENT_REPLACEMENT', label: 'Component Replacement' }
];

const CHECK_TYPE_LABELS = {
  LINE: 'Line Check',
  LINE_CHECK: 'Line Check',
  A_CHECK: 'A-Check',
  B_CHECK: 'B-Check',
  C_CHECK: 'C-Check',
  D_CHECK: 'D-Check',
  ENGINE_INSPECTION: 'Engine Inspection',
  COMPONENT_REPLACEMENT: 'Component Replacement'
};

const CHECK_TYPE_COLORS = {
  A_CHECK: 'text-sky-400',
  B_CHECK: 'text-violet-400',
  C_CHECK: 'text-amber-400',
  D_CHECK: 'text-rose-400',
  ENGINE_INSPECTION: 'text-rose-400',
  COMPONENT_REPLACEMENT: 'text-amber-300',
  LINE_CHECK: 'text-slate-300',
  LINE: 'text-slate-300'
};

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

function renderDueOrCompleted(item) {
  if (item.status === 'COMPLETED') {
    return (
      <span className="text-emerald-400 font-mono text-xs">
        Done {formatDate(item.completedAt)}
      </span>
    );
  }
  if (item.status === 'IN_PROGRESS') {
    return <span className="text-sky-400 font-medium text-xs">In progress</span>;
  }
  if (typeof item.daysRemaining === 'number') {
    if (item.daysRemaining < 0) {
      return (
        <span className="text-rose-400 font-mono text-xs font-medium">
          {Math.abs(item.daysRemaining)}d overdue
        </span>
      );
    }
    if (item.daysRemaining <= 7) {
      return (
        <span className="text-amber-400 font-mono text-xs font-medium">
          {item.daysRemaining}d left
        </span>
      );
    }
    return (
      <span className="text-slate-300 font-mono text-xs">
        {item.daysRemaining}d
      </span>
    );
  }
  if (typeof item.remainingHours === 'number') {
    if (item.remainingHours <= 0) {
      return (
        <span className="text-rose-400 font-mono text-xs font-medium">
          {Math.abs(item.remainingHours)} FH overdue
        </span>
      );
    }
    return (
      <span className="text-slate-300 font-mono text-xs">
        {item.remainingHours} FH left
      </span>
    );
  }
  return <span className="text-slate-500 text-xs">—</span>;
}

export default function MaintenanceSchedule() {
  const { user } = useAuth();
  const userRole = String(user?.role || '').trim().toUpperCase();
  const canSchedule = ['ADMIN', 'MANAGER', 'TECHNICIAN'].includes(userRole);

  const [checks, setChecks] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    activeCount: 0,
    completedCount: 0,
    inProgressCount: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalFilteredRecords: 0,
    totalPages: 1
  });

  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [checkTypeFilter, setCheckTypeFilter] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const fetchSchedule = useCallback(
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
        const res = await getMaintenanceSchedule(
          {
            tab: activeTab,
            checkType: checkTypeFilter,
            search: appliedSearch,
            page,
            limit: PAGE_LIMIT
          },
          controller.signal
        );
        if (reqId !== requestIdRef.current) return;

        const list = Array.isArray(res?.data) ? res.data : [];
        const sum = res?.summary || {};
        const pag = res?.pagination || {};

        setChecks(list);
        setSummary({
          total: Number(sum.total) || 0,
          activeCount: Number(sum.activeCount) || 0,
          completedCount: Number(sum.completedCount) || 0,
          inProgressCount: Number(sum.inProgressCount) || 0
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
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          'Failed to load maintenance schedule.';
        setError(msg);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [activeTab, checkTypeFilter, appliedSearch, page]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchSchedule();
    });
    return () => {
      cancelled = true;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchSchedule]);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setPage(1);
  };

  const handleTypeChange = (nextType) => {
    if (nextType === checkTypeFilter) return;
    setCheckTypeFilter(nextType);
    setPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (q === appliedSearch && page === 1) {
      fetchSchedule({ isRefresh: true });
      return;
    }
    setAppliedSearch(q);
    setPage(1);
  };

  const handleScheduleSuccess = async (res) => {
    setShowScheduleModal(false);
    setSuccessMsg(res?.message || 'Maintenance check scheduled successfully.');
    await fetchSchedule({ isRefresh: true });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-sky-400" strokeWidth={1.75} />
            Maintenance Schedule
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            {summary.total} checks • sorted by urgency
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-1.5 rounded-md bg-surface-card border border-slate-800 text-xs font-mono text-sky-400">
            {summary.inProgressCount} <span className="text-slate-400">in progress</span>
          </div>
          <div className="px-3 py-1.5 rounded-md bg-surface-card border border-slate-800 text-xs font-mono text-slate-200">
            {summary.activeCount} <span className="text-slate-400">active</span>
          </div>

          <button
            type="button"
            onClick={() => fetchSchedule({ isRefresh: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-surface-card hover:bg-surface-elevated border border-slate-800 text-slate-200 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            Refresh
          </button>

          {canSchedule && (
            <button
              type="button"
              onClick={() => {
                setSuccessMsg('');
                setShowScheduleModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
              Schedule Check
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-surface-card border border-slate-800 rounded-md p-1 gap-1">
            {TABS.map((t) => {
              const isSelected = activeTab === t.key;
              const count =
                t.key === 'ACTIVE'
                  ? summary.activeCount
                  : t.key === 'COMPLETED'
                    ? summary.completedCount
                    : summary.total;

              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleTabChange(t.key)}
                  className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="font-mono text-[11px] opacity-80">{count}</span>
                </button>
              );
            })}
          </div>

          <select
            value={checkTypeFilter}
            onChange={(e) => handleTypeChange(e.target.value)}
            aria-label="Filter by check type"
            className="px-3 py-1.5 rounded-md bg-surface-card border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {CHECK_TYPE_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search aircraft, check type..."
              className="w-60 pl-8 pr-3 py-1.5 rounded-md bg-surface-card border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-surface-card hover:bg-surface-elevated border border-slate-800 text-slate-200 cursor-pointer"
          >
            Search
          </button>
        </form>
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
            onClick={() => fetchSchedule({ isRefresh: true })}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Schedule Table */}
      <div className="bg-surface-card border border-slate-800 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-12 bg-surface-elevated/60 rounded animate-pulse"
              />
            ))}
          </div>
        ) : checks.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-300">
              No maintenance checks found
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Schedule a new check or adjust your active filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4 font-medium">Aircraft</th>
                  <th className="py-3 px-4 font-medium">Base</th>
                  <th className="py-3 px-4 font-medium">Check Type</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Due / Completed</th>
                  <th className="py-3 px-4 font-medium">Work Order</th>
                  <th className="py-3 px-4 font-medium">Est. Downtime</th>
                  <th className="py-3 px-4 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {checks.map((item) => {
                  const typeLabel =
                    CHECK_TYPE_LABELS[item.checkType] || item.checkType;
                  const typeColor =
                    CHECK_TYPE_COLORS[item.checkType] || 'text-slate-200';
                  const tail = item.aircraft?.tailNumber;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface-elevated/40 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        {tail ? (
                          <Link
                            to={`/aircraft/${encodeURIComponent(tail)}`}
                            className="font-mono text-xs font-semibold text-slate-100 hover:text-sky-400 block"
                          >
                            {tail}
                          </Link>
                        ) : (
                          <span className="font-mono text-xs text-slate-400">—</span>
                        )}
                        <span className="text-[11px] text-slate-500 block">
                          {item.aircraft?.model || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                        {item.aircraft?.baseAirport || '—'}
                      </td>

                      <td
                        className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${typeColor}`}
                      >
                        {typeLabel}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {renderDueOrCompleted(item)}
                      </td>

                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {item.workOrderId ? (
                          <Link
                            to={`/work-orders/${encodeURIComponent(item.workOrderId)}`}
                            className="text-sky-400 hover:underline"
                          >
                            {item.workOrderNumber || 'View WO'}
                          </Link>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                        {item.estimatedDowntimeHours != null
                          ? `${item.estimatedDowntimeHours}h`
                          : '—'}
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-400 max-w-xs truncate">
                        {item.notes || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono">
          Showing {checks.length} of {pagination.totalFilteredRecords} checks
        </span>

        {pagination.totalPages > 1 && (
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
            <span className="font-mono text-slate-400">
              {pagination.page} / {pagination.totalPages}
            </span>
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
        )}
      </div>

      <ScheduleCheckModal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        onSuccess={handleScheduleSuccess}
      />
    </div>
  );
}