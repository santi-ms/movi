import { badRequest } from './errors.js';
import { z } from 'zod';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function historyCursor(at: string, id: string) { return Buffer.from(JSON.stringify([at, id])).toString('base64url'); }
export function parseHistoryCursor(cursor?: string): { at: string | null; id: string | null } {
  if (!cursor) return { at: null, id: null };
  try {
    if (cursor.length > 240 || !/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error();
    const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (!Array.isArray(value) || value.length !== 2) throw new Error();
    const [at, id] = value as unknown[];
    if (typeof at !== 'string' || !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:\d{2})?)$/.test(at) || !Number.isFinite(Date.parse(at)) || typeof id !== 'string' || !UUID.test(id)) throw new Error();
    if (!z.iso.datetime({ offset: true }).safeParse(at.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')).success) throw new Error();
    return { at, id };
  } catch { throw badRequest('No pudimos leer la página del historial. Volvé a cargarlo.', 'invalid_cursor'); }
}
