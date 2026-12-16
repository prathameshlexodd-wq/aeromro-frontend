import { useState, useEffect } from 'react';
import { X, AlertTriangle, RotateCcw } from 'lucide-react';
import { rejectWorkOrderQa } from '../../api/workOrderApi';

export default function QaRejectModal({ workOrder, onClose, onSuccess }) {
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const tasks = Array.isArray(workOrder?.tasks)
    ? [...workOrder.tasks].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    : [];

  const validTaskIds = [
    ...new Set(
      tasks
        .map((t) => (typeof t?.id === 'string' ? t.id.trim() : ''))
        .filter(Boolean)
    )
  ];

  useEffect(() => {
    if (!workOrder) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [workOrder, submitting, onClose]);

  if (!workOrder) return null;

  const toggleTaskSelection = (taskId) => {
    const cleanId = typeof taskId === 'string' ? taskId.trim() : '';
    if (!cleanId) return;

    setSelectedTaskIds((prev) =>
      prev.includes(cleanId)
        ? prev.filter((id) => id !== cleanId)
        : [...prev, cleanId]
    );
  };

  const allSelected =
    validTaskIds.length > 0 && selectedTaskIds.length === validTaskIds.length;

  const handleSelectAll = () => {
    if (allSelected) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(validTaskIds);
    }
  };

  const trimmedNotes = rejectionNotes.trim();
  const isValid =
    trimmedNotes.length >= 5 &&
    trimmedNotes.length <= 1000 &&
    selectedTaskIds.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValid || submitting) return;

    setSubmitting(true);
    setError('');

    try {
      const res = await rejectWorkOrderQa(workOrder.id, {
        rejectionNotes: trimmedNotes,
        taskIdsToReopen: selectedTaskIds
      });
      await onSuccess(res);
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to reject work order.';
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
        aria-labelledby="qa-reject-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-surface-card border border-slate-800 rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="qa-reject-modal-title"
                className="text-sm font-semibold text-slate-100"
              >
                Reject & Return to Technician
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                {workOrder.woNumber} • {workOrder.aircraftTail}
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-200">
                Select Tasks to Reopen <span className="text-rose-400">*</span>
              </label>
              {validTaskIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  {allSelected ? 'Clear all' : 'Select all'}
                </button>
              )}
            </div>

            {validTaskIds.length === 0 ? (
              <p className="text-xs text-rose-400">
                No valid tasks found on this work order.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-md bg-surface-elevated/40">
                {tasks.map((task) => {
                  const cleanId =
                    typeof task?.id === 'string' ? task.id.trim() : '';
                  if (!cleanId) return null;
                  const checked = selectedTaskIds.includes(cleanId);

                  return (
                    <label
                      key={cleanId}
                      className="flex items-start gap-2.5 px-3 py-2.5 text-xs cursor-pointer hover:bg-surface-elevated/60"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTaskSelection(cleanId)}
                        className="mt-0.5 rounded border-slate-600 bg-surface-card text-rose-500 focus:ring-rose-500"
                      />
                      <span className="text-slate-200 leading-snug">
                        <span className="font-mono text-slate-500 mr-1.5">
                          #{task.sequence}
                        </span>
                        {task.taskDescription}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="qa-rejection-notes"
                className="text-xs font-medium text-slate-200"
              >
                Rework Comments <span className="text-rose-400">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {trimmedNotes.length}/1000 (min 5)
              </span>
            </div>
            <textarea
              id="qa-rejection-notes"
              rows={3}
              maxLength={1000}
              value={rejectionNotes}
              onChange={(e) => setRejectionNotes(e.target.value)}
              placeholder="Explain what failed QA inspection and what needs rework..."
              className="w-full px-3 py-2 rounded-md bg-surface-elevated border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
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
              disabled={!isValid || submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              {submitting ? 'Returning...' : 'Reject & Return'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}