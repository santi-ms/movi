import assert from 'node:assert/strict';
import {randomUUID,createHmac} from 'node:crypto';
import {sql,api,call,passenger,driver,ride,operator,cleanup} from './lib/qa.js';
import {env} from '../src/env.js';
import {sealToken,openToken} from '../src/lib/seal.js';
import {sha256} from '../src/lib/crypto.js';
import {currentOrNewOffer} from '../src/services/dispatch.js';

/** Cobro con Mercado Pago repartido (modelo Marketplace): conexión OAuth del conductor, cobro con su token y comisión, despacho y borrado. */
let n=0;const ok=(s:string)=>console.log(`MPSPLIT ${++n}: ${s}`);
const saved={app:env.mpAppId,secret:env.mpClientSecret,token:env.mpAccessToken,hook:env.mpWebhookSecret,base:env.publicBaseUrl};
const previous=globalThis.fetch;
type Seen={url:string;auth:string;body:any};
let oauthCalls:Seen[]=[],prefCalls:Seen[]=[];
let nextOauth:()=>Response=()=>Response.json({access_token:'APP_USR-access-'+randomUUID(),refresh_token:'TG-refresh-'+randomUUID(),user_id:777001,expires_in:15552000});
let payment:any;
globalThis.fetch=async(input,init)=>{
 const url=String(input);const auth=new Headers(init?.headers).get('Authorization')??'';const body=init?.body?JSON.parse(String(init.body)):null;
 if(url==='https://api.mercadopago.com/oauth/token'){oauthCalls.push({url,auth,body});return nextOauth();}
 if(url==='https://api.mercadopago.com/checkout/preferences'){prefCalls.push({url,auth,body});return Response.json({id:randomUUID(),init_point:'https://www.mercadopago.com.ar/checkout/v1/redirect?pref='+randomUUID()});}
 if(url.startsWith('https://api.mercadopago.com/v1/payments/'))return Response.json(payment);
 return previous(input,init);
};
const ORIGIN={lat:-27.4862,lng:-55.1196};
const PLAZA={...ORIGIN,title:'Plaza San Martín',address:null},TERMINAL={lat:-27.4765,lng:-55.1335,title:'Terminal',address:null};
const stateOf=(url:string)=>new URL(url).searchParams.get('state')!;
const connect=async(d:{id:string;token:string})=>{const u=await call('/v1/driver/mp/oauth/url',d.token);assert.equal(u.status,200);return {state:stateOf(u.body.url),url:u.body.url as string};};
const callback=(code:string,state:string)=>api.request(`/v1/mp/oauth/callback?code=${code}&state=${state}`);
const reset=async(ids:string[])=>{await sql`update rides set status='canceled',canceled_at=now(),canceled_by='system',offer_driver_id=null,offer_expires_at=null where rider_id=any(${ids}::uuid[]) and status in('searching','accepted','arrived','in_progress')`;};
const online=async(d:{driverId:string},dLat=0)=>{await sql`update drivers set is_online=true,last_lat=${ORIGIN.lat+dLat},last_lng=${ORIGIN.lng},location_at=now(),app_seen_at=now() where id=${d.driverId}`;};
const offline=async(d:{driverId:string})=>{await sql`update drivers set is_online=false where id=${d.driverId}`;};
try{
 const a=await operator('admin'),u=await passenger(),A=await driver('approved'),B=await driver('approved'),P=await driver('pending');
 env.mpAccessToken='platform-token-synthetic';env.mpWebhookSecret=randomUUID();env.publicBaseUrl='https://api.example.test';

 // 1. Sin MP_APP_ID el reparto está apagado y no se puede conectar
 env.mpAppId='';env.mpClientSecret='';
 assert.equal((await call('/v1/driver/mp/oauth/url',A.token)).status,501);
 const off=await call('/v1/driver/mp/status',A.token,undefined,'GET');
 assert.equal(off.status,200);assert.deepEqual([off.body.configured,off.body.connected],[false,false]);
 ok('sin MP_APP_ID: conectar responde 501 y el estado dice que no está configurado');

 // 2. Permisos
 env.mpAppId='1234567890';env.mpClientSecret='secret-synthetic-0001';
 assert.equal((await call('/v1/driver/mp/oauth/url','')).status,401);
 assert.equal((await call('/v1/driver/mp/oauth/url',u.token)).status,401);
 assert.equal((await call('/v1/driver/mp/status','',undefined,'GET')).status,401);
 assert.equal((await call('/v1/driver/mp','',undefined,'DELETE')).status,401);
 const pend=await call('/v1/driver/mp/oauth/url',P.token);assert.ok(pend.status>=400&&pend.status<500);
 ok('sin sesión, con sesión de pasajero o con una cuenta de conductor sin aprobar no se puede conectar');

 // 3. El enlace de autorización: parámetros exactos y state guardado con hash
 const first=await connect(A);
 const link=new URL(first.url);
 assert.equal(link.origin+link.pathname,'https://auth.mercadopago.com.ar/authorization');
 assert.equal(link.searchParams.get('client_id'),'1234567890');assert.equal(link.searchParams.get('response_type'),'code');assert.equal(link.searchParams.get('platform_id'),'mp');
 assert.equal(link.searchParams.get('redirect_uri'),'https://api.example.test/v1/mp/oauth/callback');assert.ok(first.state.length>=30);
 assert.equal((await sql`select count(*)::int c from mp_oauth_states where state_hash=${sha256(first.state)}`)[0]!.c,1);
 assert.equal((await sql`select count(*)::int c from mp_oauth_states where state_hash=${first.state}`)[0]!.c,0);
 const second=await connect(A);
 assert.notEqual(second.state,first.state);
 assert.equal((await sql`select count(*)::int c from mp_oauth_states where driver_account_id=${A.id}`)[0]!.c,1);
 assert.equal((await callback('codigo-de-prueba-1',first.state)).status,400);
 ok('el enlace lleva client_id, redirect_uri y un state aleatorio guardado solo con hash; pedir otro invalida el anterior');

 // 4. La vuelta de Mercado Pago valida todo antes de hablar con Mercado Pago
 oauthCalls=[];
 for(const q of ['error=access_denied&state='+second.state,'state='+second.state,'code=codigo-de-prueba-1','code=codigo-de-prueba-1&state=corto','code=%3Cscript%3E&state='+second.state]){
  const r=await api.request('/v1/mp/oauth/callback?'+q);assert.equal(r.status,400,q);
 }
 assert.equal((await callback('codigo-de-prueba-1','x'.repeat(30))).status,400);
 assert.equal(oauthCalls.length,0);
 ok('error, falta de código o de state, formatos raros y un state desconocido dan 400 sin consultar a Mercado Pago');

 // 5. Conexión: tokens cifrados, state de un solo uso, el estado nunca muestra tokens
 const good=await callback('codigo-de-prueba-2',second.state);
 assert.equal(good.status,200);assert.match(await good.text(),/Mercado Pago conectado/);
 assert.equal(oauthCalls.length,1);const oc=oauthCalls[0]!.body;
 assert.deepEqual([oc.client_id,oc.client_secret,oc.code,oc.redirect_uri,oc.grant_type],['1234567890','secret-synthetic-0001','codigo-de-prueba-2','https://api.example.test/v1/mp/oauth/callback','authorization_code']);
 const [saved1]=await sql`select mp_user_id,access_token_enc,refresh_token_enc,expires_at from driver_mp_accounts where driver_account_id=${A.id}`;
 assert.equal(saved1!.mp_user_id,'777001');assert.ok(!String(saved1!.access_token_enc).includes('APP_USR'));assert.ok(openToken(saved1!.access_token_enc as string).startsWith('APP_USR-access-'));assert.ok(openToken(saved1!.refresh_token_enc as string).startsWith('TG-refresh-'));
 assert.equal((await callback('codigo-de-prueba-2',second.state)).status,400);
 const st=await call('/v1/driver/mp/status',A.token,undefined,'GET');
 assert.deepEqual([st.body.configured,st.body.connected,st.body.account],[true,true,'…7001']);assert.equal(JSON.stringify(st.body).includes('APP_USR'),false);
 assert.notEqual(sealToken('igual'),sealToken('igual'));
 ok('el conductor conecta: los tokens se guardan cifrados (AES-GCM distinto cada vez), el state se usa una sola vez y el estado no muestra tokens');

 // 6. Una cuenta de Mercado Pago no se conecta a dos conductores; un error de Mercado Pago no deja nada a medias
 const dup=await connect(B);const rd=await callback('codigo-de-prueba-3',dup.state);
 assert.equal(rd.status,409);assert.equal((await sql`select count(*)::int c from driver_mp_accounts where driver_account_id=${B.id}`)[0]!.c,0);
 nextOauth=()=>new Response('{}',{status:500});const bad=await connect(B);
 assert.equal((await callback('codigo-de-prueba-4',bad.state)).status,502);assert.equal((await sql`select count(*)::int c from driver_mp_accounts where driver_account_id=${B.id}`)[0]!.c,0);
 nextOauth=()=>Response.json({access_token:'corto',refresh_token:'x',user_id:'abc',expires_in:-1});const junk=await connect(B);
 assert.equal((await callback('codigo-de-prueba-5',junk.state)).status,502);
 nextOauth=()=>Response.json({access_token:'APP_USR-access-'+randomUUID(),refresh_token:'TG-refresh-'+randomUUID(),user_id:777001,expires_in:15552000});
 ok('la misma cuenta de Mercado Pago en dos conductores da 409; una falla o una respuesta rara de Mercado Pago no conecta nada');

 // 7. Desconectar: no con un viaje de Mercado Pago en curso o sin cobrar
 const live=await ride(u.id,A.driverId,'accepted',{method:'mercadopago'});
 const blockDel=await call('/v1/driver/mp',A.token,undefined,'DELETE');assert.equal(blockDel.status,409);assert.equal(blockDel.body.error.code,'mp_ride_pending');
 await sql`update rides set status='completed',completed_at=now() where id=${live}`;
 assert.equal((await call('/v1/driver/mp',A.token,undefined,'DELETE')).status,409); // completado pero sin cobrar
 await sql`update rides set payment_status='paid',paid_amount=1200,paid_at=now() where id=${live}`;
 assert.equal((await call('/v1/driver/mp',A.token,undefined,'DELETE')).status,200);
 assert.equal((await call('/v1/driver/mp/status',A.token,undefined,'GET')).body.connected,false);
 const again=await connect(A);assert.equal((await callback('codigo-de-prueba-6',again.state)).status,200);
 ok('desconectar se rechaza con un viaje de Mercado Pago en curso o sin cobrar (409) y se permite cuando todo está cobrado; se puede reconectar');

 // 8. Cobro con el token del conductor y la comisión de MOVI sobre la tarifa (la propina va entera al conductor)
 const rule=await call('/v1/ops/commission-rules',a.token,{effectiveAt:new Date(Date.now()-60000).toISOString(),commissionBps:1000,reason:'QA comisión temporal explícita'});assert.equal(rule.status,201);
 const [conn]=await sql`select access_token_enc from driver_mp_accounts where driver_account_id=${A.id}`;const aToken=openToken(conn!.access_token_enc as string);
 const rid=await ride(u.id,A.driverId,'completed',{fare:1200,tip:100,method:'mercadopago'});
 prefCalls=[];
 const pays=await Promise.all(Array.from({length:6},()=>call(`/v1/rides/${rid}/pay/mercadopago`,u.token)));
 assert.equal(prefCalls.length,1);assert.ok(pays.some(r=>r.status===200&&String(r.body.url).startsWith('https://')));
 const pc=prefCalls[0]!;
 assert.equal(pc.auth,`Bearer ${aToken}`);assert.notEqual(pc.auth,`Bearer ${env.mpAccessToken}`);
 assert.equal(pc.body.marketplace,'1234567890');assert.equal(pc.body.marketplace_fee,120);assert.equal(pc.body.items[0].unit_price,1300);assert.equal(pc.body.external_reference,rid);
 assert.equal(pc.body.notification_url,'https://api.example.test/v1/webhooks/mercadopago');
 const [co]=await sql`select marketplace_fee_cents,collector_mp_user_id,amount from payment_checkouts where ride_id=${rid}`;
 assert.deepEqual([co!.marketplace_fee_cents,co!.collector_mp_user_id,Number(co!.amount)],[12000,'777001',1300]);
 ok('el cobro se crea con el token DEL CONDUCTOR (no el de MOVI), con marketplace_fee = 10 % de la tarifa ($120 de $1.200; la propina de $100 no paga comisión) y una sola vez aunque lleguen 6 pedidos a la vez');

 // 9. El webhook confirma el pago completo (tarifa + propina)
 const pid='qa'+randomUUID().replaceAll('-','');
 payment={id:pid,status:'approved',external_reference:rid,transaction_amount:1300,currency_id:'ARS',date_last_updated:new Date().toISOString()};
 const hook=async()=>{const ts=String(Math.floor(Date.now()/1000)),requestId=randomUUID(),v1=createHmac('sha256',env.mpWebhookSecret).update(`id:${pid};request-id:${requestId};ts:${ts};`).digest('hex');
  const r=await api.request(`/v1/webhooks/mercadopago?data.id=${pid}`,{method:'POST',headers:{'Content-Type':'application/json','x-signature':`ts=${ts},v1=${v1}`,'x-request-id':requestId},body:JSON.stringify({type:'payment',data:{id:pid}})});return r.status;};
 assert.equal(await hook(),200);
 const [paid]=await sql`select payment_status,paid_amount from rides where id=${rid}`;assert.deepEqual([paid!.payment_status,Number(paid!.paid_amount)],['paid',1300]);
 ok('el webhook firmado confirma el pago por el total y el viaje queda pagado');

 // 10. Conductor sin Mercado Pago: se rechaza y no queda un cobro colgado
 const rB=await ride(u.id,B.driverId,'completed',{fare:900,tip:0,method:'mercadopago'});prefCalls=[];
 const noMp=await call(`/v1/rides/${rB}/pay/mercadopago`,u.token);
 assert.equal(noMp.status,409);assert.equal(noMp.body.error.code,'driver_mp_missing');assert.equal(prefCalls.length,0);
 assert.equal((await sql`select count(*)::int c from payment_checkouts where ride_id=${rB}`)[0]!.c,0);
 ok('si el conductor no tiene Mercado Pago conectado el cobro responde 409 driver_mp_missing, sin llamar a Mercado Pago y sin dejar un cobro en preparación');

 // 11. Renovación del token
 await sql`update driver_mp_accounts set expires_at=now()+interval '1 day' where driver_account_id=${A.id}`;
 const [oldRow]=await sql`select refresh_token_enc from driver_mp_accounts where driver_account_id=${A.id}`;const oldRefresh=openToken(oldRow!.refresh_token_enc as string);
 const r2=await ride(u.id,A.driverId,'completed',{fare:1000,tip:0,method:'mercadopago'});oauthCalls=[];prefCalls=[];
 assert.equal((await call(`/v1/rides/${r2}/pay/mercadopago`,u.token)).status,200);
 assert.equal(oauthCalls.length,1);assert.deepEqual([oauthCalls[0]!.body.grant_type,oauthCalls[0]!.body.refresh_token],['refresh_token',oldRefresh]);
 const [newRow]=await sql`select access_token_enc,refreshed_at,expires_at from driver_mp_accounts where driver_account_id=${A.id}`;
 assert.ok(newRow!.refreshed_at);assert.equal(prefCalls[0]!.auth,`Bearer ${openToken(newRow!.access_token_enc as string)}`);assert.ok(new Date(newRow!.expires_at as string).getTime()>Date.now()+30*86400e3);
 // si no se puede renovar pero el token todavía sirve, se usa; si ya venció, el conductor tiene que reconectar
 await sql`update driver_mp_accounts set expires_at=now()+interval '1 day' where driver_account_id=${A.id}`;nextOauth=()=>new Response('{}',{status:500});
 const r3=await ride(u.id,A.driverId,'completed',{fare:1000,tip:0,method:'mercadopago'});assert.equal((await call(`/v1/rides/${r3}/pay/mercadopago`,u.token)).status,200);
 await sql`update driver_mp_accounts set expires_at=now()-interval '1 day' where driver_account_id=${A.id}`;
 const r4=await ride(u.id,A.driverId,'completed',{fare:1000,tip:0,method:'mercadopago'});const exp=await call(`/v1/rides/${r4}/pay/mercadopago`,u.token);
 assert.equal(exp.status,409);assert.equal(exp.body.error.code,'driver_mp_expired');assert.equal((await sql`select count(*)::int c from payment_checkouts where ride_id=${r4}`)[0]!.c,0);
 nextOauth=()=>Response.json({access_token:'APP_USR-access-'+randomUUID(),refresh_token:'TG-refresh-'+randomUUID(),user_id:777001,expires_in:15552000});
 await sql`update driver_mp_accounts set expires_at=now()+interval '100 days' where driver_account_id=${A.id}`;
 ok('el token se renueva cuando faltan menos de 7 días y el cobro usa el nuevo; si la renovación falla pero el token sirve se usa, y si venció pide reconectar (409) sin dejar cobros colgados');

 // 12. Sin reparto (MP_APP_ID vacío) el cobro sigue siendo el de una sola cuenta, como antes
 const keepApp=env.mpAppId,keepSecret=env.mpClientSecret;env.mpAppId='';env.mpClientSecret='';
 const r5=await ride(u.id,B.driverId,'completed',{fare:800,tip:0,method:'mercadopago'});prefCalls=[];
 assert.equal((await call(`/v1/rides/${r5}/pay/mercadopago`,u.token)).status,200);
 assert.equal(prefCalls[0]!.auth,`Bearer ${env.mpAccessToken}`);assert.equal('marketplace' in prefCalls[0]!.body,false);assert.equal('marketplace_fee' in prefCalls[0]!.body,false);
 env.mpAppId=keepApp;env.mpClientSecret=keepSecret;
 ok('sin MP_APP_ID el cobro entra a la cuenta de MOVI, sin campos de reparto');

 // 13. Despacho: un viaje de Mercado Pago solo se ofrece a conductores conectados y el más cercano sin conexión no lo frena
 const C=await driver('approved'),D=await driver('approved'),p2=await passenger();
 await sql`insert into driver_mp_accounts(driver_account_id,mp_user_id,access_token_enc,refresh_token_enc,expires_at) values(${D.id},'777002',${sealToken('APP_USR-d')},${sealToken('TG-d')},now()+interval '100 days')`;
 await offline(A);await offline(B);await online(C);await online(D,0.002);
 const mp1=await ride(p2.id,null,'searching',{method:'mercadopago'});
 assert.equal(await currentOrNewOffer(C.driverId),null);assert.equal((await currentOrNewOffer(D.driverId))?.rideId,mp1);
 await reset([p2.id]);
 const cash1=await ride(p2.id,null,'searching',{method:'cash'});assert.equal((await currentOrNewOffer(C.driverId))?.rideId,cash1);await reset([p2.id]);
 ok('un viaje de Mercado Pago no se le ofrece al conductor sin conexión aunque esté más cerca (le toca al conectado) y el de efectivo sigue yendo al más cercano');

 // 14. El pedido avisa enseguida si nadie cerca puede cobrar con Mercado Pago
 const quote=async()=>(await call('/v1/quotes',p2.token,{origin:PLAZA,destination:TERMINAL})).body.id as string;
 await offline(D);await online(C);
 const noDrivers=await call('/v1/rides',p2.token,{quoteId:await quote(),rideType:'auto',paymentMethod:'mercadopago'});
 assert.equal(noDrivers.status,409);assert.equal(noDrivers.body.error.code,'no_mp_drivers');
 const cashOk=await call('/v1/rides',p2.token,{quoteId:await quote(),rideType:'auto',paymentMethod:'cash'});assert.equal(cashOk.status,201);await reset([p2.id]);
 await online(D,0.002);
 const mpOk=await call('/v1/rides',p2.token,{quoteId:await quote(),rideType:'auto',paymentMethod:'mercadopago'});assert.equal(mpOk.status,201);await reset([p2.id]);
 ok('pedir con Mercado Pago sin conductores conectados cerca da 409 no_mp_drivers (el efectivo no) y con uno conectado se crea el viaje');

 // 15. Al eliminar la cuenta del conductor se borra su conexión
 assert.equal((await call('/v1/driver/me',A.token,undefined,'DELETE')).status,200);
 assert.equal((await sql`select count(*)::int c from driver_mp_accounts where driver_account_id=${A.id}`)[0]!.c,0);
 ok('al eliminar la cuenta del conductor se borran sus tokens de Mercado Pago');
}finally{
 globalThis.fetch=previous;
 Object.assign(env,{mpAppId:saved.app,mpClientSecret:saved.secret,mpAccessToken:saved.token,mpWebhookSecret:saved.hook,publicBaseUrl:saved.base});
 await cleanup();
}
console.log(`${n} grupos MPSPLIT OK; solo movi_test, Mercado Pago simulado, sin dinero real.`);
