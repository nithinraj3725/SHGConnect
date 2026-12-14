import app from './app.js';
import { connectDB } from './config/db.js';
import { config } from './config/env.js';

const databaseReady = await connectDB()
  .then(() => true)
  .catch((error) => {
    console.error(
      `[database] Initial MongoDB connection failed (${error.name || 'Error'}); API startup aborted.`
    );
    return false;
  });

if (!databaseReady) {
  process.exitCode = 1;
} else {
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.info(`[api] SHGConnect API listening on port ${config.port}.`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      console.info(`[api] Received ${signal}; shutting down.`);
      server.close(() => {
        process.exit(0);
      });
    });
  }
}
