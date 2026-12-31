import { describe, expect, it } from 'vitest';
import { RecordCipher } from './index';
const keys = { v1: Buffer.alloc(32, 7).toString('base64'), v2: Buffer.alloc(32, 8).toString('base64') };
describe('authenticated record encryption', () => {
  it('encrypts financial fields and round-trips with unique nonces', () => {
    const cipher = new RecordCipher(keys, 'v1');
    const value = {balance: 123456, message: 'synthetic sensitive phrase'};
    const first = cipher.encrypt(value, 'user/account/id');
    const second = cipher.encrypt(value, 'user/account/id');
    expect(first.nonce).not.toBe(second.nonce);
    expect(JSON.stringify(first)).not.toContain('sensitive');
    expect(cipher.decrypt(first, 'user/account/id')).toEqual(value);
  });
  it('binds ciphertext to the correct record and rejects changed ciphertext', () => {
    const cipher = new RecordCipher(keys, 'v1');
    const envelope = cipher.encrypt({balance: 100}, 'record-a');
    expect(() => cipher.decrypt(envelope, 'record-b')).toThrow();
    expect(() => cipher.decrypt({...envelope, tag: Buffer.alloc(16).toString('base64')}, 'record-a')).toThrow();
  });
  it('supports rotation while retaining old decrypt keys', () => {
    const old = new RecordCipher(keys, 'v1').encrypt({value: 1}, 'record');
    expect(new RecordCipher(keys, 'v2').decrypt(old, 'record')).toEqual({value: 1});
    expect(new RecordCipher(keys, 'v2').encrypt({}, 'record').keyId).toBe('v2');
    expect(() => new RecordCipher({v2: keys.v2}, 'v2').decrypt(old, 'record')).toThrow();
  });
});
