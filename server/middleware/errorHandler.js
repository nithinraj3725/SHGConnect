export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  const statusCode = Number(error.statusCode || error.status) || 500;
  const safeStatusCode = statusCode >= 400 && statusCode <= 599 ? statusCode : 500;
  const message =
    safeStatusCode < 500 || error.expose
      ? error.message
      : 'Internal server error.';

  if (safeStatusCode >= 500 && !error.expose) {
    console.error('[api] Unhandled request error:', error);
  }

  response.status(safeStatusCode).json({
    status: 'error',
    message,
  });
}
