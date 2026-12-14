export function getApiErrorMessage(error, fallback) {
  if (error?.status === 401) {
    return 'Your session has expired. Sign in again to continue.';
  }
  if (error?.status === 403) {
    return error.message || 'You do not have permission to perform this action.';
  }
  if (error?.status === 404) {
    return error.message || 'The requested record could not be found.';
  }
  if (error?.status === 409 || error?.status === 422) {
    return error.message || 'The server rejected this operation. Review the details and retry.';
  }
  return error?.message || fallback;
}
