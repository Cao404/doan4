import http, { dataOf } from './httpClient';
export const login = (credentials) => http.post('/auth/login', credentials).then(dataOf);
export const me = () => http.get('/auth/me').then(dataOf);
export const updateProfile = (payload) => http.patch('/auth/me', payload).then(dataOf);
export const logout = (refreshToken) => http.post('/auth/logout', { refreshToken }).then(dataOf);
export const getSessions = () => http.get('/auth/sessions').then(dataOf);
export const logoutAll = () => http.post('/auth/logout-all').then(dataOf);
export const changePassword = (payload) => http.post('/auth/change-password', payload).then(dataOf);
