import axiosClient from './axiosClient';

export async function getWorkOrders(
  { page = 1, limit = 10, status, priority, aircraftTail, search } = {},
  signal
) {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit) && limit > 0 && limit <= 100 ? limit : 10;

  const params = { page: safePage, limit: safeLimit };
  if (typeof status === 'string' && status.trim() && status !== 'ALL') {
    params.status = status.trim().toUpperCase();
  }
  if (typeof priority === 'string' && priority.trim() && priority !== 'ALL') {
    params.priority = priority.trim().toUpperCase();
  }
  if (typeof aircraftTail === 'string' && aircraftTail.trim()) {
    params.aircraftTail = aircraftTail.trim().toUpperCase();
  }
  if (typeof search === 'string' && search.trim()) {
    params.search = search.trim();
  }

  const response = await axiosClient.get('/api/work-orders', {
    params,
    signal
  });
  return response.data;
}

export async function createWorkOrder(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid work order payload.');
  }

  const response = await axiosClient.post('/api/work-orders', payload);
  return response.data;
}

export async function getTechnicianWorkloads(signal) {
  const response = await axiosClient.get('/api/work-orders/technicians/workload', {
    signal
  });
  return response.data;
}

export async function assignTechnician(workOrderId, technicianId) {
  const woId = String(workOrderId ?? '').trim();
  const techId = String(technicianId ?? '').trim();
  if (!woId) throw new Error('Work order ID is required.');
  if (!techId) throw new Error('Technician ID is required.');

  const response = await axiosClient.patch(
    `/api/work-orders/${encodeURIComponent(woId)}/assign`,
    { technicianId: techId }
  );
  return response.data;
}

export async function autoAssignWorkOrder(workOrderId) {
  const woId = String(workOrderId ?? '').trim();
  if (!woId) throw new Error('Work order ID is required.');

  const response = await axiosClient.patch(
    `/api/work-orders/${encodeURIComponent(woId)}/auto-assign`
  );
  return response.data;
}

export async function getMyWorkQueue(signal) {
  const response = await axiosClient.get('/api/work-orders/mine', { signal });
  return response.data;
}

export async function startWorkOrder(workOrderId, signal) {
  const woId = String(workOrderId ?? '').trim();
  if (!woId) throw new Error('Work order ID is required.');

  const response = await axiosClient.patch(
    `/api/work-orders/${encodeURIComponent(woId)}/start`,
    {},
    { signal }
  );
  return response.data;
}