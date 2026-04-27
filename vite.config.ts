import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'electron/renderer/src'),
      '@shared': resolve(__dirname, 'packages/shared')
    }
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['electron/renderer/src/**/*.test.ts', 'electron/renderer/src/**/*.test.tsx', 'packages/**/*.test.ts', 'tests/**/*.test.ts'],
    coverage: {
      reporter: ['text', 'html']
    }
  }
});
