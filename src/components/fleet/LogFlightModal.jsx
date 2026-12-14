import { useState, useEffect } from 'react';
import { X, Navigation, AlertCircle, Loader2 } from 'lucide-react';
import { getAircraftList, logFlight } from '../../api/fleetApi';

const ROUTE_REGEX = /^[A-Z]{3}-[A-Z]{3}$/;

function getTodayDateInput() {
  return new Date().toISOString().slice(0, 10);
}

const INITIAL_FORM = {
  aircraftId: '',
  flightNumber: '',
  route: '',
  flightHours: '',
  cycles: '1',
  flightDate: getTodayDateInput()
};

export default function LogFlightModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [aircraftOptions, setAircraftOptions] = useState([]);
  const [loadingAircraft, setLoadingAircraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    const controller = new AbortController();
    Promise.resolve().then(async () => {
      setLoadingAircraft(true);
      try {
        const res = await getAircraftList({ page: 1, limit: 100 }, controller.signal);
        if (controller.signal.aborted) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setAircraftOptions(
          list.filter((ac) => ac.status === 'ACTIVE' || ac.status === 'IN_MAINTENANCE')
        );
      } catch {
        // Non-fatal
      } finally {
        if (!controller.signal.aborted) {
          setLoadingAircraft(false);
        }
      }
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      controller.abort();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validateForm = () => {
    if (!form.aircraftId.trim()) {
      return 'Please select an aircraft.';
    }
    const route = form.route.trim().toUpperCase();
    if (!ROUTE_REGEX.test(route)) {
      return 'Route must follow IATA format AAA-BBB (e.g., DEL-BOM).';
    }
    const [origin, dest] = route.split('-');
    if (origin === dest) {
      return 'Origin and destination airports cannot be the same.';
    }

    const hours = Number(form.flightHours);
    if (!Number.isFinite(hours) || hours < 0.1 || hours > 24) {
      return 'Flight hours must be between 0.1 and 24.0 hours.';
    }

    const cycles = Number(form.cycles === '' ? 1 : form.cycles);
    if (!Number.isInteger(cycles) || cycles < 0) {
      return 'Cycles must be a non-negative whole number.';
    }

    if (!form.flightDate || Number.isNaN(Date.parse(form.flightDate))) {
      return 'Please select a valid flight date.';
    }

    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        aircraftId: form.aircraftId.trim(),
        route: form.route.trim().toUpperCase(),
        flightHours: Number(form.flightHours),
        cycles: Number(form.cycles === '' ? 1 : form.cycles),
        flightDate: new Date(`${form.flightDate}T12:00:00.000Z`).toISOString(),
        ...(form.flightNumber.trim() ? { flightNumber: form.flightNumber.trim().toUpperCase() } : {})
      };

      const res = await logFlight(payload);
      setForm({ ...INITIAL_FORM, flightDate: getTodayDateInput() });
      onSuccess(res?.data ?? res);
      onClose();
    } catch (err) {
      const apiMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to log flight.';
      setErrorMessage(apiMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setErrorMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-flight-title"
    >
      <div
        className="bg-surface-card border border-slate-800 rounded-lg w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-surface-elevated border border-slate-700 flex items-center justify-center text-sky-400">
              <Navigation className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="log-flight-title" className="text-sm font-semibold text-slate-100">
                Log Completed Flight
              </h2>
              <p className="text-xs text-slate-400">
                Record flight hours and evaluate maintenance thresholds.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4" noValidate>
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="aircraftId" className="block text-xs font-medium text-slate-300 mb-1.5">
                Aircraft <span className="text-rose-400">*</span>
              </label>
              <select
                id="aircraftId"
                value={form.aircraftId}
                onChange={(e) => handleChange('aircraftId', e.target.value)}
                disabled={submitting || loadingAircraft}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              >
                <option value="">
                  {loadingAircraft ? 'Loading aircraft...' : 'Select an active aircraft'}
                </option>
                {aircraftOptions.map((ac) => (
                  <option key={ac.id} value={ac.id}>
                    {ac.tailNumber} — {ac.model} ({ac.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="flightNumber" className="block text-xs font-medium text-slate-300 mb-1.5">
                Flight Number
              </label>
              <input
                id="flightNumber"
                type="text"
                value={form.flightNumber}
                onChange={(e) => handleChange('flightNumber', e.target.value.toUpperCase())}
                placeholder="AI-204"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="route" className="block text-xs font-medium text-slate-300 mb-1.5">
                Route (IATA) <span className="text-rose-400">*</span>
              </label>
              <input
                id="route"
                type="text"
                maxLength={7}
                value={form.route}
                onChange={(e) => handleChange('route', e.target.value.toUpperCase())}
                placeholder="DEL-BOM"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono uppercase text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="flightHours" className="block text-xs font-medium text-slate-300 mb-1.5">
                Flight Hours (0.1–24) <span className="text-rose-400">*</span>
              </label>
              <input
                id="flightHours"
                type="number"
                min="0.1"
                max="24"
                step="0.1"
                value={form.flightHours}
                onChange={(e) => handleChange('flightHours', e.target.value)}
                placeholder="2.5"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cycles" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Cycles
                </label>
                <input
                  id="cycles"
                  type="number"
                  min="0"
                  step="1"
                  value={form.cycles}
                  onChange={(e) => handleChange('cycles', e.target.value)}
                  disabled={submitting}
                  className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="flightDate" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Date <span className="text-rose-400">*</span>
                </label>
                <input
                  id="flightDate"
                  type="date"
                  value={form.flightDate}
                  onChange={(e) => handleChange('flightDate', e.target.value)}
                  disabled={submitting}
                  className="w-full bg-surface-canvas border border-slate-800 rounded-md px-2.5 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Logging...</span>
                </>
              ) : (
                <span>Log Flight</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}