import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Plane,
  CheckCircle2,
  Wrench,
  AlertOctagon,
  Activity,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus
} from 'lucide-react';
import { getFleetMetrics, getAircraftList } from '../api/fleetApi';
import KpiCard from '../components/common/KpiCard';
import StatusBadge from '../components/common/StatusBadge';
import AddAircraftModal from '../components/fleet/AddAircraftModal';
import { Link } from 'react-router-dom';
const STATUS_FILTERS = ['ALL', 'ACTIVE', 'IN_MAINTENANCE', 'GROUNDED', 'RETIRED'];
const PAGE_LIMIT = 10;

function formatFlightHours(val) {
  if (val === null || val === undefined || val === '') return '0.0';
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return '0.0';
  return num.toFixed(1);
}

function normalizeHealthScore(val) {
  if (val === null || val === undefined || val === '') return 0;
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

function getHealthBarColor(score) {
  const num = normalizeHealthScore(score);
  if (num >= 80) return 'bg-emerald-500';
  if (num >= 50) return 'bg-amber-500';
  return 'bg-rose-500';
}

export default function FleetDashboard() {
  const [metrics, setMetrics] = useState({
    totalAircraft: 0,
    activeAircraft: 0,
    aircraftInMaintenance: 0,
    groundedAircraft: 0,
    averageFleetHealth: 0
  });
  const [aircraftList, setAircraftList] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalRecords: 0,
    totalPages: 1
  });

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isStale, setIsStale] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const requestControllerRef = useRef(null);
  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const fetchDashboardData = useCallback(async () => {
    if (requestControllerRef.current) {
      requestControllerRef.current.abort();
    }
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const currentRequestId = ++requestIdRef.current;

    try {
      const [metricsRes, listRes] = await Promise.all([
        getFleetMetrics(controller.signal),
        getAircraftList({ page, limit: PAGE_LIMIT, status: statusFilter }, controller.signal)
      ]);

      if (controller.signal.aborted || currentRequestId !== requestIdRef.current) {
        return;
      }

      const m = metricsRes?.data || {};
      setMetrics({
        totalAircraft: Number.isFinite(Number(m.totalAircraft)) ? Number(m.totalAircraft) : 0,
        activeAircraft: Number.isFinite(Number(m.activeAircraft)) ? Number(m.activeAircraft) : 0,
        aircraftInMaintenance: Number.isFinite(Number(m.aircraftInMaintenance))
          ? Number(m.aircraftInMaintenance)
          : 0,
        groundedAircraft: Number.isFinite(Number(m.groundedAircraft)) ? Number(m.groundedAircraft) : 0,
        averageFleetHealth: normalizeHealthScore(m.averageFleetHealth)
      });

      setAircraftList(Array.isArray(listRes?.data) ? listRes.data : []);

      const p = listRes?.pagination || {};
      const totalRecords =
        Number.isInteger(p.totalRecords) && p.totalRecords >= 0 ? p.totalRecords : 0;
      const totalPages =
        Number.isInteger(p.totalPages) && p.totalPages >= 1 ? p.totalPages : 1;
      const syncedPage =
        Number.isInteger(p.page) && p.page >= 1 ? Math.min(p.page, totalPages) : 1;

      setPagination({
        page: syncedPage,
        limit: Number.isInteger(p.limit) && p.limit >= 1 ? p.limit : PAGE_LIMIT,
        totalRecords,
        totalPages
      });

      if (syncedPage !== page) {
        setPage(syncedPage);
      }

      hasLoadedRef.current = true;
      setIsStale(false);
    } catch (err) {
      if (
        err.name === 'CanceledError' ||
        err.code === 'ERR_CANCELED' ||
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current
      ) {
        return;
      }

      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to load fleet operations data.';
      setErrorMessage(msg);
      if (hasLoadedRef.current) {
        setIsStale(true);
      }
    } finally {
      if (!controller.signal.aborted && currentRequestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [page, statusFilter]);

   useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        fetchDashboardData();
      }
    });
    return () => {
      cancelled = true;
      if (requestControllerRef.current) {
        requestControllerRef.current.abort();
      }
    };
  }, [fetchDashboardData]);
  
  const handleManualRefresh = () => {
    setRefreshing(true);
    setErrorMessage('');
    fetchDashboardData();
  };

  const handleFilterChange = (nextStatus) => {
    if (nextStatus === statusFilter) return;
    setLoading(true);
    setErrorMessage('');
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage === page) return;
    setLoading(true);
    setErrorMessage('');
    setPage(nextPage);
  };

  const handleOnboardSuccess = (created) => {
    const tail = created?.tailNumber || 'Aircraft';
    setSuccessMessage(`Aircraft '${tail}' onboarded successfully.`);
    setRefreshing(true);
    setErrorMessage('');
    if (page !== 1 || statusFilter !== 'ALL') {
      setStatusFilter('ALL');
      setPage(1);
    } else {
      fetchDashboardData();
    }
  };

  const isBusy = loading || refreshing;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight">
            Fleet Operations Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Live aircraft readiness, maintenance locks, and airworthiness health scores.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-surface-card hover:bg-surface-elevated border border-slate-800 rounded-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSuccessMessage('');
              setIsAddModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Onboard Aircraft</span>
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
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-sm text-rose-400"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} />
            <div>
              <span>{errorMessage}</span>
              {isStale && (
                <span className="block text-xs text-rose-300/80 mt-0.5">
                  Displaying last known data — refresh failed and may be out of date.
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isBusy}
            className="px-2.5 py-1 text-xs font-medium rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 self-start sm:self-auto"
          >
            {refreshing ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Total Fleet"
          value={metrics.totalAircraft}
          subtitle="Registered aircraft"
          icon={Plane}
          accentClass="text-sky-400"
        />
        <KpiCard
          title="Active"
          value={metrics.activeAircraft}
          subtitle="Flight ready"
          icon={CheckCircle2}
          accentClass="text-emerald-400"
        />
        <KpiCard
          title="In Maintenance"
          value={metrics.aircraftInMaintenance}
          subtitle="Locked in hangar"
          icon={Wrench}
          accentClass="text-amber-400"
        />
        <KpiCard
          title="Grounded"
          value={metrics.groundedAircraft}
          subtitle="AOG / Restricted"
          icon={AlertOctagon}
          accentClass="text-rose-400"
        />
        <KpiCard
          title="Avg Fleet Health"
          value={`${normalizeHealthScore(metrics.averageFleetHealth).toFixed(1)}%`}
          subtitle="Composite score"
          icon={Activity}
          accentClass="text-sky-400"
        />
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Aircraft Status</h2>
            <span className="font-mono text-xs text-slate-500">
              ({pagination.totalRecords})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((status) => {
              const isActive = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleFilterChange(status)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-sky-600 text-white'
                      : 'bg-surface-elevated text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {status.replaceAll('_', ' ')}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-10 rounded-md bg-surface-elevated animate-pulse"
              />
            ))}
          </div>
        ) : aircraftList.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-300">No aircraft found</p>
            <p className="text-xs text-slate-500 mt-1">
              {statusFilter === 'ALL'
                ? 'Onboard your first aircraft to begin tracking fleet operations.'
                : `No aircraft currently have status ${statusFilter.replaceAll('_', ' ')}.`}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4 font-medium">Tail Number</th>
                  <th className="py-3 px-4 font-medium">Aircraft</th>
                  <th className="py-3 px-4 font-medium">Base</th>
                  <th className="py-3 px-4 font-medium text-right">Flight Hours</th>
                  <th className="py-3 px-4 font-medium text-right">Cycles</th>
                  <th className="py-3 px-4 font-medium">Health</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Active WO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {aircraftList.map((ac) => {
                  const health = normalizeHealthScore(ac.healthScore);
                  const cycles =
                    Number.isInteger(Number(ac.totalCycles)) && Number(ac.totalCycles) >= 0
                      ? Number(ac.totalCycles)
                      : 0;
                  return (
                    <tr
                      key={ac.id}
                      className="hover:bg-surface-elevated/40 transition-colors"
                    >
                    <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <Link
                          to={`/aircraft/${encodeURIComponent(ac.tailNumber)}`}
                          className="text-sky-400 hover:text-sky-300 hover:underline"
                        >
                          {ac.tailNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-slate-200 font-medium">{ac.model}</span>
                        <span className="text-slate-500 text-xs ml-1.5">{ac.manufacturer}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                        {ac.baseAirport}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-200 text-right whitespace-nowrap">
                        {formatFlightHours(ac.totalFlightHours)} FH
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300 text-right whitespace-nowrap">
                        {cycles}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${getHealthBarColor(health)}`}
                              style={{ width: `${health}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-xs text-slate-300">
                            {Math.round(health)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={ac.status} />
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                        {ac.activeMaintenanceWoNumber || '—'}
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

      <AddAircraftModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleOnboardSuccess}
      />
    </div>
  );
}