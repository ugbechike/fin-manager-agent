import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
export interface TokenVerifier { verify(token: string): Promise<string> }
export const VERIFIER = Symbol('VERIFIER');
export class ManagedTokenVerifier implements TokenVerifier {
  private readonly issuer: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  constructor(private readonly allowedUser = process.env.ALLOWED_USER_ID) {
    const url = process.env.SUPABASE_URL;
    if (!url?.startsWith('https://') || !allowedUser) throw new Error('Configure SUPABASE_URL and ALLOWED_USER_ID.');
    this.issuer = `${url.replace(/\/$/, '')}/auth/v1`;
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`), {timeoutDuration: 5000});
  }
  async verify(token: string) {
    const {payload} = await jwtVerify(token, this.jwks, {issuer: this.issuer, audience: 'authenticated', algorithms: ['RS256','ES256']});
    if (typeof payload.sub !== 'string' || payload.sub !== this.allowedUser || !payload.exp || payload.role !== 'authenticated') throw new Error('Unauthorized');
    return payload.sub;
  }
}
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(VERIFIER) private readonly verifier: TokenVerifier) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    if (typeof header !== 'string' || !/^Bearer [^\s]+$/.test(header) || header.length > 8192) throw new UnauthorizedException('Please sign in.');
    try { request.userId = await this.verifier.verify(header.slice(7)); return true; }
    catch { throw new UnauthorizedException('Session is invalid or not authorized.'); }
  }
}
