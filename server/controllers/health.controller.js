import { getDatabaseStatus } from '../config/db.js';

export function getHealth(_request, response) {
  const database = getDatabaseStatus();
  const isReady = database.connected;

  response.status(isReady ? 200 : 503).json({
    status: isReady ? 'ok' : 'unavailable',
    service: 'SHGConnect API',
    timestamp: new Date().toISOString(),
    database,
  });
}
