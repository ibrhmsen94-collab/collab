import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';

export type Kind = 'google' | 'guest';
export interface Session { sub: string; kind: Kind; name?: string }
export interface GoogleProfile { sub: string; name?: string; email?: string }
export type GoogleVerifier = (idToken: string) => Promise<GoogleProfile>;

const AUD = 'lingofox-app';
const ISS = 'lingofox-server';

export function googleVerifier(clientIds: string[]): GoogleVerifier {
  const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
  return async (idToken) => {
    if (clientIds.length === 0) throw new Error('google-not-configured');
    const { payload } = await jwtVerify(idToken, jwks, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientIds,
    });
    if (payload.email_verified !== true || typeof payload.sub !== 'string') throw new Error('unverified');
    return { sub: payload.sub, name: typeof payload.name === 'string' ? payload.name : undefined };
  };
}

export async function issueSession(secret: Uint8Array, s: Session): Promise<string> {
  return new SignJWT({ kind: s.kind, ...(s.name ? { name: s.name.slice(0, 60) } : {}) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(s.sub)
    .setIssuer(ISS)
    .setAudience(AUD)
    .setIssuedAt()
    .setExpirationTime(s.kind === 'google' ? '7d' : '1d')
    .sign(secret);
}

export async function readSession(secret: Uint8Array, token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { issuer: ISS, audience: AUD, algorithms: ['HS256'] });
    const kind = payload.kind;
    if (typeof payload.sub !== 'string' || (kind !== 'google' && kind !== 'guest')) return null;
    return { sub: payload.sub, kind, name: typeof payload.name === 'string' ? payload.name : undefined };
  } catch {
    return null;
  }
}

export const guestId = () => `guest:${randomUUID()}`;
