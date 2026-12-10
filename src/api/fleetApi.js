import axiosClient from './axiosClient';

export async function getFleetMetrics(signal) {
  const response = await axiosClient.get('/api/fleet/dashboard/metrics', { signal });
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