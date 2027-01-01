import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['packages/**/*.test.ts', 'apps/api/**/*.test.ts', 'apps/mobile/**/*.test.ts', 'apps/local-ingestion/**/*.test.ts'], exclude: ['**/node_modules/**'], testTimeout: 15000 } });
