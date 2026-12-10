import axiosClient from './axiosClient';

export async function loginUser({ email, password }) {
  const response = await axiosClient.post('/api/auth/login', {
    email: email.trim(),
    password
  });
  return response.data;
}

export async function logoutUser(refreshToken) {
  const response = await axiosClient.post('/api/auth/logout', {
    refreshToken: refreshToken || null
  });
  return response.data;
}