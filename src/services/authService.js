import { apiPost } from './apiClient';

export async function registerMember(registration, options = {}) {
  return apiPost('/auth/register', registration, options);
}
