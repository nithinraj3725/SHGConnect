import { apiGet, apiPost } from './apiClient';
import { toQueryString } from './queryString';

export async function listContributions(filters = {}, options = {}) {
  const response = await apiGet(
    `/contributions${toQueryString(filters)}`,
    options
  );
  return { contributions: response.data, pagination: response.pagination };
}

export async function getContribution(identifier, options = {}) {
  const response = await apiGet(
    `/contributions/${encodeURIComponent(identifier)}`,
    options
  );
  return response.data;
}

export async function createContribution(contribution, idempotencyKey, options = {}) {
  const response = await apiPost('/contributions', contribution, {
    ...options,
    headers: { ...options.headers, 'Idempotency-Key': idempotencyKey },
  });
  return response.data;
}
