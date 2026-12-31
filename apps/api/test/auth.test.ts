import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { ManagedTokenVerifier } from '../src/security/auth';
const subject = '00000000-0000-4000-8000-000000000001';
const issuer = 'https://synthetic-auth.example/auth/v1';
let keys: Awaited<ReturnType<typeof generateKeyPair>>;
beforeAll(async()=>{keys=await generateKeyPair('ES256');});
let verifier: ManagedTokenVerifier;
beforeEach(() => {
  vi.stubEnv('SUPABASE_URL','https://synthetic-auth.example');
  verifier = new ManagedTokenVerifier(subject);
  Object.defineProperty(verifier,'jwks',{value:keys.publicKey});
});
afterEach(() => vi.unstubAllEnvs());
async function token(overrides: {subject?:string;issuer?:string;audience?:string;expiration?:number;role?:string} = {}) {
  return new SignJWT({role:overrides.role??'authenticated'}).setProtectedHeader({alg:'ES256'})
    .setSubject(overrides.subject??subject).setIssuer(overrides.issuer??issuer)
    .setAudience(overrides.audience??'authenticated').setExpirationTime(overrides.expiration??Math.floor(Date.now()/1000)+60).sign(keys.privateKey);
}
describe('managed JWT verification',()=>{
  it('accepts a valid signed token for the allowlisted user',async()=>expect(await verifier.verify(await token())).toBe(subject));
  it.each([
    {subject:'someone-else'}, {issuer:'https://wrong.example'}, {audience:'wrong-api'}, {expiration:1}, {role:'anon'},
  ])('rejects tokens with invalid claims %j',async overrides=>expect(verifier.verify(await token(overrides))).rejects.toThrow());
  it('rejects an unsigned or malformed bearer token',async()=>expect(verifier.verify('not.a.jwt')).rejects.toThrow());
});
