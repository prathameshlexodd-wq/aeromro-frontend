import { useState, useEffect } from 'react';
import { X, Wrench } from 'lucide-react';
import { getAircraftList, scheduleMaintenanceCheck } from '../../api/fleetApi';

const CHECK_PRESETS = {
  A_CHECK: {
    label: 'A-Check',
    intervalHours: 500,
    cyclesInterval: 250,
    defaultDays: 30,
    defaultDowntime: 24
  },
  B_CHECK: {
    label: 'B-Check',
    intervalHours: 1500,
    cyclesInterval: 750,
    defaultDays: 90,
    defaultDowntime: 72
  },
  C_CHECK: {
    label: 'C-Check',
    intervalHours: 4000,
    cyclesInterval: 2000,
    defaultDays: 365,
    defaultDowntime: 168
  },
  D_CHECK: {
    label: 'D-Check',
    intervalHours: 25000,
    cyclesInterval: 12500,
    defaultDays: 1825,
    defaultDowntime: 720
  },
  LINE_CHECK: {
    label: 'Line Check',
    intervalHours: 48,
    cyclesInterval: null,
    defaultDays: 2,
    defaultDowntime: 4
  },
  ENGINE_INSPECTION: {
    label: 'Engine Inspection',
    intervalHours: 2500,
    cyclesInterval: 1500,
    defaultDays: 180,
    defaultDowntime: 48
  },
  COMPONENT_REPLACEMENT: {
    label: 'Component Replacement',
    intervalHours: 10000,
    cyclesInterval: 5000,
    defaultDays: 365,
    defaultDowntime: 36
  }
};

function formatLocalDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getFutureDateInput(days) {
  return formatLocalDateInput(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

export default function ScheduleCheckModal({ isOpen, onClose, onSuccess }) {
  const [aircraftOptions, setAircraftOptions] = useState([]);
  const [tailNumber, setTailNumber] = useState('');
  const [checkType, setCheckType] = useState('A_CHECK');
  const [dueDate, setDueDate] = useState(() =>
    getFutureDateInput(CHECK_PRESETS.A_CHECK.defaultDays)
  );
  const [estimatedDowntimeHours, setEstimatedDowntimeHours] = useState(
    String(CHECK_PRESETS.A_CHECK.defaultDowntime)
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const todayStr = formatLocalDateInput(new Date());

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();

    getAircraftList({ page: 1, limit: 100 }, controller.signal)
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setAircraftOptions(list.filter((ac) => ac.status !== 'RETIRED'));
      })
      .catch(() => {
        // Non-fatal fallback
      });

    return () => controller.abort();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleCheckTypeChange = (nextType) => {
    setCheckType(nextType);
    const preset = CHECK_PRESETS[nextType] || CHECK_PRESETS.A_CHECK;
    setDueDate(getFutureDateInput(preset.defaultDays));
    setEstimatedDowntimeHours(String(preset.defaultDowntime));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanTail = tailNumber.trim().toUpperCase();
    if (!cleanTail) {
      setError('Please select an aircraft.');
      return;
    }

    const cleanDueDate = dueDate.trim();
    if (!cleanDueDate) {
      setError('Please select a due date.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDueDate) || Number.isNaN(Date.parse(cleanDueDate))) {
      setError('Please enter a valid due date.');
      return;
    }
    if (cleanDueDate < todayStr) {
      setError('Due date cannot be in the past.');
      return;
    }

    const preset = CHECK_PRESETS[checkType] || CHECK_PRESETS.A_CHECK;
    const selectedAircraft = aircraftOptions.find(
      (ac) => String(ac.tailNumber).toUpperCase() === cleanTail
    );

    const currentHours = Number(selectedAircraft?.totalFlightHours ?? 0);
    const safeHours = Number.isFinite(currentHours) && currentHours >= 0 ? currentHours : 0;
    const nextDueAtHours =
      Math.ceil((safeHours + 1) / preset.intervalHours) * preset.intervalHours;

    const currentCycles = Number(selectedAircraft?.totalCycles ?? 0);
    const safeCycles =
      Number.isInteger(currentCycles) && currentCycles >= 0 ? currentCycles : 0;

    const payload = {
      tailNumber: cleanTail,
      checkType,
      dueDate: cleanDueDate,
      intervalHours: preset.intervalHours,
      dueAtHours: nextDueAtHours
    };

    if (preset.cyclesInterval) {
      payload.dueAtCycles = safeCycles + preset.cyclesInterval;
    }

    if (estimatedDowntimeHours !== '') {
      const downtimeVal = Number(estimatedDowntimeHours);
      if (!Number.isInteger(downtimeVal) || downtimeVal < 0) {
        setError('Estimated downtime must be a non-negative whole number.');
        return;
      }
      payload.estimatedDowntimeHours = downtimeVal;
    }

    if (notes.trim()) {
      payload.notes = notes.trim();
    }

    setSubmitting(true);
    try {
      const res = await scheduleMaintenanceCheck(payload);
      await onSuccess(res);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'Failed to schedule maintenance check.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-check-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-card border border-slate-800 rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-sky-400" strokeWidth={1.75} />
            <h2
              id="schedule-check-title"
              className="text-sm font-semibold text-slate-100"
            >
              Schedule Maintenance Check
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md cursor-pointer disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
              Aircraft <span className="text-rose-400">*</span>
            </label>
            {aircraftOptions.length > 0 ? (
              <select
                value={tailNumber}
                onChange={(e) => setTailNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="">Select aircraft...</option>
                {aircraftOptions.map((ac) => (
                  <option key={ac.id} value={ac.tailNumber}>
                    {ac.tailNumber} — {ac.model} ({ac.baseAirport})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={tailNumber}
                onChange={(e) => setTailNumber(e.target.value)}
                placeholder="e.g. VT-SMK-46"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Check Type <span className="text-rose-400">*</span>
              </label>
              <select
                value={checkType}
                onChange={(e) => handleCheckTypeChange(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {Object.entries(CHECK_PRESETS).map(([key, cfg]) => (
                  <option key={key} value={key}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Due Date <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                min={todayStr}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
              Estimated Downtime (Hours)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={estimatedDowntimeHours}
              onChange={(e) => setEstimatedDowntimeHours(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any specific items, deferred work, or special considerations..."
              className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 cursor-pointer"
            >
              {submitting ? 'Scheduling...' : 'Schedule Check'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}