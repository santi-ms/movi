import {z} from 'zod';
import {db} from '../db.js';
import {ApiError} from '../lib/errors.js';

/** Reporte de un problema hecho desde la app por el pasajero o el conductor de un viaje. Llega a operación como un incidente. */
export const reportSchema=z.object({
 type:z.enum(['safety','payment','service','technical','other']),
 note:z.string().trim().min(10,'Contanos un poco más (al menos 10 caracteres)').max(1000).optional(),
}).strict();

const SEVERITY={safety:'high',payment:'medium',service:'medium',technical:'low',other:'low'} as const;
const LABEL={safety:'Seguridad',payment:'Cobro o pago',service:'El servicio',technical:'Problema técnico',other:'Otro'} as const;
const PER_RIDE=5,PER_DAY=20;

/**
 * Crea el incidente en una sola transacción, con el reporte como primera nota interna. El reportante queda como referencia
 * (`reporter_reference`, sin clave foránea: se borra al eliminar la cuenta) y con límites por viaje y por día contra el abuso.
 */
export async function createReport(mode:'rider'|'driver',reporterId:string,rideId:string,body:z.infer<typeof reportSchema>){
 const note=body.note??`Reporte desde la app (${mode==='rider'?'pasajero':'conductor'}): ${LABEL[body.type]}.`;
 const result=await db().transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${'report:'+reporterId},0))`,
  q`with per_ride as(select count(*)::int as n from operation_incidents where reporter_reference=${reporterId}::uuid and ride_id=${rideId}::uuid),
   per_day as(select count(*)::int as n from operation_incidents where reporter_reference=${reporterId}::uuid and created_at>now()-interval '1 day'),
   made as(insert into operation_incidents(ride_id,reporter_mode,reporter_reference,type,severity)
    select ${rideId}::uuid,${mode},${reporterId}::uuid,${body.type},${SEVERITY[body.type]}
    where (select n from per_ride)<${PER_RIDE} and (select n from per_day)<${PER_DAY} returning id),
   noted as(insert into operation_incident_notes(incident_id,body) select id,${note} from made)
   select id from made`,
 ]);
 const row=result[1]?.[0] as {id:string}|undefined;
 if(!row)throw new ApiError(429,'report_limit','Ya enviaste varios reportes. Escribinos por soporte y lo vemos juntos.');
 return {id:row.id};
}
