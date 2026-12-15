import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
// Point at an already running stack (e.g. docker compose on :8081) to skip starting servers.
const externalUrl = process.env.E2E_BASE_URL;

/**
 * End-to-end tests drive the real app against the real API. By default they
 * start the Spring Boot API on port 8090 with a fresh in-memory database
 * (seeded with the sample workflows) and a production build of the app on
 * 5174 that proxies to it, so they never touch your local data.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 30_000,
  use: {
    baseURL: externalUrl ?? 'http://localhost:5174',
    trace: 'retain-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    {
      name: 'e2e',
      testMatch: /.*\.spec\.ts/,
      testIgnore: /screenshots/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    { name: 'screenshots', testMatch: /screenshots\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: externalUrl
    ? undefined
    : [
        {
          command:
            'mvn -q spring-boot:run -Dspring-boot.run.arguments="--server.port=8090 --spring.datasource.url=jdbc:h2:mem:e2e;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1"',
          cwd: '../backend',
          url: 'http://localhost:8090/actuator/health',
          reuseExistingServer: false,
          timeout: 180_000,
        },
        {
          // A production build served by `vite preview`, so the tests cover what ships.
          command: 'npm run build && npx vite preview --port 5174 --strictPort',
          env: { FLOWLITE_API: 'http://localhost:8090' },
          url: 'http://localhost:5174',
          reuseExistingServer: false,
          timeout: 120_000,
        },
      ],
});
