import axios from './axiosClient';

export const authApi = {
  register: (payload) => axios.post('/auth/register', payload),
  login: (payload) => axios.post('/auth/login', payload),
  me: () => axios.get('/auth/me'),
  sessions: () => axios.get('/auth/sessions'),
  logout: (refreshToken) => axios.post('/auth/logout', { refreshToken }),
  logoutAll: () => axios.post('/auth/logout-all'),
  changePassword: (currentPassword, newPassword) =>
    axios.post('/auth/change-password', { currentPassword, newPassword }),
};
