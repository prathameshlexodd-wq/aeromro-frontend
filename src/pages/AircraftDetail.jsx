import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plane,
  Clock,
  RotateCw,
  Activity,
  MapPin,
  RefreshCw,
  AlertCircle,
  Navigation,
  Wrench,
  ClipboardList,
  Ban,
  Archive,
  CheckCircle2
} from 'lucide-react';
import {
  getAircraftByTail,
  getAircraftRecentFlights,
  getAircraftMaintenanceChecks
} from '../api/fleetApi';
import { getWorkOrders } from '../api/workOrderApi';
import KpiCard from '../components/common/KpiCard';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import AircraftStatusModal from '../components/fleet/AircraftStatusModal';


const TABS = [
  { id: 'flights', label: 'Flight History', icon: Navigation },
  { id: 'maintenance', label: 'Scheduled Maintenance', icon: Wrench },
  { id: 'workOrders', label: 'Active Work Orders', icon: ClipboardList }
];

const ACTIVE_WO_STATUSES = new Set(['ASSIGNED', 'IN_PROGRESS', 'QA_REVIEW']);

function normalizeHealth(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

function formatHours(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return '0.0';
  return num.toFixed(1);
}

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

export default function AircraftDetail() {
  const { tailNumber } = useParams();
  
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/command-center');
    }
  };
  const [aircraft, setAircraft] = useState(null);
  const [flights, setFlights] = useState([]);
  const [checks, setChecks] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('flights');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

    const { user } = useAuth();
  const canManageAircraft = ['ADMIN', 'MANAGER'].includes(
    String(user?.role || '').trim().toUpperCase()
  );
  const [statusAction, setStatusAction] = useState(null);

  const controllerRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchProfile = useCallback(async () => {
    if (!tailNumber) return;

    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const currentId = ++requestIdRef.current;

    try {
      const profileRes = await getAircraftByTail(tailNumber, controller.signal);
      if (controller.signal.aborted || currentId !== requestIdRef.current) return;

      const ac = profileRes?.data || profileRes?.aircraft;
      if (!ac) {
        throw new Error('Aircraft details not found.');
      }

      setAircraft(ac);

      const [flightsRes, checksRes, woRes] = await Promise.all([
        getAircraftRecentFlights(ac.id, controller.signal).catch(() => ({ data: [] })),
        getAircraftMaintenanceChecks(ac.id, controller.signal).catch(() => ({ data: [] })),
        getWorkOrders({ aircraftTail: ac.tailNumber, limit: 50 }, controller.signal).catch(() => ({
          data: []
        }))
      ]);

      if (controller.signal.aborted || currentId !== requestIdRef.current) return;

      setFlights(Array.isArray(flightsRes?.data) ? flightsRes.data : []);
      setChecks(
        Array.isArray(checksRes?.data?.checks)
          ? checksRes.data.checks
          : Array.isArray(checksRes?.data)
            ? checksRes.data
            : []
      );
      const allWos = Array.isArray(woRes?.data) ? woRes.data : [];
      setWorkOrders(allWos.filter((wo) => ACTIVE_WO_STATUSES.has(String(wo.status).toUpperCase())));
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
        'Failed to load aircraft profile.';
      setErrorMessage(msg);
    } finally {
      if (!controller.signal.aborted && currentId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [tailNumber]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        fetchProfile();
      }
    });
    return () => {
      cancelled = true;
      if (controllerRef.current) {
        controllerRef.current.abort();
      }
    };
  }, [fetchProfile]);

  const handleRefresh = () => {
    setRefreshing(true);
    setErrorMessage('');
    fetchProfile();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 rounded-md bg-surface-card animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-surface-card animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-lg bg-surface-card animate-pulse" />
      </div>
    );
  }

  if (errorMessage && !aircraft) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Back</span>
        </button>

        <div
          role="alert"
          className="bg-rose-500/10 border border-rose-500/25 rounded-lg p-5 flex items-center justify-between gap-4 text-sm text-rose-400"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 text-xs font-medium rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const health = normalizeHealth(aircraft?.healthScore);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-sky-400 mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Back</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold text-slate-100 font-mono tracking-tight">
              {aircraft?.tailNumber}
            </h1>
            <StatusBadge status={aircraft?.status} />
          </div>
          <p className="text-sm text-slate-400 mt-0.5">
            {aircraft?.manufacturer} {aircraft?.model} • MSN{' '}
            <span className="font-mono text-slate-300">{aircraft?.serialNumber}</span>
          </p>
        </div>

               <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {canManageAircraft && aircraft?.status !== 'RETIRED' && (
            <>
                          {aircraft?.status !== 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => setStatusAction('ACTIVE')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Return to Active
                </button>
              )}
              {aircraft?.status !== 'IN_MAINTENANCE' && (
                <button
                  type="button"
                  onClick={() => setStatusAction('IN_MAINTENANCE')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Send to Maintenance
                </button>
              )}
              {aircraft?.status !== 'GROUNDED' && (
                <button
                  type="button"
                  onClick={() => setStatusAction('GROUNDED')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Ground Aircraft
                </button>
              )}
              <button
                type="button"
                onClick={() => setStatusAction('RETIRED')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                Retire
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-surface-card hover:bg-surface-elevated border border-slate-800 rounded-md transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {aircraft?.status === 'GROUNDED' && aircraft?.groundedReason && (
        <div className="bg-rose-950/40 border border-rose-800/70 rounded-lg px-4 py-2.5 text-xs text-rose-200 flex items-start gap-2">
          <Ban className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Grounded Reason:</span> {aircraft.groundedReason}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Flight Hours"
          value={`${formatHours(aircraft?.totalFlightHours)} FH`}
          subtitle="Cumulative airframe time"
          icon={Clock}
          accentClass="text-sky-400"
        />
        <KpiCard
          title="Total Cycles"
          value={aircraft?.totalCycles ?? 0}
          subtitle="Takeoff / landing cycles"
          icon={RotateCw}
          accentClass="text-sky-400"
        />
        <KpiCard
          title="Health Score"
          value={`${Math.round(health)}%`}
          subtitle="Airworthiness index"
          icon={Activity}
          accentClass={health >= 80 ? 'text-emerald-400' : health >= 50 ? 'text-amber-400' : 'text-rose-400'}
        />
        <KpiCard
          title="Base Airport"
          value={aircraft?.baseAirport || '—'}
          subtitle="Primary station"
          icon={MapPin}
          accentClass="text-slate-300"
        />
      </div>
            {/* Horizontal Segmented Airworthiness Health Card */}
      {(() => {
        const score = Math.max(0, Math.min(100, Math.round(health)));
        const litSegments = Math.round(score / 10);
        const overdueChecks = checks.filter((c) => c.status === 'OVERDUE').length;
        const dueChecks = checks.filter((c) => c.status === 'DUE').length;
        const criticalWos = workOrders.filter((w) => w.priority === 'CRITICAL').length;
        const isGrounded = aircraft?.status === 'GROUNDED';

        const healthMeta =
          score >= 85
            ? {
                label: 'OPTIMAL',
                pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
                bar: 'bg-gradient-to-r from-emerald-400 to-cyan-400'
              }
            : score >= 60
              ? {
                  label: 'GOOD',
                  pill: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
                  bar: 'bg-gradient-to-r from-emerald-400 to-sky-400'
                }
              : score >= 40
                ? {
                    label: 'WARNING',
                    pill: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
                    bar: 'bg-amber-400'
                  }
                : {
                    label: 'CRITICAL',
                    pill: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
                    bar: 'bg-rose-500'
                  };

        return (
          <div className="bg-surface-card border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-400" strokeWidth={1.75} />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  Airworthiness Health
                </span>
              </div>
              <span
                className={`px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded border ${healthMeta.pill}`}
              >
                {healthMeta.label}
              </span>
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-5">
              <div className="flex items-baseline gap-1.5 shrink-0">
                <span className="font-mono tabular-nums text-4xl font-bold text-slate-100 leading-none">
                  {score}
                </span>
                <span className="font-mono text-sm text-slate-500">/ 100</span>
              </div>

              <div className="flex-1 space-y-1.5">
                <div className="grid grid-cols-10 gap-1.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-3 rounded-sm transition-colors ${
                        i < litSegments ? healthMeta.bar : 'bg-slate-800/90'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>0 Critical</span>
                  <span>60 Warning</span>
                  <span>85 Optimal</span>
                  <span>100</span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="flex items-center justify-between bg-slate-950/50 border border-slate-800/80 rounded-md px-3 py-2">
                <span className="text-slate-400">Overdue Checks</span>
                <div className="flex items-center gap-2 font-mono">
                  <span className={overdueChecks > 0 ? 'text-rose-400 font-semibold' : 'text-slate-300'}>
                    {overdueChecks}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    ({overdueChecks > 0 ? `-${overdueChecks * 20} pts` : '0 pts'})
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between bg-slate-950/50 border border-slate-800/80 rounded-md px-3 py-2">
                <span className="text-slate-400">Due Soon Checks</span>
                <div className="flex items-center gap-2 font-mono">
                  <span className={dueChecks > 0 ? 'text-amber-400 font-semibold' : 'text-slate-300'}>
                    {dueChecks}
                  </span>
                  <span className="text-[10px] text-slate-500">0 pts</span>
                </div>
              </div>

              <div className="flex items-center justify-between bg-slate-950/50 border border-slate-800/80 rounded-md px-3 py-2">
                <span className="text-slate-400">
                  {isGrounded ? 'Grounded (AOG)' : 'Critical Work Orders'}
                </span>
                <div className="flex items-center gap-2 font-mono">
                  {isGrounded ? (
                    <>
                      <span className="text-rose-400 font-semibold">Yes</span>
                      <span className="text-[10px] text-rose-400">(-30 pts)</span>
                    </>
                  ) : (
                    <>
                      <span className={criticalWos > 0 ? 'text-amber-400 font-semibold' : 'text-slate-300'}>
                        {criticalWos}
                      </span>
                      <span className="text-[10px] text-slate-500">0 pts</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="bg-surface-card border border-slate-800 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <Plane className="w-4 h-4 text-sky-400" strokeWidth={1.75} />
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Airframe Specifications
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Manufacturer</span>
            <span className="text-slate-200 font-medium mt-0.5 block">{aircraft?.manufacturer || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Model</span>
            <span className="text-slate-200 font-medium mt-0.5 block">{aircraft?.model || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Engine Type</span>
            <span className="text-slate-200 font-medium mt-0.5 block">{aircraft?.engineType || 'Standard'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Year Built</span>
            <span className="font-mono text-slate-200 mt-0.5 block">{aircraft?.yearManufactured || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Active Maintenance Lock</span>
            <span className="font-mono text-amber-400 mt-0.5 block">
              {aircraft?.activeMaintenanceWoNumber || 'None'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Last Maintenance</span>
            <span className="font-mono text-slate-200 mt-0.5 block">
              {formatDate(aircraft?.lastMaintenanceAt)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-surface-card border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 border-b border-slate-800 flex flex-wrap gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const count =
              tab.id === 'flights'
                ? flights.length
                : tab.id === 'maintenance'
                ? checks.length
                : workOrders.length;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-3 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-sky-500 text-sky-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-surface-elevated text-slate-400">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'flights' && (
          flights.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No flight logs recorded for this aircraft yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4 font-medium">Flight Date</th>
                    <th className="py-3 px-4 font-medium">Flight #</th>
                    <th className="py-3 px-4 font-medium">Route</th>
                    <th className="py-3 px-4 font-medium text-right">Hours</th>
                    <th className="py-3 px-4 font-medium text-right">Cycles</th>
                    <th className="py-3 px-4 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {flights.map((f) => (
                    <tr key={f.id} className="hover:bg-surface-elevated/40">
                      <td className="py-3 px-4 font-mono text-xs text-slate-300">{formatDate(f.flightDate)}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-100">{f.flightNumber || '—'}</td>
                      <td className="py-3 px-4 font-mono text-xs text-sky-400">{f.route}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-200 text-right">
                        {formatHours(f.flightHours)} FH
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300 text-right">
                        {f.cycles ?? 1}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-400">{f.source || 'MANUAL'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'maintenance' && (
          checks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No maintenance checks scheduled for this aircraft.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4 font-medium">Check Type</th>
                    <th className="py-3 px-4 font-medium text-right">Due Hours</th>
                    <th className="py-3 px-4 font-medium">Due Date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Linked WO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {checks.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-elevated/40">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-200">
                        {String(c.checkType || '').replaceAll('_', ' ')}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300 text-right">
                        {c.dueAtHours !== null && c.dueAtHours !== undefined ? `${formatHours(c.dueAtHours)} FH` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-300">
                        {formatDate(c.dueAtDate || c.dueDate)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-sky-400">
                        {c.workOrderNumber || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'workOrders' && (
          workOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No active work orders for this aircraft.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4 font-medium">WO Number</th>
                    <th className="py-3 px-4 font-medium">Title</th>
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Assigned To</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {workOrders.map((wo) => (
                    <tr key={wo.id} className="hover:bg-surface-elevated/40">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-sky-400">
                        {wo.woNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-200">{wo.title}</td>
                      <td className="py-3 px-4">
                        <StatusBadge status={wo.priority} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={wo.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {wo.assignedToName || 'Unassigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
          </div>

           <AircraftStatusModal
        key={`${aircraft?.id || ''}-${statusAction || 'closed'}`}
        isOpen={Boolean(statusAction)}
        aircraft={aircraft}
        targetStatus={statusAction}
        onClose={() => setStatusAction(null)}
        onSuccess={() => {
          setStatusAction(null);
          handleRefresh();
        }}
        />
    </div>
  );
}