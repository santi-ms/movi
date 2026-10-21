import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db.js';
import { sha256 } from '../lib/crypto.js';
import { ApiError, conflict, notFound, parse, unauthorized } from '../lib/errors.js';
import { DISPATCH_LOCK } from '../services/dispatch.js';
import {operationsConsole} from './operations-console.js';
import {operationsMaintenance} from './operations-maintenance.js';
import {operationsPayments} from './operations-payments.js';
import {operationsTariffs} from './operations-tariffs.js';
import {operationsFinance} from './operations-finance.js';
import {operationDocuments} from './private-documents.js';
import {operationClientErrors} from './client-errors.js';
import {decisionSchema,decideDriver} from '../services/driver-review.js';

type Actor = { id: string; role: 'viewer' | 'reviewer' | 'admin'; sessionId: string };
export const operations = new Hono<{ Variables: { actor: Actor } }>();
operations.use(async (c, next) => {
  const token = c.req.header('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) throw unauthorized();
  const [actor] = await db()`select a.id, a.role, s.id as session_id from operation_sessions s
    join operation_accounts a on a.id = s.account_id where s.token_hash = ${sha256(token)}
      and s.revoked_at is null and s.expires_at > clock_timestamp() and a.disabled_at is null`;
  if (!actor) throw unauthorized();
  c.set('actor', { id: actor.id as string, role: actor.role as Actor['role'], sessionId: actor.session_id as string });
  await next();
});

operations.get('/me', (c) => {
  const actor = c.get('actor');
  return c.json({ account: { id: actor.id, role: actor.role } });
});
operations.post('/logout', async (c) => {
  await db()`update operation_sessions set revoked_at = now() where id = ${c.get('actor').sessionId}`;
  return c.json({ ok: true });
});
operations.route('/',operationsConsole);
operations.route('/',operationsFinance);
operations.route('/',operationsTariffs);
operations.route('/',operationsPayments);
operations.route('/',operationsMaintenance);
operations.route('/',operationDocuments);
operations.route('/',operationClientErrors);
// Legacy status route kept compatible; maps its free-text reason to the closed code "other".
operations.patch('/drivers/:id/status',async c=>{
 const id=parse(z.uuid(),c.req.param('id'));
 const body=parse(z.object({status:z.enum(['approved','suspended']),reason:z.string().trim().min(10).max(300)}).strict(),await c.req.json());
 await decideDriver(c.get('actor'),id,parse(decisionSchema,{status:body.status,reasonCode:'other',text:body.reason}));
 return c.json({ok:true});
});