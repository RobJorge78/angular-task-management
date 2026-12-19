import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const frontendDirectory = fileURLToPath(
  new URL('../', import.meta.url)
);

const containerName =
  `taskflow-e2e-${randomBytes(5).toString('hex')}`;

const dbPassword = randomBytes(24).toString('hex');
const jwtSecret = randomBytes(32).toString('base64');

let containerStarted = false;

function docker(args, env = process.env) {
  return spawnSync('docker', args, {
    encoding: 'utf8',
    env,
    windowsHide: true
  });
}

function checkedDocker(args, env = process.env) {
  const result = docker(args, env);

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      result.stderr?.trim() || 'Docker command failed.'
    );
  }

  return result.stdout.trim();
}

try {
  checkedDocker(['info']);

  console.log('Starting isolated PostgreSQL database...');

  checkedDocker([
    'run',
    '--detach',
    '--rm',
    '--name', containerName,

    '-e', 'POSTGRES_DB=taskflow_e2e',
    '-e', 'POSTGRES_USER=taskflow_e2e',
    '-e', 'POSTGRES_PASSWORD',

    '-p', '127.0.0.1::5432',

    'postgres:17'
  ], {
    ...process.env,
    POSTGRES_PASSWORD: dbPassword
  });

  containerStarted = true;

  console.log(`Temporary container: ${containerName}`);

  let ready = false;

  for (let attempt = 0; attempt < 60; attempt++) {
    const result = docker([
      'exec',
      containerName,
      'pg_isready',
      '-h', '127.0.0.1',
      '-U', 'taskflow_e2e',
      '-d', 'taskflow_e2e'
    ]);

    if (result.status === 0) {
      ready = true;
      break;
    }

    await delay(1000);
  }

  if (!ready) {
    throw new Error('Temporary PostgreSQL database is not ready.');
  }

  const portMapping = checkedDocker([
    'port',
    containerName,
    '5432/tcp'
  ]);

  const portMatch = portMapping.match(/127\.0\.0\.1:(\d+)/);

  if (!portMatch) {
    throw new Error('Could not determine temporary database port.');
  }

  console.log(`Temporary database ready on port ${portMatch[1]}`);
  console.log('Starting Playwright end-to-end tests...');

  const result = spawnSync(
    process.execPath,
    [
      resolve(frontendDirectory, 'node_modules/@playwright/test/cli.js'),
      'test',
      ...process.argv.slice(2)
    ],
    {
      cwd: frontendDirectory,

      env: {
        ...process.env,

        TASKFLOW_E2E_DB_PORT: portMatch[1],
        TASKFLOW_E2E_DB_PASSWORD: dbPassword,
        TASKFLOW_E2E_JWT_SECRET: jwtSecret
      },

      stdio: 'inherit'
    }
  );

  if (result.error) {
    throw result.error;
  }

  process.exitCode = result.status ?? 1;

} catch (error) {
  console.error(error.message);
  process.exitCode = 1;

} finally {

  if (containerStarted) {
    console.log('Removing temporary PostgreSQL database...');

    const cleanup = docker([
      'stop',
      containerName
    ]);

    if (cleanup.status !== 0) {
      console.error(
        `Could not stop ${containerName}. Check Docker Desktop.`
      );

      process.exitCode = 1;
    } else {
      console.log('Temporary database removed.');
    }
  }
}