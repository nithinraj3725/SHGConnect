import { getDatabaseStatus } from '../config/db.js';

export function getHealth(_request, response) {
  response.status(200).json({
    status: 'ok',
    service: 'SHGConnect API',
    timestamp: new Date().toISOString(),
    database: getDatabaseStatus(),
  });
}
