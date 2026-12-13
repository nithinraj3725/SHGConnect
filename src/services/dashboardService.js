import { apiGet } from './apiClient';

function dashboardPath(role, range = {}) {
  const params = new URLSearchParams();
  if (range.from) params.set('from', range.from);
  if (range.to) params.set('to', range.to);
  const query = params.toString();
  return `/dashboard/${role}${query ? `?${query}` : ''}`;
}

export async function getAdminDashboard(range, options = {}) {
  const response = await apiGet(dashboardPath('admin', range), options);
  return response.data;
}

export async function getMemberDashboard(options = {}) {
  const response = await apiGet('/dashboard/member', options);
  return response.data;
}
