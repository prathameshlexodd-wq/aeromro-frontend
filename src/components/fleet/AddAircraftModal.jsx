import { useState, useEffect } from 'react';
import { X, Plane, AlertCircle, Loader2 } from 'lucide-react';
import { onboardAircraft } from '../../api/fleetApi';

const TAIL_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const IATA_REGEX = /^[A-Z]{3}$/;

const INITIAL_FORM = {
  tailNumber: '',
  serialNumber: '',
  model: '',
  manufacturer: '',
  baseAirport: '',
  totalFlightHours: '0',
  totalCycles: '0'
};

function parseNonNegativeNumber(raw, fallback = 0) {
  const trimmed = String(raw ?? '').trim();
  if (trimmed === '') return fallback;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export default function AddAircraftModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validateForm = () => {
    const tail = form.tailNumber.trim().toUpperCase();
    const serial = form.serialNumber.trim().toUpperCase();
    const model = form.model.trim();
    const manufacturer = form.manufacturer.trim();
    const base = form.baseAirport.trim().toUpperCase();
    const hours = parseNonNegativeNumber(form.totalFlightHours, 0);
    const cycles = parseNonNegativeNumber(form.totalCycles, 0);

    if (!tail || !serial || !model || !manufacturer || !base) {
      return 'All mandatory aircraft fields are required.';
    }
    if (tail.length < 3 || tail.length > 15 || !TAIL_REGEX.test(tail)) {
      return 'Tail number must be 3–15 alphanumeric characters or single hyphens (e.g., VT-IND-201).';
    }
    if (!IATA_REGEX.test(base)) {
      return 'Base airport must be a valid 3-letter IATA code (e.g., DEL, BOM, BLR).';
    }
    if (!Number.isFinite(hours) || hours < 0) {
      return 'Initial flight hours must be a non-negative number.';
    }
    if (!Number.isInteger(cycles) || cycles < 0) {
      return 'Initial cycles must be a non-negative whole number.';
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
        tailNumber: form.tailNumber.trim().toUpperCase(),
        serialNumber: form.serialNumber.trim().toUpperCase(),
        model: form.model.trim(),
        manufacturer: form.manufacturer.trim(),
        baseAirport: form.baseAirport.trim().toUpperCase(),
        totalFlightHours: parseNonNegativeNumber(form.totalFlightHours, 0),
        totalCycles: parseNonNegativeNumber(form.totalCycles, 0)
      };

      const res = await onboardAircraft(payload);
      setForm(INITIAL_FORM);
      onSuccess(res?.data ?? res ?? payload);
      onClose();
    } catch (err) {
      const apiMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to onboard aircraft.';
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
      aria-labelledby="onboard-modal-title"
    >
      <div
        className="bg-surface-card border border-slate-800 rounded-lg w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-surface-elevated border border-slate-700 flex items-center justify-center text-sky-400">
              <Plane className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="onboard-modal-title" className="text-sm font-semibold text-slate-100">
                Onboard New Aircraft
              </h2>
              <p className="text-xs text-slate-400">
                Register an airframe into the active fleet registry.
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
            <div>
              <label htmlFor="tailNumber" className="block text-xs font-medium text-slate-300 mb-1.5">
                Tail Number <span className="text-rose-400">*</span>
              </label>
              <input
                id="tailNumber"
                type="text"
                value={form.tailNumber}
                onChange={(e) => handleChange('tailNumber', e.target.value.toUpperCase())}
                placeholder="VT-IND-201"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="serialNumber" className="block text-xs font-medium text-slate-300 mb-1.5">
                Serial Number <span className="text-rose-400">*</span>
              </label>
              <input
                id="serialNumber"
                type="text"
                value={form.serialNumber}
                onChange={(e) => handleChange('serialNumber', e.target.value.toUpperCase())}
                placeholder="MSN-90421"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="model" className="block text-xs font-medium text-slate-300 mb-1.5">
                Aircraft Model <span className="text-rose-400">*</span>
              </label>
              <input
                id="model"
                type="text"
                value={form.model}
                onChange={(e) => handleChange('model', e.target.value)}
                placeholder="A320neo"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="manufacturer" className="block text-xs font-medium text-slate-300 mb-1.5">
                Manufacturer <span className="text-rose-400">*</span>
              </label>
              <input
                id="manufacturer"
                type="text"
                value={form.manufacturer}
                onChange={(e) => handleChange('manufacturer', e.target.value)}
                placeholder="Airbus"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="baseAirport" className="block text-xs font-medium text-slate-300 mb-1.5">
                Base Airport (IATA) <span className="text-rose-400">*</span>
              </label>
              <input
                id="baseAirport"
                type="text"
                maxLength={3}
                value={form.baseAirport}
                onChange={(e) => handleChange('baseAirport', e.target.value.toUpperCase())}
                placeholder="DEL"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono uppercase text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="totalFlightHours" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Init. Hours
                </label>
                <input
                  id="totalFlightHours"
                  type="number"
                  min="0"
                  step="0.1"
                  value={form.totalFlightHours}
                  onChange={(e) => handleChange('totalFlightHours', e.target.value)}
                  disabled={submitting}
                  className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="totalCycles" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Init. Cycles
                </label>
                <input
                  id="totalCycles"
                  type="number"
                  min="0"
                  step="1"
                  value={form.totalCycles}
                  onChange={(e) => handleChange('totalCycles', e.target.value)}
                  disabled={submitting}
                  className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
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
                  <span>Onboarding...</span>
                </>
              ) : (
                <span>Register Aircraft</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}