import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const dbPort = process.env.TASKFLOW_E2E_DB_PORT;
const dbPassword = process.env.TASKFLOW_E2E_DB_PASSWORD;
const jwtSecret = process.env.TASKFLOW_E2E_JWT_SECRET;

if (!dbPort || !dbPassword || !jwtSecret) {
  throw new Error(
    'Run npm run test:e2e to automatically provision the isolated database.'
  );
}

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',

  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,

  timeout: 90000,

  expect: {
    timeout: 15000
  },

  reporter: [
    ['list'],
    ['html', { open: 'never' }]
  ],

  use: {
    baseURL: 'http://localhost:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],

  webServer: [
    {
      command: process.platform === 'win32'
        ? 'mvnw.cmd spring-boot:run'
        : 'sh ./mvnw spring-boot:run',

      cwd: resolve(__dirname, '../backend'),

      url: 'http://localhost:8080/actuator/health',

      timeout: 240000,

      reuseExistingServer: false,

      env: {
        SERVER_PORT: '8080',

        SPRING_DATASOURCE_URL:
          `jdbc:postgresql://127.0.0.1:${dbPort}/taskflow_e2e`,

        SPRING_DATASOURCE_USERNAME: 'taskflow_e2e',
        SPRING_DATASOURCE_PASSWORD: dbPassword,

        APP_JWT_SECRET: jwtSecret,
        JWT_SECRET: jwtSecret,

        POSTGRES_PORT: dbPort,
        POSTGRES_DB: 'taskflow_e2e',
        POSTGRES_USER: 'taskflow_e2e',
        POSTGRES_PASSWORD: dbPassword
      }
    },
    {
      command: 'npm run start -- --host localhost --port 4200',

      cwd: __dirname,

      url: 'http://localhost:4200',

      timeout: 120000,

      reuseExistingServer: false
    }
  ]
});