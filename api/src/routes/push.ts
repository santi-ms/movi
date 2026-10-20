import {Hono} from 'hono';
import {z} from 'zod';
import {db} from '../db.js';
import {sha256} from '../lib/crypto.js';
import {parse,unauthorized,conflict} from '../lib/errors.js';
import {requireAuth,currentUser,type AppEnv} from '../middleware/auth.js';
import {requireDriverAuth,currentAccount,type DriverEnv} from '../middleware/driverAuth.js';
import {sealPush} from '../services/push.js';
const bodySchema=z.object({deviceId:z.uuid(),token:z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$/)}).strict();
export const passengerPush=new Hono<AppEnv>();passengerPush.use(requireAuth);
export const driverPush=new Hono<DriverEnv>();driverPush.use(requireDriverAuth);
async function register(mode:'rider'|'driver',owner:string,session:string,b:unknown){const p=parse(bodySchema,b),sql=db();try{
 const r=await sql.transaction(q=>[q`select pg_advisory_xact_lock(hashtextextended(${'push:'+mode+':'+p.deviceId},0))`,q`with valid as(select id from sessions where ${mode==='rider'} and id=${session} and user_id=${owner} and revoked_at is null and expires_at>clock_timestamp() for update), driver_valid as(select id from driver_sessions where ${mode==='driver'} and id=${session} and account_id=${owner} and revoked_at is null and expires_at>clock_timestamp() for update)
 insert into push_devices(mode,device_id,user_id,account_id,session_id,driver_session_id,token_hash,token_cipher)
 select ${mode},${p.deviceId},${mode==='rider'?owner:null}::uuid,${mode==='driver'?owner:null}::uuid,${mode==='rider'?session:null}::uuid,${mode==='driver'?session:null}::uuid,${sha256(p.token)},${sealPush(p.token)} where exists(select 1 from valid) or exists(select 1 from driver_valid)
 on conflict(mode,device_id) do update set user_id=excluded.user_id,account_id=excluded.account_id,session_id=excluded.session_id,driver_session_id=excluded.driver_session_id,token_hash=excluded.token_hash,token_cipher=excluded.token_cipher,enabled=true,updated_at=now() where coalesce(push_devices.user_id,push_devices.account_id)=coalesce(excluded.user_id,excluded.account_id) returning id`]);if(!r[1]?.length)throw unauthorized();return {id:r[1][0]!.id};
 }catch(e){if((e as any).code==='23505')throw conflict('El token ya está registrado en otro dispositivo.','push_token_conflict');throw e;}}
passengerPush.post('/',async c=>c.json(await register('rider',currentUser(c).id,c.get('sessionId')!,await c.req.json()),200));
driverPush.post('/',async c=>c.json(await register('driver',currentAccount(c).id,c.get('driverSessionId')!,await c.req.json()),200));
passengerPush.delete('/:deviceId',async c=>{const id=parse(z.uuid(),c.req.param('deviceId'));await db()`delete from push_devices where mode='rider' and device_id=${id} and user_id=${currentUser(c).id}`;return c.json({ok:true});});
driverPush.delete('/:deviceId',async c=>{const id=parse(z.uuid(),c.req.param('deviceId'));await db()`delete from push_devices where mode='driver' and device_id=${id} and account_id=${currentAccount(c).id}`;return c.json({ok:true});});
