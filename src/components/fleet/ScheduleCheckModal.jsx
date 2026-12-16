import { useState, useEffect } from 'react';
import { X, CalendarPlus } from 'lucide-react';
import { getAircraftList, scheduleMaintenanceCheck } from '../../api/fleetApi';

const CHECK_TYPES = [
  { value: 'LINE_CHECK', label: 'Line Check' },
  { value: 'A_CHECK', label: 'A-Check' },
  { value: 'B_CHECK', label: 'B-Check' },
  { value: 'C_CHECK', label: 'C-Check' },
  { value: 'D_CHECK', label: 'D-Check' },
  { value: 'ENGINE_INSPECTION', label: 'Engine Inspection' },
  { value: 'COMPONENT_REPLACEMENT', label: 'Component Replacement' }
];

export default function ScheduleCheckModal({ isOpen, onClose, onSuccess }) {
  const [aircraftOptions, setAircraftOptions] = useState([]);
  const [tailNumber, setTailNumber] = useState('');
  const [checkType, setCheckType] = useState('A_CHECK');
  const [intervalHours, setIntervalHours] = useState('');
  const [dueAtHours, setDueAtHours] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedDowntimeHours, setEstimatedDowntimeHours] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();

    getAircraftList({ page: 1, limit: 100 }, controller.signal)
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setAircraftOptions(list);
      })
      .catch(() => {
        // Fallback: user can still type tail number if list fetch fails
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanTail = tailNumber.trim().toUpperCase();
    if (!cleanTail) {
      setError('Please select or enter an aircraft tail number.');
      return;
    }

    const payload = {
      tailNumber: cleanTail,
      checkType
    };

    if (intervalHours !== '') {
      const val = Number(intervalHours);
      if (!Number.isFinite(val) || val < 0) {
        setError('Interval hours must be a non-negative number.');
        return;
      }
      payload.intervalHours = val;
    }

    if (dueAtHours !== '') {
      const val = Number(dueAtHours);
      if (!Number.isFinite(val) || val < 0) {
        setError('Due at hours must be a non-negative number.');
        return;
      }
      payload.dueAtHours = val;
    }

    if (dueDate.trim()) {
      payload.dueDate = dueDate.trim();
    }

    if (estimatedDowntimeHours !== '') {
      const val = Number(estimatedDowntimeHours);
      if (!Number.isInteger(val) || val < 0) {
        setError('Estimated downtime must be a non-negative whole number.');
        return;
      }
      payload.estimatedDowntimeHours = val;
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-check-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-surface-card border border-slate-800 rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400">
              <CalendarPlus className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="schedule-check-title"
                className="text-sm font-semibold text-slate-100"
              >
                Schedule Maintenance Check
              </h2>
              <p className="text-[11px] text-slate-400">
                Add a planned inspection or interval threshold for an aircraft.
              </p>
            </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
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

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Check Type <span className="text-rose-400">*</span>
              </label>
              <select
                value={checkType}
                onChange={(e) => setCheckType(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {CHECK_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Interval (FH)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={intervalHours}
                onChange={(e) => setIntervalHours(e.target.value)}
                placeholder="e.g. 500"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Due At (FH)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={dueAtHours}
                onChange={(e) => setDueAtHours(e.target.value)}
                placeholder="e.g. 1200"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Est. Downtime (hrs)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={estimatedDowntimeHours}
                onChange={(e) => setEstimatedDowntimeHours(e.target.value)}
                placeholder="e.g. 20"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Due Date
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Next scheduled A-Check"
              className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-3.5 py-2 rounded-md text-xs font-medium bg-surface-elevated hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
              {submitting ? 'Scheduling...' : 'Schedule Check'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}