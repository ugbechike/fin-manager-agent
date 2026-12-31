import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { InMemoryRepository } from '@fin/database';
import { createApp } from '../src/app';

let app: INestApplication;
let repository: InMemoryRepository;
beforeEach(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  repository = new InMemoryRepository();
  app = await createApp({repository, verifier: {verify: async () => {throw new Error('Unauthorized');}}});
});
afterEach(async () => { await app.close(); vi.unstubAllEnvs(); });

describe('deployment liveness', () => {
  it('allows the Railway internal HTTP health probe without loading financial data', async () => {
    const read = vi.spyOn(repository, 'read');
    const response = await request(app.getHttpServer()).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({status: 'ok'});
    expect(read).not.toHaveBeenCalled();
  });
  it('keeps financial routes HTTPS-only and authenticated', async () => {
    expect((await request(app.getHttpServer()).get('/overview')).status).toBe(400);
    expect((await request(app.getHttpServer()).get('/overview').set('X-Forwarded-Proto', 'https')).status).toBe(401);
    expect((await request(app.getHttpServer()).get('/health/extra')).status).toBe(400);
  });
});
