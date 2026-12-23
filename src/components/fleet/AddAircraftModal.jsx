import { useState, useEffect } from 'react';
import { X, Plane, AlertCircle, Loader2 } from 'lucide-react';
import { onboardAircraft } from '../../api/fleetApi';

const TAIL_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const IATA_REGEX = /^[A-Z]{3}$/;

const BASE_AIRPORTS = ['BLR', 'BOM', 'DEL', 'HYD', 'MAA', 'CCU', 'COK', 'AMD', 'GOI'];

const INITIAL_FORM = {
  tailNumber: '',
  serialNumber: '',
  model: '',
  manufacturer: '',
  yearManufactured: String(new Date().getFullYear()),
  baseAirport: 'BLR',
  totalFlightHours: '0',
  totalCycles: '0',
  status: 'ACTIVE',
  healthScore: '100',
  icao24: ''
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
    const year = parseNonNegativeNumber(form.yearManufactured, new Date().getFullYear());
    const hours = parseNonNegativeNumber(form.totalFlightHours, 0);
    const cycles = parseNonNegativeNumber(form.totalCycles, 0);
    const health = parseNonNegativeNumber(form.healthScore, 100);

    if (!tail || !serial || !model || !manufacturer || !base) {
      return 'Tail number, serial number, model, manufacturer, and base airport are required.';
    }
    if (tail.length < 3 || tail.length > 15 || !TAIL_REGEX.test(tail)) {
      return 'Tail number must be 3–15 alphanumeric characters or single hyphens (e.g., VT-XYZ).';
    }
    if (!IATA_REGEX.test(base)) {
      return 'Base airport must be a valid 3-letter IATA code (e.g., BLR, DEL, BOM).';
    }
    if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 2) {
      return 'Year manufactured must be a valid year.';
    }
    if (!Number.isFinite(hours) || hours < 0) {
      return 'Total flight hours must be a non-negative number.';
    }
    if (!Number.isInteger(cycles) || cycles < 0) {
      return 'Total cycles must be a non-negative whole number.';
    }
    if (!Number.isInteger(health) || health < 0 || health > 100) {
      return 'Health score must be a whole number between 0 and 100.';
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
        yearManufactured: parseNonNegativeNumber(
          form.yearManufactured,
          new Date().getFullYear()
        ),
        baseAirport: form.baseAirport.trim().toUpperCase(),
        totalFlightHours: parseNonNegativeNumber(form.totalFlightHours, 0),
        totalCycles: parseNonNegativeNumber(form.totalCycles, 0),
        status: form.status,
        healthScore: parseNonNegativeNumber(form.healthScore, 100)
      };

      if (form.icao24.trim()) {
        payload.icao24 = form.icao24.trim().toLowerCase();
      }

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-aircraft-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface-card border border-slate-800 rounded-lg shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-surface-card z-10">
          <div className="flex items-center gap-2">
            <Plane className="w-4 h-4 text-sky-400" strokeWidth={1.75} />
            <h2
              id="add-aircraft-title"
              className="text-sm font-semibold text-slate-100"
            >
              Add Aircraft
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md cursor-pointer disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Tail Number <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.tailNumber}
                onChange={(e) => handleChange('tailNumber', e.target.value)}
                placeholder="VT-XYZ"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Serial Number <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.serialNumber}
                onChange={(e) => handleChange('serialNumber', e.target.value)}
                placeholder="SN-20240001"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Aircraft Model <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => handleChange('model', e.target.value)}
                placeholder="e.g. Airbus A320-200"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Manufacturer <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.manufacturer}
                onChange={(e) => handleChange('manufacturer', e.target.value)}
                placeholder="e.g. Airbus"
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Year Manufactured
              </label>
              <input
                type="number"
                min="1950"
                max={new Date().getFullYear() + 2}
                value={form.yearManufactured}
                onChange={(e) => handleChange('yearManufactured', e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Base Airport
              </label>
              <select
                value={form.baseAirport}
                onChange={(e) => handleChange('baseAirport', e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {BASE_AIRPORTS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Total Flight Hours
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.totalFlightHours}
                onChange={(e) => handleChange('totalFlightHours', e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Total Cycles
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.totalCycles}
                onChange={(e) => handleChange('totalCycles', e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="ACTIVE">Operational</option>
                <option value="IN_MAINTENANCE">In Maintenance</option>
                <option value="GROUNDED">Grounded</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Health Score (0–100)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={form.healthScore}
                onChange={(e) => handleChange('healthScore', e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
              Live Tracking Hex · ICAO24 (Optional)
            </label>
            <input
              type="text"
              value={form.icao24}
              onChange={(e) => handleChange('icao24', e.target.value)}
              placeholder="e.g. 800abc"
              className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={handleClose}
              className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {submitting ? 'Adding...' : 'Add Aircraft'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}