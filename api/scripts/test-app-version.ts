import assert from 'node:assert/strict';
import {call,passenger,driver,cleanup,api,sql} from './lib/qa.js';
import {env} from '../src/env.js';

/** Actualización obligatoria: con APP_MIN_VERSION una app vieja recibe 426 en la API de las apps y nada más. */
let n=0;const ok=(s:string)=>console.log(`VERSION ${++n}: ${s}`);
const v=(version:string)=>({'X-MOVI-App-Version':version});
const saved={min:env.appMinVersion,latest:env.appLatestVersion,store:env.appStoreUrl};
try{
 const p=await passenger(),d=await driver('approved');

 // 1. Sin versión mínima no se exige nada, ni siquiera a una versión muy vieja
 assert.equal(env.appMinVersion,'');
 assert.equal((await call('/v1/rides/active',p.token,undefined,'GET',v('0.0.1'))).status,200);
 const none=await call('/v1/app/config','',undefined,'GET');
 assert.equal(none.status,200);assert.deepEqual(none.body,{minVersion:null,latestVersion:null,storeUrl:null});
 ok('sin APP_MIN_VERSION nada se bloquea y la configuración pública lo dice (todo nulo)');

 // 2. Con una versión mínima, solo las menores reciben 426; se compara número por número
 env.appMinVersion='1.2.0';env.appLatestVersion='1.3.0';env.appStoreUrl='https://apps.apple.com/ar/app/id1';
 for(const old of ['0.9.9','1.1.99','1.0.0']){
  const r=await call('/v1/rides/active',p.token,undefined,'GET',v(old));
  assert.equal(r.status,426,old);assert.equal(r.body.error.code,'upgrade_required');assert.match(r.body.error.message,/Actualiz/);
 }
 for(const fine of ['1.2.0','1.2.1','1.10.0','2.0.0']){
  assert.equal((await call('/v1/rides/active',p.token,undefined,'GET',v(fine))).status,200,fine);
 }
 ok('0.9.9, 1.1.99 y 1.0.0 reciben 426 upgrade_required; 1.2.0, 1.2.1, 1.10.0 y 2.0.0 pasan (no se compara como texto)');

 // 3. Lo desconocido no se bloquea: builds anteriores sin la cabecera, o una cabecera ilegible
 assert.equal((await call('/v1/rides/active',p.token,undefined,'GET')).status,200);
 for(const junk of ['abc','1.2','1.2.0-beta','','v1.0.0','1.0.0.0'])assert.equal((await call('/v1/rides/active',p.token,undefined,'GET',v(junk))).status,200,junk||'(vacía)');
 ok('sin cabecera o con una cabecera ilegible no se bloquea (las builds anteriores no la mandan)');

 // 4. Alcanza a todas las rutas de las apps, antes de la sesión y sin efectos
 const old=v('1.0.0');
 assert.equal((await call('/v1/driver/state',d.token,undefined,'GET',old)).status,426);
 assert.equal((await call('/v1/me',p.token,undefined,'GET',old)).status,426);
 assert.equal((await call('/v1/auth/otp/start','',{phone:'11 0000 0099'},'POST',old)).status,426);
 assert.equal((await call('/v1/driver/auth/otp/start','',{phone:'11 0000 0099'},'POST',old)).status,426);
 assert.equal((await call('/v1/drivers/nearby?lat=-27.48&lng=-55.11','',undefined,'GET',old)).status,426);
 const before=(await sql`select count(*)::int c from rides where rider_id=${p.id}`)[0]!.c;
 assert.equal((await call('/v1/rides',p.token,{quoteId:'00000000-0000-4000-8000-000000000000',rideType:'auto',paymentMethod:'cash'},'POST',old)).status,426);
 assert.equal((await sql`select count(*)::int c from rides where rider_id=${p.id}`)[0]!.c,before);
 ok('pasajero, conductor, ingreso y mapa dan 426 con la versión vieja, sin tocar nada (no se crea el viaje)');

 // 5. Lo que nunca se bloquea: configuración, salud, proveedores y panel de operación
 assert.equal((await call('/v1/app/config','',undefined,'GET',old)).status,200);
 assert.equal((await call('/health','',undefined,'GET',old)).status,200);
 assert.equal((await call('/','',undefined,'GET',old)).status,200);
 for(const path of ['/v1/webhooks/mercadopago','/v1/webhooks/twilio/status','/v1/ops/auth/session','/v1/ops/queue','/v1/private-documents/x'])assert.notEqual((await call(path,'',{},'POST',old)).status,426,path);
 const cfg=await call('/v1/app/config','',undefined,'GET',old);
 assert.deepEqual(cfg.body,{minVersion:'1.2.0',latestVersion:'1.3.0',storeUrl:'https://apps.apple.com/ar/app/id1'});
 assert.deepEqual(Object.keys(cfg.body).sort(),['latestVersion','minVersion','storeUrl']);
 ok('la configuración, la salud, los proveedores y el panel de operación no se bloquean; la configuración solo expone versión mínima, última y enlace');

 // 6. El navegador (versión web de pruebas) puede mandar las cabeceras nuevas
 const pre=await api.request('/v1/rides/active',{method:'OPTIONS',headers:{Origin:'http://localhost:8083','Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization,x-movi-app-version,x-movi-platform'}});
 assert.equal(pre.status,204);
 const allowed=(pre.headers.get('access-control-allow-headers')??'').toLowerCase();
 assert.ok(allowed.includes('x-movi-app-version')&&allowed.includes('x-movi-platform')&&allowed.includes('authorization'));
 const blocked=await api.request('/v1/rides/active',{method:'OPTIONS',headers:{Origin:'https://evil.example','Access-Control-Request-Method':'GET'}});
 assert.ok(blocked.status===403||!blocked.headers.get('access-control-allow-origin'));
 ok('la solicitud previa del navegador con las cabeceras de versión se acepta, y un origen ajeno sigue sin permiso');

 // 7. Al bajar o quitar el mínimo, la app vieja vuelve a funcionar enseguida
 env.appMinVersion='1.0.0';
 assert.equal((await call('/v1/rides/active',p.token,undefined,'GET',old)).status,200);
 env.appMinVersion='';
 assert.equal((await call('/v1/rides/active',p.token,undefined,'GET',v('0.0.1'))).status,200);
 ok('bajar o quitar APP_MIN_VERSION deja de bloquear sin reiniciar nada');
}finally{
 env.appMinVersion=saved.min;env.appLatestVersion=saved.latest;env.appStoreUrl=saved.store;
 await cleanup();
}
console.log(`${n} grupos VERSION OK; solo movi_test, sin proveedores reales.`);
