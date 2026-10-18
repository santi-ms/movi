/** Alta privada solo en movi_test; no es un mecanismo de login público. */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };
assertIntegrationTarget(process.env,[],target);
const role = process.argv[2];
if (!['viewer','reviewer','admin'].includes(role ?? '')) throw new Error('Indicá viewer, reviewer o admin.');
const { db } = await import('../src/db.js');
const { newSessionToken, sha256 } = await import('../src/lib/crypto.js');
const token = newSessionToken();
// wx evita pisar una credencial; el archivo queda ignorado por Git.
const path = resolve(import.meta.dirname, '..', `.env.ops-${role}.local`);
writeFileSync(path, `OPERATION_TOKEN=${token}\n`, { flag: 'wx', mode: 0o600 });
try {
  await db()`with account as (
    insert into operation_accounts(label,role) values('Operador de ensayo',${role!}) returning id
  ) insert into operation_sessions(account_id,token_hash,expires_at)
    select id,${sha256(token)},clock_timestamp()+interval '1 hour' from account`;
  console.log(`Sesión operativa de prueba (1 hora), credencial solo en .env.ops-${role}.local; sin valores en consola.`);
} catch {
  throw new Error('No se pudo preparar la sesión; el archivo privado no garantiza un alta. Revisar movi_test antes de volver a intentar.');
}
