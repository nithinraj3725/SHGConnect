import mongoose from 'mongoose';
import { config } from './env.js';

const databaseStates = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

mongoose.connection.on('disconnected', () => {
  console.warn('[database] MongoDB connection disconnected.');
});

mongoose.connection.on('error', (error) => {
  console.error(`[database] MongoDB connection error: ${error.message}`);
});

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    status: databaseStates[readyState] || 'unknown',
    connected: readyState === 1,
    readyState,
  };
}

export async function connectDB() {
  const connection = await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });

  console.info(
    `[database] Connected to MongoDB at ${connection.connection.host}/${connection.connection.name}.`
  );
  return connection;
}
