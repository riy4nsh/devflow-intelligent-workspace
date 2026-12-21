import { execSync, spawn } from 'node:child_process';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    return;
  }
}

const rootDir = process.cwd();
const API_PORT = '5055';
const CLIENT_PORT = '5175';

async function waitForUrl(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      await new Promise((r) => setTimeout(r, 400));
      continue;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function run() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  const mongoUri = replSet.getUri('devflow_e2e_isolated');
  const sharedEnv = {
    ...process.env,
    NODE_ENV: 'test',
    PORT: API_PORT,
    APP_URL: `http://127.0.0.1:${API_PORT}`,
    MONGODB_URI: mongoUri,
    MONGODB_DB_NAME: 'devflow_e2e_isolated',
    JWT_ACCESS_SECRET: 'e2e-test-access-secret-key-minimum-32-chars',
    JWT_REFRESH_SECRET: 'e2e-test-refresh-secret-key-minimum-32-chars',
    ACCESS_TOKEN_TTL: '15m',
    REFRESH_TOKEN_TTL: '7d',
    CORS_ORIGIN: `http://127.0.0.1:${CLIENT_PORT},http://localhost:${CLIENT_PORT}`,
    COOKIE_SECURE: 'false',
    COOKIE_SAME_SITE: 'lax',
    CLIENT_URL: `http://127.0.0.1:${CLIENT_PORT}`,
    API_BASE_URL: `http://127.0.0.1:${API_PORT}/api/v1`,
    RATE_LIMIT_MAX: '5000',
    AUTH_RATE_LIMIT_MAX: '500',
    LOG_LEVEL: 'warn',
  };

  // Isolated E2E DB seed karo taaki member-add flow ke liye demo users available hon
  await new Promise((resolve, reject) => {
    const seedProc = spawn('npm', ['run', 'seed', '--workspace=server'], {
      cwd: rootDir,
      env: sharedEnv,
      stdio: 'inherit',
      shell: true,
    });
    seedProc.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`E2E seed failed with exit code ${code}`));
    });
  });

  const serverProc = spawn('npx', ['tsx', 'src/index.ts'], {
    cwd: path.join(rootDir, 'server'),
    env: sharedEnv,
    stdio: 'inherit',
    shell: true,
  });

  await waitForUrl(`http://127.0.0.1:${API_PORT}/api/v1/ready`);

  const clientProc = spawn(
    'npx',
    ['vite', '--host', '127.0.0.1', '--port', CLIENT_PORT, '--strictPort'],
    {
      cwd: path.join(rootDir, 'client'),
      env: {
        ...process.env,
        APP_URL: `http://127.0.0.1:${API_PORT}`,
        CLIENT_URL: `http://127.0.0.1:${CLIENT_PORT}`,
        API_BASE_URL: `http://127.0.0.1:${API_PORT}/api/v1`,
      },
      stdio: 'inherit',
      shell: true,
    },
  );

  const cleanup = async () => {
    killTree(serverProc);
    killTree(clientProc);
    await replSet.stop();
    process.exit(0);
  };

  process.on('SIGINT', () => void cleanup());
  process.on('SIGTERM', () => void cleanup());
}

run().catch((err) => {
  console.error('Failed to start E2E server stack:', err);
  process.exit(1);
});
