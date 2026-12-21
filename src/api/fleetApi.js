import axiosClient from './axiosClient';

export async function getFleetMetrics(signal) {
  const response = await axiosClient.get('/api/fleet/dashboard/metrics', { signal });
  return response.data;
}
export async function getFleetAttentionList(signal) {
  const response = await axiosClient.get('/api/fleet/dashboard/attention-list', {
    signal
  });
  return response.data;
}
export async function getAircraftList({ page = 1, limit = 10, status } = {}, signal) {
  const params = { page, limit };
  if (status && status !== 'ALL') {
    params.status = status;
  }

  const response = await axiosClient.get('/api/fleet/aircraft', {
    params,
    signal
  });
  return response.data;
}

export async function onboardAircraft(payload) {
  const response = await axiosClient.post('/api/fleet/aircraft', payload);
  return response.data;
}

export async function getAircraftByTail(tailNumber, signal) {
  const tail = String(tailNumber ?? '').trim();
  if (!tail) {
    throw new Error('Aircraft tail number is required.');
  }

  const response = await axiosClient.get(
    `/api/fleet/aircraft/${encodeURIComponent(tail)}`,
    { signal }
  );
  return response.data;
}

export async function getAircraftRecentFlights(aircraftId, signal) {
  const id = String(aircraftId ?? '').trim();
  if (!id) {
    throw new Error('Aircraft ID is required.');
  }

  const response = await axiosClient.get(
    `/api/fleet/flights/${encodeURIComponent(id)}/recent`,
    { signal }
  );
  return response.data;
}

export async function getAircraftMaintenanceChecks(aircraftId, signal) {
  const id = String(aircraftId ?? '').trim();
  if (!id) {
    throw new Error('Aircraft ID is required.');
  }

  const response = await axiosClient.get(
    `/api/fleet/maintenance/aircraft/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
}

export async function getFlightLogs(
  { page = 1, limit = 10, tailNumber, route } = {},
  signal
) {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit) && limit > 0 && limit <= 100 ? limit : 10;

  const params = { page: safePage, limit: safeLimit };
  if (typeof tailNumber === 'string' && tailNumber.trim()) {
    params.tailNumber = tailNumber.trim().toUpperCase();
  }
  if (typeof route === 'string' && route.trim()) {
    params.route = route.trim().toUpperCase();
  }

  const response = await axiosClient.get('/api/fleet/flights', {
    params,
    signal
  });
  return response.data;
}

export async function logFlight(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid flight payload.');
  }

  const response = await axiosClient.post('/api/fleet/flights', payload);
  return response.data;
}

export async function getMaintenanceSchedule(
  { tab = 'ACTIVE', checkType, search, page = 1, limit = 10 } = {},
  signal
) {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit) && limit > 0 && limit <= 100 ? limit : 10;

  const params = {
    tab: typeof tab === 'string' && tab.trim() ? tab.trim().toUpperCase() : 'ACTIVE',
    page: safePage,
    limit: safeLimit
  };

  if (typeof checkType === 'string' && checkType.trim() && checkType !== 'ALL') {
    params.checkType = checkType.trim().toUpperCase();
  }
  if (typeof search === 'string' && search.trim()) {
    params.search = search.trim();
  }

  const response = await axiosClient.get('/api/fleet/maintenance', {
    params,
    signal
  });
  return response.data;
}

export async function scheduleMaintenanceCheck(payload, signal) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid maintenance check payload.');
  }

  const response = await axiosClient.post('/api/fleet/maintenance', payload, {
    signal
  });
  return response.data;
}

export async function updateAircraftStatus(identifier, { status, reason } = {}, signal) {
  const payload = { status };
  if (typeof reason === 'string' && reason.trim()) {
    payload.reason = reason.trim();
  }

  const response = await axiosClient.patch(
    `/api/fleet/aircraft/${encodeURIComponent(identifier)}/status`,
    payload,
    { signal }
  );
  return response.data;
}