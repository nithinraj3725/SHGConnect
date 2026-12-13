import app from './app.js';
import { connectDB } from './config/db.js';
import { config } from './config/env.js';

const server = app.listen(config.port, () => {
  console.info(`[api] SHGConnect API listening on port ${config.port}.`);
});

connectDB().catch((error) => {
  console.error(
    `[database] Initial MongoDB connection failed: ${error.message}`
  );
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    console.info(`[api] Received ${signal}; shutting down.`);
    server.close(() => {
      process.exit(0);
    });
  });
}
