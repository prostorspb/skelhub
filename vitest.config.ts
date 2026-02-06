import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    exclude: ['node_modules', 'dist'],

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: [
        'src/services/**/*.ts',
        'src/utils/**/*.ts',
        'src/stores/**/*.ts',  // Added for EP02 Safety Net
      ],
      exclude: ['**/*.d.ts', '**/*.test.ts'],
    },

    // Timeout for long-running tests (CSG operations can be slow)
    testTimeout: 30000,

    // Setup files
    setupFiles: ['tests/setup.ts'],

    // Snapshot serializer for geometry
    snapshotSerializers: ['tests/utils/geometry-serializer.ts'],
  },

  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@tests': resolve(__dirname, 'tests'),
    },
  },
});
