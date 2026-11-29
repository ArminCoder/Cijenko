import { defineConfig } from 'vitest/config'

// Unit tests for the app's pure logic only (no React Native / Expo imports), so they
// run in plain Node next to the rest of the repo's vitest suites.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
