import axios from './axiosClient';

export const authApi = {
  register: (payload) => axios.post('/auth/register', payload),
  login: (payload) => axios.post('/auth/login', payload),
  me: () => axios.get('/auth/me'),
  logout: (refreshToken) => axios.post('/auth/logout', { refreshToken }),
};
