import { apiGet, apiPost } from './apiClient';
import { toQueryString } from './queryString';

export async function listRepayments(filters = {}, options = {}) {
  const response = await apiGet(`/repayments${toQueryString(filters)}`, options);
  return { repayments: response.data, pagination: response.pagination };
}

export async function getRepayment(identifier, options = {}) {
  const response = await apiGet(
    `/repayments/${encodeURIComponent(identifier)}`,
    options
  );
  return response.data;
}

export async function createRepayment(repayment, idempotencyKey, options = {}) {
  const response = await apiPost('/repayments', repayment, {
    ...options,
    headers: { ...options.headers, 'Idempotency-Key': idempotencyKey },
  });
  return response.data;
}
