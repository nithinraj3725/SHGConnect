import {
  getAdminDashboard as getAdminDashboardData,
  getMemberDashboard as getMemberDashboardData,
} from '../services/dashboardService.js';

export async function getAdminDashboard(request, response) {
  const data = await getAdminDashboardData({
    user: request.user,
    dates: request.validatedDashboardDates,
  });
  response.status(200).json({ status: 'success', data });
}

export async function getMemberDashboard(request, response) {
  const data = await getMemberDashboardData({
    user: request.user,
    dates: request.validatedDashboardDates,
  });
  response.status(200).json({ status: 'success', data });
}
