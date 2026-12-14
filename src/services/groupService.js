import { apiPatch } from './apiClient';

export async function updateRegistrationCode(registrationCode, options = {}) {
  const response = await apiPatch(
    '/groups/registration-code',
    { registrationCode },
    options
  );
  return response.data;
}
