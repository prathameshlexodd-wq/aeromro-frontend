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