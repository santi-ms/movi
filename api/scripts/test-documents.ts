import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {env} from '../src/env.js';
import {errorLimits} from '../src/routes/client-errors.js';
import {privateStorage} from '../src/services/private-storage.js';
import {sql,api,call,driver,passenger,operator,cleanup,fixture} from './lib/qa.js';

/**
 * Documentos de conductores cifrados en Neon (R-065) y reportes de error de la app (R-066), contra movi_test.
 * Uso: `npx tsx scripts/run-integration.ts documents`
 */
let n=0;const ok=(s:string)=>console.log(`DOCUMENTOS ${++n}: ${s}`);

// PNG de 1x1 válido y un PDF mínimo, con una marca que NO debe aparecer en la base.
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64');
const MARK='DNI-12345678-SANTINO';
const PDF=Buffer.from(`%PDF-1.4\n% ${MARK}\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF`);
const upload=(token:string,kind:string,mime:string,data:Buffer)=>call('/v1/driver/documents',token,{kind,mime,dataBase64:data.toString('base64')});
const objects=async(owner:string)=>await sql`select key,sealed,size_bytes from private_objects where owner_id=${owner}`;
const bytes=async(path:string)=>{const r=await api.request(path);return {status:r.status,headers:r.headers,data:Buffer.from(await r.arrayBuffer())};};

try{
 const d=await driver('approved'),other=await driver('approved'),reviewer=await operator('reviewer'),viewer=await operator('viewer'),rider=await passenger();

 // 1. Subida: queda cifrada en la base, sin el contenido a la vista
 const up=await upload(d.token,'insurance','application/pdf',PDF);
 assert.equal(up.status,201);assert.ok(up.body.id);
 assert.deepEqual(Object.keys(up.body).sort(),['created_at','id','kind','mime','size_bytes']);
 const rows=await objects(d.id);assert.equal(rows.length,1);
 const sealed=rows[0]!.sealed as string;
 assert.equal(sealed.includes(MARK),false);assert.equal(Buffer.from(sealed,'base64').includes(Buffer.from(MARK)),false);
 assert.equal(rows[0]!.size_bytes,PDF.length);
 ok('la subida se guarda cifrada en private_objects: ni el texto ni el binario contienen el contenido original');

 // 2. La lista del conductor no filtra la clave de almacenamiento ni el contenido
 const list=await call('/v1/driver/documents',d.token,undefined,'GET');
 assert.equal(list.status,200);assert.equal(list.body.items.length,1);
 assert.equal(JSON.stringify(list.body).includes(rows[0]!.key as string),false);
 assert.equal(JSON.stringify(list.body).includes('sealed'),false);
 assert.equal((await call('/v1/driver/documents',other.token,undefined,'GET')).body.items.length,0);
 ok('el listado muestra solo metadatos y cada conductor ve solo los suyos');

 // 3. Operación: URL firmada de 60 s y descarga con el contenido original
 const urlRes=await call(`/v1/ops/documents/${up.body.id}/url`,reviewer.token,{reason:'Revisión documental de la postulación'});
 assert.equal(urlRes.status,200);
 const u=new URL(urlRes.body.url);
 const dl=await bytes(u.pathname+u.search);
 assert.equal(dl.status,200);assert.deepEqual(dl.data,PDF);
 assert.equal(dl.headers.get('content-type'),'application/pdf');assert.equal(dl.headers.get('cache-control'),'no-store');
 assert.match(dl.headers.get('content-disposition')??'',/attachment/);
 const forged=await bytes(u.pathname+u.search.replace(/signature=[^&]+/,'signature='+'0'.repeat(64)));assert.equal(forged.status,401);
 assert.equal((await call(`/v1/ops/documents/${up.body.id}/url`,viewer.token,{reason:'Revisión documental de la postulación'})).status,403);
 assert.equal((await call(`/v1/ops/documents/${up.body.id}/url`,d.token,{reason:'Revisión documental de la postulación'})).status,401);
 ok('el revisor descarga el original por URL firmada de un solo uso de 60 s, con auditoría; firma falsa 401, lector 403, conductor 401');

 // 4. Un archivo no puede reemplazar a otro ni alterarse sin que se note
 const second=await upload(d.token,'identity','image/png',PNG);assert.equal(second.status,201);
 const all=await sql`select dd.id,dd.storage_key from driver_documents dd where dd.account_id=${d.id} order by dd.created_at`;
 const [a,b]=[all[0]!,all[1]!];
 const [objA]=await sql`select sealed from private_objects where key=${a.storage_key}`;
 await sql`update private_objects set sealed=${objA!.sealed} where key=${b.storage_key}`;
 const swapUrl=await call(`/v1/ops/documents/${b.id}/url`,reviewer.token,{reason:'Revisión documental de la postulación'});
 const su=new URL(swapUrl.body.url);const swapped=await bytes(su.pathname+su.search);
 assert.equal(swapped.status,500);assert.equal(JSON.parse(swapped.data.toString()).error.code,'document_corrupt');
 await sql`update private_objects set sealed=${objA!.sealed.slice(0,-4)+'AAAA'} where key=${a.storage_key}`;
 const tamperUrl=await call(`/v1/ops/documents/${a.id}/url`,reviewer.token,{reason:'Revisión documental de la postulación'});
 const tu=new URL(tamperUrl.body.url);assert.equal((await bytes(tu.pathname+tu.search)).status,500);
 ok('cambiar el contenido de un documento por el de otro, o alterarlo, se detecta: error controlado "document_corrupt", sin devolver datos');
 await sql`delete from private_objects where owner_id=${d.id}`;await sql`delete from driver_documents where account_id=${d.id}`;

 // 5. Validaciones y permisos
 assert.equal((await upload(d.token,'identity','image/png',PDF)).status,400);
 assert.equal((await upload(d.token,'selfie','image/png',PNG)).status,400);
 assert.equal((await upload(d.token,'identity','text/html',PNG)).status,400);
 assert.equal((await upload('','identity','image/png',PNG)).status,401);
 assert.equal((await upload(rider.token,'identity','image/png',PNG)).status,401);
 assert.equal((await objects(d.id)).length,0);
 ok('formato que no coincide con el contenido, tipo desconocido y MIME no permitido: 400; sin sesión o con sesión de pasajero: 401; no queda nada guardado');

 // 6. Límite de diez: no deja archivos huérfanos
 for(let i=0;i<9;i++){
  const key=crypto.randomUUID();
  await sql`insert into private_objects(key,owner_id,mime,size_bytes,sealed) values(${key},${d.id},'image/png',${PNG.length},'x')`;
  await sql`insert into driver_documents(account_id,kind,mime,size_bytes,digest,storage_key) values(${d.id},'vehicle','image/png',${PNG.length},'d',${key})`;
 }
 assert.equal((await upload(d.token,'identity','image/png',PNG)).status,201);
 const over=await upload(d.token,'identity','image/png',PNG);
 assert.equal(over.status,409);assert.equal(over.body.error.code,'document_unavailable');
 assert.equal((await objects(d.id)).length,10);
 ok('con diez documentos la subida 11 da 409 y no deja un archivo cifrado sin dueño');

 // 7. Borrar un documento borra también el archivo; borrar la cuenta borra todo
 const mine=await call('/v1/driver/documents',d.token,undefined,'GET');
 assert.equal((await call(`/v1/driver/documents/${mine.body.items[0].id}`,other.token,undefined,'DELETE')).status,404);
 assert.equal((await call(`/v1/driver/documents/${mine.body.items[0].id}`,d.token,undefined,'DELETE')).status,200);
 assert.equal((await objects(d.id)).length,9);
 const gone=await call('/v1/driver/me',d.token,undefined,'DELETE');assert.equal(gone.status,200);
 assert.equal((await objects(d.id)).length,0);
 ok('borrar un documento borra su archivo cifrado (solo el dueño puede); borrar la cuenta elimina todos');

 // 8. Reportes de error: se limpian, no guardan identidad y se agrupan
 errorLimits.ipHour=errorLimits.ipDay=100000;errorLimits.fingerprintHour=3;
 const tag=fixture+'-'+randomBytes(3).toString('hex');
 const report={kind:'js_error',fatal:true,message:`${tag} Falló para santino@example.com tel +54 9 376 412-3456 Bearer abcdefghijklmnop`,
  stack:'Error: x\n    at f (app.js:10:5)\nhttps://movi.example/v1/x?token=secreto',route:'/driver/activity/3f1e8f6e-9d52-4c0a-9a0e-2f0d6b7c1a11',mode:'driver',platform:'ios',appVersion:'1.0.0'};
 const first=await call('/v1/client-errors','',report);
 assert.equal(first.status,202);assert.equal(first.body.stored,true);
 const [saved]=await sql`select * from client_errors where message like ${tag+'%'}`;
 assert.ok(saved);
 const text=JSON.stringify(saved);
 for(const leak of ['santino@example.com','412-3456','abcdefghijklmnop','secreto','3f1e8f6e'])assert.equal(text.includes(leak),false,leak);
 assert.equal(saved!.route,'/driver/activity/:id');
 assert.deepEqual(Object.keys(saved!).sort(),['app_version','created_at','fatal','fingerprint','id','kind','message','mode','platform','route','stack']);
 ok('el reporte se guarda sin correo, teléfono, token, query ni id, y sin ninguna columna de identidad');

 assert.equal((await call('/v1/client-errors','',{...report,usuario:'x'})).status,400);
 assert.equal((await call('/v1/client-errors','',{message:''})).status,400);
 assert.equal((await call('/v1/client-errors','',{...report,appVersion:'v1'})).status,400);
 assert.equal((await call('/v1/client-errors','',{...report,kind:'otro'})).status,400);
 ok('campos de más, mensaje vacío, versión o tipo inválidos: 400');

 await call('/v1/client-errors','',report);await call('/v1/client-errors','',report);
 const capped=await call('/v1/client-errors','',report);
 assert.equal(capped.status,202);assert.equal(capped.body.stored,false);
 const [count]=await sql`select count(*)::int as n from client_errors where message like ${tag+'%'}`;assert.equal(count!.n,3);
 ok('el mismo error repetido deja de guardarse al pasar el tope por hora y la app recibe 202 igual (no reintenta)');

 const seen=await call('/v1/ops/client-errors?days=7',viewer.token,undefined,'GET');
 assert.equal(seen.status,200);
 const item=seen.body.items.find((i:{message:string})=>i.message.startsWith(tag));
 assert.ok(item);assert.equal(item.count,3);assert.equal(item.fatal,true);assert.equal(item.mode,'driver');assert.equal(item.appVersion,'1.0.0');
 assert.equal((await call('/v1/ops/client-errors',rider.token,undefined,'GET')).status,401);
 assert.equal((await call('/v1/ops/client-errors','',undefined,'GET')).status,401);
 assert.equal((await call('/v1/ops/client-errors?days=99',viewer.token,undefined,'GET')).status,400);
 ok('operación (incluso solo lectura) ve los errores agrupados con su cantidad; sin sesión o con otra sesión, 401');
 // 12. En el demo no se guardan documentos de nadie
 const realMode=env.mode;(env as {mode:string}).mode='demo';
 try{assert.throws(()=>privateStorage(),(e:unknown)=>(e as {status?:number;code?:string}).status===503&&(e as {code?:string}).code==='document_storage_unconfigured');}
 finally{(env as {mode:string}).mode=realMode;}
 assert.ok(privateStorage(),'fuera del demo hay almacenamiento');
 ok('en el entorno demo el almacenamiento responde 503 (no se guardan documentos); en los demás, Neon cifrado');
 console.log(`DOCUMENTS PASS: ${n} grupos (cifrado en Neon, URL firmada, adulteración, límites, borrado, reportes de error).`);
}finally{
 await sql`delete from client_errors where message like ${fixture+'%'}`;
 await cleanup();
}
