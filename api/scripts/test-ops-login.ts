import assert from 'node:assert/strict';
import {createSign,generateKeyPairSync} from 'node:crypto';
import {sql,call,cleanup,owned,fixture} from './lib/qa.js';
import {env} from '../src/env.js';
import {readEnvironment} from '../src/config/environment.js';
import {setJwksFetcherForTests} from '../src/services/social.js';

/** Ingreso real de operadores con Google (OPS_LOGIN_ENABLED): configuración estricta, ID de cliente propio, token reciente y lista exacta. */
let n=0;const ok=(s:string)=>console.log(`OPSLOGIN ${++n}: ${s}`);
const path='/v1/ops/auth/social';
const opsAud='111111111111-opspanelweb.apps.googleusercontent.com',appAud='222222222222-iosappclient.apps.googleusercontent.com';
const SUB='1'+String(Math.floor(Math.random()*1e15)).padStart(15,'0'),OTHER='9'+String(Math.floor(Math.random()*1e15)).padStart(15,'0');
const nonce='nonce-de-prueba-'+fixture;
const keys=generateKeyPairSync('rsa',{modulusLength:2048});
const b64=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url');
function mint(o:{aud?:string;sub?:string;nonce?:string;ageS?:number}={}){
 const now=Math.floor(Date.now()/1000),iat=now-(o.ageS??1);
 const data=b64({alg:'RS256',kid:'qa-ops'})+'.'+b64({iss:'https://accounts.google.com',aud:o.aud??opsAud,sub:o.sub??SUB,nonce:o.nonce??nonce,email:'operador@example.com',email_verified:true,iat,exp:now+3000});
 return data+'.'+createSign('RSA-SHA256').update(data).sign(keys.privateKey).toString('base64url');
}
const identities=(role:string,sub=SUB)=>JSON.stringify([{provider:'google',subject:sub,role}]);
const saved={enabled:env.opsLoginEnabled,ids:env.opsLoginIdentities,aud:[...env.opsGoogleClientIds],minutes:env.opsSessionMinutes,google:[...env.social.googleClientIds],boot:env.opsTestBootstrap,test:env.opsTestIdentities};
try{
 // 1. Apagado por defecto
 assert.equal((await call(path,'',{provider:'google',idToken:'x'.repeat(30),nonce})).status,503);
 ok('apagado por defecto: 503 ops_login_disabled');

 // 2. Configuración estricta
 const good={MOVI_ENV:'test',OPS_LOGIN_ENABLED:'true',OPS_GOOGLE_CLIENT_IDS:opsAud,OPS_LOGIN_IDENTITIES:identities('admin')};
 assert.equal(readEnvironment(good).opsLoginEnabled,true);
 assert.equal(readEnvironment({MOVI_ENV:'test'}).opsLoginEnabled,false);
 for(const [why,extra] of Object.entries({
  'fuera de producción o pruebas':{MOVI_ENV:'development'},
  'sin ID de cliente del panel':{OPS_GOOGLE_CLIENT_IDS:''},
  'ID de cliente inválido':{OPS_GOOGLE_CLIENT_IDS:'cualquiera'},
  'JSON inválido':{OPS_LOGIN_IDENTITIES:'{'},
  'lista vacía':{OPS_LOGIN_IDENTITIES:'[]'},
  'más de diez':{OPS_LOGIN_IDENTITIES:JSON.stringify(Array.from({length:11},(_,i)=>({provider:'google',subject:String(10000+i),role:'viewer'})))},
  'proveedor apple':{OPS_LOGIN_IDENTITIES:JSON.stringify([{provider:'apple',subject:'12345',role:'admin'}])},
  'identificador que no es numérico':{OPS_LOGIN_IDENTITIES:JSON.stringify([{provider:'google',subject:'persona@gmail.com',role:'admin'}])},
  'rol inválido':{OPS_LOGIN_IDENTITIES:identities('superadmin')},
  'identidad repetida':{OPS_LOGIN_IDENTITIES:JSON.stringify([{provider:'google',subject:'12345',role:'viewer'},{provider:'google',subject:'12345',role:'admin'}])},
  'sesión demasiado corta':{OPS_SESSION_MINUTES:'5'},
  'sesión demasiado larga':{OPS_SESSION_MINUTES:'9999'},
 }))assert.throws(()=>readEnvironment({...good,...extra}),Error,why);
 ok('la configuración rechaza lo inseguro (modo, audiencias, JSON, apple, correo en vez de identificador, repetidas, vigencias)');

 // 3. Habilitado: ingreso correcto con una sesión corta del rol de la lista
 setJwksFetcherForTests(async()=>({keys:[{...keys.publicKey.export({format:'jwk'}),kid:'qa-ops',kty:'RSA'}]}));
 env.opsLoginEnabled=true;env.opsGoogleClientIds=[opsAud];env.opsLoginIdentities=identities('reviewer');env.opsSessionMinutes=30;env.social.googleClientIds=[appAud];
 const login=await call(path,'',{provider:'google',idToken:mint(),nonce});
 assert.equal(login.status,200);owned.ops.push(login.body.account.id);
 assert.equal(login.body.account.role,'reviewer');assert.equal(login.body.expiresIn,1800);
 const me=await call('/v1/ops/me',login.body.token,undefined,'GET');assert.equal(me.status,200);assert.equal(me.body.account.role,'reviewer');
 const [session]=await sql`select extract(epoch from (expires_at-now()))::int as left_s from operation_sessions where account_id=${login.body.account.id} order by expires_at desc limit 1`;
 assert.ok(Number(session!.left_s)>1700&&Number(session!.left_s)<=1800,'la sesión dura lo configurado');
 const [audit]=await sql`select count(*)::int as c from operation_audit where actor_id=${login.body.account.id} and action='operator.login'`;assert.equal(audit!.c,1);
 assert.equal((await call('/v1/ops/audit',login.body.token,undefined,'GET')).status,403);
 ok('ingreso con Google: sesión corta con el rol de la lista, auditada, y un revisor no ve la auditoría');

 // 4. Lo que no debe pasar
 assert.equal((await call(path,'',{provider:'google',idToken:mint({aud:appAud}),nonce})).status,401);
 ok('un token emitido para el ID de cliente de la app móvil no sirve para operación');
 assert.equal((await call(path,'',{provider:'google',idToken:mint()})).status,400);
 assert.equal((await call(path,'',{provider:'google',idToken:mint({nonce:'corto'}),nonce:'corto'})).status,400);
 assert.equal((await call(path,'',{provider:'google',idToken:mint({nonce:'otro-nonce-distinto-1234'}),nonce})).status,401);
 ok('el nonce es obligatorio, de largo suficiente y debe coincidir con el del token');
 const old=await call(path,'',{provider:'google',idToken:mint({ageS:600}),nonce});
 assert.equal(old.status,401);assert.equal(old.body.error.code,'social_token_expired');
 ok('un token de más de cinco minutos se rechaza aunque no haya vencido');
 const before=await sql`select count(*)::int as c from operation_accounts where label like 'google:%'`;
 assert.equal((await call(path,'',{provider:'google',idToken:mint({sub:OTHER}),nonce})).status,403);
 const after=await sql`select count(*)::int as c from operation_accounts where label like 'google:%'`;assert.equal(after[0]!.c,before[0]!.c);
 ok('una identidad que no está en la lista recibe 403 y no crea ninguna cuenta');
 assert.equal((await call(path,'',{provider:'apple',idToken:mint(),nonce})).status,400);
 ok('Apple no se acepta para operación');

 // 5. El rol sale de la lista en cada ingreso; deshabilitar corta el acceso
 env.opsLoginIdentities=identities('admin');
 const again=await call(path,'',{provider:'google',idToken:mint(),nonce});assert.equal(again.status,200);assert.equal(again.body.account.id,login.body.account.id);assert.equal(again.body.account.role,'admin');
 assert.equal((await call('/v1/ops/audit',again.body.token,undefined,'GET')).status,200);
 ok('al volver a entrar se usa el mismo operador con el rol nuevo de la lista');
 await sql`update operation_accounts set disabled_at=now() where id=${login.body.account.id}`;
 assert.equal((await call(path,'',{provider:'google',idToken:mint(),nonce})).status,403);
 assert.equal((await call('/v1/ops/me',again.body.token,undefined,'GET')).status,401);
 ok('un operador deshabilitado no entra y sus sesiones dejan de valer');

 // 6. El ensayo local sigue funcionando y no depende del ingreso real
 env.opsLoginEnabled=false;env.opsTestBootstrap=true;env.social.googleClientIds=[opsAud];env.opsTestIdentities=JSON.stringify([{provider:'google',subject:SUB,role:'viewer'}]);
 const testLogin=await call(path,'',{provider:'google',idToken:mint()});assert.equal(testLogin.status,200);owned.ops.push(testLogin.body.account.id);
 ok('el mecanismo de ensayo (OPS_TEST_BOOTSTRAP) no cambió');
}finally{
 env.opsLoginEnabled=saved.enabled;env.opsLoginIdentities=saved.ids;env.opsGoogleClientIds=saved.aud;env.opsSessionMinutes=saved.minutes;env.social.googleClientIds=saved.google;env.opsTestBootstrap=saved.boot;env.opsTestIdentities=saved.test;
 await cleanup();setJwksFetcherForTests(null);
}
console.log(`${n} grupos OPSLOGIN OK; solo movi_test, sin proveedores reales.`);
