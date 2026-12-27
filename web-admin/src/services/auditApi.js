import http, { dataOf } from './httpClient';

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null));

export const getAuditLogs = (params = {}) => http.get('/audit-logs', { params: clean(params) }).then(dataOf);
