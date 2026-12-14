import { useState, useEffect } from 'react';
import { X, Wrench, AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { getAircraftList } from '../../api/fleetApi';
import { createWorkOrder } from '../../api/workOrderApi';

const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CATEGORIES = ['INSPECTION', 'PREVENTIVE', 'CORRECTIVE'];

const INITIAL_FORM = {
  aircraftTail: '',
  aircraftId: '',
  title: '',
  priority: 'HIGH',
  category: 'INSPECTION',
  description: ''
};

export default function CreateWorkOrderModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [tasks, setTasks] = useState(['']);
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
        setAircraftOptions(list.filter((ac) => ac.status !== 'RETIRED'));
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

  const handleAircraftSelect = (selectedId) => {
    const match = aircraftOptions.find((ac) => ac.id === selectedId);
    setForm((prev) => ({
      ...prev,
      aircraftId: match ? match.id : '',
      aircraftTail: match ? match.tailNumber : ''
    }));
  };

  const handleTaskChange = (index, value) => {
    setTasks((prev) => prev.map((t, i) => (i === index ? value : t)));
  };

  const handleAddTask = () => {
    setTasks((prev) => [...prev, '']);
  };

  const handleRemoveTask = (index) => {
    setTasks((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!form.aircraftTail.trim()) {
      setErrorMessage('Please select an aircraft.');
      return;
    }
    if (!form.title.trim()) {
      setErrorMessage('Work order title is required.');
      return;
    }

    const cleanedTasks = tasks
      .map((t) => t.trim())
      .filter(Boolean);

    if (cleanedTasks.length === 0) {
      setErrorMessage('Please add at least one checklist task.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        aircraftTail: form.aircraftTail.trim().toUpperCase(),
        ...(form.aircraftId ? { aircraftId: form.aircraftId } : {}),
        title: form.title.trim(),
        priority: form.priority,
        category: form.category,
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        tasks: cleanedTasks
      };

      const res = await createWorkOrder(payload);
      setForm(INITIAL_FORM);
      setTasks(['']);
      onSuccess(res?.data ?? res);
      onClose();
    } catch (err) {
      const apiMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to create work order.';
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
      aria-labelledby="create-wo-title"
    >
      <div
        className="bg-surface-card border border-slate-800 rounded-lg w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-surface-elevated border border-slate-700 flex items-center justify-center text-sky-400">
              <Wrench className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="create-wo-title" className="text-sm font-semibold text-slate-100">
                Create Work Order
              </h2>
              <p className="text-xs text-slate-400">
                Issue a maintenance job with inspection checklist tasks.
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto" noValidate>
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
              <label htmlFor="wo-aircraft" className="block text-xs font-medium text-slate-300 mb-1.5">
                Aircraft <span className="text-rose-400">*</span>
              </label>
              <select
                id="wo-aircraft"
                value={form.aircraftId}
                onChange={(e) => handleAircraftSelect(e.target.value)}
                disabled={submitting || loadingAircraft}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              >
                <option value="">
                  {loadingAircraft ? 'Loading aircraft...' : 'Select aircraft'}
                </option>
                {aircraftOptions.map((ac) => (
                  <option key={ac.id} value={ac.id}>
                    {ac.tailNumber} — {ac.model} ({ac.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="wo-title" className="block text-xs font-medium text-slate-300 mb-1.5">
                Title <span className="text-rose-400">*</span>
              </label>
              <input
                id="wo-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Hydraulic Pressure & Landing Gear Inspection"
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="wo-priority" className="block text-xs font-medium text-slate-300 mb-1.5">
                Priority
              </label>
              <select
                id="wo-priority"
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="wo-category" className="block text-xs font-medium text-slate-300 mb-1.5">
                Category
              </label>
              <select
                id="wo-category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="wo-desc" className="block text-xs font-medium text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                id="wo-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional scope or technical notes..."
                disabled={submitting}
                className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Checklist Tasks <span className="text-rose-400">*</span>
                </span>
                <button
                  type="button"
                  onClick={handleAddTask}
                  disabled={submitting}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Add Task</span>
                </button>
              </div>

              <div className="space-y-2">
                {tasks.map((taskVal, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500 w-5 text-right">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={taskVal}
                      onChange={(e) => handleTaskChange(idx, e.target.value)}
                      placeholder={`Inspection step #${idx + 1}`}
                      disabled={submitting}
                      className="flex-1 bg-surface-canvas border border-slate-800 rounded-md px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                    />
                    {tasks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTask(idx)}
                        disabled={submitting}
                        className="p-1.5 text-slate-500 hover:text-rose-400 rounded-md cursor-pointer"
                        aria-label={`Remove task ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                ))}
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
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Work Order</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}