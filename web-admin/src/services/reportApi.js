import http,{dataOf} from './httpClient';
const clean=(params={})=>Object.fromEntries(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined&&v!==null));
export const getDashboard=()=>http.get('/reports/dashboard').then(dataOf);
export const getRevenue=(params)=>http.get('/reports/revenue',{params:clean(params)}).then(dataOf);
export const getParking=(params)=>http.get('/reports/parking',{params:clean(params)}).then(dataOf);
export const getViolationReport=(params)=>http.get('/reports/violations',{params:clean(params)}).then(dataOf);
