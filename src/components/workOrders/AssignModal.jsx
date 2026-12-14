import { useState, useEffect } from 'react';
import { X, UserCheck, Sparkles, AlertCircle, Loader2 } from 'lucide-react';
import {
  getTechnicianWorkloads,
  assignTechnician,
  autoAssignWorkOrder
} from '../../api/workOrderApi';

export default function AssignModal({ isOpen, workOrder, onClose, onSuccess }) {
  const [workloads, setWorkloads] = useState([]);
  const [selectedTechId, setSelectedTechId] = useState('');
  const [loadingTechs, setLoadingTechs] = useState(false);
  const [submittingMode, setSubmittingMode] = useState(null); // 'manual' | 'auto' | null
  const [errorMessage, setErrorMessage] = useState('');

  // Effect 1: Fetch workloads ONLY when modal opens or target workOrder changes
  useEffect(() => {
    if (!isOpen || !workOrder) return undefined;

    const controller = new AbortController();
    Promise.resolve().then(async () => {
      setSelectedTechId(workOrder.assignedToId || '');
      setErrorMessage('');
      setLoadingTechs(true);
      try {
        const res = await getTechnicianWorkloads(controller.signal);
        if (controller.signal.aborted) return;
        setWorkloads(Array.isArray(res?.data) ? res.data : []);
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setErrorMessage(
          err.response?.data?.error ||
            err.message ||
            'Failed to load technician workloads.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingTechs(false);
        }
      }
    });

    return () => controller.abort();
  }, [isOpen, workOrder]);

  // Effect 2: Escape key listener
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingMode) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submittingMode, onClose]);

  if (!isOpen || !workOrder) return null;

  const isBusy = Boolean(submittingMode);

  const handleManualAssign = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedTechId) {
      setErrorMessage('Please select a technician to assign.');
      return;
    }

    setSubmittingMode('manual');
    try {
      const res = await assignTechnician(workOrder.id, selectedTechId);
      onSuccess(res?.data ?? res, 'manual');
      onClose();
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Failed to assign technician.'
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleAutoAssign = async () => {
    setErrorMessage('');
    setSubmittingMode('auto');
    try {
      const res = await autoAssignWorkOrder(workOrder.id);
      onSuccess(res?.data ?? res, 'auto');
      onClose();
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Auto-assign failed.'
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleClose = () => {
    if (isBusy) return;
    setErrorMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-wo-title"
    >
      <div
        className="bg-surface-card border border-slate-800 rounded-lg w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-surface-elevated border border-slate-700 flex items-center justify-center text-sky-400">
              <UserCheck className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="assign-wo-title" className="text-sm font-semibold text-slate-100">
                {workOrder.assignedToName ? 'Reassign Technician' : 'Assign Technician'}
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                {workOrder.woNumber} • {workOrder.aircraftTail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isBusy}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleManualAssign} className="p-5 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <p className="text-xs text-slate-400 mb-3 line-clamp-2">{workOrder.title}</p>

            <label
              htmlFor="assign-tech-select"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Select Technician (Sorted by Workload)
            </label>
            <select
              id="assign-tech-select"
              value={selectedTechId}
              onChange={(e) => setSelectedTechId(e.target.value)}
              disabled={isBusy || loadingTechs}
              className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
            >
              <option value="">
                {loadingTechs ? 'Loading technicians...' : 'Choose a technician'}
              </option>
              {workloads.map((tech, idx) => (
                <option key={tech.technicianId} value={tech.technicianId}>
                  {tech.name} — {tech.totalActiveLoad} active
                  {idx === 0 ? ' (Least Loaded)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleAutoAssign}
              disabled={isBusy || loadingTechs}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              {submittingMode === 'auto' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Auto-Assigning...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Auto-Assign</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={isBusy}
                className="px-3 py-2 text-xs font-medium text-slate-300 bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy || loadingTechs}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md cursor-pointer disabled:opacity-60"
              >
                {submittingMode === 'manual' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Assign Selected</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}