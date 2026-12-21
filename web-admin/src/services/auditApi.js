import http, { dataOf } from './httpClient';

export const getAuditLogs = () => http.get('/audit-logs').then(dataOf);
