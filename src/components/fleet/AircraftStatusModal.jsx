import { useState, useEffect } from 'react';
import { X, Wrench, Ban, Archive, AlertTriangle, Loader2, CheckCircle2 } from 'lucide-react';
//import { X, Wrench, Ban, Archive, AlertTriangle, Loader2 } from 'lucide-react';
import { updateAircraftStatus } from '../../api/fleetApi';

const ACTION_CONFIG = {
   ACTIVE: {
    title: 'Return Aircraft to Active Service',
    description: 'Aircraft status will change to ACTIVE and flight logging will be enabled (unless critical maintenance is overdue or in progress).',
    confirmLabel: 'Set Active',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    icon: CheckCircle2,
    iconClass: 'text-emerald-400',
    requireReason: false
  },
  IN_MAINTENANCE: {
    title: 'Send Aircraft to Maintenance',
    description: 'Aircraft status will change to IN_MAINTENANCE and flight logging will be blocked.',
    confirmLabel: 'Send to Maintenance',
    buttonClass: 'bg-amber-600 hover:bg-amber-500 text-white',
    icon: Wrench,
    iconClass: 'text-amber-400',
    requireReason: false
  },
  GROUNDED: {
    title: 'Ground Aircraft (AOG)',
    description: 'Please provide a mandatory reason for grounding this aircraft.',
    confirmLabel: 'Confirm Grounding',
    buttonClass: 'bg-rose-600 hover:bg-rose-500 text-white',
    icon: Ban,
    iconClass: 'text-rose-400',
    requireReason: true
  },
  RETIRED: {
    title: 'Retire Aircraft',
    description: 'This action is permanent. A retired aircraft cannot return to active service or maintenance.',
    confirmLabel: 'Confirm Retirement',
    buttonClass: 'bg-slate-600 hover:bg-slate-500 text-white',
    icon: Archive,
    iconClass: 'text-slate-300',
    requireReason: false
  }
};

export default function AircraftStatusModal({
  isOpen,
  aircraft,
  targetStatus,
  onClose,
  onSuccess
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setError('');
      setSubmitting(false);
    }
  }, [isOpen, targetStatus, aircraft?.id]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || !aircraft || !targetStatus) return null;
  const config = ACTION_CONFIG[targetStatus];
  if (!config) return null;

  const Icon = config.icon;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedReason = reason.trim();
    if (config.requireReason && trimmedReason.length < 5) {
      setError('Grounding reason must be at least 5 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await updateAircraftStatus(aircraft.id, {
        status: targetStatus,
        reason: trimmedReason
      });
      onSuccess?.(res?.data || null);
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Failed to update aircraft status.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-md bg-surface-card border border-slate-700 rounded-lg shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Icon className={`w-4 h-4 ${config.iconClass}`} />
            <h2 className="text-sm font-semibold text-slate-100">{config.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-200 disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-300">
            Aircraft:{' '}
            <span className="font-mono font-semibold text-slate-100">
              {aircraft.tailNumber}
            </span>{' '}
            ({aircraft.status}) ➔{' '}
            <span className="font-mono font-semibold text-sky-400">
              {targetStatus}
            </span>
          </p>

          <p className="text-xs text-slate-400">{config.description}</p>

          {targetStatus === 'RETIRED' && (
            <div className="bg-amber-950/40 border border-amber-800/70 rounded-md px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>Warning: Retired aircraft cannot be reactivated later.</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
              Reason {config.requireReason ? <span className="text-rose-400">*</span> : '(Optional)'}
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              disabled={submitting}
              placeholder={
                config.requireReason
                  ? 'e.g. Hydraulic leak detected during pre-flight inspection...'
                  : 'Optional notes for status change...'
              }
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
            <div className="text-right text-[10px] text-slate-500 mt-1">
              {reason.length}/500
            </div>
          </div>

          {error && (
            <div className="bg-rose-950/40 border border-rose-800/70 text-rose-200 rounded-md px-3 py-2 text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-1.5 text-xs font-medium bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md text-slate-300 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md disabled:opacity-50 cursor-pointer ${config.buttonClass}`}
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {config.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}