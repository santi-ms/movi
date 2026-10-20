import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync, randomInt } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };
assertIntegrationTarget(process.env, [], target);

// Ingreso con Google y Apple de punta a punta contra la base de pruebas, con tokens firmados por una clave de pruebas.
// Sin celular verificado (por defecto) la cuenta se crea sola; con el interruptor encendido hay que verificar el celular.
const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.OTP_DEV_MODE = 'true';
process.env.TWILIO_ACCOUNT_SID = '';
process.env.TWILIO_AUTH_TOKEN = '';
process.env.TWILIO_FROM = '';
process.env.GOOGLE_CLIENT_IDS = '123456789-abcdef.apps.googleusercontent.com';
process.env.APPLE_CLIENT_IDS = 'ar.movi.app';
process.env.SOCIAL_TEST_KEY_B64 = Buffer.from(pair.publicKey.export({ type: 'spki', format: 'pem' }) as string).toString('base64');
delete process.env.REQUIRE_VERIFIED_PHONE;
const { app } = await import('../src/api.js');
const { db } = await import('../src/db.js');
const { env } = await import('../src/env.js');
const { signLinkToken } = await import('../src/services/social.js');

const suffix = () => String(randomInt(0, 10000)).padStart(4, '0');
const phoneA = '+549110008' + suffix();
const phoneB = '+549110008' + suffix();
const contactPhone = '+549110008' + suffix();
const phones = [phoneA, phoneB, contactPhone];
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
function token(provider: 'google' | 'apple', sub: string, extra: Record<string, unknown> = {}) {
  const head = b64({ alg: 'RS256', kid: 'movi-test', typ: 'JWT' });
  const base = provider === 'google'
    ? { iss: 'https://accounts.google.com', aud: '123456789-abcdef.apps.googleusercontent.com', email: 'pia.' + sub + '@example.com', email_verified: true, given_name: 'Pia', family_name: 'Lopez' }
    : { iss: 'https://appleid.apple.com', aud: 'ar.movi.app', email: sub + '@privaterelay.appleid.com', email_verified: 'true' };
  const body = b64({ ...base, sub, iat: now() - 5, exp: now() + 300, ...extra });
  return head + '.' + body + '.' + createSign('RSA-SHA256').update(head + '.' + body).sign(pair.privateKey).toString('base64url');
}

let passed = 0;
const check = (label: string) => console.log('OK ' + ++passed + ': ' + label);
async function call(path: string, bearer = '', body?: unknown, method = 'POST') {
  const response = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) },
    body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body ?? {}),
  });
  return { status: response.status, body: (await response.json()) as any };
}
async function otp(path: string, phone: string, extra: Record<string, unknown> = {}) {
  await db()`delete from otp_codes where phone = ${phone}`; // sin espera entre pedidos: la prueba no mide el limite de codigos
  const start = await call(path + '/otp/start', '', { phone });
  assert.equal(start.status, 200);
  return call(path + '/otp/verify', '', { phone, code: start.body.devCode, ...extra });
}
const identity = async (subject: string) => ((await db()`select provider, user_id, driver_account_id from auth_identities where subject = ${subject}`) as { provider: string; user_id: string | null; driver_account_id: string | null }[])[0];
const gSub = 'g-' + suffix() + suffix();
const gSub2 = 'g2-' + suffix() + suffix();
const aSub = 'a-' + suffix() + suffix();
const subjects = [gSub, gSub2, aSub];
const profileBody = (phone?: string) => ({ firstName: 'Pia', lastName: 'Lopez', rideType: 'auto', vehicle: { make: 'Toyota', model: 'Etios', color: 'Blanco', plate: 'AB123CD' }, ...(phone ? { phone } : {}) });

try {
  for (const phone of phones) assert.equal((await db()`select phone from users where phone = ${phone} union select phone from driver_accounts where phone = ${phone}`).length, 0);

  const providers = await call('/v1/auth/providers', '', undefined, 'GET');
  assert.deepEqual(providers.body, { google: true, apple: true, phone: true, phoneRequired: false });
  check('la API informa Google y Apple disponibles y que el celular verificado no es obligatorio');

  // Adversarial R-044: simultaneous identities in BOTH modes must converge without creating orphan accounts.
  const concurrentSub='concurrent-'+suffix()+suffix();subjects.push(concurrentSub);
  const concurrent=await Promise.all(Array.from({length:12},(_,i)=>call(i%2?'/v1/auth/social':'/v1/driver/auth/social','',{provider:'google',idToken:token('google',concurrentSub)})));
  assert.ok(concurrent.every(r=>r.status===200));
  assert.equal(new Set(concurrent.filter((_,i)=>i%2).map(r=>r.body.user.id)).size,1);
  assert.equal(new Set(concurrent.filter((_,i)=>!(i%2)).map(r=>r.body.account.id)).size,1);
  const incomplete=concurrent[0]!.body;
  assert.equal((await call('/v1/driver/online',incomplete.token,{lat:-27.48,lng:-55.11})).body.error.code,'signup_required');
  assert.equal((await call('/v1/auth/from-driver',incomplete.token)).body.error.code,'phone_verification_required');
  const riderConcurrent=concurrent[1]!.body;
  assert.equal((await call('/v1/me',riderConcurrent.token,undefined,'DELETE')).status,200);
  assert.equal((await identity(concurrentSub))?.user_id,null);
  assert.equal((await call('/v1/driver/me',incomplete.token,undefined,'GET')).status,200);
  assert.equal((await call('/v1/driver/me',incomplete.token,undefined,'DELETE')).status,200);
  assert.equal(await identity(concurrentSub),undefined);
  // With the gate on, competing NEW identities do not create either mode until SMS verification.
  const gatedSub='gated-'+suffix()+suffix();subjects.push(gatedSub);env.requireVerifiedPhone=true;
  const gated=await Promise.all(Array.from({length:6},(_,i)=>call(i%2?'/v1/auth/social':'/v1/driver/auth/social','',{provider:'google',idToken:token('google',gatedSub)})));
  assert.ok(gated.every(r=>r.status===200&&r.body.status==='phone_required'));assert.equal(await identity(gatedSub),undefined);env.requireVerifiedPhone=false;
  console.log('ADVERSARIAL PASS: 12 concurrent social calls, both modes, incomplete driver, social bridge, shared deletion and six gate-on requests');

  // Deletion may win after identity lookup but before issuing the session: never return a foreign-key 500.
  for(const mode of ['rider','driver'] as const){
   const sub='delete-race-'+mode+'-'+suffix()+suffix();subjects.push(sub);
   const path=mode==='rider'?'/v1/auth/social':'/v1/driver/auth/social',me=mode==='rider'?'/v1/me':'/v1/driver/me';
   const initial=await call(path,'',{provider:'google',idToken:token('google',sub)});
   const racing=await Promise.all([call(me,initial.body.token,undefined,'DELETE'),call(path,'',{provider:'google',idToken:token('google',sub)})]);
   assert.ok(racing.every(r=>[200,401].includes(r.status)),'delete/login race must close safely');
  }
  console.log('ADVERSARIAL PASS: concurrent deletion/login in both modes returns success or clean 401, no SQL error');

  // 1) Sin celular obligatorio: la identidad nueva crea la cuenta sola, sin SMS
  const first = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(first.status, 200);
  assert.equal(first.body.status, 'signed_in');
  assert.equal(first.body.isNew, true);
  assert.equal(first.body.user.phone, null);
  assert.equal(first.body.user.firstName, 'Pia');
  assert.equal(first.body.user.email, 'pia.' + gSub + '@example.com');
  assert.equal((await identity(gSub))?.user_id, first.body.user.id);
  assert.equal((await db()`select id from otp_codes where phone = ${phoneA}`).length, 0);
  assert.equal((await call('/v1/me', first.body.token, undefined, 'GET')).body.user.phone, null);
  check('con Google se crea la cuenta de pasajero sin celular ni SMS, con nombre y correo, y queda vinculada');

  // 2) La proxima vez entra directo a la misma cuenta; esa sesion no abre el otro modo sin verificar un celular
  const again = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(again.body.status, 'signed_in');
  assert.equal(again.body.isNew, false);
  assert.equal(again.body.user.id, first.body.user.id);
  const noBridge = await call('/v1/driver/auth/from-passenger', again.body.token);
  assert.equal(noBridge.status, 409);
  assert.equal(noBridge.body.error.code, 'phone_verification_required');
  check('la segunda vez entra a la misma cuenta; sin celular verificado no abre el otro modo por el atajo');

  // 3) Modo conductor con la misma identidad: cuenta propia, sin celular, pendiente de aprobacion
  const driver1 = await call('/v1/driver/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(driver1.status, 200);
  assert.equal(driver1.body.status, 'signed_in');
  assert.equal(driver1.body.isNew, true);
  assert.equal(driver1.body.account.phone, null);
  assert.equal(driver1.body.account.status, 'pending');
  assert.equal(driver1.body.driver, null);
  const driver2 = await call('/v1/driver/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(driver2.body.account.id, driver1.body.account.id);
  assert.equal(driver2.body.isNew, false);
  const link = await identity(gSub);
  assert.equal(link?.user_id, first.body.user.id);
  assert.equal(link?.driver_account_id, driver1.body.account.id);
  assert.equal((await call('/v1/auth/from-driver', driver1.body.token)).status, 409);
  check('la misma identidad abre una cuenta de conductor propia (pendiente, sin celular), una sola vez');

  // 4) El conductor sin celular tiene que dejar un celular de contacto para que lo llamen al revisar la cuenta
  const noPhone = await call('/v1/driver/profile', driver1.body.token, profileBody(), 'PUT');
  assert.equal(noPhone.status, 400);
  assert.equal(noPhone.body.error.code, 'phone_required');
  const withPhone = await call('/v1/driver/profile', driver1.body.token, profileBody('11 0008 ' + contactPhone.slice(-4)), 'PUT');
  assert.equal(withPhone.status, 200);
  assert.equal(withPhone.body.driver.contactPhone, contactPhone);
  assert.equal(withPhone.body.account.status, env.driverAutoApprove ? 'approved' : 'pending'); // en la base de pruebas se aprueban solos; en produccion, a mano
  const edited = await call('/v1/driver/profile', driver1.body.token, { ...profileBody(), lastName: 'Gomez' }, 'PUT');
  assert.equal(edited.status, 200);
  assert.equal(edited.body.driver.contactPhone, contactPhone);
  check('el registro del conductor sin celular exige un celular de contacto y despues no lo vuelve a pedir');

  // 5) Apple es otra identidad: otra cuenta de pasajero, sin pisar la de Google
  const apple = await call('/v1/auth/social', '', { provider: 'apple', idToken: token('apple', aSub), firstName: 'Ana', lastName: 'Gomez' });
  assert.equal(apple.body.status, 'signed_in');
  assert.equal(apple.body.user.firstName, 'Ana');
  assert.notEqual(apple.body.user.id, first.body.user.id);
  check('Apple crea su propia cuenta con el nombre que entrega la app');

  // 6) Con el celular obligatorio: la identidad nueva tiene que verificar el celular, la conocida sigue entrando
  env.requireVerifiedPhone = true;
  assert.equal((await call('/v1/auth/providers', '', undefined, 'GET')).body.phoneRequired, true);
  const gate = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', gSub2) });
  assert.equal(gate.status, 200);
  assert.equal(gate.body.status, 'phone_required');
  assert.equal(gate.body.profile.firstName, 'Pia');
  assert.equal(gate.body.token, undefined);
  assert.equal(await identity(gSub2), undefined);
  assert.equal((await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', gSub) })).body.status, 'signed_in');
  const linked = await otp('/v1/auth', phoneA, { linkToken: gate.body.linkToken });
  assert.equal(linked.status, 200);
  assert.equal(linked.body.user.phone, phoneA);
  assert.equal(linked.body.user.firstName, 'Pia');
  assert.equal((await identity(gSub2))?.user_id, linked.body.user.id);
  assert.equal((await call('/v1/driver/auth/from-passenger', linked.body.token)).status, 200);
  check('con el celular obligatorio la identidad nueva verifica el celular con SMS y despues entra directo; la conocida sigue entrando');

  // 7) Una identidad de una cuenta ajena no se puede llevar a otro celular, y el codigo no se gasta
  const stale = signLinkToken({ provider: 'google', subject: gSub, email: null, firstName: null, lastName: null });
  const startB = await call('/v1/auth/otp/start', '', { phone: phoneB });
  const refused = await call('/v1/auth/otp/verify', '', { phone: phoneB, code: startB.body.devCode, linkToken: stale });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, 'identity_in_use');
  assert.equal((await call('/v1/auth/otp/verify', '', { phone: phoneB, code: startB.body.devCode })).status, 200);
  check('una identidad de otra cuenta no se puede vincular a un celular y el codigo sigue sirviendo');

  // 8) Un celular tiene una sola cuenta de Google
  const third = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', 'g3-' + suffix() + suffix()) });
  assert.equal(third.body.status, 'phone_required');
  const conflicting = await otp('/v1/auth', phoneA, { linkToken: third.body.linkToken });
  assert.equal(conflicting.status, 409);
  assert.equal(conflicting.body.error.code, 'identity_conflict');
  check('un celular no acepta una segunda cuenta de Google');
  env.requireVerifiedPhone = false;

  // 9) Vinculos y tokens que no valen
  const tampered = await otp('/v1/auth', phoneB, { linkToken: gate.body.linkToken + 'x' });
  assert.equal(tampered.body.error.code, 'link_token_invalid');
  const old = signLinkToken({ provider: 'apple', subject: 'a-viejo', email: null, firstName: null, lastName: null }, now() - 3600);
  assert.equal((await otp('/v1/auth', phoneB, { linkToken: old })).body.error.code, 'link_token_invalid');
  const wrongAud = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', 'x-' + suffix(), { aud: 'otra.apps.googleusercontent.com' }) });
  assert.equal(wrongAud.status, 401);
  const expiredToken = await call('/v1/auth/social', '', { provider: 'apple', idToken: token('apple', 'y-' + suffix(), { exp: now() - 3600 }) });
  assert.equal(expiredToken.body.error.code, 'social_token_expired');
  const forgedHead = b64({ alg: 'RS256', kid: 'movi-test' });
  const forgedBody = b64({ iss: 'https://appleid.apple.com', aud: 'ar.movi.app', sub: aSub, exp: now() + 300 });
  const forged = forgedHead + '.' + forgedBody + '.' + Buffer.from('firma-falsa').toString('base64url');
  assert.equal((await call('/v1/auth/social', '', { provider: 'apple', idToken: forged })).status, 401);
  assert.equal((await call('/v1/auth/social', '', { provider: 'twitter', idToken: 'x'.repeat(30) })).status, 400);
  check('el vinculo adulterado o vencido y los tokens con audiencia, vencimiento o firma incorrectos se rechazan');

  // 10) Borrado: la identidad se va con la cuenta del ultimo modo
  assert.equal((await call('/v1/me', again.body.token, undefined, 'DELETE')).status, 200);
  const afterRider = await identity(gSub);
  assert.equal(afterRider?.user_id, null);
  assert.equal(afterRider?.driver_account_id, driver1.body.account.id);
  assert.equal((await call('/v1/driver/me', driver1.body.token, undefined, 'DELETE')).status, 200);
  assert.equal(await identity(gSub), undefined);
  check('al borrar las cuentas de los dos modos tambien se borra la identidad de Google');
} finally {
  env.requireVerifiedPhone = false;
  for (const phone of phones) {
    await db()`delete from drivers where phone = ${phone} and not is_simulated`;
    await db()`delete from users where phone = ${phone}`;
    await db()`delete from driver_accounts where phone = ${phone}`;
    await db()`delete from otp_codes where phone = ${phone}`;
  }
  await db()`delete from users where id in (select user_id from auth_identities where subject = any(${subjects}::text[]))`;
  await db()`delete from driver_accounts where id in (select driver_account_id from auth_identities where subject = any(${subjects}::text[]))`;
  await db()`delete from auth_identities where subject = any(${subjects}::text[]) or (user_id is null and driver_account_id is null)`;
}
console.log('social: ' + passed + ' comprobaciones OK');
