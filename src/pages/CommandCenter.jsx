import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { getCommandCenter } from '../api/commandCenterApi';

function formatHours(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return '0.0';
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function getCardBorderClass(card) {
  if (card.status === 'GROUNDED') return 'border-rose-500/60 hover:border-rose-400';
  if (card.status === 'IN_MAINTENANCE') return 'border-amber-500/60 hover:border-amber-400';
  return 'border-slate-800 hover:border-sky-500/50';
}

function getBadgeStyle(badge) {
  if (badge === 'MX') return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  if (badge === 'GND') return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
}

function getAlertBadgeStyle(alertType) {
  if (alertType === 'OVERDUE') return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
}

function getHealthBarColor(score) {
  const num = Number(score);
  if (!Number.isFinite(num) || num < 50) return 'bg-rose-500';
  if (num >= 80) return 'bg-emerald-500';
  return 'bg-amber-500';
}

export default function CommandCenter() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const controllerRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchCommandCenter = useCallback(async ({ isRefresh = false } = {}) => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const reqId = ++requestIdRef.current;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage('');

    try {
      const res = await getCommandCenter(controller.signal);
      if (controller.signal.aborted || reqId !== requestIdRef.current) return;
      setData(res?.data || null);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      if (reqId !== requestIdRef.current) return;
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Failed to load Command Center telemetry.';
      setErrorMessage(msg);
    } finally {
      if (!controller.signal.aborted && reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        fetchCommandCenter();
      }
    });
    return () => {
      cancelled = true;
      if (controllerRef.current) controllerRef.current.abort();
    };
  }, [fetchCommandCenter]);

  const kpis = data?.kpis || {};
  const fleetStatus = Array.isArray(data?.fleetStatus) ? data.fleetStatus : [];
  const serviceStatus = data?.serviceStatus || {};
  const warnings = data?.warnings || {};
  const isDegraded =
    serviceStatus.fleetService === 'DEGRADED' ||
    serviceStatus.fleetService === 'OFFLINE' ||
    serviceStatus.workOrderService === 'DEGRADED' ||
    serviceStatus.workOrderService === 'OFFLINE';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-100 tracking-tight">Command Center</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live fleet availability, health, and maintenance status — click any aircraft for 360° profile
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchCommandCenter({ isRefresh: true })}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-surface-card hover:bg-surface-elevated border border-slate-800 rounded-md transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-300"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchCommandCenter({ isRefresh: true })}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Degraded / Truncated Notice */}
      {!errorMessage && (isDegraded || warnings.fleetTruncated || warnings.maintenanceTruncated) && (
        <div className="flex items-center gap-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 px-4 py-2.5 text-xs text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>
            {isDegraded
              ? 'Partial telemetry mode — one or more downstream services are degraded or offline. Unavailable metrics show as —.'
              : 'Fleet or maintenance list exceeded the display page cap; showing highest-priority aircraft.'}
          </span>
        </div>
      )}

      {/* Top 4 KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-surface-card border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* 1. Fleet Availability */}
          <div className="bg-surface-card border border-slate-800 rounded-lg p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Fleet Availability
            </p>
            <p className="text-3xl font-semibold font-mono text-slate-100 mt-2 leading-none">
              {kpis.fleetAvailabilityPct !== null && kpis.fleetAvailabilityPct !== undefined
                ? `${kpis.fleetAvailabilityPct}%`
                : '—'}
            </p>
            <p className="text-xs text-slate-400 mt-3 flex flex-wrap items-center gap-1.5">
              {kpis.activeAircraft !== null && kpis.totalAircraft !== null ? (
                <>
                  <span>
                    {kpis.activeAircraft} of {kpis.totalAircraft} operational
                  </span>
                  {Number(kpis.aircraftInMaintenance) > 0 && (
                    <span className="text-amber-400 font-medium">
                      • {kpis.aircraftInMaintenance} in MX
                    </span>
                  )}
                </>
              ) : (
                <span>Fleet data unavailable</span>
              )}
            </p>
          </div>

          {/* 2. Aircraft Grounded */}
          <div className="bg-surface-card border border-slate-800 rounded-lg p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Aircraft Grounded
            </p>
            <p
              className={`text-3xl font-semibold font-mono mt-2 leading-none ${
                Number(kpis.groundedAircraft) > 0 ? 'text-rose-400' : 'text-slate-100'
              }`}
            >
              {kpis.groundedAircraft !== null && kpis.groundedAircraft !== undefined
                ? kpis.groundedAircraft
                : '—'}
            </p>
            <p className="text-xs text-slate-400 mt-3">
              {kpis.groundedAircraft === null || kpis.groundedAircraft === undefined
                ? 'Fleet data unavailable'
                : Number(kpis.groundedAircraft) === 0
                  ? 'All operational'
                  : 'Immediate inspection required'}
            </p>
          </div>

          {/* 3. Avg Health Score */}
          <div className="bg-surface-card border border-slate-800 rounded-lg p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Avg Health Score
            </p>
            <p className="text-3xl font-semibold font-mono text-slate-100 mt-2 leading-none">
              {kpis.averageHealthScore !== null && kpis.averageHealthScore !== undefined
                ? kpis.averageHealthScore
                : '—'}
            </p>
            <p className="text-xs text-slate-400 mt-3">
              {kpis.averageHealthScore === null || kpis.averageHealthScore === undefined
                ? 'Health data unavailable'
                : kpis.averageHealthScore >= 85
                  ? 'Fleet healthy'
                  : kpis.averageHealthScore >= 65
                    ? 'Moderate maintenance load'
                    : 'Critical fleet attention'}
            </p>
          </div>

          {/* 4. Compliance Score */}
          <div className="bg-surface-card border border-slate-800 rounded-lg p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Compliance Score
            </p>
            <p className="text-3xl font-semibold font-mono text-slate-100 mt-2 leading-none">
              {kpis.complianceScorePct !== null && kpis.complianceScorePct !== undefined
                ? `${kpis.complianceScorePct}%`
                : '—'}
            </p>
            <p className="text-xs text-slate-400 mt-3 flex flex-wrap items-center gap-1.5">
              {kpis.complianceScorePct === null || kpis.complianceScorePct === undefined ? (
                <span>Maintenance service unavailable</span>
              ) : (
                <>
                  <span>
                    {kpis.overdueCount} overdue • {kpis.dueCount} due
                  </span>
                  {kpis.openWorkOrders !== null && kpis.openWorkOrders !== undefined && (
                    <span className="text-sky-400">• {kpis.openWorkOrders} open WOs</span>
                  )}
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Fleet Status Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
            Fleet Status
          </h2>
          <span className="text-xs font-mono text-slate-400">{fleetStatus.length} aircraft</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-44 rounded-lg bg-surface-card border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : fleetStatus.length === 0 ? (
          <div className="bg-surface-card border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-400">
            No active aircraft found in the fleet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {fleetStatus.map((ac) => {
              const clampedHealth = Math.max(0, Math.min(100, Number(ac.healthScore) || 0));
              const detailPath = `/aircraft/${encodeURIComponent(ac.tailNumber || ac.id)}`;

              return (
                <Link
                  key={ac.id}
                  to={detailPath}
                  className={`group bg-surface-card border rounded-lg p-4 flex flex-col justify-between gap-3.5 transition-all hover:bg-surface-elevated/60 ${getCardBorderClass(
                    ac
                  )}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-mono text-sm font-semibold text-slate-100 group-hover:text-sky-400 transition-colors">
                          {ac.tailNumber}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 truncate max-w-[180px]">
                          {ac.model}
                        </p>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold uppercase ${getBadgeStyle(
                          ac.badge
                        )}`}
                      >
                        {ac.badge}
                      </span>
                    </div>

                    {ac.alertType && (
                      <div className="mt-2">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border font-mono text-[10px] font-medium uppercase ${getAlertBadgeStyle(
                            ac.alertType
                          )}`}
                        >
                          {ac.alertType}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                        <span className="text-slate-500 uppercase tracking-wider">Health</span>
                        <span className="text-slate-200 font-semibold">{clampedHealth}</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${getHealthBarColor(
                            clampedHealth
                          )}`}
                          style={{ width: `${clampedHealth}%` }}
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-2 min-h-[30px]">
                      {ac.statusMessage}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between font-mono text-[11px] text-slate-400">
                    <span>{ac.baseAirport || '—'}</span>
                    <span>{formatHours(ac.totalFlightHours)} hrs</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}