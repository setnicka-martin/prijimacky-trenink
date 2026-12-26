import { createHash } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

// Port podle složky: testy dvou worktree běží naráz a každý proces Playwrightu dojde ke stejnému číslu.
const PORT = 20000 + createHash('sha256').update(import.meta.dirname.toLowerCase()).digest().readUInt32BE() % 10000;
const URL = `http://127.0.0.1:${PORT}/prijimacky-trenink/`;

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: URL,
    channel: 'chrome',
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'mobil', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'pocitac', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  ],
  webServer: {
    command: `node e2e/server.js . ${PORT}`,
    url: URL,
  },
});
