import { apiGet, apiPost } from './apiClient';
import { toQueryString } from './queryString';

export async function listLoans(filters = {}, options = {}) {
  const response = await apiGet(`/loans${toQueryString(filters)}`, options);
  return { loans: response.data, pagination: response.pagination };
}

export async function getLoan(identifier, options = {}) {
  const response = await apiGet(`/loans/${encodeURIComponent(identifier)}`, options);
  return response.data;
}

export async function getMemberLoans(identifier, filters = {}, options = {}) {
  const response = await apiGet(
    `/members/${encodeURIComponent(identifier)}/loans${toQueryString(filters)}`,
    options
  );
  return { loans: response.data, pagination: response.pagination };
}

export async function createLoan(loan, idempotencyKey, options = {}) {
  const response = await apiPost('/loans', loan, {
    ...options,
    headers: { ...options.headers, 'Idempotency-Key': idempotencyKey },
  });
  return response.data;
}

export async function getLoanRepayments(identifier, filters = {}, options = {}) {
  const response = await apiGet(
    `/loans/${encodeURIComponent(identifier)}/repayments${toQueryString(filters)}`,
    options
  );
  return { repayments: response.data, pagination: response.pagination };
}
