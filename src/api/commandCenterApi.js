import axiosClient from './axiosClient';

export async function getCommandCenter(signal) {
  const response = await axiosClient.get('/api/command-center', { signal });
  return response.data;
}