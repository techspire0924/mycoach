import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
export function privateIPv4(host: string): boolean {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}
export function shareableHost(host: string): boolean {
  return LOOPBACK.has(host) || privateIPv4(host);
}
export function originAllowed(requestOrigin: string | undefined, allowed: string, requestHost?: string): boolean {
  if (!requestOrigin) return false;
  if (requestOrigin === allowed) return true;
  try {
    const configured = new URL(allowed);
    const incoming = new URL(requestOrigin);
    if (LOOPBACK.has(configured.hostname) && LOOPBACK.has(incoming.hostname)
      && incoming.protocol === configured.protocol && incoming.port === configured.port) return true;
    if (!requestHost || !['http:', 'https:'].includes(incoming.protocol)) return false;
    const opened = new URL(`${incoming.protocol}//${requestHost}`);
    return incoming.host === opened.host && shareableHost(incoming.hostname);
  } catch { return false; }
}
export interface Config { dataDir: string; origin: string; port: number; secureCookies: boolean }
export function config(): Config {
  const dataDir = resolve(process.env.MYCOACH_DATA_DIR ?? '.data');
  let saved: { origin?: string } = {};
  try { saved = JSON.parse(readFileSync(resolve(dataDir, 'host.json'), 'utf8')); } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  const origin = process.env.MYCOACH_ORIGIN ?? saved.origin ?? 'http://localhost:1420';
  const url = new URL(origin);
  const local = shareableHost(url.hostname);
  if (url.origin !== origin || (!local && url.protocol !== 'https:')) throw new Error('MYCOACH_ORIGIN must be an origin; non-loopback access requires HTTPS.');
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported origin protocol');
  const port = Number(process.env.MYCOACH_PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid MYCOACH_PORT');
  return { dataDir, origin, port, secureCookies: url.protocol === 'https:' };
}
