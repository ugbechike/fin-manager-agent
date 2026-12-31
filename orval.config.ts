import { defineConfig } from 'orval';
export default defineConfig({ finance: { input: './docs/openapi.json', output: {
  target: './packages/api-client/src/generated/api.ts', schemas: './packages/api-client/src/generated/models',
  client: 'react-query', mode: 'split', clean: true,
  override: { mutator: { path: './packages/api-client/src/transport.ts', name: 'apiFetch' } },
} } });
