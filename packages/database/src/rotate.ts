import 'dotenv/config';
import { createRepository } from './repository';
async function rotate(): Promise<void> {
  const repository = createRepository();
  try {
    // Rewrites every current record with ACTIVE_DATA_KEY in one transaction.
    await repository.update(() => undefined);
    await repository.read();
    process.stdout.write('Current financial records re-encrypted and verified. Retain old keys for existing backups.\n');
  } finally { await repository.close?.(); }
}
rotate().catch(() => { process.stderr.write('Key rotation failed; records were not partially committed.\n'); process.exitCode = 1; });
