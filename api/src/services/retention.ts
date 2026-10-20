import {db} from '../db.js';
import {env} from '../env.js';
import {ApiError} from '../lib/errors.js';
import type {Actor} from './operation-access.js';
import {DISPATCH_LOCK} from './dispatch.js';
export async function purgeExpired(dryRun=true,actor?:Actor){
 if(!dryRun&&!env.retentionEnabled)throw new ApiError(503,'retention_disabled','La purga todavía no está habilitada.');
 const sql=db(),days=env.retentionDays;
 const result=await sql.transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
  ...(actor?[q`select ops_assert_session(${actor.sessionId}::uuid,ARRAY['admin'])`]:[]),
  q`with eligible as(select id from otp_codes where expires_at<now()-${days.otp}*interval '1 day'), removed as(delete from otp_codes where ${!dryRun} and id in(select id from eligible) returning id) select count(*)::int n from eligible`,
  q`with eligible as(select id from sessions where coalesce(revoked_at,expires_at)<now()-${days.sessions}*interval '1 day' and not exists(select 1 from rides r where r.rider_id=sessions.user_id and r.status in ('searching','accepted','arrived','in_progress'))), removed as(delete from sessions where ${!dryRun} and id in(select id from eligible) returning id) select count(*)::int n from eligible`,
  q`with eligible as(select s.id from driver_sessions s join driver_accounts a on a.id=s.account_id where coalesce(s.revoked_at,s.expires_at)<now()-${days.sessions}*interval '1 day' and not exists(select 1 from rides r where r.driver_id=a.driver_id and r.status in ('searching','accepted','arrived','in_progress'))), removed as(delete from driver_sessions where ${!dryRun} and id in(select id from eligible) returning id) select count(*)::int n from eligible`,
  q`with eligible as(select id from operation_sessions where coalesce(revoked_at,expires_at)<now()-${days.sessions}*interval '1 day'), removed as(delete from operation_sessions where ${!dryRun} and id in(select id from eligible) returning id) select count(*)::int n from eligible`,
  q`with eligible as(select q.id from quotes q where q.expires_at<now()-${days.quotes}*interval '1 day' and not exists(select 1 from rides r where r.quote_id=q.id)), removed as(delete from quotes where ${!dryRun} and id in(select id from eligible) returning id) select count(*)::int n from eligible`,
  q`with eligible as(select m.id from ride_messages m join rides r on r.id=m.ride_id where m.created_at<now()-${days.chat}*interval '1 day' and r.status in ('completed','canceled','no_drivers') and not exists(select 1 from data_holds h where h.ride_id=r.id) and not exists(select 1 from operation_incidents i where i.ride_id=r.id and i.status<>'resolved')), removed as(delete from ride_messages where ${!dryRun} and id in(select id from eligible) returning id) select count(*)::int n from eligible`,
  q`with removed as(delete from usage_limits where ${!dryRun} and expires_at<now() returning scope) select count(*)::int n from removed`,
 ]);
 const counts=Object.fromEntries(['otp','sessions','driverSessions','operationSessions','quotes','chat','usageLimits'].map((k,i)=>[k,Number(result[i+1+(actor?1:0)]![0]!.n)]));
 // No account identifiers, phones, chat or token values in maintenance evidence.
 await sql`insert into maintenance_runs(kind,counts) values(${dryRun?'retention.preview':'retention.purge'},${JSON.stringify(counts)})`;
 return {dryRun,counts,retentionDays:days};
}
