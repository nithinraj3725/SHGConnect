import { apiGet, apiPatch, apiPost } from './apiClient';
import { toQueryString } from './queryString';

export async function listMembers(filters = {}, options = {}) {
  const response = await apiGet(`/members${toQueryString(filters)}`, options);
  return { members: response.data, pagination: response.pagination };
}

export async function getMember(identifier, options = {}) {
  const response = await apiGet(`/members/${encodeURIComponent(identifier)}`, options);
  return response.data;
}

export async function createMember(member, options = {}) {
  const response = await apiPost('/members', member, options);
  return response.data;
}

export async function updateMember(identifier, member, options = {}) {
  const response = await apiPatch(
    `/members/${encodeURIComponent(identifier)}`,
    member,
    options
  );
  return response.data;
}

export async function getMemberStatement(identifier, options = {}) {
  const response = await apiGet(
    `/members/${encodeURIComponent(identifier)}/statement`,
    options
  );
  return response.data;
}

export async function getMemberLedger(identifier, options = {}) {
  const response = await apiGet(
    `/members/${encodeURIComponent(identifier)}/ledger`,
    options
  );
  return response.data;
}

export async function createMemberAccount(identifier, account, options = {}) {
  const response = await apiPost(
    `/members/${encodeURIComponent(identifier)}/account`,
    account,
    options
  );
  return response.data;
}

export async function resetMemberAccountPassword(identifier, password, options = {}) {
  const response = await apiPatch(
    `/members/${encodeURIComponent(identifier)}/account/password`,
    { password },
    options
  );
  return response;
}
