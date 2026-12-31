import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod/v3';
const Envelope = z.object({ version: z.literal(1), keyId: z.string().min(1).max(80),
  nonce: z.string(), tag: z.string(), ciphertext: z.string() }).strict();
export type EncryptedEnvelope = z.infer<typeof Envelope>;
export class RecordCipher {
  private readonly keys: Map<string, Buffer>;
  constructor(keyring: Record<string, string>, private readonly activeKey: string) {
    this.keys = new Map(Object.entries(keyring).map(([id, encoded]) => {
      const key = Buffer.from(encoded, 'base64');
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || key.length !== 32 || key.toString('base64') !== encoded) {
        throw new Error('Encryption keys must be named, canonical base64-encoded 32-byte keys');
      }
      return [id, key];
    }));
    if (!this.keys.has(activeKey)) throw new Error('Active encryption key is unavailable');
  }
  encrypt(value: unknown, associatedData: string): EncryptedEnvelope {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.keys.get(this.activeKey)!, nonce);
    cipher.setAAD(Buffer.from(associatedData));
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return {version: 1, keyId: this.activeKey, nonce: nonce.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'), ciphertext: ciphertext.toString('base64')};
  }
  decrypt(value: unknown, associatedData: string): unknown {
    const envelope = Envelope.parse(value);
    const key = this.keys.get(envelope.keyId);
    if (!key) throw new Error('Required encryption key is unavailable');
    const nonce = Buffer.from(envelope.nonce, 'base64');
    const tag = Buffer.from(envelope.tag, 'base64');
    if (nonce.length !== 12 || tag.length !== 16) throw new Error('Invalid encrypted envelope');
    const cipher = createDecipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(Buffer.from(associatedData));
    cipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([cipher.update(Buffer.from(envelope.ciphertext, 'base64')), cipher.final()]).toString('utf8'));
  }
}
export function cipherFromEnvironment(env: NodeJS.ProcessEnv = process.env): RecordCipher {
  if (!env.DATA_KEYS_JSON || !env.ACTIVE_DATA_KEY) throw new Error('Configure DATA_KEYS_JSON and ACTIVE_DATA_KEY');
  const keys = z.record(z.string()).parse(JSON.parse(env.DATA_KEYS_JSON));
  return new RecordCipher(keys, env.ACTIVE_DATA_KEY);
}
