import {Hono} from 'hono';
import {z} from 'zod';
import {db} from '../db.js';
import {hmac,safeEqual} from '../lib/crypto.js';
import {parse,notFound,conflict,unauthorized} from '../lib/errors.js';
import {currentAccount,type DriverEnv} from '../middleware/driverAuth.js';
import {opsAtomic,requireOps,type OpsEnv} from '../services/operation-access.js';
import {privateStorage,inspectDocument} from '../services/private-storage.js';
export const driverDocuments=new Hono<DriverEnv>();
export const operationDocuments=new Hono<OpsEnv>();
export const documentDownloads=new Hono();
driverDocuments.post('/documents',async c=>{
 const account=currentAccount(c),b=parse(z.object({kind:z.enum(['identity','license','vehicle','insurance']),mime:z.enum(['application/pdf','image/jpeg','image/png']),dataBase64:z.string().max(7*1024*1024)}).strict(),await c.req.json());
 const storage=privateStorage(),object=inspectDocument(b.mime,b.dataBase64),sql=db();await storage.put(object.key,object.data,b.mime,account.id);
 try{const result=await sql.transaction(q=>[
  q`select id from driver_accounts where id=${account.id} for update`,
  q`insert into driver_documents(account_id,kind,mime,size_bytes,digest,storage_key)
   select a.id,${b.kind},${b.mime},${object.data.length},${object.digest},${object.key} from driver_accounts a join driver_sessions s on s.account_id=a.id
   where a.id=${account.id} and s.id=${c.get('driverSessionId')} and s.revoked_at is null and s.expires_at>clock_timestamp()
     and (select count(*) from driver_documents where account_id=a.id and deleted_at is null)<10
   returning id,kind,mime,size_bytes,created_at`]);const row=result[1]?.[0];
  if(!row)throw conflict('Sesión vencida o límite de diez documentos.','document_unavailable');return c.json(row,201);
 }catch(e){await storage.remove(object.key);throw e;}
});
driverDocuments.get('/documents',async c=>c.json({items:await db()`select id,kind,mime,size_bytes,created_at from driver_documents where account_id=${currentAccount(c).id} and deleted_at is null order by created_at,id limit 10`}));
driverDocuments.delete('/documents/:id',async c=>{
 const storage=privateStorage();
 const id=parse(z.uuid(),c.req.param('id')),[row]=await db()`delete from driver_documents where id=${id} and account_id=${currentAccount(c).id} returning storage_key`;
 if(!row)throw notFound('Documento no encontrado');await storage.remove(row.storage_key as string);return c.json({ok:true});
});
operationDocuments.get('/drivers/:id/documents',async c=>{
 requireOps(c.get('actor'));const id=parse(z.uuid(),c.req.param('id'));
 if(!(await db()`select id from driver_accounts where id=${id} and not is_review`).length)throw notFound('Cuenta no encontrada');
 return c.json({items:await db()`select id,kind,mime,size_bytes,created_at from driver_documents where account_id=${id} and deleted_at is null order by created_at,id limit 10`});
});
operationDocuments.post('/documents/:id/url',async c=>{
 privateStorage();const actor=c.get('actor'),id=parse(z.uuid(),c.req.param('id')),b=parse(z.object({reason:z.string().trim().min(10).max(300)}),await c.req.json());
 const sql=db(),result=await opsAtomic(actor,[sql`with allowed as(select d.id from driver_documents d join driver_accounts a on a.id=d.account_id where d.id=${id} and not a.is_review and d.deleted_at is null)
  insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'document.view',id,${b.reason} from allowed returning target_id`]);
 if(!result[2]?.length)throw notFound('Documento no encontrado');
 const expires=Math.floor(Date.now()/1000)+60,session=actor.sessionId,signature=hmac(`${id}:${session}:${expires}`);
 c.header('Cache-Control','no-store');return c.json({url:new URL(`/v1/private-documents/${id}?session=${session}&expires=${expires}&signature=${signature}`,c.req.url).href,expiresAt:new Date(expires*1000).toISOString()});
});
documentDownloads.get('/:id',async c=>{
 const id=parse(z.uuid(),c.req.param('id')),b=parse(z.object({session:z.uuid(),expires:z.coerce.number().int(),signature:z.string().max(128)}),c.req.query()),now=Math.floor(Date.now()/1000);
 if(b.expires<now||b.expires>now+60||!safeEqual(b.signature,hmac(`${id}:${b.session}:${b.expires}`)))throw unauthorized();
 const [doc]=await db()`select d.storage_key,d.mime from driver_documents d join operation_sessions s on s.id=${b.session} join operation_accounts a on a.id=s.account_id
   where d.id=${id} and d.deleted_at is null and s.revoked_at is null and s.expires_at>clock_timestamp() and a.disabled_at is null and a.role in ('reviewer','admin')`;
 if(!doc)throw notFound('Documento no encontrado');const obj=await privateStorage().get(doc.storage_key as string);if(!obj)throw notFound('El documento ya no está disponible; pedile al conductor que lo vuelva a cargar.');
 c.header('Content-Type',obj.mime);c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');c.header('Content-Disposition','attachment; filename="document"');return c.body(new Uint8Array(obj.data));
});
