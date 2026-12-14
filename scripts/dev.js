import { spawn } from 'node:child_process';
import net from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const frontendUrl = 'http://localhost:5173';
const backendHealthUrl = 'http://localhost:5000/api/health';
const children = new Set();
let shuttingDown = false;

async function getJson(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return { response, body: await response.json().catch(() => null) };
  } catch {
    return null;
  }
}

async function isPortOccupied(port) {
  for (const host of ['127.0.0.1', '::1']) {
    const occupied = await new Promise((resolve) => {
      const server = net.createServer();
      server.once('error', (error) => resolve(error.code === 'EADDRINUSE'));
      server.listen(port, host, () => server.close(() => resolve(false)));
    });
    if (occupied) return true;
  }
  return false;
}

async function checkService(name) {
  if (name === 'frontend') {
    const result = await getJson(frontendUrl);
    if (!result) {
      try {
        const response = await fetch(frontendUrl, { signal: AbortSignal.timeout(1500) });
        return response.ok ? 'ready' : 'unavailable';
      } catch {
        return 'stopped';
      }
    }
    return result.response.ok ? 'ready' : 'unavailable';
  }

  const result = await getJson(backendHealthUrl);
  if (result?.response.ok && result.body?.database?.connected === true) {
    return 'ready';
  }
  if (await isPortOccupied(5000)) {
    return result ? 'unhealthy' : 'unhealthy';
  }
  return 'stopped';
}

function startProcess(label, executable, args, cwd) {
  const child = spawn(executable, args, {
    cwd,
    stdio: ['inherit', 'pipe', 'pipe'],
    windowsHide: true,
  });
  children.add(child);
  child.stdout.on('data', (data) => process.stdout.write(`[${label}] ${data}`));
  child.stderr.on('data', (data) => process.stderr.write(`[${label}] ${data}`));
  child.once('error', (error) => {
    process.stderr.write(`[${label}] Could not start: ${error.message}\n`);
  });
  child.once('exit', (code, signal) => {
    children.delete(child);
    if (!shuttingDown) {
      process.stderr.write(`[${label}] Stopped unexpectedly (${signal || `exit ${code}`}).\n`);
      void shutdown(code || 1);
    }
  });
  return child;
}

async function waitForReady(name, child, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child?.exitCode !== null && child?.exitCode !== undefined) {
      throw new Error(`${name} exited before becoming ready.`);
    }
    const state = await checkService(name);
    if (state === 'ready') return;
    if (state === 'unhealthy') {
      throw new Error(
        'Backend port 5000 is occupied but its health check is not database-ready. Check the existing backend process.'
      );
    }
    await delay(1000);
  }
  throw new Error(`${name} did not become ready within ${timeoutMs / 1000} seconds.`);
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  const runningChildren = [...children];
  for (const child of runningChildren) child.kill();
  await Promise.all(runningChildren.map((child) =>
    new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once('exit', resolve);
      setTimeout(resolve, 3000).unref();
    })
  ));
  process.exitCode = exitCode;
}

async function startService(name, command, args, cwd, port) {
  const state = await checkService(name);
  if (state === 'ready') {
    console.info(`[${name}] Reusing existing service.`);
    return null;
  }
  if (state === 'unhealthy' || await isPortOccupied(port)) {
    throw new Error(
      `${name} port ${port} is already occupied but the service is not ready. Stop or repair that process before retrying.`
    );
  }

  return startProcess(name, command, args, cwd);
}

try {
  const backend = await startService(
    'backend',
    process.execPath,
    ['--watch', 'server.js'],
    join(projectRoot, 'server'),
    5000
  );
  const frontend = await startService(
    'frontend',
    process.execPath,
    [join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', 'localhost', '--port', '5173', '--strictPort'],
    projectRoot,
    5173
  );

  if (backend) await waitForReady('backend', backend);
  if (frontend) await waitForReady('frontend', frontend);

  console.info(`SHGConnect is ready: ${frontendUrl}`);
  console.info('Backend health: http://localhost:5000/api/health');

  if (children.size === 0) {
    console.info('Both services were already running; no duplicate processes were started.');
  } else {
    process.once('SIGINT', () => void shutdown(0));
    process.once('SIGTERM', () => void shutdown(0));
  }
} catch (error) {
  console.error(`[dev] ${error.message}`);
  await shutdown(1);
}
