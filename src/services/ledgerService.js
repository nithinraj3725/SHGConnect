import { apiGet } from './apiClient';
import { toQueryString } from './queryString';

export async function listGroupLedger(filters = {}, options = {}) {
  const response = await apiGet(`/ledger${toQueryString(filters)}`, options);
  return {
    entries: response.data,
    pagination: response.pagination,
    summary: response.summary,
  };
}
