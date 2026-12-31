import './environment';
import { createApp } from './app';
async function main() {
  const app = await createApp();
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
  console.info('Financial manager API is ready.');
}
main().catch(() => { console.error('API startup failed. Check database, authentication and key configuration.'); process.exitCode = 1; });
