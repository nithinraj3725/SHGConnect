import mongoose from 'mongoose';
import { config } from './env.js';

const databaseStates = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function formatConnectionDiagnostic(error) {
  const pending = [error];
  const visited = new Set();
  const details = [];
  const codes = new Set();

  while (pending.length > 0 && visited.size < 40) {
    const current = pending.shift();
    if (!current || typeof current !== 'object' || visited.has(current)) continue;
    visited.add(current);

    const name = /^[A-Za-z][A-Za-z0-9]+$/.test(current.name || '')
      ? current.name
      : 'Error';
    const code = typeof current.code === 'string' &&
      /^[A-Z0-9_]+$/.test(current.code)
      ? current.code
      : null;
    details.push(code ? `${name}/${code}` : name);
    if (code) codes.add(code);

    if (current.cause) pending.push(current.cause);
    if (current.reason?.servers instanceof Map) {
      for (const server of current.reason.servers.values()) {
        if (server.error) pending.push(server.error);
      }
    }
    if (Array.isArray(current.errors)) pending.push(...current.errors);
  }

  const uniqueDetails = [...new Set(details)];
  let nextStep = 'Check Atlas cluster availability, network access rules, and outbound TCP access to port 27017.';
  if ([...codes].some((code) => /ENOTFOUND|EAI_AGAIN|NXDOMAIN/.test(code))) {
    nextStep = 'Check DNS resolution for the Atlas SRV and TXT records.';
  } else if ([...codes].some((code) => /SSL|TLS/.test(code))) {
    nextStep = 'The remote endpoint rejected the TLS handshake; check Atlas cluster state and any network firewall or TLS-inspecting proxy.';
  } else if ([...codes].some((code) => /ETIMEDOUT|ECONNRESET|ECONNREFUSED/.test(code))) {
    nextStep = 'Check the Atlas IP access list and firewall rules for outbound TCP access to port 27017.';
  }

  return `[database] Connection failed (${uniqueDetails.join(' -> ') || 'unknown error'}). ${nextStep}`;
}

mongoose.connection.on('disconnected', () => {
  console.warn('[database] MongoDB connection disconnected.');
});

mongoose.connection.on('error', (error) => {
  console.error(formatConnectionDiagnostic(error));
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
  let connection;
  try {
    connection = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error) {
    console.error(formatConnectionDiagnostic(error));
    throw error;
  }

  console.info(
    `[database] Connected to MongoDB at ${connection.connection.host}/${connection.connection.name}.`
  );
  return connection;
}
